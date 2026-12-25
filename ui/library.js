// ui/library.js — "📦 Kho kịch bản": mọi kịch bản dạng thẻ, chia nhóm, lọc theo chữ và theo tình trạng học.
import { esc } from './topo.js';
import { SCENARIOS, GROUPS } from '../scenarios/index.js';
import { QUIZ_LEN } from '../scenarios/quizzes.js';
import { fold } from '../lab/search.js';
import { getDone, load } from './store.js';

const LEVEL = ['', 'Rất dễ', 'Dễ', 'Vừa', 'Khó', 'Rất khó'];
const FILTERS = [['all', 'Tất cả'], ['new', 'Chưa xem'], ['quiz', 'Đã xem, chưa đạt quiz'], ['ok', 'Đã đạt'], ['note', 'Có ghi chú']];
const byShort = Object.fromEntries(SCENARIOS.map((s) => [s.meta.id.slice(0, 3), s]));
/** Tên không kèm biểu tượng đứng đầu, vì thẻ đã có biểu tượng của nhóm. */
export const plainTitle = (t) => t.replace(/^[^\p{L}\p{N}]+/u, '');

/** Mỗi nhóm: { name, icon, items: [{ s, seen, pct, note }], seen, score } — score là điểm quiz trung bình của các bài đã làm, null nếu chưa làm bài nào. */
export function groupStats() {
  const done = getDone(), notes = load('notes', {});
  return GROUPS.map(([name, ids, icon]) => {
    const items = ids.map((n) => {
      const s = byShort[n], id = s.meta.id, best = load(`quiz_${id}`, null);
      return { s, seen: !!done[id], pct: best == null ? null : Math.round((best / QUIZ_LEN) * 100), note: !!notes[id] };
    });
    const scored = items.filter((x) => x.pct != null);
    return { name, icon, items, seen: items.filter((x) => x.seen).length, score: scored.length ? Math.round(scored.reduce((a, x) => a + x.pct, 0) / scored.length) : null };
  });
}

/** o: openScenario(id), scenarioId, group? (mở sẵn ở nhóm này), note? (lời nhắn trên đầu) */
export function openLibrary(o) {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-library';
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }
  const stats = groupStats();
  let filter = 'all';

  back.innerHTML = `<div class="modal"><div class="modal-h"><span>📦 Kho kịch bản</span><button class="modal-x" aria-label="Đóng">✕</button></div>` +
    `<div class="lb-bar"><input class="gl-search" type="search" id="lb-q" placeholder="Lọc theo tên: vlan, nat, tấn công… (gõ không dấu được)" aria-label="Lọc kịch bản">` +
    `<div class="chips" id="lb-f">${FILTERS.map(([k, n]) => `<button data-f="${k}">${n}</button>`).join('')}</div></div>` +
    `<div class="modal-b"><div class="lb" id="lb-list"></div></div></div>`;
  const list = back.querySelector('#lb-list'), q = back.querySelector('#lb-q');

  const pass = { all: () => true, new: (x) => !x.seen, quiz: (x) => x.seen && !(x.pct >= 60), ok: (x) => x.pct >= 60, note: (x) => x.note };
  const card = (x) => {
    const m = x.s.meta, cur = m.id === o.scenarioId;
    return `<button class="lb-card${x.pct >= 60 ? ' ok' : ''}${cur ? ' cur' : ''}" data-id="${m.id}"><b>${esc(plainTitle(m.titleVi))}</b><p>${esc(m.descriptionVi)}</p>` +
      `<span class="lb-meta"><span class="lb-lv" title="Độ khó: ${LEVEL[m.difficulty]}"><i style="--n:${m.difficulty}"></i>${LEVEL[m.difficulty]}</span>` +
      `${x.note ? '<span title="Có ghi chú">📝</span>' : ''}${x.pct != null ? `<span class="${x.pct >= 60 ? 'good' : 'low'}">🎯 ${x.pct}%</span>` : ''}<span>${cur ? 'đang mở' : x.seen ? '✓ đã xem' : 'chưa xem'}</span></span></button>`;
  };
  function render() {
    back.querySelectorAll('#lb-f button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === filter));
    const words = fold(q.value).split(/\s+/).filter(Boolean);
    const html = stats.map((g, i) => {
      const xs = g.items.filter((x) => { const m = x.s.meta, hay = fold(`${m.id} ${m.titleVi} ${m.titleEn} ${m.descriptionVi} ${g.name}`); return pass[filter](x) && words.every((w) => hay.includes(w)); });
      return xs.length ? `<section data-g="${i}"><h3><i aria-hidden="true">${g.icon}</i>${esc(g.name)}<small>${g.seen}/${g.items.length} đã xem</small></h3><div class="lb-grid">${xs.map(card).join('')}</div></section>` : '';
    }).join('');
    list.innerHTML = (o.note ? `<p class="lb-note">${esc(o.note)}</p>` : '') + (html || '<p class="lb-note">Không có kịch bản nào khớp. Thử xoá chữ lọc hoặc chọn "Tất cả".</p>');
  }
  q.oninput = render;
  back.onclick = (e) => {
    if (e.target === back || e.target.closest('.modal-x')) return close();
    const f = e.target.closest('[data-f]'), c = e.target.closest('.lb-card');
    if (f) { filter = f.dataset.f; render(); }
    else if (c) { close(); if (c.dataset.id !== o.scenarioId) o.openScenario(c.dataset.id); }
  };
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(back);
  render();
  (o.group != null ? list.querySelector(`[data-g="${o.group}"]`) : list.querySelector('.cur')?.closest('section'))?.scrollIntoView({ block: 'start' });
  if (matchMedia('(min-width: 681px)').matches) q.focus({ preventScroll: true }); // điện thoại: đừng bật bàn phím che mất thẻ
}
