import test from 'node:test';
import assert from 'node:assert/strict';
import { OSI, TCPIP, JOURNEY, journey, chapters, learned, addresses } from '../i18n/layers.js';
import { header } from '../i18n/layers-header.js';
import { DEEP } from '../i18n/layers-deep.js';
import { FAULTS, PROBES, CLI, TEST } from '../i18n/layers-lab.js';
import { newCase, probe, guess, points, command, typeCommand } from '../ui/osi-guess.js';

test('Mô hình tầng: OSI đủ 7, TCP/IP đủ 4, mỗi bên phủ hết tầng 7→1 không hở không chồng', () => {
  assert.deepEqual(OSI.map((l) => l.no), [7, 6, 5, 4, 3, 2, 1]);
  assert.deepEqual(TCPIP.map((l) => l.no), [4, 3, 2, 1]);
  for (const model of [OSI, TCPIP]) assert.deepEqual(model.flatMap((l) => l.osi), [7, 6, 5, 4, 3, 2, 1]);
});

test('Mô hình tầng: tầng nào cũng có đủ mọi mục mô tả, id không trùng', () => {
  const all = [...OSI, ...TCPIP];
  assert.equal(new Set(all.map((l) => l.id)).size, 11);
  assert.equal(new Set(OSI.map((l) => l.color)).size, 7); // tầng TCP/IP lấy màu từ các tầng OSI
  for (const l of all) {
    for (const k of ['name', 'vi', 'pdu', 'addr', 'sum', 'like', 'dev', 'send', 'recv']) assert.ok(l[k]?.trim(), `${l.id} thiếu ${k}`);
    for (const k of ['jobs', 'proto', 'faults', 'check']) assert.ok(l[k]?.length, `${l.id} thiếu ${k}`);
    for (const row of [...l.proto, ...l.check]) assert.ok(row.length === 2 && row[0] && row[1], `${l.id}: ${row}`);
  }
});

test('Mô hình tầng: tầng nào cũng có đủ phần kiến thức sâu', () => {
  assert.deepEqual(Object.keys(DEEP).sort(), [...OSI, ...TCPIP].map((l) => l.id).sort());
  const pair = (r) => r.length === 2 && r.every((x) => typeof x === 'string' && x.trim());
  for (const [id, d] of Object.entries(DEEP)) {
    assert.ok(d.deep.length >= 3 && d.deep.every(pair), `${id}: deep`);
    assert.ok(d.tables.length && d.tables.every(([name, rows]) => name && rows.length && rows.every(pair)), `${id}: tables`);
    assert.ok(d.ex.length >= 3 && d.mix.length >= 2, `${id}: ex, mix`);
    assert.ok(d.qa.length >= 2 && d.qa.every(pair), `${id}: qa`);
  }
});

test('Mô hình tầng: tầng nào cũng có hình minh hoạ đúng khuôn', () => {
  for (const [id, { fig }] of Object.entries(DEEP)) {
    assert.ok(fig.length, id);
    for (const f of fig) {
      const ok = {
        seq: () => f.a && f.b && f.msgs.length >= 3 && f.msgs.every(([d, x]) => '<>x'.includes(d) && x),
        path: () => f.legs.length === f.nodes.length - 1 && f.legs.every((l) => l.length),
        fields: () => f.rows.every((r) => r.every(([n, w]) => n && w > 0)),
        wave: () => /^[01]+$/.test(f.bits),
      }[f.type]();
      assert.ok(f.title && ok, `${id}: ${f.title}`);
      if (/32 bit/.test(f.title)) for (const r of f.rows) assert.equal(r.reduce((s, [, w]) => s + w, 0), 32, `${id}: ${r}`);
    }
  }
});

