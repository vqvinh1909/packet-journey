// ui/basics.js — "🌱 Nền tảng": 6 bài cho người mới (đọc + bài tập vô hạn) và bài thiết kế mạng có chấm. Dữ liệu: lab/basics.js, lab/design.js.
import { drawGlyph, el, esc, linkEnd } from './topo.js';
import { load, save, touchDay } from './store.js';
import { LESSONS, MAP, PASS } from '../lab/basics.js';
import { BRIEFS, needOf, sample, gradeDesign, designConfig } from '../lab/design.js';
import { prefixToMask, usable, ip2n, n2ip } from '../lab/subnet.js';

function mapSvg() {
  const svg = el('svg', { viewBox: '0 0 920 290', class: 'bs-map', role: 'img', 'aria-label': 'Sơ đồ mạng công ty: Internet, Router, Firewall, Core L3 nối Server, SW1 và SW2; SW1 có Lan và máy in ở VLAN 10; SW2 có Hùng ở VLAN 20 và AP' });
  const by = Object.fromEntries(MAP.devices.map((d) => [d.id, d]));
  const text = (x, y, t, cls) => { const n = el('text', { x, y, class: cls, 'text-anchor': 'middle' }); n.textContent = t; return n; };
  for (const [a, b, label, dx = 0, dy = 0] of MAP.links) {
    const A = by[a], B = by[b], p = linkEnd(A, B.x, B.y), q = linkEnd(B, A.x, A.y);
    // Dây tới máy thứ hai của mỗi switch đi vòng dưới máy thứ nhất, để không bị hiểu là nối tiếp.
    if (B.x - A.x > 200) svg.append(el('path', { d: `M${p.x} ${p.y}C${p.x + 60} ${p.y + 82} ${q.x - 60} ${q.y + 82} ${q.x} ${q.y}`, class: 'bs-link' }));
    else svg.append(el('line', { x1: p.x, y1: p.y, x2: q.x, y2: q.y, class: 'bs-link' }));
    if (label) svg.append(text((p.x + q.x) / 2 + dx, (p.y + q.y) / 2 + dy, label, 'bs-lab'));
  }
  for (const d of MAP.devices) { const g = el('g', {}); drawGlyph(g, d); svg.append(g, text(d.x, d.y + 36, d.name, 'bs-name')); if (d.sub) svg.append(text(d.x, d.y + 50, d.sub, 'bs-lab')); if (d.over) svg.append(text(d.x, d.y - 26, d.over, 'bs-lab')); }
  return svg;
}

