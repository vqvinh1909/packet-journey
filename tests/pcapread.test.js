// tests/pcapread.test.js — đọc .pcap/.pcapng và bóc gói: đối chiếu với chính gói app dựng ra, cộng với file dựng tay và file hỏng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPcap } from '../packet/readpcap.js';
import { dissect, analyze } from '../packet/dissect.js';
import { buildPcap } from '../packet/pcap.js';
import { compileFilter } from '../lab/capture.js';
import { SCENARIOS } from '../scenarios/index.js';

const runs = SCENARIOS.map((s) => [s.meta.id, s.build()]);
const open = (r) => readPcap(buildPcap(r.pcap, r.linktype)).packets.map(dissect);
const of = (id) => open(runs.find(([k]) => k.startsWith(id + '-'))[1]);
const L = (p, id) => p.layers.find((l) => l.proto === id)?.fields;

test('mở lại .pcap của mọi kịch bản: không gói nào bị coi là hỏng, địa chỉ và cổng đọc đúng', () => {
  let n = 0;
  for (const [id, r] of runs) {
    const src = r.events.filter((e) => e.packet);
    open(r).forEach((p, i) => {
      assert.ok(!p.cut, `${id} gói ${i + 1}: ${p.row.info}`);
      for (const layer of p.tree) for (const f of layer.fields) assert.ok(f.byteOffset + f.byteLength <= p.bytes.length, `${id} ${f.name}`);
      const e = src.find((x) => x.packet.bytes === r.pcap[i].bytes) || src.find((x) => x.packet.bytes.length === p.bytes.length && x.packet.bytes.every((b, k) => b === p.bytes[k]));
      if (!e) return;
      for (const [proto, keys] of [['ethernet', ['src', 'dst']], ['ipv4', ['src', 'dst', 'ttl']], ['tcp', ['srcPort', 'dstPort', 'seq']], ['udp', ['srcPort', 'dstPort']], ['arp', ['opcode', 'senderIp', 'targetIp']], ['icmp', ['type']]]) {
        const want = e.packet.layers?.find((l) => l.proto === proto)?.fields, got = L(p, proto);
        if (want && got) for (const k of keys) if (want[k] !== undefined) { assert.equal(String(got[k]).toLowerCase(), String(want[k]).toLowerCase(), `${id} ${proto}.${k}`); n++; }
      }
    });
  }
  assert.ok(n > 1000, `chỉ đối chiếu được ${n} trường`);
});

test('đọc đúng nội dung: DNS, DHCP relay, MTU trong ICMP, GRE, STP, RA, Wi-Fi', () => {
  assert.deepEqual(of('s78').filter((p) => L(p, 'dns')?.response).map((p) => L(p, 'dns').answers[0]), ['203.0.113.10', '203.0.113.20', '203.0.113.20']);
  const relay = of('s73')[2]; assert.equal(L(relay, 'dhcp').giaddr, '10.20.0.1'); assert.match(relay.row.info, /Discover/);
  const mtu = of('s70'); assert.ok(mtu.some((p) => L(p, 'icmp')?.mtu === 1476 && /gói gốc 10\.9\.9\.80/.test(p.row.info)));
  assert.match(mtu.at(-1).row.info, /^\[GRE 198\.51\.100\.2 → 203\.0\.113\.1\]/);
  assert.match(of('s05')[0].row.info, /Root = /); assert.match(of('s77')[0].row.info, /prefix 2001:db8:10::\/64/);
  assert.match(of('s81').map((p) => p.row.info).join('|'), /Reassociation Request, SSID="CONGTY"/);
});

test('nhận xét tự động: gửi lại, trùng IP, SYN không trả lời; bộ lọc đi kèm chạy được', () => {
  const run = (id) => { const p = of(id); return [p, analyze(p)]; };
  const [p70, a70] = run('s70'); assert.equal(p70.filter((p) => p.note === 'retrans').length, 1); assert.ok(a70.finds.some((f) => /cần cắt nhỏ/.test(f.title)));
  assert.match(run('s75')[1].finds[0].title, /192\.168\.1\.50 có 2 địa chỉ MAC/);
  assert.ok(run('s79')[1].finds.some((f) => /không được trả lời/.test(f.title)));
  for (const [id] of runs) { const [p, a] = run(id.slice(0, 3)); for (const x of [...a.finds, ...a.talks]) { const c = compileFilter(x.filter); assert.ok(!c.error, `${x.filter}: ${c.error}`); assert.ok(p.some(c.fn), `${id}: ${x.filter} không khớp gói nào`); } }
  // số thứ tự TCP quay vòng 32 bit không bị coi là gửi lại
  const seg = (seq, len) => ({ no: 1, len, row: { proto: 'TCP', info: '' }, layers: [{ proto: 'ipv4', fields: { src: '1.1.1.1', dst: '2.2.2.2' } }, { proto: 'tcp', fields: { srcPort: 1, dstPort: 2, seq, ack: 0, window: 9, len, flags: { ack: true } } }] });
  const w = [seg(0xffffff00, 256), seg(0, 100), seg(0xffffff00, 256)]; analyze(w); assert.deepEqual(w.map((p) => p.note), [undefined, undefined, 'retrans']);
});