test('Hành trình gói tin: đi PC → switch → router → máy chủ, về đúng đường cũ', () => {
  const go = JOURNEY.filter((j) => !j.back), back = JOURNEY.filter((j) => j.back);
  const of = (leg, h) => leg.filter((j) => j.host === h), sw = Array(3).fill('switch');
  for (const [leg, from, to] of [[go, 'pc', 'server'], [back, 'server', 'pc']]) {
    assert.deepEqual(leg.map((j) => j.host), [...Array(7).fill(from), ...(leg === go ? sw : []), ...Array(5).fill('router'), ...(leg === go ? [] : sw), ...Array(7).fill(to)]);
    assert.deepEqual(of(leg, from).map((j) => j.no), [7, 6, 5, 4, 3, 2, 1]);
    assert.deepEqual(of(leg, 'router').map((j) => j.no), [1, 2, 3, 2, 1]);
    assert.deepEqual(of(leg, to).map((j) => j.no), [1, 2, 3, 4, 5, 6, 7]);
    assert.deepEqual(of(leg, 'switch').map((j) => j.no), [1, 2, 1]);
    // switch không sửa địa chỉ nào, chỉ gắn hoặc bỏ nhãn VLAN; nhãn chỉ có trên đoạn switch tới router
    assert.deepEqual([...new Set(leg.filter((j) => j.parts.includes('tag')).map((j) => j.host))].sort(), ['router', 'switch']);
    const i = leg.findIndex((j) => j.host === 'switch' && j.no === 2), made = leg.slice(0, i).findLast((j) => j.no === 2);
    assert.deepEqual(addresses(leg[i], true), addresses(made, true));
    // bên nhận sau khi bóc tầng n phải còn đúng thứ bên gửi có trước khi tầng n gắn thêm
    for (let n = 2; n <= 6; n++) assert.deepEqual(of(leg, to)[n - 1].parts, of(leg, from)[6 - n].parts, `tầng ${n}`);
    // mã hoá từ tầng 6 bên gửi tới khi tầng 6 bên nhận giải mã
    assert.deepEqual(leg.map((j) => !!j.lock), leg.map((_, i) => i > 0 && i < 20));
  }
  assert.ok(JOURNEY.every((j) => j.text));
  assert.equal(new Set(JOURNEY.map((j) => j.text)).size, JOURNEY.length);
});

test('Hành trình gói tin: MAC, TTL đổi qua router; NAT chỉ đổi địa chỉ ở phía ngoài', () => {
  const at = (back, host, no, dir, nat) => addresses(JOURNEY.find((j) => j.back === back && j.host === host && j.no === no && j.dir === dir), nat).map(([, x]) => x);
  assert.deepEqual(at(false, 'pc', 2, 'down', true), ['MAC: PC → Router', 'IP: PC → Máy chủ, TTL 64', 'Cổng: 51000 → 443']);
  assert.deepEqual(at(false, 'router', 2, 'down', false), ['MAC: Router → Máy chủ', 'IP: PC → Máy chủ, TTL 63', 'Cổng: 51000 → 443']);
  assert.deepEqual(at(false, 'router', 2, 'down', true), ['MAC: Router → Máy chủ', 'IP: Router → Máy chủ, TTL 63', 'Cổng: 40001 → 443']);
  assert.deepEqual(at(true, 'server', 2, 'down', true), ['MAC: Máy chủ → Router', 'IP: Máy chủ → Router, TTL 64', 'Cổng: 443 → 40001']);
  assert.deepEqual(at(true, 'router', 2, 'down', true), ['MAC: Router → PC', 'IP: Máy chủ → PC, TTL 63', 'Cổng: 443 → 51000']);
});

test('Thử gây lỗi: mỗi lỗi dừng ở một bước có thật và có đủ phần giải thích', () => {
  assert.equal(new Set(FAULTS.map((f) => f.id)).size, FAULTS.length);
  for (const f of FAULTS) {
    assert.ok(JOURNEY.some((j) => j.host === f.host && j.no === f.no && j.back === f.back), f.id);
    for (const k of ['name', 'stop', 'see', 'why', 'fix']) assert.ok(f[k]?.trim(), `${f.id}: ${k}`);
    assert.ok(f.layer >= 1 && f.layer <= 7 && f.check.length >= 3 && f.check.every((r) => r.length === 2 && r.every(Boolean)), f.id);
  }
});

test('Hỏi ARP: chèn ngay trước khung đầu tiên, switch và PC học dần', () => {
  const path = journey({ arp: true }), ask = path.findIndex((j) => j.arp);
  assert.equal(path.length, JOURNEY.length + 5);
  assert.deepEqual([path[ask - 1].no, path[ask + 5].no, path[ask + 5].host], [3, 2, 'pc']);
  const names = (at) => learned(path, at).mac.map((m) => m.name).join();
  assert.deepEqual([names(ask), names(ask + 1), names(ask + 3)], ['', 'PC', 'PC,Router']);
  assert.deepEqual([learned(path, ask + 3).arp, learned(path, ask + 4).arp], [false, true]);
});

test('Các chặng nhảy nhanh: đúng thứ tự, lỗi cắt sớm thì mất các chặng sau', () => {
  const names = (o) => chapters(journey(o)).map(([n]) => n), starts = chapters(journey({ arp: true })).map(([, i]) => i);
  assert.deepEqual(names({ arp: true, hs: true }), ['PC', 'ARP', 'Bắt tay', 'Gửi', 'Switch', 'Router', 'Máy chủ', 'Chiều về']);
  assert.deepEqual(names({ arp: true }), ['PC', 'ARP', 'Gửi', 'Switch', 'Router', 'Máy chủ', 'Chiều về']);
  assert.deepEqual(names({}), ['PC', 'Gửi', 'Switch', 'Router', 'Máy chủ', 'Chiều về']);
  assert.deepEqual(starts, [...new Set(starts)].sort((a, b) => a - b));
  assert.deepEqual(names({ arp: true, fault: FAULTS.find((f) => f.id === 'vlan') }), ['PC', 'ARP']);
});

