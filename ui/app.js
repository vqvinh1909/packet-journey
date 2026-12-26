// ui/app.js — bộ điều phối: nối topology, timeline, ngăn xếp tầng, chi tiết gói.

import { esc } from './topo.js';
import { SCENARIOS, getScenario } from '../scenarios/index.js';
import { downloadPcap } from '../packet/pcap.js';
import { flattenFields } from '../packet/serialize.js';
import { t, getLang, setLang, onLangChange, lessonHref } from './i18n.js';
import { load, save, markDone, getDone } from './store.js';
import { openGlossary } from './glossary.js';
import { openOsi3d } from './osi3d.js';
import { openHome, nextScenario } from './home.js';
import { openLibrary, plainTitle } from './library.js';
import { openCards } from './cards.js';
import { openPcapView } from './pcapview.js';
import { openCases } from './cases.js';
import { openBasics } from './basics.js';
import { openLook } from './look.js';
import { openHelp, startTour } from './help.js';
import { applyLang, useScenario } from './lang-dom.js';
import { openProgress } from './progress.js';
import { openBuilder } from './builder.js';
import { buildCustom } from '../scenarios/builder.js';
import { openDiagram } from './diagram.js';
import { openWorkspace } from './workspace.js';
import { sandboxFromDiagram } from '../lab/diagram-bridge.js';
import { openLab } from './lab.js';
import { openSubnet } from './subnet.js';
import { openTrouble } from './trouble.js';
import { openWeak } from './weak.js';
import { openRoadmap, openLesson } from './roadmap.js';
import { openCheat } from './cheat.js';
import { openExam } from './exam.js';
import { openSearch } from './search.js';
import * as topo from './topology.js';
import { renderControls } from './controls.js';
import { renderLayerStack } from './layerstack.js';
import { renderFieldTree, highlightFieldRow, clearFieldHighlight } from './fieldtree.js';
import { renderHex, highlightRange, clearHexHighlight } from './hexview.js';
import { renderExplain } from './explain.js';
import { openQuiz, openWrongBook, LENS } from './quiz.js';
import { labAfter } from '../lab/roadmap.js';
import { getLab } from '../lab/labs.js';
import { buildQuiz } from '../scenarios/quizzes.js';
import { GUESS } from '../scenarios/guess.js';
import { addCommands } from '../scenarios/commands.js';

const $ = (id) => document.getElementById(id);

const state = {
  scenarioId: load('scenario', SCENARIOS[0].meta.id),
  sim: null,
  step: 0,
  playing: false,
  speed: load('speed', 1),
  tab: load('tab', 'fields'),
  playToken: 0,
  guessMode: load('guess', false),
  answered: new Set(), // "scenarioId#seq" các bước đã đoán
};

let controls;
let tabBody;
let els = {};

function boot() {
  // theme
  document.documentElement.setAttribute('data-theme', load('theme', 'light'));
  document.documentElement.setAttribute('lang', getLang());

  buildChrome();
  controls = renderControls($('controls'), controlCbs(), t);
  buildTabs();

  loadScenario(state.scenarioId);
  onLangChange((lang) => {
    applyLang(lang); // trước khi vẽ lại: trả các chữ đang có về đúng ngôn ngữ
    refreshChromeText();
    controls = renderControls($('controls'), controlCbs(), t); controls.setEvents(state.sim.events);
    buildTabs(); setPicked($('scenario-title').textContent);
    renderStep(state.step, false);
  });
  applyLang(getLang());
  bindKeys();
  if (load('home', true)) $('btn-home').click();

  // PWA: đăng ký service worker để chạy offline (bỏ qua nếu lỗi/không hỗ trợ).
  // updateViaCache:'none' → trình duyệt luôn kiểm tra sw.js mới, không dùng bản cũ trong cache.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      // Lần đầu các module đã tải xong trước khi service worker chạy nên nó không thấy: gửi danh sách cho nó lưu.
      const firstVisit = !navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => { if (firstVisit) reg.active?.postMessage({ cache: performance.getEntriesByType('resource').map((r) => r.name).filter((u) => new URL(u).origin === location.origin) }); })
        .catch(() => {});
    });
  }

  // Báo cho bộ tự phục hồi trong index.html: app đã chạy bình thường.
  window.__pjBooted = true;
  sessionStorage.removeItem('pj-heal');
}

