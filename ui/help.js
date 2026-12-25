// ui/help.js — "❓ Hướng dẫn": nên bắt đầu thế nào, mỗi mục dùng để làm gì, và chỉ dẫn từng bước ngay trên màn hình.
import { esc } from './topo.js';
import { getLang } from './i18n.js';
import { save } from './store.js';

const L = (pair) => pair[getLang() === 'en' ? 1 : 0];

const START = [
  ['Chưa biết gì về mạng: mở 🌱 Nền tảng, làm lần lượt 6 bài.', 'New to networking: open 🌱 Basics and do the 6 lessons in order.'],
  ['Đã biết cơ bản: mở 🧭 Lộ trình, học theo thứ tự app gợi ý.', 'Know the basics: open 🧭 Roadmap and follow the suggested order.'],
  ['Mỗi bài: xem kịch bản, làm Quiz, rồi làm một lab cùng chủ đề.', 'For each topic: watch the scenario, take the Quiz, then do a lab on it.'],
  ['Mỗi ngày: mở 🏠 Trang chủ và làm mục "Việc hôm nay".', 'Every day: open 🏠 Home and finish "Today".'],
];

/** [nút, tên, dùng để làm gì] theo đúng thứ tự thanh bên. */
export const ITEMS = [
  ['btn-library', ['📦 Kho kịch bản', '📦 Scenarios'], ['Chọn một tình huống mạng để xem gói tin đi từng bước.', 'Pick a network situation and watch packets move step by step.']],
  ['btn-guess', ['🤔 Đoán bước', '🤔 Guess step'], ['Bật thì kịch bản dừng ở chỗ quan trọng để hỏi bạn trước khi giải thích. Nên bật khi xem lại lần hai.', 'When on, a scenario stops at key points and asks you first. Best on your second viewing.']],
  ['btn-quiz', ['🎯 Quiz', '🎯 Quiz'], ['Câu hỏi về kịch bản đang mở. Làm ngay sau khi xem xong.', 'Questions about the open scenario. Take it right after watching.']],
  ['btn-roadmap', ['🧭 Lộ trình', '🧭 Roadmap'], ['Thứ tự học theo đề cương CCNA, có đánh dấu việc đã xong.', 'Study order from the CCNA topics, with finished items ticked.']],
  ['btn-basics', ['🌱 Nền tảng', '🌱 Basics'], ['Bài ngắn cho người mới và đề tự thiết kế mạng có chấm.', 'Short beginner lessons and graded network design tasks.']],
  ['btn-osi', ['🧊 Mô hình OSI', '🧊 OSI model'], ['Xem 7 tầng dạng 3D và một gói tin đi qua từng tầng.', 'See the 7 layers in 3D and a packet passing through them.']],
  ['btn-glossary', ['📘 Từ điển', '📘 Glossary'], ['Tra thuật ngữ, viết tắt, số cổng khi gặp từ lạ.', 'Look up terms, abbreviations and port numbers.']],
  ['btn-cards', ['🃏 Thẻ nhớ', '🃏 Flashcards'], ['Học thuộc cổng, lệnh, viết tắt. App tự nhắc lại đúng ngày.', 'Memorise ports, commands and abbreviations with timed reviews.']],
  ['btn-lab', ['🧪 Lab CLI', '🧪 CLI labs'], ['Gõ lệnh cấu hình như trên thiết bị Cisco, có chấm tự động.', 'Type commands as on a Cisco device, graded automatically.']],
  ['btn-cases', ['🕵️ Điều tra sự cố', '🕵️ Investigate'], ['Nhận ticket như đi làm: chọn lệnh, tìm bằng chứng, viết báo cáo.', 'Work a ticket: choose commands, find evidence, write the report.']],
  ['btn-trouble', ['🔧 Quiz sự cố', '🔧 Troubleshoot quiz'], ['Câu ngắn: đọc triệu chứng rồi đoán nguyên nhân. Hợp khi có ít thời gian.', 'Quick ones: read the symptom, guess the cause. Good for short breaks.']],
  ['btn-subnet', ['🧮 Luyện subnet', '🧮 Subnetting'], ['Đề chia mạng ngẫu nhiên, có giải từng bước.', 'Random subnetting tasks with worked answers.']],
  ['btn-exam', ['🎓 Thi thử CCNA', '🎓 CCNA mock exam'], ['Đề tính giờ, chấm thang 1000. Làm khi đã học gần xong lộ trình.', 'Timed exam scored out of 1000. Take it near the end of the roadmap.']],
  ['btn-canvas', ['✏️ Vẽ mạng', '✏️ Draw network'], ['Vẽ sơ đồ mạng bằng cách kéo thả.', 'Draw network diagrams by drag and drop.']],
  ['btn-builder', ['🛠️ Tự tạo', '🛠️ Builder'], ['Nhập IP của bạn rồi xem gói ping đi thế nào.', 'Enter your own IPs and see how the ping travels.']],
  ['btn-openpcap', ['📂 Mở .pcap', '📂 Open .pcap'], ['Mở file bắt bằng Wireshark để xem và lọc từng gói.', 'Open a Wireshark capture to view and filter packets.']],
  ['btn-pcap', ['📤 Xuất .pcap', '📤 Export .pcap'], ['Tải gói của kịch bản đang mở về để mở bằng Wireshark.', 'Download the open scenario as a file for Wireshark.']],
  ['btn-cheat', ['📋 Cheat sheet', '📋 Cheat sheet'], ['Tra lệnh theo chủ đề, và xem lại lệnh bạn đã gõ đúng.', 'Commands by topic, plus the ones you have already used.']],
  ['btn-wrong', ['📕 Sổ câu sai', '📕 Wrong answers'], ['Câu trả lời sai tự vào đây. Làm đúng lại thì tự ra.', 'Missed questions land here and leave once you get them right.']],
  ['btn-weak', ['📊 Điểm yếu', '📊 Weak spots'], ['Chủ đề bạn hay sai và lab nên làm tiếp.', 'Topics you often miss and which lab to do next.']],
  ['btn-progress', ['💾 Tiến độ', '💾 Progress'], ['Xuất tiến độ ra file để giữ, hoặc chuyển sang máy khác.', 'Export your progress to keep it or move to another device.']],
];

