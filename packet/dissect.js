// packet/dissect.js — đọc BYTE của gói bắt ngoài đời thành cây trường (cùng dạng với serialize.js) kèm giải thích tiếng Việt.
// Ngược chiều với protocols/*.js: ở đó dựng gói từ trường, ở đây chỉ có byte và phải chịu được gói lạ, gói cụt.
// dissect(pkt) → { ...pkt, tree, layers, row }. analyze(pkts) thêm ghi chú TCP và danh sách điểm đáng chú ý.
import { ipv6ToString } from './addr.js';

const hx = (n, w = 4) => '0x' + (n >>> 0).toString(16).padStart(w, '0');
const ETYPE = { 0x0800: 'IPv4', 0x0806: 'ARP', 0x86dd: 'IPv6', 0x8100: '802.1Q', 0x88a8: '802.1ad', 0x888e: 'EAPOL (802.1X)', 0x88cc: 'LLDP', 0x8847: 'MPLS', 0x8863: 'PPPoE Discovery', 0x8864: 'PPPoE Session' };
const IPP = { 1: 'ICMP', 2: 'IGMP', 6: 'TCP', 17: 'UDP', 41: 'IPv6', 47: 'GRE', 50: 'ESP', 51: 'AH', 58: 'ICMPv6', 88: 'EIGRP', 89: 'OSPF', 112: 'VRRP' };
const PORT = { 20: 'FTP-DATA', 21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 67: 'DHCP', 68: 'DHCP', 69: 'TFTP', 80: 'HTTP', 88: 'Kerberos', 110: 'POP3', 123: 'NTP', 137: 'NBNS', 138: 'NetBIOS', 143: 'IMAP', 161: 'SNMP', 162: 'SNMP trap', 179: 'BGP', 389: 'LDAP', 443: 'HTTPS', 445: 'SMB', 500: 'IKE', 514: 'Syslog', 546: 'DHCPv6', 547: 'DHCPv6', 587: 'SMTP', 636: 'LDAPS', 993: 'IMAPS', 1812: 'RADIUS', 1813: 'RADIUS', 1900: 'SSDP', 1985: 'HSRP', 3306: 'MySQL', 3389: 'RDP', 4500: 'IPsec NAT-T', 5060: 'SIP', 5353: 'mDNS', 5355: 'LLMNR', 8080: 'HTTP' };
const ICMP = { 0: 'Echo (ping) reply', 3: 'Destination unreachable', 5: 'Redirect', 8: 'Echo (ping) request', 11: 'Time-to-live exceeded', 12: 'Parameter problem' };
const UNREACH = ['Network unreachable', 'Host unreachable', 'Protocol unreachable', 'Port unreachable', 'Fragmentation needed', 'Source route failed'];
const ICMP6 = { 1: 'Destination unreachable', 2: 'Packet too big', 3: 'Time exceeded', 128: 'Echo (ping) request', 129: 'Echo (ping) reply', 130: 'Multicast Listener Query', 131: 'Multicast Listener Report', 133: 'Router Solicitation', 134: 'Router Advertisement', 135: 'Neighbor Solicitation', 136: 'Neighbor Advertisement', 143: 'Multicast Listener Report v2' };
const DTYPE = { 1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 12: 'PTR', 15: 'MX', 16: 'TXT', 28: 'AAAA', 33: 'SRV', 41: 'OPT', 64: 'SVCB', 65: 'HTTPS' };
const RCODE = { 0: 'không lỗi', 1: 'FORMERR (câu hỏi sai dạng)', 2: 'SERVFAIL (máy chủ lỗi)', 3: 'NXDOMAIN (không có tên này)', 5: 'REFUSED (từ chối)' };
const DHCP_T = ['', 'Discover', 'Offer', 'Request', 'Decline', 'ACK', 'NAK', 'Release', 'Inform'];
const DHCP_O = { 1: 'Subnet Mask', 3: 'Router (gateway)', 6: 'DNS', 12: 'Host Name', 15: 'Domain Name', 42: 'NTP', 43: 'Vendor (option 43)', 50: 'IP muốn xin', 51: 'Thời hạn thuê', 53: 'Loại bản tin', 54: 'DHCP Server', 55: 'Danh sách muốn xin', 60: 'Vendor class', 61: 'Client ID', 66: 'TFTP server', 82: 'Relay Agent (option 82)', 121: 'Static route' };
const TLSV = { 0x0301: 'TLS 1.0', 0x0302: 'TLS 1.1', 0x0303: 'TLS 1.2', 0x0304: 'TLS 1.3', 0x0300: 'SSL 3.0' };
const HS = { 1: 'Client Hello', 2: 'Server Hello', 4: 'New Session Ticket', 11: 'Certificate', 12: 'Server Key Exchange', 14: 'Server Hello Done', 16: 'Client Key Exchange', 20: 'Finished' };
const OSPF = { 1: 'Hello', 2: 'DB Description', 3: 'LS Request', 4: 'LS Update', 5: 'LS Acknowledge' };

class Short extends Error {}

/** Con trỏ đọc: mọi lần đọc quá cuối gói đều ném Short, dissect() bắt lại và ghi "gói bị cắt". */
class Reader {
  constructor(bytes) { this.b = bytes; this.end = bytes.length; this.tree = []; this.layers = []; this.row = { src: '', dst: '', proto: '?', info: '', cls: 'other' }; }
  need(o, n) { if (o + n > this.end) throw new Short(); }
  u8(o) { this.need(o, 1); return this.b[o]; }
  u16(o) { this.need(o, 2); return (this.b[o] << 8) | this.b[o + 1]; }
  u32(o) { return this.u16(o) * 65536 + this.u16(o + 2); }
  mac(o) { this.need(o, 6); return [...this.b.subarray(o, o + 6)].map((x) => x.toString(16).padStart(2, '0')).join(':'); }
  ip4(o) { this.need(o, 4); return [...this.b.subarray(o, o + 4)].join('.'); }
  ip6(o) { this.need(o, 16); return ipv6ToString([...this.b.subarray(o, o + 16)]); }
  text(o, n) { this.need(o, n); return [...this.b.subarray(o, o + n)].map((c) => (c >= 32 && c < 127 ? String.fromCharCode(c) : '.')).join(''); }
  /** Mở một lớp mới; f(tên, nhãn, offset, độ dài, giá trị, giải thích) thêm một trường. */
  layer(id, name, nameVi, osiLayer, rfc, start, fields = {}) {
    const L = { layer: id, name, nameVi, osiLayer, rfc, byteOffset: start, byteLength: 0, fields: [] };
    this.tree.push(L); this.layers.push({ proto: id, fields });
    return (key, label, off, len, display, descriptionVi = '', r = '') => {
      this.need(off, len);
      L.fields.push({ name: `${id}.${key}`, nameVi: label, rfc: r, descriptionVi, display: String(display), bitOffset: off * 8, bitLength: len * 8, byteOffset: off, byteLength: len });
      L.byteLength = Math.max(L.byteLength, off + len - start);
    };
  }
  set(proto, info, cls) { Object.assign(this.row, { proto, info, ...(cls && { cls }) }); }
}

