// protocols/wan.js
// PPPoE + PPP (quay số lên nhà mạng), NetFlow v9 (thống kê luồng), QUIC (nền của HTTP/3).
// Đơn giản hoá: giá trị CHAP và phần đã mã hoá của QUIC là byte mẫu cố định, không phải mật mã thật.

import { proto } from './mgmt.js';
import { sample } from './wifi.js';
import { parseIp } from '../packet/addr.js';

const u16 = (n) => [(n >> 8) & 0xff, n & 0xff];
const u32 = (n) => [...u16(n >>> 16), ...u16(n & 0xffff)];
const ascii = (s) => [...new TextEncoder().encode(s)];
const hex = (b) => b.map((x) => x.toString(16).padStart(2, '0')).join('');

// ---------- PPPoE: RFC 2516 (EtherType 0x8863 = tìm BRAS, 0x8864 = phiên dữ liệu) ----------
const PPPOE_CODE = { 0x09: 'PADI', 0x07: 'PADO', 0x19: 'PADR', 0x65: 'PADS', 0xa7: 'PADT', 0x00: 'Session Data' };
const PPPOE_TAG = {
  0x0101: ['Service-Name', 'Dịch vụ muốn dùng. Để trống nghĩa là dịch vụ nào cũng được.'],
  0x0102: ['AC-Name', 'Tên của BRAS (Access Concentrator). Có nhiều BRAS trả lời thì modem dựa vào đây để chọn.'],
  0x0103: ['Host-Uniq', 'Mã do modem tự đặt. BRAS chép lại nguyên vẹn để modem ghép đúng trả lời với câu hỏi.'],
  0x0104: ['AC-Cookie', 'Mã do BRAS đặt, modem phải gửi lại. Nhờ vậy BRAS không tốn bộ nhớ cho kẻ gửi PADI giả hàng loạt.'],
};
/** fields: { code, session, tags?: [[loại, chuỗi | mảng byte]] } — gói phiên (code 0) không có tag, bên trong là PPP. */
export const pppoe = proto('pppoe', 'PPPoE', 'PPPoE', 2, 'RFC 2516', (f, ctx) => {
  const tags = (f.tags || []).map(([t, v]) => ({ t, v: typeof v === 'string' ? ascii(v) : v, show: typeof v === 'string' ? v || '(trống)' : `0x${hex(v)}` }));
  const len = tags.reduce((n, x) => n + 4 + x.v.length, 0) + ctx.payloadLength;
  return [
    ['ver', 'Version / Type', 'Luôn là 1 / 1.', '1 / 1', [0x11]],
    ['code', 'Code', 'PADI 0x09 tìm BRAS, PADO 0x07 BRAS chào, PADR 0x19 xin mở phiên, PADS 0x65 cấp số phiên, PADT 0xa7 đóng phiên. 0x00 là dữ liệu trong phiên.', `0x${f.code.toString(16).padStart(2, '0')} (${PPPOE_CODE[f.code]})`, [f.code]],
    ['sid', 'Session ID', 'Số phiên do BRAS cấp ở PADS. Trước đó bằng 0. Mọi gói dữ liệu sau này đều mang số này.', f.session ? `0x${f.session.toString(16).padStart(4, '0')}` : '0x0000 (chưa có)', u16(f.session)],
    ['len', 'Length', 'Độ dài phần sau header PPPoE.', `${len} byte`, u16(len)],
    ...tags.map((x, i) => [`tag${i}`, `Tag ${PPPOE_TAG[x.t][0]}`, PPPOE_TAG[x.t][1], x.show, [...u16(x.t), ...u16(x.v.length), ...x.v]]),
  ];
});

// ---------- PPP trong PPPoE: LCP (RFC 1661), CHAP (RFC 1994), IPCP (RFC 1332) ----------
const PPP_PROTO = { 0x0021: 'IPv4', 0xc021: 'LCP', 0xc223: 'CHAP', 0x8021: 'IPCP' };
const CP_CODE = { 1: 'Configure-Request', 2: 'Configure-Ack', 3: 'Configure-Nak' };
const CHAP_CODE = { 1: 'Challenge', 2: 'Response', 3: 'Success', 4: 'Failure' };
/**
 * fields: { protocol: 0x0021 } (bên trong là gói IP)
 *       | { protocol: 0xc021, code, id, mru?, chap?, magic }
 *       | { protocol: 0xc223, code: 1|2, id, name, seed } | { protocol: 0xc223, code: 3, id, message }
 *       | { protocol: 0x8021, code, id, ip }
 */