export function openBasics(o = {}) {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-basics';
  back.innerHTML = `<div class="modal"><div class="modal-h"><span>🌱 Nền tảng mạng</span><button class="modal-x" aria-label="Đóng">✕</button></div><div class="modal-b"><div class="bs"><nav class="bs-nav" aria-label="Bài học"></nav><div class="bs-main"></div></div></div></div>`;
  const nav = back.querySelector('.bs-nav'), main = back.querySelector('.bs-main');
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }
  const passed = () => load('basics', {}), scores = () => load('design', {});
  let cur = o.at || LESSONS.find((l) => !passed()[l.id])?.id || BRIEFS[0].id, item = null, picked = null, streak = 0;

  function drawNav() {
    const p = passed(), s = scores(), b = (id, icon, t, ok, note) => `<button data-go="${id}"${id === cur ? ' aria-current="true"' : ''}><i aria-hidden="true">${ok ? '✓' : icon}</i><span>${esc(t)}</span>${note ? `<small>${note}</small>` : ''}</button>`;
    nav.innerHTML = `<h3>Bài cho người mới</h3>${LESSONS.map((l) => b(l.id, l.icon, l.title, p[l.id])).join('')}<h3>Thiết kế mạng</h3>${BRIEFS.map((x) => b(x.id, '🏢', x.title, s[x.id] === 100, s[x.id] != null && s[x.id] < 100 ? s[x.id] + '%' : '')).join('')}`;
  }
  function go(id) {
    cur = id; streak = 0; picked = null;
    const l = LESSONS.find((x) => x.id === id);
    if (l) { item = l.gen(Math.random); main.innerHTML = `<article class="bs-read"><h2>${l.icon} ${esc(l.title)}</h2>${l.html}</article><section class="bs-ex" aria-live="polite"></section>`; if (l.pic) main.querySelector('h2').after(mapSvg()); drawEx(); } else drawDesign(BRIEFS.find((x) => x.id === id));
    drawNav(); nav.querySelector('[aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' }); back.querySelector('.modal-b').scrollTop = 0;
  }
  function drawEx() {
    const ok = passed()[cur], t = item.table;
    main.querySelector('.bs-ex').innerHTML = `<h3>Luyện tập <small>${ok ? '✓ đã đạt, luyện thêm bao nhiêu cũng được' : `đúng ${PASS} câu liên tiếp là đạt: ${'●'.repeat(streak)}${'○'.repeat(Math.max(0, PASS - streak))}`}</small></h3>` +
      `<div class="quiz-qt">${esc(item.q)}</div>${t ? `<div class="dev-table quiz-table"><table><tr>${t.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>` : ''}` +
      `<div class="quiz-opts">${item.options.map((x, i) => `<button class="quiz-opt${picked == null ? '' : i === item.correct ? ' right' : i === picked ? ' wrong' : ''}" data-o="${i}"${picked == null ? '' : ' disabled'}><kbd>${i + 1}</kbd><span>${esc(x)}</span></button>`).join('')}</div>` +
      (picked == null ? '' : `<div class="quiz-ex"><b class="${picked === item.correct ? 'good' : 'low'}">${picked === item.correct ? '✓ Đúng.' : '✗ Chưa đúng.'}</b> ${esc(item.why)}</div><div class="qz-nav"><span></span><button class="btn-accent" data-a="next">Câu tiếp →</button></div>`);
  }
  function answer(i) {
    if (picked != null) return;
    picked = i; streak = i === item.correct ? streak + 1 : 0; touchDay();
    if (streak >= PASS && !passed()[cur]) { save('basics', { ...passed(), [cur]: true }); drawNav(); }
    drawEx(); main.querySelector('[data-a=next]').focus({ preventScroll: true });
  }

  const readRows = () => [...main.querySelectorAll('tr[data-r]')].map((tr) => Object.fromEntries([...tr.querySelectorAll('input')].map((x) => [x.dataset.k, x.value])));
  function drawDesign(b) {
    const draft = load('design-draft', {})[b.id] || [];
    main.innerHTML = `<article class="bs-read bs-wide"><h2>🏢 ${esc(b.title)}</h2><p>${esc(b.story)}</p><p>Dải địa chỉ được cấp: <b class="bs-mono">${b.block}/${b.bp}</b> (${b.block} đến ${n2ip(ip2n(b.block) + 2 ** (32 - b.bp) - 1)}).${b.grow ? ` Chừa ${b.grow}% cho mở rộng.` : ''}</p>` +
      `<p>Mỗi nhóm cần một VLAN, một mạng con và một gateway. Có nhiều cách chia đúng, app chấm theo luật chứ không so với một đáp án.</p>` +
      `<div class="bs-scroll"><table class="bs-t bs-form"><tr><th>Nhóm</th><th>Cần</th><th>VLAN</th><th>Mạng con / prefix</th><th>Gateway</th></tr>${b.groups.map((g, i) => `<tr data-r="${i}"><td><b>${esc(g.name)}</b><small>${g.fixed ? '2 đầu dây' : `${g.hosts} máy`}${g.why ? `, ${esc(g.why)}` : ''}</small></td><td>${needOf(b, g)}</td>${[['vlan', 'VLAN', '10', 5], ['net', 'Mạng con', b.block + '/26', 18], ['gw', 'Gateway', n2ip(ip2n(b.block) + 1), 15]].map(([k, n, ph, w]) => `<td><input data-k="${k}" size="${w}" value="${esc(draft[i]?.[k] ?? '')}" placeholder="${i ? '' : ph}" aria-label="${n} của ${esc(g.name)}" autocomplete="off" spellcheck="false"></td>`).join('')}</tr><tr class="bs-msg" hidden><td colspan="5"></td></tr>`).join('')}</table></div>` +
      `<p class="bs-note">"Cần" đã gồm phần mở rộng và 1 địa chỉ cho gateway. Mẹo: xếp nhóm lớn nhất trước rồi đi dần xuống nhóm nhỏ, mạng con sẽ không bị lệch ranh giới.</p>` +
      `<div class="qz-acts"><button class="btn-accent" data-a="grade">Chấm bài</button><button data-a="table">Bảng cỡ mạng</button><button data-a="show">Xem một lời giải</button></div><div class="bs-out" aria-live="polite"></div></article>`;
  }
  function gradeNow() {
    const b = BRIEFS.find((x) => x.id === cur), rows = readRows(), g = gradeDesign(b, rows), out = main.querySelector('.bs-out');
    main.querySelectorAll('tr[data-r]').forEach((tr, i) => { const r = g.rows[i], m = tr.nextElementSibling; tr.className = r.errs.length ? 'bad' : 'ok'; m.hidden = !(r.errs.length || r.tips.length); m.firstChild.innerHTML = [...r.errs.map((x) => `<p class="low">✗ ${esc(x)}</p>`), ...r.tips.map((x) => `<p>💡 ${esc(x)}</p>`)].join(''); });
    const s = scores(); s[b.id] = Math.max(s[b.id] ?? 0, g.score); save('design', s); touchDay();
    out.innerHTML = g.ok ? `<p class="good"><b>✓ Đạt. Thiết kế này chạy được.</b></p><h3>Cấu hình cho switch lớp 3</h3><p class="bs-note">Sinh từ chính bài của bạn. Dán thử vào 🧪 Lab CLI hoặc Packet Tracer.</p><pre class="bs-pre">${esc(designConfig(b, rows))}</pre>` : `<p class="low"><b>Đúng ${g.rows.filter((r) => !r.errs.length).length}/${g.rows.length} nhóm.</b> Sửa các dòng có dấu ✗ rồi chấm lại.</p>`;
    drawNav();
  }

  back.addEventListener('input', (e) => { if (e.target.dataset.k) save('design-draft', { ...load('design-draft', {}), [cur]: readRows() }); });
  back.addEventListener('click', (e) => {
    if (e.target === back || e.target.closest('.modal-x')) return close();
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a, out = main.querySelector('.bs-out');
    if (b.dataset.go) go(b.dataset.go);
    else if (b.dataset.o) answer(+b.dataset.o);
    else if (a === 'next') { item = LESSONS.find((x) => x.id === cur).gen(Math.random); picked = null; drawEx(); }
    else if (a === 'grade') gradeNow();
    else if (a === 'table') out.innerHTML = `<table class="bs-t"><tr><th>Prefix</th><th>Mask</th><th>Dùng được</th><th>Mạng kế tiếp cách</th></tr>${[22, 23, 24, 25, 26, 27, 28, 29, 30].map((p) => `<tr><td>/${p}</td><td>${prefixToMask(p)}</td><td>${usable(p)}</td><td>${2 ** (32 - p)} địa chỉ</td></tr>`).join('')}</table>`;
    else if (a === 'show') { const d = BRIEFS.find((x) => x.id === cur); out.innerHTML = `<h3>Một lời giải</h3><table class="bs-t"><tr><th>Nhóm</th><th>VLAN</th><th>Mạng con</th><th>Gateway</th></tr>${sample(d).map((x, i) => `<tr><td>${esc(d.groups[i].name)}</td><td>${x.vlan}</td><td>${x.net}</td><td>${x.gw}</td></tr>`).join('')}</table>`; }
  });
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(back);
  go(cur);
}
