// Khung giao diện: nút thanh bên, bảng mở ra và chuỗi dịch phải khớp nhau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vi from '../i18n/vi.js';
import en from '../i18n/en.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const ids = [...read('index.html').matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);

test('index.html: không trùng id, đủ mọi id mà ui/app.js gọi tới', () => {
  assert.equal(new Set(ids).size, ids.length);
  const inJs = ['tab-fields', 'hexview', 'tab-explain', 'tab-hex', 'tab-note', 'note']; // app.js tự tạo
  for (const [id] of read('ui/app.js').matchAll(/btn-[a-z]+(?=')/g)) assert.ok(ids.includes(id) || id === 'btn-accent', id);
  for (const [, id] of read('ui/app.js').matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(ids.includes(id) || inJs.includes(id), id);
});

test('mọi bảng toàn màn hình đều khai nút thanh bên có thật', () => {
  let n = 0;
  for (const f of readdirSync(new URL('../ui/', import.meta.url))) {
    const src = read(`ui/${f}`);
    const backs = src.match(/className = 'modal-backdrop[^']*'/g) || [];
    const navs = [...src.matchAll(/dataset\.nav = ([^;]+);/g)].map((m) => m[1].match(/btn-[a-z]+/g));
    assert.equal(navs.length, backs.length, f);
    for (const id of navs.flat()) assert.ok(ids.includes(id), `${f}: ${id}`);
    n += backs.length;
  }
  assert.ok(n >= 14);
});

test('ngăn xếp tầng có tên cho đủ 5 hàng ở cả hai ngôn ngữ', () => {
  for (const d of [vi, en]) for (const k of [1, 2, 3, 4, 7]) assert.ok(d.osi[k], `tầng ${k}`);
});

test('Hướng dẫn: mọi mục thanh bên đều có lời giải thích, mọi bước chỉ dẫn trỏ vào chỗ có thật', async () => {
  const { ITEMS, TOUR } = await import('../ui/help.js');
  const nav = [...read('index.html').matchAll(/<section class="nav-g"[\s\S]*?<\/section>/g)].flatMap((m) => [...m[0].matchAll(/id="(btn-[a-z]+)"/g)].map((x) => x[1]));
  assert.ok(nav.length >= 18);
  const known = ITEMS.map((x) => x[0]);
  for (const id of nav) assert.ok(known.includes(id), `thiếu giải thích: ${id}`);
  for (const id of known) assert.ok(ids.includes(id), id);
  for (const [sel] of TOUR) assert.ok(sel[0] === '#' ? ids.includes(sel.slice(1)) : new RegExp(`class="[^"]*\\b${sel.slice(1)}\\b`).test(read('index.html')), sel);
});