export const ppp = proto('ppp', 'PPP', 'PPP', 2, 'RFC 1661', (f) => {
  const p = f.protocol;
  const head = [['proto', 'Protocol', '0xc021 LCP (thống nhất đường truyền), 0xc223 CHAP (xác thực), 0x8021 IPCP (cấp IP), 0x0021 gói IPv4.', `0x${p.toString(16).padStart(4, '0')} (${PPP_PROTO[p]})`, u16(p)]];
  if (p === 0x0021) return head;
  const chap = p === 0xc223;
  const rows = [];
  if (chap && f.code < 3) {
    const v = sample(16, f.seed);
    rows.push(['size', 'Value Size', 'Độ dài giá trị: 16 byte.', 16, [16]],
      ['value', f.code === 1 ? 'Challenge Value' : 'Response Value', f.code === 1 ? 'Số ngẫu nhiên, mỗi lần một khác. Gói bắt được hôm nay không dùng lại được ngày mai.' : 'MD5 của (Identifier + mật khẩu + Challenge). Mật khẩu không đi qua mạng.', hex(v), v],
      ['name', 'Name', f.code === 1 ? 'Tên bên hỏi (BRAS).' : 'Tên đăng nhập nhà mạng cấp trong hợp đồng.', f.name, ascii(f.name)]);
  } else if (chap) rows.push(['msg', 'Message', 'Lời nhắn cho người đọc log.', f.message, ascii(f.message)]);
  if (p === 0xc021) {
    if (f.mru) rows.push(['mru', 'Option: MRU', 'Gói lớn nhất nhận được. PPPoE tốn 8 byte (6 PPPoE + 2 PPP) nên 1500 − 8 = 1492.', f.mru, [1, 4, ...u16(f.mru)]]);
    if (f.chap) rows.push(['auth', 'Option: Authentication Protocol', 'BRAS yêu cầu xác thực bằng CHAP với MD5 (0xc223, thuật toán 5).', 'CHAP MD5', [3, 5, 0xc2, 0x23, 5]]);
    rows.push(['magic', 'Option: Magic Number', 'Số ngẫu nhiên. Nhận lại đúng số của mình nghĩa là đường dây đang bị lặp vòng.', `0x${f.magic.toString(16)}`, [5, 6, ...u32(f.magic)]]);
  }
  if (p === 0x8021) rows.push(['ip', 'Option: IP Address', '0.0.0.0 nghĩa là "tôi chưa có IP, hãy cho tôi một cái".', f.ip, [3, 6, ...parseIp(f.ip)]]);
  const len = 4 + rows.reduce((n, r) => n + r[4].length, 0);
  return [...head,
    ['code', 'Code', chap ? '1 Challenge, 2 Response, 3 Success, 4 Failure.' : 'Request = đề nghị, Ack = đồng ý hết, Nak = không đồng ý và gợi ý giá trị khác.', `${f.code} (${(chap ? CHAP_CODE : CP_CODE)[f.code]})`, [f.code]],
    ['id', 'Identifier', 'Ghép trả lời với câu hỏi.', f.id, [f.id]],
    ['len', 'Length', 'Độ dài từ Code tới hết.', len, u16(len)],
    ...rows];
});

// ---------- NetFlow v9: RFC 3954 (thường UDP 2055) ----------
// [mã trường, tên, số byte, cách lấy byte từ một luồng]
const NF_FIELDS = [
  [8, 'IPV4_SRC_ADDR', 4, (r) => parseIp(r.src)], [12, 'IPV4_DST_ADDR', 4, (r) => parseIp(r.dst)],
  [7, 'L4_SRC_PORT', 2, (r) => u16(r.sport)], [11, 'L4_DST_PORT', 2, (r) => u16(r.dport)],
  [4, 'PROTOCOL', 1, (r) => [r.proto]], [5, 'SRC_TOS', 1, (r) => [r.tos ?? 0]], [10, 'INPUT_SNMP', 2, (r) => u16(r.input)],
  [2, 'IN_PKTS', 4, (r) => u32(r.pkts)], [1, 'IN_BYTES', 4, (r) => u32(r.bytes)],
  [22, 'FIRST_SWITCHED', 4, (r) => u32(r.first)], [21, 'LAST_SWITCHED', 4, (r) => u32(r.last)],
];
const TPL = 256;
/** fields: { uptime (ms), time (giây Unix), seq, source, flows: [{ src, dst, sport, dport, proto, tos, input, pkts, bytes, first, last }] } */
export const netflow = proto('netflow', 'NetFlow', 'NetFlow v9', 7, 'RFC 3954', (f) => {
  const recLen = NF_FIELDS.reduce((n, x) => n + x[2], 0);
  return [
    ['ver', 'Version', '9. Bản 10 chính là IPFIX, chuẩn mở dựa trên bản này.', 9, u16(9)],
    ['count', 'Count', 'Tổng số bản ghi trong gói: 1 mẫu + số luồng.', 1 + f.flows.length, u16(1 + f.flows.length)],
    ['uptime', 'System Uptime', 'Số mili giây từ lúc router khởi động. Mốc để đọc giờ bắt đầu và kết thúc của luồng.', `${f.uptime} ms`, u32(f.uptime)],
    ['time', 'Unix Seconds', 'Giờ của router lúc gửi. Router lệch giờ thì báo cáo cũng lệch, nên phải chạy NTP.', `${new Date(f.time * 1000).toISOString().slice(0, 19).replace('T', ' ')} UTC`, u32(f.time)],
    ['seq', 'Sequence', 'Đếm gói đã gửi. Nhảy số nghĩa là có gói thống kê bị mất, vì UDP không gửi lại.', f.seq, u32(f.seq)],
    ['src', 'Source ID', 'Phân biệt các bộ xuất trên cùng một router.', f.source, u32(f.source)],
    ['tplset', 'Template FlowSet', `FlowSet ID 0: phần này là mẫu, mô tả bản ghi số ${TPL} gồm những trường nào. Collector chưa nhận mẫu thì chưa đọc được dữ liệu.`, `ID 0, mẫu ${TPL}, ${NF_FIELDS.length} trường`, [...u16(0), ...u16(8 + NF_FIELDS.length * 4), ...u16(TPL), ...u16(NF_FIELDS.length)]],
    ['tpl', 'Template Fields', 'Mỗi trường gồm mã loại và độ dài.', NF_FIELDS.map((x) => x[1]).join(', '), NF_FIELDS.flatMap((x) => [...u16(x[0]), ...u16(x[2])])],
    ['dataset', 'Data FlowSet', `FlowSet ID ${TPL}: dữ liệu viết theo mẫu ${TPL}, mỗi luồng ${recLen} byte.`, `ID ${TPL}, ${f.flows.length} luồng`, [...u16(TPL), ...u16(4 + recLen * f.flows.length)]],
    ...f.flows.map((r, i) => [`flow${i}`, `Luồng ${i + 1}`, `Bắt đầu ở ${r.first} ms, gói cuối ở ${r.last} ms (tính theo System Uptime). Vào từ interface số ${r.input}. Không có nội dung gói.`,
      `${r.src}:${r.sport} → ${r.dst}:${r.dport}, protocol ${r.proto}, ${r.pkts} gói, ${r.bytes} byte`, NF_FIELDS.flatMap((x) => x[3](r))]),
  ];
});

