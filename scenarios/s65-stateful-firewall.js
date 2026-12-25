// scenarios/s65-stateful-firewall.js
// Kịch bản 65 (Bảo mật): firewall có trạng thái. Chiều về được cho qua nhờ bảng phiên, gói lạ bị bỏ dù có cờ ACK.
// Đơn giản hoá: LAN dùng dải public để khỏi lẫn với NAT (xem s11, s64); firewall chạy chế độ định tuyến nên giảm TTL.

import { Sim } from '../engine/simulate.js';

const PC = { mac: '00:1a:2b:65:00:10', ip: '203.0.113.10' };
const FI = { mac: '00:1a:2b:65:00:a0' };
const FO = { mac: '00:1a:2b:65:00:a1' };
const SV = { mac: '00:1a:2b:65:00:80', ip: '198.51.100.80' };
const BAD = { mac: '00:1a:2b:65:00:66', ip: '198.51.100.66' };
const P = 52000;

const LESSON = { path: '../Network security/Module-05_Firewall-VPN/Bai-27_Kien-truc-Perimeter-DMZ-Internal-Management.md', label: 'Bài 27 Security — Kiến trúc firewall' };

export const meta = {
  id: 's65-stateful-firewall',
  titleVi: '🧱 Firewall có trạng thái: vì sao chiều về tự được qua',
  titleEn: 'Stateful firewall',
  descriptionVi: 'Chính sách chỉ cho LAN đi ra và cấm mọi thứ đi vào, vậy trả lời của web vào bằng cách nào? Theo dõi bảng phiên từ SYN tới FIN, và xem hai gói của kẻ tấn công bị bỏ.',
  difficulty: 3,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 300',
    ports: false,
    devices: [
      { id: 'pc', type: 'host', name: 'PC', x: 130, y: 150, lines: [PC.ip, 'vùng inside'] },
      { id: 'fw', type: 'router', icon: 'fw', name: 'Firewall', x: 480, y: 150, lines: ['inside → outside: cho', 'outside → inside: cấm'] },
      { id: 'sv', type: 'host', icon: 'server', name: 'Web server', x: 850, y: 60, lines: [`${SV.ip}:443`] },
      { id: 'bad', type: 'host', name: 'Kẻ tấn công', x: 850, y: 220, color: '#a0433a', lines: [BAD.ip] },
    ],
    links: [
      { id: 'li', a: 'pc', b: 'fw', labelMid: 'inside' },
      { id: 'lo', a: 'fw', b: 'sv', labelMid: 'outside' },
      { id: 'lb', a: 'fw', b: 'bad' },
    ],
  };
  const sim = new Sim(topology);
  let id = 0x6500;
  const seg = (e, s, d, sport, dport, flags, seq, ack, ttl, same) => sim.frame([
    { proto: 'ethernet', fields: { dst: e[1].mac, src: e[0].mac, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: s.ip, dst: d.ip, ttl, id: same ? id : ++id, protocol: 6, flagsDF: true } },
    { proto: 'tcp', fields: { srcPort: sport, dstPort: dport, seq, ack, flags } },
  ]);
  const S = { syn: true }, A = { ack: true }, SA = { syn: true, ack: true }, FA = { fin: true, ack: true };
  const conn = (state, idle) => ({ list: { title: 'Bảng phiên của firewall', cols: ['Bên trong', 'Bên ngoài', 'Giao thức', 'Trạng thái', 'Hết hạn sau'], rows: state ? [[`${PC.ip}:${P}`, `${SV.ip}:443`, 'TCP', state, idle]] : [] } });
  const OPEN = conn('ESTABLISHED', '1 giờ không có gói');

  sim.emit({ kind: 'process', atDevice: 'fw', side: 'inspect', activeLayer: 4,
    titleVi: 'Chính sách chỉ có một chiều, bảng phiên đang trống', tables: conn(),
    explanationVi: 'Firewall chia mạng thành vùng. Ở đây có hai chính sách: inside → outside cho TCP 443; outside → inside cấm hết. Không có dòng nào cho phép trả lời đi vào. Bảng phiên là phần trí nhớ giúp firewall xử lý việc đó.',
    lesson: LESSON });

  const s1 = seg([PC, FI], PC, SV, P, 443, S, 1000, 0, 128);
  sim.capture(s1, 'SYN (trong)');
  sim.emit({ kind: 'transit', fromDevice: 'pc', toDevice: 'fw', side: 'encap', activeLayer: 4,
    titleVi: 'PC mở kết nối: SYN tới cổng 443', packet: s1, tables: conn(),
    explanationVi: 'Gói đầu của một kết nối luôn phải qua bước xét chính sách, vì trong bảng phiên chưa có gì khớp.',
    lesson: LESSON });

  const s2 = seg([FO, SV], PC, SV, P, 443, S, 1000, 0, 127, true);
  sim.capture(s2, 'SYN (ngoài)');
  sim.emit({ kind: 'transit', fromDevice: 'fw', toDevice: 'sv', side: 'forward', activeLayer: 4,
    titleVi: 'Chính sách cho phép: ghi phiên mới rồi chuyển đi', packet: s2, tables: conn('SYN_SENT', '30 giây'),
    explanationVi: 'Firewall ghi 5 thông tin: IP nguồn, IP đích, cổng nguồn, cổng đích, giao thức. Kết nối mới nửa chừng chỉ được giữ ngắn (ví dụ 30 giây trên Cisco ASA) để không đầy bảng khi bị SYN flood.',
    lesson: LESSON });

  const r1 = seg([SV, FO], SV, PC, 443, P, SA, 8000, 1001, 57);
  sim.capture(r1, 'SYN-ACK (ngoài)');
  sim.emit({ kind: 'transit', fromDevice: 'sv', toDevice: 'fw', side: 'encap', activeLayer: 4,
    titleVi: 'SYN-ACK tới từ vùng outside', packet: r1, tables: conn('SYN_SENT', '30 giây'),
    decision: {
      question: 'Chính sách outside → inside là cấm hết. Firewall làm gì với gói SYN-ACK này?',
      options: ['Bỏ, vì chính sách cấm', 'Hỏi PC có muốn nhận không', 'Cho qua mọi gói từ cổng 443', 'Cho qua, vì khớp phiên PC đã mở'],
      correct: 3,
      explainVi: 'Firewall tra bảng phiên TRƯỚC. Khớp phiên và đúng trình tự TCP thì cho qua, không xét chính sách nữa. Vì vậy không cần viết luật cho chiều về.',
    },
    explanationVi: 'Đảo nguồn và đích của gói này sẽ ra đúng phiên trong bảng. Cờ SYN + ACK cũng đúng là thứ đang chờ sau SYN.',
    lesson: LESSON });

  const r2 = seg([FI, PC], SV, PC, 443, P, SA, 8000, 1001, 56, true);
  sim.capture(r2, 'SYN-ACK (trong)');
  sim.emit({ kind: 'transit', fromDevice: 'fw', toDevice: 'pc', side: 'forward', activeLayer: 4,
    titleVi: 'Khớp phiên: cho vào mà không cần luật', packet: r2, tables: conn('SYN_RCVD', '30 giây'),
    explanationVi: 'Đây là điểm khác ACL thường. ACL xét từng gói riêng lẻ và không nhớ gì, nên muốn có chiều về phải viết thêm luật.',
    lesson: LESSON });

  const k = seg([PC, FI], PC, SV, P, 443, A, 1001, 8001, 128);
  sim.capture(k, 'ACK: mở xong');
  sim.emit({ kind: 'transit', fromDevice: 'pc', toDevice: 'fw', side: 'encap', activeLayer: 4,
    titleVi: 'ACK: phiên chuyển sang ESTABLISHED', packet: k, tables: OPEN,
    explanationVi: 'Từ đây hai chiều đi nhanh vì chỉ cần tra bảng phiên. Phiên im lặng quá lâu sẽ bị xoá (ASA mặc định 1 giờ với TCP). Ứng dụng giữ kết nối rồi im lặng cả ngày, như kết nối tới database, hay bị đứt vì lý do này; bật TCP keepalive để tránh.',
    lesson: LESSON });

  const x1 = seg([BAD, FO], BAD, PC, 40000, 3389, S, 9000, 0, 50);
  sim.capture(x1, 'SYN tới 3389 từ kẻ tấn công (bị bỏ)');
  sim.emit({ kind: 'transit', fromDevice: 'bad', toDevice: 'fw', side: 'encap', activeLayer: 4,
    titleVi: 'Kẻ tấn công gọi thẳng vào Remote Desktop: bị bỏ', packet: x1, tables: OPEN,
    overlay: { links: { lb: { cls: 'blocking', label: 'bị bỏ' } } },
    explanationVi: 'Không khớp phiên nào, nên firewall xét chính sách outside → inside: cấm. Firewall thường bỏ lặng lẽ (drop) để kẻ quét không biết có máy hay không; còn reject thì gửi lại RST.',
    lesson: LESSON });

  const x2 = seg([BAD, FO], BAD, PC, 443, P, A, 9100, 1001, 50);
  sim.capture(x2, 'ACK giả từ kẻ tấn công (bị bỏ)');
  sim.emit({ kind: 'transit', fromDevice: 'bad', toDevice: 'fw', side: 'encap', activeLayer: 4,
    titleVi: 'Gói ACK giả làm "trả lời": vẫn bị bỏ', packet: x2, tables: OPEN,
    overlay: { links: { lb: { cls: 'blocking', label: 'bị bỏ' } } },
    decision: {
      question: 'Gói có cờ ACK, cổng nguồn 443, trông như trả lời của web. Nó qua được loại nào?',
      options: ['Cả ACL "established" lẫn firewall có trạng thái', 'ACL "established" cho qua, firewall có trạng thái thì bỏ', 'Chỉ qua firewall có trạng thái', 'Không loại nào cho qua'],
      correct: 1,
      explainVi: 'ACL "permit tcp any eq 443 any established" chỉ nhìn cờ ACK hoặc RST nên bị lừa. Firewall có trạng thái thấy IP này không thuộc phiên nào nên bỏ.',
    },
    explanationVi: `Phiên trong bảng là với ${SV.ip}, còn gói này từ ${BAD.ip}. Sai một trong năm thông tin là không khớp. Firewall còn kiểm số thứ tự TCP, nên giả đúng IP của web server cũng khó lọt.`,
    lesson: LESSON });

  const f1 = seg([PC, FI], PC, SV, P, 443, FA, 1001, 8001, 128);
  const f2 = seg([FI, PC], SV, PC, 443, P, FA, 8001, 1002, 56);
  sim.capture(f1, 'FIN từ PC');
  sim.capture(f2, 'FIN + ACK từ server');
  sim.emit({ kind: 'transit', fromDevice: 'pc', toDevice: 'fw', side: 'encap', activeLayer: 4,
    titleVi: 'PC đóng kết nối: FIN', packet: f1, tables: conn('đang đóng', 'vài giây tới vài phút'),
    explanationVi: 'Firewall theo dõi cả lúc đóng. Thấy FIN hai chiều và ACK cuối, hoặc thấy RST, là xoá phiên.',
    lesson: LESSON });
  sim.emit({ kind: 'process', atDevice: 'fw', side: 'inspect', activeLayer: 4,
    titleVi: 'Phiên bị xoá, cửa chiều về đóng lại', tables: conn(),
    explanationVi: 'UDP và ping không có SYN hay FIN. Firewall tạo phiên tạm khi thấy gói đi ra và xoá sau một lúc im lặng (UDP thường 30 giây tới 2 phút). ' +
      'Lỗi hay gặp là định tuyến lệch: chiều đi qua firewall A, chiều về qua firewall B. B không có phiên nên bỏ gói, log ghi kiểu "no connection" hoặc "TCP not SYN". Hãy sửa đường đi cho đối xứng, đừng tắt kiểm tra trạng thái. ' +
      'Xem bảng phiên: show conn (ASA), diagnose sys session list (FortiGate), show session all (Palo Alto).',
    lesson: LESSON });

  return sim.result();
}
