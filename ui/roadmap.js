// ui/roadmap.js — "🧭 Lộ trình": học theo đề cương CCNA v2.0, xem việc đã xong và việc nên làm tiếp (lab/roadmap.js).
import { esc } from './topo.js';
import { ROADMAP, CCNP_DOCS, roadmapProgress, topicKey, topicProgress, scenarioDone, dueReviews, makePlan, EXAM_STAGE } from '../lab/roadmap.js';
import { getLab } from '../lab/labs.js';
import { B } from '../lab/kit.js';
import { QUIZZES, QUIZ_LEN } from '../scenarios/quizzes.js';
import { SCENARIOS } from '../scenarios/index.js';
import { lessonHref } from './i18n.js';
import { libQuiz, libCount, LIB_LEN } from '../lab/library-quiz.js';
import { openQuiz } from './quiz.js';
import { load, save } from './store.js';

const scenarioOf = (short) => SCENARIOS.find((s) => s.meta.id.startsWith(`${short}-`));
const lessonLink = (n) => lessonHref(`${B}x/Bai-${String(n).padStart(2, '0')}_x.md`);

export function readState() {
  const quizBest = {}, quizSize = {};
  for (const s of SCENARIOS) {
    const short = s.meta.id.slice(0, 3);
    quizBest[short] = load(`quiz_${s.meta.id}`, 0);
    quizSize[short] = QUIZZES[s.meta.id] ? QUIZ_LEN : 0;
  }
  return { read: load('roadmap-read', {}), labsDone: load('labs-done', {}), quizBest, quizSize };
}

const DAY = 864e5;
const STAGE_ICON = { infra: '🔌', switching: '🔀', routing: '🧭', services: '🛡️', operations: '🤖', capstone: '🏁', encor: '🏢', enarsi: '🛣️', beyond: '🚀' };
const STAGE_DOM = Object.fromEntries(Object.entries(EXAM_STAGE).map(([d, s]) => [s, d]));
const hm = (min) => (min >= 60 ? `${Math.floor(min / 60)} giờ${min % 60 ? ` ${min % 60} phút` : ''}` : `${min} phút`);

