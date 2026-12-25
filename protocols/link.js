// protocols/link.js
// Giao thức giữa hai thiết bị nối trực tiếp: LACP (EtherChannel), CDP, LLDP; và VRRP (gateway dự phòng).
// Mã hoá theo chuẩn thật; CDP và VRRP tự tính checksum.

import { proto } from './mgmt.js';
import { parseMac, parseIp } from '../packet/addr.js';
import { internetChecksum } from '../packet/checksum.js';

const u16 = (n) => [(n >> 8) & 0xff, n & 0xff];
const u32 = (n) => [...u16(n >>> 16), ...u16(n & 0xffff)];
const ascii = (s) => [...new TextEncoder().encode(s)];
const zeros = (n) => new Array(n).fill(0);

// ---------- LACP: IEEE 802.1AX (Slow Protocols, EtherType 0x8809) ----------
const LACP_BITS = ['Activity', 'Timeout', 'Aggregation', 'Synchronization', 'Collecting', 'Distributing', 'Defaulted', 'Expired'];
export const lacpState = (s) => LACP_BITS.filter((_, i) => s & (1 << i)).join(', ') || 'không bit nào';
/** fields: { actor:{prio,mac,key,portPrio,port,state}, partner:{…} } */
export const lacp = proto('lacp', 'LACP', 'LACP (802.3ad)', 2, 'IEEE 802.1AX', (f) => {
  const side = (n, t, vi, x, who) => [
    [`${n}.tlv`, `${vi}: TLV`, `Type ${t}, Length 20.`, `type ${t}, len 20`, [t, 20]],
    [`${n}.sys`, `${vi}: System`, `Priority (mặc định 32768) + MAC của ${who}. Hai đầu so System ID để chọn bên quyết định cổng nào được dùng.`, `${x.prio} / ${x.mac}`, [...u16(x.prio), ...parseMac(x.mac)]],
    [`${n}.key`, `${vi}: Key`, 'Khoá nhóm, ứng với số channel-group. Cổng chỉ gộp được khi cùng key, cùng tốc độ, cùng duplex.', x.key, u16(x.key)],
    [`${n}.port`, `${vi}: Port`, 'Port priority + số cổng.', `${x.portPrio} / ${x.port}`, [...u16(x.portPrio), ...u16(x.port)]],
    [`${n}.state`, `${vi}: State`, 'Activity = chủ động (mode active); Aggregation = gộp được; Synchronization = đã khớp nhóm; Collecting/Distributing = đang nhận/gửi dữ liệu.', `0x${x.state.toString(16).padStart(2, '0')} (${lacpState(x.state)})`, [x.state, 0, 0, 0]],
  ];
  return [
    ['ver', 'Subtype / Version', 'Subtype 1 = LACP, phiên bản 1.', '1 / 1', [1, 1]],
    ...side('actor', 1, 'Actor', f.actor, 'switch gửi'),
    ...side('partner', 2, 'Partner', f.partner, 'đầu bên kia mà switch gửi đã biết (toàn 0 nếu chưa nghe thấy)'),
    ['coll', 'Collector', 'TLV 3: độ trễ tối đa khi gom khung, thường 0.', 'type 3, len 16', [3, 16, ...zeros(14)]],
    ['term', 'Terminator', 'TLV 0 kết thúc, rồi đệm 0 cho đủ 110 byte.', 'type 0', zeros(52)],
  ];
});

// ---------- CDP: Cisco Discovery Protocol v2 (sau LLC/SNAP OUI 00:00:0c, PID 0x2000) ----------
/** fields: { device, ip, port, platform, version, caps, vlan } */
export const cdp = proto('cdp', 'CDP', 'CDP v2', 2, 'Cisco', (f) => {
  const tlv = (t, v) => [...u16(t), ...u16(v.length + 4), ...v];
  const addr = [...u32(1), 1, 1, 0xcc, ...u16(4), ...parseIp(f.ip)];
  const items = [
    ['dev', 'Device ID', 'Tên thiết bị (hostname).', f.device, tlv(1, ascii(f.device))],
    ['addr', 'Addresses', 'IP quản trị: biết là SSH tới được ngay.', f.ip, tlv(2, addr)],
    ['port', 'Port ID', 'Cổng PHÍA BÊN GỬI. Kết hợp với cổng mình nhận được là ra một dây trên sơ đồ.', f.port, tlv(3, ascii(f.port))],
    ['caps', 'Capabilities', '0x01 Router, 0x08 Switch, 0x10 Host…', f.caps.join(', '), tlv(4, u32(f.caps.reduce((a, c) => a | { Router: 1, Switch: 8, Host: 0x10, IGMP: 0x20 }[c], 0)))],
    ['ver', 'Software Version', 'Phiên bản IOS. Lộ thông tin này cho người lạ là rủi ro.', f.version, tlv(5, ascii(f.version))],
    ['plat', 'Platform', 'Dòng thiết bị.', f.platform, tlv(6, ascii(f.platform))],
    ['vlan', 'Native VLAN', 'Native VLAN của cổng gửi. Lệch native VLAN hai đầu trunk thì switch báo log %CDP-4-NATIVE_VLAN_MISMATCH.', f.vlan, tlv(10, u16(f.vlan))],
    ['dup', 'Duplex', '1 = full duplex.', 'Full', tlv(11, [1])],
  ];
  const body = items.flatMap((x) => x[4]);
  const head = [2, 180];
  const sum = internetChecksum(new Uint8Array([...head, 0, 0, ...body]));
  return [
    ['hdr', 'Version / TTL', 'CDP v2; bên nhận giữ thông tin 180 giây, gửi lại mỗi 60 giây.', 'v2, TTL 180 s', head],
    ['sum', 'Checksum', 'Internet checksum trên toàn bản tin CDP.', `0x${sum.toString(16).padStart(4, '0')}`, u16(sum)],
    ...items,
  ];
});

