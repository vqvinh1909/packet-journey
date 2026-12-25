// lab/sandbox.js — chế độ "🧱 Tự dựng mạng riêng": thêm/xoá thiết bị, nối/gỡ dây, xuất/nhập
// JSON, bật/tắt/wipe thiết bị (kiểu EVE-NG) và vài nhiệm vụ hướng dẫn chấm tự động trên mạng bất kỳ.
// Phần giao diện (workspace toàn màn hình) ở ui/workspace.js.

import * as N from './net.js';
import { fa } from './kit.js';
import { wlcDevice, radiusServer } from './wlc.js';
import { linuxDevice, lbDevice } from './linux.js';

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// shortcut: services chỉ ghi số cổng, không phân biệt TCP/UDP nên telnet tới cổng UDP (Syslog, NTP) vẫn báo mở; cần chính xác hơn thì thêm proto vào services.
const svc = (vendor, label, prefix, badge, services, extraNote = [], extra = () => ({})) => ({
  vendor, label, prefix, ports: null,
  note: [`${label} (mô phỏng) đang khởi động ...`, 'Đặt IP: ipconfig <IP> <mask> <gateway>', 'Thử cổng từ máy khác: telnet <IP> <cổng> (PC: chuột phải → dòng lệnh Windows)', ...extraNote],
  make: (id, name, x, y) => Object.assign(N.server(id, name, x, y, { services }), { badge }, extra()),
});
/**
 * Mẫu thiết bị (kiểu "template" của EVE-NG): hãng, nhãn, tiền tố tên, số cổng và cách đặt tên cổng, hàm tạo.
 * ports = null: số cổng cố định (PC/Server một cổng Fa0). make(id, name, x, y, danhSáchCổng).
 */
