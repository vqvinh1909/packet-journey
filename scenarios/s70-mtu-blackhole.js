// scenarios/s70-mtu-blackhole.js
// Kịch bản 70 (Sự cố): ping được mà web treo. Gói lớn không chui lọt đường hầm GRE, còn ICMP báo lỗi thì bị firewall chặn.
// Đơn giản hoá: server gửi từng đoạn một, hầm GRE không mã hoá, GRE không có key nên thêm đúng 24 byte.

import { story, tbl, ask, cut, good, ipLayers, tcp } from './_fault.js';
import { echoFrame, pingData, ICMP_TYPE } from './_common.js';
import { meta as frag } from './s16-fragmentation.js';

const PC = { mac: '00:1a:2b:70:00:10', ip: '10.1.1.10' };
const R1 = { mac: '00:1a:2b:70:00:a1', wan: '00:1a:2b:70:00:b1', ip: '203.0.113.1' };
const R2 = { mac: '00:1a:2b:70:00:a2', wan: '00:1a:2b:70:00:b2', lan: '10.2.0.1', ip: '198.51.100.2' };
const FW = { mac: '00:1a:2b:70:00:f1', srv: '00:1a:2b:70:00:f2' };
const SV = { mac: '00:1a:2b:70:00:80', ip: '10.9.9.80' };
const P = 50700, MTU = 1476;

export const meta = {
  id: 's70-mtu-blackhole',
  titleVi: '🕳️ Sự cố: ping được mà web quay mãi (MTU, hố đen PMTUD)',
  titleEn: 'MTU black hole',
  descriptionVi: 'Chi nhánh vào web trụ sở qua đường hầm GRE. Ping tốt, kết nối mở được, nhưng trang không bao giờ hiện. Tìm gói bị mất, đo MTU thật và sửa bằng MSS.',
  difficulty: 4,
  lesson: frag.lesson,
};

