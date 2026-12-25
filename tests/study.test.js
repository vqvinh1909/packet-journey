// tests/study.test.js — sổ câu sai, thẻ nhớ, chuỗi ngày học, kho kịch bản, từ điển nối kịch bản, lab gợi ý sau kịch bản.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { noteAnswer, WRONG_MAX, DECKS, CARD_DAYS, nextCard, dueCards, pickCards, dayKey, streak, lastWeek } from '../lab/study.js';
import { GLOSSARY, GL_CATS } from '../i18n/glossary.js';
import { SCENARIOS } from '../scenarios/index.js';
import { labAfter } from '../lab/roadmap.js';
import { getLab } from '../lab/labs.js';
import { nextScenario } from '../ui/home.js';
import { plainTitle } from '../ui/library.js';
import { remix } from '../ui/quiz.js';

const DAY = 864e5;
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('sổ câu sai: sai thì vào, đúng thì ra, sai lại không nhân đôi, quá hạn mức bỏ câu cũ nhất', () => {
  const q = (n) => ({ q: `câu ${n}`, options: ['a', 'b'], correct: 1, explainVi: 'vì', from: 'x' });
  let b = noteAnswer(noteAnswer({}, q(1), false, 'NAT'), q(2), false, 'ACL');
  b = noteAnswer(b, q(1), false, 'NAT');
  assert.deepEqual(Object.keys(b), ['câu 2', 'câu 1']);
  assert.equal(b['câu 1'].title, 'NAT'); assert.ok(!('from' in b['câu 1']));
  assert.deepEqual(Object.keys(noteAnswer(b, q(2), true, 'ACL')), ['câu 1']);
  for (let i = 0; i < WRONG_MAX + 5; i++) b = noteAnswer(b, q(`x${i}`), false, 't');
  assert.equal(Object.keys(b).length, WRONG_MAX); assert.ok(!b['câu 1']);
});

test('thẻ nhớ: nhớ thì giãn dần tới 30 ngày, quên thì hỏi lại ngay', () => {
  let e; const waits = [];
  for (let i = 0; i < 6; i++) { e = nextCard(e, true, 0); waits.push(e.due / DAY); }
  assert.deepEqual(waits, [1, 3, 7, 14, 30, 30]);
  assert.deepEqual(nextCard(e, false, 5), { step: 0, due: 5 });
  assert.equal(CARD_DAYS[0], 0);
});

test('thẻ nhớ: một lượt lấy thẻ tới hạn trước, bỏ thẻ chưa tới hạn, thêm thẻ mới cho đủ', () => {
  const cards = ['a', 'b', 'c', 'd'].map((id) => ({ id })), st = { b: { step: 1, due: 90 }, c: { step: 2, due: 999 }, d: { step: 1, due: 50 } };
  assert.deepEqual(dueCards(cards, st, 100).map((c) => c.id), ['b', 'd']);
  assert.deepEqual(pickCards(cards, st, 100, 3).map((c) => c.id), ['d', 'b', 'a']);
});

test('thẻ nhớ: mọi bộ có đủ mặt trước, mặt sau và mã không trùng', () => {
  for (const d of DECKS) {
    assert.ok(d.cards.length >= 25, `${d.id}: ${d.cards.length}`);
    assert.equal(new Set(d.cards.map((c) => c.id)).size, d.cards.length, `${d.id} trùng mã`);
    for (const c of d.cards) assert.ok(c.front && c.hint && c.back && !/undefined/.test(c.front + c.hint + c.back), c.id);
  }
});

test('làm lại câu sai: đảo lựa chọn nhưng đáp án đúng vẫn là câu cũ', () => {
  const q = { q: 'x', options: ['a', 'b', 'c', 'd'], correct: 2 }, r = [0.9, 0.1, 0.5, 0.3], m = remix(q, () => r.shift());
  assert.deepEqual(m.options, ['b', 'd', 'c', 'a']); assert.equal(m.options[m.correct], 'c');
});

test('chuỗi ngày: đếm qua đầu tháng, hôm nay chưa học vẫn giữ, bỏ một ngày là đứt', () => {
  const now = new Date(2027, 2, 2, 0, 30); // 2/3/2027
  assert.equal(dayKey(now), '2027-03-02');
  assert.equal(streak(['2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02'], now), 4);
  assert.equal(streak(['2027-02-28', '2027-03-01'], now), 2);
  assert.equal(streak(['2027-02-28'], now), 0);
  assert.equal(streak([], now), 0);
  const w = lastWeek(['2027-03-02'], now);
  assert.equal(w.length, 7); assert.deepEqual(w.at(-1), { label: 'T3', on: true, today: true });
});

test('từ điển: mục nào cũng có chủ đề, trỏ tới kịch bản có thật, và mọi kịch bản đều có thuật ngữ dẫn tới (trừ bài sửa lỗi)', () => {
  const cats = GL_CATS.map(([k]) => k), ids = SCENARIOS.map((s) => s.meta.id.slice(0, 3)), used = new Set(GLOSSARY.flatMap((g) => g.sc));
  assert.equal(new Set(GLOSSARY.map((g) => g.term)).size, GLOSSARY.length);
  for (const g of GLOSSARY) { assert.ok(cats.includes(g.cat), g.term); for (const n of g.sc) assert.ok(ids.includes(n), `${g.term}: ${n}`); }
  assert.deepEqual(ids.filter((n) => !used.has(n)), []);
});

test('xem xong kịch bản: có lab gợi ý hợp lệ và kịch bản kế tiếp khác kịch bản đang xem', () => {
  let n = 0;
  for (const { meta: { id } } of SCENARIOS) {
    const lab = labAfter(id.slice(0, 3));
    if (lab) { n++; assert.ok(getLab(lab), `${id} → ${lab}`); }
    assert.notEqual(nextScenario({ [id]: true }, id).meta.id, id);
  }
  assert.ok(n > 30, `chỉ ${n} kịch bản có lab`);
  assert.equal(nextScenario({}, 's01-ping-same-subnet').meta.id.slice(0, 3), 's02');
  assert.equal(plainTitle('⚔️ Tấn công: ARP'), 'Tấn công: ARP');
  assert.equal(plainTitle('☎️ PPPoE: x'), 'PPPoE: x');
});

test('mọi nút trên thanh bên có trong bảng tên hai ngôn ngữ', () => {
  const app = read('ui/app.js'), html = read('index.html');
  const nav = html.slice(html.indexOf('<nav'), html.indexOf('nav-foot'));
  for (const [, id] of nav.matchAll(/id="(btn-[a-z]+)"/g)) if (id !== 'btn-library') assert.ok(app.includes(`'${id}': [`), id);
});