export const SANDBOX_KINDS = {
  router: { vendor: 'cisco', label: 'Router 2911', prefix: 'R', ports: { def: 3, min: 1, max: 4, unit: 'cổng Gigabit (+ 2 Serial)', names: (n) => [...range(n, (i) => `g0/${i}`), 's0/0/0', 's0/0/1'] }, make: (id, name, x, y, ps) => N.router(id, name, x, y, ps) },
  sw2960: { vendor: 'cisco', label: 'Switch 2960', prefix: 'SW', ports: { def: 24, choices: [8, 24, 48], unit: 'cổng FastEthernet (+ 2 Gigabit uplink)', names: (n) => fa(n, ['g0/1', 'g0/2']) }, make: (id, name, x, y, ps) => N.sw(id, name, x, y, ps) },
  sw3560: { vendor: 'cisco', label: 'Switch L3 3560', prefix: 'L3SW', ports: { def: 24, choices: [8, 24, 48], unit: 'cổng FastEthernet (+ 2 Gigabit uplink)', names: (n) => fa(n, ['g0/1', 'g0/2']) }, make: (id, name, x, y, ps) => { const d = N.sw(id, name, x, y, ps); d.model = '3560'; return d; } },
  asa: { vendor: 'cisco', label: 'ASA 5506-X', prefix: 'ASA', ports: { def: 4, min: 2, max: 8, unit: 'cổng Gigabit', names: (n) => range(n, (i) => `g1/${i + 1}`) }, make: (id, name, x, y, ps) => N.firewall(id, name, x, y, ps, 'asa') },
  fortios: { vendor: 'fortinet', label: 'FortiGate', prefix: 'FGT', ports: { def: 4, min: 2, max: 10, unit: 'cổng (port1…)', names: (n) => range(n, (i) => `port${i + 1}`) }, make: (id, name, x, y, ps) => N.firewall(id, name, x, y, ps, 'fortios') },
  panos: { vendor: 'paloalto', label: 'Palo Alto VM', prefix: 'PA', ports: { def: 4, min: 2, max: 10, unit: 'cổng (ethernet1/1…)', names: (n) => range(n, (i) => `e1/${i + 1}`) }, make: (id, name, x, y, ps) => N.firewall(id, name, x, y, ps, 'panos') },
  sophos: { vendor: 'sophos', label: 'Sophos Firewall', prefix: 'XG', ports: { def: 4, min: 2, max: 8, unit: 'cổng (Port1…)', names: (n) => range(n, (i) => `port${i + 1}`) }, make: (id, name, x, y, ps) => N.firewall(id, name, x, y, ps, 'sophos') },
  checkpoint: { vendor: 'checkpoint', label: 'Check Point Gateway', prefix: 'CP', ports: { def: 4, min: 2, max: 8, unit: 'cổng (eth1…)', names: (n) => range(n, (i) => `eth${i + 1}`) }, make: (id, name, x, y, ps) => N.firewall(id, name, x, y, ps, 'checkpoint') },
  pfsense: { vendor: 'pfsense', label: 'pfSense', prefix: 'PFS', ports: { def: 4, min: 2, max: 8, unit: 'cổng (em0…)', names: (n) => range(n, (i) => `em${i}`) }, make: (id, name, x, y, ps) => N.firewall(id, name, x, y, ps, 'pfsense') },
  cloud: { vendor: 'network', label: 'Cloud / Internet', prefix: 'INTERNET', ports: null, make: (id, name, x, y) => N.server(id, name, x, y, { cloud: true }) },
  // PC trong workspace mặc định là VPCS như EVE-NG (lab có sẵn giữ dòng lệnh kiểu Windows)
  pc: { vendor: 'host', label: 'PC (VPCS)', prefix: 'PC', ports: null, make: (id, name, x, y) => Object.assign(N.pc(id, name, x, y), { shell: 'vpcs' }) },
  server: { vendor: 'host', label: 'Server', prefix: 'SRV', ports: null, make: (id, name, x, y) => N.server(id, name, x, y) },
  linux: { vendor: 'host', label: 'Linux Server', prefix: 'LNX', ports: null, note: ['Linux (mô phỏng) đang khởi động ...', 'Started OpenSSH server (cổng 22).', 'Gõ ? để xem lệnh: ip, ss, curl, nc, dig, systemctl, ufw...', 'Đặt IP: ip addr add 10.0.0.10/24 dev eth0 rồi ip route add default via 10.0.0.1', 'SSH vào máy này: tài khoản admin, mật khẩu admin'], make: linuxDevice },
  web: svc('service', 'Web (80, 443)', 'WEB', 'WEB', [80, 443]),
  dns: svc('service', 'DNS (53)', 'DNS', 'DNS', [53], ['Khai báo tên miền: dns add <tên> <IP> · dns add <tên> AAAA|CNAME|MX|NS|PTR <giá trị> · dns show. Máy Linux hỏi bằng dig hoặc curl.'], () => ({ zone: {} })),
  ssh: svc('service', 'SSH (22)', 'SSH', 'SSH', [22], ['Thử đăng nhập: ssh -l admin <IP>, mật khẩu admin'], () => ({ users: { admin: { pw: 'admin' } } })),
  db: svc('service', 'Database (3306, 5432)', 'DB', 'DB', [3306, 5432]),
  lb: { vendor: 'service', label: 'Load Balancer', prefix: 'LB', ports: null, note: ['Load Balancer (mô phỏng) đang khởi động ...', 'Đặt IP: ip addr add 10.0.1.100/24 dev eth0 rồi ip route add default via 10.0.1.1', 'Thêm backend: lb add 80 10.0.2.11 · lb add 80 10.0.2.12 · lb show', 'Thử từ máy khác: curl <IP của LB>, gọi nhiều lần để thấy chia tải.'], make: lbDevice },
  syslog: svc('netmgmt', 'Syslog (UDP 514)', 'SYSLOG', 'LOG', [514], ['Lab chỉ mô phỏng cổng mở, log của router chưa được gửi tới đây.']),
  ntp: svc('netmgmt', 'NTP (UDP 123)', 'NTP', 'NTP', [123], ['Router: ntp server <IP> rồi show ntp status']),
  tacacs: svc('netmgmt', 'TACACS+ (TCP 49)', 'TACACS', 'AAA', [49], ['Khai báo: tacacs secret <chuỗi> · tacacs user <tên> <mật khẩu> · tacacs show. Router: tacacs server, aaa authentication login.'], () => ({ tacacs: { secret: '', users: {} } })),
  nms: svc('netmgmt', 'Monitoring (161, 3000)', 'NMS', 'NMS', [161, 3000]),
  wlc: { vendor: 'wifi', label: 'WLC', prefix: 'WLC', ports: null, note: ['WLC (mô phỏng) đang khởi động ...', 'Trang quản trị web sẵn sàng.'], make: (id, name, x, y) => wlcDevice(id, name, x, y) },
  ap: { vendor: 'wifi', label: 'Access Point', prefix: 'AP', ports: null, note: ['Access Point (mô phỏng) đang khởi động ...', 'Đặt IP: ip 10.10.0.11/24 10.10.0.1 hoặc ip dhcp', 'AP join khi tới được IP quản trị của WLC (xem tab Wireless trên WLC).'], make: (id, name, x, y) => Object.assign(N.pc(id, name, x, y), { shell: 'vpcs', isAp: true }) },
  radius: { vendor: 'wifi', label: 'RADIUS', prefix: 'RADIUS', ports: null, note: ['RADIUS (mô phỏng) đang khởi động ...', 'Đặt IP: ipconfig <IP> <mask> <gateway>', 'Khai báo: radius secret <chuỗi> · radius user <tên> <mật khẩu> · radius show'], make: (id, name, x, y) => radiusServer(id, name, x, y, { secret: '', users: {} }) },
};
/** Một dòng "thiết bị này dùng để làm gì" (hiện ở bảng thiết bị, hộp Add node, menu chuột phải). */
export const KIND_DESC = {
  router: 'Cisco 2911 (ISR G2): nối các mạng khác nhau, chọn đường cho gói tin, làm gateway, NAT, DHCP, VPN.',
  sw2960: 'Cisco Catalyst 2960: switch Layer 2 truy cập, nhớ MAC từng cổng, chia VLAN, trunk, STP.',
  sw3560: 'Cisco Catalyst 3560: switch Layer 3, vừa chia VLAN vừa định tuyến giữa VLAN (ip routing, SVI) không cần router.',
  asa: 'Cisco ASA 5506-X: tường lửa, chia vùng inside/outside theo security-level, NAT, ACL, VPN.',
  fortios: 'FortiGate: tường lửa thế hệ mới (NGFW) của Fortinet, cấu hình bằng CLI FortiOS.',
  panos: 'Palo Alto VM-Series: tường lửa NGFW, chính sách theo zone và ứng dụng (App-ID).',
  sophos: 'Sophos Firewall: tường lửa quản trị qua trang web.',
  checkpoint: 'Check Point Gateway: tường lửa doanh nghiệp, quản trị qua trang web.',
  pfsense: 'pfSense: tường lửa/router mã nguồn mở, quản trị qua trang web.',
  cloud: 'Đám mây Internet: điểm đích bên ngoài để thử NAT, định tuyến ra ngoài.',
  pc: 'Máy tính (VPCS như EVE-NG): đặt IP, ping, trace; chuột phải để dùng form đặt IP.',
  server: 'Máy chủ: đích để thử ping, web, dịch vụ.',
  linux: 'Máy chủ Linux: lệnh ip, ss, curl, dig, systemctl, ufw.',
  web: 'Máy chủ web (cổng 80, 443).', dns: 'Máy chủ DNS (cổng 53): khai báo bản ghi A, CNAME, MX…',
  ssh: 'Máy chủ SSH (cổng 22) để thử đăng nhập từ xa.', db: 'Máy chủ cơ sở dữ liệu (cổng 3306, 5432).',
  lb: 'Cân bằng tải: chia yêu cầu cho nhiều máy chủ backend.',
  syslog: 'Máy chủ Syslog (UDP 514): nhận log từ thiết bị.', ntp: 'Máy chủ NTP (UDP 123): đồng bộ giờ cho thiết bị.',
  tacacs: 'Máy chủ TACACS+ (TCP 49): xác thực đăng nhập thiết bị (AAA).', nms: 'Hệ thống giám sát (SNMP 161, giao diện 3000).',
  wlc: 'Wireless LAN Controller: quản lý tập trung các AP qua CAPWAP.', ap: 'Access Point: phát Wi-Fi, gia nhập WLC.',
  radius: 'Máy chủ RADIUS: xác thực 802.1X / WPA2-Enterprise.',
};
/** Bảng thiết bị chia theo hãng (thứ tự hiển thị). */
export const SANDBOX_VENDORS = [
  { id: 'cisco', name: 'Cisco', kinds: ['router', 'sw2960', 'sw3560', 'asa'] },
  { id: 'fortinet', name: 'Fortinet', kinds: ['fortios'] },
  { id: 'paloalto', name: 'Palo Alto', kinds: ['panos'] },
  { id: 'sophos', name: 'Sophos', kinds: ['sophos'] },
  { id: 'checkpoint', name: 'Check Point', kinds: ['checkpoint'] },
  { id: 'pfsense', name: 'pfSense', kinds: ['pfsense'] },
  { id: 'network', name: 'Network', kinds: ['cloud'] },
  { id: 'host', name: 'Host', kinds: ['pc', 'server', 'linux'] },
  { id: 'service', name: 'Máy chủ dịch vụ', kinds: ['web', 'dns', 'ssh', 'db', 'lb'] },
  { id: 'netmgmt', name: 'Quản trị mạng', kinds: ['syslog', 'ntp', 'tacacs', 'nms'] },
  { id: 'wifi', name: 'Wi-Fi', kinds: ['wlc', 'ap', 'radius'] },
];
const TYPES = ['pc', 'server', 'switch', 'router'];
/** Khung làm việc (toạ độ thế giới) — rộng để workspace cuộn/phóng to được. */
export const SANDBOX_VIEW = { w: 2400, h: 1600 };

