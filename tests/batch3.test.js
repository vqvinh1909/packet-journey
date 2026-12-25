// tests/batch3.test.js — kịch bản s58–s63: LACP, CDP, LLDP, longest prefix match, TCP tin cậy, GRE, VRRP (kiểm tra byte thật).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../scenarios/index.js';
import { internetChecksum } from '../packet/checksum.js';

const cap = (id) => SCENARIOS.find((s) => s.meta.id === id).build().pcap;
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join(' ');
const u16 = (b, i) => (b[i] << 8) | b[i + 1];
const u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const mac = (b, i) => [...b.slice(i, i + 6)].map((x) => x.toString(16).padStart(2, '0')).join(':');

test('LACP: Slow Protocols, 110 byte, trạng thái tiến tới Collecting+Distributing, Partner chép Actor', () => {
  const [p1, p2, p3] = cap('s58-etherchannel-lacp').map((p) => p.bytes);
  for (const p of [p1, p2, p3]) { assert.equal(mac(p, 0), '01:80:c2:00:00:02'); assert.equal(u16(p, 12), 0x8809); assert.equal(p.length - 14, 110); }
  const actor = (p) => p.slice(16, 36), partner = (p) => p.slice(36, 56), state = (p) => p[32];
  assert.equal(state(p1), 0x45);
  assert.equal(hex(partner(p1).slice(2)), hex(new Uint8Array(18)));
  assert.equal(hex(partner(p2).slice(2)), hex(actor(p1).slice(2)));
  assert.equal(state(p3) & 0x38, 0x38); // Sync + Collecting + Distributing
});

test('CDP: 802.3 + SNAP Cisco, checksum đúng; LLDP: TLV liền mạch, kết thúc bằng End', () => {
  const [c, l] = cap('s59-cdp-lldp').map((p) => p.bytes);
  assert.equal(mac(c, 0), '01:00:0c:cc:cc:cc');
  assert.equal(u16(c, 12), c.length - 14);
  assert.equal(hex(c.slice(14, 22)), 'aa aa 03 00 00 0c 20 00');
  assert.equal(internetChecksum(c.slice(22)), 0);
  assert.ok(new TextDecoder().decode(c.slice(22)).includes('GigabitEthernet1/0/1'));
  assert.equal(u16(l, 12), 0x88cc);
  let i = 14, types = [];
  while (i < l.length) { const h = u16(l, i); types.push(h >> 9); i += 2 + (h & 0x1ff); if (h === 0) break; }
  assert.equal(i, l.length);
  assert.deepEqual(types, [1, 2, 3, 4, 5, 7, 8, 0]);
});

test('Longest prefix + floating: cùng IP đích, TTL giảm 1 ở R1, chặng sau đổi MAC sang R4', () => {
  const [a, b, c] = cap('s60-longest-match-floating').map((p) => p.bytes);
  for (const p of [a, b, c]) assert.equal(hex(p.slice(30, 34)), '0a 01 05 09');
  assert.deepEqual([a[22], b[22], c[22]], [128, 127, 127]);
  assert.notEqual(mac(b, 0), mac(c, 0));
});

test('TCP: 3 ACK trùng 6001, gửi lại đúng seq, ACK tích luỹ 10001, FIN chiếm 1 số', () => {
  const ps = cap('s61-tcp-reliability');
  const tcp = (p) => ({ seq: u32(p.bytes, 38), ack: u32(p.bytes, 42), flags: p.bytes[47], win: u16(p.bytes, 48), len: p.bytes.length - 54, label: p.label });
  const t = ps.map(tcp);
  assert.equal(t.filter((x) => x.label.includes('trùng') && x.ack === 6001).length, 3);
  const re = t.find((x) => x.label.includes('Gửi lại'));
  assert.equal(re.seq, 6001); assert.equal(re.len, 1000);
  assert.equal(t.find((x) => x.label.includes('10001')).ack, 10001);
  assert.equal(t.find((x) => x.label.includes('Cửa sổ')).win, 0);
  const fin = t.find((x) => x.label === 'FIN từ server'), fa = t.find((x) => x.label.includes('FIN + ACK'));
  assert.equal(fin.flags & 1, 1);
  assert.equal(fa.ack, fin.seq + 1);
  assert.ok(!ps.some((p) => p.label.includes('Đoạn 2')), 'đoạn 2 mất trước khi tới client');
});

test('GRE: IP ngoài protocol 47, GRE 0x0800, gói gốc nguyên vẹn bên trong, thêm đúng 24 byte', () => {
  const [a, g] = cap('s62-gre-tunnel').map((p) => p.bytes);
  assert.equal(g[23], 47);
  assert.equal(hex(g.slice(34, 38)), '00 00 08 00');
  assert.equal(hex(g.slice(38 + 12, 38 + 20)), hex(a.slice(14 + 12, 14 + 20)));
  assert.equal(g[38 + 8], 127);
  assert.equal(g.length - a.length, 24);
  assert.equal(internetChecksum(g.slice(38, 58)), 0);
});

test('VRRP: IP 112, TTL 255, tới 224.0.0.18, MAC nguồn là MAC ảo, checksum đúng', () => {
  const ps = cap('s63-vrrp');
  for (const p of ps.filter((x) => x.label.startsWith('VRRP'))) {
    const b = p.bytes;
    assert.equal(mac(b, 6), '00:00:5e:00:01:0a');
    assert.equal(b[23], 112); assert.equal(b[22], 255);
    assert.equal(hex(b.slice(30, 34)), 'e0 00 00 12');
    assert.equal(internetChecksum(b.slice(34)), 0);
    assert.equal(b[35], 10);
  }
  assert.deepEqual(ps.filter((x) => x.label.startsWith('VRRP')).map((p) => p.bytes[36]), [120, 100]);
});