export function build() {
  const s = story({
    devices: [
      { id: 'pc', type: 'host', name: 'PC chi nhánh', x: 90, y: 150, lines: [PC.ip] },
      { id: 'r1', type: 'router', name: 'R1', x: 290, y: 150, lines: ['đầu hầm GRE'] },
      { id: 'r2', type: 'router', name: 'R2', x: 530, y: 150, lines: ['đầu hầm GRE'] },
      { id: 'fw', type: 'router', icon: 'fw', name: 'Firewall', x: 720, y: 150, lines: ['chặn mọi ICMP', 'từ R2'] },
      { id: 'sv', type: 'host', icon: 'server', name: 'Web server', x: 910, y: 150, lines: [SV.ip] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'r1' }, { id: 'tun', a: 'r1', b: 'r2', labelMid: `GRE, MTU ${MTU}` }, { id: 'l3', a: 'r2', b: 'fw' }, { id: 'l4', a: 'fw', b: 'sv' }],
  }, meta.lesson);
  let id = 0x7000;
  const up = (rest, ttl = 128, hop = [PC.mac, R1.mac]) => ipLayers(hop, PC.ip, SV.ip, 6, rest, { ttl, id: ++id, flagsDF: true });
  const down = (rest, ttl = 64, hop = [SV.mac, FW.srv]) => ipLayers(hop, SV.ip, PC.ip, 6, rest, { ttl, id: ++id, flagsDF: true });
  const seen = (...rows) => tbl('Đã thử', ['Phép thử', 'Kết quả'], rows);
  const T = [['ping thường (60 byte)', 'được'], ['mở trang web', 'kết nối rồi treo']];

  s.at('pc', 'Người dùng báo: "mạng vẫn có mà web nội bộ không vào được"',
    'Đây là kiểu báo lỗi dễ bị trả lời sai. Người dùng ping được, nên nhiều người kết luận mạng tốt và đẩy việc sang bên ứng dụng. Hãy xem gói nào qua được và gói nào không.', { tables: seen(...T) });

  s.go('pc', 'sv', 'Ping 32 byte: tới nơi',
    echoFrame({ ethDst: R1.mac, ethSrc: PC.mac, srcIp: PC.ip, dstIp: SV.ip, ttl: 128, ipId: ++id, identifier: 1, seq: 1, type: ICMP_TYPE.ECHO_REQUEST, data: pingData(32) }),
    'Gói IP chỉ dài 60 byte. Nó chứng minh định tuyến hai chiều đúng, nhưng không nói gì về gói lớn. Firewall có luật riêng cho phép ping, nên ping qua được dù ICMP từ R2 bị chặn.', { tables: seen(...T) });

  s.go('pc', 'sv', 'TCP bắt tay: SYN báo MSS 1460', up(tcp(P, 443, 'S', 1000, 0, { mss: 1460 })),
    'PC tính MSS theo cổng Ethernet của mình: 1500 − 20 (IP) − 20 (TCP) = 1460. PC không biết giữa đường có đoạn hẹp hơn. SYN, SYN-ACK, ACK đều nhỏ nên bắt tay xong bình thường.', { l: 4, tables: seen(...T) });

  const big = down(tcp(443, P, 'PA', 8001, 1101, { len: 1460, desc: 'Phần đầu trang web.' }));
  s.go('sv', 'r2', 'Server gửi đoạn đầy 1460 byte, cờ DF = 1', big,
    'Gói IP dài 1500 byte. Cờ DF (Don\'t Fragment) được bật vì hệ điều hành dùng PMTUD: gửi to trước, ai không chở nổi thì báo lại.', {
      l: 4, tables: seen(...T),
      decision: ask(`R2 phải đưa gói 1500 byte này vào hầm có MTU ${MTU}. Nó làm gì?`, 'Bỏ gói và báo server bằng ICMP', ['Cắt đôi gói rồi gửi', 'Nén gói lại', 'Gửi nguyên, đầu kia tự xử lý'],
        'DF = 1 nên không được cắt. R2 bỏ gói và gửi ICMP type 3 code 4, kèm MTU mà nó chở được.', 2) });

  id--; // cùng gói đó khi tới R2, IP ID không đổi
  const at2 = s.frame(down(tcp(443, P, 'PA', 8001, 1101, { len: 1460, desc: 'Phần đầu trang web.' }), 63, [FW.mac, R2.mac]));
  s.go('r2', 'fw', `R2 báo "cần cắt nhỏ, MTU ${MTU}" nhưng firewall chặn`,
    ipLayers([R2.mac, FW.mac], R2.lan, SV.ip, 1, [{ proto: 'icmp', fields: { type: ICMP_TYPE.DEST_UNREACHABLE, code: 4, identifier: 0, seq: MTU, data: [...at2.bytes.slice(14, 42)] } }], { ttl: 255, id: ++id }),
    'Đây là gói quan trọng nhất của cả vụ này, và nó không tới được server. Ai đó đã "chặn hết ICMP cho an toàn". ICMP không chỉ có ping: type 3 code 4 là thứ giúp TCP chạy qua đường hẹp.', {
      overlay: cut(['l3', 'ICMP bị chặn'], ['tun', 'gói lớn bị bỏ']), tables: seen(...T, ['ICMP type 3 code 4', 'bị firewall bỏ']) });

  s.go('sv', 'r2', 'Server không biết gì: gửi lại đúng gói cũ, đúng cỡ cũ', down(tcp(443, P, 'PA', 8001, 1101, { len: 1460, desc: 'Gửi lại, giống hệt lần trước.' })),
    'Cùng số thứ tự 8001, cùng 1460 byte, nên lại bị bỏ. Khoảng cách giữa các lần gửi lại tăng dần rồi kết nối hết giờ. Người ta gọi đây là hố đen: gói mất mà không ai báo. Trong Wireshark bạn thấy một dãy TCP Retransmission cùng số thứ tự.', {
      l: 4, overlay: cut(['tun', 'gói lớn bị bỏ']),
      decision: ask('Triệu chứng nào gợi ý lỗi MTU rõ nhất?', 'Gói nhỏ qua, gói lớn không: ping được, đăng nhập được, tải dữ liệu thì treo', ['Mất kết nối hoàn toàn', 'Chậm đều với mọi thứ', 'Chỉ hỏng vào giờ cao điểm'], 'SSH đăng nhập được nhưng gõ lệnh in nhiều dòng thì đứng, web hiện tiêu đề rồi quay mãi: đều cùng một kiểu.', 0) });

  s.go('pc', 'r1', 'Đo MTU thật: ping -f -l 1472 không qua',
    ipLayers([PC.mac, R1.mac], PC.ip, SV.ip, 1, [{ proto: 'icmp', fields: { type: 8, code: 0, identifier: 1, seq: 9, data: pingData(1472) } }], { ttl: 128, id: ++id, flagsDF: true }),
    `Trên Windows: "ping -f -l 1472 ${SV.ip}" (-f là cấm cắt, -l là số byte dữ liệu). 1472 + 8 (ICMP) + 20 (IP) = 1500. Giảm dần tới 1448 thì qua: 1448 + 28 = ${MTU}. Trên Linux dùng "ping -M do -s 1448 ${SV.ip}". Phải ping đúng máy đang bị lỗi: ping một địa chỉ khác có thể đi đường khác, không qua đường hầm. Con số này chính là MTU của đường đi. Phía PC không bị firewall chặn ICMP, nên PC đọc được lời báo "Packet needs to be fragmented but DF set".`, {
      overlay: cut(['tun', 'quá MTU']), tables: seen(['ping -f -l 1472', 'không qua (1500 byte)'], ['ping -f -l 1449', 'không qua (1477 byte)'], ['ping -f -l 1448', `qua (${MTU} byte)`]) });

  s.at('r1', 'Sửa: R1 và R2 hạ MSS trong gói SYN đi qua',
    `Trên cổng tunnel của cả hai router: "ip mtu ${MTU}" và "ip tcp adjust-mss ${MTU - 40}". Router sửa trường MSS trong SYN đi qua nó, nên hai đầu tự gửi đoạn vừa hầm. Đồng thời sửa firewall: cho phép ICMP type 3 code 4 (và "packet too big" của ICMPv6). Đừng tắt DF ở server để né.`, {
      l: 4, decision: ask(`MTU của hầm là ${MTU}. MSS đúng là bao nhiêu?`, String(MTU - 40), [String(MTU), '1460', String(MTU - 24)], `MSS chỉ tính dữ liệu TCP: ${MTU} − 20 (IP) − 20 (TCP) = ${MTU - 40}.`, 3) });

  s.go('r1', 'sv', `SYN mới tới server với MSS ${MTU - 40}`, up(tcp(P + 1, 443, 'S', 3000, 0, { mss: MTU - 40 }), 126, [FW.srv, SV.mac]),
    'PC vẫn ghi 1460, R1 đổi thành 1436 trên đường đi và tính lại checksum. Server đọc MSS này rồi tự giới hạn cỡ đoạn.', { l: 4 });

  const inner = down(tcp(443, P + 1, 'PA', 9001, 3101, { len: MTU - 40, desc: 'Phần đầu trang web.' }), 62).slice(1);
  s.go('r2', 'r1', 'Đoạn 1436 byte chui vừa hầm, web hiện ra',
    ipLayers([R2.wan, R1.wan], R2.ip, R1.ip, 47, [{ proto: 'gre', fields: { ptype: 0x0800 } }, ...inner], { ttl: 255, id: ++id }),
    `Gói trong dài ${MTU} byte, thêm 20 byte IP ngoài và 4 byte GRE là vừa đúng 1500. Bật IPsec trên hầm thì còn ít hơn nữa (thường đặt MSS khoảng 1360). PPPoE có MTU 1492 cũng gặp đúng lỗi này.`, {
      overlay: good(['tun', 'vừa đủ 1500']), tables: seen(['ping -f -l 1448', 'qua'], ['mở trang web', 'được']) });
  return s.end();
}
