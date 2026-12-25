// lab/search.js — tìm nhanh (Ctrl+K) trên kịch bản, lab, lệnh Cheat sheet, thuật ngữ, chủ đề lộ trình. Hàm thuần để test được.

/** Bỏ dấu tiếng Việt + chữ thường: "Định tuyến" → "dinh tuyen" (đ không tách được bằng NFD nên thay riêng). */
export const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();

/** Gom mọi mục tìm được: { kind, id, label, sub, name (mã + tên, không dấu), hay (toàn bộ chữ tìm được), topic? }.
 *  cheat: các bảng của Cheat sheet (lab/cheat-ref.js); chỉ lấy bảng có cột đầu là "Lệnh". */
export function buildIndex({ scenarios = [], labs = [], glossary = [], topics = [], cheat = [], basics = [], cases = [] }) {
  const item = (kind, id, label, sub, extra = '') => ({ kind, id, label, sub, name: fold(`${id} ${label}`), hay: fold(`${id} ${label} ${sub} ${extra}`) });
  return [
    ...scenarios.map((s) => item('sc', s.meta.id, s.meta.titleVi, s.meta.titleEn || '')),
    ...labs.map((l) => item('lab', l.id, l.title, '', `${l.group || ''} ${l.story || ''}`)),
    ...glossary.map((g) => item('term', g.term, g.term, g.en || '', g.def)),
    ...topics.map((t) => item('topic', `${t.ref}:${t.title}`, `${t.ref} ${t.title}`, '')),
    ...basics.map((b) => item('basic', b.id, b.title, b.block ? 'bài thiết kế mạng có chấm' : 'bài cho người mới', b.story || b.html.replace(/<[^>]+>/g, ' '))),
    ...cases.map((c) => item('case', c.id, c.title, 'điều tra sự cố', c.ticket)), // không đưa nguyên nhân vào, kẻo lộ đáp án
    ...cheat.filter((s) => s.cols[0] === 'Lệnh').flatMap((s) => s.rows.map(([cmd, desc = '']) => ({ ...item('cmd', cmd, cmd, `${desc} · ${s.title}`, s.topic), topic: s.topic }))),
  ];
}

/** Mọi từ gõ vào phải có mặt (không dấu, không cần đúng thứ tự). Xếp: đúng mã → tên bắt đầu bằng từ đầu → tên chứa đủ từ → chỉ khớp phần mô tả. */
export function search(index, q, k = 30) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const rank = (x) => (fold(x.id) === words.join(' ') ? 0 : x.name.split(' ').some((w) => w.startsWith(words[0])) && words.every((w) => x.name.includes(w)) ? 1 : words.every((w) => x.name.includes(w)) ? 2 : 3);
  return index.filter((x) => words.every((w) => x.hay.includes(w))).map((x) => [rank(x), x]).sort((a, b) => a[0] - b[0]).slice(0, k).map(([, x]) => x);
}
