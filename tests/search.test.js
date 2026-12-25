// tests/search.test.js — tìm nhanh Ctrl+K: không dấu, đủ mọi từ, xếp mã/tên trước phần mô tả.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fold, buildIndex, search } from '../lab/search.js';
import { SCENARIOS } from '../scenarios/index.js';
import { LABS } from '../lab/labs.js';
import { GLOSSARY } from '../i18n/glossary.js';
import { ROADMAP } from '../lab/roadmap.js';
import { CHEAT_REF } from '../lab/cheat-ref.js';

const index = buildIndex({ scenarios: SCENARIOS, labs: LABS, glossary: GLOSSARY, topics: ROADMAP.flatMap((s) => s.topics), cheat: CHEAT_REF });

test('tìm nhanh: bỏ dấu, đ → d, nhiều từ không cần đúng thứ tự', () => {
  assert.equal(fold('Định tuyến ĐỘNG'), 'dinh tuyen dong');
  const a = search(index, 'ping cung mang'), b = search(index, 'mạng cùng ping');
  assert.ok(a.some((x) => x.kind === 'sc' && x.id.startsWith('s01-')), 'gõ không dấu ra kịch bản Ping cùng mạng');
  assert.deepEqual(a.map((x) => x.id), b.map((x) => x.id));
  assert.deepEqual(search(index, '   '), []);
});

test('tìm nhanh: gõ đúng mã lab thì lab đó đứng đầu; đủ cả 5 loại mục', () => {
  assert.equal(search(index, 'L01')[0].id, 'L01');
  assert.equal(search(index, 'arp')[0].label.toLowerCase().includes('arp'), true, 'mục có ARP trong tên xếp trước mục chỉ nhắc ARP trong mô tả');
  assert.deepEqual([...new Set(index.map((x) => x.kind))].sort(), ['cmd', 'lab', 'sc', 'term', 'topic']);
  assert.equal(search(index, 'ospf').length, 30, 'mặc định trả tối đa 30 mục');
});

test('tìm nhanh: tìm được lệnh trong Cheat sheet theo lệnh hoặc theo mô tả, kèm chủ đề để mở đúng chỗ', () => {
  const cmds = index.filter((x) => x.kind === 'cmd');
  assert.equal(cmds.length, CHEAT_REF.filter((s) => s.cols[0] === 'Lệnh').reduce((a, s) => a + s.rows.length, 0));
  assert.ok(cmds.every((x) => x.topic && x.label));
  const byCmd = search(index, 'show ip route');
  assert.equal(byCmd[0].kind, 'cmd', 'gõ đúng lệnh thì lệnh đứng đầu');
  assert.ok(fold(byCmd[0].label).startsWith('show ip route'));
  const anyDesc = cmds.find((x) => /ospf/i.test(x.sub));
  assert.ok(anyDesc && search(index, 'ospf', 600).includes(anyDesc), 'tìm theo mô tả cũng ra lệnh');
});
