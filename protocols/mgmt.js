// protocols/mgmt.js
// Giao thức quản trị thiết bị: NTP, Syslog, SNMP (BER), Telnet, SSH, TACACS+.
// Đơn giản hoá: khoá, chữ ký, phần đã mã hoá/che của SSH và TACACS+ là byte mẫu cố định, không phải mật mã thật.

import { BitWriter } from '../packet/bytes.js';
import { sample } from './wifi.js';

const u16 = (n) => [(n >> 8) & 0xff, n & 0xff];
const u32 = (n) => [...u16(n >>> 16), ...u16(n & 0xffff)];
const ascii = (s) => [...new TextEncoder().encode(s)];

export function proto(id, name, nameVi, osiLayer, rfc, rows) {
  return {
    id, name, nameVi, osiLayer, rfc, checksum: null,
    build(fields, ctx) {
      const w = new BitWriter();
      for (const [n, vi, descriptionVi, display, bytes] of rows(fields, ctx)) {
        w.field({ name: `${id}.${n}`, nameVi: vi, rfc, descriptionVi, display: String(display) }, () => w.writeBytes(bytes));
      }
      return w;
    },
  };
}

// ---------- NTP: RFC 5905 ----------
// Thời điểm tính bằng giây kể từ BASE (mốc giờ UTC của kịch bản), đổi sang dạng NTP: giây từ 1900 + phần lẻ /2^32.
export const NTP_BASE = Date.UTC(2026, 10, 25, 1, 0, 0) / 1000 + 2208988800;
const ntpTs = (t) => (t == null ? [0, 0, 0, 0, 0, 0, 0, 0] : [...u32(Math.floor(NTP_BASE + t)), ...u32(Math.round((t - Math.floor(t)) * 2 ** 32) >>> 0)]);
export const clock = (t) => { const d = new Date((NTP_BASE - 2208988800 + t) * 1000); return `${d.toISOString().slice(11, 23)} UTC`; };
const NTP_MODE = { 3: 'Client', 4: 'Server' };
/** fields: { mode: 3|4, stratum, poll, refId?: string|ip, ref?, org?, rec?, xmt } — thời điểm tính bằng giây sau mốc */
export const ntp = proto('ntp', 'NTP', 'NTP v4', 7, 'RFC 5905', (f) => {
  const ts = (n, vi, desc, t) => [n, vi, desc, t == null ? '0 (chưa có)' : clock(t), ntpTs(t)];
  const ref = f.refId ?? '';
  const refBytes = /^\d+\.\d+\.\d+\.\d+$/.test(ref) ? ref.split('.').map(Number) : [...ascii(ref), 0, 0, 0, 0].slice(0, 4);
  return [
    ['flags', 'LI / Version / Mode', `Leap Indicator 0 (không có giây nhuận), Version 4, Mode ${f.mode} = ${NTP_MODE[f.mode]}.`, `v4, mode ${f.mode} (${NTP_MODE[f.mode]})`, [(4 << 3) | f.mode]],
    ['stratum', 'Stratum', f.mode === 3 ? 'Client gửi 0 vì chưa đồng bộ.' : 'Khoảng cách tới đồng hồ gốc: 1 = nối thẳng đồng hồ nguyên tử/GPS, 2 = đồng bộ từ máy stratum 1, … 16 = chưa đồng bộ. Client sẽ có stratum lớn hơn server 1.', f.stratum, [f.stratum]],
    ['poll', 'Poll', `Khoảng cách giữa hai lần hỏi: 2^${f.poll} = ${2 ** f.poll} giây.`, `${2 ** f.poll} s`, [f.poll]],
    ['prec', 'Precision', 'Độ chính xác đồng hồ: 2^-20 ≈ 1 micro giây.', '2^-20', [0xec]],
    ['rdelay', 'Root Delay', 'Tổng độ trễ đi–về tới đồng hồ gốc.', f.mode === 4 ? '0,0153 s' : 0, f.mode === 4 ? [0, 0, 0x03, 0xeb] : [0, 0, 0, 0]],
    ['rdisp', 'Root Dispersion', 'Sai số tối đa tích luỹ so với đồng hồ gốc.', f.mode === 4 ? '0,0210 s' : 0, f.mode === 4 ? [0, 0, 0x05, 0x60] : [0, 0, 0, 0]],
    ['refid', 'Reference ID', f.mode === 4 ? 'Server đang đồng bộ theo ai: với stratum 2 trở lên là IP của server cấp trên.' : 'Client chưa đồng bộ nên để trống.', ref || '(trống)', refBytes],
    ts('ref', 'Reference Timestamp', 'Lần cuối máy gửi chỉnh đồng hồ của nó.', f.ref),
    ts('org', 'Origin Timestamp (T1)', f.mode === 4 ? 'Server chép lại thời điểm client gửi gói hỏi. Client dùng để ghép trả lời với câu hỏi.' : 'Trống ở gói hỏi đầu tiên.', f.org),
    ts('rec', 'Receive Timestamp (T2)', 'Thời điểm server nhận gói hỏi, theo đồng hồ server.', f.rec),
    ts('xmt', f.mode === 4 ? 'Transmit Timestamp (T3)' : 'Transmit Timestamp (T1)', f.mode === 4 ? 'Thời điểm server gửi gói trả lời.' : 'Thời điểm client gửi, theo đồng hồ (đang lệch) của client.', f.xmt),
  ];
});

