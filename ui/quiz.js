// ui/quiz.js — hộp Quiz: mỗi lần một câu, làm xong xem lại câu sai.
// Điểm cao nhất lưu ở `quiz_<id>` theo thang QUIZ_LEN câu, để lượt 10 và lượt 40 câu so được với nhau.

import { esc } from './topo.js';
import { save, load } from './store.js';
import { trackLab } from './weak.js';
import { nextReview } from '../lab/roadmap.js';
import { noteAnswer } from '../lab/study.js';
import { QUIZ_LEN } from '../scenarios/quizzes.js';

export const LENS = [10, 20, 40];
/** Đảo thứ tự lựa chọn khi làm lại, để nhớ nội dung chứ không nhớ vị trí. */
export function remix(item, rnd = Math.random) {
  const o = item.options.map((t, i) => ({ t, ok: i === item.correct, r: rnd() })).sort((a, b) => a.r - b.r);
  return { ...item, options: o.map((x) => x.t), correct: o.findIndex((x) => x.ok) };
}
const pctOf = (n, total) => Math.round((n / total) * 100);

/**
 * o.again(n?)  mở lượt mới (n = số câu); không có thì ẩn nút
 * o.sizes      hiện nút chọn 10 / 20 / 40 câu
 * o.next       { title, open } kịch bản nên xem tiếp, hiện ở màn kết quả
 * o.practice   lượt luyện lại: không tính kỷ lục và lịch ôn
 */
