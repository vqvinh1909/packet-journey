// ui/home.js — "🏠 Trang chủ": học tiếp chủ đề nào, đã xong bao nhiêu, cần ôn gì, lối vào nhanh các phần.
import { esc } from './topo.js';
import { SCENARIOS, GROUPS, getScenario } from '../scenarios/index.js';
import { LABS, getLab } from '../lab/labs.js';
import { roadmapProgress, topicKey, dueReviews } from '../lab/roadmap.js';
import { readState, startLibQuiz } from './roadmap.js';
import { weakReport } from './weak.js';
import { getDone, load, save } from './store.js';
import { groupStats, plainTitle } from './library.js';
import { DECKS, dueCards, streak, lastWeek, dayKey } from '../lab/study.js';

const TILES = [
  ['btn-library', '📦', 'Kho kịch bản', 'Xem gói tin từng bước'],
  ['btn-roadmap', '🧭', 'Lộ trình', 'Học theo đề cương CCNA'],
  ['btn-lab', '🧪', 'Lab CLI', 'Gõ lệnh Cisco thật'],
  ['btn-basics', '🌱', 'Nền tảng', 'Mới học mạng thì vào đây'],
  ['btn-osi', '🧊', 'Mô hình OSI', '7 tầng dạng 3D'],
  ['btn-canvas', '✏️', 'Vẽ mạng', 'Kéo thả sơ đồ'],
  ['btn-subnet', '🧮', 'Luyện subnet', 'Có giải từng bước'],
  ['btn-cases', '🕵️', 'Điều tra sự cố', 'Nhận ticket, tìm nguyên nhân'],
  ['btn-openpcap', '📂', 'Mở .pcap', 'Xem file Wireshark của bạn'],
  ['btn-trouble', '🔧', 'Quiz sự cố', 'Đoán nguyên nhân lỗi'],
  ['btn-exam', '🎓', 'Thi thử CCNA', 'Chấm thang 1000'],
  ['btn-glossary', '📘', 'Từ điển', 'Tra thuật ngữ'],
  ['btn-cards', '🃏', 'Thẻ nhớ', 'Thuộc cổng, lệnh, từ'],
];

/** Kịch bản nên xem tiếp: cái chưa xem đầu tiên theo thứ tự nhóm, tính từ sau kịch bản `after` rồi vòng lại đầu. */
export function nextScenario(done, after = '') {
  const order = GROUPS.flatMap(([, ids]) => ids), k = order.indexOf(after.slice(0, 3)) + 1;
  const n = [...order.slice(k), ...order.slice(0, k)].find((x) => !done[SCENARIOS.find((s) => s.meta.id.startsWith(x + '-')).meta.id]);
  return n ? SCENARIOS.find((s) => s.meta.id.startsWith(n + '-')) : null;
}