// ---------- Syslog: RFC 3164 (dạng thiết bị Cisco gửi) ----------
const SEV = ['Emergency', 'Alert', 'Critical', 'Error', 'Warning', 'Notice', 'Informational', 'Debug'];
const FAC = { 23: 'local7', 4: 'auth', 1: 'user' };
/** fields: { facility, severity, text } — text là phần sau <PRI> */
export const syslog = proto('syslog', 'Syslog', 'Syslog', 7, 'RFC 3164', (f) => {
  const pri = f.facility * 8 + f.severity;
  return [
    ['pri', 'PRI', `PRI = facility × 8 + severity = ${f.facility} × 8 + ${f.severity} = ${pri}. Facility ${f.facility} = ${FAC[f.facility]}, severity ${f.severity} = ${SEV[f.severity]}. Số càng nhỏ càng nghiêm trọng.`, `<${pri}> (${FAC[f.facility]}.${SEV[f.severity].toLowerCase()})`, ascii(`<${pri}>`)],
    ['msg', 'Message', 'Nội dung dạng chữ, không mã hoá. Mẫu Cisco: số thứ tự, thời gian, rồi %FACILITY-SEVERITY-MNEMONIC: mô tả.', f.text, ascii(f.text)],
  ];
});

// ---------- SNMP v2c: RFC 3416, mã hoá BER (ASN.1) ----------
const len = (n) => (n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 0xff]);
const tlv = (t, body) => [t, ...len(body.length), ...body];
// chia thay vì dịch bit: Counter32 vượt 2^31 thì `>>` của JS ra số âm
const int = (n) => { const b = []; do { b.unshift(n % 256); n = Math.floor(n / 256); } while (n > 0); if (b[0] & 0x80) b.unshift(0); return tlv(0x02, b); };
export const oid = (s) => {
  const p = s.split('.').map(Number), out = [p[0] * 40 + p[1]];
  for (const v of p.slice(2)) { const b = [v & 0x7f]; for (let x = v >> 7; x; x >>= 7) b.unshift((x & 0x7f) | 0x80); out.push(...b); }
  return tlv(0x06, out);
};
const VAL = {
  null: () => [0x05, 0x00],
  str: (v) => tlv(0x04, ascii(v)),
  int: (v) => int(v),
  ticks: (v) => { const t = int(v); t[0] = 0x43; return t; },
  counter: (v) => { const t = int(v); t[0] = 0x41; return t; },
  oid: (v) => oid(v),
};
const PDU = { 0xa0: 'GetRequest', 0xa2: 'Response', 0xa7: 'SNMPv2-Trap' };
/** fields: { community, pdu: 0xa0|0xa2|0xa7, reqId, vars: [{ oid, name, type, val, show, desc }] } */
export const snmp = proto('snmp', 'SNMP', 'SNMP v2c', 7, 'RFC 3416', (f) => {
  const vbs = f.vars.map((v) => ({ ...v, bytes: tlv(0x30, [...oid(v.oid), ...VAL[v.type](v.val)]) }));
  const vbList = vbs.flatMap((v) => v.bytes);
  const pduBody = [...int(f.reqId), ...int(0), ...int(0), ...tlv(0x30, vbList)];
  const msgBody = [...int(1), ...tlv(0x04, ascii(f.community)), ...tlv(f.pdu, pduBody)];
  const hdr = (t, n) => [t, ...len(n)];
  return [
    ['msg', 'SEQUENCE (bản tin)', 'BER: mỗi phần tử là Type–Length–Value. 0x30 = SEQUENCE, theo sau là độ dài cả bản tin.', `${msgBody.length} byte`, hdr(0x30, msgBody.length)],
    ['ver', 'Version', 'INTEGER 1 = SNMPv2c (0 = v1). Bản v3 có thêm xác thực và mã hoá theo người dùng.', '1 (v2c)', int(1)],
    ['comm', 'Community', 'Chuỗi "mật khẩu" của v1/v2c, gửi dạng rõ trong mọi gói. Ai bắt được gói là biết community. Vì vậy nên dùng SNMPv3 (authPriv).', f.community, tlv(0x04, ascii(f.community))],
    ['pdu', 'PDU Type', `0x${f.pdu.toString(16)} = ${PDU[f.pdu]}.`, PDU[f.pdu], hdr(f.pdu, pduBody.length)],
    ['reqid', 'Request ID', 'Ghép Response với GetRequest.', f.reqId, int(f.reqId)],
    ['err', 'Error Status / Index', '0 = không lỗi.', '0 / 0', [...int(0), ...int(0)]],
    ['vbl', 'Varbind List', 'Danh sách cặp OID–giá trị.', `${vbs.length} biến`, hdr(0x30, vbList.length)],
    ...vbs.map((v, i) => [`vb${i}`, `${v.name} (${v.oid})`, v.desc, v.show, v.bytes]),
  ];
});