// ---------- Chrome (header + panel headers) ----------
function buildChrome() {
  // Giáo trình nằm ngoài repo: máy không có thì ẩn link thay vì để người dùng bấm vào 404. Chỉ 404 mới tính, mất mạng thì giữ.
  // App ở gốc tên miền (Vercel) thì chắc chắn không có thư mục cha, khỏi dò để console không báo 404.
  if (new URL('..', location.href).pathname === new URL('.', location.href).pathname) document.documentElement.classList.add('no-lessons');
  else fetch(lessonHref('../Network security/x/Bai-01_x.md'), { method: 'HEAD' }).then((r) => {
    if (r.status === 404) document.documentElement.classList.add('no-lessons');
  }).catch(() => {});
  const lib = $('btn-library');
  lib.onclick = () => showLibrary();
  // Máy tính: nút chọn kịch bản nằm trong nhóm Mô phỏng. Điện thoại: đưa ra thanh trên cùng để khỏi phải mở menu.
  const phone = matchMedia('(max-width: 680px)');
  const placeLib = () => (phone.matches ? $('btn-menu').before(lib) : $('btn-guess').before(lib));
  phone.addEventListener('change', placeLib);
  placeLib();

  $('btn-pcap').onclick = exportPcap;
  $('btn-theme').textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? '☀' : '🌙';
  $('btn-theme').onclick = toggleTheme;
  $('btn-lang').onclick = () => setLang(getLang() === 'vi' ? 'en' : 'vi');
  $('btn-quiz').onclick = () => openQuizForScenario();
  $('btn-cards').onclick = openCards;
  $('btn-openpcap').onclick = () => openPcapView({ sample: () => ({ title: state.scenarioId, packets: state.sim?.pcap || [], linktype: state.sim?.linktype }) });
  $('btn-cases').onclick = () => showCases();
  $('btn-basics').onclick = () => openBasics();
  $('btn-wrong').onclick = () => openWrongBook({ quiz: openQuizForScenario });
  $('btn-guess').onclick = toggleGuess;
  $('btn-osi').onclick = openOsi3d;
  $('btn-look').onclick = openLook;
  const home = () => openHome({ ...roadmapOpts, openLesson: (key) => openLesson(key, roadmapOpts), openGroup: (group) => showLibrary({ group }), startTour, scenarioId: state.scenarioId, press: (id) => $(id).click() });
  $('btn-home').onclick = home;
  document.querySelector('.brand').onclick = home;
  $('btn-glossary').onclick = () => showGlossary();
  $('btn-progress').onclick = openProgress;
  $('btn-builder').onclick = () => openBuilder(loadCustom);
  $('btn-canvas').onclick = () => openDiagram(null, (json) => openWorkspace({ onRun: loadSimResult, initialNet: sandboxFromDiagram(json) }));
  $('btn-lab').onclick = () => openLab(loadSimResult);
  $('btn-subnet').onclick = openSubnet;
  $('btn-trouble').onclick = openTrouble;
  $('btn-cheat').onclick = () => openCheat();
  $('btn-exam').onclick = openExam;
  $('btn-roadmap').onclick = () => openRoadmap(roadmapOpts);
  $('btn-search').onclick = openSearchBox;
  $('btn-weak').onclick = () => openWeak({ openLab: (id, x = {}) => openLab(loadSimResult, { labId: id, ...x }) });
  // điện thoại: nút ☰ mở/đóng danh sách, bấm một mục thì đóng lại
  const menu = (open) => { $('btn-menu').parentElement.classList.toggle('open', open); $('btn-menu').setAttribute('aria-expanded', open); };
  $('btn-menu').onclick = () => menu($('btn-menu').getAttribute('aria-expanded') !== 'true');
  const closed = new Set(load('nav-closed', ['tool', 'me'])); // hai nhóm ít dùng hằng ngày gập sẵn
  const paintGroups = () => document.querySelectorAll('.nav-g').forEach((g) => { const c = closed.has(g.dataset.g); g.classList.toggle('closed', c); g.firstElementChild.setAttribute('aria-expanded', !c); });
  $('app-nav').addEventListener('click', (e) => {
    const b = e.target.closest('button'), g = b?.classList.contains('nav-h') && b.parentElement.dataset.g;
    if (g) { if (!closed.delete(g)) closed.add(g); save('nav-closed', [...closed]); paintGroups(); } else if (b) menu(false);
  });
  paintGroups();
  $('btn-help').onclick = () => openHelp({ press: (id) => $(id).click() });
  // thu gọn ngăn xếp tầng còn một cột số tầng, nhường chỗ cho sơ đồ
  const mini = (on) => { $('cols-top').classList.toggle('mini', on); $('btn-mini').setAttribute('aria-pressed', on); $('btn-mini').textContent = on ? '⇤' : '⇥'; };
  mini(load('stack-mini', false));
  $('btn-mini').onclick = () => { const on = !load('stack-mini', false); save('stack-mini', on); mini(on); };
  $('btn-focus').onclick = () => setFocus(!document.documentElement.classList.contains('focus'));
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setFocus(false); });
  // thanh bên tô đậm mục đang mở: mỗi bảng tự khai nút của nó trong data-nav
  new MutationObserver(() => {
    const id = document.querySelector('body > .modal-backdrop')?.dataset.nav;
    $('app-nav').querySelectorAll('button').forEach((b) => (b.id === id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  }).observe(document.body, { childList: true });
  refreshGuessBtn();
  refreshChromeText();
}

/** Xem to: ẩn thanh bên và tên bài, sơ đồ cao hơn; trình duyệt cho phép thì chiếm cả màn hình. */
function setFocus(on) {
  document.documentElement.classList.toggle('focus', on);
  $('btn-focus').setAttribute('aria-pressed', on);
  $('btn-focus').textContent = on ? '✕' : '⛶';
  if (on) { document.documentElement.requestFullscreen?.().catch(() => {}); scrollTo(0, 0); } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

function refreshGuessBtn() {
  $('btn-guess').setAttribute('aria-pressed', state.guessMode);
}

function toggleGuess() {
  state.guessMode = !state.guessMode;
  save('guess', state.guessMode);
  refreshGuessBtn();
  document.querySelector('body > .modal-backdrop')?.remove(); // Đoán bước chạy ở màn chính, bảng đang mở sẽ che mất
  const evs = state.sim?.events || [];
  // bật lên mà bước hiện tại không có câu hỏi thì nhảy tới bước có câu hỏi kế tiếp để thấy ngay
  const next = state.guessMode && !evs[state.step]?.decision ? evs.findIndex((e, i) => i > state.step && e.decision) : -1;
  renderStep(next >= 0 ? next : state.step, false);
}

const showLibrary = (o = {}) => openLibrary({ openScenario: loadScenario, scenarioId: state.scenarioId, ...o });
const showGlossary = (q = '') => openGlossary({ openScenario: loadScenario, openCards, q });

function openQuizForScenario(n = load('quiz-len', 10)) {
  const sc = getScenario(state.scenarioId);
  // đang xem mô phỏng tự tạo (🛠️ Tự tạo / ✏️ Vẽ mạng / "Xem gói tin" của Lab CLI): quiz chỉ có cho kịch bản dựng sẵn
  if (!sc) return showLibrary({ note: 'Mạng tự tạo không có quiz. Chọn một kịch bản bên dưới rồi bấm 🎯 Quiz.' });
  if (!LENS.includes(n)) n = LENS[0];
  save('quiz-len', n);
  // nhớ các câu của lượt trước để lượt này ưu tiên câu chưa gặp
  const seenKey = `quiz-seen_${state.scenarioId}`;
  const quiz = buildQuiz(state.scenarioId, Math.random, n, new Set(load(seenKey, [])));
  save(seenKey, quiz.map((q) => q.q));
  const next = nextScenario({ ...getDone(), [state.scenarioId]: true }, state.scenarioId);
  openQuiz(state.scenarioId, sc.meta.titleVi, quiz, { sizes: true, again: openQuizForScenario, next: next && { title: plainTitle(next.meta.titleVi), open: () => loadScenario(next.meta.id) } });
}

function decisionKey(seq) { return `${state.scenarioId}#${seq}`; }

function refreshChromeText() {
  $('app-title').textContent = t('appTitle');
  $('app-sub').textContent = t('appSub');
  $('btn-lang').textContent = getLang() === 'vi' ? 'EN' : 'VI';
  $('h-topology').textContent = t('topology');
  $('h-timeline').textContent = t('timeline');
  $('h-layer').textContent = t('layerStack');
  $('h-detail').textContent = t('packetDetail');
  for (const [id, k] of [['btn-focus', 'focusTip'], ['btn-mini', 'miniTip']]) { $(id).title = t(k); $(id).setAttribute('aria-label', t(k)); }
  // nút thanh trên cùng (nội dung lab / kịch bản vẫn là tiếng Việt)
  const en = getLang() === 'en';
  const NAV = {
    'btn-search': ['🔎', 'Tìm nhanh', 'Search'], 'btn-home': ['🏠', 'Trang chủ', 'Home'], 'btn-guess': ['🤔', 'Đoán bước', 'Guess step'], 'btn-quiz': ['🎯', 'Quiz', 'Quiz'], 'btn-builder': ['🛠️', 'Tự tạo', 'Builder'], 'btn-pcap': ['📤', t('exportPcap'), t('exportPcap')],
    'btn-openpcap': ['📂', 'Mở .pcap', 'Open .pcap'], 'btn-cases': ['🕵️', 'Điều tra sự cố', 'Investigate'], 'btn-basics': ['🌱', 'Nền tảng', 'Basics'],
    'btn-roadmap': ['🧭', 'Lộ trình', 'Roadmap'], 'btn-osi': ['🧊', 'Mô hình OSI', 'OSI model'], 'btn-glossary': ['📘', 'Từ điển', 'Glossary'], 'btn-cards': ['🃏', 'Thẻ nhớ', 'Flashcards'], 'btn-cheat': ['📋', 'Cheat sheet', 'Cheat sheet'],
    'btn-lab': ['🧪', 'Lab CLI', 'CLI labs'], 'btn-canvas': ['✏️', 'Vẽ mạng', 'Draw network'], 'btn-subnet': ['🧮', 'Luyện subnet', 'Subnetting'], 'btn-trouble': ['🔧', 'Quiz sự cố', 'Troubleshoot quiz'],
    'btn-exam': ['🎓', 'Thi thử CCNA', 'CCNA mock exam'], 'btn-wrong': ['📕', 'Sổ câu sai', 'Wrong answers'], 'btn-weak': ['📊', 'Điểm yếu', 'Weak spots'], 'btn-progress': ['💾', 'Tiến độ', 'Progress'],
  };
  for (const [id, [icon, vi, enT]] of Object.entries(NAV)) $(id).innerHTML = `<i aria-hidden="true">${icon}</i><span>${esc(en ? enT : vi)}</span>${id === 'btn-search' ? '<kbd>Ctrl K</kbd>' : ''}`;
  document.querySelectorAll('.nav-h').forEach((h) => { h.dataset.vi ??= h.textContent; h.textContent = en ? h.dataset.en : h.dataset.vi; });
}

// ---------- Tabs ----------
function buildTabs() {
  const tabs = $('tabs');
  const defs = [['fields', t('tabFields')], ['hex', t('tabHex')], ['explain', t('tabExplain')], ['note', t('tabNote')]];
  tabs.innerHTML = defs.map(([k, label]) =>
    `<button class="tab${k === state.tab ? ' active' : ''}" data-tab="${k}">${esc(label)}</button>`).join('');
  tabs.querySelectorAll('.tab').forEach((b) => {
    b.onclick = () => { state.tab = b.dataset.tab; save('tab', state.tab); applyTab(); };
  });

  tabBody = $('tab-body');
  tabBody.innerHTML =
    `<div id="tab-fields" class="ftree"></div>` +
    `<div id="tab-hex"><div id="hexview" class="hexview"></div><div class="hex-legend">${esc(t('hexLegend'))}</div></div>` +
    `<div id="tab-explain"></div>` +
    `<div id="tab-note"><textarea id="note" rows="7" placeholder="Viết lại bằng lời của bạn: gói đi thế nào, trường nào đổi, lệnh nào cần nhớ…" aria-label="Ghi chú của kịch bản"></textarea><p class="fdesc">Tự lưu trên máy này, và có trong file 💾 Xuất tiến độ.</p></div>`;
  els = { fields: $('tab-fields'), hex: $('hexview'), explain: $('tab-explain'), hexTab: $('tab-hex'), note: $('tab-note') };
  $('note').oninput = (e) => {
    const { [state.scenarioId]: _, ...rest } = load('notes', {}), text = e.target.value;
    save('notes', text.trim() ? { ...rest, [state.scenarioId]: text } : rest);
  };
  applyTab();
}

function applyTab() {
  els.fields.style.display = state.tab === 'fields' ? '' : 'none';
  els.hexTab.style.display = state.tab === 'hex' ? '' : 'none';
  els.explain.style.display = state.tab === 'explain' ? '' : 'none';
  els.note.style.display = state.tab === 'note' ? '' : 'none';
  $('tabs').querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
}

// ---------- Scenario ----------
function loadScenario(id) {
  if (!getScenario(id)) id = SCENARIOS[0].meta.id; // ID lưu từ phiên cũ không còn tồn tại
  state.scenarioId = id;
  save('scenario', id);
  const sc = getScenario(id);
  state.sim = sc.build();
  for (const [i, d] of Object.entries(GUESS[id] || {})) if (state.sim.events[i] && !state.sim.events[i].decision) state.sim.events[i].decision = d;
  addCommands(id, state.sim.events);
  useScenario(id, state.sim.events);
  state.step = 0;
  state.playing = false;
  state.playToken++;
  $('scenario-title').textContent = sc.meta.titleVi;
  $('scenario-desc').textContent = sc.meta.descriptionVi;
  setPicked(sc.meta.titleVi);
  topo.renderTopology($('topology-svg'), state.sim.topology);
  controls.setEvents(state.sim.events);
  renderStep(0, false);
}

/** Tên đang mở trên nút Kho kịch bản, và ghi chú của nó. */
function setPicked(title) {
  $('btn-library').innerHTML = `<i aria-hidden="true">📦</i><span>${esc(plainTitle(title))}</span>`;
  const own = state.scenarioId === 'custom';
  $('note').value = own ? '' : load('notes', {})[state.scenarioId] || '';
  $('note').disabled = own; // các mạng tự tạo dùng chung một mã nên không ghi chú riêng được
}

/** Tới bước cuối thì hiện việc nên làm tiếp, để xem xong không bị bỏ lửng. */
function paintEnd(last) {
  const box = $('sc-end');
  box.hidden = !last || state.scenarioId === 'custom';
  if (box.hidden) return;
  const best = load(`quiz_${state.scenarioId}`, null), lab = getLab(labAfter(state.scenarioId.slice(0, 3)) || '');
  const next = nextScenario({ ...getDone(), [state.scenarioId]: true }, state.scenarioId);
  box.innerHTML = `<b>✅ Đã xem hết. Làm tiếp:</b><button class="${best == null ? 'btn-accent' : ''}" data-e="quiz">🎯 ${best == null ? 'Quiz 10 câu' : 'Quiz lại'}</button>` +
    `<button data-e="note">📝 Ghi điều cần nhớ</button>${lab ? `<button data-e="lab" title="${esc(lab.title)}">🧪 Lab ${esc(lab.id)}: ${esc(lab.title)}</button>` : ''}` +
    (next ? `<button class="${best == null ? '' : 'btn-accent'}" data-e="next">▶ ${esc(plainTitle(next.meta.titleVi))}</button>` : '');
  const act = {
    quiz: () => openQuizForScenario(best == null ? 10 : undefined),
    note: () => { state.tab = 'note'; applyTab(); $('note').focus(); },
    lab: () => openLab(loadSimResult, { labId: lab.id }),
    next: () => { loadScenario(next.meta.id); scrollTo(0, 0); },
  };
  box.onclick = (e) => act[e.target.closest('button')?.dataset.e]?.();
}

// ---------- Kịch bản tự tạo (Builder / Canvas — M5) ----------
function loadSimResult(res, descVi) {
  state.scenarioId = 'custom';
  state.sim = res;
  state.step = 0;
  state.playing = false;
  state.playToken++;
  $('scenario-title').textContent = 'Mạng tự tạo';
  setPicked('Mạng tự tạo');
  $('scenario-desc').textContent = descVi || 'Mạng tự tạo: ping giữa 2 PC.';
  topo.renderTopology($('topology-svg'), res.topology);
  controls.setEvents(res.events);
  renderStep(0, false);
}
function loadCustom(p) {
  loadSimResult(buildCustom(p), `Kịch bản tự tạo: PC1 ${p.pc1Ip}/${p.pc1Prefix} ping PC2 ${p.pc2Ip}/${p.pc2Prefix}.`);
}

// ---------- Render 1 bước ----------
function renderStep(i, animate) {
  const events = state.sim.events;
  state.step = Math.max(0, Math.min(i, events.length - 1));
  const step = events[state.step];
  if (state.step === events.length - 1) markDone(state.scenarioId); // tới bước cuối = đã xem xong
  paintEnd(state.step === events.length - 1);
  topo.applyOverlay(step.overlay);
  paintPanels(step); // trước khi gói bay, để chạy tự động vẫn đọc được gói đang đi

  // topology
  if (step.kind === 'transit') {
    topo.setActiveDevice(animate ? step.fromDevice : step.toDevice);
    if (animate) {
      return topo.animateDot(step.fromDevice, step.toDevice, 900 / state.speed, pktOf(step))
        .then(() => { topo.setActiveDevice(step.toDevice); });
    }
    topo.placeDot(step.fromDevice, step.toDevice, pktOf(step));
  } else {
    topo.setActiveDevice(step.atDevice);
    topo.hideDot();
  }
  return Promise.resolve();
}

function paintPanels(step) {
  topo.renderTables($('dev-tables'), step.tables, t);
  renderLayerStack($('layer-stack'), step, t);

  if (step.packet && step.packet.tree) {
    renderFieldTree(els.fields, step.packet.tree, step.changedFields, fieldHandlers(step));
    renderHex(els.hex, step.packet.bytes, changedRanges(step), byteHandlers(step));
  } else {
    els.fields.innerHTML = `<div class="fdesc">${esc(t('noPacket'))}</div>`;
    els.hex.innerHTML = `<div class="fdesc">${esc(t('noPacket'))}</div>`;
  }
  const key = decisionKey(step.seq);
  renderExplain(els.explain, step, t, {
    guessMode: state.guessMode,
    answered: state.answered.has(key),
    onAnswer: () => { state.answered.add(key); }, // chỉ ghi nhận; explain.js tự lộ đáp án inline
  });
  // Nếu đang bật chế độ đoán và bước này có câu hỏi chưa trả lời → tự nhảy sang tab Giải thích
  if (state.guessMode && step.decision && !state.answered.has(key) && state.tab !== 'explain') {
    state.tab = 'explain'; save('tab', state.tab); applyTab();
  }
  controls.setStep(state.step, step, state.playing);
}

// ---------- Cross-highlight hex <-> field ----------
function fieldHandlers() {
  return {
    onFieldHover: (start, len) => highlightRange(els.hex, start, len),
    onFieldLeave: () => clearHexHighlight(els.hex),
  };
}
function byteHandlers(step) {
  const flat = flattenFields(step.packet.tree);
  return {
    onByteHover: (idx) => {
      const f = flat.find((x) => idx >= x.byteOffset && idx < x.byteOffset + x.byteLength);
      if (!f) return;
      highlightRange(els.hex, f.byteOffset, f.byteLength);
      highlightFieldRow(els.fields, f.name);
    },
    onByteLeave: () => { clearHexHighlight(els.hex); clearFieldHighlight(els.fields); },
  };
}

function changedRanges(step) {
  if (!step.changedFields || !step.changedFields.length) return [];
  const flat = flattenFields(step.packet.tree);
  const ranges = [];
  for (const name of step.changedFields) {
    const f = flat.find((x) => x.name === name);
    if (f) ranges.push([f.byteOffset, f.byteLength]);
  }
  return ranges;
}

/** Tên và tầng của giao thức trong cùng, để ghi lên phong bì. "Data" không nói lên gì nên lấy lớp ngay ngoài nó. */
function pktOf(step) {
  const top = step.packet?.tree?.filter((l) => l.name !== 'Data').at(-1);
  return { name: top?.name || 'Gói tin', layer: top?.osiLayer || 2 };
}

// ---------- Điều khiển ----------
function controlCbs() {
  return {
    speed: state.speed,
    onFirst: () => { stop(); renderStep(0, false); },
    onPrev: () => { stop(); renderStep(state.step - 1, false); },
    onNext: () => { stop(); renderStep(state.step + 1, false); },
    onLast: () => { stop(); renderStep(state.sim.events.length - 1, false); },
    onPlayPause: togglePlay,
    onSeek: (i) => { stop(); renderStep(i, false); },
    onSpeed: (v) => { state.speed = v; save('speed', v); },
  };
}

function play() {
  if (state.step >= state.sim.events.length - 1) state.step = -1; // phát lại từ đầu
  state.playing = true;
  const token = ++state.playToken;
  const run = async () => {
    while (state.playing && token === state.playToken && state.step < state.sim.events.length - 1) {
      await renderStep(state.step + 1, true);
      if (!state.playing || token !== state.playToken) break;
      const cur = state.sim.events[state.step];
      // Chế độ đoán: dừng lại ở bước có câu hỏi chưa trả lời để người học chọn
      if (state.guessMode && cur.decision && !state.answered.has(decisionKey(cur.seq))) { stop(); controls.setStep(state.step, cur, false); break; }
      const dwell = (cur.kind === 'transit' ? 350 : 1100) / state.speed;
      await sleep(dwell);
    }
    if (token === state.playToken) { state.playing = false; controls.setStep(state.step, state.sim.events[state.step], false); }
  };
  run();
}

function togglePlay() {
  if (!state.playing) return play();
  stop();
  controls.setStep(state.step, state.sim.events[state.step], false); // đổi ⏸ về ▶
}

function stop() {
  state.playing = false;
  state.playToken++;
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

// ---------- Khác ----------
function exportPcap() {
  if (!state.sim?.pcap?.length) return;
  downloadPcap(state.sim.pcap, `${state.scenarioId}.pcap`, state.sim.linktype);
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  save('theme', next);
  $('btn-theme').textContent = next === 'dark' ? '☀' : '🌙';
}

/** Lối mở dùng chung cho Lộ trình và trang bài học. */
const roadmapOpts = {
  openLab: (id) => openLab(loadSimResult, { labId: id }),
  openScenario: loadScenario,
  openQuiz: (id) => { loadScenario(id); openQuizForScenario(); },
  openExam,
};

const showCases = (at) => openCases({ at, openScenario: (short) => loadScenario(SCENARIOS.find((s) => s.meta.id.startsWith(short + '-')).meta.id) });

function openSearchBox() {
  openSearch({
    openScenario: loadScenario,
    openLab: (id) => openLab(loadSimResult, { labId: id }),
    openTerm: showGlossary,
    openCmd: (q, topic) => openCheat({ tab: 'ref', topic, q }),
    openTopic: (key) => openLesson(key, roadmapOpts),
    openBasic: (at) => openBasics({ at }),
    openCase: showCases,
  });
}

function bindKeys() {
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return; // ô gõ lệnh CLI giữ Ctrl+K của IOS
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearchBox(); return; }
    if (document.querySelector('body > .modal-backdrop')) return; // đang mở bảng thì phím thuộc về bảng, đừng tua kịch bản phía sau
    if (e.key === 'ArrowRight') { e.preventDefault(); stop(); renderStep(state.step + 1, false); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); renderStep(state.step - 1, false); }
    else if (e.key === 'Escape') setFocus(false);
    else if (e.key === ' ') { e.preventDefault(); togglePlay(); }
  });
}


boot();