export function openQuiz(scenarioId, titleVi, quiz, o = {}) {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = o.practice === 'book' ? 'btn-wrong' : 'btn-quiz';
  back.innerHTML = `<div class="modal"><div class="modal-h"><span>🎯 Quiz — ${esc(titleVi)}</span><button class="modal-x" aria-label="Đóng">✕</button></div>` +
    `<div class="modal-score qz-top" id="q-score"></div><div class="modal-b" id="q-body"></div></div>`;
  const top = back.querySelector('#q-score'), body = back.querySelector('#q-body');
  const picks = quiz.map(() => null), best = o.practice ? null : load(`quiz_${scenarioId}`, null);
  const right = () => picks.filter((p, i) => p === quiz[i].correct).length;
  let cur = 0, finished = false;

  function drawTop() {
    const done = picks.filter((p) => p != null).length;
    top.innerHTML = `<div class="qz-line"><b>${finished ? 'Kết quả' : `Câu ${cur + 1}/${quiz.length}`}</b><span>đúng ${right()}/${done}${best != null ? ` · kỷ lục ${pctOf(best, QUIZ_LEN)}%` : ''}</span>` +
      (o.sizes && !done ? `<span class="chips qz-len">Số câu: ${LENS.map((n) => `<button data-len="${n}" aria-pressed="${n === quiz.length}">${n}</button>`).join('')}</span>` : '') + `</div>` +
      `<div class="qz-dots">${quiz.map((it, i) => `<button data-go="${i}" aria-label="Câu ${i + 1}" class="${picks[i] == null ? '' : picks[i] === it.correct ? 'ok' : 'bad'}${i === cur && !finished ? ' on' : ''}"></button>`).join('')}</div>`;
  }

  function drawQuestion() {
    const item = quiz[cur], pick = picks[cur], left = picks.some((p, i) => p == null && i !== cur);
    const cls = (i) => (pick == null ? '' : i === item.correct ? ' right' : i === pick ? ' wrong' : '');
    body.innerHTML = `<div class="quiz-q">${item.from ? `<span class="quiz-from">${esc(item.from)}</span>` : ''}<div class="quiz-qt">${esc(item.q)}</div>` +
      // bài tập Wireshark: danh sách gói đi kèm câu hỏi
      (item.table ? `<div class="dev-table quiz-table"><table><tr>${item.table.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${item.table.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(String(c))}</td>`).join('')}</tr>`).join('')}</table></div>` : '') +
      `<div class="quiz-opts">${item.options.map((t, i) => `<button class="quiz-opt${cls(i)}" data-o="${i}"${pick == null ? '' : ' disabled'}><kbd>${i + 1}</kbd><span>${esc(t)}</span></button>`).join('')}</div>` +
      (pick != null ? `<div class="quiz-ex" role="status"><b class="${pick === item.correct ? 'good' : 'low'}">${pick === item.correct ? '✓ Đúng.' : '✗ Chưa đúng.'}</b> ${esc(item.explainVi || '')}</div>` : '') +
      `<div class="qz-nav"><button data-go="${cur - 1}"${cur ? '' : ' disabled'}>← Câu trước</button>` +
      `<button class="${pick == null ? '' : 'btn-accent'}" data-next>${left ? (pick == null ? 'Bỏ qua →' : 'Câu tiếp →') : 'Xem kết quả'}</button></div>` +
      `<p class="qz-hint">Phím 1–${item.options.length} để chọn, Enter để sang câu tiếp, ← → để đi lại.</p></div>`;
    drawTop();
    body.scrollTop = 0;
  }

  function drawResult() {
    finished = true;
    const n = right(), pct = pctOf(n, quiz.length), wrong = quiz.map((it, i) => [it, i]).filter(([it, i]) => picks[i] !== it.correct);
    body.innerHTML = `<div class="qz-end"><div class="rm-ring qz-ring" style="--p:${pct}">${pct}%</div><h2>${n}/${quiz.length} câu đúng</h2>` +
      `<p>${pct >= 90 ? 'Rất chắc. Sang bài mới được rồi.' : pct >= 60 ? 'Đạt. Xem lại các câu sai bên dưới cho chắc.' : 'Chưa đạt 60%. Xem lại kịch bản rồi làm lượt nữa.'}</p>` +
      `<div class="qz-acts">${wrong.length ? `<button class="btn-accent" data-act="redo">🔁 Làm lại ${wrong.length} câu sai</button>` : ''}${o.again ? '<button data-act="again">🎯 Lượt mới</button>' : ''}` +
      `${o.next ? `<button data-act="next">▶ ${esc(o.next.title)}</button>` : ''}<button data-act="close">Đóng</button></div></div>` +
      (wrong.length ? `<div class="quiz-q"><h3>Các câu cần xem lại</h3>${wrong.map(([it, i]) => `<div class="qz-rev"><b>${esc(it.q)}</b>${picks[i] != null ? `<p class="low">✗ ${esc(it.options[picks[i]])}</p>` : ''}<p class="good">✓ ${esc(it.options[it.correct])}</p><p>${esc(it.explainVi || '')}</p></div>`).join('')}` +
        `<p class="qz-hint">Các câu trả lời sai đã vào 📕 Sổ câu sai.</p></div>` : '');
    drawTop();
    body.scrollTop = 0;
  }

  function finish() {
    if (!o.practice) {
      const score = Math.round((right() / quiz.length) * QUIZ_LEN);
      if (score > (best ?? 0) || best == null) save(`quiz_${scenarioId}`, score);
      const rev = load('review', {}), next = nextReview(rev[scenarioId], right() / quiz.length); // lịch ôn cách quãng, hiện ở Trang chủ và Lộ trình
      if (next) rev[scenarioId] = { ...next, title: titleVi }; else delete rev[scenarioId];
      save('review', rev);
    }
    drawResult();
  }

  const go = (i) => { if (i >= 0 && i < quiz.length) { finished = false; cur = i; drawQuestion(); } };
  function answer(i) {
    const item = quiz[cur];
    if (finished || picks[cur] != null || i >= item.options.length) return;
    picks[cur] = i;
    const ok = i === item.correct;
    trackLab('quiz', { id: 'scn:' + scenarioId, title: titleVi }, { ok, task: { text: item.q } });
    save('quiz-wrong', noteAnswer(load('quiz-wrong', {}), item, ok, item.title || titleVi));
    drawQuestion();
    body.querySelector('[data-next]').focus({ preventScroll: true });
  }
  function next() {
    const open = picks.map((p, i) => (p == null ? i : -1)).filter((i) => i >= 0 && i !== cur);
    if (open.length) go(open.find((i) => i > cur) ?? open[0]);
    else if (picks[cur] != null) finish();
  }
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
  const act = {
    close, again: () => o.again(quiz.length), next: () => { close(); o.next.open(); },
    redo: () => openQuiz(scenarioId, titleVi, quiz.filter((it, i) => picks[i] !== it.correct).map((it) => remix(it)), { ...o, sizes: false, practice: o.practice || 'redo' }),
  };
  function onKey(e) {
    if (!back.isConnected) return document.removeEventListener('keydown', onKey);
    if (e.key === 'Escape') return close();
    if (e.ctrlKey || e.metaKey || e.altKey || finished) return;
    if (/^[1-9]$/.test(e.key)) answer(e.key - 1);
    else if (e.key === 'ArrowLeft') go(cur - 1);
    else if (e.key === 'ArrowRight') go(cur + 1);
    else if (e.key === 'Enter' && picks[cur] != null && !e.target.closest?.('button')) next(); // đang đứng ở nút thì Enter tự bấm nút đó
  }

  back.onclick = (e) => {
    const b = e.target.closest('button'), d = b?.dataset;
    if (e.target === back || b?.classList.contains('modal-x')) return close();
    if (!b) return;
    if (d.o) answer(+d.o);
    else if ('next' in d) next();
    else if (d.go) go(+d.go);
    else if (d.len) o.again(+d.len);
    else if (d.act) act[d.act]();
  };
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back);
  drawQuestion();
}

/** "📕 Sổ câu sai": làm lại tối đa 20 câu sai, câu cũ nhất trước; đúng thì câu ra khỏi sổ. */
export function openWrongBook(o = {}) {
  const items = Object.values(load('quiz-wrong', {})).slice(0, 20).map((x) => remix({ ...x, from: x.title }));
  if (items.length) return openQuiz('wrong', 'Sổ câu sai', items, { practice: 'book', again: () => openWrongBook(o) });
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-wrong';
  back.innerHTML = `<div class="modal"><div class="modal-h"><span>📕 Sổ câu sai</span><button class="modal-x" aria-label="Đóng">✕</button></div><div class="modal-b"><div class="qz-end"><h2>Sổ đang trống</h2>` +
    `<p>Câu quiz nào trả lời sai sẽ tự vào đây để bạn làm lại. Trả lời đúng thì câu đó ra khỏi sổ.</p><div class="qz-acts"><button class="btn-accent" data-act="quiz">🎯 Làm quiz kịch bản đang xem</button></div></div></div></div>`;
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }
  back.onclick = (e) => {
    if (e.target === back || e.target.closest('.modal-x')) close();
    else if (e.target.closest('[data-act]')) { close(); o.quiz(); }
  };
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(back);
}
