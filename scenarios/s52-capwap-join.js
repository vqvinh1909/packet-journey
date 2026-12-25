// scenarios/s52-capwap-join.js
// Kịch bản 52 (Wi-Fi): AP "nhẹ" (lightweight) cắm vào mạng, tìm WLC và gia nhập qua CAPWAP.
// DHCP option 43 → Discovery (UDP 5246) → DTLS → Join → nhận cấu hình → chạy; dữ liệu Wi-Fi đi trong đường hầm UDP 5247.
// Đơn giản hoá: bỏ DHCP REQUEST/ACK và các vòng DTLS ở giữa; phần DTLS là byte mẫu. Gói được bắt ở cổng switch nối AP.

import { Sim } from '../engine/simulate.js';
import { pingData } from './_common.js';

const BC = 'ff:ff:ff:ff:ff:ff';
const AP = { mac: '00:1a:2b:a7:00:01', ip: '10.10.20.31', bssid: '00:1a:2b:aa:00:03' };
const SW = { mac: '00:1a:2b:00:20:01', ip: '10.10.20.1' };
const WLC = { mac: '00:1a:2b:00:99:10', ip: '10.10.99.10' };
const STA = { mac: '00:1a:2b:00:00:53', ip: '10.10.50.23' };
const XID = [0x2c, 0x77, 0x01, 0x9a];
const ascii = (s) => [...new TextEncoder().encode(s)];
const ip4 = (s) => s.split('.').map(Number);

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-05_Remote-Access-va-Wireless/Bai-25_Cisco-Wireless-Controller.md',
  label: 'Bài 25 — Cisco Wireless Controller',
};

