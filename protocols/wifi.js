// protocols/wifi.js
// Giao thức cho kịch bản Wi-Fi: khung 802.11 (quản lý + dữ liệu), EAPOL-Key (bắt tay 4 bước WPA2), CAPWAP (AP ↔ WLC).
// Đơn giản hoá: không có radiotap, không có FCS; nonce, MIC và phần mã hoá là byte mẫu cố định, không phải mật mã thật.

import { BitWriter } from '../packet/bytes.js';
import { parseMac, parseIp } from '../packet/addr.js';

const u16 = (n) => [(n >> 8) & 0xff, n & 0xff];
const le16 = (n) => [n & 0xff, (n >> 8) & 0xff];
const ascii = (s) => [...new TextEncoder().encode(s)];
const hex = (b) => b.map((x) => x.toString(16).padStart(2, '0')).join('');
/** Byte mẫu trông như ngẫu nhiên nhưng cố định theo seed. */
export const sample = (n, seed) => Array.from({ length: n }, (_, i) => (seed * 31 + i * 97 + ((i * i) >> 2)) & 0xff);

function proto(id, name, nameVi, osiLayer, rfc, rows) {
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

// ---------- IEEE 802.11 ----------
// [type, subtype, tên]
const KIND = {
  assocReq: [0, 0, 'Association Request'], assocResp: [0, 1, 'Association Response'],
  reassocReq: [0, 2, 'Reassociation Request'], reassocResp: [0, 3, 'Reassociation Response'],
  probeReq: [0, 4, 'Probe Request'], probeResp: [0, 5, 'Probe Response'],
  beacon: [0, 8, 'Beacon'], auth: [0, 11, 'Authentication'], data: [2, 0, 'Data'],
};
const RATES = [0x82, 0x84, 0x8b, 0x96, 0x0c, 0x12, 0x18, 0x24]; // 1, 2, 5.5, 11 (bắt buộc) + 6, 9, 12, 18 Mbps
const OUI = [0x00, 0x0f, 0xac];
const ie = (id, body) => [id, body.length, ...body];
/** RSN IE: CCMP cho cả khoá nhóm và khoá cặp; AKM 2 = PSK (WPA2-Personal), 1 = 802.1X (Enterprise). */
const rsn = (akm) => ie(48, [...le16(1), ...OUI, 4, ...le16(1), ...OUI, 4, ...le16(1), ...OUI, akm, 0, 0]);

/**
 * fields: { kind, addr1, addr2, addr3, seq, toDS?, fromDS?, ssid?, channel?, wpa2?: 'psk'|'eap',
 *           status?, aid?, authSeq? }
 * kind = beacon | probeReq | probeResp | auth | assocReq | assocResp | reassocReq (kèm oldAp) | reassocResp | data
 */
export const wlan = proto('wlan', 'IEEE 802.11', 'Khung Wi-Fi 802.11', 2, 'IEEE 802.11-2020', (f) => {
  const [type, sub, kname] = KIND[f.kind];
  const flags = (f.toDS ? 1 : 0) | (f.fromDS ? 2 : 0) | (f.ccmp ? 0x40 : 0);
  const flagTxt = f.kind !== 'data' ? 'không có cờ (khung quản lý)' : f.toDS ? 'ToDS = 1: từ máy trạm đi vào mạng dây qua AP' : 'FromDS = 1: từ mạng dây đi ra máy trạm qua AP';
  const role = f.kind !== 'data' ? ['Địa chỉ nhận (RA/DA)', 'Địa chỉ gửi (TA/SA)', 'BSSID'] : f.toDS ? ['BSSID (AP nhận)', 'SA (máy gửi)', 'DA (đích cuối trên mạng dây)'] : ['DA (máy trạm nhận)', 'BSSID (AP gửi)', 'SA (nguồn gốc trên mạng dây)'];
  const roleTxt = f.kind !== 'data'
    ? ['Ai nhận khung này. ff:ff:ff:ff:ff:ff = mọi máy nghe được.', 'Ai phát khung này.', 'BSSID = MAC của radio AP, tên định danh của "ô" Wi-Fi.']
    : f.toDS
      ? ['Trên không, khung luôn gửi tới AP trước. Địa chỉ 1 là AP.', 'Máy gửi gốc.', 'Đích thật nằm sau AP. AP sẽ dùng địa chỉ này làm MAC đích khi chuyển sang Ethernet.']
      : ['Máy trạm nhận khung.', 'AP phát khung này lên sóng.', 'Máy gửi gốc ở mạng dây. AP giữ lại để máy trạm biết ai gửi.'];
  const head = [
    ['fc', 'Frame Control', `Phiên bản 0, Type ${type} (${type ? 'Data' : 'Management'}), Subtype ${sub} (${kname}). Khác Ethernet: 802.11 phân loại khung ngay từ 2 byte đầu.`, `${kname} (type ${type}, subtype ${sub})`, [(sub << 4) | (type << 2)]],
    ['flags', 'Flags', `${flagTxt}${f.ccmp ? '; Protected = 1: phần thân đã mã hoá' : ''}. Hai bit ToDS/FromDS quyết định ý nghĩa của 3 địa chỉ phía sau.`, `0x${flags.toString(16).padStart(2, '0')}`, [flags]],
    ['dur', 'Duration', 'Thời gian (micro giây) kênh còn bận cho khung này và ACK. Máy khác nghe được sẽ chờ (NAV) để tránh va chạm. Ghi little-endian.', f.addr1 === 'ff:ff:ff:ff:ff:ff' ? 0 : 44, le16(f.addr1 === 'ff:ff:ff:ff:ff:ff' ? 0 : 44)],
    ['a1', `Địa chỉ 1: ${role[0]}`, roleTxt[0], f.addr1, parseMac(f.addr1)],
    ['a2', `Địa chỉ 2: ${role[1]}`, roleTxt[1], f.addr2, parseMac(f.addr2)],
    ['a3', `Địa chỉ 3: ${role[2]}`, roleTxt[2], f.addr3, parseMac(f.addr3)],
    ['seq', 'Sequence Control', 'Số thứ tự khung (12 bit cao) + số mảnh (4 bit thấp). Bên nhận dùng để bỏ khung gửi lại trùng.', f.seq, le16(f.seq << 4)],
  ];
  const ssid = f.ssid != null ? [['ssid', 'IE 0: SSID', f.ssid ? 'Tên mạng Wi-Fi. Đây chỉ là nhãn, không phải biện pháp bảo mật: ẩn SSID thì tên vẫn lộ trong Probe Request/Response.' : 'SSID rỗng (wildcard): hỏi mọi mạng đang có quanh đây.', f.ssid || '(wildcard)', ie(0, ascii(f.ssid))]] : [];
  const rates = [['rates', 'IE 1: Supported Rates', 'Các tốc độ hỗ trợ. Bit cao bật = tốc độ bắt buộc (basic rate) của mạng.', '1*, 2*, 5.5*, 11*, 6, 9, 12, 18 Mbps', ie(1, RATES)]];
  const ds = f.channel ? [['ds', 'IE 3: DS Parameter Set', 'Kênh AP đang phát.', `kênh ${f.channel}`, ie(3, [f.channel])]] : [];
  const rsnRow = f.wpa2 ? [['rsn', 'IE 48: RSN (WPA2)', `Mạng dùng WPA2: mã hoá CCMP-AES, xác thực ${f.wpa2 === 'eap' ? '802.1X (Enterprise, mỗi người một tài khoản)' : 'PSK (Personal, chung một mật khẩu)'}.`, `CCMP, AKM ${f.wpa2 === 'eap' ? '802.1X' : 'PSK'}`, rsn(f.wpa2 === 'eap' ? 1 : 2)]] : [];
  const cap = (f.wpa2 ? 0x0011 : 0x0001) | 0x0400; // ESS, Privacy, Short Slot Time
  const capRow = ['cap', 'Capability Information', `Bit ESS = 1: có AP (không phải ad-hoc).${f.wpa2 ? ' Bit Privacy = 1: mạng có mã hoá.' : ''}`, `0x${cap.toString(16).padStart(4, '0')}`, le16(cap)];
  let body = [];
  if (f.kind === 'beacon' || f.kind === 'probeResp') {
    body = [
      ['ts', 'Timestamp', 'Đồng hồ của AP (micro giây). Máy trạm chỉnh đồng hồ theo để thức dậy đúng lúc nghe Beacon.', '8 byte', sample(8, 9)],
      ['bi', 'Beacon Interval', 'Chu kỳ phát Beacon, đơn vị TU = 1024 µs. 100 TU ≈ 102,4 ms, tức khoảng 10 Beacon mỗi giây.', '100 TU', le16(100)],
      capRow, ...ssid, ...rates, ...ds, ...rsnRow,
    ];
  } else if (f.kind === 'probeReq') {
    body = [...ssid, ...rates];
  } else if (f.kind === 'auth') {
    body = [
      ['alg', 'Authentication Algorithm', '0 = Open System: bước này chỉ là thủ tục, ai cũng qua. Kiểm tra mật khẩu thật nằm ở bắt tay 4 bước WPA2 sau khi kết nối. (WPA3 dùng 3 = SAE ngay tại bước này.)', '0 (Open System)', le16(0)],
      ['aseq', 'Authentication SEQ', '1 = máy trạm hỏi, 2 = AP trả lời.', f.authSeq, le16(f.authSeq)],
      ['st', 'Status Code', '0 = thành công.', '0 (Successful)', le16(0)],
    ];
  } else if (f.kind === 'assocReq' || f.kind === 'reassocReq') {
    body = [capRow, ['li', 'Listen Interval', 'Máy trạm ngủ tiết kiệm pin tối đa bao nhiêu chu kỳ Beacon. AP giữ hàng đợi khung cho nó trong lúc đó.', 10, le16(10)],
      ...(f.oldAp ? [['old', 'Current AP Address', 'BSSID của AP đang dùng. AP mới nhờ đó biết máy chuyển từ đâu tới.', f.oldAp, parseMac(f.oldAp)]] : []), ...ssid, ...rates, ...rsnRow];
  } else if (f.kind === 'assocResp' || f.kind === 'reassocResp') {
    body = [capRow, ['st', 'Status Code', '0 = chấp nhận kết nối.', '0 (Successful)', le16(0)],
      ['aid', 'Association ID', 'Số hiệu AP cấp cho máy trạm (2 bit cao luôn bật). AP dùng AID để báo máy đang ngủ rằng có khung chờ.', f.aid, le16(f.aid | 0xc000)], ...rates];
  } else if (f.ccmp) {
    // khung dữ liệu sau bắt tay WPA2: CCMP header 8 byte + phần mã hoá + MIC 8 byte
    const pn = f.ccmp.pn;
    body = [
      ['ccmp', 'CCMP Header', `Packet Number (PN) = ${pn}: tăng mỗi khung, bên nhận bỏ khung có PN cũ (chống phát lại). Key ID 0, bit Ext IV = 1.`, `PN ${pn}, Key ID 0`, [pn & 0xff, (pn >> 8) & 0xff, 0, 0x20, 0, 0, 0, 0]],
      ['enc', 'Encrypted Data', `Đã mã hoá AES bằng khoá TK. Bên trong là LLC/SNAP + ${f.ccmp.what}, nhưng người bắt sóng chỉ thấy byte vô nghĩa.`, `${f.ccmp.size} byte (đã mã hoá)`, sample(f.ccmp.size, pn + 50)],
      ['cmic', 'CCMP MIC', 'Mã kiểm tra 8 byte: khung bị sửa trên đường thì không khớp và bị bỏ.', '8 byte', sample(8, pn + 70)],
    ];
  }
  return [...head, ...body];
});

// ---------- LLC/SNAP: IEEE 802.2 + RFC 1042 ----------
/** fields: { etherType } — trên Wi-Fi, gói IP/ARP/EAPOL đi sau 8 byte LLC/SNAP thay vì EtherType của Ethernet II. */
export const snap = proto('snap', 'LLC/SNAP', 'LLC/SNAP (802.2)', 2, 'IEEE 802.2 / RFC 1042', (f) => {
  const cisco = f.oui === 'cisco';
  const name = cisco ? 'CDP' : { 0x0800: 'IPv4', 0x0806: 'ARP', 0x888e: 'EAPOL', 0x86dd: 'IPv6' }[f.etherType] || '';
  return [
    ['dsap', 'DSAP / SSAP', '0xAA 0xAA = có phần SNAP theo sau.', '0xAA / 0xAA', [0xaa, 0xaa]],
    ['ctrl', 'Control', '0x03 = Unnumbered Information.', '0x03', [3]],
    cisco ? ['oui', 'OUI', '00:00:0c = mã của Cisco: phần sau là giao thức riêng của Cisco.', '00:00:0c (Cisco)', [0, 0, 0x0c]]
      : ['oui', 'OUI', '00:00:00 = phần sau là một EtherType bình thường (RFC 1042).', '00:00:00', [0, 0, 0]],
    cisco ? ['type', 'PID', '0x2000 = CDP (0x010b là PVST+, 0x2004 là DTP).', '0x2000 (CDP)', u16(0x2000)] : ['type', 'EtherType', 'Cho biết tầng trên là gì, giống trường EtherType của Ethernet II. AP chép giá trị này sang khung Ethernet khi chuyển ra mạng dây.', `0x${f.etherType.toString(16).padStart(4, '0')} (${name})`, u16(f.etherType)],
  ];
});

// ---------- EAPOL-Key: IEEE 802.11i (bắt tay 4 bước) ----------
const KI = { 1: 0x008a, 2: 0x010a, 3: 0x13ca, 4: 0x030a };
const KI_TXT = {
  1: 'Pairwise, Ack: AP gửi ANonce, chưa có MIC vì AP chưa có PTK.',
  2: 'Pairwise, MIC: máy trạm gửi SNonce, có MIC để chứng minh nó biết mật khẩu.',
  3: 'Pairwise, Install, Ack, MIC, Secure, Encrypted Key Data: AP bảo cài khoá, gửi kèm GTK đã mã hoá.',
  4: 'Pairwise, MIC, Secure: máy trạm xác nhận đã cài khoá.',
};
/** fields: { msg: 1..4, replay } */
export const eapolKey = proto('eapolKey', 'EAPOL-Key', 'EAPOL-Key (WPA2)', 2, 'IEEE 802.11i', (f) => {
  const m = f.msg;
  const nonce = m === 1 ? sample(32, 21) : m === 2 ? sample(32, 22) : m === 3 ? sample(32, 21) : new Array(32).fill(0);
  const mic = m === 1 ? new Array(16).fill(0) : sample(16, 40 + m);
  const kd = m === 2 ? rsn(2) : m === 3 ? sample(56, 33) : [];
  const len = 95 + kd.length;
  return [
    ['ver', 'Version', 'Phiên bản 802.1X.', 2, [2]],
    ['ptype', 'Packet Type', '3 = EAPOL-Key: bản tin trao khoá (khác 0 = EAP của 802.1X).', '3 (Key)', [3]],
    ['len', 'Length', 'Độ dài phần thân.', len, u16(len)],
    ['desc', 'Key Descriptor Type', '2 = RSN (WPA2).', '2 (RSN)', [2]],
    ['ki', 'Key Information', `Các cờ cho biết đây là bản tin thứ mấy. ${KI_TXT[m]}`, `0x${KI[m].toString(16).padStart(4, '0')} (bản tin ${m}/4)`, u16(KI[m])],
    ['klen', 'Key Length', '16 byte = độ dài khoá CCMP.', m === 4 ? 0 : 16, u16(m === 4 ? 0 : 16)],
    ['replay', 'Replay Counter', 'Bộ đếm chống phát lại. Bản tin trả lời dùng lại số của bản tin hỏi.', f.replay, [0, 0, 0, 0, 0, 0, 0, f.replay]],
    ['nonce', 'Key Nonce', m === 1 ? 'ANonce: số ngẫu nhiên của AP.' : m === 2 ? 'SNonce: số ngẫu nhiên của máy trạm.' : m === 3 ? 'Gửi lại ANonce.' : 'Bỏ trống.', m === 4 ? '0…' : `${hex(nonce.slice(0, 6))}…`, nonce],
    ['iv', 'Key IV', 'Không dùng với CCMP.', '0…', new Array(16).fill(0)],
    ['rsc', 'Key RSC', 'Số thứ tự khởi đầu cho khoá nhóm.', 0, new Array(8).fill(0)],
    ['id', 'Key ID', 'Dự trữ.', 0, new Array(8).fill(0)],
    ['mic', 'Key MIC', m === 1 ? 'Toàn 0: AP chưa tính được PTK nên chưa ký.' : 'Mã kiểm tra tính bằng KCK (một phần của PTK). Sai mật khẩu thì PTK sai, MIC sai, và AP bỏ qua.', m === 1 ? '0…' : `${hex(mic.slice(0, 6))}…`, mic],
    ['kdlen', 'Key Data Length', 'Độ dài phần dữ liệu khoá.', kd.length, u16(kd.length)],
    ...(kd.length ? [['kd', 'Key Data', m === 2 ? 'RSN IE của máy trạm, để AP so với Association Request (chống tấn công hạ cấp).' : 'GTK (khoá nhóm cho broadcast/multicast) đã mã hoá bằng KEK.', m === 2 ? 'RSN IE' : `${kd.length} byte (GTK đã mã hoá)`, kd]] : []),
  ];
});

// ---------- CAPWAP: RFC 5415 / 5416 ----------
const CW_MSG = { 1: 'Discovery Request', 2: 'Discovery Response', 3: 'Join Request', 4: 'Join Response', 5: 'Configuration Status Request', 6: 'Configuration Status Response' };
/**
 * fields: { control: { type, seq, elems: [{ t, name, val: number[], show, desc }] } }
 *       | { dtls: { ctype: 22|23, seq, size, what } }   (control đã mã hoá DTLS)
 *       | { data: true }                                  (đường hầm dữ liệu, khung 802.11 theo sau)
 */
export const capwap = proto('capwap', 'CAPWAP', 'CAPWAP (AP ↔ WLC)', 5, 'RFC 5415', (f) => {
  if (f.dtls) {
    const d = f.dtls;
    return [
      ['pre', 'Preamble', 'Version 0, Type 1 = phía sau là bản tin DTLS. Kênh điều khiển CAPWAP bắt buộc mã hoá DTLS sau bước Discovery.', '0x01 (DTLS)', [0x01, 0, 0, 0]],
      ['ct', 'DTLS Content Type', d.ctype === 22 ? '22 = Handshake: hai bên đổi chứng chỉ để xác thực lẫn nhau.' : '23 = Application Data: bản tin CAPWAP đã mã hoá.', d.ctype === 22 ? '22 (Handshake)' : '23 (Application Data)', [d.ctype]],
      ['ver', 'DTLS Version', '0xFEFD = DTLS 1.2 (TLS chạy trên UDP).', 'DTLS 1.2', [0xfe, 0xfd]],
      ['ep', 'Epoch + Sequence', 'DTLS tự đánh số vì UDP có thể mất hoặc đảo gói.', `epoch ${d.ctype === 22 ? 0 : 1}, seq ${d.seq}`, [0, d.ctype === 22 ? 0 : 1, 0, 0, 0, 0, 0, d.seq]],
      ['len', 'Length', 'Số byte phía sau.', d.size, u16(d.size)],
      ['data', d.ctype === 22 ? 'Handshake' : 'Encrypted', d.what, `${d.size} byte`, sample(d.size, d.seq + d.ctype)],
    ];
  }
  // Header CAPWAP 8 byte: HLEN = 2 (đơn vị 4 byte), WBID = 1 (802.11), cờ T bật khi khung 802.11 nguyên bản theo sau
  const t = f.data ? 1 : 0;
  const w2 = (2 << 19) | (1 << 9) | (t << 8); // 24 bit sau Preamble: HLEN(5) RID(5)=0 WBID(5) T F L W M K Flags(3)
  const head = [
    ['pre', 'Preamble', 'Version 0, Type 0 = phía sau là header CAPWAP không mã hoá.', '0x00', [0]],
    ['hdr', 'HLEN / RID / WBID / Flags', `HLEN = 2 (header 8 byte). WBID = 1: công nghệ không dây là 802.11.${t ? ' Cờ T = 1: khung đi kèm là khung 802.11 nguyên bản.' : ''}`, `HLEN 2, WBID 1, T=${t}`, [(w2 >> 16) & 0xff, (w2 >> 8) & 0xff, w2 & 0xff]],
    ['frag', 'Fragment ID / Offset', 'Không chia mảnh.', 0, [0, 0, 0, 0]],
  ];
  if (f.data) return head;
  const c = f.control;
  const elems = c.elems.map((e) => [`e${e.t}`, `Element ${e.t}: ${e.name}`, e.desc, e.show, [...u16(e.t), ...u16(e.val.length), ...e.val]]);
  const elen = elems.reduce((n, r) => n + r[4].length, 0) + 3;
  return [
    ...head,
    ['mtype', 'Message Type', `${c.type} = ${CW_MSG[c.type]}.`, `${c.type} (${CW_MSG[c.type]})`, [0, 0, 0, c.type]],
    ['mseq', 'Sequence Number', 'Ghép bản tin trả lời với bản tin hỏi.', c.seq, [c.seq]],
    ['mlen', 'Message Element Length', 'Tổng độ dài các element phía sau (tính cả 1 byte Flags).', elen, u16(elen)],
    ['mflags', 'Flags', 'Luôn 0.', 0, [0]],
    ...elems,
  ];
});

export const ip4 = (s) => [...parseIp(s)];
