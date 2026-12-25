// scenarios/s77-rogue-ra.js
// Kịch bản 77 (Sự cố): một máy trong LAN phát Router Advertisement, mọi PC nhận thêm gateway IPv6 sai. IPv4 vẫn bình thường.

import { story, tbl, ask, cut, good } from './_fault.js';
import { meta as slaac } from './s28-slaac-dhcpv6.js';

const PC = { mac: '00:1a:2b:77:00:10', ll: 'fe80::21a:2bff:fe77:10' };
const R1 = { mac: '00:1a:2b:77:00:01', ll: 'fe80::1' };
const BAD = { mac: '00:1a:2b:77:00:66', ll: 'fe80::21a:2bff:fe77:66' };
const ALL = ['33:33:00:00:00:01', 'ff02::1'];
const WEB = '2001:db8:ffff::80';

export const meta = {
  id: 's77-rogue-ra',
  titleVi: '📢 Sự cố: router IPv6 lạ, một số trang web chậm bất thường',
  titleEn: 'Rogue router advertisement',
  descriptionVi: 'Ping IPv4 tốt, nhưng vài trang web lớn mở rất chậm. Một laptop bật chia sẻ mạng đang tự xưng là router IPv6. Tìm nó qua gói RA và chặn bằng RA Guard.',
  difficulty: 3,
  lesson: slaac.lesson,
};

