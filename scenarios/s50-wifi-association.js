// scenarios/s50-wifi-association.js
// Kịch bản 50 (Wi-Fi): máy tính kết nối vào một mạng Wi-Fi mở rồi xin IP.
// Beacon → Probe → Authentication (Open System) → Association → DHCP chạy trong khung 802.11 dữ liệu.
// Dùng mạng khách KHÔNG mã hoá để đọc được từng lớp; mạng có mật khẩu thêm bắt tay 4 bước (xem s51).
// File .pcap chỉ chứa khung trên sóng (linktype 105); khung Ethernet phía sau AP chỉ hiện trong timeline.

import { Sim } from '../engine/simulate.js';

const BC = 'ff:ff:ff:ff:ff:ff';
const STA = { mac: '00:1a:2b:00:00:51' };
const AP = { bssid: '00:1a:2b:aa:00:01' };
const R1 = { mac: '00:1a:2b:00:00:01', ip: '192.168.50.1' };
const SSID = 'Guest-WiFi', CH = 6, XID = [0x5e, 0x11, 0xa0, 0x07], NEW_IP = '192.168.50.23';

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-05_Remote-Access-va-Wireless/Bai-24_Wireless-LAN.md',
  label: 'Bài 24 — Wireless LAN',
};

export const meta = {
  id: 's50-wifi-association',
  titleVi: '📶 Wi-Fi: kết nối vào AP (Beacon, Probe, Association)',
  titleEn: 'Wi-Fi: joining an access point',
  descriptionVi: 'Laptop tìm mạng, xác thực Open System, kết nối vào AP rồi xin IP. Xem khung 802.11 có 3 địa chỉ và cách AP đổi sang Ethernet.',
  difficulty: 2,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 260',
    ports: false,
    devices: [
      { id: 'sta', type: 'host', name: 'Laptop', x: 130, y: 130, color: '#2c5f8a', lines: [STA.mac] },
      { id: 'ap', type: 'switch', icon: 'ap', name: 'AP', x: 420, y: 130, lines: [`SSID ${SSID}`, `kênh ${CH}`] },
      { id: 'sw', type: 'switch', name: 'SW1', x: 650, y: 130, lines: ['VLAN 50 (khách)'] },
      { id: 'r1', type: 'router', name: 'R1', x: 880, y: 130, lines: [R1.ip, 'DHCP server'] },
    ],
    links: [{ id: 'l1', a: 'sta', b: 'ap', wifi: true, labelMid: '802.11' }, { id: 'l2', a: 'ap', b: 'sw' }, { id: 'l3', a: 'sw', b: 'r1' }],
  };
  const sim = new Sim(topology);
  sim.linktype = 105;
  let seq = 0;
  const mgmt = (f) => sim.frame([{ proto: 'wlan', fields: { seq: ++seq, ...f } }]);
  const dhcpLayers = (f) => [
    { proto: 'ipv4', fields: { src: f.srcIp, dst: f.dstIp, ttl: f.ttl ?? 64, id: f.ipId, protocol: 17 } },
    { proto: 'udp', fields: { srcPort: f.server ? 67 : 68, dstPort: f.server ? 68 : 67 } },
    { proto: 'dhcp', fields: { op: f.server ? 2 : 1, xid: XID, flags: 0, yiaddr: f.yiaddr, chaddr: STA.mac, options: f.options } },
  ];
  const assoc = (state) => ({ list: { title: 'Bảng máy trạm của AP', cols: ['MAC', 'Trạng thái'], rows: [[STA.mac, state]] } });

  // ===== Tìm mạng =====
  const beacon = mgmt({ kind: 'beacon', addr1: BC, addr2: AP.bssid, addr3: AP.bssid, ssid: SSID, channel: CH });
  sim.capture(beacon, 'Beacon');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sta', side: 'encap', activeLayer: 2,
    titleVi: 'AP phát Beacon khoảng 10 lần mỗi giây', packet: beacon,
    explanationVi: `Beacon báo cho mọi máy quanh đây: có mạng "${SSID}" ở kênh ${CH}, hỗ trợ các tốc độ này. Đây là khung quản lý (type 0), không chở dữ liệu người dùng. Capability không bật bit Privacy: mạng mở, không mã hoá.`,
    lesson: LESSON });

  const probeReq = mgmt({ kind: 'probeReq', addr1: BC, addr2: STA.mac, addr3: BC, ssid: '' });
  sim.capture(probeReq, 'Probe Request');
  sim.emit({ kind: 'transit', fromDevice: 'sta', toDevice: 'ap', side: 'encap', activeLayer: 2,
    titleVi: 'Laptop chủ động hỏi: có mạng nào quanh đây?', packet: probeReq,
    explanationVi: 'Ngoài nghe Beacon (quét bị động), laptop còn gửi Probe Request trên từng kênh (quét chủ động) để tìm nhanh hơn. SSID để trống nghĩa là hỏi mọi mạng. Máy từng kết nối mạng ẩn thì phải gửi kèm tên mạng, nên ẩn SSID không giấu được tên.',
    lesson: LESSON });

  const probeResp = mgmt({ kind: 'probeResp', addr1: STA.mac, addr2: AP.bssid, addr3: AP.bssid, ssid: SSID, channel: CH });
  sim.capture(probeResp, 'Probe Response');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sta', side: 'encap', activeLayer: 2,
    titleVi: 'AP trả lời Probe Response (gửi riêng cho laptop)', packet: probeResp,
    explanationVi: 'Nội dung gần giống Beacon nhưng gửi thẳng tới MAC của laptop. Từ các Beacon và Probe Response, laptop chọn AP có tín hiệu mạnh nhất trong danh sách mạng đã lưu hoặc mạng người dùng chọn.',
    lesson: LESSON });

  // ===== Xác thực và kết nối =====
  const auth1 = mgmt({ kind: 'auth', addr1: AP.bssid, addr2: STA.mac, addr3: AP.bssid, authSeq: 1 });
  sim.capture(auth1, 'Authentication (1)');
  sim.emit({ kind: 'transit', fromDevice: 'sta', toDevice: 'ap', side: 'encap', activeLayer: 2,
    titleVi: 'Laptop gửi Authentication (Open System)', packet: auth1,
    decision: {
      question: 'Mạng dùng Open System Authentication. AP kiểm tra gì ở bước này?',
      options: ['Kiểm tra mật khẩu Wi-Fi', 'Không kiểm tra gì: ai gửi cũng được chấp nhận', 'Kiểm tra chứng chỉ của laptop', 'Hỏi RADIUS server'],
      correct: 1,
      explainVi: 'Open System chỉ là thủ tục còn sót lại từ chuẩn cũ. Với WPA2, mật khẩu được kiểm ở bắt tay 4 bước sau Association; với WPA3, bước này thay bằng SAE.',
    },
    explanationVi: 'Đây là bước "xác thực" của 802.11 gốc. Thực chất chỉ là chào hỏi: Algorithm 0 = Open System.',
    lesson: LESSON });

  const auth2 = mgmt({ kind: 'auth', addr1: STA.mac, addr2: AP.bssid, addr3: AP.bssid, authSeq: 2 });
  sim.capture(auth2, 'Authentication (2)');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sta', side: 'encap', activeLayer: 2,
    titleVi: 'AP trả Authentication thành công', packet: auth2, tables: assoc('Authenticated'),
    explanationVi: 'Status 0 = thành công. Laptop đã "xác thực" nhưng chưa được gửi dữ liệu: còn phải Association.',
    lesson: LESSON });

  const aReq = mgmt({ kind: 'assocReq', addr1: AP.bssid, addr2: STA.mac, addr3: AP.bssid, ssid: SSID });
  sim.capture(aReq, 'Association Request');
  sim.emit({ kind: 'transit', fromDevice: 'sta', toDevice: 'ap', side: 'encap', activeLayer: 2,
    titleVi: 'Laptop xin kết nối: Association Request', packet: aReq,
    explanationVi: 'Laptop nói rõ muốn vào mạng nào, hỗ trợ tốc độ nào, và sẽ ngủ tiết kiệm pin bao lâu (Listen Interval). AP có thể từ chối nếu quá tải hoặc tốc độ không khớp.',
    lesson: LESSON });

  const aResp = mgmt({ kind: 'assocResp', addr1: STA.mac, addr2: AP.bssid, addr3: AP.bssid, aid: 1 });
  sim.capture(aResp, 'Association Response');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sta', side: 'encap', activeLayer: 2,
    titleVi: 'AP chấp nhận, cấp Association ID = 1', packet: aResp, tables: assoc('Associated, AID 1'),
    explanationVi: 'Từ đây laptop đã "cắm dây ảo" vào AP. AP ghi MAC laptop vào bảng máy trạm để biết khung gửi tới MAC này phải phát ra sóng. Mạng mở nên gửi dữ liệu được ngay; mạng WPA2 thì còn bắt tay 4 bước (kịch bản s51).',
    lesson: LESSON });

  // ===== Xin IP: DHCP trong khung 802.11 =====
  const discOpts = [
    { code: 53, data: [1], desc: 'DHCP DISCOVER.' },
    { code: 55, data: [1, 3, 6], desc: 'Xin subnet mask, gateway, DNS.' },
  ];
  const discAir = sim.frame([
    { proto: 'wlan', fields: { kind: 'data', toDS: true, addr1: AP.bssid, addr2: STA.mac, addr3: BC, seq: ++seq } },
    { proto: 'snap', fields: { etherType: 0x0800 } },
    ...dhcpLayers({ srcIp: '0.0.0.0', dstIp: '255.255.255.255', ipId: 0x51, options: discOpts }),
  ]);
  sim.capture(discAir, 'DHCP DISCOVER (trên sóng)');
  sim.emit({ kind: 'transit', fromDevice: 'sta', toDevice: 'ap', side: 'encap', activeLayer: 2,
    titleVi: 'DHCP DISCOVER đi trên sóng trong khung Data (ToDS)', packet: discAir,
    decision: {
      question: 'Khung Data có ToDS = 1 gửi broadcast. Địa chỉ 1 (người nhận trên sóng) là ai?',
      options: ['ff:ff:ff:ff:ff:ff', 'BSSID của AP', 'MAC của R1', 'MAC của SW1'],
      correct: 1,
      explainVi: 'Trên sóng, máy trạm chỉ nói chuyện với AP, nên địa chỉ 1 luôn là AP. Đích thật (broadcast) nằm ở địa chỉ 3 để AP biết chuyển đi đâu.',
    },
    explanationVi: 'Khung dữ liệu 802.11 có 3 địa chỉ: 1 = AP nhận trên sóng, 2 = laptop gửi, 3 = đích cuối (broadcast). Sau header là 8 byte LLC/SNAP mang EtherType 0x0800, rồi mới tới IP. Mạng mở: ai bắt sóng cũng đọc được gói này.',
    lesson: LESSON });

  const discWire = sim.frame([
    { proto: 'ethernet', fields: { dst: BC, src: STA.mac, etherType: 0x0800 } },
    ...dhcpLayers({ srcIp: '0.0.0.0', dstIp: '255.255.255.255', ipId: 0x51, options: discOpts }),
  ]);
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'r1', side: 'forward', activeLayer: 2,
    titleVi: 'AP đổi khung 802.11 thành Ethernet, gửi lên mạng dây', packet: discWire,
    explanationVi: 'AP làm cầu nối (bridge): MAC đích lấy từ địa chỉ 3, MAC nguồn lấy từ địa chỉ 2 (vẫn là MAC laptop, không phải MAC của AP), EtherType lấy từ SNAP. Phần IP và DHCP giữ nguyên. Switch flood broadcast trong VLAN 50 và R1 nhận được. (Khung này nằm trên dây nên không có trong file .pcap của sóng.)',
    lesson: LESSON });

  // ===== OFFER quay lại =====
  const offOpts = [
    { code: 53, data: [2], desc: 'DHCP OFFER.' },
    { code: 54, data: [192, 168, 50, 1], desc: 'IP của DHCP server.' },
    { code: 51, data: [0, 0, 0x0e, 0x10], desc: 'Thuê 3600 giây: mạng khách nên cho thuê ngắn.' },
    { code: 1, data: [255, 255, 255, 0], desc: 'Subnet mask /24.' },
    { code: 3, data: [192, 168, 50, 1], desc: 'Gateway.' },
  ];
  const off = { srcIp: R1.ip, dstIp: NEW_IP, ipId: 0x52, server: true, yiaddr: NEW_IP, options: offOpts };
  const offWire = sim.frame([{ proto: 'ethernet', fields: { dst: STA.mac, src: R1.mac, etherType: 0x0800 } }, ...dhcpLayers(off)]);
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'ap', side: 'encap', activeLayer: 3,
    titleVi: `R1 gửi OFFER (đề nghị ${NEW_IP}) về MAC laptop`, packet: offWire,
    explanationVi: 'Cờ broadcast trong DISCOVER = 0 nên R1 gửi OFFER unicast tới MAC của laptop. Switch đã học MAC laptop ở cổng nối AP (từ khung DISCOVER), nên chỉ gửi ra cổng đó.',
    lesson: LESSON });

  const offAir = sim.frame([
    { proto: 'wlan', fields: { kind: 'data', fromDS: true, addr1: STA.mac, addr2: AP.bssid, addr3: R1.mac, seq: ++seq } },
    { proto: 'snap', fields: { etherType: 0x0800 } },
    ...dhcpLayers(off),
  ]);
  sim.capture(offAir, 'DHCP OFFER (trên sóng)');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sta', side: 'decap', activeLayer: 2,
    titleVi: 'AP phát OFFER lên sóng trong khung Data (FromDS)', packet: offAir,
    explanationVi: 'Chiều ngược lại dùng cờ FromDS: địa chỉ 1 = laptop nhận, địa chỉ 2 = AP phát, địa chỉ 3 = R1 (người gửi gốc ở mạng dây). Laptop nhận khung, bỏ header 802.11 và SNAP, đọc gói DHCP như trên mạng dây.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'sta', side: 'decap', activeLayer: 3,
    titleVi: `REQUEST và ACK đi cùng đường → laptop có IP ${NEW_IP}`,
    tables: { list: { title: 'Laptop sau khi kết nối', cols: ['Mục', 'Giá trị'], rows: [['SSID', SSID], ['AP (BSSID)', AP.bssid], ['IP', `${NEW_IP}/24`], ['Gateway', R1.ip], ['Mã hoá', 'không có (mạng mở)']] } },
    explanationVi: 'REQUEST và ACK lặp lại đúng hai chặng trên (sóng 802.11 ↔ dây Ethernet). Tóm tắt: Wi-Fi chỉ thay tầng 2; từ tầng 3 trở lên y như mạng dây. Lưu ý bảo mật: mạng mở không mã hoá, mọi gói đều đọc được. Mạng khách nên bật OWE (Enhanced Open) hoặc WPA2/WPA3 và cách ly máy khách với nhau.',
    lesson: LESSON });

  return sim.result();
}
