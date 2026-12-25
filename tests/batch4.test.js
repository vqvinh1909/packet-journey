// tests/batch4.test.js — kịch bản s64–s69: NAT tĩnh, firewall có trạng thái, NetFlow v9, IGMP snooping, PPPoE, QUIC (kiểm tra byte thật).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../scenarios/index.js';
import { internetChecksum, transportChecksum } from '../packet/checksum.js';

const run = (id) => SCENARIOS.find((s) => s.meta.id === id).build();
const cap = (id) => run(id).pcap;
const u16 = (b, i) => (b[i] << 8) | b[i + 1];
const u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const ip = (b, i) => [...b.slice(i, i + 4)].join('.');
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join(' ');

test('NAT tĩnh: chiều vào đổi đích, chiều ra đổi nguồn, mở port đổi cả cổng', () => {
  const f = cap('s64-static-nat').map(({ bytes: b }) => ({ s: `${ip(b, 26)}:${u16(b, 34)}`, d: `${ip(b, 30)}:${u16(b, 36)}`, ttl: b[22], id: u16(b, 18) }));
  assert.deepEqual(f.map((x) => `${x.s} > ${x.d}`), [
    '198.51.100.20:51200 > 203.0.113.10:80', '198.51.100.20:51200 > 192.168.10.80:80',
    '192.168.10.80:80 > 198.51.100.20:51200', '203.0.113.10:80 > 198.51.100.20:51200',
    '198.51.100.20:51300 > 203.0.113.1:8080', '198.51.100.20:51300 > 192.168.10.90:80']);
  for (const i of [0, 2, 4]) { assert.equal(f[i + 1].ttl, f[i].ttl - 1); assert.equal(f[i + 1].id, f[i].id); }
});

test('Firewall: gói bị bỏ không khớp phiên; bảng phiên trống ở đầu và cuối', () => {
  const r = run('s65-stateful-firewall'), rows = r.events.map((e) => e.tables.list.rows);
  assert.equal(rows[0].length, 0); assert.equal(rows.at(-1).length, 0);
  const bad = r.pcap.filter((p) => p.label.includes('bị bỏ'));
  assert.equal(bad.length, 2);
  for (const p of bad) assert.equal(ip(p.bytes, 26), '198.51.100.66');
  assert.equal(bad[1].bytes[47], 0x10); // chỉ có cờ ACK
});

test('NetFlow v9: mẫu và dữ liệu khớp độ dài, đọc lại đúng số byte và số gói', () => {
  const b = cap('s66-netflow').at(-1).bytes, o = 42;
  assert.equal(u16(b, 36), 2055);
  assert.equal(u16(b, o), 9); assert.equal(u16(b, o + 2), 3);
  const t = o + 20, tl = u16(b, t + 2), n = u16(b, t + 6);
  assert.equal(u16(b, t), 0); assert.equal(tl, 8 + n * 4);
  const fields = Array.from({ length: n }, (_, i) => [u16(b, t + 8 + i * 4), u16(b, t + 10 + i * 4)]);
  const d = t + tl, rec = fields.reduce((a, x) => a + x[1], 0);
  assert.equal(u16(b, d), u16(b, t + 4)); assert.equal(u16(b, d + 2), 4 + 2 * rec);
  assert.equal(d + u16(b, d + 2), b.length);
  const at = (type) => { let p = d + 4; for (const [k, l] of fields) { if (k === type) return p; p += l; } return -1; };
  assert.equal(ip(b, at(8)), '10.1.1.10');
  assert.equal(u32(b, at(2)), 225000); assert.equal(u32(b, at(1)), 337500000);
  assert.equal(u32(b, at(1)) * 8 / ((u32(b, at(21)) - u32(b, at(22))) / 1000), 45e6);
});

test('IGMP: TTL 1, đúng loại và địa chỉ đích, checksum đúng', () => {
  const g = cap('s67-igmp-snooping').map((p) => p.bytes).filter((b) => b[23] === 2);
  assert.deepEqual(g.map((b) => `${b[34].toString(16)} ${ip(b, 30)} ${ip(b, 38)}`), [
    '11 224.0.0.1 0.0.0.0', '16 239.1.1.1 239.1.1.1', '16 239.1.1.1 239.1.1.1', '17 224.0.0.2 239.1.1.1', '11 239.1.1.1 239.1.1.1']);
  for (const b of g) { assert.equal(b[22], 1); assert.equal(internetChecksum(b.slice(34)), 0); }
});

test('PPPoE: đúng thứ tự, độ dài và số phiên; gói dữ liệu có MSS 1452 và checksum đúng', () => {
  const ps = cap('s68-pppoe').map((p) => p.bytes), pe = ps.filter((b) => u16(b, 12) !== 0x0800);
  assert.deepEqual(pe.slice(0, 4).map((b) => b[15]), [0x09, 0x07, 0x19, 0x65]);
  for (const b of pe) {
    assert.equal(b[14], 0x11);
    assert.equal(u16(b, 18), b.length - 20);
    assert.equal(u16(b, 12), b[15] ? 0x8863 : 0x8864);
    assert.equal(u16(b, 16), [0x09, 0x07, 0x19].includes(b[15]) ? 0 : 0x0a1c);
  }
  for (const b of pe.filter((x) => !x[15] && u16(x, 20) !== 0x21)) assert.equal(u16(b, 24), b.length - 22); // độ dài LCP/CHAP/IPCP
  const d = pe.at(-1), tcp = [...d.slice(42)];
  assert.equal(u16(d, 20), 0x0021); assert.equal(ip(d, 34), '203.0.113.57');
  assert.equal(hex(tcp.slice(20, 24)), '02 04 05 ac'); // MSS 1452
  assert.equal(transportChecksum([...d.slice(34, 38)], [...d.slice(38, 42)], 6, tcp), 0);
});

test('QUIC: Initial đủ 1200 byte, độ dài khớp, đổi mạng thì đổi IP và Connection ID', () => {
  const ps = cap('s69-quic-http3').map((p) => p.bytes), udp = (b) => b.slice(42);
  assert.deepEqual([0, 1].map((i) => udp(ps[i]).length), [1200, 1200]);
  assert.ok(udp(ps[6]).length >= 1200 && udp(ps[7]).length >= 1200, 'gói thử đường mới cũng đủ 1200');
  const q = udp(ps[1]); // hai gói QUIC ghép trong một datagram
  let o = 0; const types = [];
  while (o < q.length) {
    assert.equal(u32(q, o + 1), 1); types.push((q[o] >> 4) & 3);
    let p = o + 5; p += 1 + q[p]; p += 1 + q[p];
    if (types.at(-1) === 0) p += 1 + q[p]; // token
    assert.equal(q[p] >> 6, 1);
    o = p + 2 + (u16(q, p) & 0x3fff);
  }
  assert.equal(o, q.length); assert.deepEqual(types, [0, 2]);
  const last = udp(ps[2]).slice(-129), moved = udp(ps[6]);
  assert.equal(last[0] & 0xc0, 0x40); assert.equal(moved[0] & 0xc0, 0x40);
  assert.notEqual(hex(last.slice(1, 9)), hex(moved.slice(1, 9)));
  assert.notEqual(ip(ps[2], 26), ip(ps[6], 26));
});
