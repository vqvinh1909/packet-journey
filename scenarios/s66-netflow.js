// scenarios/s66-netflow.js
// Kịch bản 66 (Quản trị): NetFlow. Đường WAN nghẽn, tìm máy nào đang dùng hết băng thông.
// Đơn giản hoá: hai luồng hết hạn ở hai lúc khác nhau nhưng gộp chung một gói NetFlow; bỏ bước bắt tay TCP.

import { Sim } from '../engine/simulate.js';

const A = { mac: '00:1a:2b:66:00:10', ip: '10.1.1.10' };
const B = { mac: '00:1a:2b:66:00:20', ip: '10.1.1.20' };
const R = { lan: '00:1a:2b:66:00:a0', mgmt: '00:1a:2b:66:00:a2', ip: '10.1.9.1' };
const COL = { mac: '00:1a:2b:66:00:90', ip: '10.1.9.9' };
const CLOUD = '198.51.100.50', DNS = '8.8.8.8';
const PKTS = 225000, IP_LEN = 1500; // 60 giây: 225000 × 1500 × 8 / 60 = 45 Mbps

const LESSON = { path: '../CCNP/Module-01_ENCOR/Bai-13_NetFlow-SPAN-IPSLA.md', label: 'Bài 13 ENCOR — NetFlow, SPAN, IP SLA' };

