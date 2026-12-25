// ui/look.js — "🎨 Giao diện": nền, màu nhấn, cỡ chữ, nền sơ đồ. Lưu vào localStorage và đặt lên <html data-*>;
// index.html đọc lại đúng các khoá này trước khi vẽ trang.
import { load, save, remove } from './store.js';

const OPTS = [
  ['theme', 'Nền', [['', '🌞 Sáng'], ['dark', '🌙 Tối']]],
  ['accent', 'Màu nhấn', [['', 'Xanh dương', '#2563a8'], ['teal', 'Ngọc', '#0f766e'], ['violet', 'Tím', '#6d4bc3'], ['rose', 'Hồng', '#b4235f'], ['slate', 'Xám', '#3f4f66']]],
  ['size', 'Cỡ chữ', [['', 'Vừa'], ['lg', 'Lớn'], ['xl', 'Rất lớn']]],
  ['grid', 'Nền sơ đồ mạng', [['', 'Chấm'], ['line', 'Kẻ ô'], ['none', 'Trơn']]],
];

export function openLook() {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-look';
  const root = document.documentElement;
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }
  const cur = (k) => { const v = load(k, ''); return k === 'theme' && v !== 'dark' ? '' : v; };
  function render() {
    back.innerHTML = `<div class="modal lk-modal" role="dialog" aria-label="Giao diện"><div class="modal-h"><span>🎨 Giao diện</span><button class="modal-x" aria-label="Đóng">✕</button></div><div class="modal-b">` +
      OPTS.map(([k, name, list]) => `<h3>${name}</h3><div class="lk-row">${list.map(([v, label, sw]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${cur(k) === v}">${sw ? `<i style="--sw:${sw}"></i>` : ''}${label}</button>`).join('')}</div>`).join('') + `</div></div>`;
  }
  back.onclick = (e) => {
    const b = e.target.closest('[data-k]');
    if (b) {
      const { k, v } = b.dataset;
      if (k === 'theme') { if ((v === 'dark') !== (root.dataset.theme === 'dark')) document.getElementById('btn-theme').click(); }
      else if (v) { save(k, v); root.dataset[k] = v; } else { remove(k); delete root.dataset[k]; }
      render();
      back.querySelector(`[data-k="${k}"][data-v="${v}"]`).focus();
    } else if (e.target === back || e.target.closest('.modal-x')) close();
  };
  document.addEventListener('keydown', onEsc);
  render();
  document.body.appendChild(back);
}
