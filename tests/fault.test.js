// tests/fault.test.js — kịch bản sự cố s70–s81: byte thật và số liệu trong lời giải thích.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../scenarios/index.js';
import { flattenFields } from '../packet/serialize.js';
import { buildQuiz } from '../scenarios/quizzes.js';

const run = (n) => SCENARIOS.find((s) => s.meta.id.startsWith(n + '-')).build();
const cap = (n) => run(n).pcap.map((p) => p.bytes);
const u16 = (b, i) => (b[i] << 8) | b[i + 1];
const u32 = (b, i) => u16(b, i) * 65536 + u16(b, i + 2);
const ip = (b, i) => [...b.slice(i, i + 4)].join('.');

test('mỗi kịch bản sự cố có bước lỗi (dây đỏ), câu đoán bước và ít nhất 4 gói thật', () => {
  for (let i = 70; i <= 81; i++) {
    const r = run('s' + i), links = r.topology.links.map((l) => l.id), devs = r.topology.devices.map((d) => d.id);
    assert.ok(r.events.some((e) => Object.values(e.overlay?.links || {}).some((l) => l.cls === 'blocking')), `s${i} thiếu bước lỗi`);
    assert.ok(r.events.filter((e) => e.decision).length >= 2, `s${i}`); assert.ok(r.pcap.length >= 4, `s${i}`);
    for (const e of r.events) {
      for (const id of Object.keys(e.overlay?.links || {})) assert.ok(links.includes(id), `s${i}: dây ${id}`);
      for (const d of [e.atDevice, e.fromDevice, e.toDevice].filter(Boolean)) assert.ok(devs.includes(d), `s${i}: máy ${d}`);
      if (e.decision) { assert.equal(new Set(e.decision.options).size, 4); assert.ok(e.decision.explainVi); }
      if (e.tables?.list) for (const row of e.tables.list.rows) assert.equal(row.length, e.tables.list.cols.length, `s${i}: ${e.titleVi}`);
    }
  }
});

test('MTU: đoạn đầy 1500 byte, ICMP báo 1476, sau khi hạ MSS gói GRE vừa đúng 1500', () => {
  const f = cap('s70'), len = (b) => u16(b, 16);
  assert.deepEqual([len(f[2]), len(f[4]), len(f[5]), len(f.at(-1))], [1500, 1500, 1500, 1500]);
  assert.equal(f[2][20] & 0x40, 0x40); // DF
  assert.deepEqual([f[3][34], f[3][35], u16(f[3], 40)], [3, 4, 1476]);
  assert.equal(ip(f[3], 30), '10.9.9.80');
  assert.equal(ip(f[3], 42 + 12), '10.9.9.80'); // IP gốc nằm trong ICMP
  assert.equal(u32(f[2], 38), u32(f[4], 38)); // gửi lại cùng số thứ tự
  const last = f.at(-1); assert.equal(last[23], 47); assert.equal(u16(last, 14 + 24 + 2), 1476);
  assert.equal(u16(f[6], 14 + 20 + 22), 1436); // MSS trong SYN đã sửa
});

test('OSPF: DBD 32 byte, MTU trong gói khớp cổng, cờ I/M/MS đúng', () => {
  const d = cap('s72').filter((b) => b[35] === 2).map((b) => ({ rid: ip(b, 38), len: u16(b, 36), mtu: u16(b, 58), fl: b[61] }));
  assert.deepEqual(d, [{ rid: '2.2.2.2', len: 32, mtu: 1400, fl: 7 }, { rid: '1.1.1.1', len: 32, mtu: 1500, fl: 2 }, { rid: '2.2.2.2', len: 32, mtu: 1400, fl: 7 }, { rid: '1.1.1.1', len: 32, mtu: 1500, fl: 2 }]);
});

test('DHCP relay: từ broadcast thành unicast, hops 1, giaddr là cổng VLAN 20', () => {
  const f = cap('s73');
  assert.equal(ip(f[0], 30), '255.255.255.255'); assert.equal(f[0][45], 0); assert.equal(ip(f[0], 66), '0.0.0.0');
  assert.equal(ip(f[2], 30), '10.10.0.5'); assert.equal(f[2][45], 1); assert.equal(ip(f[2], 66), '10.20.0.1');
  assert.deepEqual([u16(f[3], 34), u16(f[3], 36)], [67, 67]); assert.equal(ip(f[4], 58), '10.20.0.101');
});

test('BGP: số thứ tự TCP khớp độ dài bản tin, ROUTE-REFRESH dài 23 byte', () => {
  const f = cap('s76'), next = {};
  for (const b of f) { const k = ip(b, 26); if (k in next) assert.equal(u32(b, 38), next[k]); next[k] = u32(b, 38) + b.length - 54; assert.equal(u16(b, 54 + 16), b.length - 54); }
  const rr = f.find((b) => b[72] === 5); assert.equal(rr.length - 54, 23);
});

test('Trùng IP: cùng IP hai MAC; DNS: IP cũ rồi IP mới; NAT: đổi IP và giữ cổng', () => {
  const g = cap('s75').filter((b) => u16(b, 12) === 0x0806 && ip(b, 28) === ip(b, 38));
  assert.equal(g.length, 2); assert.equal(ip(g[0], 28), ip(g[1], 28)); assert.notEqual(g[0][11], g[1][11]);
  const a = run('s78').events.filter((e) => e.packet).flatMap((e) => flattenFields(e.packet.tree)).filter((x) => x.name === 'dns.ans0.rdata').map((x) => x.display);
  assert.deepEqual(a, ['203.0.113.10', '203.0.113.20', '203.0.113.20']);
  const n = cap('s79'); assert.equal(ip(n[0], 26), '10.0.0.10'); assert.equal(ip(n[1], 26), '203.0.113.1'); assert.equal(u16(n[0], 34), u16(n[1], 34));
  for (const e of run('s79').events) if (e.tables.list?.rows.at(-1)[0].startsWith('Tổng')) assert.ok(parseInt(e.tables.list.rows.at(-1)[1], 10) <= 64512);
});

test('Wi-Fi: Reassociation Request mang BSSID của AP cũ', () => {
  const r = run('s81'), b = r.pcap.map((p) => p.bytes).find((x) => x[0] === 0x20);
  assert.equal(r.linktype, 105); assert.deepEqual([...b.slice(28, 34)], [0x00, 0x1a, 0x2b, 0x81, 0x01, 0x01]);
});

test('quiz sự cố chỉ hỏi về sự cố', () => {
  for (const q of buildQuiz('s70-mtu-blackhole', Math.random, 40)) assert.ok(!q.from || /^Cùng nhóm: .*Sự cố|^Quiz sự cố$/.test(q.from), q.from);
});