export const meta = {
  id: 's66-netflow',
  titleVi: '📊 NetFlow: ai đang dùng hết băng thông?',
  titleEn: 'NetFlow: who is using the bandwidth',
  descriptionVi: 'Đường Internet 50 Mbps bị đầy. Router gom gói thành luồng theo 7 trường khoá, đếm số gói và số byte, rồi gửi bảng thống kê về máy thu thập để tìm ra thủ phạm.',
  difficulty: 3,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 300',
    devices: [
      { id: 'a', type: 'host', name: 'PC-A', x: 110, y: 60, lines: [A.ip] },
      { id: 'b', type: 'host', name: 'PC-B', x: 110, y: 220, lines: [B.ip] },
      { id: 'sw', type: 'switch', name: 'SW1', x: 350, y: 140 },
      { id: 'r1', type: 'router', name: 'R1', x: 600, y: 140, lines: ['bật NetFlow'] },
      { id: 'net', type: 'cloud', name: 'Internet', x: 880, y: 60, lines: ['đường WAN 50 Mbps'] },
      { id: 'col', type: 'host', icon: 'server', name: 'Collector', x: 880, y: 220, lines: [COL.ip, 'UDP 2055'] },
    ],
    links: [
      { id: 'la', a: 'a', b: 'sw', bp: 'Fa0/1' },
      { id: 'lb', a: 'b', b: 'sw', bp: 'Fa0/2' },
      { id: 'lr', a: 'sw', b: 'r1', ap: 'Gi0/1', bp: 'Gi0/0' },
      { id: 'lw', a: 'r1', b: 'net', ap: 'Gi0/1' },
      { id: 'lc', a: 'r1', b: 'col', ap: 'Gi0/2' },
    ],
  };
  const sim = new Sim(topology);
  const l2 = (dst, src) => ({ proto: 'ethernet', fields: { dst, src, etherType: 0x0800 } });
  const upload = (n) => sim.frame([l2(R.lan, A.mac),
    { proto: 'ipv4', fields: { src: A.ip, dst: CLOUD, ttl: 128, id: 0x6600 + n, protocol: 6, flagsDF: true } },
    { proto: 'tcp', fields: { srcPort: 50443, dstPort: 443, seq: 1001 + n * 1460, ack: 5001, flags: { ack: true } } },
    { proto: 'raw', fields: { data: new Array(IP_LEN - 40).fill(0x5a), desc: 'Dữ liệu sao lưu, đã mã hoá TLS.' } }]);
  const cache = (rows) => ({ list: { title: 'Bộ nhớ luồng của R1', cols: ['Nguồn', 'Đích', 'Giao thức', 'Vào cổng', 'Số gói', 'Số byte'], rows } });
  const ra = (p) => [`${A.ip}:50443`, `${CLOUD}:443`, 'TCP', 'Gi0/0', p, p * IP_LEN];

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 3,
    titleVi: 'Mạng chậm: SNMP báo đường WAN đầy 90%',
    explanationVi: 'SNMP (kịch bản s55) đếm tổng số byte qua cổng, nên biết đường WAN đang đầy nhưng không biết ai gây ra. Bắt gói bằng Wireshark thì thấy hết nhưng quá nhiều dữ liệu để bật cả ngày. NetFlow nằm giữa: không lưu nội dung, chỉ ghi ai nói chuyện với ai, bao nhiêu gói, bao nhiêu byte.',
    lesson: LESSON });

  const p1 = upload(0);
  sim.capture(p1, 'PC-A → cloud, gói 1');
  sim.emit({ kind: 'transit', fromDevice: 'a', toDevice: 'r1', side: 'encap', activeLayer: 4,
    titleVi: `PC-A gửi dữ liệu lên ${CLOUD}:443`, packet: p1, tables: cache([]),
    explanationVi: 'NetFlow được bật chiều vào trên cổng LAN của R1: ip flow monitor WAN-MON input. Gói vẫn chuyển đi bình thường, R1 chỉ đọc thêm header.',
    lesson: LESSON });
  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 4,
    titleVi: 'Gói đầu tiên: R1 tạo một luồng mới', packet: p1, tables: cache([ra(1)]),
    explanationVi: 'Một luồng truyền thống gồm các gói giống nhau ở 7 trường: IP nguồn, IP đích, cổng nguồn, cổng đích, giao thức, ToS và cổng vào. Luồng chỉ có MỘT chiều, nên chiều trả lời là một luồng khác.',
    lesson: LESSON });

  const p2 = upload(1);
  sim.capture(p2, 'PC-A → cloud, gói 2');
  sim.emit({ kind: 'transit', fromDevice: 'a', toDevice: 'r1', side: 'encap', activeLayer: 4,
    titleVi: 'Gói thứ hai của cùng kết nối', packet: p2, tables: cache([ra(1)]),
    decision: {
      question: 'Gói này giống gói trước cả 7 trường, chỉ khác số thứ tự TCP. R1 ghi thế nào?',
      options: ['Tạo luồng thứ hai', 'Lưu bản sao của gói', 'Gửi ngay về collector', 'Cộng thêm vào số gói và số byte của luồng cũ'],
      correct: 3,
      explainVi: 'Số thứ tự TCP không nằm trong khoá. Nhờ gom như vậy, hàng trăm nghìn gói chỉ còn một dòng trong bộ nhớ.',
    },
    explanationVi: `Sau 60 giây, dòng này có ${PKTS} gói × ${IP_LEN} byte = ${PKTS * IP_LEN} byte, tức khoảng 45 Mbps.`,
    lesson: LESSON });

  const q = sim.frame([l2(R.lan, B.mac),
    { proto: 'ipv4', fields: { src: B.ip, dst: DNS, ttl: 128, id: 0x6680, protocol: 17 } },
    { proto: 'udp', fields: { srcPort: 53011, dstPort: 53 } },
    { proto: 'dns', fields: { id: 0x66b0, response: false, qname: 'example.com', qtype: 1 } }]);
  const qLen = q.bytes.length - 14;
  const rb = [`${B.ip}:53011`, `${DNS}:53`, 'UDP', 'Gi0/0', 1, qLen];
  sim.capture(q, 'PC-B hỏi DNS');
  sim.emit({ kind: 'transit', fromDevice: 'b', toDevice: 'r1', side: 'encap', activeLayer: 4,
    titleVi: 'PC-B hỏi DNS: khác khoá nên là luồng mới', packet: q, tables: cache([ra(PKTS), rb]),
    explanationVi: 'IP nguồn, IP đích, cổng và giao thức đều khác. Luồng này chỉ có đúng một gói.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 7,
    titleVi: 'Khi nào một luồng được xuất ra?', tables: cache([ra(PKTS), rb]),
    explanationVi: 'Có ba trường hợp chính: im lặng quá inactive timeout (mặc định 15 giây), kéo dài quá active timeout (mặc định 30 phút), hoặc TCP kết thúc bằng FIN hay RST. ' +
      'Nên giảm active timeout xuống 60 giây: cache timeout active 60. Nếu để 30 phút, một lần tải dài chỉ hiện lên biểu đồ sau nửa tiếng và thành một cột cao giả.',
    lesson: LESSON });

  const nf = sim.frame([l2(COL.mac, R.mgmt),
    { proto: 'ipv4', fields: { src: R.ip, dst: COL.ip, ttl: 255, id: 0x66f0, protocol: 17 } },
    { proto: 'udp', fields: { srcPort: 51966, dstPort: 2055 } },
    { proto: 'netflow', fields: { uptime: 3661000, time: Date.UTC(2026, 11, 24, 2, 0, 0) / 1000, seq: 412, source: 1, flows: [
      { src: A.ip, dst: CLOUD, sport: 50443, dport: 443, proto: 6, input: 1, pkts: PKTS, bytes: PKTS * IP_LEN, first: 3600000, last: 3660000 },
      { src: B.ip, dst: DNS, sport: 53011, dport: 53, proto: 17, input: 1, pkts: 1, bytes: qLen, first: 3612000, last: 3612000 },
    ] } }]);
  sim.capture(nf, 'NetFlow v9: mẫu + 2 luồng');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'col', side: 'encap', activeLayer: 7,
    titleVi: 'R1 gửi NetFlow v9 về collector', packet: nf, tables: cache([]),
    decision: {
      question: 'Trong gói NetFlow này có gì?',
      options: ['Bản sao đầy đủ của 225001 gói', 'Mẫu mô tả trường, và mỗi luồng một bản ghi', 'Chỉ có tổng số byte của cổng', 'Nội dung file PC-A đang gửi'],
      correct: 1,
      explainVi: 'Mẫu (template) cho biết bản ghi gồm những trường nào, theo thứ tự nào. Mỗi luồng ở đây chỉ tốn 32 byte dù đại diện cho hàng trăm nghìn gói.',
    },
    explanationVi: 'NetFlow chạy trên UDP nên có thể mất gói, collector phát hiện nhờ số Sequence nhảy cóc. Router gửi lại mẫu theo chu kỳ, vì vậy collector vừa khởi động có thể phải chờ một lúc mới đọc được dữ liệu.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'col', side: 'decap', activeLayer: 7,
    titleVi: 'Collector xếp hạng: PC-A chiếm gần hết đường WAN',
    tables: { list: { title: 'Top talkers trong 60 giây', cols: ['Máy', 'Ứng dụng', 'Dung lượng', 'Tốc độ', 'So với 50 Mbps'], rows: [[A.ip, `TCP 443 tới ${CLOUD}`, '337,5 MB', '45 Mbps', '90%'], [B.ip, 'UDP 53 (DNS)', `${qLen} byte`, '≈ 0', '≈ 0%']] } },
    explanationVi: 'PC-A đang tải bản sao lưu lên cloud trong giờ làm việc. Cách xử lý: dời lịch sao lưu sang ban đêm, hoặc dùng QoS giới hạn tốc độ. NetFlow cũng giúp phát hiện bất thường, như một máy tự nhiên gửi hàng GB ra nước ngoài lúc 2 giờ sáng. ' +
      'Xem ngay trên router, không cần collector: show flow monitor WAN-MON cache. Các chuẩn họ hàng: IPFIX là bản chuẩn mở, sFlow thì lấy mẫu ngẫu nhiên một phần gói.',
    lesson: LESSON });

  return sim.result();
}