/** o: startTour(), openScenario(id), openLab(id), openQuiz(id), openLesson(key), openGroup(i), press(idNút), scenarioId */
export function openHome(o) {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-home';
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }

  const st = readState(), P = roadmapProgress(st), done = getDone();
  const nSc = SCENARIOS.filter((s) => done[s.meta.id]).length, nLab = LABS.filter((l) => st.labsDone[l.id]).length;
  const best = Math.max(0, ...load('ccna-exam-hist', []).filter((h) => h.mode !== 'sec').map((h) => h.score || 0));
  const stat = (id, n, total, label, c) => `<button data-press="${id}"><b>${n}${total ? `<small>/${total}</small>` : ''}</b><span>${label}</span><i style="--p:${total ? (n / total) * 100 : n / 10};--c:var(${c})"></i></button>`;
  const row = (attr, icon, text, note = '') => `<button class="hm-row" ${attr}><span aria-hidden="true">${icon}</span>${esc(text)}${note ? `<small>${esc(note)}</small>` : ''}</button>`;

  const cur = getScenario(o.scenarioId), lab = getLab(load('lab-cur', '')), next = nextScenario(done);
  const going = (cur && cur !== next ? row( // trùng việc hôm nay thì khỏi nhắc hai lần
    `data-sc="${cur.meta.id}"`, '📦', cur.meta.titleVi, done[cur.meta.id] ? 'đã xem' : 'đang xem') : '') +
    (lab ? row(`data-lab="${lab.id}"`, '🧪', `${lab.id} ${lab.title}`, st.labsDone[lab.id] ? 'đã xong' : 'đang làm') : '');
  const due = dueReviews(load('review', {}));
  // việc hôm nay: một kịch bản mới, một quiz của bài đã xem mà chưa đạt, một lượt thẻ nhớ
  const groups = groupStats(), items = groups.flatMap((g) => g.items);
  const quizTodo = items.filter((x) => x.seen && !(x.pct >= 60)).sort((a, b) => (a.pct ?? -1) - (b.pct ?? -1))[0]?.s;
  const cards = load('cards', {}), nCard = DECKS.reduce((n, d) => n + dueCards(d.cards, cards).length, 0), nWrong = Object.keys(load('quiz-wrong', {})).length;
  const today = (next ? row(`data-sc="${next.meta.id}"`, '📦', plainTitle(next.meta.titleVi), 'xem kịch bản') : '') +
    (quizTodo ? row(`data-quiz="${quizTodo.meta.id}"`, '🎯', plainTitle(quizTodo.meta.titleVi), 'làm quiz') : '') +
    row('data-press="btn-cards"', '🃏', nCard ? `Ôn ${nCard} thẻ tới hạn` : 'Học 20 thẻ mới', 'thẻ nhớ') +
    (nWrong ? row('data-press="btn-wrong"', '📕', `Làm lại ${Math.min(nWrong, 20)} câu sai`, `sổ có ${nWrong} câu`) : '');
  const days = load('days', []), run = streak(days);
  const area = (g, i) => `<button class="hm-area" data-group="${i}"><span>${g.icon} ${esc(g.name)}</span><i style="--p:${(g.seen / g.items.length) * 100}"></i><small>${g.seen}/${g.items.length} đã xem</small><small class="${g.score == null ? '' : g.score >= 60 ? 'good' : 'low'}">${g.score == null ? 'chưa làm quiz' : `quiz ${g.score}%`}</small></button>`;
  const weak = weakReport().scores.filter((s) => s.score != null && s.score < 70).sort((a, b) => a.score - b.score).slice(0, 3);

  back.innerHTML = `<div class="modal"><div class="modal-h"><span>🏠 Trang chủ</span><button class="modal-x" aria-label="Đóng">✕</button></div><div class="modal-b"><div class="hm">` +
    (nSc || load('tour', false) ? '' : '<section class="hm-new"><p><b>Lần đầu dùng app?</b> Xem chỉ dẫn từng nút, mất khoảng một phút.</p><button class="btn-accent" data-tour="1">▶ Xem chỉ dẫn</button><button data-tour="">Bỏ qua</button></section>') +
    `<section class="hm-hero"><div class="hm-ring" style="--p:${P.pct}">${P.pct}%</div><div>` +
    (P.next ? `<h2>${P.done ? 'Học tiếp' : 'Bắt đầu'}: ${esc(P.next.topic.title)}</h2><p>${esc(P.next.stage.name)} · đã xong ${P.done}/${P.total} việc trong lộ trình CCNA</p></div><button data-next>▶ ${P.done ? 'Học tiếp' : 'Bắt đầu học'}</button>`
      : `<h2>Đã xong lộ trình CCNA</h2><p>Làm đề đầy đủ để kiểm tra lại.</p></div><button data-press="btn-exam">🎓 Thi thử</button>`) + `</section>` +
    `<div class="hm-cols hm-top"><section class="hm-card"><h3>☀️ Việc hôm nay</h3>${today}</section>` +
    `<section class="hm-card hm-days"><h3>🔥 ${run ? `${run} ngày liên tiếp` : 'Chuỗi ngày học'}</h3><div class="hm-week">${lastWeek(days).map((d) => `<span class="${d.on ? 'on' : ''}${d.today ? ' today' : ''}" title="${d.on ? 'Có học' : 'Chưa học'}"><i>${d.on ? '✓' : ''}</i>${d.label}</span>`).join('')}</div>` +
    `<p>${days.includes(dayKey()) ? 'Hôm nay đã học. Mai quay lại nhé.' : run ? 'Hôm nay chưa học. Làm một việc bên cạnh để giữ chuỗi.' : 'Xem hết một kịch bản, trả lời một câu quiz hoặc ôn một thẻ là tính một ngày.'}</p></section></div>` +
    `<section class="hm-stats">${stat('btn-roadmap', P.done, P.total, 'việc trong lộ trình', '--accent')}${stat('btn-library', nSc, SCENARIOS.length, 'kịch bản đã xem', '--l4')}${stat('btn-lab', nLab, LABS.length, 'lab đã xong', '--l25')}` +
    `<button data-press="btn-exam"><b>${best || '—'}<small>${best ? '/1000' : ''}</small></b><span>${best ? 'điểm thi thử cao nhất' : 'chưa thi thử lần nào'}</span><i style="--p:${best / 10};--c:var(--changed)"></i></button></section>` +
    `<div class="hm-cols">${going ? `<section class="hm-card"><h3>📌 Làm tiếp</h3>${going}</section>` : ''}` +
    `<section class="hm-card"><h3>🔁 Cần ôn hôm nay${due.length ? ` (${due.length})` : ''}</h3>${due.length ? due.slice(0, 4).map(([id, e]) => row(id.startsWith('lib-') ? `data-lib="${esc(id.slice(4))}" data-title="${esc(e.title)}"` : `data-quiz="${esc(id)}"`, '🎯', e.title)).join('') : '<p>Chưa có bài tới hạn. Quiz dưới 70% sẽ được nhắc lại ở đây.</p>'}` +
    (weak.length ? `<h3 style="margin-top:14px">⚠️ Đang yếu</h3>${weak.map((w) => row('data-press="btn-weak"', '📉', w.topic, `${w.score}/100`)).join('')}` : '') + `</section></div>` +
    `<section class="hm-card"><h3>📊 Từng mảng kiến thức</h3><div class="hm-areas">${groups.map(area).join('')}</div></section>` +
    `<section class="hm-tiles">${TILES.map(([id, i, t, d]) => `<button data-press="${id}"><i aria-hidden="true">${i}</i>${t}<small>${d}</small></button>`).join('')}</section>` +
    `<label class="hm-opt"><input type="checkbox" id="hm-show"${load('home', true) ? ' checked' : ''}> Hiện trang chủ mỗi khi mở app</label></div></div></div>`;

  back.onclick = (e) => {
    if (e.target === back || e.target.closest('.modal-x')) return close();
    const b = e.target.closest('.hm button');
    if (!b) return;
    const d = b.dataset;
    if (d.tour === '') { save('tour', true); return b.parentElement.remove(); }
    close();
    if (d.tour) return o.startTour();
    if ('next' in d) o.openLesson(topicKey(P.next.topic));
    else if (d.press) o.press(d.press);
    else if (d.group) o.openGroup(+d.group);
    else if (d.sc) { if (d.sc !== o.scenarioId) o.openScenario(d.sc); } // đang xem dở thì giữ nguyên bước
    else if (d.lab) o.openLab(d.lab);
    else if (d.lib) startLibQuiz(d.lib, d.title);
    else if (d.quiz) o.openQuiz(d.quiz);
  };
  back.querySelector('#hm-show').onchange = (e) => save('home', e.target.checked);
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(back);
}