/** Ba khối đầu Lộ trình: bài tới hạn ôn, điểm mạnh/yếu theo mảng, kế hoạch theo ngày thi. */
function planHtml(st, opened) {
  const box = (id, dflt) => `<details class="rm-stage rm-box" data-stage="${id}"${opened.has(id) || dflt ? ' open' : ''}>`;
  const due = dueReviews(load('review', {}));
  const review = due.length ? due.map(([id, e]) => (id.startsWith('lib-')
    ? `<button class="rm-item" data-libquiz="${esc(id.slice(4))}" data-title="${esc(e.title)}"><span>🔁</span>${esc(e.title)}</button>`
    : `<button class="rm-item" data-sc="${esc(id.slice(0, 3))}"><span>🔁</span>${esc(e.title)}, rồi làm 🎯 Quiz</button>`)).join('')
    : '<p class="rm-hint">Chưa có bài tới hạn. Quiz dưới 70% sẽ được nhắc ôn lại sau 1 → 3 → 7 → 14 ngày.</p>';

  const ex = load('ccna-exam-hist', []).find((h) => h.mode !== 'sec' && h.doms);
  const rows = ROADMAP.filter((s) => s.weight).map((s) => {
    const ps = s.topics.map((t) => topicProgress(t, st)), pct = ex?.doms[STAGE_DOM[s.id]];
    const cls = pct == null ? '' : pct >= 0.8 ? 'ok' : pct < 0.6 ? 'bad' : '';
    return `<tr><td>${esc(s.name)} <small>${s.weight}%</small></td><td>${ps.filter((p) => p.complete).length}/${ps.length}</td><td class="${cls}">${pct == null ? '—' : Math.round(pct * 100) + '%'}</td></tr>`;
  }).join('');

  const cfg = load('roadmap-plan', { date: '', weeks: 8, hours: 8, skip: true });
  const weeks = cfg.date ? Math.max(1, Math.ceil((new Date(cfg.date) - Date.now()) / (7 * DAY))) : cfg.weeks;
  const skip = cfg.skip && ex ? Object.entries(ex.doms).filter(([, p]) => p >= 0.8).map(([d]) => EXAM_STAGE[d]) : [];
  const P = makePlan(st, { weeks, hoursPerWeek: cfg.hours, skip });
  const day = (i) => new Date(Date.now() + i * 7 * DAY).toLocaleDateString('vi-VN');
  const plan = P.weeks.map((w, i) => `<li class="${i ? '' : 'now'}"><b>Tuần ${i + 1}</b> <small>từ ${day(i)} · ${hm(w.reduce((s, x) => s + x.min, 0))}</small>` +
    `<div>${w.map((x) => `<span>${esc(x.topic.ref)} ${esc(x.topic.title)}</span>`).join('')}</div></li>`).join('') +
    `<li><b>Tuần ${P.weeks.length + 1}</b> <small>từ ${day(P.weeks.length)}</small><div><span>🎓 Thi thử đề đầy đủ 120 phút, ôn lại câu sai và các bài 🔁</span></div></li>`;

  return `${box('x-review', due.length)}<summary>🔁 Hôm nay ôn (${due.length})</summary>${review}</details>` +
    `${box('x-dom', false)}<summary>📊 Điểm mạnh / yếu theo mảng</summary><table class="ex-dom"><tr><th>Mảng</th><th>Chủ đề xong</th><th>Thi thử gần nhất</th></tr>${rows}</table>` +
    `<p class="rm-hint">${ex ? `Theo lần thi ngày ${new Date(ex.at).toLocaleDateString('vi-VN')}. Dưới 60% là mảng yếu, từ 80% là đã vững.` : 'Chưa có lần thi nào. Làm đề rút gọn để biết mảng nào cần học kỹ.'}</p>` +
    `<button id="rm-place">📝 Kiểm tra đầu vào: Đề rút gọn 30 câu</button></details>` +
    `${box('x-plan', !!cfg.date)}<summary>📅 Kế hoạch theo ngày thi</summary><div class="rm-planf">` +
    `<label>Ngày thi <input type="date" data-plan="date" value="${esc(cfg.date)}"></label>` +
    `<label>hoặc số tuần <input type="number" min="1" max="52" data-plan="weeks" value="${cfg.weeks}"${cfg.date ? ' disabled' : ''}></label>` +
    `<label>Giờ mỗi tuần <input type="number" min="1" max="60" data-plan="hours" value="${cfg.hours}"></label>` +
    `<label><input type="checkbox" data-plan="skip"${cfg.skip ? ' checked' : ''}> Bỏ qua mảng đã ≥ 80% ở lần thi gần nhất</label></div>` +
    `<p class="rm-hint">Còn ${hm(P.totalMin)} việc bắt buộc (ước tính: đọc 45 phút/bài, kịch bản 20 phút, lab 30 phút)${skip.length ? `, đã bỏ qua ${skip.length} mảng vững` : ''}. ` +
    (P.fits ? `Vừa trong ${weeks} tuần.` : `<b class="bad">⚠ Cần ${P.weeks.length + 1} tuần nhưng chỉ còn ${weeks}: tăng giờ mỗi tuần hoặc lùi ngày thi.</b>`) + `</p>` +
    `<ol class="rm-plan">${plan}</ol></details>`;
}

/** Quiz thư viện: nhớ các câu đã ra để lượt sau rút câu khác; đi hết ngân hàng thì bắt đầu vòng mới. */
export function startLibQuiz(ref, title) {
  const key = `libseen_${ref}`, seen = load(key, []);
  const quiz = libQuiz(ref, Math.random, LIB_LEN, new Set(seen));
  const all = [...new Set([...seen, ...quiz.map((q) => q.q)])];
  save(key, all.length >= libCount(ref) ? quiz.map((q) => q.q) : all);
  openQuiz('lib-' + ref, title, quiz, { again: () => startLibQuiz(ref, title) });
}