export function dissect(pkt) {
  const r = new Reader(pkt.bytes);
  let cut = false;
  try { start(r, pkt.linktype ?? 1); } catch (e) { if (!(e instanceof Short)) throw e; cut = true; }
  if (cut) r.row.info += pkt.bytes.length < pkt.len ? ' [gói bị cắt lúc bắt]' : ' [gói hỏng hoặc thiếu byte]';
  const eth = r.layers.find((l) => l.proto === 'ethernet')?.fields;
  if (!r.row.src && eth) { r.row.src = eth.src; r.row.dst = eth.dst === 'ff:ff:ff:ff:ff:ff' ? 'Broadcast' : eth.dst; }
  return { ...pkt, tree: r.tree, layers: r.layers, row: r.row, cut };
}

function start(r, linktype) {
  if (linktype === 1) return ethernet(r, 0);
  if (linktype === 101 || linktype === 12 || linktype === 14) return ipAny(r, 0);
  if (linktype === 228) return ipv4(r, 0);
  if (linktype === 229) return ipv6(r, 0);
  if (linktype === 0 || linktype === 108) return ipAny(r, 4); // BSD loopback: 4 byte họ địa chỉ
  if (linktype === 113 || linktype === 276) { // Linux "any"
    const two = linktype === 276, f = r.layer('sll', 'Linux cooked', 'Khung ảo của Linux (bắt ở giao diện "any")', 2, 'LINKTYPE_LINUX_SLL', 0), at = two ? 0 : 14;
    f('proto', 'Protocol', at, 2, ETYPE[r.u16(at)] || hx(r.u16(at)), 'Bắt ở "any" thì không có địa chỉ MAC đích, Linux thay bằng phần đầu này.');
    return ether(r, r.u16(at), two ? 20 : 16);
  }
  if (linktype === 105 || linktype === 127) return wlan(r, linktype === 127 ? r.u8(2) | (r.u8(3) << 8) : 0);
  r.layer('raw', 'Data', `Kiểu liên kết ${linktype} chưa đọc được`, 2, '', 0)('data', 'Data', 0, r.end, `${r.end} byte`);
  r.set('?', `Linktype ${linktype}`);
}

function ipAny(r, o) { return r.u8(o) >> 4 === 6 ? ipv6(r, o) : ipv4(r, o); }

function wlan(r, o) {
  const fc = r.u8(o), type = (fc >> 2) & 3, sub = fc >> 4, x = {};
  const NAME = [{ 0: 'Association Request', 1: 'Association Response', 2: 'Reassociation Request', 3: 'Reassociation Response', 4: 'Probe Request', 5: 'Probe Response', 8: 'Beacon', 10: 'Disassociation', 11: 'Authentication', 12: 'Deauthentication', 13: 'Action' }, { 11: 'RTS', 12: 'CTS', 13: 'ACK' }, { 0: 'Data', 4: 'Null', 8: 'QoS Data', 12: 'QoS Null' }][type]?.[sub] || `Type ${type}/${sub}`;
  const f = r.layer('wlan', 'IEEE 802.11', 'Khung Wi-Fi', 2, 'IEEE 802.11', o, x);
  f('fc', 'Frame Control', o, 2, NAME, `Loại ${['Management: quản lý kết nối', 'Control: điều phối phát sóng', 'Data: chở dữ liệu', 'Extension'][type]}. ${r.u8(o + 1) & 0x08 ? 'Cờ Retry bật: đây là khung gửi lại.' : ''}`);
  x.dst = r.mac(o + 4); f('ra', 'Address 1 (nhận)', o + 4, 6, x.dst, 'Trạm nhận khung này trên sóng.');
  r.row.dst = x.dst === 'ff:ff:ff:ff:ff:ff' ? 'Broadcast' : x.dst; r.set('802.11', NAME);
  if (type === 1 && sub !== 11) return;
  x.src = r.mac(o + 10); f('ta', 'Address 2 (phát)', o + 10, 6, x.src, 'Trạm phát khung này trên sóng.'); r.row.src = x.src;
  if (type !== 1) f('a3', 'Address 3', o + 16, 6, r.mac(o + 16), 'Thường là BSSID, hoặc MAC nguồn/đích ở mạng dây.');
  if (type === 0 && [0, 2, 4, 5, 8].includes(sub)) {
    let i = o + 24 + { 0: 4, 2: 10, 4: 0, 5: 12, 8: 12 }[sub];
    if (r.u8(i) === 0) { const n = r.u8(i + 1), s = n ? new TextDecoder().decode(r.b.subarray(i + 2, i + 2 + n)) : '(ẩn)'; f('ssid', 'SSID', i, 2 + n, s, 'Tên mạng Wi-Fi.'); r.row.info += `, SSID="${s}"`; }
  }
}

function ethernet(r, o) {
  const x = { dst: r.mac(o), src: r.mac(o + 6) }, f = r.layer('ethernet', 'Ethernet', 'Khung Ethernet', 2, 'IEEE 802.3', o, x);
  f('dst', 'MAC đích', o, 6, x.dst, x.dst === 'ff:ff:ff:ff:ff:ff' ? 'Broadcast: mọi máy trong VLAN đều nhận.' : r.u8(o) & 1 ? 'Multicast: gửi cho một nhóm máy.' : 'Máy (hoặc router) kế tiếp nhận khung này, không nhất thiết là đích cuối.');
  f('src', 'MAC nguồn', o + 6, 6, x.src, r.u8(o + 6) & 2 ? 'Địa chỉ tự đặt (bit U/L = 1): hay gặp ở máy ảo hoặc điện thoại dùng MAC ngẫu nhiên.' : '3 byte đầu là mã hãng sản xuất (OUI).');
  const t = r.u16(o + 12);
  if (t >= 0x0600) { f('type', 'EtherType', o + 12, 2, `${hx(t)} (${ETYPE[t] || 'khác'})`, 'Cho biết bên trong là giao thức gì.'); return ether(r, t, o + 14); }
  f('len', 'Length', o + 12, 2, t, 'Nhỏ hơn 1536 nên đây là độ dài, khung theo kiểu 802.3 có LLC.');
  const l = r.layer('llc', 'LLC', 'LLC', 2, 'IEEE 802.2', o + 14), sap = r.u16(o + 14);
  l('sap', 'DSAP / SSAP', o + 14, 2, hx(sap), sap === 0x4242 ? '0x42 là STP.' : sap === 0xaaaa ? '0xAA là SNAP: mã giao thức nằm phía sau.' : '');
  if (sap === 0x4242) return stp(r, o + 17);
  if (sap === 0xaaaa) { const pid = r.u16(o + 20); l('pid', 'SNAP Protocol ID', o + 20, 2, hx(pid)); const n = { 0x2000: 'CDP', 0x2003: 'VTP', 0x2004: 'DTP', 0x010b: 'PVST+' }[pid]; if (pid === 0x010b) return stp(r, o + 22); return r.set(n || 'SNAP', n ? `Bản tin ${n} của Cisco` : hx(pid)); }
  r.set('LLC', hx(sap));
}