export const meta = {
  id: 's52-capwap-join',
  titleVi: '📶 Wi-Fi: AP gia nhập WLC qua CAPWAP',
  titleEn: 'Wi-Fi: AP joins a WLC over CAPWAP',
  descriptionVi: 'AP nhẹ lấy IP và địa chỉ WLC qua DHCP option 43, gửi CAPWAP Discovery, dựng DTLS, Join, nhận cấu hình, rồi chở khung Wi-Fi của người dùng trong đường hầm UDP 5247.',
  difficulty: 4,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 300',
    ports: false,
    devices: [
      { id: 'sta', type: 'host', name: 'Laptop', x: 110, y: 230, color: '#2c5f8a', lines: [STA.ip] },
      { id: 'ap', type: 'switch', icon: 'ap', name: 'AP-T2-01', x: 300, y: 110, lines: [AP.ip, 'lightweight'] },
      { id: 'sw', type: 'router', name: 'Core SW (L3)', x: 590, y: 110, lines: ['gateway + DHCP', 'VLAN 20 AP, VLAN 99 WLC'] },
      { id: 'wlc', type: 'switch', icon: 'wlc', name: 'WLC-HQ', x: 880, y: 110, lines: [WLC.ip] },
    ],
    links: [{ id: 'l0', a: 'sta', b: 'ap', wifi: true, labelMid: '802.11' }, { id: 'l1', a: 'ap', b: 'sw' }, { id: 'l2', a: 'sw', b: 'wlc' }],
  };
  const sim = new Sim(topology);
  let ipId = 0x700;
  const viaAp = (up, l4, inner) => sim.frame([
    { proto: 'ethernet', fields: { dst: up ? SW.mac : AP.mac, src: up ? AP.mac : SW.mac, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: up ? AP.ip : WLC.ip, dst: up ? WLC.ip : AP.ip, ttl: up ? 64 : 254, id: ++ipId, protocol: 17 } },
    { proto: 'udp', fields: l4 },
    ...inner,
  ]);
  const ctl = (up, f) => viaAp(up, up ? { srcPort: 5264, dstPort: 5246 } : { srcPort: 5246, dstPort: 5264 }, [{ proto: 'capwap', fields: f }]);
  const el = (t, name, val, show, desc) => ({ t, name, val, show, desc });
  const apState = (s) => ({ list: { title: 'Danh sách AP trên WLC', cols: ['AP', 'IP', 'Trạng thái'], rows: [['AP-T2-01', AP.ip, s]] } });

  sim.emit({ kind: 'process', atDevice: 'ap', side: 'inspect', activeLayer: 3,
    titleVi: 'AP nhẹ vừa bật: chưa có IP, chưa có cấu hình',
    explanationVi: 'AP lightweight không tự phát Wi-Fi: SSID, kênh, công suất, bảo mật đều do WLC đẩy xuống. Việc đầu tiên là tìm WLC. Các cách: cấu hình tĩnh, DHCP option 43, DNS (tên CISCO-CAPWAP-CONTROLLER), hoặc broadcast khi WLC cùng subnet. Ở đây WLC nằm ở VLAN khác nên broadcast không tới.',
    lesson: LESSON });

  // ===== DHCP với option 43 =====
  const disc = sim.frame([
    { proto: 'ethernet', fields: { dst: BC, src: AP.mac, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: '0.0.0.0', dst: '255.255.255.255', ttl: 64, id: ++ipId, protocol: 17 } },
    { proto: 'udp', fields: { srcPort: 68, dstPort: 67 } },
    { proto: 'dhcp', fields: { op: 1, xid: XID, flags: 0x8000, chaddr: AP.mac, options: [
      { code: 53, data: [1], desc: 'DHCP DISCOVER.' },
      { code: 60, data: ascii('Cisco AP c9120'), display: 'Cisco AP c9120', desc: 'Vendor Class: AP tự giới thiệu là AP Cisco. Server dựa vào đây để biết nên trả option 43.' },
      { code: 55, data: [1, 3, 6, 43], desc: 'Xin subnet mask, gateway, DNS và option 43.' },
    ] } },
  ]);
  sim.capture(disc, 'DHCP DISCOVER của AP');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sw', side: 'encap', activeLayer: 7,
    titleVi: 'AP xin IP, tự giới thiệu là AP Cisco (option 60)', packet: disc,
    explanationVi: 'DISCOVER thường, cộng option 60 (Vendor Class) và xin thêm option 43 trong danh sách tham số.',
    lesson: LESSON });

  const offer = sim.frame([
    { proto: 'ethernet', fields: { dst: BC, src: SW.mac, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: SW.ip, dst: '255.255.255.255', ttl: 255, id: ++ipId, protocol: 17 } },
    { proto: 'udp', fields: { srcPort: 67, dstPort: 68 } },
    { proto: 'dhcp', fields: { op: 2, xid: XID, flags: 0x8000, yiaddr: AP.ip, chaddr: AP.mac, options: [
      { code: 53, data: [2], desc: 'DHCP OFFER.' },
      { code: 54, data: ip4(SW.ip), desc: 'IP của DHCP server.' },
      { code: 1, data: [255, 255, 255, 0], desc: 'Subnet mask /24.' },
      { code: 3, data: ip4(SW.ip), desc: 'Gateway.' },
      { code: 43, data: [0xf1, 4, ...ip4(WLC.ip)], display: `type 0xF1, WLC ${WLC.ip}`, desc: 'Vendor Specific: dạng TLV, type 0xF1 = danh sách IP quản lý của WLC (mỗi WLC 4 byte). Đây là chỗ AP biết WLC ở đâu.' },
    ] } },
  ]);
  sim.capture(offer, 'DHCP OFFER có option 43');
  sim.emit({ kind: 'transit', fromDevice: 'sw', toDevice: 'ap', side: 'encap', activeLayer: 7,
    titleVi: `OFFER: IP ${AP.ip} kèm option 43 = WLC ${WLC.ip}`, packet: offer,
    decision: {
      question: 'AP ở VLAN 20, WLC ở VLAN 99. Nếu DHCP không trả option 43 và không có DNS, AP có tìm được WLC không?',
      options: ['Có, broadcast Discovery đi qua router', 'Không: broadcast dừng ở router, AP không biết IP WLC để gửi unicast', 'Có, AP tự quét mọi IP', 'Có, nhờ CDP'],
      correct: 1,
      explainVi: 'Router không chuyển tiếp broadcast. Khác subnet thì AP cần biết IP WLC: option 43, DNS, cấu hình tĩnh, hoặc nhờ AP khác đã gia nhập (OTAP/AC referral).',
    },
    explanationVi: 'Server DHCP (ở đây là core switch) trả thêm option 43. REQUEST và ACK như s09 nên bỏ qua. AP giờ có IP và biết WLC ở 10.10.99.10.',
    lesson: LESSON });

  // ===== CAPWAP Discovery =====
  const dreq = ctl(true, { control: { type: 1, seq: 1, elems: [
    el(20, 'Discovery Type', [2], '2 (DHCP)', 'AP cho biết nó tìm ra WLC này bằng cách nào: 2 = qua DHCP.'),
    el(44, 'WTP MAC Type', [1], '1 (Split MAC)', 'Split MAC: việc thời gian thực (beacon, ACK, mã hoá) do AP làm; việc quản lý (association, xác thực, roaming) do WLC làm.'),
    el(41, 'WTP Frame Tunnel Mode', [4], 'Native 802.11', 'AP gửi khung 802.11 nguyên bản trong đường hầm dữ liệu.'),
  ] } });
  sim.capture(dreq, 'CAPWAP Discovery Request');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'wlc', side: 'encap', activeLayer: 5,
    titleVi: 'AP gửi CAPWAP Discovery Request tới WLC (UDP 5246)', packet: dreq, tables: apState('Discovery'),
    explanationVi: 'CAPWAP chạy trên UDP: cổng 5246 cho điều khiển, 5247 cho dữ liệu. Trên kênh điều khiển, chỉ Discovery là chưa mã hoá, để AP và WLC tìm thấy nhau trước khi dựng DTLS. Gói đi qua core switch (định tuyến từ VLAN 20 sang VLAN 99).',
    lesson: LESSON });

  const dresp = ctl(false, { control: { type: 2, seq: 1, elems: [
    el(1, 'AC Descriptor', [0, 12, 0x03, 0xe8, 0, 12, 0x01, 0xf4, 0x04, 1, 0, 2], '12 AP đang chạy, tối đa 500, chứng chỉ X.509', 'WLC báo nó đang quản lý bao nhiêu AP, chịu được bao nhiêu, và đòi xác thực bằng chứng chỉ X.509.'),
    el(4, 'AC Name', ascii('WLC-HQ'), 'WLC-HQ', 'Tên WLC. Khi có nhiều WLC, AP ưu tiên WLC theo tên cấu hình sẵn (primary/secondary), rồi tới WLC ít tải nhất.'),
    el(10, 'CAPWAP Control IPv4 Address', [...ip4(WLC.ip), 0, 12], `${WLC.ip}, 12 AP`, 'Địa chỉ AP sẽ gửi Join tới, kèm số AP đang gắn với địa chỉ này.'),
  ] } });
  sim.capture(dresp, 'CAPWAP Discovery Response');
  sim.emit({ kind: 'transit', fromDevice: 'wlc', toDevice: 'ap', side: 'encap', activeLayer: 5,
    titleVi: 'WLC trả Discovery Response: tên, tải, địa chỉ Join', packet: dresp,
    explanationVi: 'AP gom các Response (có thể từ nhiều WLC) và chọn một: WLC primary nếu đã cấu hình, không thì WLC có nhiều chỗ trống nhất.',
    lesson: LESSON });

  // ===== DTLS + Join =====
  const hello = ctl(true, { dtls: { ctype: 22, seq: 0, size: 180, what: 'ClientHello, mở đầu bắt tay DTLS. Các vòng sau trao chứng chỉ của cả hai bên.' } });
  sim.capture(hello, 'DTLS ClientHello');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'wlc', side: 'encap', activeLayer: 5,
    titleVi: 'Dựng DTLS: AP và WLC xác thực nhau bằng chứng chỉ', packet: hello, tables: apState('DTLS setup'),
    explanationVi: 'Preamble đổi thành 0x01: phía sau là DTLS (TLS cho UDP). AP mang chứng chỉ do hãng cài lúc sản xuất (MIC), WLC kiểm chứng chỉ đó; AP cũng kiểm chứng chỉ của WLC. Nhờ vậy AP lạ không gia nhập được, và WLC giả không chiếm được AP. Thời gian trên hai thiết bị phải đúng (NTP), nếu không chứng chỉ bị coi là hết hạn.',
    lesson: LESSON });

  const join = ctl(true, { dtls: { ctype: 23, seq: 6, size: 236, what: 'Join Request đã mã hoá: tên AP, model, phiên bản phần mềm, số radio.' } });
  sim.capture(join, 'Join Request (DTLS)');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'wlc', side: 'encap', activeLayer: 5,
    titleVi: 'Join Request (đã mã hoá DTLS)', packet: join, tables: apState('Join'),
    explanationVi: 'Từ đây mọi bản tin điều khiển đều nằm trong DTLS (Content Type 23). Join Request chứa tên AP, model và phiên bản phần mềm.',
    lesson: LESSON });

  const joinResp = ctl(false, { dtls: { ctype: 23, seq: 4, size: 148, what: 'Join Response đã mã hoá: kết quả chấp nhận và phiên bản phần mềm WLC yêu cầu.' } });
  sim.capture(joinResp, 'Join Response (DTLS)');
  sim.emit({ kind: 'transit', fromDevice: 'wlc', toDevice: 'ap', side: 'encap', activeLayer: 5,
    titleVi: 'Join Response: WLC chấp nhận AP', packet: joinResp,
    explanationVi: 'Nếu phiên bản phần mềm AP khác WLC, AP tải bản phần mềm mới từ WLC (Image Data), khởi động lại, rồi Join lại. Đây là lý do AP mới cắm có khi mất vài phút mới phát sóng.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'wlc', side: 'forward', activeLayer: 5,
    titleVi: 'WLC đẩy cấu hình, AP vào trạng thái RUN',
    tables: apState('Run'),
    explanationVi: 'Configuration Status Request/Response và Configuration Update: WLC gửi SSID, VLAN, bảo mật, kênh, công suất. Xong thì AP vào trạng thái Run và bắt đầu phát Beacon. Sau đó hai bên trao Echo Request/Response định kỳ (mặc định 30 giây) để biết đối phương còn sống; mất liên lạc thì AP tìm WLC dự phòng.',
    lesson: LESSON });

  // ===== Đường hầm dữ liệu =====
  const inner = [
    { proto: 'snap', fields: { etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: STA.ip, dst: '8.8.8.8', ttl: 128, id: 0x1234, protocol: 1 } },
    { proto: 'icmp', fields: { type: 8, code: 0, identifier: 1, seq: 1, data: pingData() } },
  ];
  const air = sim.frame([{ proto: 'wlan', fields: { kind: 'data', toDS: true, addr1: AP.bssid, addr2: STA.mac, addr3: SW.mac, seq: 7 } }, ...inner]);
  sim.emit({ kind: 'transit', fromDevice: 'sta', toDevice: 'ap', side: 'encap', activeLayer: 2,
    titleVi: 'Laptop gửi ping trong khung 802.11 tới AP', packet: air,
    explanationVi: 'Laptop đã kết nối vào SSID do WLC cấu hình (các bước như s50). Khung dữ liệu đi tới AP như bình thường. (Khung trên sóng không có trong file .pcap của kịch bản này, vì gói được bắt ở cổng switch.)',
    lesson: LESSON });

  const tun = viaAp(true, { srcPort: 5265, dstPort: 5247 }, [
    { proto: 'capwap', fields: { data: true } },
    { proto: 'wlan', fields: { kind: 'data', toDS: true, addr1: AP.bssid, addr2: STA.mac, addr3: SW.mac, seq: 7 } },
    ...inner,
  ]);
  sim.capture(tun, 'CAPWAP Data: khung 802.11 trong đường hầm');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'wlc', side: 'encap', activeLayer: 5,
    titleVi: 'AP bọc nguyên khung 802.11 vào CAPWAP Data (UDP 5247)', packet: tun,
    decision: {
      question: 'Chế độ mặc định (central switching): gói ping của laptop ra mạng dây ở đâu?',
      options: ['Ngay tại AP, ra cổng switch nối AP', 'Tại WLC: WLC gỡ đường hầm rồi đưa gói vào VLAN của SSID', 'Tại laptop', 'Tại DHCP server'],
      correct: 1,
      explainVi: 'Với central switching, mọi dữ liệu Wi-Fi về WLC rồi mới ra mạng. FlexConnect (local switching) thì AP tự đưa gói ra VLAN tại chỗ, hợp với chi nhánh xa WLC.',
    },
    explanationVi: 'Lớp ngoài: Ethernet + IP (AP → WLC) + UDP 5247 + header CAPWAP 8 byte với cờ T = 1. Lớp trong: nguyên khung 802.11 của laptop, rồi SNAP, IP, ICMP. Nhìn cây trường sẽ thấy hai tầng IP lồng nhau. Lớp vỏ thêm khoảng 50 byte nên đường từ AP tới WLC cần MTU đủ lớn, nếu không gói bị chia mảnh. Khác kênh điều khiển, kênh dữ liệu này mặc định KHÔNG bọc DTLS; cần thì bật thêm trên WLC.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'wlc', side: 'decap', activeLayer: 3,
    titleVi: 'WLC gỡ đường hầm, chuyển khung 802.11 thành Ethernet vào VLAN 50',
    tables: { list: { title: 'Ai làm việc gì (Split MAC)', cols: ['Việc', 'AP', 'WLC'], rows: [['Beacon, Probe Response, ACK', '✓', ''], ['Mã hoá/giải mã khung sóng', '✓', ''], ['Association, xác thực, roaming', '', '✓'], ['Chọn kênh, công suất (RRM)', '', '✓'], ['Đưa dữ liệu ra VLAN (central switching)', '', '✓']] } },
    explanationVi: 'WLC làm cầu nối giống AP ở s50: đổi khung 802.11 thành Ethernet và đưa vào VLAN của SSID, rồi gói đi tới gateway như mọi gói khác. Lợi ích của mô hình WLC: cấu hình một chỗ cho hàng trăm AP, roaming giữa các AP không đổi IP, và chính sách bảo mật tập trung.',
    lesson: LESSON });

  return sim.result();
}
