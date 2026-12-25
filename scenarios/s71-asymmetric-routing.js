// scenarios/s71-asymmetric-routing.js
// Kịch bản 71 (Sự cố): đường đi qua firewall A, đường về qua firewall B. Route hai chiều đều đúng mà TCP không mở được.
// Đơn giản hoá: hai firewall độc lập, không đồng bộ phiên; core và firewall có giảm TTL.

import { story, tbl, ask, cut, good, ipLayers, tcp } from './_fault.js';
import { meta as fwm } from './s65-stateful-firewall.js';

const PC = { mac: '00:1a:2b:71:00:10', ip: '10.10.0.10' };
const CORE = { mac: '00:1a:2b:71:00:c0' };
const FA = { mac: '00:1a:2b:71:00:a1', out: '00:1a:2b:71:00:a2' };
const FB = { mac: '00:1a:2b:71:00:b1' };
const SV = { mac: '00:1a:2b:71:00:80', ip: '10.90.0.80' };
const P = 50710;

export const meta = {
  id: 's71-asymmetric-routing',
  titleVi: '🔀 Sự cố: đường về khác đường đi, firewall bỏ gói',
  titleEn: 'Asymmetric routing',
  descriptionVi: 'Vừa lắp thêm firewall thứ hai thì ứng dụng không kết nối được, dù bảng định tuyến hai phía đều đúng. Bắt gói ở cả hai firewall để thấy mỗi máy chỉ gặp một nửa cuộc nói chuyện.',
  difficulty: 4,
  lesson: fwm.lesson,
};