/** [phần tử cần chỉ, tiêu đề, lời giải thích] */
export const TOUR = [
  ['#btn-library', ['Chọn bài', 'Pick a scenario'], ['Đây là kịch bản đang mở. Bấm vào để chọn bài khác.', 'This is the open scenario. Click it to choose another.']],
  ['.col-mid', ['Sơ đồ mạng', 'Topology'], ['Phong bì chạy trên dây là gói tin. Nút ⛶ ở góc phóng to phần này.', 'The envelope on the wire is the packet. The ⛶ button enlarges this view.']],
  ['.col-right', ['Dòng thời gian', 'Timeline'], ['Bấm ▶ để chạy, hoặc bấm từng bước trong danh sách. Trên bàn phím: phím cách và mũi tên trái, phải.', 'Press ▶ to play, or click any step. Keys: space, left and right arrows.']],
  ['.col-left', ['Ngăn xếp tầng', 'Layer stack'], ['Tầng đang sáng là tầng đang xử lý gói ở bước này. Nút ⇥ thu gọn khung lại.', 'The lit layer is handling the packet at this step. The ⇥ button collapses the panel.']],
  ['#tabs', ['Chi tiết gói tin', 'Packet detail'], ['Mới học thì đọc thẻ Giải thích trước. Cây trường và Hex dành cho khi muốn xem kỹ từng byte.', 'Start with Explanation. Field tree and Hex are for a closer look at the bytes.']],
  ['#btn-guess', ['Đoán bước', 'Guess step'], ['Bật lên thì app hỏi bạn trước khi giải thích. Lần đầu xem bài mới nên để tắt.', 'Turn it on and the app asks before it explains. Leave it off for a first viewing.']],
  ['#btn-quiz', ['Quiz', 'Quiz'], ['Xem xong thì làm Quiz ngay để biết mình nhớ được bao nhiêu.', 'Take the Quiz right after watching to see what you remember.']],
  ['#btn-help', ['Hướng dẫn', 'Help'], ['Quên nút nào dùng làm gì thì bấm ❓ để xem lại.', 'Forgot what something does? Press ❓ any time.']],
];