function ether(r, t, o) {
  if (t === 0x8100 || t === 0x88a8) {
    const tci = r.u16(o), x = { vid: tci & 0xfff }, f = r.layer('dot1q', '802.1Q', 'Nhãn VLAN 802.1Q', 2, 'IEEE 802.1Q', o, x), nt = r.u16(o + 2);
    f('tci', 'PCP + VLAN ID', o, 2, `VLAN ${x.vid}, ưu tiên ${tci >> 13}`, 'Khung bắt trên đường trunk. 3 bit đầu là mức ưu tiên, 12 bit cuối là số VLAN.');
    f('type', 'EtherType bên trong', o + 2, 2, `${hx(nt)} (${ETYPE[nt] || 'khác'})`); r.row.vlan = x.vid;
    return ether(r, nt, o + 4);
  }
  if (t === 0x0806) return arp(r, o);
  if (t === 0x0800) return ipv4(r, o);
  if (t === 0x86dd) return ipv6(r, o);
  const n = { 0x888e: 'EAPOL', 0x88cc: 'LLDP', 0x8847: 'MPLS', 0x8863: 'PPPoED', 0x8864: 'PPPoES' }[t];
  if (r.end > o) r.layer(n ? n.toLowerCase() : 'raw', n || 'Data', n ? `${n} (app chưa bóc chi tiết)` : 'Dữ liệu', n === 'MPLS' ? 2.5 : 2, '', o)('data', 'Data', o, r.end - o, `${r.end - o} byte`);
  r.set(n || hx(t), n ? ETYPE[t] : `EtherType ${hx(t)}`);
}

function stp(r, o) {
  const v = r.u8(o + 2), f = r.layer('stp', 'STP', 'BPDU của Spanning Tree', 2, 'IEEE 802.1D', o);
  f('ver', 'Version', o + 2, 1, { 0: '0 (STP)', 2: '2 (RSTP)', 3: '3 (MSTP)' }[v] || v);
  if (r.u8(o + 3) === 0x80) return r.set('STP', 'Topology Change Notification', 'stp');
  const id = (p) => `${r.u16(p)} / ${r.mac(p + 2)}`;
  f('root', 'Root ID', o + 5, 8, id(o + 5), 'Switch mà bên gửi đang coi là root. Priority nhỏ hơn thì thắng.');
  f('cost', 'Root Path Cost', o + 13, 4, r.u32(o + 13), 'Chi phí từ bên gửi tới root. Bằng 0 nghĩa là chính nó là root.');
  f('bridge', 'Bridge ID', o + 17, 8, id(o + 17), 'Switch gửi BPDU này.'); f('port', 'Port ID', o + 25, 2, hx(r.u16(o + 25)));
  r.set(v >= 2 ? 'RSTP' : 'STP', `Root = ${id(o + 5)}  Cost = ${r.u32(o + 13)}`, 'stp');
}

function arp(r, o) {
  const op = r.u16(o + 6), x = { opcode: op, senderMac: r.mac(o + 8), senderIp: r.ip4(o + 14), targetMac: r.mac(o + 18), targetIp: r.ip4(o + 24) }, f = r.layer('arp', 'ARP', 'ARP (hỏi MAC từ IP)', 2, 'RFC 826', o, x);
  f('oper', 'Opcode', o + 6, 2, op === 1 ? '1 (Request)' : op === 2 ? '2 (Reply)' : op, op === 1 ? 'Câu hỏi "ai giữ IP này?".' : 'Câu trả lời kèm MAC.');
  f('sha', 'Sender MAC', o + 8, 6, x.senderMac); f('spa', 'Sender IP', o + 14, 4, x.senderIp, 'Máy nhận sẽ ghi cặp IP và MAC này vào bảng ARP.');
  f('tha', 'Target MAC', o + 18, 6, x.targetMac, op === 1 ? 'Chưa biết nên thường để toàn số 0.' : ''); f('tpa', 'Target IP', o + 24, 4, x.targetIp);
  const self = x.senderIp === x.targetIp;
  r.set('ARP', self ? `Gratuitous ARP: ${x.senderIp} is at ${x.senderMac}` : op === 2 ? `${x.senderIp} is at ${x.senderMac}` : `Who has ${x.targetIp}? Tell ${x.senderIp}`, 'arp');
}

function ipv4(r, o, inner) {
  const ihl = (r.u8(o) & 15) * 4, len = r.u16(o + 2), ff = r.u16(o + 6), off = (ff & 0x1fff) * 8, p = r.u8(o + 9), tos = r.u8(o + 1);
  const x = { src: r.ip4(o + 12), dst: r.ip4(o + 16), ttl: r.u8(o + 8), protocol: p, totalLength: len, id: r.u16(o + 4), flagsDF: !!(ff & 0x4000), flagsMF: !!(ff & 0x2000), fragOffset: off };
  const f = r.layer('ipv4', 'IPv4', inner ? 'Gói IPv4 bên trong' : 'Gói IPv4', 3, 'RFC 791', o, x);
  f('ver', 'Version / IHL', o, 1, `4, header ${ihl} byte`, ihl > 20 ? 'Có thêm phần Options.' : '20 byte là cỡ thường gặp.');
  f('tos', 'DSCP / ECN', o + 1, 1, `DSCP ${tos >> 2}, ECN ${tos & 3}`, tos >> 2 === 46 ? 'DSCP 46 (EF): gói thoại, được ưu tiên.' : tos >> 2 ? 'Gói có đánh dấu ưu tiên QoS.' : 'Không đánh dấu ưu tiên.');
  f('len', 'Total Length', o + 2, 2, len, 'Độ dài cả gói IP, gồm header.' + (len === 0 ? ' Bằng 0 là do card mạng cắt hộ (TSO), không phải lỗi.' : ''));
  f('id', 'Identification', o + 4, 2, hx(x.id), 'Các mảnh của cùng một gói có chung số này.');
  f('frag', 'Cờ / Fragment Offset', o + 6, 2, `${x.flagsDF ? 'DF ' : ''}${x.flagsMF ? 'MF ' : ''}offset ${off}`, x.flagsMF || off ? 'Đây là một mảnh của gói lớn hơn.' : x.flagsDF ? 'DF: cấm cắt. Gặp đoạn hẹp hơn thì gói bị bỏ và có ICMP báo lại.' : 'Cho phép router cắt nhỏ nếu cần.');
  f('ttl', 'TTL', o + 8, 1, x.ttl, `Giảm 1 qua mỗi router. Hệ điều hành thường bắt đầu từ 64, 128 hoặc 255, nên gói này có thể đã qua khoảng ${(x.ttl > 128 ? 255 : x.ttl > 64 ? 128 : 64) - x.ttl} router.`);
  f('proto', 'Protocol', o + 9, 1, `${p} (${IPP[p] || 'khác'})`, 'Bên trong là gì.'); f('checksum', 'Header Checksum', o + 10, 2, hx(r.u16(o + 10)), 'Bắt gói ngay trên máy gửi thì có thể thấy sai, vì card mạng điền sau.');
  f('src', 'Source IP', o + 12, 4, x.src, scope4(x.src)); f('dst', 'Destination IP', o + 16, 4, x.dst, scope4(x.dst));
  if (inner === 'icmp') return x;
  r.row.src = x.src; r.row.dst = x.dst;
  if (ihl < 20) throw new Short();
  const end = len ? Math.min(r.end, o + len) : r.end, keep = r.end; r.end = end; // bỏ phần đệm Ethernet ở cuối
  try {
    if (off) { if (end > o + ihl) r.layer('raw', 'Data', 'Mảnh dữ liệu', 4, '', o + ihl)('data', 'Data', o + ihl, end - o - ihl, `${end - o - ihl} byte`, 'Chỉ mảnh đầu mới có header TCP/UDP.'); return void r.set('IPv4', `Mảnh gói IP (${IPP[p] || p}, offset ${off}, ID ${hx(x.id)})`); }
    transport(r, p, o + ihl);
  } finally { r.end = keep; }
}
function scope4(ip) {
  const [a, b] = ip.split('.').map(Number);
  if (ip === '255.255.255.255') return 'Broadcast trong mạng hiện tại.';
  if (a === 10 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168)) return 'Địa chỉ private, dùng trong mạng nội bộ.';
  if (a === 169 && b === 254) return 'APIPA: máy không xin được IP từ DHCP.';
  if (a === 127) return 'Loopback: chính máy đó.';
  if (a >= 224 && a < 240) return 'Multicast: gửi cho một nhóm máy.';
  if (a === 100 && b >= 64 && b < 128) return 'Dải CGNAT của nhà mạng.';
  return a ? 'Địa chỉ public trên Internet.' : 'Máy chưa có IP.';
}
const scope6 = (ip) => (/^fe[89ab]/.test(ip) ? 'Link-local: chỉ dùng trong một đoạn mạng.' : /^ff/.test(ip) ? 'Multicast.' : /^f[cd]/.test(ip) ? 'ULA: địa chỉ nội bộ, giống IPv4 private.' : /^[23]/.test(ip) ? 'Global unicast: đi được trên Internet.' : '');

