// tests/cases.test.js — dữ liệu ca điều tra và cách chấm điểm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES, gradeCase, caseReport } from '../lab/cases.js';
import { SCENARIOS } from '../scenarios/index.js';

test('mỗi ca: đủ lệnh, có bằng chứng quyết định, có lệnh gây nhiễu, đáp án không trùng, kịch bản có thật', () => {
  assert.equal(new Set(CASES.map((c) => c.id)).size, CASES.length);
  for (const c of CASES) {
    const keys = c.cmds.filter((x) => x[3]).length;
    assert.ok(keys >= 2 && keys <= c.budget, `${c.id}: ${keys} bằng chứng, budget ${c.budget}`); assert.ok(c.cmds.length - keys >= 3, c.id);
    assert.equal(new Set(c.cmds.map((x) => x[0] + x[1])).size, c.cmds.length, c.id);
    assert.equal(new Set(c.causes).size, 5, c.id); assert.equal(new Set(c.fixes).size, 4, c.id);
    assert.ok(SCENARIOS.some((s) => s.meta.id.startsWith(c.sc + '-')), c.id);
    for (const k of ['title', 'from', 'ticket', 'why', 'prevent']) assert.ok(c[k], `${c.id}.${k}`);
    assert.ok(c.lv >= 1 && c.lv <= 4);
  }
});
test('chấm điểm: trọn vẹn 10, ghim bừa mất điểm bằng chứng, sai kết luận trừ 2, dùng nhiều lệnh mất điểm tiết kiệm', () => {
  for (const c of CASES) {
    const all = c.cmds.map((_, i) => i), keys = all.filter((i) => c.cmds[i][3]);
    assert.equal(gradeCase(c, { pins: keys, used: keys }).total, 10, c.id);
    assert.equal(gradeCase(c, { pins: keys.slice(0, 2), used: keys }).proof, 3);
    assert.ok(gradeCase(c, { pins: all, used: keys }).proof < 3, `${c.id}: ghim hết mà vẫn đủ điểm`);
    assert.equal(gradeCase(c, { pins: [], used: [] }).proof, 0);
  }
  const c = CASES[0], keys = c.cmds.map((_, i) => i).filter((i) => c.cmds[i][3]);
  assert.equal(gradeCase(c, { pins: keys, used: keys, wrong: 1 }).cause, 3); assert.equal(gradeCase(c, { pins: keys, used: keys, wrong: 9 }).cause, 0);
  assert.equal(gradeCase(c, { pins: keys, used: keys, fixOk: false }).cause, 4); assert.equal(gradeCase(c, { pins: keys, used: c.cmds.map((_, i) => i) }).economy, 0);
});
test('báo cáo có đủ 8 mục, ghi lệnh đã chạy và bằng chứng đã ghim', () => {
  const c = CASES[4], r = caseReport(c, { log: [{ i: 1 }, { i: 6 }], pins: [6] });
  for (let i = 1; i <= 8; i++) assert.match(r, new RegExp(`^${i}\\. `, 'm'));
  assert.ok(r.includes(c.causes[0])); assert.ok(r.includes('interface Tunnel0')); assert.ok(r.includes('1. [PC] ping -f -l 1472'));
});
