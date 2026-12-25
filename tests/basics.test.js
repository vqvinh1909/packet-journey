// tests/basics.test.js — bài nền tảng (câu hỏi sinh ngẫu nhiên phải có đáp án đúng) và chấm bài thiết kế mạng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, MAP } from '../lab/basics.js';
import { BRIEFS, sample, gradeDesign, designConfig } from '../lab/design.js';
import { rng, ip2n } from '../lab/subnet.js';

test('câu hỏi sinh ra luôn có 4 lựa chọn khác nhau, đáp án hợp lệ và lời giải thích', () => {
  for (const l of LESSONS) for (let s = 1; s <= 800; s++) {
    const q = l.gen(rng(s * 31));
    assert.equal(new Set(q.options).size, 4, `${l.id} #${s}`); assert.ok(q.correct >= 0 && q.why && !/undefined|NaN/.test(JSON.stringify(q)), `${l.id} #${s}`);
  }
});
test('bảng định tuyến: đáp án khớp phép tính prefix dài nhất làm độc lập', () => {
  const l = LESSONS.find((x) => x.id === 'route');
  for (let s = 1; s <= 800; s++) {
    const q = l.gen(rng(s)), dst = q.q.match(/tới ([\d.]+)/)[1], bits = (ip) => ip2n(ip).toString(2).padStart(32, '0');
    const best = q.table.rows.filter(([, n]) => { const [a, p] = n.split('/'); return bits(a).slice(0, +p) === bits(dst).slice(0, +p); }).sort((a, b) => b[1].split('/')[1] - a[1].split('/')[1])[0];
    assert.ok(q.options[q.correct].endsWith(best[2]), `${dst}: ${q.options[q.correct]} / ${best}`);
  }
});
test('sơ đồ: dây nối tới thiết bị có thật', () => { const ids = MAP.devices.map((d) => d.id); for (const [a, b] of MAP.links) assert.ok(ids.includes(a) && ids.includes(b)); });

test('thiết kế: lời giải mẫu của mọi đề đều đạt và sinh được cấu hình', () => {
  for (const b of BRIEFS) { const s = sample(b), g = gradeDesign(b, s); assert.ok(g.ok, `${b.id} ${JSON.stringify(g.rows)}`); assert.equal(g.score, 100); const c = designConfig(b, s); assert.ok(!/undefined|NaN/.test(c)); for (const x of s) assert.ok(c.includes(`interface Vlan${x.vlan}\n`) && c.includes(x.gw)); }
});
test('thiết kế: bắt đúng từng loại lỗi', () => {
  const b = BRIEFS[0], bad = (i, ch) => gradeDesign(b, sample(b).map((x, j) => (j === i ? { ...x, ...ch } : x))).rows[i].errs.join(' ');
  assert.match(bad(0, { vlan: '1' }), /VLAN 1/); assert.match(bad(1, { vlan: '10' }), /đã dùng/); assert.match(bad(0, { vlan: '1003' }), /giữ chỗ/); assert.match(bad(0, { vlan: '' }), /phải là số/);
  assert.match(bad(0, { net: '192.168.10.5/26' }), /không phải địa chỉ mạng/); assert.match(bad(0, { net: '192.168.11.0/26', gw: '192.168.11.1' }), /ngoài dải/);
  assert.match(bad(0, { net: '192.168.10.192/27', gw: '192.168.10.193' }), /chỉ dùng được 30/); assert.match(bad(1, { net: '192.168.10.0/26', gw: '192.168.10.1' }), /Chồng/);
  assert.match(bad(0, { gw: '192.168.10.0' }), /địa chỉ mạng/); assert.match(bad(0, { gw: '192.168.10.63' }), /broadcast/); assert.match(bad(0, { gw: '192.168.10.99' }), /nằm trong/); assert.match(bad(0, { net: 'abc' }), /địa chỉ\/prefix/);
  assert.equal(gradeDesign(b, []).score, 0);
  const p2p = BRIEFS[3], r = sample(p2p); r[5] = { vlan: '60', net: r[5].net.replace('/30', '/31'), gw: r[5].net.split('/')[0] }; assert.ok(gradeDesign(p2p, r).ok, '/31 cho mạng hai đầu là hợp lệ (RFC 3021)');
});