test('Gây lỗi: dừng đúng máy, đúng tầng dù bật hay tắt ARP; lỗi tầng 1 không lọt được gói ARP nào', () => {
  for (const fault of FAULTS) for (const arp of [true, false]) for (const hs of [true, false]) {
    const path = journey({ arp, hs, fault }), end = path.at(-1);
    assert.deepEqual([end.host, end.no, end.back], [fault.host, fault.no, fault.back], `${fault.id} arp=${arp}`);
    if (fault.no === 1) assert.ok(!path.some((j) => j.arp), fault.id);
  }
  const vlan = FAULTS.find((f) => f.id === 'vlan'), path = journey({ arp: true, fault: vlan });
  assert.equal(path.at(-1).arp, 'ask'); // sai VLAN thì chính câu hỏi ARP bị kẹt
  assert.equal(learned(path, path.length - 1, vlan).mac[0].vlan, 20);
});

test('Bắt tay TCP: sau ARP, trước dữ liệu; lỗi dọc đường thì không bắt tay xong được', () => {
  const path = journey({ arp: true, hs: true }), flags = (p) => p.filter((j) => j.hs).map((j) => `${j.host} ${j.hs}`);
  assert.deepEqual(flags(path), ['pc SYN', 'server SYN', 'server SYN, ACK', 'pc SYN, ACK', 'pc ACK']);
  const first = path.findIndex((j) => j.hs);
  assert.equal(path[first - 1].arp, 'reply');
  assert.deepEqual([path[first + 5].host, path[first + 5].no, path[first + 5].hs], ['pc', 4, undefined]);
  assert.deepEqual(FAULTS.filter((fault) => flags(journey({ hs: true, fault })).length).map((f) => f.id).sort(), ['e404', 'firewall', 'refused']);
});

test('Bản UDP: cùng đường đi, không bắt tay, không mã hoá, không còn nhắc tới TCP như đang dùng', () => {
  const udp = journey({ hs: true, udp: true });
  assert.deepEqual(udp.map((j) => [j.host, j.no]), JOURNEY.map((j) => [j.host, j.no]));
  assert.ok(udp.every((j) => !j.hs && !j.lock && !j.parts.includes('tcp') && !/HTTP|TLS|443/.test(j.text)));
  for (const j of udp) if (['pc', 'server'].includes(j.host) && j.no >= 4) assert.notEqual(j.text, JOURNEY[udp.indexOf(j)].text);
  assert.deepEqual(addresses(udp.find((j) => j.host === 'server' && j.no === 2), true).map((a) => a[1]), ['MAC: Router → Máy chủ', 'IP: Router → Máy chủ, TTL 63', 'Cổng: 40001 → 53'].slice(1));
});

test('Soi header: đủ byte theo chuẩn, giá trị khớp với địa chỉ đang hiện, biết trường nào vừa đổi', () => {
  const SIZES = { eth: 14, tag: 4, arp: 28, ip: 20, tcp: 20, udp: 8, fcs: 4 };
  for (const path of [journey({ arp: true, hs: true }), journey({ arp: true, udp: true })]) for (const nat of [true, false]) path.forEach((j, at) => {
    for (const k of j.parts) {
      const h = header(path, at, k, nat), val = (n) => h.rows.find((r) => r[0] === n)[2];
      if (k !== 'data') assert.equal(h.bytes, SIZES[k], `${k} bước ${at}`);
      assert.ok(h.rows.every((r) => r[2] && r[3] && !/undefined|NaN/.test(r[2] + r[3])), `${k} bước ${at}`);
      const shown = (n) => addresses(j, nat).find((a) => a[0] === k && a[1].startsWith(n))?.[1];
      if (shown('Cổng')) assert.equal(shown('Cổng'), `Cổng: ${val('Cổng nguồn')} → ${val('Cổng đích')}`);
      if (k === 'ip' && shown('IP')) assert.ok(shown('IP').endsWith(`TTL ${val('TTL')}`));
      if (k === 'eth' && shown('MAC')) {
        const who = { '001a.2b3c.4d5e': 'PC', '001a.2b3c.0001': 'Router', '001a.2b3c.0002': 'Router', '001a.2b3c.00aa': 'Máy chủ', 'ffff.ffff.ffff': 'mọi máy' };
        assert.equal(shown('MAC'), `MAC: ${who[val('MAC nguồn')]} → ${who[val('MAC đích')]}`);
      }
    }
    assert.equal(header(path, at, j.parts.includes('tag') ? 'arp' : 'tag', nat) === null, !j.parts.includes(j.parts.includes('tag') ? 'arp' : 'tag'));
  });
  const at = JOURNEY.findIndex((j) => j.host === 'router' && j.no === 3), changed = (nat) => header(JOURNEY, at, 'ip', nat).rows.filter((r) => r[4]).map((r) => r[0]);
  assert.deepEqual(changed(false), ['TTL', 'Header Checksum']);
  assert.deepEqual(changed(true), ['TTL', 'Header Checksum', 'IP nguồn']);
  const dup = journey({ fault: FAULTS.find((f) => f.id === 'dupip') });
  assert.equal(header(dup, dup.length - 1, 'eth', false).rows[0][2], '001a.2b3c.0077');
  assert.equal(addresses(dup.at(-1), false)[0][1], 'MAC: Router → Máy in');
});