/** Số cổng hợp lệ của mẫu (giá trị lạ → mặc định). */
export function portCount(kind, n) {
  const P = SANDBOX_KINDS[kind]?.ports;
  if (!P) return 1;
  n = Math.round(+n);
  if (P.choices) return P.choices.includes(n) ? n : P.def;
  return Number.isFinite(n) ? Math.max(P.min, Math.min(P.max, n)) : P.def;
}
/** Tên cổng của mẫu với n cổng (để xem trước trong hộp thoại Add node). */
export function portNames(kind, n) { const P = SANDBOX_KINDS[kind]?.ports; return P ? P.names(portCount(kind, n)) : ['fa0']; }
/** Số cổng theo nghĩa của mẫu (router: số cổng Gigabit, switch: số cổng FastEthernet — không tính 2 Serial / 2 uplink). */
export function portCountOf(d) { const k = kindOf(d), n = physPorts(d).length; return k === 'router' || k === 'sw2960' || k === 'sw3560' ? n - 2 : n; }
/** Mẫu của một thiết bị (kể cả thiết bị trong file JSON cũ chưa ghi "kind"). */
export function kindOf(d) {
  if (d.kind && SANDBOX_KINDS[d.kind]) return d.kind;
  if (d.type === 'switch') return d.model === '3560' ? 'sw3560' : 'sw2960';
  if (N.isCloud(d)) return 'cloud';
  if (d.isAp) return 'ap';
  if (d.radius) return 'radius';
  return SANDBOX_KINDS[d.os] ? d.os : d.type;
}

export function emptySandbox() { return N.makeNet([], []); }

/**
 * Thêm thiết bị mẫu `kind` tại (x, y) — tự đặt id/tên không trùng (tiền tố + số). Trả id.
 * o = { prefix, ports (số cổng), off (true = mới thêm ở trạng thái TẮT, như node EVE-NG) }.
 */
export function addDevice(net, kind, x, y, o = {}) {
  const k = SANDBOX_KINDS[kind];
  if (!k) throw new Error('Loại thiết bị không hợp lệ: ' + kind);
  const prefix = o.prefix || k.prefix;
  const idp = prefix.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'dev';
  let i = 1;
  const names = new Set(Object.values(net.devices).map((d) => d.name.toUpperCase()));
  while (net.devices[idp + i] || names.has((prefix + i).toUpperCase())) i++;
  const id = idp + i;
  const d = k.make(id, prefix + i, clamp(x, 40, SANDBOX_VIEW.w - 40), clamp(y, 40, SANDBOX_VIEW.h - 50), k.ports ? k.ports.names(portCount(kind, o.ports ?? k.ports.def)) : null);
  d.kind = kind;
  if (o.off) d.off = true;
  net.devices[id] = d;
  return id;
}
/** Hộp thoại "Add node": thêm `count` thiết bị cùng mẫu, xếp thành hàng từ (x, y). Trả { ids } hoặc { error }. */
export function addNodes(net, kind, o = {}, x = 120, y = 100) {
  if (!SANDBOX_KINDS[kind]) return { error: 'Chọn mẫu thiết bị' };
  const count = Math.round(+(o.count ?? 1));
  if (!(count >= 1 && count <= 20)) return { error: 'Số lượng từ 1 đến 20' };
  const prefix = String(o.prefix ?? '').trim() || SANDBOX_KINDS[kind].prefix;
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,19}$/.test(prefix)) return { error: 'Tiền tố tên: bắt đầu bằng chữ cái, chỉ gồm chữ, số, "-" hoặc "_" (tối đa 20 ký tự)' };
  const ids = [];
  for (let i = 0; i < count; i++) ids.push(addDevice(net, kind, x + (i % 6) * 120, y + Math.floor(i / 6) * 110, { prefix, ports: o.ports, off: o.off ?? true }));
  return { ids };
}
/** Chỗ trống gần (x, y) đủ cho `count` thiết bị xếp hàng như addNodes (6 cột, cách 120 × 110). */
export function freeSpotNear(net, x, y, count = 1) {
  const ds = Object.values(net.devices);
  const free = (px, py) => ds.every((d) => Math.hypot(d.x - px, d.y - py) > 110);
  const fits = (px, py) => Array.from({ length: count }, (_, i) => [px + (i % 6) * 120, py + Math.floor(i / 6) * 110]).every(([a, b]) => free(a, b));
  for (let r = 0; r < 30; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (const dy of [-r, r]) { const px = x + dx * 60, py = y + dy * 55; if (fits(px, py)) return { x: px, y: py }; }
    }
    for (let dy = -r + 1; dy <= r - 1; dy++) for (const dx of [-r, r]) { const px = x + dx * 60, py = y + dy * 55; if (fits(px, py)) return { x: px, y: py }; }
  }
  return { x, y };
}
export function moveDevice(net, id, x, y) {
  const d = net.devices[id];
  if (!d) return;
  d.x = Math.round(clamp(x, 40, SANDBOX_VIEW.w - 40));
  d.y = Math.round(clamp(y, 40, SANDBOX_VIEW.h - 50));
}
export function removeDevice(net, id) {
  delete net.devices[id];
  net.links = net.links.filter((l) => l.a !== id && l.b !== id);
}