function ipv6(r, o) {
  const x = { src: r.ip6(o + 8), dst: r.ip6(o + 24), hopLimit: r.u8(o + 7) }, f = r.layer('ipv6', 'IPv6', 'Gói IPv6', 3, 'RFC 8200', o, x), plen = r.u16(o + 4);
  let nh = r.u8(o + 6), i = o + 40;
  f('ver', 'Version / Traffic Class / Flow', o, 4, `6, flow ${hx(r.u32(o) & 0xfffff, 5)}`, 'Flow label giúp router giữ các gói của một luồng đi cùng đường.');
  f('plen', 'Payload Length', o + 4, 2, plen, 'Không tính 40 byte header.'); f('nh', 'Next Header', o + 6, 1, `${nh} (${IPP[nh] || 'khác'})`, 'Giống trường Protocol của IPv4.');
  f('hop', 'Hop Limit', o + 7, 1, x.hopLimit, 'Giống TTL của IPv4.'); f('src', 'Source', o + 8, 16, x.src, scope6(x.src)); f('dst', 'Destination', o + 24, 16, x.dst, scope6(x.dst));
  r.row.src = x.src; r.row.dst = x.dst;
  const keep = r.end; if (plen) r.end = Math.min(r.end, i + plen);
  try {
    while ([0, 43, 44, 60].includes(nh)) { // phần đầu mở rộng
      const n = nh === 44 ? 8 : (r.u8(i + 1) + 1) * 8, name = { 0: 'Hop-by-Hop', 43: 'Routing', 44: 'Fragment', 60: 'Destination Options' }[nh];
      f('ext' + i, `Extension: ${name}`, i, n, `${n} byte`, 'Phần đầu mở rộng của IPv6.');
      const frag = nh === 44 && r.u16(i + 2) >> 3; nh = r.u8(i); i += n;
      if (frag) return void r.set('IPv6', 'Mảnh gói IPv6');
    }
    if (nh === 58) return icmp6(r, i);
    transport(r, nh, i);
  } finally { r.end = keep; }
}

function transport(r, p, o) {
  if (p === 6) return tcp(r, o);
  if (p === 17) return udp(r, o);
  if (p === 1) return icmp(r, o);
  if (p === 41) return ipv6(r, o);
  if (p === 4) return ipv4(r, o, 'tunnel');
  if (p === 47) {
    const fl = r.u16(o), t = r.u16(o + 2), n = 4 + (fl & 0x8000 ? 4 : 0) + (fl & 0x2000 ? 4 : 0) + (fl & 0x1000 ? 4 : 0), f = r.layer('gre', 'GRE', 'Đường hầm GRE', 3, 'RFC 2784', o);
    f('flags', 'Flags', o, 2, hx(fl)); f('type', 'Protocol Type', o + 2, 2, `${hx(t)} (${ETYPE[t] || 'khác'})`, 'Gói bên trong hầm.'); r.set('GRE', 'Đường hầm GRE', 'vpn');
    if (t === 0x0800 || t === 0x86dd) { const s = { ...r.row }; (t === 0x0800 ? ipv4 : ipv6)(r, o + n); r.row.info = `[GRE ${s.src} → ${s.dst}] ${r.row.info}`; }
    return;
  }
  if (p === 89) { const t = r.u8(o + 1), f = r.layer('ospf', 'OSPF', 'OSPF', 3, 'RFC 2328', o); f('ver', 'Version', o, 1, r.u8(o)); f('type', 'Type', o + 1, 1, `${t} (${OSPF[t] || '?'})`); f('rid', 'Router ID', o + 4, 4, r.ip4(o + 4), 'Router gửi gói này.'); f('area', 'Area ID', o + 8, 4, r.ip4(o + 8), 'Hai đầu phải cùng area mới thành láng giềng.'); return r.set('OSPF', OSPF[t] || '', 'route'); }
  const n = IPP[p];
  if (r.end > o) r.layer(n ? n.toLowerCase() : 'raw', n || 'Data', p === 50 ? 'ESP: dữ liệu IPsec đã mã hoá' : n ? `${n} (app chưa bóc chi tiết)` : 'Dữ liệu', 4, '', o)('data', 'Data', o, r.end - o, `${r.end - o} byte`);
  r.set(n || `IP ${p}`, n ? `${n}, ${r.end - o} byte` : `Protocol ${p}`, p === 50 || p === 51 ? 'vpn' : p === 88 || p === 112 ? 'route' : undefined);
}