/** o: press(idNút) */
export function openHelp(o) {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-help';
  const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); };
  function onEsc(e) { if (e.key === 'Escape') close(); }
  back.innerHTML = `<div class="modal"><div class="modal-h"><span>❓ ${L(['Hướng dẫn', 'Help'])}</span><button class="modal-x" aria-label="${L(['Đóng', 'Close'])}">✕</button></div><div class="modal-b"><div class="hp">` +
    `<section class="hm-card"><h3>${L(['Nên bắt đầu thế nào', 'Where to start'])}</h3><ol>${START.map((x) => `<li>${esc(L(x))}</li>`).join('')}</ol>` +
    `<button class="btn-accent" data-tour>▶ ${L(['Chỉ cho tôi trên màn hình', 'Show me on screen'])}</button></section>` +
    `<h3>${L(['Mỗi mục dùng để làm gì', 'What each item is for'])}</h3><div class="hp-list">${ITEMS.map(([id, n, d]) => `<button data-press="${id}"><b>${esc(L(n))}</b><span>${esc(L(d))}</span></button>`).join('')}</div></div></div></div>`;
  back.onclick = (e) => {
    if (e.target === back || e.target.closest('.modal-x')) return close();
    if (e.target.closest('[data-tour]')) { close(); return startTour(); }
    const b = e.target.closest('[data-press]');
    if (b) { close(); o.press(b.dataset.press); }
  };
  document.addEventListener('keydown', onEsc);
  document.body.appendChild(back);
}

/** Chỉ lần lượt từng chỗ trên màn kịch bản. Phím: mũi tên hoặc Enter để qua, Esc để thôi. */
export function startTour() {
  save('tour', true);
  document.querySelector('body > .modal-backdrop')?.remove();
  document.querySelector('.tour')?.remove();
  const box = document.createElement('div');
  box.className = 'tour';
  box.innerHTML = '<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-modal="true" aria-live="polite"></div>';
  const [hole, card] = box.children;
  let i = 0;
  const seen = (el) => el?.getBoundingClientRect().width > 0;
  const end = () => { box.remove(); removeEventListener('keydown', onKey, true); removeEventListener('resize', place); };
  const go = (k) => { if (k < 0) return; if (k >= TOUR.length) return end(); i = k; paint(); };
  function onKey(e) {
    e.stopPropagation(); // phím thuộc về chỉ dẫn, đừng tua kịch bản phía sau
    if (e.key === 'Escape') end();
    else if (e.key === 'ArrowRight') go(i + 1);
    else if (e.key === 'ArrowLeft') go(i - 1);
    else if (e.key === 'Tab') { e.preventDefault(); const bs = [...card.querySelectorAll('button')]; bs[(bs.indexOf(document.activeElement) + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus(); }
  }
  // Điện thoại giấu nút trong menu ☰ nên chỉ vào nút menu.
  const target = () => { const el = document.querySelector(TOUR[i][0]); return seen(el) ? el : document.getElementById('btn-menu'); };
  function place() {
    const r = target().getBoundingClientRect(), p = 5, W = innerWidth, H = innerHeight;
    const top = Math.max(r.top - p, 4), bottom = Math.min(r.bottom + p, H - 4);
    Object.assign(hole.style, { left: `${r.left - p}px`, top: `${top}px`, width: `${r.width + 2 * p}px`, height: `${Math.max(bottom - top, 0)}px` });
    const cw = card.offsetWidth, ch = card.offsetHeight, clamp = (v, max) => Math.max(10, Math.min(v, max - 10));
    let x = r.left, y = bottom + 12; // ưu tiên dưới, rồi trên, rồi bên cạnh
    if (y + ch > H - 10) y = top - ch - 12;
    if (y < 10) { y = top + 12; x = r.right + 16 + cw < W ? r.right + 16 : r.left - cw - 16; }
    Object.assign(card.style, { left: `${clamp(x, W - cw)}px`, top: `${clamp(y, H - ch)}px` });
  }
  function paint() {
    const [, title, text] = TOUR[i], last = i === TOUR.length - 1, hidden = !seen(document.querySelector(TOUR[i][0]));
    card.innerHTML = `<small>${i + 1}/${TOUR.length}</small><b>${esc(L(title))}</b><p>${esc(L(text))}${hidden ? ` ${L(['Nút này nằm trong menu ☰.', 'You will find it in the ☰ menu.'])}` : ''}</p>` +
      `<div><button data-t="end">${L(['Thôi', 'Skip'])}</button>${i ? `<button data-t="back">${L(['Lùi', 'Back'])}</button>` : ''}<button class="btn-accent" data-t="next">${last ? L(['Xong', 'Done']) : L(['Tiếp', 'Next'])}</button></div>`;
    target().scrollIntoView({ block: 'nearest' });
    place();
    card.querySelector('[data-t=next]').focus({ preventScroll: true });
  }
  box.onclick = (e) => { const t = e.target.closest('button')?.dataset.t; if (t === 'end') end(); else if (t) go(i + (t === 'next' ? 1 : -1)); };
  addEventListener('keydown', onKey, true);
  addEventListener('resize', place);
  document.body.appendChild(box);
  paint();
}