// ---------------------------------------------------------------- bật / tắt / wipe (như node EVE-NG)
/** Thiết bị đang tắt? (file JSON cũ không có trường "off" → coi như đang chạy) */
export const isOff = (d) => !!d?.off;
/** Bật thiết bị; trả các dòng log khởi động để console hiện trước khi cho gõ lệnh. */
export function startDevice(net, id) {
  const d = net.devices[id];
  if (!d) return [];
  d.off = false;
  return bootLog(d);
}
/** Tắt thiết bị: mọi cổng xuống (dây nối tới nó cũng down), xoá bảng động; cấu hình đang chạy được giữ. */
export function stopDevice(net, id) {
  const d = net.devices[id];
  if (!d) return;
  d.off = true;
  d.arp = {};
  if (d.macTable) d.macTable = [];
  if (d.natTable) d.natTable = [];
  if (d.fw?.conns) d.fw.conns = [];
  if (d.snoop?.bindings) d.snoop.bindings = [];
  if (d.dhcp?.bindings) d.dhcp.bindings = [];
}
/** Start all / Stop all. Trả danh sách id đã đổi trạng thái. */
export function powerAll(net, on) {
  const ids = Object.values(net.devices).filter((d) => isOff(d) === on).map((d) => d.id);
  for (const id of ids) (on ? startDevice : stopDevice)(net, id);
  return ids;
}
/** Wipe: đưa thiết bị về cấu hình trống (giữ id, tên, vị trí, cổng nên dây vẫn còn) và để ở trạng thái TẮT. */
export function wipeDevice(net, id) {
  const d = net.devices[id];
  if (!d) return false;
  const kind = kindOf(d);
  const k = SANDBOX_KINDS[kind];
  const fresh = k.make(d.id, d.name, d.x, d.y, k.ports ? physPorts(d) : null);
  // đã "Đặt làm startup-config" (copy run start / write memory) → Wipe quay về đúng cấu hình đó, như reload
  if (d.startupCfg) Object.assign(fresh, JSON.parse(JSON.stringify(d.startupCfg)), { id: d.id, x: d.x, y: d.y, startupCfg: d.startupCfg });
  fresh.kind = kind;
  fresh.off = true;
  if (d.shell) fresh.shell = d.shell;
  // VPCS: Wipe nạp lại cấu hình đã "save" (startup.vpc)
  if (d.vpcsSaved) { fresh.vpcsSaved = d.vpcsSaved; Object.assign(fresh, d.vpcsSaved); }
  net.devices[id] = fresh;
  return true;
}
/** Log khởi động ngắn (tự soạn, mô phỏng) theo loại thiết bị. */
export function bootLog(d) {
  const ports = physPorts(d).length;
  switch (kindOf(d)) {
    case 'router': case 'sw2960': case 'sw3560':
      return ['Bootstrap: kiểm tra bộ nhớ ... OK', 'Nạp hệ điều hành từ flash ... ########## [OK]', `Phát hiện ${ports} cổng mạng`, 'Đọc startup-config từ NVRAM ... ' + (d.startupCfg ? 'có cấu hình' : 'trống'), '%SYS-5-RESTART: System restarted', '', 'Press RETURN to get started.'];
    case 'asa':
      return ['Bootstrap: kiểm tra bộ nhớ ... OK', 'Nạp hệ điều hành firewall ... ########## [OK]', `Phát hiện ${ports} cổng mạng`, 'Khởi động bảng phiên stateful ... OK', '', 'Type help or \'?\' for a list of available commands.'];
    case 'fortios':
      return ['FortiGate VM (mô phỏng) đang khởi động ...', 'Khởi tạo bảng phiên và chính sách firewall ... OK', `Phát hiện ${ports} cổng: port1 … port${ports}`, 'System is started.', '', `${d.name} login: admin (lab tự đăng nhập)`];
    case 'panos':
      return ['PAN-OS VM (mô phỏng) đang khởi động ...', 'Khởi động management plane ... OK', 'Khởi động data plane ... OK', 'Auto-commit running config ... OK', '', 'login: admin (lab tự đăng nhập)'];
    case 'sophos': case 'checkpoint': case 'pfsense':
      return [`${SANDBOX_KINDS[kindOf(d)].label} (mô phỏng) đang khởi động ...`, `Phát hiện ${ports} cổng mạng`, 'Dịch vụ firewall ... OK', 'Trang quản trị web sẵn sàng.'];
    default:
      if (SANDBOX_KINDS[kindOf(d)]?.note) return SANDBOX_KINDS[kindOf(d)].note;
      if (d.shell === 'vpcs') return ['', 'Welcome to Virtual PC Simulator, version 0.6.2', 'Dedicated to Daling.', 'Build time: Oct 27 2026', 'Copyright (c) 2007-2015, Paul Meng (mirnshi@gmail.com)', 'All rights reserved.', '', 'VPCS is free software, distributed under the terms of the "BSD" licence.', 'Source code and license can be found at vpcs.sf.net.', 'For more information, please visit wiki.freecode.com.cn.', '', d.vpcsSaved ? 'Loading startup.vpc ... done' : '', 'Press \'?\' to get help.', '', 'Executing the startup file', ''];
      return ['Đang khởi động máy trạm ...', 'Card mạng Fa0 ... OK', 'Sẵn sàng.'];
  }
}