test('Tự gõ lệnh: tên lệnh trên nút nào gõ vào cũng chạy, viết tắt được, gõ sai không mất điểm', () => {
  for (const [id, name] of PROBES) if (!['web', 'led', 'near'].includes(id)) assert.equal(command(name.replace(/ (\(|trên ).*/, '')).id, id, name);
  for (const [text, id] of [['sh int status', 'sw'], ['SH  INT TR', 'trunk'], ['sho ip ro', 'rt'], ['show arp', 'arp'], ['sh acc', 'acl'], ['ipconfig', 'ipcfg'], ['ping -t 10.0.0.5', 'srv'], ['tnc 10.0.0.5 -port 443', 'tcp'], ['curl -v https://shop.example.com', 'web']]) assert.equal(command(text).id, id, text);
  for (const text of ['', '?', 'ping', 'ping 8.8.8.8', 'shw int status', 'conf t', '<b>x</b>', 'constructor']) assert.ok(command(text).say, text);
  const g = newCase();
  ['pign', 'sh int st', 'show interfaces status', '?'].forEach((t) => typeCommand(g, t));
  assert.deepEqual([g.used, g.log.length, g.log[1][0]], [['sw'], 4, 'SW1# sh int st']);
});

test('Đoán lỗi: các phép kiểm tra đủ để phân biệt mọi lỗi', () => {
  const ids = PROBES.map((p) => p[0]);
  for (const f of FAULTS) {
    assert.ok(Object.keys(f.signs).every((k) => ids.includes(k)), f.id);
    assert.ok(f.say && f.signs.web && f.where.every(([h, n]) => JOURNEY.some((j) => j.host === h && j.no === n)), f.id);
  }
  const print = (f) => ids.map((k) => probe({ fault: f }, k)).join('|');
  assert.equal(new Set(FAULTS.map(print)).size, FAULTS.length);
});

test('Đoán lỗi: gợi ý khi sai, tính điểm, ca mới không trùng ca vừa rồi', () => {
  const g = { ...newCase(), fault: FAULTS.find((f) => f.id === 'firewall') };
  assert.match(guess(g, 'server', 3), /Đúng máy/);
  assert.match(guess(g, 'pc', 4), /Đúng tầng/);
  assert.match(guess(g, 'pc', 1), /cả máy lẫn tầng/);
  guess(g, 'pc', 1); // bấm lại chỗ đã sai không bị trừ thêm
  assert.equal(points(g), 1);
  assert.equal(points({ used: [1, 2, 3], misses: [] }), 10);
  assert.equal(points({ used: [1, 2, 3, 4, 5], misses: [1] }), 5);
  assert.equal(points({ used: [], misses: [], gaveUp: true }), 0);
  assert.equal(guess({ ...newCase({ hard: true }), fault: g.fault }, 'server', 3), 'Chưa đúng.'); // mức khó không gợi ý
  guess(g, 'server', 4);
  assert.ok(g.done);
  for (const f of FAULTS) for (const x of [0, 0.5, 0.999]) for (const hard of [true, false]) {
    const { fault } = newCase({ last: f.id, hard, random: () => x });
    assert.ok(fault.id !== f.id && !!fault.hard === hard);
  }
});

test('Lệnh Cisco và câu hỏi chấm điểm: đủ cho cả 11 tầng, đáp án hợp lệ', () => {
  const ids = [...OSI, ...TCPIP].map((l) => l.id).sort();
  assert.deepEqual(Object.keys(CLI).sort(), ids);
  assert.deepEqual(Object.keys(TEST).sort(), ids);
  for (const id of ids) {
    assert.ok(CLI[id].length && CLI[id].every(([cmd, out, read]) => /^\w+#\S/.test(cmd) && out && read), `${id}: lệnh`);
    assert.equal(TEST[id].length, 4, `${id}: 4 câu`); // ui/osi3d.js: PASS
    for (const [q, opts, right, why] of TEST[id]) assert.ok(q && why && new Set(opts).size === 4 && opts[right], `${id}: ${q}`);
    assert.equal(new Set(TEST[id].map((t) => t[2])).size, 4, `${id}: vị trí đáp án đúng phải rải đều`);
  }
});
