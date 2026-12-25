// ui/search.js — hộp tìm nhanh Ctrl+K: gõ là lọc, ↑↓ chọn, Enter mở, Esc đóng.
import { esc } from './topo.js';
import { buildIndex, search } from '../lab/search.js';
import { SCENARIOS } from '../scenarios/index.js';
import { LABS } from '../lab/labs.js';
import { GLOSSARY } from '../i18n/glossary.js';
import { ROADMAP } from '../lab/roadmap.js';
import { CHEAT_REF } from '../lab/cheat-ref.js';
import { LESSONS } from '../lab/basics.js';
import { BRIEFS } from '../lab/design.js';
import { CASES } from '../lab/cases.js';

const KIND = { sc: '📦 Kịch bản', lab: '🧪 Lab', term: '📘 Thuật ngữ', topic: '🧭 Lộ trình', cmd: '⌨️ Lệnh', basic: '🌱 Nền tảng', case: '🕵️ Sự cố' };
let index = null;

/** o.openScenario(id), o.openLab(id), o.openTerm(term), o.openCmd(cmd, topic), o.openTopic(topicKey) */
export function openSearch(o = {}) {
  document.querySelector('.modal-backdrop')?.remove();
  index ??= buildIndex({ scenarios: SCENARIOS, labs: LABS, glossary: GLOSSARY, topics: ROADMAP.flatMap((s) => s.topics), cheat: CHEAT_REF, basics: [...LESSONS, ...BRIEFS], cases: CASES });
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-search';
  back.innerHTML = `<div class="modal sr-modal" role="dialog" aria-label="Tìm nhanh"><div class="modal-h"><span>🔎 Tìm nhanh</span><button class="modal-x" aria-label="Đóng">✕</button></div>` +
    `<div class="modal-b"><input id="sr-q" class="gl-search" type="search" placeholder="Kịch bản, lab, lệnh, thuật ngữ, chủ đề… (gõ không dấu được)" autocomplete="off" aria-controls="sr-list">` +
    `<div id="sr-list" class="sr-list" role="listbox"></div><p class="sr-hint">↑↓ chọn · Enter mở · Esc đóng</p></div></div>`;
  document.body.appendChild(back);
  const input = back.querySelector('#sr-q'), list = back.querySelector('#sr-list');
  let hits = [], sel = 0;
  const close = () => back.remove();
  const go = (x) => {
    close();
    if (x.kind === 'sc') o.openScenario?.(x.id);
    else if (x.kind === 'lab') o.openLab?.(x.id);
    else if (x.kind === 'term') o.openTerm?.(x.id);
    else if (x.kind === 'basic') o.openBasic?.(x.id);
    else if (x.kind === 'case') o.openCase?.(x.id);
    else if (x.kind === 'cmd') o.openCmd?.(x.id, x.topic);
    else o.openTopic?.(x.id);
  };
  const render = () => {
    list.innerHTML = hits.length ? hits.map((x, i) => `<button class="sr-item${i === sel ? ' on' : ''}" role="option" aria-selected="${i === sel}" data-i="${i}">` +
      `<small>${KIND[x.kind]}</small><b>${x.kind === 'cmd' ? `<code>${esc(x.label)}</code>` : esc(x.kind === 'lab' ? `${x.id} ${x.label}` : x.label)}</b>${x.sub ? `<span>${esc(x.sub)}</span>` : ''}</button>`).join('')
      : `<p class="sr-hint">${input.value.trim() ? 'Không có kết quả.' : 'Gõ để tìm trong kịch bản, lab, lệnh (Cheat sheet), từ điển và lộ trình.'}</p>`;
    list.querySelectorAll('.sr-item').forEach((b) => (b.onclick = () => go(hits[+b.dataset.i])));
    list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  input.oninput = () => { hits = search(index, input.value); sel = 0; render(); };
  input.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; render(); } }
    else if (e.key === 'Enter' && hits[sel]) { e.preventDefault(); go(hits[sel]); }
    else if (e.key === 'Escape') close();
  };
  back.querySelector('.modal-x').onclick = close;
  back.onclick = (e) => { if (e.target === back) close(); };
  render();
  input.focus();
}