const ng = (le, frames, { res } = {}) => {
  const out = [], u = (n, v) => { const a = Array.from({ length: n }, (_, i) => (v / 2 ** (8 * i)) & 255); out.push(...(le ? a : a.reverse())); };
  u(4, 0x0a0d0d0a); u(4, 28); u(4, 0x1a2b3c4d); u(2, 1); u(2, 0); u(4, 0xffffffff); u(4, 0xffffffff); u(4, 28);
  const opt = res != null ? 12 : 0; u(4, 1); u(4, 20 + opt); u(2, 1); u(2, 0); u(4, 65535); if (opt) { u(2, 9); u(2, 1); out.push(res, 0, 0, 0); u(4, 0); } u(4, 20 + opt);
  for (const [t, b] of frames) { const pad = (4 - (b.length % 4)) % 4, n = 32 + b.length + pad; u(4, 6); u(4, n); u(4, 0); u(4, Math.floor(t / 2 ** 32)); u(4, t % 2 ** 32); u(4, b.length); u(4, b.length); out.push(...b, ...Array(pad).fill(0)); u(4, n); }
  return new Uint8Array(out);
};
test('.pcapng: hai thứ tự byte, thời gian micro và nano giây', () => {
  const a = [...runs[0][1].pcap[0].bytes];
  for (const le of [true, false]) {
    const us = readPcap(ng(le, [[1.7e15, a], [1.7e15 + 2500, a]])); assert.equal(us.format, 'pcapng'); assert.equal(us.packets.length, 2);
    assert.ok(Math.abs(us.packets[1].t - 0.0025) < 1e-6); assert.deepEqual([...us.packets[1].bytes], a);
    const ns = readPcap(ng(le, [[1000000000, a], [3000000000, a]], { res: 9 })); assert.ok(Math.abs(ns.packets[1].t - 2) < 1e-6);
  }
});

test('file hỏng, file cụt, byte ngẫu nhiên: báo lỗi rõ ràng, không treo và không ném lỗi lạ', () => {
  assert.throws(() => readPcap(new Uint8Array(100)), /Không nhận ra/); assert.throws(() => readPcap(new Uint8Array(3)), /quá ngắn/);
  const whole = buildPcap(runs[0][1].pcap), cut = readPcap(whole.slice(0, whole.length - 5)); assert.ok(cut.truncated); assert.ok(cut.packets.length >= 1);
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (const [, r] of runs) for (const { bytes } of r.pcap) {
    const b = Uint8Array.from(bytes); for (let k = 0; k < 4; k++) b[Math.floor(rnd() * b.length)] = Math.floor(rnd() * 256);
    analyze([dissect({ no: 1, t: 0, len: b.length, bytes: b.slice(0, 1 + Math.floor(rnd() * b.length)), linktype: r.linktype ?? 1 }), dissect({ no: 2, t: 0, len: b.length, bytes: b, linktype: r.linktype ?? 1 })]);
  }
});

test('HTTPS và HTTP: đọc tên trang trong Client Hello, che thông tin đăng nhập', () => {
  const tcp = (dst, data) => { const n = 40 + data.length; return dissect({ no: 1, t: 0, len: n, linktype: 101, bytes: Uint8Array.from([0x45, 0, n >> 8, n & 255, 0, 1, 0x40, 0, 64, 6, 0, 0, 10, 0, 0, 1, 10, 0, 0, 2, 0xc0, 0, dst >> 8, dst & 255, 0, 0, 0, 1, 0, 0, 0, 1, 0x50, 0x18, 1, 0, 0, 0, 0, 0, ...data]) }); };
  const name = [...'www.example.com'].map((c) => c.charCodeAt(0)), s = name.length, ext = [0, 0, 0, s + 5, 0, s + 3, 0, 0, s, ...name];
  const body = [3, 3, ...Array(32).fill(1), 0, 0, 2, 0x13, 1, 1, 0, 0, ext.length, ...ext], hs = [1, 0, 0, body.length, ...body];
  assert.match(tcp(443, [22, 3, 1, 0, hs.length, ...hs]).row.info, /^Client Hello \(SNI=www\.example\.com\)/);
  const h = tcp(80, [...'GET /a HTTP/1.1\r\nHost: x.vn\r\nAuthorization: Basic abc\r\n\r\n'].map((c) => c.charCodeAt(0)));
  assert.equal(h.row.info, 'GET /a HTTP/1.1'); assert.ok(!JSON.stringify(h.tree).includes('Basic abc'));
});

test('cùng một gói bắt ở hai chặng (s65, s70, s71) không bị tính là gửi lại', async () => {
  const { SCENARIOS } = await import('../scenarios/index.js');
  const { buildPcap } = await import('../packet/pcap.js');
  const count = (id) => { const r = SCENARIOS.find((s) => s.meta.id.startsWith(id)).build();
    const ps = readPcap(buildPcap(r.pcap, r.linktype)).packets.map(dissect); analyze(ps); return ps.filter((p) => p.note === 'retrans').length; };
  assert.equal(count('s65'), 0);
  assert.equal(count('s70'), 1);
});

test('BPDU: RSTP dài 36 byte (có Version 1 Length), STP dài 35 byte', async () => {
  const { PROTOCOLS } = await import('../protocols/index.js');
  const len = (version) => PROTOCOLS.stp.build({ version, rootPriority: 4096, rootMac: '00:00:0c:aa:00:01', bridgePriority: 4096, bridgeMac: '00:00:0c:aa:00:01', portNumber: 1 }).bytes.length;
  assert.deepEqual([len(0), len(2)], [35, 36]);
});
