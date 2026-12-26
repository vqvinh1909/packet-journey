// ui/lang-dom.js — bản tiếng Anh của khung giao diện: thay chữ ngay trên trang theo bảng tra i18n/en-ui.js.
// Các bảng vẫn viết bằng tiếng Việt; chữ nào không có trong bảng tra (nội dung bài học) thì giữ nguyên.
import { UI, RULES } from '../i18n/en-ui.js';
import { SCENARIOS } from '../scenarios/index.js';
import { CMD_PAIRS } from '../scenarios/commands.js';

const plain = (s) => s.replace(/^[^\p{L}\p{N}]+/u, '');
const DICT = new Map([...Object.entries(UI), ...SCENARIOS.map((s) => [plain(s.meta.titleVi), s.meta.titleEn]), ...CMD_PAIRS]);
const ATTRS = ['title', 'placeholder', 'aria-label'];
const SKIP = 'script, style, pre, code, textarea'; // chữ người dùng gõ và lệnh
const orig = new WeakMap(); // nút chữ hoặc phần tử → chữ tiếng Việt, để đổi lại khi quay về VI

/** Dịch một chuỗi, giữ biểu tượng và khoảng trắng hai đầu; không có trong bảng tra thì trả null. `extra`: bảng tra riêng, xét trước. */
export function toEn(s, extra) {
  const [, pre, core, post] = s.match(/^([^\p{L}\p{N}]*)([\s\S]*?)(\s*)$/u);
  if (!core) return null;
  const key = core.replace(/\s+/g, ' ');
  let out = extra?.[key] ?? DICT.get(key);
  if (out == null) for (const [re, to] of RULES) if (re.test(key)) { out = key.replace(re, to); break; }
  return out == null ? null : pre + out + post;
}

function each(root, fn) {
  if (root.nodeType === 3) { if (!root.parentElement?.closest(SKIP)) fn(root); return; }
  if (root.nodeType !== 1 || root.closest('script, style')) return;
  const w = document.createTreeWalker(root, 5);
  for (let n = root; n; n = w.nextNode()) if (n.nodeType === 1 || !n.parentElement.closest(SKIP)) fn(n);
}

function english(n) {
  if (n.nodeType === 3) {
    if (n.parentElement.matches('option:not([value])')) return; // chữ chính là giá trị của ô chọn
    const en = toEn(n.data, n.parentElement.closest('#topology-svg, #dev-tables') && book?.LABELS);
    if (en != null && en !== n.data) { orig.set(n, n.data); n.data = en; }
    return;
  }
  for (const a of ATTRS) {
    const v = n.getAttribute(a), en = v && toEn(v);
    if (en && en !== v) { orig.set(n, { ...orig.get(n), [a]: v }); n.setAttribute(a, en); }
  }
}

function vietnamese(n) {
  const o = orig.get(n);
  if (o == null) return;
  if (n.nodeType === 3) n.data = o; else for (const [a, v] of Object.entries(o)) n.setAttribute(a, v);
  orig.delete(n);
}

/** Cặp [Việt, Anh] của một kịch bản: tên bước, lời giải thích, câu hỏi Đoán bước. Bài chưa dịch thì trả mảng rỗng. */
export function scenarioPairs(steps, events) {
  return (steps || []).flatMap(([title, text, ask], i) => {
    const e = events[i], d = e?.decision;
    return e ? [[e.titleVi, title], [e.explanationVi, text], ...(ask && d ? [d.question, ...d.options].map((vi, k) => [vi, ask[k]]) : [])] : [];
  });
}

let book = null, open = null, on = false;
const key = (s) => plain(s).replace(/\s+/g, ' ').trim();
function feed() {
  if (book && open) for (const [vi, en] of scenarioPairs(book.STEPS[open.id.slice(0, 3)], open.events)) DICT.set(key(vi), en);
}
/** Báo kịch bản đang mở, gọi trước khi vẽ để lời dịch của nó có sẵn. */
export function useScenario(id, events) { open = { id, events }; feed(); }

const watch = new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.isConnected) each(n, english); });

/** Gọi khi khởi động và mỗi lần đổi ngôn ngữ. */
export function applyLang(lang) {
  on = lang === 'en';
  watch.disconnect();
  each(document.body, lang === 'en' ? english : vietnamese);
  if (!on) return;
  watch.observe(document.body, { childList: true, subtree: true });
  // lời dịch kịch bản nặng nên chỉ tải khi cần; mất mạng thì phần đó ở lại tiếng Việt
  if (!book) import('../i18n/en-scenarios.js').then((m) => {
    book = m;
    for (const s of SCENARIOS) DICT.set(key(s.meta.descriptionVi), m.DESC[s.meta.id.slice(0, 3)]);
    feed();
    if (on) each(document.body, english);
  }).catch(() => {});
}