// ---------- Telnet: RFC 854 ----------
/** fields: { text: string, desc } — dữ liệu người dùng gõ hoặc thiết bị in ra, đi nguyên dạng chữ */
export const telnet = proto('telnet', 'Telnet', 'Telnet', 7, 'RFC 854', (f) => [
  ['data', 'Data', f.desc, JSON.stringify(f.text), ascii(f.text)],
]);

// ---------- SSH: RFC 4253 ----------
const nameList = (s) => [...u32(s.length), ...ascii(s)];
/** fields: { banner: 'SSH-2.0-…' } | { kexinit: { kex, hostkey, enc, mac }, seed } | { encrypted: n, what, seed } */
export const ssh = proto('ssh', 'SSH', 'SSH-2', 7, 'RFC 4253', (f) => {
  if (f.banner) return [['ver', 'Protocol Version Exchange', 'Dòng đầu tiên, dạng chữ, kết thúc bằng CR LF: phiên bản giao thức (2.0) và phần mềm. Chỉ dòng này và KEXINIT là đọc được.', f.banner, ascii(`${f.banner}\r\n`)]];
  if (f.encrypted) {
    return [
      ['plen', 'Packet Length', 'Độ dài gói. Với chế độ AES-GCM, trường này đi rõ để bên nhận biết cắt gói ở đâu.', f.encrypted, u32(f.encrypted)],
      ['enc', 'Encrypted Packet', `Đã mã hoá: ${f.what}. Kèm MAC (hoặc thẻ GCM) để phát hiện gói bị sửa.`, `${f.encrypted} byte (đã mã hoá)`, sample(f.encrypted, f.seed)],
    ];
  }
  const k = f.kexinit;
  const lists = [
    ['kex', 'kex_algorithms', 'Cách trao khoá (Diffie-Hellman). Hai bên chọn thuật toán đầu tiên của client mà server cũng có.', k.kex, nameList(k.kex)],
    ['hk', 'server_host_key_algorithms', 'Loại khoá server dùng để ký, chứng minh nó đúng là thiết bị đó. Lần đầu kết nối, client hỏi người dùng có tin vân tay khoá này không.', k.hostkey, nameList(k.hostkey)],
    ['enc', 'encryption (client→server, server→client)', 'Thuật toán mã hoá cho mỗi chiều.', k.enc, [...nameList(k.enc), ...nameList(k.enc)]],
    ['mac', 'mac (hai chiều)', 'Thuật toán kiểm tra toàn vẹn (bỏ qua khi dùng AES-GCM vì đã có sẵn).', k.mac, [...nameList(k.mac), ...nameList(k.mac)]],
    ['comp', 'compression, languages (hai chiều)', 'Không nén, không chọn ngôn ngữ.', 'none', [...nameList('none'), ...nameList('none'), ...nameList(''), ...nameList('')]],
  ];
  const payload = [20, ...sample(16, f.seed), ...lists.flatMap((r) => r[4]), 0, 0, 0, 0, 0];
  let pad = 8 - ((5 + payload.length) % 8); if (pad < 4) pad += 8;
  return [
    ['plen', 'Packet Length', 'Độ dài gói (không tính chính trường này).', 1 + payload.length + pad, u32(1 + payload.length + pad)],
    ['padlen', 'Padding Length', 'Số byte đệm cuối gói, để tổng độ dài chia hết cho 8.', pad, [pad]],
    ['code', 'Message Code', '20 = SSH_MSG_KEXINIT: mỗi bên liệt kê thuật toán mình hỗ trợ.', '20 (KEXINIT)', [20]],
    ['cookie', 'Cookie', '16 byte ngẫu nhiên, để hai lần trao khoá không bao giờ giống nhau.', '16 byte', sample(16, f.seed)],
    ...lists,
    ['tail', 'first_kex_packet_follows / reserved', 'Không đoán trước thuật toán; 4 byte dự trữ.', '0', [0, 0, 0, 0, 0]],
    ['pad', 'Padding', 'Byte đệm.', `${pad} byte`, sample(pad, 7)],
  ];
});

