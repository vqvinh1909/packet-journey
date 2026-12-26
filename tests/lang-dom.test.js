// Bản tiếng Anh của khung giao diện và bảng Hướng dẫn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.MutationObserver ??= class { observe() {} disconnect() {} };
const { toEn, scenarioPairs } = await import('../ui/lang-dom.js');
const { UI, RULES } = await import('../i18n/en-ui.js');
const { DESC, STEPS, LABELS } = await import('../i18n/en-scenarios.js');
const { GUESS } = await import('../scenarios/guess.js');
const { SCENARIOS } = await import('../scenarios/index.js');
const { CMDS, CMD_PAIRS, addCommands } = await import('../scenarios/commands.js');
const VN = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;

test('bảng tra: khoá không kèm biểu tượng đầu, bản Anh không sót tiếng Việt', () => {
  for (const [k, v] of Object.entries(UI)) {
    assert.ok(!/^[^\p{L}\p{N}]/u.test(k) && k === k.trim() && !/\s\s/.test(k), k);
    assert.ok(v && !VN.test(v), `${k} → ${v}`);
  }
  for (const s of SCENARIOS) assert.ok(s.meta.titleEn && !VN.test(s.meta.titleEn), s.meta.id);
});

test('dịch giữ biểu tượng và khoảng trắng, chữ lạ thì để nguyên', () => {
  assert.equal(toEn('🏠 Trang chủ'), '🏠 Home');
  assert.equal(toEn('▶ Học tiếp: '), null);
  assert.equal(toEn(' 0/7 đã xem '), ' 0/7 seen ');
  assert.equal(toEn('T2'), 'Mon');
  assert.equal(toEn('▶ Học tiếp: Mở đầu Gói tin đi trong mạng như thế nào'), '▶ Continue: How packets travel');
  assert.equal(toEn('từ 25/12/2026 · 7 giờ 15 phút'), 'from 25/12/2026 · 7 h 15 min');
  assert.equal(toEn('Một câu bài học bất kỳ.'), null);
  assert.equal(toEn('★ ⛶'), null);
});

test('mọi khoá trong bảng tra đều tra ra được, kể cả khi nút có mũi tên', () => {
  for (const [k, v] of Object.entries(UI)) assert.equal(toEn(`← ${k}`), `← ${v}`, k);
});

test('mẫu có số không nuốt nhầm chuỗi khác', () => {
  for (const [re] of RULES) assert.ok(re.source.startsWith('^') && re.source.endsWith('$'), re.source);
});

test('kịch bản đã dịch từng bước thì sơ đồ và bảng thiết bị không sót chữ Việt', () => {
  for (const [k, v] of Object.entries(LABELS)) assert.ok(v && !VN.test(v) && toEn(k, LABELS) === v && (toEn(k) ?? v) === v, k); // bảng chung chạy trước khi LABELS tải xong, nên không được dịch khác
  let id;
  const walk = (v) => {
    if (typeof v === 'string') { const en = toEn(v, LABELS) ?? v; assert.ok(!VN.test(en) && !/\b(qua|ra|theo|sau|khi)\b/.test(en), `${id}: ${v}`); }
    else if (v && typeof v === 'object' && !(v instanceof Uint8Array)) Object.values(v).forEach(walk);
  };
  for (const { meta, build } of SCENARIOS) {
    id = meta.id.slice(0, 3);
    assert.ok(STEPS[id], `thiếu bản Anh ${id}`);
    const { topology, events } = build();
    walk(topology);
    for (const e of events) { walk(e.overlay); walk(e.tables); }
  }
});

test('bảng lệnh kiểm tra: kịch bản có thật, dòng nào cũng dịch được, gắn vào bước cuối', () => {
  const ids = SCENARIOS.map((s) => s.meta.id.slice(0, 3));
  for (const [id, rows] of Object.entries(CMDS)) {
    assert.ok(ids.includes(id) && rows.length >= 2, id);
    for (const [cmd, vi, en] of rows) assert.ok(cmd && !VN.test(cmd) && vi && en && !VN.test(en), `${id}: ${cmd}`);
  }
  for (const [vi, en] of CMD_PAIRS) for (const book of [undefined, LABELS]) assert.equal(toEn(vi, book), en);
  const { meta, build } = SCENARIOS[2], { events } = build();
  addCommands(meta.id, events);
  assert.deepEqual(events.map((e) => !!e.tables?.cmd), events.map((_, i) => i === events.length - 1));
});

test('kịch bản tiếng Anh: đủ mô tả, khớp số bước, số lựa chọn và các con số với bản Việt', () => {
  const nums = (t) => [...new Set(t.match(/\d+/g) || [])].sort().join(' ');
  for (const { meta, build } of SCENARIOS) {
    const id = meta.id.slice(0, 3);
    assert.ok(DESC[id] && !VN.test(DESC[id]), `mô tả ${id}`);
    assert.ok(STEPS[id], `thiếu bản Anh ${id}`);
    const events = build().events;
    for (const [i, d] of Object.entries(GUESS[meta.id] || {})) if (events[i] && !events[i].decision) events[i].decision = d;
    assert.equal(STEPS[id].length, events.length, `số bước ${id}`);
    STEPS[id].forEach(([, , ask], i) => assert.equal(ask?.length || 0, events[i].decision ? events[i].decision.options.length + 1 : 0, `${id} bước ${i + 1}: câu hỏi`));
    for (const [vi, en] of scenarioPairs(STEPS[id], events)) {
      assert.ok(en && !VN.test(en), `${id}: ${en}`);
      assert.equal(nums(en), nums(vi), `${id}: ${en}`);
    }
  }
});
