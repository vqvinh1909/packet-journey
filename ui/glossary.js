// ui/glossary.js — "📘 Từ điển": thuật ngữ theo chủ đề, mỗi mục nối tới kịch bản liên quan; kèm bảng cổng và OSI ↔ TCP/IP.
import { esc } from './topo.js';
import { GLOSSARY, GL_CATS, PORTS, OSI_MAP } from '../i18n/glossary.js';
import { SCENARIOS } from '../scenarios/index.js';
import { fold } from '../lab/search.js';
import { plainTitle } from './library.js';

const table = (head, rows) => `<table class="gl-table"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const TABS = [['all', 'Tất cả'], ...GL_CATS, ['ports', '🔌 Số cổng'], ['osi', '🧊 OSI ↔ TCP/IP']];
const scenarioOf = (n) => SCENARIOS.find((s) => s.meta.id.startsWith(n + '-'));

/** o: openScenario(id), openCards(), q? (chữ tìm sẵn) */
export function openGlossary(o = {}) {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-glossary';
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }
  back.innerHTML = `<div class="modal"><div class="modal-h"><span>📘 Từ điển & tra nhanh</span><button class="modal-x" aria-label="Đóng">✕</button></div>` +
    `<div class="lb-bar"><input id="gl-search" class="gl-search" type="search" placeholder="Tìm thuật ngữ, số cổng… (gõ không dấu được)" aria-label="Tìm trong từ điển">` +
    `<div class="chips" id="gl-tabs">${TABS.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}</div></div><div class="modal-b" id="gl-body"></div></div>`;
  const body = back.querySelector('#gl-body'), input = back.querySelector('#gl-search');
  let tab = 'all';

  const item = (g) => `<article class="gl-item"><div class="gl-term">${esc(g.term)}</div><div class="gl-en">${esc(g.en)}</div><p class="gl-def">${esc(g.def)}</p>` +
    (o.openScenario && g.sc.length ? `<div class="gl-sc">${g.sc.map(scenarioOf).map((s) => `<button data-sc="${s.meta.id}">▶ ${esc(plainTitle(s.meta.titleVi))}</button>`).join('')}</div>` : '') + `</article>`;
  function render() {
    back.querySelectorAll('#gl-tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === tab));
    const words = fold(input.value).split(/\s+/).filter(Boolean), hit = (...x) => { const h = fold(x.join(' ')); return words.every((w) => h.includes(w)); };
    const ports = PORTS.filter((p) => hit(p.port, p.proto, p.name)).map((p) => [p.port, p.proto, p.name]);
    const portTable = table(['Cổng', 'Giao thức', 'Dịch vụ'], ports);
    if (tab === 'osi') body.innerHTML = table(['OSI', 'TCP/IP', 'Ví dụ'], OSI_MAP.map((x) => [x.osi, x.tcpip, x.ex]));
    else if (tab === 'ports') body.innerHTML = ports.length ? portTable : '<p class="lb-note">Không có cổng nào khớp.</p>';
    else {
      const html = GL_CATS.filter(([k]) => tab === 'all' || tab === k).map(([k, name]) => {
        const xs = GLOSSARY.filter((g) => g.cat === k && hit(g.term, g.en, g.def));
        return xs.length ? `<h3 class="gl-h">${name}<small>${xs.length}</small></h3><div class="gl-grid">${xs.map(item).join('')}</div>` : '';
      }).join('') + (words.length && tab === 'all' && ports.length ? `<h3 class="gl-h">Số cổng</h3>${portTable}` : '');
      body.innerHTML = (words.length ? '' : `<p class="lb-note">${GLOSSARY.length} thuật ngữ. Muốn thuộc lâu, hãy học bằng <button data-cards>🃏 Thẻ nhớ</button></p>`) + (html || '<p class="lb-note">Không tìm thấy. Thử từ ngắn hơn hoặc chọn "Tất cả".</p>');
    }
    body.scrollTop = 0;
  }
  input.oninput = () => { if (tab === 'osi') tab = 'all'; render(); };
  back.onclick = (e) => {
    if (e.target === back || e.target.closest('.modal-x')) return close();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.t) { tab = b.dataset.t; render(); }
    else if (b.dataset.sc) { close(); o.openScenario(b.dataset.sc); }
    else if ('cards' in b.dataset) { close(); o.openCards(); }
  };
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(back);
  input.value = o.q || '';
  render();
  if (matchMedia('(min-width: 681px)').matches) input.focus();
}
