// lab/build-lessons.js — bài lắp mạng có hướng dẫn trong Workspace (🧭 Lộ trình › chọn bài).
// Mỗi bước có check(a) để chấm (dùng chung checkLab) và doit(net) cho nút "🪄 Làm giúp bước này".
// doit chỉ làm đúng bước đó, giả định các bước trước đã xong; trả chuỗi lỗi nếu không làm được.
// tests/build-lessons.test.js chạy lần lượt mọi doit trên mạng trống và bắt mọi bước phải đạt.
import * as S from './sandbox.js';
import * as N from './net.js';
import { createCli, runScript } from './ios.js';

const cfg = (...l) => ['enable', 'configure terminal', ...l, 'end'];
const byId = (a, b) => a.id.localeCompare(b.id, undefined, { numeric: true });
/** Thiết bị theo mẫu (kind) xếp theo mã: pc1, pc2… */
const list = (net, kind) => Object.values(net.devices).filter((d) => d.kind === kind).sort(byId);
const ids = (net, kind) => list(net, kind).map((d) => d.id);
/** Thêm cho đủ n thiết bị loại kind ở các toạ độ xy[i]. */
function ensure(net, kind, xy) {
  for (let i = list(net, kind).length; i < xy.length; i++) S.addDevice(net, kind, ...xy[i]);
}
/** Nối (hoặc đổi cáp nếu đã nối đúng hai cổng này). */
function wire(net, a, ap, b, bp, cable) {
  const l = N.linkAt(net, a, ap);
  if (l && N.peerOf(l, a, ap).dev === b) { S.setCable(net, l.id, cable); return null; }
  return S.connect(net, a, ap, b, bp, cable);
}
const run = (net, id, ...lines) => { runScript(createCli(net), id, cfg(...lines)); };
const ipOf = (net, id, ip, mask, gw = '') => S.setHostIp(net, id, { ip, mask, gw }).err || null;
const first = (...errs) => errs.find(Boolean) || null;

const hosts = (a) => Object.values(a.net.devices).filter((d) => d.type === 'pc' && d.ip && !d.ip.startsWith('169.254')).sort(byId);
const sameNet = (x, y) => x.prefix === y.prefix && N.netOf(x.ip, x.prefix) === N.netOf(y.ip, y.prefix);
const allPing = (a, hs) => hs.length >= 2 && hs.every((x) => hs.every((y) => x === y || a.ping(x.id, y.ip)));
/** Mọi dây giữa hai nhóm thiết bị đều dùng đúng loại cáp (cổng router lúc này còn shutdown nên chưa đòi dây lên). */
const cabled = (a, A, B, cable) => {
  const ls = a.net.links.filter((l) => (A(a.net.devices[l.a]) && B(a.net.devices[l.b])) || (B(a.net.devices[l.a]) && A(a.net.devices[l.b])));
  return ls.length > 0 && ls.every((l) => l.cable === cable && N.cableOk(a.net, l));
};
const isPc = (d) => d.type === 'pc', isSw = (d) => d.type === 'switch', isR = (d) => d.type === 'router';
/** Router có ít nhất n cổng (hoặc subinterface) có IP và đang up, ở các mạng khác nhau. */
const routerUp = (a, n) => Object.values(a.net.devices).some((d) => isR(d) && new Set(Object.entries(d.ifaces).filter(([k, f]) => f.ip && N.ifUp(a.net, d.id, k)).map(([, f]) => N.netOf(f.ip, f.prefix))).size >= n);

const T = (text, verify, check, doit) => ({ text, verify, check, doit });