/** Cổng vật lý của thiết bị (không tính port-channel / subinterface / loopback / tunnel). */
export function physPorts(d) {
  if (!d) return [];
  if (d.type === 'pc' || d.type === 'server') return d.phone ? ['fa0', 'pc0'] : ['fa0'];
  const all = Object.keys(d.type === 'switch' ? d.ports : d.ifaces);
  // bỏ Port-channel / Loopback / Tunnel (po1, lo0, tu0) — nhưng giữ "port1" của FortiGate / Sophos
  return all.filter((p) => !/^(po|lo|tu)\d/.test(p) && !p.includes('.')).sort(N.ifSort);
}
export function freePorts(net, id) { return physPorts(net.devices[id]).filter((p) => !N.linkAt(net, id, p)); }

/** Nối dây a:ap ↔ b:bp bằng loại cáp `cable` (N.CABLES; bỏ trống = auto-MDIX). Trả null nếu thành công, hoặc chuỗi lỗi. */
export function connect(net, a, ap, b, bp, cable) {
  if (!net.devices[a] || !net.devices[b]) return 'Thiết bị không tồn tại';
  if (a === b) return 'Không nối một thiết bị với chính nó';
  if (!physPorts(net.devices[a]).includes(ap) || !physPorts(net.devices[b]).includes(bp)) return 'Cổng không tồn tại';
  if (N.linkAt(net, a, ap)) return `${net.devices[a].name} ${N.shortIf(ap)} đã có dây`;
  if (N.linkAt(net, b, bp)) return `${net.devices[b].name} ${N.shortIf(bp)} đã có dây`;
  if (ap.startsWith('s') !== bp.startsWith('s')) return 'Cổng Serial chỉ nối được với cổng Serial';
  net.links.push(withCable(N.mkLink(a, ap, b, bp), cable));
  return null;
}
const withCable = (l, cable) => (cable && cable !== 'auto' && N.CABLES[cable] ? { ...l, cable } : l);
/** Đổi loại cáp của một dây (giữ nguyên hai đầu). */
export function setCable(net, linkId, cable) { net.links = net.links.map((l) => { if (l.id !== linkId) return l; const { cable: _, ...rest } = l; return withCable(rest, cable); }); }
export function disconnect(net, linkId) { net.links = net.links.filter((l) => l.id !== linkId); }

/**
 * Đặt IP cho PC / server bằng form (như Desktop › IP Configuration của Packet Tracer), cùng quy tắc lệnh "ip" của VPCS.
 * o = { dhcp, ip, mask ("255.255.255.0", "/24" hoặc "24"), gw, dns }. Trả { err } hoặc { ok, warn? }; lỗi thì không đổi gì.
 */
