// lab/study.js — sổ câu sai, thẻ nhớ ôn cách quãng, chuỗi ngày học. Hàm thuần để test được.
import { GLOSSARY, PORTS } from '../i18n/glossary.js';
import { ABBR } from '../i18n/abbr.js';
import { CHEAT_REF } from './cheat-ref.js';

const DAY = 864e5;

// ---------------------------------------------------------------- sổ câu sai: { [câu hỏi]: { q, options, correct, explainVi, table?, title, at } }
export const WRONG_MAX = 200;
/** Trả lời sai thì vào sổ, trả lời đúng câu đó ở bất cứ đâu thì ra khỏi sổ. Quá WRONG_MAX câu thì bỏ câu cũ nhất. */
export function noteAnswer(book, item, ok, title, now = Date.now()) {
  const { [item.q]: _, ...rest } = book;
  if (ok) return rest;
  const { q, options, correct, explainVi, table } = item;
  return Object.fromEntries([...Object.entries(rest), [q, { q, options, correct, explainVi, ...(table && { table }), title, at: now }]].slice(-WRONG_MAX));
}

// ---------------------------------------------------------------- thẻ nhớ
/** Số ngày chờ sau mỗi lần nhớ liên tiếp. Quên thì về 0. */
export const CARD_DAYS = [0, 1, 3, 7, 14, 30];
const SKIP_ABBR = /^Đề \d/; // mã đề thi không cần thuộc

/** Các bộ thẻ, sinh từ dữ liệu sẵn có: { id, icon, name, cards: [{ id, front, hint, back, code? }] } */
export const DECKS = [
  { id: 'term', icon: '📘', name: 'Thuật ngữ', cards: GLOSSARY.map((g) => ({ id: `term:${g.term}`, front: g.term, hint: 'nghĩa là gì, dùng để làm gì?', back: `${g.en}. ${g.def}` })) },
  { id: 'port', icon: '🔌', name: 'Số cổng', cards: PORTS.map((p) => ({ id: `port:${p.port}/${p.proto}`, front: p.name, hint: 'chạy ở cổng nào, TCP hay UDP?', back: `${p.proto} ${p.port}` })) },
  { id: 'cmd', icon: '⌨️', name: 'Lệnh Cisco', cards: CHEAT_REF.filter((s) => s.cols[0] === 'Lệnh').flatMap((s) => s.rows.filter((r) => r[1]).map(([cmd, desc]) => ({ id: `cmd:${s.title}:${cmd}`, front: desc, hint: `${s.title}: gõ lệnh gì?`, back: cmd, code: true }))) },
  { id: 'abbr', icon: '🔤', name: 'Viết tắt', cards: Object.entries(ABBR).filter(([, v]) => !SKIP_ABBR.test(v)).map(([k, v]) => ({ id: `abbr:${k}`, front: k, hint: 'viết tắt của gì?', back: v })) },
];

/** Lịch mới của một thẻ sau khi tự chấm nhớ / chưa nhớ. */
export function nextCard(entry, ok, now = Date.now()) {
  const step = ok ? Math.min((entry?.step ?? 0) + 1, CARD_DAYS.length - 1) : 0;
  return { step, due: now + CARD_DAYS[step] * DAY };
}
export const dueCards = (cards, state, now = Date.now()) => cards.filter((c) => state[c.id] && state[c.id].due <= now);
/** Một lượt ôn: thẻ tới hạn trước (hạn sớm nhất trước), còn chỗ thì thêm thẻ mới. */
export function pickCards(cards, state, now = Date.now(), n = 20) {
  const due = dueCards(cards, state, now).sort((a, b) => state[a.id].due - state[b.id].due);
  return [...due, ...cards.filter((c) => !state[c.id])].slice(0, n);
}

// ---------------------------------------------------------------- chuỗi ngày học: mảng 'YYYY-MM-DD' theo giờ máy, tăng dần
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const back = (now, i) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
/** Số ngày học liên tiếp tính tới hôm nay; hôm nay chưa học thì chuỗi tới hôm qua vẫn còn. */
export function streak(days, now = new Date()) {
  const set = new Set(days);
  let i = set.has(dayKey(now)) ? 0 : 1, n = 0;
  while (set.has(back(now, i))) { n++; i++; }
  return n;
}
/** 7 ngày gần nhất, cũ trước: [{ label: 'T2', on, today }] */
export const lastWeek = (days, now = new Date()) => [6, 5, 4, 3, 2, 1, 0].map((i) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
  return { label: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.getDay()], on: days.includes(dayKey(d)), today: i === 0 };
});
