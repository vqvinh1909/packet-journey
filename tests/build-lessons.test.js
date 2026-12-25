// tests/build-lessons.test.js — bài lắp mạng có hướng dẫn: làm giúp từng bước trên mạng trống thì mọi bước tới đó đều đạt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILD_LESSONS } from '../lab/build-lessons.js';
import { checkLab } from '../lab/labs.js';
import * as S from '../lab/sandbox.js';

test('bài lắp mạng: mã không trùng, mỗi bước có text/verify/check/doit', () => {
  const idsAll = BUILD_LESSONS.map((l) => l.id);
  assert.equal(new Set(idsAll).size, idsAll.length);
  for (const l of BUILD_LESSONS) for (const t of l.tasks) assert.ok(t.text && t.verify && typeof t.check === 'function' && typeof t.doit === 'function', `${l.id}: ${t.text}`);
});

for (const l of BUILD_LESSONS) {
  test(`bài ${l.id} ${l.title}: mạng trống chưa đạt bước nào; làm giúp lần lượt thì đạt dần tới hết`, () => {
    const net = S.emptySandbox();
    assert.ok(checkLab(l, net).every((x) => !x), 'mạng trống không được đạt sẵn bước nào');
    l.tasks.forEach((t, i) => {
      const err = t.doit(net);
      assert.equal(err ?? null, null, `bước ${i + 1} làm giúp lỗi: ${err}`);
      const r = checkLab(l, net);
      assert.deepEqual(r.slice(0, i + 1), Array(i + 1).fill(true), `sau bước ${i + 1}: ${JSON.stringify(r)}`);
    });
  });
}

test('bài lắp mạng: chọn sai cáp thì bước nối dây không đạt', () => {
  const l = BUILD_LESSONS.find((x) => x.id === 'B01'), net = S.emptySandbox();
  l.tasks[0].doit(net);
  const [p1, p2] = Object.keys(net.devices);
  S.connect(net, p1, 'fa0', p2, 'fa0', 'straight');
  assert.equal(checkLab(l, net)[1], false);
  l.tasks[1].doit(net); // làm giúp: đổi cáp đang có sang cáp chéo
  assert.equal(checkLab(l, net)[1], true);
});
