// tests/wifi.test.js — kịch bản Wi-Fi s50–s52: khung 802.11, bắt tay 4 bước, CAPWAP; và nhóm kịch bản trong danh sách chọn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS, GROUPS } from '../scenarios/index.js';
import { findField } from '../packet/serialize.js';
import { buildPcap } from '../packet/pcap.js';

const run = (id) => SCENARIOS.find((s) => s.meta.id === id).build();
const pk = (r) => r.events.filter((e) => e.packet?.tree).map((e) => e.packet);
const val = (p, n) => findField(p.tree, n)?.display;
const mac = (b, i) => [...b.slice(i, i + 6)].map((x) => x.toString(16).padStart(2, '0')).join(':');
const sum16 = (b, init = 0) => { let s = init; for (let i = 0; i < b.length; i += 2) s += (b[i] << 8) + (b[i + 1] ?? 0); while (s >> 16) s = (s & 0xffff) + (s >> 16); return s; };

test('mỗi kịch bản nằm đúng một nhóm trong danh sách chọn', () => {
  const ids = GROUPS.flatMap(([, g]) => g);
  assert.equal(new Set(ids).size, ids.length, 'có kịch bản bị xếp hai nhóm');
  assert.deepEqual([...ids].sort(), SCENARIOS.map((s) => s.meta.id.slice(0, 3)).sort());
});

test('802.11: Frame Control, cờ ToDS/FromDS và 3 địa chỉ đúng vai', () => {
  const r = run('s50-wifi-association');
  assert.equal(r.linktype, 105);
  for (const { bytes: b } of r.pcap) {
    const type = (b[0] >> 2) & 3, flags = b[1];
    if (type === 0) assert.equal(flags & 3, 0, 'khung quản lý không có ToDS/FromDS');
    if (type === 2 && flags & 1) assert.equal(mac(b, 4), '00:1a:2b:aa:00:01', 'ToDS: địa chỉ 1 phải là AP');
    if (type === 2 && flags & 2) assert.equal(mac(b, 10), '00:1a:2b:aa:00:01', 'FromDS: địa chỉ 2 phải là AP');
  }
  const [b] = r.pcap; // Beacon gửi mọi máy, BSSID ở địa chỉ 2 và 3
  assert.equal(b.bytes[0], 0x80);
  assert.equal(mac(b.bytes, 4), 'ff:ff:ff:ff:ff:ff');
  // DHCP trong khung dữ liệu: SNAP mang EtherType IPv4, checksum IP đúng
  const air = pk(r).find((p) => p.layers[0].fields.kind === 'data');
  assert.deepEqual([...air.bytes.slice(24, 32)], [0xaa, 0xaa, 3, 0, 0, 0, 8, 0]);
  assert.equal(sum16(air.bytes.slice(32, 52)), 0xffff);
  // AP chuyển sang Ethernet: MAC nguồn vẫn là laptop
  const wire = pk(r).find((p) => p.layers[0].proto === 'ethernet' && val(p, 'eth.dst') === 'ff:ff:ff:ff:ff:ff');
  assert.equal(val(wire, 'eth.src'), '00:1a:2b:00:00:51');
});

test('WPA2: 4 bản tin EAPOL-Key đúng cờ, replay counter, MIC và nonce', () => {
  const keys = pk(run('s51-wpa2-4way')).filter((p) => p.layers.some((l) => l.proto === 'eapolKey'));
  assert.equal(keys.length, 4);
  const ki = keys.map((p) => val(p, 'eapolKey.ki').slice(0, 6));
  assert.deepEqual(ki, ['0x008a', '0x010a', '0x13ca', '0x030a']);
  assert.deepEqual(keys.map((p) => val(p, 'eapolKey.replay')), ['1', '1', '2', '2']);
  assert.equal(val(keys[0], 'eapolKey.mic'), '0…', 'bản tin 1 chưa có MIC');
  assert.equal(val(keys[0], 'eapolKey.nonce'), val(keys[2], 'eapolKey.nonce'), 'bản tin 3 gửi lại ANonce');
  assert.notEqual(val(keys[0], 'eapolKey.nonce'), val(keys[1], 'eapolKey.nonce'));
  for (const p of keys) assert.equal(((p.bytes[34] << 8) | p.bytes[35]) + 4, p.bytes.length - 32, 'EAPOL Length khớp');
  const enc = pk(run('s51-wpa2-4way')).at(-1);
  assert.equal(enc.bytes[1] & 0x40, 0x40, 'khung sau bắt tay có cờ Protected');
});

test('CAPWAP: option 43 chỉ đúng WLC, Discovery tới UDP 5246, dữ liệu UDP 5247 có cờ T', () => {
  const ps = pk(run('s52-capwap-join'));
  const offer = ps.find((p) => val(p, 'dhcp.opt43'));
  assert.match(val(offer, 'dhcp.opt43'), /10\.10\.99\.10/);
  const disc = ps.find((p) => val(p, 'capwap.mtype')?.startsWith('1 '));
  assert.equal(val(disc, 'udp.dst').startsWith('5246'), true);
  const b = disc.bytes, c = 42; // Ethernet 14 + IP 20 + UDP 8
  assert.deepEqual([...b.slice(c, c + 4)], [0, 0x10, 0x02, 0], 'HLEN 2, WBID 1');
  assert.equal(((b[c + 13] << 8) | b[c + 14]), b.length - (c + 13), 'Message Element Length tính từ sau Sequence Number');
  const tun = ps.find((p) => p.layers.some((l) => l.proto === 'capwap' && l.fields.data) );
  assert.equal(val(tun, 'udp.dst').startsWith('5247'), true);
  assert.equal(tun.bytes[c + 2] & 1, 1, 'cờ T = khung 802.11 nguyên bản');
  assert.equal(tun.bytes[c + 8], 0x08, 'ngay sau header CAPWAP là khung 802.11 Data');
});

test('pcap ghi đúng linktype', () => {
  assert.equal(buildPcap([], 105)[20], 105);
  assert.equal(buildPcap([])[20], 1);
});
