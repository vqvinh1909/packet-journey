// tests/trouble.test.js — "🔧 Quiz sự cố" (lab/trouble.js): ngân hàng câu hợp lệ, trộn lựa chọn giữ đúng đáp án,
// chọn câu theo nhóm/mức và không lặp trong một vòng, thống kê.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lab/trouble.js';

test('ngân hàng: đủ 17 nhóm × ≥6 câu, mỗi câu 4 lựa chọn khác nhau, có giải thích, mức 1–3', () => {
  for (const cat of Object.keys(T.CATS)) assert.ok(T.BANK.filter((r) => r[0] === cat).length >= 6, cat);
  const texts = new Set();
  for (const [cat, level, text, ev, opts, why] of T.BANK) {
    assert.ok(T.CATS[cat], 'nhóm lạ: ' + cat);
    assert.ok([1, 2, 3].includes(level), text);
    assert.equal(opts.length, 4, text);
    assert.equal(new Set(opts).size, 4, 'lựa chọn trùng: ' + text);
    assert.ok(opts.every((o) => o.trim()), text);
    assert.ok(typeof ev === 'string' && why.length > 20, text);
    assert.ok(!texts.has(text), 'câu trùng: ' + text);
    texts.add(text);
  }
});

test('độ dài lựa chọn không làm lộ đáp án đúng', () => {
  const others = (o) => o.slice(1).map((x) => x.length);
  const longest = T.BANK.filter(([, , , , o]) => o[0].length > Math.max(...others(o)));
  assert.ok(longest.length / T.BANK.length <= 0.35, `đáp án đúng dài nhất ở ${longest.length}/${T.BANK.length} câu`);
  for (const [, , text, , o] of T.BANK) assert.ok(o[0].length <= 1.3 * Math.max(...others(o)), 'đáp án đúng quá dài: ' + text);
});

test('toQuestion: trộn lựa chọn nhưng correct luôn trỏ đúng đáp án gốc', () => {
  for (let s = 1; s <= 30; s++) for (const row of T.BANK) {
    const q = T.toQuestion(row, T.rng(s));
    assert.equal(q.options[q.correct], row[4][0]);
    assert.deepEqual([...q.options].sort(), [...row[4]].sort());
  }
});

test('pick: lọc theo nhóm và mức, không lặp trong một vòng, hết vòng thì bắt đầu lại', () => {
  const r = T.rng(7), seen = new Set();
  const total = T.BANK.filter((x) => x[0] === 'nat').length;
  const idxs = Array.from({ length: total }, () => T.pick('nat', 0, r, seen).idx);
  assert.equal(new Set(idxs).size, total);
  assert.ok(T.pick('nat', 0, r, seen)); // vòng mới
  for (let i = 0; i < 50; i++) assert.equal(T.pick('mix', 3, r).q.level, 3);
  assert.equal(T.pick('khong-co', 0, r), null);
});

test('thống kê: cộng dồn không sửa object cũ, statRows đủ mọi nhóm', () => {
  const a = T.addStat({}, 'acl', true), b = T.addStat(a, 'acl', false);
  assert.deepEqual(a, { acl: { n: 1, ok: 1 } });
  assert.deepEqual(b.acl, { n: 2, ok: 1 });
  const rows = T.statRows(b);
  assert.equal(rows.length, Object.keys(T.CATS).length);
  assert.equal(rows.find((x) => x.cat === 'acl').rate, 0.5);
  assert.equal(rows.find((x) => x.cat === 'nat').rate, null);
});

test('makeSet: n câu không trùng, đúng bộ lọc, mix chia đều nhóm, ít câu hơn n thì trả hết', () => {
  const s = T.makeSet('mix', 0, 34, T.rng(3));
  assert.equal(s.length, 34);
  assert.equal(new Set(s.map((q) => q.text)).size, 34);
  assert.equal(new Set(s.map((q) => q.cat)).size, Object.keys(T.CATS).length); // 34 = 2 vòng × 17 nhóm
  const only = T.makeSet('bgp', 3, 50, T.rng(1));
  assert.ok(only.length >= 1 && only.length === T.BANK.filter((r) => r[0] === 'bgp' && r[1] === 3).length);
  assert.ok(only.every((q) => q.cat === 'bgp' && q.level === 3 && q.options[q.correct]));
});