function icmp(r, o) {
  const t = r.u8(o), c = r.u8(o + 1), x = { type: t, code: c }, f = r.layer('icmp', 'ICMP', 'ICMP', 3, 'RFC 792', o, x);
  f('type', 'Type', o, 1, `${t} (${ICMP[t] || 'khác'})`); f('code', 'Code', o + 1, 1, t === 3 ? `${c} (${UNREACH[c] || (c === 13 ? 'Administratively prohibited' : 'khác')})` : c, t === 3 && c === 13 ? 'Một ACL hoặc firewall đã chặn.' : t === 3 && c === 3 ? 'Máy đích có đó nhưng không chương trình nào nghe cổng này.' : t === 11 ? 'TTL về 0 giữa đường. traceroute dựa vào gói này.' : '');
  f('checksum', 'Checksum', o + 2, 2, hx(r.u16(o + 2)));
  let info = ICMP[t] || `Type ${t}`;
  if (t === 0 || t === 8) { x.identifier = r.u16(o + 4); x.seq = r.u16(o + 6); f('id', 'Identifier', o + 4, 2, x.identifier); f('seq', 'Sequence', o + 6, 2, x.seq, 'Câu trả lời mang cùng số này, nhờ đó ghép được cặp hỏi và đáp.'); info += `  id=${hx(x.identifier)}, seq=${x.seq}`; if (r.end > o + 8) f('data', 'Data', o + 8, r.end - o - 8, `${r.end - o - 8} byte`); }
  if (t === 3) { info += ` (${UNREACH[c] || `code ${c}`})`; if (c === 4) { x.mtu = r.u16(o + 6); f('mtu', 'Next-Hop MTU', o + 6, 2, x.mtu, 'Cỡ gói lớn nhất mà đoạn tiếp theo chở được. PMTUD dùng số này.'); info += `, MTU=${x.mtu}`; } }
  r.set('ICMP', info, 'icmp');
  if ([3, 5, 11].includes(t) && r.end >= o + 28) { const q = ipv4(r, o + 8, 'icmp'); r.row.info += `, gói gốc ${q.src} → ${q.dst}`; }
}

function icmp6(r, o) {
  const t = r.u8(o), f = r.layer('icmpv6', 'ICMPv6', 'ICMPv6', 3, 'RFC 4443', o, { type: t });
  f('type', 'Type', o, 1, `${t} (${ICMP6[t] || 'khác'})`, { 133: 'Máy hỏi "có router nào không?".', 134: 'Router phát prefix và tự giới thiệu làm gateway.', 135: 'Thay cho ARP Request của IPv4.', 136: 'Thay cho ARP Reply của IPv4.', 2: 'IPv6 không cho router cắt gói, nên phải báo lại bằng gói này. Đừng chặn nó.' }[t] || '');
  f('code', 'Code', o + 1, 1, r.u8(o + 1)); f('checksum', 'Checksum', o + 2, 2, hx(r.u16(o + 2)));
  let info = ICMP6[t] || `Type ${t}`;
  if (t === 135 || t === 136) { const tg = r.ip6(o + 8); f('target', 'Target', o + 8, 16, tg, 'Địa chỉ đang được hỏi MAC.'); info += t === 135 ? ` for ${tg}` : ` ${tg}`; }
  if (t === 2) { f('mtu', 'MTU', o + 4, 4, r.u32(o + 4)); info += `, MTU=${r.u32(o + 4)}`; }
  if (t === 134) {
    f('life', 'Router Lifetime', o + 6, 2, `${r.u16(o + 6)} giây`, 'Bằng 0 nghĩa là đừng dùng tôi làm gateway.');
    for (let i = o + 16; i + 2 <= r.end;) { const n = r.u8(i + 1) * 8; if (!n) break; if (r.u8(i) === 3) { const pf = `${r.ip6(i + 16)}/${r.u8(i + 2)}`; f('prefix' + i, 'Prefix', i, n, pf, 'Máy ghép prefix này với phần của mình để có địa chỉ IPv6.'); info += `, prefix ${pf}`; } i += n; }
  }
  r.set('ICMPv6', info, 'icmp');
}

function udp(r, o) {
  const s = r.u16(o), d = r.u16(o + 2), len = r.u16(o + 4), x = { srcPort: s, dstPort: d }, f = r.layer('udp', 'UDP', 'UDP', 4, 'RFC 768', o, x);
  f('src', 'Source Port', o, 2, portName(s), 'Máy khách thường dùng cổng ngẫu nhiên từ 49152 trở lên.'); f('dst', 'Destination Port', o + 2, 2, portName(d)); f('len', 'Length', o + 4, 2, len, 'Gồm cả 8 byte header.'); f('checksum', 'Checksum', o + 6, 2, hx(r.u16(o + 6)));
  const app = PORT[Math.min(s, d)] || PORT[Math.max(s, d)], n = r.end - o - 8, on = (...q) => q.includes(s) || q.includes(d);
  r.set(app && app !== 'HTTPS' ? app : 'UDP', `${s} → ${d} Len=${n}`, 'udp');
  if (n <= 0) return;
  if (on(53, 5353, 5355)) return dns(r, o + 8, on(53) ? 'DNS' : on(5353) ? 'mDNS' : 'LLMNR');
  if (on(67, 68)) return dhcp(r, o + 8);
  if (on(443) && r.u8(o + 8) & 0x40) r.set('QUIC', r.u8(o + 8) & 0x80 ? 'QUIC, gói mở kết nối (Long Header)' : 'QUIC, dữ liệu đã mã hoá', 'udp');
  payload(r, o + 8, r.row.proto === 'QUIC' ? 'QUIC (HTTP/3), nội dung đã mã hoá' : 'Dữ liệu ứng dụng');
}
const portName = (p) => (PORT[p] ? `${p} (${PORT[p]})` : p);
function payload(r, o, nameVi) { if (r.end > o) r.layer('data', 'Data', nameVi, 7, '', o)('data', 'Data', o, r.end - o, `${r.end - o} byte: ${r.text(o, Math.min(60, r.end - o))}`); }