export function setHostIp(net, id, o = {}) {
  const d = net.devices[id];
  if (!d || (d.type !== 'pc' && d.type !== 'server')) return { err: 'Chỉ đặt IP bằng form cho PC và server' };
  if (o.dhcp) {
    const r = N.dhcpRequest(net, id, {});
    d.dhcp = true;
    if (!r.ok) return { err: 'Không nhận được DHCP OFFER. ' + (r.why || 'Kiểm tra dây, VLAN, DHCP pool hoặc ip helper-address.') };
    Object.assign(d, { ip: r.ip, prefix: r.prefix, gateway: r.gw || '', dns: r.dns || '', dhcpServer: r.gw || '' });
    return { ok: true };
  }
  const ip = String(o.ip || '').trim(), gw = String(o.gw || '').trim(), dns = String(o.dns || '').trim(), m = String(o.mask || '').trim().replace(/^\//, '');
  if (!N.isIp(ip)) return { err: `Địa chỉ IP không hợp lệ: "${ip}"` };
  let pfx;
  if (/^\d{1,2}$/.test(m)) pfx = +m;
  else { try { pfx = N.maskToPrefix(m); } catch { return { err: `Subnet mask không hợp lệ: "${m}" (ví dụ 255.255.255.0 hoặc /24)` }; } }
  if (!(pfx >= 1 && pfx <= 30)) return { err: 'Mask cho máy trạm phải từ /1 đến /30' };
  if (ip === N.netOf(ip, pfx)) return { err: `${ip} là địa chỉ mạng của ${ip}/${pfx}, không gán cho máy được` };
  if (ip === N.n2ip((N.ip2n(ip) | ~N.maskN(pfx)) >>> 0)) return { err: `${ip} là địa chỉ broadcast của mạng này, không gán cho máy được` };
  if (gw && !N.isIp(gw)) return { err: `Gateway không hợp lệ: "${gw}"` };
  if (gw && !N.inNet(gw, ip, pfx)) return { err: `Gateway ${gw} không cùng mạng ${N.netOf(ip, pfx)}/${pfx}` };
  if (gw === ip) return { err: 'Gateway không được trùng IP của chính máy' };
  if (dns && !N.isIp(dns)) return { err: `DNS không hợp lệ: "${dns}"` };
  const old = { ip: d.ip, prefix: d.prefix };
  d.ip = ip; d.prefix = pfx;
  const dup = N.resolve(net, { dev: d.id, ifn: 'fa0' }, ip); // như VPCS: gửi gratuitous ARP xem có máy nào đang dùng IP này
  if (!dup.fail && !dup.proxy && !dup.fhrp && dup.ep && dup.ep.dev !== d.id) { Object.assign(d, old); return { err: `${ip} đang được dùng bởi ${net.devices[dup.ep.dev]?.name || 'máy khác'} (MAC ${dup.mac})` }; }
  Object.assign(d, { gateway: gw, dns, dhcp: false });
  return { ok: true, warn: gw ? '' : 'Chưa có default gateway: máy chỉ nói chuyện được trong cùng mạng.' };
}

/** Đổi tên hiển thị (router/switch: chính là hostname). Trả null hoặc chuỗi lỗi. */
export function renameDevice(net, id, name) {
  const d = net.devices[id];
  const n = String(name ?? '').trim();
  if (!d) return 'Thiết bị không tồn tại';
  if (!n) return 'Tên không được để trống';
  if (n.length > 30) return 'Tên tối đa 30 ký tự';
  if (!isHostLike(d) && !/^[A-Za-z][A-Za-z0-9_-]*$/.test(n)) return 'Hostname IOS: bắt đầu bằng chữ cái, chỉ gồm chữ, số, "-" hoặc "_" (không dấu cách)';
  if (Object.values(net.devices).some((x) => x.id !== id && x.name.toUpperCase() === n.toUpperCase())) return `Đã có thiết bị tên "${n}"`;
  d.name = n;
  return null;
}
/** Nhân bản thiết bị: giữ cấu hình (VLAN, cổng, routing...) nhưng bỏ địa chỉ IP, bảng động và dây. Trả id mới. */
export function duplicateDevice(net, id) {
  const src = net.devices[id];
  if (!src) return null;
  const kind = kindOf(src);
  const nid = addDevice(net, kind, src.x + 60, src.y + 50, { ports: portCountOf(src), off: isOff(src) });
  const fresh = net.devices[nid];
  // FortiGate / Palo Alto / firewall web giữ cấu hình (kể cả IP) trong model riêng của hãng → bản sao để trống
  if (N.isVendorOs(src)) return nid;
  const d = N.cloneNet({ devices: { x: src }, links: [] }).devices.x;
  Object.assign(d, { id: nid, name: fresh.name, x: fresh.x, y: fresh.y, arp: {}, kind, off: fresh.off });
  if (isHostLike(d)) { d.ip = ''; d.gateway = ''; }
  for (const f of Object.values(d.ifaces || {})) f.ip = null;
  for (const f of Object.values(d.svis || {})) f.ip = null;
  if (d.macTable) d.macTable = [];
  if (d.natTable) d.natTable = [];
  if (d.dhcp) d.dhcp.bindings = [];
  for (const p of Object.values(d.ports || {})) if (p.ps) p.ps.macs = [];
  net.devices[nid] = d;
  return nid;
}
const isHostLike = (d) => d.type === 'pc' || d.type === 'server';

/** Lịch sử hoàn tác / làm lại: lưu ảnh chụp JSON của mạng trước mỗi thay đổi. */
export function createHistory(limit = 60) {
  const undo = [], redo = [];
  const snap = (net) => JSON.stringify({ devices: net.devices, links: net.links, notes: net.notes || [] });
  const restore = (net, str) => { const o = JSON.parse(str); net.devices = o.devices; net.links = o.links; net.notes = o.notes || []; };
  return {
    /** Chạy fn (thay đổi mạng); nếu mạng thật sự đổi thì ghi lại để hoàn tác được. Trả giá trị của fn. */
    track(net, fn) {
      const before = snap(net);
      const r = fn();
      this.commit(net, before);
      return r;
    },
    /** Dùng cho thao tác kéo dài (kéo thả): chụp trước, commit khi xong. */
    snapshot: snap,
    commit(net, before) {
      if (snap(net) === before) return false;
      undo.push(before);
      if (undo.length > limit) undo.shift();
      redo.length = 0;
      return true;
    },
    undo(net) { if (!undo.length) return false; redo.push(snap(net)); restore(net, undo.pop()); return true; },
    redo(net) { if (!redo.length) return false; undo.push(snap(net)); restore(net, redo.pop()); return true; },
    get canUndo() { return undo.length > 0; },
    get canRedo() { return redo.length > 0; },
    clear() { undo.length = 0; redo.length = 0; },
  };
}

// ---------------------------------------------------------------- mẫu mạng dựng sẵn (chỉ thiết bị + dây, chưa cấu hình)
const tpl = (devs, links) => () => {
  const net = emptySandbox();
  for (const [kind, x, y] of devs) addDevice(net, kind, x, y);
  for (const l of links) connect(net, ...l);
  return net;
};
export const SANDBOX_TEMPLATES = [
  { id: 'lan', title: 'LAN cơ bản', desc: '1 switch + 3 PC — luyện đặt IP, ping, bảng MAC', build: tpl([['sw2960', 500, 120], ['pc', 250, 320], ['pc', 500, 340], ['pc', 750, 320]], [['pc1', 'fa0', 'sw1', 'fa0/1'], ['pc2', 'fa0', 'sw1', 'fa0/2'], ['pc3', 'fa0', 'sw1', 'fa0/3']]) },
  { id: 'twonet', title: 'Hai mạng qua router', desc: 'R1 nối 2 switch, mỗi bên 1 PC — luyện gateway, định tuyến, DHCP', build: tpl([['router', 500, 80], ['sw2960', 250, 210], ['sw2960', 750, 210], ['pc', 250, 360], ['pc', 750, 360]], [['r1', 'g0/0', 'sw1', 'g0/1'], ['r1', 'g0/1', 'sw2', 'g0/1'], ['pc1', 'fa0', 'sw1', 'fa0/1'], ['pc2', 'fa0', 'sw2', 'fa0/1']]) },
  { id: 'roas', title: 'VLAN + router-on-a-stick', desc: 'Switch 4 PC (2 phòng) + router 1 cổng trunk — luyện VLAN, trunk, subinterface', build: tpl([['router', 500, 70], ['sw2960', 500, 200], ['pc', 170, 360], ['pc', 390, 380], ['pc', 610, 380], ['pc', 830, 360]], [['r1', 'g0/0', 'sw1', 'g0/1'], ['pc1', 'fa0', 'sw1', 'fa0/1'], ['pc2', 'fa0', 'sw1', 'fa0/2'], ['pc3', 'fa0', 'sw1', 'fa0/3'], ['pc4', 'fa0', 'sw1', 'fa0/4']]) },
  { id: 'ospf3', title: 'Tam giác 3 router', desc: '3 router nối vòng, mỗi router 1 LAN — luyện OSPF/EIGRP, static, redundancy', build: tpl([['router', 500, 70], ['router', 250, 260], ['router', 750, 260], ['pc', 500, 200], ['pc', 100, 380], ['pc', 900, 380]], [['r1', 'g0/1', 'r2', 'g0/1'], ['r1', 'g0/2', 'r3', 'g0/1'], ['r2', 'g0/2', 'r3', 'g0/2'], ['pc1', 'fa0', 'r1', 'g0/0'], ['pc2', 'fa0', 'r2', 'g0/0'], ['pc3', 'fa0', 'r3', 'g0/0']]) },
  { id: 'campus', title: 'Campus nhỏ có switch L3', desc: 'Switch L3 làm core + 2 switch access + router biên — luyện SVI, inter-VLAN, default route', build: tpl([['router', 500, 60], ['sw3560', 500, 170], ['sw2960', 270, 290], ['sw2960', 730, 290], ['pc', 170, 400], ['pc', 370, 400], ['pc', 630, 400], ['pc', 830, 400]], [['r1', 'g0/0', 'l3sw1', 'g0/1'], ['l3sw1', 'fa0/1', 'sw1', 'g0/1'], ['l3sw1', 'fa0/2', 'sw2', 'g0/1'], ['pc1', 'fa0', 'sw1', 'fa0/1'], ['pc2', 'fa0', 'sw1', 'fa0/2'], ['pc3', 'fa0', 'sw2', 'fa0/1'], ['pc4', 'fa0', 'sw2', 'fa0/2']]) },
];

// ---------------------------------------------------------------- xuất / nhập JSON
export const SANDBOX_FORMAT = 'packet-journey-sandbox';
export function exportSandbox(net) {
  const out = N.cloneNet(net);
  for (const d of Object.values(out.devices)) delete d.logBuf; // buffer "show logging" chỉ sống trong phiên
  return { format: SANDBOX_FORMAT, version: 1, net: out };
}
/** Đọc lại file đã xuất (hoặc object net trần). Ném lỗi tiếng Việt nếu sai định dạng. */
export function importSandbox(obj) {
  const net = obj?.format === SANDBOX_FORMAT ? obj.net : obj;
  if (!net || typeof net.devices !== 'object' || !Array.isArray(net.links)) throw new Error('File không phải mạng NetJourney (thiếu devices/links)');
  for (const [id, d] of Object.entries(net.devices)) {
    if (!d || d.id !== id || !TYPES.includes(d.type) || typeof d.name !== 'string') throw new Error(`Thiết bị "${id}" không hợp lệ`);
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) throw new Error(`Thiết bị "${id}" thiếu toạ độ`);
    if (d.type === 'switch' && typeof d.ports !== 'object') throw new Error(`Switch "${id}" thiếu danh sách cổng`);
    if (d.type === 'router' && typeof d.ifaces !== 'object') throw new Error(`Router "${id}" thiếu danh sách cổng`);
  }
  for (const l of net.links) {
    if (!net.devices[l.a] || !net.devices[l.b]) throw new Error(`Dây "${l.id}" nối tới thiết bị không tồn tại`);
  }
  return N.cloneNet({ devices: net.devices, links: net.links.map((l) => withCable(N.mkLink(l.a, l.ap, l.b, l.bp), l.cable)), notes: normNotes(net.notes) });
}