// ---------- TACACS+: RFC 8907 ----------
const TAC_TYPE = { 1: 'Authentication', 2: 'Authorization', 3: 'Accounting' };
/** fields: { type: 1|2|3, seq, session: number, size, what } — thân gói đã bị che bằng MD5 của khoá chung */
export const tacacs = proto('tacacs', 'TACACS+', 'TACACS+', 7, 'RFC 8907', (f) => [
  ['ver', 'Version', 'Major 0xC, minor 0.', '0xC0', [0xc0]],
  ['type', 'Packet Type', '1 = Authentication (bạn là ai), 2 = Authorization (được làm gì), 3 = Accounting (đã làm gì). TACACS+ tách riêng ba việc, RADIUS gộp xác thực với cấp quyền.', `${f.type} (${TAC_TYPE[f.type]})`, [f.type]],
  ['seq', 'Sequence Number', 'Đếm trong một phiên: lẻ = client (thiết bị mạng) gửi, chẵn = server gửi.', f.seq, [f.seq]],
  ['flags', 'Flags', '0 = thân gói đã được che (obfuscated) bằng khoá chung. Bit 0x04 = dùng lại một kết nối TCP cho nhiều phiên.', '0x00', [0]],
  ['sid', 'Session ID', 'Số ngẫu nhiên, giữ nguyên trong cả phiên.', `0x${f.session.toString(16)}`, u32(f.session)],
  ['len', 'Length', 'Độ dài thân gói.', f.size, u32(f.size)],
  ['body', 'Body (đã che)', `Toàn bộ thân gói bị che bằng MD5 của khoá chung, session ID và số thứ tự, kể cả tên đăng nhập và mật khẩu. Bên trong: ${f.what}.`, `${f.size} byte (đã che)`, sample(f.size, f.type * 13 + f.seq)],
]);
