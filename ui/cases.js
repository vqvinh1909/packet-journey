// ui/cases.js — "🕵️ Điều tra sự cố": đọc ticket, chọn lệnh, ghim bằng chứng, kết luận, nhận mẫu báo cáo. Dữ liệu ở lab/cases.js.
import { esc } from './topo.js';
import { load, save, touchDay } from './store.js';
import { CASES, gradeCase, caseReport } from '../lab/cases.js';

const LV = ['', 'Dễ', 'Vừa', 'Khó', 'Rất khó'];
const mix = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const runs = {}; // ca đang làm dở, giữ khi đóng rồi mở lại cửa sổ

export function openCases(o = {}) {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-cases';
  back.innerHTML = `<div class="modal"><div class="modal-h"><span>🕵️ Điều tra sự cố</span><button class="modal-x" aria-label="Đóng">✕</button></div><div class="modal-b" id="cs"></div></div>`;
  const box = back.querySelector('#cs');
  let c = null, R = null;
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }

  function list() {
    c = null;
    const best = load('cases', {}), n = CASES.filter((x) => best[x.id] != null).length;
    box.innerHTML = `<div class="cs-list"><p class="lb-note">Bạn nhận ticket như đi làm thật: chỉ có lời kể của người dùng. Tự chọn lệnh để lấy bằng chứng, rồi kết luận nguyên nhân. Đã giải ${n}/${CASES.length} ca.</p><div class="lb-grid">` +
      [...CASES].sort((a, b) => a.lv - b.lv).map((x) => `<button class="lb-card${best[x.id] >= 7 ? ' ok' : ''}" data-case="${x.id}"><b>${esc(x.title)}</b><p>${esc(x.ticket)}</p><span class="lb-meta"><span>${LV[x.lv]}</span>${best[x.id] != null ? `<span class="${best[x.id] >= 7 ? 'good' : 'low'}">${best[x.id]}/10</span>` : ''}<span>${runs[x.id] && !runs[x.id].done ? 'đang làm dở' : best[x.id] != null ? '✓ đã giải' : 'chưa làm'}</span></span></button>`).join('') + `</div></div>`;
    box.scrollTop = 0;
  }

  function open(id, fresh) {
    c = CASES.find((x) => x.id === id);
    if (fresh || !runs[id]) runs[id] = { log: [], pins: [], wrong: [], cause: null, fix: null, done: null, causes: mix(c.causes), fixes: mix(c.fixes), msg: '' };
    R = runs[id];
    draw(); box.scrollTop = 0;
  }

  function draw() {
    const ran = new Set(R.log.map((x) => x.i)), devs = [...new Set(c.cmds.map((x) => x[0]))];
    const lock = R.done ? ' disabled' : '';
    box.innerHTML = `<div class="cs"><div class="cs-top"><button data-a="list">← Các ca</button><h2>${esc(c.title)}</h2></div>` +
      `<div class="cs-grid"><section class="cs-l"><div class="cs-ticket"><b>Ticket từ ${esc(c.from)}</b><p>${esc(c.ticket)}</p><ul>${c.net.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` +
      `<h3>1. Lấy bằng chứng <small>${R.log.length} lệnh đã chạy, nên dùng tối đa ${c.budget}</small></h3>` +
      devs.map((d) => `<div class="cs-dev"><b>${esc(d)}</b>${c.cmds.map((x, i) => (x[0] === d ? `<button data-run="${i}" class="${ran.has(i) ? 'ran' : ''}"${ran.has(i) ? ' aria-label="Đã chạy: ' + esc(x[1]) + '"' : lock}><code>${esc(x[1])}</code></button>` : '')).join('')}</div>`).join('') + `</section>` +
      `<section class="cs-r"><h3>Kết quả <small>bấm ☆ để ghim kết quả chứng minh được nguyên nhân</small></h3><div class="cs-log" aria-live="polite">${R.log.length ? R.log.map(({ i }) => { const p = R.pins.includes(i), x = c.cmds[i]; return `<div class="cs-out${p ? ' pin' : ''}${R.done ? (x[3] ? ' key' : '') : ''}" id="cs-o${i}"><div><span>${esc(x[0])}&gt; ${esc(x[1])}</span><button data-pin="${i}" aria-pressed="${p}" title="${p ? 'Bỏ ghim' : 'Ghim làm bằng chứng'}"${lock}>${p ? '★' : '☆'}</button></div><pre>${esc(x[2])}</pre></div>`; }).join('') : '<p class="lb-note">Chưa chạy lệnh nào. Nghĩ trước: lỗi ở một máy hay cả nhóm? Vừa có gì thay đổi? Nên kiểm từ đâu?</p>'}</div>` +
      `<h3>2. Kết luận</h3>${R.done ? result() : form()}</section></div></div>`;
  }
  const radios = (name, list, val) => list.map((t, k) => { const bad = name === 'cause' && R.wrong.includes(t); return `<label class="${bad ? 'bad' : ''}"><input type="radio" name="cs-${name}" value="${k}"${val === t ? ' checked' : ''}${bad ? ' disabled' : ''}> <span>${esc(t)}</span></label>`; }).join('');
  const form = () => `<fieldset class="cs-pick"><legend>Nguyên nhân gốc</legend>${radios('cause', R.causes, R.cause)}</fieldset><fieldset class="cs-pick"><legend>Cách sửa</legend>${radios('fix', R.fixes, R.fix)}</fieldset>` +
    `${R.msg ? `<p class="low" role="alert">${esc(R.msg)}</p>` : ''}<div class="qz-acts"><button class="btn-accent" data-a="submit">Nộp kết luận</button>${R.wrong.length > 1 ? '<button data-a="give">Xem lời giải</button>' : ''}</div>`;
  function result() {
    const g = R.done, line = (n, v, m, t) => `<li><b>${n}: ${v}/${m}</b> ${t}</li>`, keys = c.cmds.filter((x) => x[3]).length, good = R.pins.filter((i) => c.cmds[i][3]).length;
    return `<div class="cs-done"><p class="${g.total >= 7 ? 'good' : 'low'}"><b>${g.total}/10</b></p><ul>` +
      line('Kết luận', g.cause, 5, g.gave ? 'Bạn đã xem lời giải.' : R.wrong.length ? `Sai ${R.wrong.length} lần trước khi đúng.` : g.cause === 5 ? 'Đúng nguyên nhân và cách sửa ngay lần đầu.' : 'Đúng nguyên nhân, cách sửa chưa tốt nhất.') +
      line('Bằng chứng', g.proof, 3, `Ghim đúng ${good}, ghim thừa ${R.pins.length - good}. Ca này có ${keys} kết quả đáng ghim, viền xanh ở trên${c.cmds.some((x, i) => x[3] && !R.log.some((l) => l.i === i)) ? ' (có lệnh bạn chưa chạy)' : ''}.`) +
      line('Tiết kiệm', g.economy, 2, `Dùng ${R.log.length} lệnh, người có kinh nghiệm cần khoảng ${c.budget}.`) + `</ul>` +
      `<p><b>Nguyên nhân:</b> ${esc(c.causes[0])}.</p><p>${esc(c.why)}</p><p><b>Cách sửa:</b> ${esc(c.fixes[0])}.</p>` +
      `<h3>3. Báo cáo sự cố</h3><p class="lb-note">Mẫu đã điền sẵn từ những gì bạn làm. Điền nốt mục 2 và 7 rồi chép lại.</p><textarea id="cs-rep" rows="14" spellcheck="false" aria-label="Báo cáo sự cố">${esc(R.report)}</textarea>` +
      `<div class="qz-acts"><button class="btn-accent" data-a="copy">Chép báo cáo</button><button data-a="sc">▶ Xem gói tin của lỗi này</button><button data-a="again">Làm lại</button><button data-a="list">Ca khác</button></div></div>`;
  }
  function finish(gave) {
    const g = gradeCase(c, { pins: R.pins, used: R.log, wrong: R.wrong.length, fixOk: R.fix === c.fixes[0] });
    if (gave) { g.total -= g.cause; g.cause = 0; g.gave = true; }
    R.done = g; R.msg = '';
    R.report = caseReport(c, R, new Date().toLocaleDateString('vi-VN'));
    const best = load('cases', {}); best[c.id] = Math.max(best[c.id] ?? 0, g.total); save('cases', best); touchDay();
    draw(); box.querySelector('.cs-done').scrollIntoView({ block: 'nearest' });
  }
  function submit() {
    if (!R.cause || !R.fix) R.msg = 'Chọn cả nguyên nhân và cách sửa.';
    else if (!R.pins.length) R.msg = 'Ghim ít nhất một kết quả làm bằng chứng. Kết luận không có bằng chứng thì chỉ là đoán.';
    else if (R.cause !== c.causes[0]) { R.wrong.push(R.cause); R.cause = null; R.msg = 'Chưa đúng. Có kết quả nào trái với kết luận này không? Đọc lại các kết quả đã có, hoặc chạy thêm một lệnh.'; }
    else return finish(false);
    draw(); box.querySelector('[role=alert]')?.scrollIntoView({ block: 'nearest' });
  }

  back.addEventListener('change', (e) => { const m = e.target.name?.match(/^cs-(cause|fix)$/); if (m) R[m[1]] = (m[1] === 'cause' ? R.causes : R.fixes)[+e.target.value]; else if (e.target.id === 'cs-rep') R.report = e.target.value; });
  back.addEventListener('click', async (e) => {
    if (e.target === back || e.target.closest('.modal-x')) return close();
    const b = e.target.closest('button'); if (!b) return;
    const { case: id, run, pin, a } = b.dataset;
    if (id) return open(id, runs[id]?.done);
    if (run != null) {
      if (!R.log.some((x) => x.i === +run)) { if (R.done) return; R.log.push({ i: +run }); draw(); }
      box.querySelector(`#cs-o${run}`).scrollIntoView({ block: 'nearest' });
    } else if (pin != null) { const i = +pin; R.pins = R.pins.includes(i) ? R.pins.filter((x) => x !== i) : [...R.pins, i]; draw(); box.querySelector(`[data-pin="${i}"]`).focus({ preventScroll: true }); }
    else if (a === 'list') list();
    else if (a === 'submit') submit();
    else if (a === 'give') finish(true);
    else if (a === 'again') open(c.id, true);
    else if (a === 'sc') { const s = c.sc; close(); o.openScenario?.(s); }
    else if (a === 'copy') { const t = box.querySelector('#cs-rep'); try { await navigator.clipboard.writeText(t.value); b.textContent = 'Đã chép'; } catch { t.select(); b.textContent = 'Bấm Ctrl+C để chép'; } }
  });
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(back);
  if (o.at) open(o.at); else list();
}