// ---------- LLDP: IEEE 802.1AB (EtherType 0x88cc) ----------
/** fields: { chassis (MAC), port, portDesc, name, caps, ip, ifIndex } */
export const lldp = proto('lldp', 'LLDP', 'LLDP (802.1AB)', 2, 'IEEE 802.1AB', (f) => {
  const tlv = (t, v) => [...u16((t << 9) | v.length), ...v];
  const cap = f.caps.reduce((a, c) => a | { Bridge: 4, Router: 16, Station: 128 }[c], 0);
  return [
    ['chassis', 'Chassis ID', 'TLV 1, subtype 4 = định danh là địa chỉ MAC. Header TLV: 7 bit loại + 9 bit độ dài.', f.chassis, tlv(1, [4, ...parseMac(f.chassis)])],
    ['port', 'Port ID', 'TLV 2, subtype 5 = tên cổng.', f.port, tlv(2, [5, ...ascii(f.port)])],
    ['ttl', 'Time To Live', 'TLV 3: giữ thông tin 120 giây (gửi mỗi 30 giây).', '120 s', tlv(3, u16(120))],
    ['pdesc', 'Port Description', 'TLV 4: mô tả cổng (lệnh description).', f.portDesc, tlv(4, ascii(f.portDesc))],
    ['name', 'System Name', 'TLV 5: hostname.', f.name, tlv(5, ascii(f.name))],
    ['caps', 'System Capabilities', 'TLV 7: khả năng có và khả năng đang bật (Bridge, Router, Station…).', f.caps.join(', '), tlv(7, [...u16(cap), ...u16(cap)])],
    ['mgmt', 'Management Address', 'TLV 8: IP quản trị + số interface.', f.ip, tlv(8, [5, 1, ...parseIp(f.ip), 2, ...u32(f.ifIndex), 0])],
    ['end', 'End of LLDPDU', 'TLV 0 độ dài 0: hết.', 'type 0', [0, 0]],
  ];
});

// ---------- VRRP v2: RFC 3768 (IP protocol 112, tới 224.0.0.18, TTL 255) ----------
/** fields: { vrid, priority, vip, advert=1 } */
export const vrrp = proto('vrrp', 'VRRP', 'VRRP v2', 3, 'RFC 3768', (f) => {
  const head = [0x21, f.vrid, f.priority, 1, 0, f.advert ?? 1];
  const tail = [...parseIp(f.vip), ...zeros(8)];
  const sum = internetChecksum(new Uint8Array([...head, 0, 0, ...tail]));
  const pri = f.priority === 255 ? '255 (chủ sở hữu IP ảo)' : f.priority === 0 ? '0 (Master rút lui)' : String(f.priority);
  return [
    ['ver', 'Version / Type', 'Version 2, Type 1 = Advertisement (chỉ có một loại).', 'v2, Advertisement', [0x21]],
    ['vrid', 'Virtual Router ID', `Số nhóm. MAC ảo = 00:00:5e:00:01:${f.vrid.toString(16).padStart(2, '0')}.`, f.vrid, [f.vrid]],
    ['prio', 'Priority', 'Cao hơn làm Master (mặc định 100). 255 = router có chính IP ảo trên cổng. 0 = Master đang rút lui.', pri, [f.priority]],
    ['count', 'Count IP / Auth', '1 địa chỉ ảo, không xác thực (RFC 3768 bỏ xác thực vì không an toàn).', '1 / none', [1, 0]],
    ['adv', 'Advertisement Interval', 'Master gửi mỗi 1 giây. Backup chờ 3 × 1 + (256 − priority)/256 giây không nghe thì lên Master.', `${f.advert ?? 1} s`, [f.advert ?? 1]],
    ['sum', 'Checksum', 'Internet checksum trên bản tin VRRP.', `0x${sum.toString(16).padStart(4, '0')}`, u16(sum)],
    ['vip', 'IP Address', 'IP ảo: chính là default gateway của các máy.', f.vip, parseIp(f.vip)],
    ['auth', 'Authentication Data', 'Không dùng, để 0.', '0', zeros(8)],
  ];
});