function tcp(r, o) {
  const s = r.u16(o), d = r.u16(o + 2), hl = (r.u8(o + 12) >> 4) * 4, fb = r.u8(o + 13), n = Math.max(0, r.end - o - hl);
  const flags = { fin: !!(fb & 1), syn: !!(fb & 2), rst: !!(fb & 4), psh: !!(fb & 8), ack: !!(fb & 16), urg: !!(fb & 32) };
  const x = { srcPort: s, dstPort: d, seq: r.u32(o + 4), ack: r.u32(o + 8), flags, window: r.u16(o + 14), len: n }, f = r.layer('tcp', 'TCP', 'TCP', 4, 'RFC 9293', o, x);
  const names = Object.keys(flags).filter((k) => flags[k]).map((k) => k.toUpperCase()).join(', ');
  f('src', 'Source Port', o, 2, portName(s)); f('dst', 'Destination Port', o + 2, 2, portName(d));
  f('seq', 'Sequence Number', o + 4, 4, x.seq, 'Số thứ tự của byte đầu tiên trong đoạn này.'); f('ack', 'Acknowledgment Number', o + 8, 4, x.ack, flags.ack ? 'Byte tiếp theo mà bên gửi đang chờ nhận.' : 'Chưa dùng vì cờ ACK tắt.');
  f('off', 'Data Offset', o + 12, 1, `${hl} byte`, 'Độ dài header, tính cả options.');
  f('flags', 'Flags', o + 13, 1, names || 'không có', flags.rst ? 'RST: ngắt ngay hoặc từ chối kết nối.' : flags.syn && flags.ack ? 'SYN-ACK: đồng ý mở kết nối.' : flags.syn ? 'SYN: xin mở kết nối.' : flags.fin ? 'FIN: đã gửi hết, xin đóng.' : flags.psh ? 'PSH: chuyển ngay cho ứng dụng.' : 'ACK: xác nhận đã nhận.');
  f('win', 'Window', o + 14, 2, x.window, x.window === 0 && !flags.rst ? 'Bằng 0: bên này hết chỗ chứa, yêu cầu tạm dừng gửi.' : 'Còn nhận thêm được chừng này byte (nhân với Window Scale nếu có).'); f('checksum', 'Checksum', o + 16, 2, hx(r.u16(o + 16)));
  r.set(['SSH', 'Telnet', 'BGP', 'SMB', 'RDP', 'FTP', 'SMTP'].find((k) => k === PORT[s] || k === PORT[d]) || 'TCP', `${s} → ${d} [${names}] Seq=${x.seq}${flags.ack ? ` Ack=${x.ack}` : ''} Win=${x.window} Len=${n}`, 'tcp');
  for (let i = o + 20; i < o + hl;) { // options
    const k = r.u8(i); if (k === 0) break; if (k === 1) { i++; continue; }
    const m = r.u8(i + 1); if (m < 2) break;
    if (k === 2) { x.mss = r.u16(i + 2); f('mss', 'Option: MSS', i, m, x.mss, 'Mỗi đoạn mang tối đa chừng này byte dữ liệu. 1460 = MTU 1500 trừ 40.'); r.row.info += ` MSS=${x.mss}`; }
    else if (k === 3) f('ws', 'Option: Window Scale', i, m, `×${2 ** r.u8(i + 2)}`, 'Nhân Window với số này để có cửa sổ thật.');
    else if (k === 4) f('sackok', 'Option: SACK permitted', i, m, 'có', 'Cho phép báo chính xác đoạn nào đã nhận khi mất gói.');
    else if (k === 5) f('sack', 'Option: SACK', i, m, Array.from({ length: (m - 2) / 8 | 0 }, (_, j) => `${r.u32(i + 2 + j * 8)}-${r.u32(i + 6 + j * 8)}`).join(', '), 'Đã nhận được khoảng này, nhưng thiếu phần ở trước nó.');
    else if (k === 8) f('ts', 'Option: Timestamps', i, m, r.u32(i + 2), 'Dùng để đo thời gian đi về.');
    i += m;
  }
  if (!n) return;
  const p = o + hl, c = r.u8(p);
  if (s === 53 || d === 53) { if (n > 2) return dns(r, p + 2, 'DNS'); }
  if (c >= 20 && c <= 23 && n >= 5 && r.u8(p + 1) === 3) return tls(r, p);
  if (/^(GET|POST|PUT|HEAD|DELETE|OPTIONS|PATCH|CONNECT|HTTP\/)/.test(r.text(p, Math.min(8, n)))) return http(r, p);
  payload(r, p, 'Dữ liệu ứng dụng');
}

function http(r, o) {
  const f = r.layer('http', 'HTTP', 'HTTP (không mã hoá)', 7, 'RFC 9112', o);
  let i = o, k = 0;
  while (i < r.end && k < 40) {
    let e = i; while (e < r.end && r.b[e] !== 10) e++;
    const n = Math.min(e + 1, r.end) - i, line = r.text(i, n).replace(/\.+$/, '');
    if (!line) break;
    const c = line.indexOf(':');
    if (!k) { f('line', 'Dòng đầu', i, n, line.slice(0, 200), 'Ai bắt được gói cũng đọc được nội dung này. HTTPS thì không.'); r.set('HTTP', line.slice(0, 160), 'tcp'); } else if (c > 0) f('h' + k, line.slice(0, c), i, n, /^(authorization|cookie|set-cookie|proxy-authorization)$/i.test(line.slice(0, c)) ? '(đã che: thông tin đăng nhập)' : line.slice(c + 1).trim().slice(0, 200));
    i += n; k++;
  }
}

function tls(r, o) {
  const T = { 20: 'Change Cipher Spec', 21: 'Alert', 22: 'Handshake', 23: 'Application Data' }, infos = [], x = {};
  const f = r.layer('tls', 'TLS', 'TLS (mã hoá)', 6, 'RFC 8446', o, x);
  for (let i = o, k = 0; i + 5 <= r.end && k < 6; k++) {
    const t = r.u8(i), len = r.u16(i + 3), body = i + 5;
    if (!T[t] || r.u8(i + 1) !== 3) break;
    f('rec' + k, 'Record', i, 5, `${T[t]}, ${len} byte`, t === 23 ? 'Nội dung đã mã hoá, không đọc được nếu không có khoá.' : '');
    const hs = t === 22 && body < r.end ? HS[r.u8(body)] : null;
    if (t === 22) f('hs' + k, 'Handshake', body, 1, hs || 'đã mã hoá', { 1: 'Máy khách mở lời: các bộ mã hỗ trợ, tên trang muốn vào.', 2: 'Máy chủ chọn bộ mã và phiên bản.', 11: 'Chứng chỉ của máy chủ. Từ TLS 1.3 phần này đã mã hoá.' }[r.u8(body)] || '');
    let extra = '';
    if (r.b[body] === 1 && t === 22) { x.sni = sni(r, body, f); extra = x.sni ? ` (SNI=${x.sni})` : ''; }
    if (r.b[body] === 2 && t === 22) f('ver' + k, 'Version (cũ)', body + 4, 2, TLSV[r.u16(body + 4)] || hx(r.u16(body + 4)), 'TLS 1.3 vẫn ghi 1.2 ở đây, phiên bản thật nằm trong phần mở rộng.');
    if (t === 21 && len === 2) { x.alert = r.u8(body + 1); f('alert', 'Alert', body, 2, `mã ${x.alert}`, { 0: 'close_notify: đóng bình thường.', 40: 'handshake_failure: không thoả thuận được bộ mã.', 42: 'Chứng chỉ hỏng.', 45: 'Chứng chỉ hết hạn.', 48: 'unknown_ca: không tin nơi cấp chứng chỉ.', 70: 'Phiên bản TLS không được hỗ trợ.', 112: 'Không nhận ra tên miền.' }[x.alert] || ''); }
    infos.push((hs || T[t]) + extra); i = body + len;
  }
  r.set('TLS', infos.join(', ') || 'Phần tiếp của một record TLS', 'tcp');
}
function sni(r, b, f) {
  try {
    let i = b + 4 + 34; i += 1 + r.u8(i); i += 2 + r.u16(i); i += 1 + r.u8(i);
    const end = i + 2 + r.u16(i);
    for (i += 2; i + 4 <= end; i += 4 + r.u16(i + 2)) if (r.u16(i) === 0) { const n = r.u16(i + 7), name = r.text(i + 9, n); f('sni', 'Server Name (SNI)', i + 9, n, name, 'Tên trang web. Đây là phần vẫn lộ ra dù dùng HTTPS.'); return name; }
  } catch (e) { if (!(e instanceof Short)) throw e; }
  return null;
}