export function build() {
  const s = story({
    viewBox: '0 0 1000 340',
    devices: [
      { id: 'pc', type: 'host', name: 'PC', x: 140, y: 170, lines: ['IPv4 và IPv6'] },
      { id: 'sw', type: 'switch', name: 'SW1', x: 480, y: 170, lines: ['VLAN 10'] },
      { id: 'r1', type: 'router', name: 'R1', x: 830, y: 70, lines: [R1.ll, 'router thật'] },
      { id: 'bad', type: 'host', name: 'Laptop bật chia sẻ mạng', x: 830, y: 260, color: '#a0433a', lines: ['tự phát RA'] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'sw' }, { id: 'l2', a: 'sw', b: 'r1' }, { id: 'l3', a: 'sw', b: 'bad' }],
  }, meta.lesson);
  const v6 = (from, dstMac, dst, fields, src = from.ll, hop = 255) => [
    { proto: 'ethernet', fields: { src: from.mac, dst: dstMac, etherType: 0x86dd } },
    { proto: 'ipv6', fields: { src, dst, nextHeader: 58, hopLimit: hop } },
    { proto: 'icmpv6', fields },
  ];
  const ra = (from, prefix) => v6(from, ALL[0], ALL[1], { type: 134, raCurHop: 64, raLifetime: 1800, prefix, prefixLen: 64 });
  const gw = (...rows) => tbl('IPv6 trên PC', ['Gateway mặc định', 'Prefix nhận được', 'Của ai'], rows);
  const GOOD = [R1.ll, '2001:db8:10::/64', 'R1'], ROGUE = [BAD.ll, '2001:db8:bad::/64', 'laptop (sai)'];

  s.go('r1', 'sw', 'R1 phát RA định kỳ: "tôi là router, prefix này"', ra(R1, '2001:db8:10::'),
    'Mọi máy trong VLAN nghe gói này (gửi tới ff02::1), tự ghép địa chỉ IPv6 và lấy địa chỉ link-local của R1 làm gateway. Không cần DHCP.', { tables: gw(GOOD), overlay: good(['l2', '']) });
  s.go('bad', 'sw', 'Laptop cũng phát RA, với prefix khác', ra(BAD, '2001:db8:bad::'),
    'Chủ laptop bật "chia sẻ kết nối" để dùng 4G, hoặc cài phần mềm VPN, máy ảo. Hệ điều hành tự làm router IPv6 mà người dùng không biết. Kẻ tấn công cũng dùng đúng cách này để đứng giữa.', {
      tables: gw(GOOD),
      decision: ask('PC nhận RA thứ hai thì làm gì?', 'Thêm gateway và địa chỉ mới, giữ cả hai', ['Bỏ qua vì đã có router', 'Hỏi người dùng', 'Tắt IPv6'], 'RA không có xác thực. PC tin mọi router trên đoạn mạng và có thể chọn bất kỳ cái nào.', 3) });
  s.go('pc', 'bad', 'PC gửi gói IPv6 ra Internet qua laptop', v6(PC, BAD.mac, WEB, { type: 128, code: 0, identifier: 0x77, seq: 1, data: [1, 2, 3, 4] }, '2001:db8:bad::10', 64),
    'MAC đích là của laptop. Laptop không có đường IPv6 thật nên gói mất. Trình duyệt thử IPv6 trước, chờ một lúc rồi mới chuyển sang IPv4 (cơ chế Happy Eyeballs). Vì vậy web vẫn mở nhưng chậm, và chỉ chậm với trang có IPv6.', { tables: gw(GOOD, ROGUE), overlay: cut(['l3', 'gói mất ở đây']) });

  s.at('pc', 'Bằng chứng: hai gateway IPv6',
    '"ipconfig" hiện hai dòng Default Gateway bắt đầu bằng fe80. "ping -4" tốt còn "ping -6" hỏng. Bắt gói với bộ lọc "icmpv6.type == 134" sẽ thấy hai nguồn RA khác nhau, từ đó lấy MAC của máy lạ.', {
      tables: gw(GOOD, ROGUE),
      decision: ask('Ping IPv4 tốt, web chậm. Phép thử nào khoanh vùng nhanh nhất?', 'So ping -4 và ping -6 tới cùng tên miền', ['Cài lại trình duyệt', 'Đổi dây mạng', 'Tăng băng thông Internet'], 'Tách được IPv4 và IPv6 là loại ngay một nửa khả năng.', 0) });
  s.at('sw', 'Tìm cổng rồi bật RA Guard',
    'Tra MAC …77:00:66 trong bảng MAC để ra cổng, cô lập máy đó. Sau đó chặn tận gốc: tạo "ipv6 nd raguard policy MAY-TRAM" với "device-role host", gắn vào mọi cổng người dùng; cổng nối R1 dùng "device-role router". Tắt hẳn IPv6 trên PC không phải cách sửa, vì Windows và nhiều dịch vụ vẫn cần nó.', {
      l: 2, tables: tbl('RA Guard trên switch', ['Cổng', 'Vai trò', 'RA đi vào'], [['nối R1', 'router', 'cho qua'], ['nối PC', 'host', 'bỏ'], ['nối laptop', 'host', 'bỏ']]) });
  s.go('bad', 'sw', 'Laptop phát RA nữa: switch bỏ ngay ở cổng', ra(BAD, '2001:db8:bad::'),
    'Gói không ra khỏi cổng của laptop. Đây là anh em của DHCP snooping bên IPv4: chỉ cổng tin cậy mới được phát thông tin mạng.', { l: 2, overlay: cut(['l3', 'RA Guard chặn']), tables: gw(GOOD, [BAD.ll, '2001:db8:bad::/64', 'hết hạn sau 1800 giây']) });
  s.go('pc', 'r1', 'PC chỉ còn một gateway, IPv6 thông', v6(PC, R1.mac, WEB, { type: 128, code: 0, identifier: 0x77, seq: 2, data: [1, 2, 3, 4] }, '2001:db8:10::10', 64),
    'Thông tin sai trên PC tự hết hạn theo Router Lifetime, hoặc tắt bật card mạng để xoá ngay. Bài học: mạng "chỉ dùng IPv4" vẫn có IPv6 chạy ngầm trên mọi máy, nên vẫn phải bảo vệ.', { tables: gw(GOOD), overlay: good(['l1', ''], ['l2', '']) });
  return s.end();
}