// ---------------------------------------------------------------- trang bài học (một chủ đề lộ trình, 4 tab cố định)
const TABS = [['read', '📖 Lý thuyết'], ['sc', '📦 Gói tin'], ['quiz', '🎯 Trắc nghiệm'], ['lab', '🧪 Thực hành']];
let lessonTab = 'read', lessonKey = ''; // mở lại cùng bài thì giữ tab, sang bài khác thì về Lý thuyết

/** Mở một chủ đề lộ trình thành trang bài 4 tab. key = topicKey(t). o như openRoadmap, thêm o.openQuiz(fullId). */
export function openLesson(key, o = {}) {
  let stage = null, t = null;
  for (const s of ROADMAP) { const x = s.topics.find((y) => topicKey(y) === key); if (x) { stage = s; t = x; break; } }
  if (!t) return openRoadmap(o);
  if (key !== lessonKey) { lessonKey = key; lessonTab = 'read'; }
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-roadmap';
  const modal = document.createElement('div');
  modal.className = 'modal rm-modal';
  back.appendChild(modal);
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }
  const scs = t.sc.map((id) => scenarioOf(id)).filter(Boolean);
  const labs = [...t.core.map((id) => [id, true]), ...[...t.more, ...(t.shared || [])].map((id) => [id, false])];
  const reads = t.lessons.length + (t.docs || []).length + (t.notes ? 1 : 0);
  const quizN = scs.filter((s) => QUIZZES[s.meta.id]).length + (t.quiz ? 1 : 0);
  const count = { read: reads, sc: scs.length, quiz: quizN, lab: labs.length };
  const empty = (msg) => `<p class="rm-hint">${msg}</p>`;

  function body(st) {
    if (lessonTab === 'read') return (t.lessons.length || t.docs?.length ? `<div class="rm-read">${t.lessons.map((n) => `<a href="${lessonLink(n)}" target="_blank" rel="noopener">📖 Bài ${n}</a>`).join('')}${(t.docs || []).map((d) => `<a href="${lessonHref(d.path)}" target="_blank" rel="noopener">📖 ${esc(d.label)}</a>`).join('')}</div>` : '') +
      (t.notes ? `<h4>📝 Bài đọc ngắn</h4><ul class="ls-notes">${t.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '') +
      (!reads ? empty('Chủ đề này chưa có bài đọc.') : '') +
      (stage.optional ? '' : `<label class="ls-check"><input type="checkbox" id="ls-read"${st.read[key] ? ' checked' : ''}> Đã nắm lý thuyết</label>`) +
      (t.gap ? `<p class="rm-gap">⚠ App ${esc(t.gap)}.</p>` : '');
    if (lessonTab === 'sc') return (scs.length ? empty('Xem gói tin đi qua từng tầng, từng thiết bị: bấm ▶ rồi dùng ← → để đi từng bước.') : empty('Chủ đề này chưa có kịch bản gói tin.')) +
      scs.map((s) => { const d = scenarioDone(s.meta.id.slice(0, 3), st); return `<button class="rm-item${d ? ' done' : ''}" data-ls-sc="${s.meta.id}"><span>${d ? '✓' : '▶'}</span>${esc(s.meta.titleVi)}</button>`; }).join('');
    if (lessonTab === 'quiz') return (quizN ? empty(`Chọn làm 10, 20 hoặc 40 câu; đạt từ 60% là xong phần kịch bản trong lộ trình, dưới 70% sẽ được nhắc ôn lại.`) : empty('Chủ đề này chưa có trắc nghiệm.')) +
      scs.filter((s) => QUIZZES[s.meta.id]).map((s) => { const best = st.quizBest[s.meta.id.slice(0, 3)] || 0, d = scenarioDone(s.meta.id.slice(0, 3), st); return `<button class="rm-item${d ? ' done' : ''}" data-ls-quiz="${s.meta.id}"><span>🎯</span>${esc(s.meta.titleVi)} <small>· tốt nhất ${Math.round((best / QUIZ_LEN) * 100)}%</small></button>`; }).join('') +
      (t.quiz ? `<button class="rm-item" data-ls-lib="${esc(t.quiz)}"><span>🎯</span>Quiz ôn tập ${esc(t.title)} <small>· ngân hàng ${libCount(t.quiz)} câu</small></button>` : '');
    return (labs.length ? empty('Lab dòng lệnh Cisco IOS mô phỏng, tự chấm theo kết quả. Lab bắt buộc tính vào tiến độ lộ trình.') : empty('Chủ đề này chưa có lab.')) +
      labs.map(([id, core]) => { const L = getLab(id), d = !!st.labsDone[id]; return L ? `<button class="rm-item${d ? ' done' : ''}" data-ls-lab="${id}"><span>${d ? '✓' : '○'}</span><b>${id}</b> ${esc(L.title)}${core ? ' <small>· bắt buộc</small>' : ''}</button>` : ''; }).join('');
  }

  function render() {
    const st = readState(), p = topicProgress(t, st);
    modal.innerHTML = `<div class="modal-h"><span>📘 ${esc(t.ref)} · ${esc(t.title)}</span><button id="ls-back">← Lộ trình</button><button class="modal-x" aria-label="Đóng">✕</button></div>` +
      `<div class="modal-b rm-body"><p class="ls-meta">${esc(stage.name)}${stage.weight ? ` · ${stage.weight}% đề thi` : ''}${stage.optional ? '' : ` · tiến độ <b class="${p.complete ? 'ok' : ''}">${p.done}/${p.total}</b>${p.complete ? ' ✓' : ''}`}</p>` +
      `<div class="ls-tabs" role="tablist">${TABS.map(([id, label]) => `<button role="tab" aria-selected="${id === lessonTab}" class="${id === lessonTab ? 'on' : ''}" data-tab="${id}">${label} <small>${count[id]}</small></button>`).join('')}</div>` +
      `<div class="ls-body" role="tabpanel">${body(st)}</div></div>`;
    modal.querySelector('.modal-x').onclick = close;
    modal.querySelector('#ls-back').onclick = () => { close(); openRoadmap(o); };
    modal.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { lessonTab = b.dataset.tab; render(); }));
    modal.querySelector('#ls-read')?.addEventListener('change', (e) => { const r = load('roadmap-read', {}); if (e.target.checked) r[key] = true; else delete r[key]; save('roadmap-read', r); render(); });
    modal.querySelectorAll('[data-ls-sc]').forEach((b) => (b.onclick = () => { close(); o.openScenario?.(b.dataset.lsSc); }));
    modal.querySelectorAll('[data-ls-quiz]').forEach((b) => (b.onclick = () => { close(); o.openQuiz?.(b.dataset.lsQuiz); }));
    modal.querySelectorAll('[data-ls-lib]').forEach((b) => (b.onclick = () => { close(); startLibQuiz(b.dataset.lsLib, t.title); }));
    modal.querySelectorAll('[data-ls-lab]').forEach((b) => (b.onclick = () => { close(); o.openLab?.(b.dataset.lsLab); }));
  }
  back.onclick = (e) => { if (e.target === back) close(); };
  document.addEventListener('keydown', onEsc);
  render();
  document.body.appendChild(back);
}

/** o.openLab(id), o.openScenario(fullId), o.openExam() */
export function openRoadmap(o = {}) {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-roadmap';
  const modal = document.createElement('div');
  modal.className = 'modal rm-modal';
  back.appendChild(modal);
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }
  const openStages = new Set();

  const labRow = (id, done) => `<button class="rm-item${done ? ' done' : ''}" data-lab="${id}"><span>${done ? '✓' : '○'}</span><b>${id}</b> ${esc(getLab(id).title)}</button>`;
  const topicHtml = (t, st, isNext, optional) => {
    const more = [...t.more, ...(t.shared || [])];
    const p = topicProgress(t, st);
    return `<article class="rm-topic${p.complete && !optional ? ' done' : ''}${isNext ? ' next' : ''}"${isNext ? ' id="rm-next"' : ''}>` +
      `<header><span class="rm-ref">${esc(t.ref)}</span><h4>${esc(t.title)}</h4>${optional ? '' : `<span class="rm-count">${p.done}/${p.total}</span>`}<button class="rm-open" data-open="${esc(topicKey(t))}">📘 Mở bài</button></header>` +
      `<div class="rm-read">${t.lessons.map((n) => `<a href="${lessonLink(n)}" target="_blank" rel="noopener">📖 Bài ${n}</a>`).join('')}` +
      (t.docs || []).map((d) => `<a href="${lessonHref(d.path)}" target="_blank" rel="noopener">📖 ${esc(d.label)}</a>`).join('') +
      (optional ? '' : `<label><input type="checkbox" data-read="${esc(topicKey(t))}"${st.read[topicKey(t)] ? ' checked' : ''}> Đã nắm lý thuyết</label>`) + `</div>` +
      (t.notes ? `<details class="rm-notes"><summary>📝 Bài đọc ngắn</summary><ul>${t.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></details>` : '') +
      t.sc.map((id) => { const d = !optional && scenarioDone(id, st); return `<button class="rm-item${d ? ' done' : ''}" data-sc="${id}"><span>${d ? '✓' : '○'}</span><b>Xem gói tin</b> ${esc(scenarioOf(id).meta.titleVi)}, rồi làm 🎯 Quiz</button>`; }).join('') +
      (t.quiz ? `<button class="rm-item" data-libquiz="${esc(t.quiz)}" data-title="${esc(t.title)}"><span>🎯</span><b>${t.quiz === 'Wireshark' ? 'Bài tập đọc gói' : 'Quiz ôn tập'}</b> ${Math.min(LIB_LEN, libCount(t.quiz))} câu mỗi lượt · ngân hàng ${libCount(t.quiz)} câu, lượt sau ưu tiên câu chưa gặp</button>` : '') +
      t.core.map((id) => labRow(id, !!st.labsDone[id])).join('') +
      (more.length ? `<details class="rm-more"><summary>${optional ? 'Lab' : 'Lab luyện thêm'} (${more.filter((id) => st.labsDone[id]).length}/${more.length})</summary>${more.map((id) => labRow(id, !!st.labsDone[id])).join('')}</details>` : '') +
      (t.gap ? `<p class="rm-gap">⚠ App ${esc(t.gap)}.</p>` : '') + `</article>`;
  };

  function render() {
    const st = readState(), P = roadmapProgress(st);
    if (!openStages.size && P.next) openStages.add(P.next.stage.id);
    modal.innerHTML = `<div class="modal-h"><span>🧭 Lộ trình: CCNA, CCNP, Security, System</span><button class="modal-x" aria-label="Đóng">✕</button></div>` +
      `<div class="modal-b rm-body"><div class="rm-sum"><div class="rm-bar" role="progressbar" aria-valuenow="${P.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Tiến độ lộ trình"><i style="width:${P.pct}%"></i></div>` +
      `<div class="rm-sumt"><b>${P.pct}%</b> · ${P.done}/${P.total} việc bắt buộc${P.next ? `<button id="rm-go" class="btn-accent">▶ Học tiếp: ${esc(P.next.topic.ref)} ${esc(P.next.topic.title)}</button>` : ' · Đã xong, sẵn sàng thi thử'}</div></div>` +
      planHtml(st, openStages) +
      `<details class="rm-stage rm-box" data-stage="x-docs"${openStages.has('x-docs') ? ' open' : ''}><summary>📚 Giáo trình CCNP (${CCNP_DOCS.length})</summary><div class="rm-read">${CCNP_DOCS.map((d) => `<a href="${lessonHref(d.path)}" target="_blank" rel="noopener">${esc(d.label)}</a>`).join('')}</div></details>` +
      ROADMAP.map((stage) => {
        const ps = stage.topics.map((t) => topicProgress(t, st));
        const pct = Math.round((ps.reduce((n, p) => n + p.done, 0) / ps.reduce((n, p) => n + p.total, 0)) * 100);
        const count = stage.optional ? '' : `<span class="rm-count">${ps.filter((p) => p.complete).length}/${ps.length} chủ đề</span><span class="rm-ring${pct === 100 ? ' all' : ''}" style="--p:${pct}" title="Đã xong ${pct}% việc bắt buộc">${pct === 100 ? '✓' : pct + '%'}</span>`;
        return `<details class="rm-stage" data-stage="${stage.id}"${openStages.has(stage.id) ? ' open' : ''}><summary><i class="rm-ico" aria-hidden="true">${STAGE_ICON[stage.id] || '📘'}</i><b>${esc(stage.name)}</b>${stage.weight ? `<span class="rm-w">${stage.weight}% đề thi</span>` : ''}${count}</summary><div class="rm-topics">` +
          stage.topics.map((t) => topicHtml(t, st, P.next?.topic === t, stage.optional)).join('') + `</div></details>`;
      }).join('') +
      `<div class="rm-exam"><button id="rm-exam">🎓 Thi thử CCNA</button></div></div>`;
    modal.querySelector('.modal-x').onclick = close;
    modal.querySelector('#rm-exam').onclick = () => { close(); o.openExam?.(); };
    modal.querySelector('#rm-place').onclick = () => { close(); o.openExam?.(); };
    modal.querySelectorAll('[data-plan]').forEach((el) => (el.onchange = () => {
      const cfg = load('roadmap-plan', { date: '', weeks: 8, hours: 8, skip: true }), k = el.dataset.plan;
      cfg[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(1, +el.value || 1) : el.value;
      save('roadmap-plan', cfg);
      const top = modal.querySelector('.rm-body').scrollTop;
      render();
      modal.querySelector('.rm-body').scrollTop = top;
    }));
    const go = modal.querySelector('#rm-go');
    if (go) go.onclick = () => modal.querySelector('#rm-next')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    modal.querySelectorAll('.rm-stage').forEach((d) => (d.ontoggle = () => { if (d.open) openStages.add(d.dataset.stage); else openStages.delete(d.dataset.stage); }));
    modal.querySelectorAll('[data-lab]').forEach((b) => (b.onclick = () => { close(); o.openLab?.(b.dataset.lab); }));
    modal.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openLesson(b.dataset.open, o)));
    modal.querySelectorAll('[data-libquiz]').forEach((b) => (b.onclick = () => { close(); startLibQuiz(b.dataset.libquiz, b.dataset.title); }));
    modal.querySelectorAll('[data-sc]').forEach((b) => (b.onclick = () => { close(); o.openScenario?.(scenarioOf(b.dataset.sc).meta.id); }));
    modal.querySelectorAll('[data-read]').forEach((c) => (c.onchange = () => {
      const read = load('roadmap-read', {});
      if (c.checked) read[c.dataset.read] = true; else delete read[c.dataset.read];
      save('roadmap-read', read);
      const top = modal.querySelector('.rm-body').scrollTop;
      render();
      modal.querySelector('.rm-body').scrollTop = top;
    }));
  }
  back.onclick = (e) => { if (e.target === back) close(); };
  document.addEventListener('keydown', onEsc);
  render();
  document.body.appendChild(back);
}