// ---------------------------------------------------------------- chú thích trên sơ đồ (hộp chữ, khung, mũi tên)
export const NOTE_TYPES = { text: 'Hộp chữ', rect: 'Khung chữ nhật', ellipse: 'Khung elip', arrow: 'Mũi tên' };
export const NOTE_COLORS = ['blue', 'green', 'orange', 'red', 'purple', 'gray'];
const num = (v, d) => (Number.isFinite(+v) ? +v : d);
/** Làm sạch danh sách chú thích (file JSON cũ không có → []). */
export function normNotes(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter((n) => n && NOTE_TYPES[n.t]).map((n, i) => ({
    id: String(n.id || 'n' + (i + 1)), t: n.t,
    x: clamp(num(n.x, 100), -200, SANDBOX_VIEW.w), y: clamp(num(n.y, 100), -200, SANDBOX_VIEW.h),
    w: clamp(num(n.w, 160), 20, 2000), h: clamp(num(n.h, 90), 16, 2000),
    x2: num(n.x2, num(n.x, 100) + 120), y2: num(n.y2, num(n.y, 100)),
    text: String(n.text ?? '').slice(0, 300), color: NOTE_COLORS.includes(n.color) ? n.color : 'blue',
  }));
}
/** Thêm chú thích loại t tại (x, y). Trả id. */
export function addNote(net, t, x, y, o = {}) {
  if (!NOTE_TYPES[t]) throw new Error('Loại chú thích không hợp lệ: ' + t);
  net.notes ||= [];
  let i = net.notes.length + 1;
  while (net.notes.some((n) => n.id === 'n' + i)) i++;
  const def = { text: { w: 170, h: 40, text: 'Ghi chú' }, rect: { w: 260, h: 160, text: 'DMZ' }, ellipse: { w: 240, h: 150, text: 'Vùng' }, arrow: { x2: x + 140, y2: y, text: '' } }[t];
  const n = normNotes([{ id: 'n' + i, t, x, y, color: t === 'text' ? 'gray' : 'blue', ...def, ...o }])[0];
  net.notes.push(n);
  return n.id;
}
export function updateNote(net, id, patch) {
  const i = (net.notes || []).findIndex((n) => n.id === id);
  if (i < 0) return false;
  net.notes[i] = normNotes([{ ...net.notes[i], ...patch, id, t: net.notes[i].t }])[0];
  return true;
}
export function removeNote(net, id) { net.notes = (net.notes || []).filter((n) => n.id !== id); }

