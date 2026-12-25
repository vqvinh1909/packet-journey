// tests/mgmt.test.js — kịch bản quản trị s53–s57: kiểm tra byte thật của NTP, Syslog, SNMP, Telnet, SSH, TACACS+.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../scenarios/index.js';

const run = (id) => SCENARIOS.find((s) => s.meta.id === id).build();
const cap = (id, label) => run(id).pcap.find((p) => p.label === label).bytes;
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join(' ');
const u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const UDP = 42, TCP = 54; // đầu dữ liệu sau Ethernet + IPv4 + UDP/TCP

test('NTP: mode đúng, Origin của trả lời chép Transmit của câu hỏi', () => {
  const q = cap('s53-ntp', 'NTP client (mode 3)'), r = cap('s53-ntp', 'NTP server (mode 4)');
  assert.equal(q.length - UDP, 48);
  assert.equal(q[UDP] & 7, 3);
  assert.equal(r[UDP] & 7, 4);
  assert.equal(r[UDP + 1], 2); // stratum
  assert.equal(hex(r.slice(UDP + 24, UDP + 32)), hex(q.slice(UDP + 40, UDP + 48)));
});

test('Syslog: PRI = facility × 8 + severity', () => {
  const t = (l) => new TextDecoder().decode(cap('s54-syslog', l).slice(UDP));
  assert.ok(t('%LINK-3-UPDOWN').startsWith('<187>'));
  assert.ok(t('%LINEPROTO-5-UPDOWN').startsWith('<189>'));
});

test('SNMP: BER hợp lệ, Counter32 3 tỷ có byte 00 đứng đầu', () => {
  const r = cap('s55-snmp', 'SNMP Response'), p = r.slice(UDP);
  assert.equal(p[0], 0x30);
  const len = p[1] & 0x80 ? p[2] : p[1];
  assert.equal(len + (p[1] & 0x80 ? 3 : 2), p.length);
  assert.ok(hex(p).includes('41 05 00 b2 d0 5e 00'));
  assert.ok(new TextDecoder().decode(p).includes('Monitor-RO'));
  assert.ok(hex(p).includes('2b 06 01 02 01 01 05 00')); // sysName.0
});

test('Telnet: ghép các gói một ký tự từ PC ra đúng mật khẩu; SSH: gói nhị phân chia hết cho 8', () => {
  const r = run('s56-telnet-ssh');
  const motd = r.pcap.find((p) => p.label === 'Telnet: đăng nhập xong').bytes;
  assert.equal(new TextDecoder().decode(motd.slice(TCP)), '\r\nR1>');
  const keys = r.pcap.filter((p) => p.label.startsWith('Telnet: phím'));
  assert.ok(keys.every((p) => p.bytes.length - TCP === 1));
  assert.equal(new TextDecoder().decode(new Uint8Array(keys.flatMap((p) => [...p.bytes.slice(TCP)]))), 'Cisco@123\r');
  const kx = r.pcap.find((p) => p.label === 'SSH: KEXINIT').bytes;
  assert.equal((u32(kx, TCP) + 4) % 8, 0);
  assert.equal(u32(kx, TCP) + 4, kx.length - TCP);
  assert.equal(kx[TCP + 5], 20); // SSH_MSG_KEXINIT
  const v = r.pcap.find((p) => p.label === 'SSH: phiên bản client').bytes;
  assert.equal(new TextDecoder().decode(v.slice(TCP)), 'SSH-2.0-OpenSSH_9.6\r\n');
});

test('TACACS+: TCP 49, header 0xc0, seq lẻ từ router, chẵn từ máy chủ, độ dài khớp', () => {
  const r = run('s57-tacacs-aaa');
  for (const { label, bytes } of r.pcap) {
    const t = bytes.slice(TCP), toServer = ((bytes[36] << 8) | bytes[37]) === 49;
    assert.equal(t[0], 0xc0, label);
    assert.equal(t[2] % 2, toServer ? 1 : 0, label);
    assert.equal(u32(t, 8), t.length - 12, label);
  }
  assert.deepEqual(r.pcap.map((p) => p.bytes[TCP + 1]), [1, 1, 2, 2, 2, 2, 3]);
});