export const BUILD_LESSONS = [
  {
    id: 'B01', level: 'Làm quen', title: 'Nối thẳng hai máy tính',
    story: 'Mạng nhỏ nhất có thể: hai PC và một sợi dây. Thiết bị thật đời mới tự đổi chân (auto-MDIX); ở bài này hãy chọn cáp như thiết bị đời cũ.',
    tasks: [
      T('Đặt 2 PC lên bàn', 'Bảng thiết bị bên trái: Host → PC (VPCS)', (a) => list(a.net, 'pc').length >= 2, (net) => { ensure(net, 'pc', [[300, 400], [700, 400]]); }),
      T('Nối hai PC bằng cáp chéo (PC với PC là cùng nhóm)', '🔗 Nối dây › Loại cáp: Cáp chéo', (a) => cabled(a, isPc, isPc, 'cross'), (net) => { const [p1, p2] = ids(net, 'pc'); return wire(net, p1, 'fa0', p2, 'fa0', 'cross'); }),
      T('Đặt IP: PC1 192.168.1.11/24, PC2 192.168.1.12/24 (cùng mạng, khác phần cuối)', 'Chuột phải PC › 🌐 Đặt IP (form)', (a) => { const [x, y] = hosts(a); return !!(x && y && sameNet(x, y)); }, (net) => { const [p1, p2] = ids(net, 'pc'); return first(ipOf(net, p1, '192.168.1.11', '24'), ipOf(net, p2, '192.168.1.12', '24')); }),
      T('Thử mạng: PC1 ping PC2', 'Console PC1: ping 192.168.1.12', (a) => allPing(a, hosts(a).slice(0, 2)), () => null),
    ],
    hints: ['Cáp thẳng nối hai thiết bị KHÁC nhóm (PC–switch); hai PC cùng nhóm nên cần cáp chéo.', 'Sai cáp thì dây đỏ, đổi bằng chuột phải lên dây › Đổi sang Cáp chéo.'],
  },
  {
    id: 'B02', level: 'Làm quen', title: 'Mạng một phòng với switch',
    story: 'Ba máy cùng cắm vào một switch. Switch nhớ địa chỉ MAC ở từng cổng nên gửi khung tới đúng máy.',
    tasks: [
      T('Đặt 1 switch và 3 PC', 'Cisco → Switch 2960; Host → PC', (a) => list(a.net, 'sw2960').length >= 1 && list(a.net, 'pc').length >= 3, (net) => { ensure(net, 'sw2960', [[500, 250]]); ensure(net, 'pc', [[250, 550], [500, 550], [750, 550]]); }),
      T('Nối mỗi PC vào switch bằng cáp thẳng', '🔗 Nối dây › Loại cáp: Cáp thẳng', (a) => list(a.net, 'pc').every((d) => N.linkAt(a.net, d.id, 'fa0')) && cabled(a, isPc, isSw, 'straight'), (net) => { const [sw] = ids(net, 'sw2960'); return first(...ids(net, 'pc').slice(0, 3).map((p, i) => wire(net, p, 'fa0', sw, `fa0/${i + 1}`, 'straight'))); }),
      T('Đặt IP 192.168.10.11, .12, .13 /24 cho ba máy', 'Chuột phải PC › 🌐 Đặt IP (form)', (a) => { const h = hosts(a); return h.length >= 3 && h.every((x) => sameNet(x, h[0])); }, (net) => first(...ids(net, 'pc').slice(0, 3).map((p, i) => ipOf(net, p, `192.168.10.${11 + i}`, '24')))),
      T('Ba máy ping được lẫn nhau', 'ping từng cặp ; show mac address-table trên switch', (a) => allPing(a, hosts(a).slice(0, 3)), () => null),
    ],
    hints: ['Không cần cấu hình gì trên switch: VLAN 1 mặc định đã chứa mọi cổng.', 'Sau khi ping, gõ show mac address-table trên switch để thấy MAC của từng PC ở từng cổng.'],
  },
  {
    id: 'B03', level: 'Làm quen', title: 'Nối hai phòng bằng hai switch',
    story: 'Mỗi phòng một switch, mỗi switch hai máy, tất cả cùng một mạng. Dây giữa hai switch là dây cùng nhóm.',
    tasks: [
      T('Đặt 2 switch, mỗi switch 2 PC (cáp thẳng)', '🔗 Nối dây › Cáp thẳng', (a) => list(a.net, 'sw2960').length >= 2 && list(a.net, 'pc').length >= 4 && list(a.net, 'pc').every((d) => N.linkAt(a.net, d.id, 'fa0')) && cabled(a, isPc, isSw, 'straight'),
        (net) => { ensure(net, 'sw2960', [[350, 250], [750, 250]]); ensure(net, 'pc', [[250, 550], [450, 550], [650, 550], [850, 550]]); const [s1, s2] = ids(net, 'sw2960'), p = ids(net, 'pc'); return first(wire(net, p[0], 'fa0', s1, 'fa0/1', 'straight'), wire(net, p[1], 'fa0', s1, 'fa0/2', 'straight'), wire(net, p[2], 'fa0', s2, 'fa0/1', 'straight'), wire(net, p[3], 'fa0', s2, 'fa0/2', 'straight')); }),
      T('Nối hai switch bằng cáp chéo (G0/1 – G0/1)', '🔗 Nối dây › Cáp chéo', (a) => cabled(a, isSw, isSw, 'cross'), (net) => { const [s1, s2] = ids(net, 'sw2960'); return wire(net, s1, 'g0/1', s2, 'g0/1', 'cross'); }),
      T('Đặt IP 192.168.20.11 – .14 /24 cho bốn máy', 'Chuột phải PC › 🌐 Đặt IP (form)', (a) => { const h = hosts(a); return h.length >= 4 && h.every((x) => sameNet(x, h[0])); }, (net) => first(...ids(net, 'pc').slice(0, 4).map((p, i) => ipOf(net, p, `192.168.20.${11 + i}`, '24')))),
      T('Máy phòng này ping được máy phòng kia', 'PC1: ping 192.168.20.14', (a) => { const h = hosts(a); return h.length >= 4 && a.ping(h[0].id, h[3].ip); }, () => null),
    ],
    hints: ['Dây switch–switch mà dùng cáp thẳng thì đỏ: đổi sang cáp chéo.', 'Cổng nối hai switch vừa lên sẽ qua STP listening/learning ~30 giây; bấm ⚡ Hội tụ ngay nếu không muốn chờ.'],
  },
  {
    id: 'B04', level: 'Cơ bản', title: 'Nối hai mạng bằng router',
    story: 'Phòng A (192.168.1.0/24) và phòng B (192.168.2.0/24) là hai mạng khác nhau. Router đứng giữa, mỗi cổng làm gateway cho một mạng.',
    tasks: [
      T('Đặt 1 router, 2 switch, 2 PC; nối PC–switch–router bằng cáp thẳng', 'Router G0/0 → SW1, G0/1 → SW2', (a) => list(a.net, 'router').length >= 1 && list(a.net, 'sw2960').length >= 2 && list(a.net, 'pc').length >= 2 && cabled(a, isR, isSw, 'straight') && cabled(a, isPc, isSw, 'straight'),
        (net) => { ensure(net, 'router', [[550, 200]]); ensure(net, 'sw2960', [[300, 400], [800, 400]]); ensure(net, 'pc', [[300, 650], [800, 650]]); const [r] = ids(net, 'router'), [s1, s2] = ids(net, 'sw2960'), [p1, p2] = ids(net, 'pc'); return first(wire(net, r, 'g0/0', s1, 'g0/1', 'straight'), wire(net, r, 'g0/1', s2, 'g0/1', 'straight'), wire(net, p1, 'fa0', s1, 'fa0/1', 'straight'), wire(net, p2, 'fa0', s2, 'fa0/1', 'straight')); }),
      T('Router: G0/0 = 192.168.1.1/24, G0/1 = 192.168.2.1/24, bật cổng (no shutdown)', 'show ip interface brief', (a) => routerUp(a, 2), (net) => { run(net, ids(net, 'router')[0], 'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'no shutdown', 'interface g0/1', 'ip address 192.168.2.1 255.255.255.0', 'no shutdown'); }),
      T('PC1 192.168.1.10/24 gateway .1; PC2 192.168.2.10/24 gateway .1', 'Chuột phải PC › 🌐 Đặt IP (form): nhớ ô Default gateway', (a) => { const h = hosts(a); return h.length >= 2 && !sameNet(h[0], h[1]) && h.every((x) => x.gateway); }, (net) => { const [p1, p2] = ids(net, 'pc'); return first(ipOf(net, p1, '192.168.1.10', '24', '192.168.1.1'), ipOf(net, p2, '192.168.2.10', '24', '192.168.2.1')); }),
      T('PC1 ping được PC2 ở mạng khác', 'PC1: ping 192.168.2.10 ; trace 192.168.2.10', (a) => { const h = hosts(a); return h.length >= 2 && a.ping(h[0].id, h[1].ip); }, () => null),
    ],
    hints: ['Cổng router mặc định shutdown: phải no shutdown.', 'Khác mạng thì PC gửi cho gateway; thiếu gateway là ping không đi.'],
  },
  {
    id: 'B05', level: 'Cơ bản', title: 'Cấp IP tự động bằng DHCP',
    story: 'Router tự phát địa chỉ cho mọi máy trong phòng; chừa .1 – .20 cho thiết bị đặt IP tay.',
    tasks: [
      T('Đặt 1 router, 1 switch, 2 PC và nối dây (cáp thẳng)', 'Router G0/0 → SW1', (a) => list(a.net, 'router').length >= 1 && list(a.net, 'pc').length >= 2 && cabled(a, isR, isSw, 'straight') && cabled(a, isPc, isSw, 'straight'),
        (net) => { ensure(net, 'router', [[550, 200]]); ensure(net, 'sw2960', [[550, 400]]); ensure(net, 'pc', [[350, 650], [750, 650]]); const [r] = ids(net, 'router'), [s] = ids(net, 'sw2960'), [p1, p2] = ids(net, 'pc'); return first(wire(net, r, 'g0/0', s, 'g0/1', 'straight'), wire(net, p1, 'fa0', s, 'fa0/1', 'straight'), wire(net, p2, 'fa0', s, 'fa0/2', 'straight')); }),
      T('Router G0/0 = 192.168.50.1/24 và bật cổng', 'show ip interface brief', (a) => routerUp(a, 1), (net) => { run(net, ids(net, 'router')[0], 'interface g0/0', 'ip address 192.168.50.1 255.255.255.0', 'no shutdown'); }),
      T('Tạo DHCP pool cho 192.168.50.0/24 (gateway .1, DNS 8.8.8.8), chừa .1 – .20', 'show running-config | section dhcp', (a) => Object.values(a.net.devices).some((d) => isR(d) && Object.values(d.dhcp?.pools || {}).some((p) => p.net)), (net) => { run(net, ids(net, 'router')[0], 'ip dhcp excluded-address 192.168.50.1 192.168.50.20', 'ip dhcp pool PHONG', 'network 192.168.50.0 255.255.255.0', 'default-router 192.168.50.1', 'dns-server 8.8.8.8'); }),
      T('Hai PC xin IP bằng DHCP', 'Chuột phải PC › 🌐 Đặt IP (form) › DHCP ; hoặc VPCS: ip dhcp', (a) => hosts(a).filter((d) => d.dhcp).length >= 2, (net) => first(...ids(net, 'pc').slice(0, 2).map((p) => S.setHostIp(net, p, { dhcp: true }).err))),
      T('PC ping được gateway 192.168.50.1', 'ping 192.168.50.1 ; show ip dhcp binding trên router', (a) => hosts(a).some((d) => d.dhcp && d.gateway && a.ping(d.id, d.gateway)), () => null),
    ],
    hints: ['Không excluded-address thì router có thể phát .1 trùng gateway.', 'Không nhận được IP: kiểm tra cổng router đã no shutdown và dây đúng cáp.'],
  },
  {
    id: 'B06', level: 'Trung cấp', title: 'Chia phòng ban bằng VLAN',
    story: 'Kế toán (VLAN 10) và Kinh doanh (VLAN 20) dùng chung một switch, cùng dải 192.168.1.0/24, nhưng không được thấy nhau.',
    tasks: [
      T('1 switch, 4 PC nối vào Fa0/1 – Fa0/4 (cáp thẳng)', '🔗 Nối dây', (a) => list(a.net, 'pc').length >= 4 && list(a.net, 'pc').every((d) => N.linkAt(a.net, d.id, 'fa0')) && cabled(a, isPc, isSw, 'straight'),
        (net) => { ensure(net, 'sw2960', [[550, 250]]); ensure(net, 'pc', [[250, 550], [450, 550], [650, 550], [850, 550]]); const [s] = ids(net, 'sw2960'); return first(...ids(net, 'pc').slice(0, 4).map((p, i) => wire(net, p, 'fa0', s, `fa0/${i + 1}`, 'straight'))); }),
      T('Đặt IP 192.168.1.11 – .14 /24 cho bốn máy (tạm thời tất cả ping được nhau)', 'Chuột phải PC › 🌐 Đặt IP (form)', (a) => hosts(a).length >= 4, (net) => first(...ids(net, 'pc').slice(0, 4).map((p, i) => ipOf(net, p, `192.168.1.${11 + i}`, '24')))),
      T('Tạo VLAN 10 KETOAN, 20 KINHDOANH; Fa0/1–2 vào VLAN 10, Fa0/3–4 vào VLAN 20', 'show vlan brief', (a) => Object.values(a.net.devices).some((d) => isSw(d) && d.vlans[10] && d.vlans[20] && d.ports['fa0/1']?.vlan === 10 && d.ports['fa0/3']?.vlan === 20),
        (net) => { run(net, ids(net, 'sw2960')[0], 'vlan 10', 'name KETOAN', 'vlan 20', 'name KINHDOANH', 'interface range fa0/1 - 2', 'switchport mode access', 'switchport access vlan 10', 'interface range fa0/3 - 4', 'switchport mode access', 'switchport access vlan 20'); }),
      T('PC1 ping được PC2 (cùng VLAN) nhưng KHÔNG ping được PC3 (khác VLAN)', 'PC1: ping 192.168.1.12 rồi ping 192.168.1.13', (a) => { const h = hosts(a); return h.length >= 4 && a.ping(h[0].id, h[1].ip) && !a.ping(h[0].id, h[2].ip); }, () => null),
    ],
    hints: ['Cùng dải IP mà vẫn không ping được: VLAN tách miền quảng bá nên ARP không sang được VLAN kia.', 'switchport mode access trước rồi switchport access vlan.'],
  },
  {
    id: 'B07', level: 'Trung cấp', title: 'Cho các VLAN nói chuyện qua router',
    story: 'Một router, một dây trunk, phục vụ hai VLAN (router-on-a-stick). VLAN 10 dùng 192.168.10.0/24, VLAN 20 dùng 192.168.20.0/24.',
    tasks: [
      T('Router G0/0 nối switch G0/1; PC1 vào Fa0/1, PC2 vào Fa0/2 (cáp thẳng)', '🔗 Nối dây', (a) => list(a.net, 'router').length >= 1 && list(a.net, 'pc').length >= 2 && cabled(a, isR, isSw, 'straight') && cabled(a, isPc, isSw, 'straight'),
        (net) => { ensure(net, 'router', [[550, 200]]); ensure(net, 'sw2960', [[550, 400]]); ensure(net, 'pc', [[350, 650], [750, 650]]); const [r] = ids(net, 'router'), [s] = ids(net, 'sw2960'), [p1, p2] = ids(net, 'pc'); return first(wire(net, r, 'g0/0', s, 'g0/1', 'straight'), wire(net, p1, 'fa0', s, 'fa0/1', 'straight'), wire(net, p2, 'fa0', s, 'fa0/2', 'straight')); }),
      T('Switch: VLAN 10, 20; Fa0/1 → VLAN 10, Fa0/2 → VLAN 20; G0/1 là trunk', 'show vlan brief ; show interfaces trunk', (a) => Object.values(a.net.devices).some((d) => isSw(d) && d.ports['fa0/1']?.vlan === 10 && d.ports['fa0/2']?.vlan === 20 && d.ports['g0/1']?.mode === 'trunk'),
        (net) => { run(net, ids(net, 'sw2960')[0], 'vlan 10', 'vlan 20', 'interface fa0/1', 'switchport mode access', 'switchport access vlan 10', 'interface fa0/2', 'switchport mode access', 'switchport access vlan 20', 'interface g0/1', 'switchport mode trunk'); }),
      T('Router: G0/0.10 = 192.168.10.1/24 (dot1Q 10), G0/0.20 = 192.168.20.1/24 (dot1Q 20), bật G0/0', 'show ip interface brief', (a) => routerUp(a, 2),
        (net) => { run(net, ids(net, 'router')[0], 'interface g0/0', 'no shutdown', 'interface g0/0.10', 'encapsulation dot1Q 10', 'ip address 192.168.10.1 255.255.255.0', 'interface g0/0.20', 'encapsulation dot1Q 20', 'ip address 192.168.20.1 255.255.255.0'); }),
      T('PC1 192.168.10.10 gw .1; PC2 192.168.20.10 gw .1; PC1 ping được PC2', 'Đặt IP (form) rồi PC1: ping 192.168.20.10', (a) => { const h = hosts(a); return h.length >= 2 && !sameNet(h[0], h[1]) && a.ping(h[0].id, h[1].ip); },
        (net) => { const [p1, p2] = ids(net, 'pc'); return first(ipOf(net, p1, '192.168.10.10', '24', '192.168.10.1'), ipOf(net, p2, '192.168.20.10', '24', '192.168.20.1')); }),
    ],
    hints: ['Cổng switch nối router phải là trunk để mang cả hai VLAN.', 'Subinterface không có shutdown riêng, nhưng cổng cha G0/0 phải no shutdown.'],
  },
  {
    id: 'B08', level: 'Trung cấp', title: 'Hai chi nhánh tự tìm đường bằng OSPF',
    story: 'Hai router nối nhau (10.0.12.0/30), mỗi router có một mạng LAN. Thay vì gõ static route, cho OSPF tự trao đổi tuyến.',
    tasks: [
      T('R1 G0/1 nối R2 G0/1 bằng cáp chéo; mỗi router G0/0 nối một switch có một PC', 'Router–router là cùng nhóm: cáp chéo', (a) => list(a.net, 'router').length >= 2 && cabled(a, isR, isR, 'cross') && cabled(a, isR, isSw, 'straight') && cabled(a, isPc, isSw, 'straight'),
        (net) => { ensure(net, 'router', [[350, 200], [750, 200]]); ensure(net, 'sw2960', [[350, 400], [750, 400]]); ensure(net, 'pc', [[350, 650], [750, 650]]); const [r1, r2] = ids(net, 'router'), [s1, s2] = ids(net, 'sw2960'), [p1, p2] = ids(net, 'pc'); return first(wire(net, r1, 'g0/1', r2, 'g0/1', 'cross'), wire(net, r1, 'g0/0', s1, 'g0/1', 'straight'), wire(net, r2, 'g0/0', s2, 'g0/1', 'straight'), wire(net, p1, 'fa0', s1, 'fa0/1', 'straight'), wire(net, p2, 'fa0', s2, 'fa0/1', 'straight')); }),
      T('Đặt IP: R1 G0/0 192.168.1.1/24, G0/1 10.0.12.1/30; R2 G0/0 192.168.2.1/24, G0/1 10.0.12.2/30; bật cổng', 'show ip interface brief', (a) => list(a.net, 'router').filter((d) => ['g0/0', 'g0/1'].every((k) => d.ifaces[k]?.ip && N.ifUp(a.net, d.id, k))).length >= 2,
        (net) => { const [r1, r2] = ids(net, 'router'); run(net, r1, 'interface g0/0', 'ip address 192.168.1.1 255.255.255.0', 'no shutdown', 'interface g0/1', 'ip address 10.0.12.1 255.255.255.252', 'no shutdown'); run(net, r2, 'interface g0/0', 'ip address 192.168.2.1 255.255.255.0', 'no shutdown', 'interface g0/1', 'ip address 10.0.12.2 255.255.255.252', 'no shutdown'); }),
      T('Bật OSPF area 0 trên cả hai router, thấy láng giềng FULL', 'show ip ospf neighbor', (a) => list(a.net, 'router').filter((d) => a.nbrs(d.id).length > 0).length >= 2,
        (net) => { for (const r of ids(net, 'router').slice(0, 2)) run(net, r, 'router ospf 1', 'network 192.168.0.0 0.0.255.255 area 0', 'network 10.0.12.0 0.0.0.3 area 0'); }),
      T('PC1 192.168.1.10 gw .1; PC2 192.168.2.10 gw .1; PC1 ping được PC2 qua hai router', 'show ip route ospf ; PC1: ping 192.168.2.10', (a) => { const h = hosts(a); return h.length >= 2 && a.ping(h[0].id, h[1].ip); },
        (net) => { const [p1, p2] = ids(net, 'pc'); return first(ipOf(net, p1, '192.168.1.10', '24', '192.168.1.1'), ipOf(net, p2, '192.168.2.10', '24', '192.168.2.1')); }),
    ],
    hints: ['Wildcard của /30 là 0.0.0.3.', 'Không lên láng giềng: kiểm tra hai đầu cùng area, cùng mạng /30, cổng đã no shutdown.'],
  },
].map((l) => ({ ...l, group: 'build', kind: 'sandbox', lesson: `Lắp mạng · ${l.level}`, build: S.emptySandbox, solution: [] }));

export const getBuildLesson = (id) => BUILD_LESSONS.find((l) => l.id === id) || null;
