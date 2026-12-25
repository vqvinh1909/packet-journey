// ui/trouble.js — modal "🔧 Quiz sự cố": câu trắc nghiệm xử lý sự cố (lab/trouble.js), chọn nhóm và độ khó,
// hai chế độ: luyện từng câu (chọn là chấm ngay) và 📝 Làm bài thi (n câu một lần, chọn lại thoải mái, bấm Nộp bài mới chấm,
// xem điểm và đáp án từng câu). Thống kê theo nhóm và lịch sử bài thi lưu localStorage "trouble-stats", "trouble-runs", "trouble-opt".
import { esc } from './topo.js';
import * as T from '../lab/trouble.js';
import { load, save } from './store.js';

export function openTrouble() {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-trouble';
  const modal = document.createElement('div');
  modal.className = 'modal sn-modal';
  back.appendChild(modal);
  const opt = load('trouble-opt', { cat: 'mix', level: 0 });
  modal.innerHTML =
    `<div class="modal-h"><span>🔧 Quiz sự cố</span><button class="modal-x" aria-label="đóng">✕</button></div>` +
    `<div class="sn-bar">` +
    `<select id="tq-cat" title="Nhóm sự cố"><option value="mix">🔀 Trộn mọi nhóm</option>${Object.entries(T.CATS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>` +
    `<select id="tq-level" title="Độ khó"><option value="0">Mọi mức</option>${Object.entries(T.LEVEL_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>` +
    `<select id="tq-n" title="Số câu của bài thi">${[10, 20, 30, 50].map((n) => `<option value="${n}">${n} câu</option>`).join('')}</select>` +
    `<button id="tq-exam" title="Làm nhiều câu một lần rồi nộp bài để xem điểm">📝 Làm bài thi</button>` +
    `<button id="tq-single" title="Luyện từng câu, chấm ngay">🎯 Từng câu</button>` +
    `<button id="tq-stats-btn">📈 Thống kê</button></div>` +
    `<div class="modal-b" id="tq-scroll"><div class="sn-body" id="tq-body"></div></div>`;
  const $ = (sel) => modal.querySelector(sel);
  $('#tq-cat').value = opt.cat;
  $('#tq-level').value = String(opt.level);
  const body = $('#tq-body');
  const seen = new Set();
  let q = null, answered = false, exam = null;

  function next() {
    exam = null;
    const got = T.pick($('#tq-cat').value, +$('#tq-level').value, Math.random, seen);
    answered = false;
    if (!got) { body.innerHTML = '<div class="sn-meta">Không có câu nào khớp bộ lọc này.</div>'; q = null; return; }
    q = got.q;
    body.innerHTML =
      `<div class="sn-meta">${esc(T.CATS[q.cat])} · ${T.LEVEL_LABEL[q.level]}</div>` +
      `<div class="sn-q">${esc(q.text)}</div>` +
      (q.ev ? `<pre class="tq-ev">${esc(q.ev)}</pre>` : '') +
      `<div class="tq-opts">${q.options.map((o, i) => `<button class="tq-opt" data-i="${i}"><b>${'ABCD'[i]}</b><span>${esc(o)}</span></button>`).join('')}</div>` +
      `<div id="tq-result"></div>`;
    body.querySelectorAll('.tq-opt').forEach((b) => { b.onclick = () => answer(+b.dataset.i); });
  }

  function answer(i) {
    if (answered || !q) return;
    answered = true;
    const ok = i === q.correct;
    save('trouble-stats', T.addStat(load('trouble-stats', {}), q.cat, ok));
    body.querySelectorAll('.tq-opt').forEach((b) => {
      const k = +b.dataset.i;
      b.disabled = true;
      if (k === q.correct) b.classList.add('ok');
      else if (k === i) b.classList.add('bad');
    });
    $('#tq-result').innerHTML =
      `<div class="sn-verdict ${ok ? 'ok' : 'bad'}">${ok ? '✅ Đúng' : '❌ Chưa đúng'}</div>` +
      `<div class="sn-steps"><b>Giải thích</b><p>${esc(q.why)}</p></div>` +
      `<div class="sn-act"><button class="btn-accent" id="tq-next">Câu tiếp →</button></div>`;
    $('#tq-next').onclick = next;
  }

  function showStats() {
    q = null; answered = true; exam = null;
    const rows = T.statRows(load('trouble-stats', {}));
    const runs = load('trouble-runs', []);
    body.innerHTML =
      `<table class="sn-tbl"><tr><th>Nhóm</th><th>Số câu</th><th>Tỉ lệ đúng</th></tr>` +
      rows.map((r) => `<tr><td>${esc(r.label)}</td><td>${r.n}</td><td>${r.rate == null ? '—' : `<span class="sn-rate" style="--w:${Math.round(r.rate * 100)}%">${Math.round(r.rate * 100)}%</span>`}</td></tr>`).join('') +
      `</table>` +
      `<div class="sn-meta">Bài thi gần đây: ${runs.length ? runs.slice(0, 6).map((h) => `${h.ok}/${h.n} (${Math.round((h.ok / h.n) * 100)}%)`).join(' · ') : 'chưa có'}</div>` +
      `<div class="sn-act"><button class="btn-accent" id="tq-free">Luyện tiếp</button><button id="tq-reset">Xoá thống kê</button></div>`;
    $('#tq-free').onclick = next;
    $('#tq-reset').onclick = () => { if (confirm('Xoá toàn bộ thống kê Quiz sự cố?')) { save('trouble-stats', {}); save('trouble-runs', []); showStats(); } };
  }


  // ---------------------------------------------------------------- bài thi nhiều câu
  function startExam() {
    const qs = T.makeSet($('#tq-cat').value, +$('#tq-level').value, +$('#tq-n').value);
    if (!qs.length) { body.innerHTML = '<div class="sn-meta">Không có câu nào khớp bộ lọc này.</div>'; exam = null; return; }
    q = null; answered = true;
    exam = { qs, picks: qs.map(() => -1), done: false, onlyWrong: false };
    renderExam();
    $('#tq-scroll').scrollTop = 0;
  }
  const examDirty = () => exam && !exam.done && exam.picks.some((p) => p >= 0);
  function renderExam() {
    const { qs, picks, done } = exam;
    const ok = done ? qs.filter((x, i) => picks[i] === x.correct).length : 0;
    const left = picks.filter((p) => p < 0).length;
    const head = done
      ? `<div class="tq-bar tq-score"><div class="sn-verdict ${ok / qs.length >= 0.7 ? 'ok' : 'bad'}">Kết quả: đúng ${ok}/${qs.length} (${Math.round((ok / qs.length) * 100)}%)${left ? ` · bỏ trống ${left}` : ''}</div>` +
        `<div class="sn-act"><button class="btn-accent" id="tq-again">📝 Làm bộ khác</button><button id="tq-wrong">${exam.onlyWrong ? 'Xem tất cả' : 'Chỉ xem câu sai'}</button></div></div>`
      : `<div class="tq-bar"><span id="tq-prog">Đã trả lời ${qs.length - left}/${qs.length}</span><button class="btn-accent" id="tq-submit">Nộp bài</button></div>`;
    const cards = qs.map((x, i) => {
      const bad = done && picks[i] !== x.correct;
      if (done && exam.onlyWrong && !bad) return '';
      const opts = x.options.map((o, k) => {
        const cls = done ? (k === x.correct ? ' ok' : k === picks[i] ? ' bad' : '') : k === picks[i] ? ' sel' : '';
        return `<button class="tq-opt${cls}" data-q="${i}" data-i="${k}"${done ? ' disabled' : ''}><b>${'ABCD'[k]}</b><span>${esc(o)}</span></button>`;
      }).join('');
      const why = done ? `<div class="sn-steps"><b>${picks[i] < 0 ? '⚪ Bỏ trống' : bad ? '❌ Chưa đúng' : '✅ Đúng'}</b><p>${esc(x.why)}</p></div>` : '';
      return `<div class="tq-card${bad ? ' wrong' : ''}"><div class="sn-meta">Câu ${i + 1} · ${esc(T.CATS[x.cat])} · ${T.LEVEL_LABEL[x.level]}</div><div class="sn-q">${esc(x.text)}</div>` +
        (x.ev ? `<pre class="tq-ev">${esc(x.ev)}</pre>` : '') + `<div class="tq-opts">${opts}</div>${why}</div>`;
    }).join('');
    body.innerHTML = head + (cards || '<div class="sn-meta">Không có câu sai nào, làm tốt lắm.</div>');
    if (!done) {
      body.querySelectorAll('.tq-opt').forEach((b) => {
        b.onclick = () => {
          const i = +b.dataset.q, k = +b.dataset.i;
          exam.picks[i] = exam.picks[i] === k ? -1 : k; // bấm lại để bỏ chọn
          b.parentElement.querySelectorAll('.tq-opt').forEach((o) => o.classList.toggle('sel', +o.dataset.i === exam.picks[i]));
          $('#tq-prog').textContent = `Đã trả lời ${exam.picks.filter((p) => p >= 0).length}/${exam.qs.length}`;
        };
      });
      $('#tq-submit').onclick = submitExam;
    } else {
      $('#tq-again').onclick = () => startExam();
      $('#tq-wrong').onclick = () => { exam.onlyWrong = !exam.onlyWrong; renderExam(); };
    }
  }
  function submitExam() {
    const left = exam.picks.filter((p) => p < 0).length;
    if (left && !confirm(`Còn ${left} câu chưa trả lời (tính là sai). Vẫn nộp bài?`)) return;
    exam.done = true;
    let stats = load('trouble-stats', {});
    exam.qs.forEach((x, i) => { stats = T.addStat(stats, x.cat, exam.picks[i] === x.correct); });
    save('trouble-stats', stats);
    const ok = exam.qs.filter((x, i) => exam.picks[i] === x.correct).length;
    save('trouble-runs', [{ at: Date.now(), n: exam.qs.length, ok, cat: $('#tq-cat').value, level: +$('#tq-level').value }, ...load('trouble-runs', [])].slice(0, 30));
    renderExam();
    $('#tq-scroll').scrollTop = 0;
  }

  const saveOpt = () => save('trouble-opt', { cat: $('#tq-cat').value, level: +$('#tq-level').value });
  const guard = () => !examDirty() || confirm('Bài thi đang làm dở sẽ mất. Tiếp tục?');
  const refresh = () => { saveOpt(); seen.clear(); return exam ? startExam() : next(); };
  $('#tq-cat').onchange = () => { if (guard()) refresh(); };
  $('#tq-level').onchange = () => { if (guard()) refresh(); };
  $('#tq-exam').onclick = () => { if (guard()) startExam(); };
  $('#tq-single').onclick = () => { if (guard()) next(); };
  $('#tq-stats-btn').onclick = () => { if (guard()) showStats(); };

  const onKey = (e) => {
    if (e.key === 'Escape') close();
    else if (e.target.closest?.('select, button')) return; // phím trên ô chọn/nút để trình duyệt xử lý
    else if (q && !answered && /^[1-4]$/.test(e.key)) answer(+e.key - 1);
    else if (q && answered && e.key === 'Enter') next();
  };
  function close() { back.remove(); document.removeEventListener('keydown', onKey); }
  $('.modal-x').onclick = close;
  back.onclick = (e) => { if (e.target === back) close(); };
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back);
  next();
}