function dnsName(r, o, base) {
  const out = []; let i = o, next = null, hops = 0;
  for (;;) {
    const n = r.u8(i);
    if (n >= 0xc0) { next ??= i + 2; i = base + (r.u16(i) & 0x3fff); if (++hops > 20) throw new Short(); continue; } // nén tên: con trỏ về chỗ đã viết
    i++; if (!n) break;
    out.push(r.text(i, n)); i += n; if (out.length > 128) throw new Short();
  }
  return [out.join('.') || '(gốc)', next ?? i];
}
function dns(r, o, proto) {
  const fl = r.u16(o + 2), qd = r.u16(o + 4), an = r.u16(o + 6), resp = !!(fl & 0x8000), rcode = fl & 15;
  const x = { id: r.u16(o), response: resp, rcode, answers: [] }, f = r.layer('dns', 'DNS', { DNS: 'DNS', mDNS: 'mDNS (tìm thiết bị trong mạng nội bộ)', LLMNR: 'LLMNR (Windows hỏi tên khi DNS không có)' }[proto], 7, 'RFC 1035', o, x);
  f('id', 'Transaction ID', o, 2, hx(x.id), 'Câu hỏi và câu trả lời có cùng số này.');
  f('flags', 'Flags', o + 2, 2, hx(fl), `${resp ? 'Trả lời' : 'Câu hỏi'}${fl & 0x0400 ? ', có thẩm quyền (AA)' : resp ? ', AA = 0: thường lấy từ cache' : ''}${resp ? `, mã ${RCODE[rcode] || rcode}` : ''}.`);
  f('count', 'Số câu hỏi / trả lời', o + 4, 4, `${qd} / ${an}`);
  let i = o + 12; r.set(proto, resp ? 'Response' : 'Query', 'udp');
  for (let k = 0; k < Math.min(qd, 10); k++) { const [n, e] = dnsName(r, i, o), t = r.u16(e); f('q' + k, 'Câu hỏi', i, e + 4 - i, `${n} ${DTYPE[t] || t}`, { 1: 'Hỏi địa chỉ IPv4.', 28: 'Hỏi địa chỉ IPv6.', 12: 'Hỏi ngược: IP này tên gì.', 15: 'Hỏi máy nhận thư.', 65: 'Trình duyệt hỏi thông tin HTTP/3.' }[t] || ''); if (!k) { x.qname = n; x.qtype = DTYPE[t] || t; } i = e + 4; }
  const list = []; r.row.info = `${resp ? 'Response' : 'Query'} ${hx(x.id)} ${x.qname ? `${x.qtype} ${x.qname}` : ''}`;
  for (let k = 0; k < Math.min(an, 30); k++) {
    const [n, e] = dnsName(r, i, o), t = r.u16(e), ttl = r.u32(e + 4), len = r.u16(e + 8), d = e + 10;
    const v = t === 1 && len === 4 ? r.ip4(d) : t === 28 && len === 16 ? r.ip6(d) : [2, 5, 12].includes(t) ? dnsName(r, d, o)[0] : t === 15 ? `${r.u16(d)} ${dnsName(r, d + 2, o)[0]}` : t === 16 ? r.text(d, len).slice(1) : `${len} byte`;
    f('a' + k, `Trả lời (${DTYPE[t] || t})`, i, d + len - i, `${n} → ${v}, TTL ${ttl} giây`, k ? '' : 'TTL là thời gian được phép nhớ câu trả lời này.'); x.answers.push(v); list.push(v); i = d + len;
  }
  if (resp) r.row.info += rcode ? ` → ${RCODE[rcode] || 'lỗi ' + rcode}` : list.length ? ` → ${list.slice(0, 4).join(', ')}${list.length > 4 ? '…' : ''}` : ' → không có bản ghi';
}

function dhcp(r, o) {
  const x = { op: r.u8(o), xid: r.u32(o + 4), yiaddr: r.ip4(o + 16), giaddr: r.ip4(o + 24), chaddr: r.mac(o + 28), options: [] }, f = r.layer('dhcp', 'DHCP', 'DHCP (cấp địa chỉ IP)', 7, 'RFC 2131', o, x);
  f('op', 'Op', o, 1, x.op === 1 ? '1 (từ máy khách)' : '2 (từ máy chủ)'); f('hops', 'Hops', o + 3, 1, r.u8(o + 3), 'Số relay đã đi qua.'); f('xid', 'Transaction ID', o + 4, 4, hx(x.xid, 8), 'Bốn gói DORA của một lần xin có cùng số này.');
  f('ciaddr', 'IP đang dùng (ciaddr)', o + 12, 4, r.ip4(o + 12)); f('yiaddr', 'IP được cấp (yiaddr)', o + 16, 4, x.yiaddr); f('giaddr', 'Relay (giaddr)', o + 24, 4, x.giaddr, x.giaddr === '0.0.0.0' ? 'Không đi qua relay.' : 'IP của relay. Server dựa vào đây để chọn dải IP.'); f('chaddr', 'MAC máy khách', o + 28, 6, x.chaddr);
  r.set('DHCP', 'BOOTP', 'udp');
  for (let i = o + 240; i < r.end;) {
    const c = r.u8(i); if (c === 255) break; if (!c) { i++; continue; }
    const n = r.u8(i + 1), d = i + 2; r.need(d, n);
    const v = c === 53 ? DHCP_T[r.u8(d)] : [1, 3, 6, 42, 50, 54].includes(c) ? Array.from({ length: n >> 2 }, (_, k) => r.ip4(d + k * 4)).join(', ') : c === 51 ? `${r.u32(d)} giây` : [12, 15, 60, 66].includes(c) ? r.text(d, n) : c === 55 ? [...r.b.subarray(d, d + n)].join(', ') : `${n} byte`;
    f('o' + c + '_' + i, `Option ${c}: ${DHCP_O[c] || 'khác'}`, i, n + 2, v); x.options.push({ code: c, data: [...r.b.subarray(d, d + n)], show: v });
    if (c === 53) { x.msg = r.u8(d); r.row.info = `DHCP ${v} - Transaction ID ${hx(x.xid, 8)}${x.yiaddr !== '0.0.0.0' ? `, cấp ${x.yiaddr}` : ''}`; }
    i = d + n;
  }
}

// ---------------------------------------------------------------- phân tích cả file
const L = (p, id) => p.layers.find((l) => l.proto === id)?.fields;
const ipOf = (p) => L(p, 'ipv4') || L(p, 'ipv6');

