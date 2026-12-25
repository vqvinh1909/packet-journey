// ui/cards.js — "🃏 Thẻ nhớ": lật thẻ, tự chấm nhớ / chưa nhớ, thẻ quên quay lại sớm, thẻ nhớ giãn dần (lab/study.js).
import { esc } from './topo.js';
import { DECKS, CARD_DAYS, pickCards, dueCards, nextCard } from '../lab/study.js';
import { load, save, touchDay } from './store.js';

export function openCards() {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-cards';
  back.innerHTML = `<div class="modal"><div class="modal-h"><span>🃏 Thẻ nhớ</span><button class="modal-x" aria-label="Đóng">✕</button></div>` +
    `<div class="lb-bar"><div class="chips" id="cd-decks"></div></div><div class="modal-b" id="cd-body"></div></div>`;
  const body = back.querySelector('#cd-body');
  let deck, queue, total, flipped, state;

  function start(id) {
    deck = DECKS.find((d) => d.id === id) || DECKS[0];
    save('cards-deck', deck.id);
    state = load('cards', {});
    queue = pickCards(deck.cards, state); total = queue.length; flipped = false;
    render();
  }
  function render() {
    back.querySelector('#cd-decks').innerHTML = DECKS.map((d) => { const n = dueCards(d.cards, state).length; return `<button data-deck="${d.id}" aria-pressed="${d === deck}">${d.icon} ${d.name}${n ? ` <b>${n}</b>` : ''}</button>`; }).join('');
    const learned = deck.cards.filter((c) => state[c.id]?.step >= 3).length, seen = deck.cards.filter((c) => state[c.id]).length;
    const foot = `<p class="qz-hint">Bộ ${esc(deck.name)}: ${deck.cards.length} thẻ, đã học ${seen}, thuộc chắc ${learned}. Số trên tên bộ là thẻ tới hạn ôn.</p>`;
    const c = queue[0];
    if (!c) {
      body.innerHTML = `<div class="qz-end"><h2>${total ? 'Xong lượt này' : 'Hôm nay hết thẻ cần ôn'}</h2><p>Thẻ đã nhớ sẽ quay lại sau 1, 3, 7, 14 rồi 30 ngày.</p>` +
        `<div class="qz-acts">${pickCards(deck.cards, state).length ? '<button class="btn-accent" data-more>Học thêm 20 thẻ</button>' : ''}</div>${foot}</div>`;
      return;
    }
    const wait = CARD_DAYS[nextCard(state[c.id], true).step];
    body.innerHTML = `<div class="cd"><div class="qz-line"><b>Còn ${queue.length} thẻ</b><span>${state[c.id] ? 'ôn lại' : 'thẻ mới'}</span></div>` +
      `<button class="cd-card${flipped ? ' flip' : ''}" data-flip aria-live="polite"><span class="cd-front">${esc(c.front)}</span>` +
      (flipped ? `<span class="cd-back">${c.code ? `<code>${esc(c.back)}</code>` : esc(c.back)}</span>` : `<small>${esc(c.hint)}</small><small class="cd-tap">Nghĩ câu trả lời, rồi bấm để lật</small>`) + `</button>` +
      `<div class="qz-acts">${flipped ? `<button data-rate="0">✗ Chưa nhớ <small>hỏi lại ngay</small></button><button class="btn-accent" data-rate="1">✓ Nhớ <small>gặp lại sau ${wait} ngày</small></button>` : '<button class="btn-accent" data-flip>Lật thẻ</button>'}</div>` +
      `<p class="qz-hint">Phím: Space để lật, 1 là chưa nhớ, 2 là nhớ.</p>${foot}</div>`;
  }
  function rate(ok) {
    const c = queue.shift();
    state = { ...load('cards', {}), [c.id]: nextCard(state[c.id], ok) };
    save('cards', state); touchDay();
    if (!ok) queue.push(c);
    flipped = false;
    render();
  }
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
  function onKey(e) {
    if (!back.isConnected) return document.removeEventListener('keydown', onKey);
    if (e.key === 'Escape') return close();
    if (!queue.length || e.ctrlKey || e.metaKey) return;
    if (e.key === ' ' || e.key === 'Enter') { if (e.target.closest?.('[data-deck], [data-rate], .modal-x')) return; e.preventDefault(); flipped = true; render(); }
    else if (flipped && (e.key === '1' || e.key === '2')) rate(e.key === '2');
  }
  back.onclick = (e) => {
    const b = e.target.closest('button'), d = b?.dataset;
    if (e.target === back || b?.classList.contains('modal-x')) return close();
    if (!b) return;
    if (d.deck) start(d.deck);
    else if ('more' in d) start(deck.id);
    else if ('flip' in d) { flipped = true; render(); }
    else if (d.rate) rate(d.rate === '1');
  };
  start(load('cards-deck', 'term'));
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back);
}
