import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextScenario } from '../ui/home.js';
import { SCENARIOS } from '../scenarios/index.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('trang chủ gợi ý lần lượt đủ mọi kịch bản chưa xem rồi dừng', () => {
  const done = {};
  for (let s; (s = nextScenario(done)); ) { assert.ok(!done[s.meta.id]); done[s.meta.id] = true; }
  assert.equal(Object.keys(done).length, SCENARIOS.length);
});

test('mọi nút trên trang chủ trỏ tới nút có thật', () => {
  const ids = [...read('ui/home.js').matchAll(/'(btn-[a-z]+)'/g)].map((m) => m[1]);
  assert.ok(ids.length > 8);
  for (const id of ids) assert.ok(read('index.html').includes(`id="${id}"`), id);
});

test('mỗi màu nhấn có bản cho nền sáng và nền tối', () => {
  const css = read('styles/theme.css');
  for (const [, v] of read('ui/look.js').matchAll(/\['(\w+)', '[^']+', '#/g)) {
    assert.ok(css.includes(`:root[data-accent=${v}]`), v);
    assert.ok(css.includes(`:root[data-theme='dark'][data-accent=${v}]`), v);
  }
});