// ---------------------------------------------------------------- nhiệm vụ hướng dẫn
const hostsOf = (net) => Object.values(net.devices).filter((d) => (d.type === 'pc' || d.type === 'server') && d.ip && !d.ip.startsWith('169.254')).slice(0, 12);
function pairs(a, pred) {
  const H = hostsOf(a.net);
  for (const x of H) for (const y of H) if (x !== y && pred(x, y) && a.ping(x.id, y.ip)) return true;
  return false;
}
const sameNet = (x, y) => x.prefix === y.prefix && N.netOf(x.ip, x.prefix) === N.netOf(y.ip, y.prefix);

export const SANDBOX_LAB = {
  id: 'SBX', group: 'sbx', kind: 'sandbox', level: 1, lesson: 'Chế độ tự do',
  title: 'Tự dựng mạng riêng (sandbox)',
  story: 'Thêm thiết bị từ bảng bên trái (chia theo hãng) hoặc chuột phải vào nền → Add node; thiết bị mới ở trạng thái TẮT — chuột phải → Start (hoặc ▶ Start all). 🔗 Nối dây: chọn 2 thiết bị rồi chọn cổng. Nháy đúp thiết bị để mở console (nhiều console cùng lúc, kéo/đổi kích thước được); Sophos / Check Point / pfSense mở trang quản trị web. Mạng được tự lưu trong trình duyệt; 📚 Thư viện lưu nhiều lab, 📁 Lưu / Nạp… để xuất/nhập JSON, cấu hình .txt hoặc file .unl của EVE-NG. Các nhiệm vụ chỉ là gợi ý lộ trình — mạng của bạn, luật của bạn.',
  build: emptySandbox,
  tasks: [
    { text: 'Thêm ít nhất 2 PC và 1 switch, mọi PC đều đã cắm dây', verify: 'Bảng thiết bị: Host → PC, Cisco → Switch; 🔗 Nối dây', check: (a) => { const ds = Object.values(a.net.devices); const pcs = ds.filter((d) => d.type === 'pc'); return pcs.length >= 2 && ds.some((d) => d.type === 'switch') && pcs.every((d) => N.linkAt(a.net, d.id, 'fa0')); } },
    { text: 'Đặt IP cho 2 máy cùng subnet và ping được nhau', verify: 'PC (VPCS): ip <IP>/<len> <gateway> → ping <IP>  (kiểu Windows: ipconfig <IP> <mask> <gw>)', check: (a) => pairs(a, sameNet) },
    { text: 'Có VLAN khác VLAN 1 trên switch và ít nhất 1 cổng access (đang cắm dây) thuộc VLAN đó', verify: 'show vlan brief', check: (a) => Object.values(a.net.devices).some((d) => d.type === 'switch' && Object.entries(d.ports).some(([p, c]) => c.modeSet && c.mode === 'access' && c.vlan !== 1 && d.vlans[c.vlan] && N.linkAt(a.net, d.id, p))) },
    { text: 'Định tuyến: một máy ping được máy ở subnet KHÁC (qua router hoặc switch L3)', verify: 'ping ; tracert', check: (a) => pairs(a, (x, y) => !sameNet(x, y)) },
    { text: 'Có máy nhận IP bằng DHCP (VPCS: ip dhcp) từ router/switch L3', verify: 'ip dhcp (hoặc ipconfig /renew) ; show ip dhcp binding', check: (a) => Object.values(a.net.devices).some((d) => d.type === 'pc' && d.dhcp && d.ip && !d.ip.startsWith('169.254')) },
    { text: 'Định tuyến động: có ít nhất 1 cặp láng giềng OSPF hoặc EIGRP', verify: 'show ip ospf neighbor / show ip eigrp neighbors', check: (a) => Object.values(a.net.devices).some((d) => N.isL3(d) && (a.nbrs(d.id).length > 0 || a.eigrpNbrs(d.id).length > 0)) },
  ],
  hints: [
    'Gợi ý mạng đầu tiên: 2 PC — 1 switch. PC1: ip 192.168.1.10/24 192.168.1.1 ; PC2: ip 192.168.1.11/24 192.168.1.1 → ping 192.168.1.11 (PC trong workspace là VPCS như EVE-NG; chuột phải PC để đổi sang kiểu Windows).',
    'Thêm router, nối G0/0 vào switch: enable → conf t → interface g0/0 → ip address 192.168.1.1 255.255.255.0 → no shutdown. Thêm subnet thứ 2 trên G0/1.',
    'DHCP trên router: ip dhcp pool LAN → network 192.168.1.0 255.255.255.0 → default-router 192.168.1.1 ; PC: ip dhcp',
    'Hai router nối nhau qua G0/2 (hoặc Serial) rồi: router ospf 1 → network 0.0.0.0 255.255.255.255 area 0',
    'Kéo thiết bị để sắp xếp; chuột phải vào thiết bị: Start / Stop / Wipe / Console / Đổi tên / Nhân bản / Xoá; chuột phải vào dây: Xoá dây.',
    'Thiết bị đang tắt thì mọi dây nối tới nó đều down — nhớ Start trước khi ping.',
  ],
  solution: [],
};

function clamp(v, a, b) { return Math.max(a, Math.min(b, Number.isFinite(v) ? v : a)); }