// ---------- QUIC v1: RFC 9000 (UDP 443) ----------
const QUIC_LONG = { initial: [0, 'Initial'], handshake: [2, 'Handshake'] };
/** fields: { type: 'initial'|'handshake'|'1rtt', dcid: byte[], scid?: byte[], pn, size (byte sau header, gồm Packet Number), what } */
export const quic = proto('quic', 'QUIC', 'QUIC v1', 4, 'RFC 9000', (f) => {
  const long = QUIC_LONG[f.type];
  const body = [
    ['pn', 'Packet Number', 'Tăng dần, không bao giờ dùng lại, kể cả khi gửi lại dữ liệu cũ. Nhờ vậy đo RTT không bị nhầm. Trên dây trường này bị che (header protection).', `${f.pn} (che trên đường truyền)`, sample(4, f.pn + 3)],
    ['data', 'Protected Payload', `Đã mã hoá: ${f.what}.`, `${f.size - 4} byte (đã mã hoá)`, sample(f.size - 4, f.pn * 5 + f.size)],
  ];
  const cid = (n, vi, d, b) => [n, vi, d, `0x${hex(b)}`, b];
  if (!long) return [
    ['flags', 'Header Form', 'Bit đầu bằng 0: header ngắn, dùng sau khi bắt tay xong. Các bit thấp bị che.', 'Short header (1-RTT)', [0x43]],
    cid('dcid', 'Destination Connection ID', 'Mã kết nối. Bên nhận tìm kết nối theo mã này, không theo IP và cổng, nên đổi mạng vẫn giữ được kết nối.', f.dcid),
    ...body];
  return [
    ['flags', 'Header Form / Type', 'Bit đầu bằng 1: header dài, dùng khi bắt tay. Initial 0, 0-RTT 1, Handshake 2, Retry 3. Bốn bit thấp bị che trên đường truyền.', `Long header, ${long[1]}`, [0xc3 | (long[0] << 4)]],
    ['ver', 'Version', '0x00000001 = QUIC phiên bản 1.', '1', u32(1)],
    ['dcidlen', 'DCID Length', 'Độ dài mã kết nối của bên nhận.', f.dcid.length, [f.dcid.length]],
    cid('dcid', 'Destination Connection ID', 'Mã kết nối bên nhận dùng. Ở gói đầu tiên client tự chọn số ngẫu nhiên.', f.dcid),
    ['scidlen', 'SCID Length', 'Độ dài mã kết nối của bên gửi.', f.scid.length, [f.scid.length]],
    cid('scid', 'Source Connection ID', 'Mã bên gửi muốn bên kia dùng khi trả lời.', f.scid),
    ...(f.type === 'initial' ? [['token', 'Token Length', 'Token chống giả địa chỉ nguồn. Lần này không có.', 0, [0]]] : []),
    ['len', 'Length', 'Độ dài phần còn lại. Ghi kiểu số độ dài thay đổi (varint), 2 bit đầu 01 nghĩa là dài 2 byte.', f.size, u16(0x4000 | f.size)],
    ...body];
});