/** Gắn p.note cho gói TCP đáng ngờ và trả { protos, talks, finds }. finds: [{ level, title, why, filter }], filter dùng được trong ô lọc. */
export function analyze(pkts) {
  const protos = {}, talks = new Map(), flows = new Map(), arpOf = new Map(), dnsQ = new Map(), syn = new Map(), hit = {};
  const add = (k, no) => (hit[k] ||= []).push(no);
  for (const p of pkts) {
    protos[p.row.proto] = (protos[p.row.proto] || 0) + 1;
    const t = L(p, 'tcp'), ip = t ? p.layers.slice(0, p.layers.findIndex((l) => l.proto === 'tcp')).findLast((l) => l.proto === 'ipv4' || l.proto === 'ipv6')?.fields : ipOf(p), // gói trong hầm: lấy IP sát TCP nhất
      outer = ipOf(p), a = L(p, 'arp'), d = L(p, 'dns'), ic = L(p, 'icmp'), dh = L(p, 'dhcp');
    if (outer) { const k = [outer.src, outer.dst].sort().join(' ↔ '), e = talks.get(k) || { pair: k, n: 0, bytes: 0, filter: `${L(p, 'ipv4') ? 'ip' : 'ipv6'}.addr == ${outer.src} && ${L(p, 'ipv4') ? 'ip' : 'ipv6'}.addr == ${outer.dst}` }; e.n++; e.bytes += p.len; talks.set(k, e); }
    if (t && ip) {
      const key = `${ip.src}|${t.srcPort}|${ip.dst}|${t.dstPort}`, back = `${ip.dst}|${t.dstPort}|${ip.src}|${t.srcPort}`;
      const f = flows.get(key) || {}, size = t.len + (t.flags.syn ? 1 : 0) + (t.flags.fin ? 1 : 0), next = (t.seq + size) >>> 0, rev = flows.get(back);
      const again = f.seq === t.seq && f.id && f.id === ip.id && f.ttl !== ip.ttl; // cùng một gói bắt ở hai chỗ (trước và sau router)
      const probe = t.len === 1 && rev?.win === 0; // thăm dò khi bên kia báo Window = 0
      const behind = f.next != null && ((f.next - t.seq) | 0) > 0; // so sánh vòng tròn 32 bit
      if (size && behind && !again && !(t.len === 1 && ((f.next - t.seq) | 0) === 1)) { p.note = 'retrans'; p.row.info = '[Gửi lại] ' + p.row.info; add('retrans', p.no); }
      else if (!size && t.flags.ack && !t.flags.rst && f.ack === t.ack && f.win === t.window && f.pure && ((rev?.next - t.ack) | 0) > 0 && !again) { p.note = 'dupack'; p.row.info = '[ACK lặp] ' + p.row.info; add('dupack', p.no); }
      if (size && !behind && !probe) f.next = next;
      f.seq = t.seq; f.id = ip.id; f.ttl = ip.ttl; f.ack = t.ack; f.win = t.window; f.pure = !size; flows.set(key, f);
      if (t.flags.rst) { add('rst', p.no); p.row.cls = 'bad'; }
      if (t.window === 0 && !t.flags.rst && !t.flags.syn) add('zero', p.no);
      if (t.flags.syn && !t.flags.ack) syn.set(key, p.no); else syn.delete(back);
      if (p.note) p.row.cls = 'bad';
      if (L(p, 'tls')?.alert > 0) add('alert', p.no);
      if (L(p, 'http')) add('http', p.no);
    }
    if (a && a.senderIp !== '0.0.0.0') { const s = arpOf.get(a.senderIp) || new Set(); s.add(a.senderMac); arpOf.set(a.senderIp, s); }
    if (d && L(p, 'udp') && ip && p.row.proto === 'DNS') { const k = `${d.id}|${d.response ? ip.dst : ip.src}`; if (d.response) { dnsQ.delete(k); if (d.rcode) add('dnserr', p.no); } else dnsQ.set(k, p.no); }
    if (ic?.type === 3 && ic.code === 4) add('frag', p.no); else if (ic?.type === 3) add('unreach', p.no);
    if (ic?.type === 11) add('ttl', p.no);
    if (dh?.msg === 6) add('nak', p.no);
    if (ip && /^169\.254\./.test(ip.src)) add('apipa', p.no);
  }
  hit.nosyn = [...syn.values()]; hit.nodns = [...dnsQ.values()];
  const dup = [...arpOf].filter(([, s]) => s.size > 1);
  const F = [
    ['retrans', 'bad', 'đoạn TCP phải gửi lại', 'Có gói bị mất hoặc trả lời quá chậm. Vài gói là bình thường, trên 1% thì nên tìm nguyên nhân.', 'tcp.analysis.retransmission'],
    ['frag', 'bad', 'ICMP "cần cắt nhỏ"', 'Đường đi có đoạn MTU nhỏ hơn. Nếu máy gửi không giảm cỡ gói thì kết nối treo (kịch bản s70).', 'icmp.type == 3'],
    ['nosyn', 'bad', 'kết nối TCP không được trả lời', 'Có SYN đi mà không có gì quay lại: firewall bỏ gói, máy đích tắt, hoặc đường về hỏng (kịch bản s71).', 'tcp.flags.syn == 1 && tcp.flags.ack == 0'],
    ['rst', 'warn', 'gói RST', 'Một bên ngắt hoặc từ chối kết nối. Trình duyệt đóng tab cũng tạo RST, nên xem nó tới ngay sau SYN hay ở cuối.', 'tcp.flags.reset == 1'],
    ['zero', 'warn', 'lần báo Window = 0', 'Máy nhận hết chỗ chứa. Lỗi nằm ở máy hoặc ứng dụng, không phải ở mạng.', 'tcp.window == 0'],
    ['dupack', 'warn', 'ACK lặp', 'Bên nhận báo đang thiếu một đoạn ở giữa.', 'tcp.analysis.duplicate_ack'],
    ['unreach', 'warn', 'ICMP báo không tới được', 'Router hoặc máy đích nói rõ lý do trong trường Code.', 'icmp.type == 3'],
    ['ttl', 'info', 'ICMP TTL hết hạn', 'Có người chạy traceroute, hoặc gói đang chạy vòng.', 'icmp.type == 11'],
    ['dnserr', 'warn', 'câu trả lời DNS báo lỗi', 'Xem mã: NXDOMAIN là không có tên, SERVFAIL là máy chủ DNS gặp lỗi.', 'dns && dns.flags.rcode != 0'],
    ['nodns', 'warn', 'câu hỏi DNS không có trả lời', 'DNS chậm hoặc bị chặn làm mọi thứ "chậm" theo.', 'dns'],
    ['nak', 'bad', 'DHCP NAK', 'Server từ chối địa chỉ máy đang xin, hay gặp khi máy đổi VLAN.', 'dhcp'],
    ['apipa', 'bad', 'gói từ 169.254.x.x', 'Máy không xin được IP từ DHCP (kịch bản s73).', 'ip'],
    ['alert', 'warn', 'cảnh báo TLS', 'Mở trường Alert để biết lý do, ví dụ chứng chỉ hết hạn.', 'tls'],
    ['http', 'info', 'gói HTTP không mã hoá', 'Ai bắt được gói cũng đọc được nội dung.', 'http'],
  ];
  const finds = F.filter(([k]) => hit[k]?.length).map(([k, level, what, why, filter]) => ({ level, title: `${hit[k].length} ${what}`, why, filter, first: hit[k][0] }));
  if (dup.length) finds.unshift({ level: 'bad', title: `IP ${dup[0][0]} có ${dup[0][1].size} địa chỉ MAC`, why: 'Trùng IP, hoặc có người giả mạo ARP (kịch bản s75, s41). HSRP hay VRRP đổi vai cũng tạo ra điều này.', filter: `arp && ip.addr == ${dup[0][0]}`, first: null });
  return { protos: Object.entries(protos).sort((a, b) => b[1] - a[1]), talks: [...talks.values()].sort((a, b) => b.bytes - a.bytes).slice(0, 8), finds };
}
