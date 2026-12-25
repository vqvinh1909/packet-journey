// scenarios/s59-cdp-lldp.js
// Kịch bản 59 (Switching/Quản trị): vẽ sơ đồ mạng không cần tài liệu nhờ CDP (Cisco) và LLDP (chuẩn IEEE).
// CDP: khung 802.3 + LLC/SNAP OUI Cisco; LLDP: Ethernet II 0x88cc. TLV và checksum thật.

import { Sim } from '../engine/simulate.js';

const SW1 = { mac: '00:1a:2b:59:00:01', gi1: '00:1a:2b:59:01:01', ip: '10.0.99.2' };
const AP = { mac: '00:1a:2b:59:ac:01', ip: '10.0.99.31' };

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-02_Switching/Bai-07_Gioi-thieu-va-cau-hinh-Switch-Cisco.md',
  label: 'Bài 07 — Cấu hình switch Cisco',
};

export const meta = {
  id: 's59-cdp-lldp',
  titleVi: '🧭 CDP và LLDP: thiết bị tự giới thiệu với hàng xóm',
  titleEn: 'CDP and LLDP neighbor discovery',
  descriptionVi: 'Switch gửi CDP cho router, AP hãng khác gửi LLDP cho switch. Đọc từng TLV để biết hàng xóm là ai, nối bằng cổng nào, IP quản trị là gì; và vì sao nên tắt ở cổng người dùng.',
  difficulty: 1,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 260',
    ports: false,
    devices: [
      { id: 'r1', type: 'router', name: 'R1', x: 160, y: 130, lines: ['ISR4331', 'Gi0/0/1'] },
      { id: 'sw1', type: 'switch', name: 'SW1', x: 500, y: 130, lines: ['C9200-24P', SW1.ip] },
      { id: 'ap', type: 'host', icon: 'ap', name: 'AP hãng khác', x: 840, y: 130, color: '#6b4fa0', lines: ['chỉ nói LLDP', AP.ip] },
    ],
    links: [{ id: 'l1', a: 'r1', b: 'sw1', labelMid: 'Gi0/0/1 ↔ Gi1/0/1' }, { id: 'l2', a: 'sw1', b: 'ap', labelMid: 'Gi1/0/24 ↔ eth0' }],
  };
  const sim = new Sim(topology);

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 2,
    titleVi: 'Nhận mạng mới, không có sơ đồ: hỏi các thiết bị',
    explanationVi: 'Mỗi thiết bị định kỳ gửi một khung nhỏ ra mọi cổng, kể "tôi là ai, cổng này của tôi tên gì, IP quản trị là gì". Khung chỉ đi đúng một chặng: hàng xóm đọc rồi giữ lại, không chuyển tiếp. Ghép thông tin của từng thiết bị là ra sơ đồ.',
    lesson: LESSON });

  const c = sim.frame([
    { proto: 'ethernet', fields: { dst: '01:00:0c:cc:cc:cc', src: SW1.gi1, mode: '802.3' } },
    { proto: 'snap', fields: { oui: 'cisco' } },
    { proto: 'cdp', fields: { device: 'SW1.corp.local', ip: SW1.ip, port: 'GigabitEthernet1/0/1', caps: ['Switch', 'IGMP'], version: 'Cisco IOS XE Software, Version 17.09.04a', platform: 'cisco C9200-24P', vlan: 1 } },
  ]);
  sim.capture(c, 'CDP từ SW1');
  sim.emit({ kind: 'transit', fromDevice: 'sw1', toDevice: 'r1', side: 'encap', activeLayer: 2,
    titleVi: 'SW1 gửi CDP: tên, IP, cổng của nó, dòng máy, phiên bản IOS', packet: c,
    explanationVi: 'CDP dùng khung 802.3 (trường thứ 3 là độ dài) với LLC/SNAP: OUI 00:00:0c của Cisco, PID 0x2000 = CDP. Đích 01:00:0c:cc:cc:cc là multicast mà switch Cisco không chuyển tiếp. Gửi mỗi 60 giây, giữ 180 giây. Mở từng TLV ở cây trường để đọc.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'decap', activeLayer: 2,
    titleVi: 'R1: `show cdp neighbors` ra ngay một dòng sơ đồ',
    tables: { list: { title: 'show cdp neighbors', cols: ['Device ID', 'Local Intrfce', 'Holdtme', 'Capability', 'Platform', 'Port ID'], rows: [['SW1.corp.local', 'Gig 0/0/1', '172', 'S I', 'C9200-24P', 'Gig 1/0/1']] } },
    decision: {
      question: 'Cột "Port ID" Gig 1/0/1 là cổng của ai?',
      options: ['Cổng của R1', 'Cổng của SW1 (bên gửi)', 'Cổng ảo', 'VLAN 1'],
      correct: 1,
      explainVi: 'Local Intrfce là cổng của mình; Port ID là cổng ở đầu bên kia, lấy từ TLV Port ID trong khung CDP. Hai cột ghép lại thành một dây trên sơ đồ.',
    },
    explanationVi: '`show cdp neighbors detail` cho thêm IP quản trị và phiên bản IOS: đủ để SSH sang thiết bị kế tiếp và lần tiếp cả mạng.',
    lesson: LESSON });

  const l = sim.frame([
    { proto: 'ethernet', fields: { dst: '01:80:c2:00:00:0e', src: AP.mac, etherType: 0x88cc } },
    { proto: 'lldp', fields: { chassis: AP.mac, port: 'eth0', portDesc: 'Uplink PoE', name: 'AP-Tang3-01', caps: ['Bridge', 'Station'], ip: AP.ip, ifIndex: 1 } },
  ]);
  sim.capture(l, 'LLDP từ AP');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sw1', side: 'encap', activeLayer: 2,
    titleVi: 'AP hãng khác không biết CDP: nó gửi LLDP', packet: l,
    decision: {
      question: 'SW1 chạy CDP mặc định nhưng `show cdp neighbors` không thấy AP. Vì sao?',
      options: ['Cáp hỏng', 'AP chỉ nói LLDP; phải bật `lldp run` trên SW1', 'AP chưa có IP', 'Sai VLAN'],
      correct: 1,
      explainVi: 'CDP là của riêng Cisco. Thiết bị hãng khác (AP, điện thoại IP, server) dùng LLDP. Switch Cisco thường tắt LLDP mặc định nên phải bật `lldp run`.',
    },
    explanationVi: 'LLDP là chuẩn IEEE 802.1AB, EtherType 0x88cc, đích 01:80:c2:00:00:0e. Nội dung giống CDP (tên, cổng, khả năng, IP quản trị) nhưng mỗi TLV có header 2 byte: 7 bit loại + 9 bit độ dài. Gửi mỗi 30 giây, giữ 120 giây.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'sw1', side: 'inspect', activeLayer: 2,
    titleVi: 'Tắt ở nơi không cần: CDP/LLDP cũng kể chuyện cho kẻ lạ',
    tables: { list: { title: 'CDP và LLDP', cols: ['', 'CDP', 'LLDP'], rows: [['Chuẩn', 'Cisco', 'IEEE 802.1AB'], ['Đóng gói', '802.3 + SNAP, 01:00:0c:cc:cc:cc', 'EtherType 0x88cc, 01:80:c2:00:00:0e'], ['Gửi / giữ', '60 s / 180 s', '30 s / 120 s'], ['Bật mặc định trên Cisco', 'có', 'không (`lldp run`)'], ['Tắt trên một cổng', '`no cdp enable`', '`no lldp transmit` / `no lldp receive`']] } },
    decision: {
      question: 'Cổng nào nên tắt CDP và LLDP?',
      options: ['Cổng nối giữa hai switch', 'Cổng nối điện thoại IP', 'Cổng ra Internet và cổng người dùng không cần', 'Không cổng nào'],
      correct: 2,
      explainVi: 'Ai cắm máy vào cổng đều đọc được dòng máy, phiên bản IOS (để tra lỗ hổng), IP quản trị. Giữ CDP/LLDP ở cổng nối thiết bị mạng và điện thoại IP (dùng để báo voice VLAN, PoE).',
    },
    explanationVi: 'Bảng so sánh bên cạnh. Điện thoại IP và AP dùng LLDP-MED/CDP để xin voice VLAN và mức điện PoE, nên đừng tắt ở các cổng đó.',
    lesson: LESSON });

  return sim.result();
}