export function build() {
  const s = story({
    viewBox: '0 0 1000 340',
    devices: [
      { id: 'pc', type: 'host', name: 'PC', x: 100, y: 170, lines: [PC.ip] },
      { id: 'core', type: 'switch', name: 'Core L3', x: 310, y: 170, lines: ['tới 10.90.0.0/24', 'qua Firewall A'] },
      { id: 'fa', type: 'router', icon: 'fw', name: 'Firewall A', x: 570, y: 70, lines: ['đang dùng'] },
      { id: 'fb', type: 'router', icon: 'fw', name: 'Firewall B', x: 570, y: 260, lines: ['mới lắp'] },
      { id: 'sv', type: 'host', icon: 'server', name: 'Server', x: 860, y: 170, lines: [SV.ip, 'gateway: Firewall B'] },
    ],
    links: [{ id: 'l0', a: 'pc', b: 'core' }, { id: 'a1', a: 'core', b: 'fa' }, { id: 'a2', a: 'fa', b: 'sv' }, { id: 'b1', a: 'core', b: 'fb' }, { id: 'b2', a: 'fb', b: 'sv' }],
  }, meta.lesson);
  let id = 0x7100;
  const seg = (hop, back, flags, seq, ack, ttl, same) => ipLayers(hop, back ? SV.ip : PC.ip, back ? PC.ip : SV.ip, 6, back ? tcp(443, P, flags, seq, ack) : tcp(P, 443, flags, seq, ack), { ttl, id: same ? id : ++id, flagsDF: true }); // same: vẫn gói đó ở chặng sau, IP ID không đổi
  const conn = (a, b) => tbl('Bảng phiên của hai firewall', ['Firewall', 'Phiên', 'Gói đã thấy'], [['A', a ? `${PC.ip}:${P} → ${SV.ip}:443` : '(trống)', a || '-'], ['B', b === 'ok' ? 'có' : '(trống)', b || '-']]);

  s.at('core', 'Triệu chứng: route đúng cả hai phía mà không kết nối được',
    'Core có route tới mạng server qua Firewall A. Server có gateway là Firewall B, vì người lắp nghĩ dùng cái mới. Cả hai đường đều tới nơi. Nhìn bảng định tuyến thì không có gì sai.', { tables: conn() });

  s.go('pc', 'core', 'PC gửi SYN', seg([PC.mac, CORE.mac], 0, 'S', 1000, 0, 128), 'Core tra bảng định tuyến và đưa gói sang Firewall A.', { l: 4, tables: conn() });
  s.go('core', 'fa', 'Firewall A cho qua và ghi phiên', seg([CORE.mac, FA.mac], 0, 'S', 1000, 0, 127, true), 'Chính sách cho phép TCP 443. Firewall A ghi phiên mới và chờ SYN-ACK quay lại qua chính nó.', { l: 4, tables: conn('SYN') });
  s.go('fa', 'sv', 'SYN tới server', seg([FA.out, SV.mac], 0, 'S', 1000, 0, 126, true), 'Chiều đi hoàn toàn bình thường. Server mở cổng 443 nên trả lời ngay.', {
    l: 4, tables: conn('SYN'),
    decision: ask('Server gửi SYN-ACK về cho PC. Gói đi đường nào?', 'Theo gateway của server, tức Firewall B', ['Quay lại đúng đường cũ qua Firewall A', 'Gửi cả hai đường', 'Server hỏi PC trước'], 'IP không nhớ đường đi. Mỗi máy chỉ tra bảng định tuyến của mình, nên chiều về có thể khác chiều đi.', 0) });

  s.go('sv', 'fb', 'SYN-ACK đi vào Firewall B: bị bỏ', seg([SV.mac, FB.mac], 1, 'SA', 9000, 1001, 64),
    'Firewall B chưa từng thấy SYN của kết nối này, nên SYN-ACK là gói lạ. Nó bỏ gói và ghi log, trên ASA là "Deny TCP (no connection) ... flags SYN ACK". Người chỉ nhìn log của Firewall A sẽ không thấy lỗi nào.', {
      l: 4, overlay: cut(['b2', 'không có phiên: bỏ']), tables: conn('SYN', 'SYN-ACK (bỏ)') });

  s.go('pc', 'fa', 'PC chờ rồi gửi lại SYN', seg([CORE.mac, FA.mac], 0, 'S', 1000, 0, 127),
    'Sau khoảng 1 giây, rồi 3 giây, 7 giây. Ứng dụng báo "connection timed out". Đây là khác biệt với "connection refused": refused nghĩa là có RST trả về, timed out nghĩa là không có gì trả về.', {
      l: 4, overlay: cut(['b2', 'chiều về bị bỏ']), tables: conn('SYN, SYN gửi lại', 'SYN-ACK (bỏ)') });

  s.at('fb', 'Bằng chứng: bắt gói ở cả hai firewall',
    'Trên A chỉ có SYN, trên B chỉ có SYN-ACK. Đó là dấu hiệu chắc chắn của đường đi không đối xứng. Lệnh dùng: "capture" trên ASA, "diagnose sniffer packet" trên FortiGate, "show conn" và "packet-tracer" để xem lý do bỏ gói. Traceroute từ một phía không đủ, phải chạy từ cả hai phía.', {
      l: 4, tables: tbl('Bắt gói cổng 443', ['Nơi bắt', 'Thấy', 'Không thấy'], [['Firewall A', 'SYN', 'SYN-ACK'], ['Firewall B', 'SYN-ACK', 'SYN']]),
      decision: ask('Cách sửa nào đúng gốc?', 'Cho hai chiều đi cùng một firewall, hoặc ghép hai máy thành cụm có đồng bộ phiên', ['Tắt kiểm tra trạng thái trên Firewall B', 'Mở mọi cổng trên cả hai', 'Khởi động lại server'], 'Tắt kiểm tra trạng thái thì chạy được, nhưng firewall chỉ còn là bộ lọc gói và gói giả cũng lọt qua.', 2) });

  s.go('sv', 'fa', 'Sửa gateway của server về Firewall A: SYN-ACK khớp phiên', seg([SV.mac, FA.out], 1, 'SA', 9000, 1001, 64),
    'Nếu muốn dùng cả hai firewall thì ghép HA (active/standby) với một IP ảo làm gateway, và bật đồng bộ phiên. Khi đó máy nào nhận chiều về cũng biết phiên.', { l: 4, overlay: good(['a2', 'đi và về cùng đường']), tables: conn('SYN, SYN-ACK') });
  s.go('pc', 'sv', 'ACK: kết nối mở xong', seg([PC.mac, CORE.mac], 0, 'A', 1001, 9001, 128),
    'Cùng lỗi này hay gặp với hai đường Internet, ECMP đi qua firewall, và server có hai card mạng. Mỗi khi "ping được một chiều" hoặc "firewall báo no connection", hãy vẽ đường đi và đường về ra giấy trước.', { l: 4, overlay: good(['a1', ''], ['a2', '']), tables: conn('SYN, SYN-ACK, ACK') });
  return s.end();
}
