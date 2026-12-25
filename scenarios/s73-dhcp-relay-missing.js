// scenarios/s73-dhcp-relay-missing.js
// Kịch bản 73 (Sự cố): VLAN mới không xin được IP vì thiếu DHCP relay; sau đó xem relay chuyển DISCOVER thành unicast.
// Đơn giản hoá: vẽ DISCOVER và OFFER; REQUEST và ACK đi y như vậy nên chỉ kể lại.

import { story, tbl, ask, cut, good, ipLayers, udp } from './_fault.js';
import { BROADCAST_MAC } from './_common.js';
import { DHCP_MSG } from '../protocols/dhcp.js';
import { meta as dora } from './s09-dhcp-dora.js';

const PC = { mac: '00:1a:2b:73:00:20' };
const R1 = { mac: '00:1a:2b:73:00:a1', srv: '00:1a:2b:73:00:a2', ip: '10.20.0.1', sip: '10.10.0.1' };
const SV = { mac: '00:1a:2b:73:00:05', ip: '10.10.0.5' };
const LEASE = '10.20.0.101';

export const meta = {
  id: 's73-dhcp-relay-missing',
  titleVi: '📭 Sự cố: VLAN mới không xin được IP (thiếu DHCP relay)',
  titleEn: 'Missing DHCP relay',
  descriptionVi: 'DHCP server vẫn chạy tốt cho VLAN 10, nhưng máy ở VLAN 20 mới tạo toàn nhận 169.254.x.x. Tìm chỗ DISCOVER dừng lại, thêm relay và đọc trường giaddr.',
  difficulty: 2,
  lesson: dora.lesson,
};

export function build() {
  const s = story({
    devices: [
      { id: 'pc', type: 'host', name: 'PC (VLAN 20)', x: 140, y: 150, lines: ['chưa có IP'] },
      { id: 'r1', type: 'router', name: 'R1', x: 500, y: 150, lines: [`VLAN 20: ${R1.ip}`, `VLAN 10: ${R1.sip}`] },
      { id: 'sv', type: 'host', icon: 'server', name: 'DHCP server', x: 860, y: 150, lines: [SV.ip, 'VLAN 10'] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'r1', labelMid: 'VLAN 20' }, { id: 'l2', a: 'r1', b: 'sv', labelMid: 'VLAN 10' }],
  }, meta.lesson);
  let id = 0x7300;
  const list = { code: 55, data: [1, 3, 6, 51], desc: 'Danh sách thứ muốn xin: mask, router, DNS, thời hạn.' };
  const offerOpts = [{ code: 53, data: [DHCP_MSG.OFFER] }, { code: 54, data: [10, 10, 0, 5], display: SV.ip }, { code: 51, data: [0, 1, 0x51, 0x80], display: '86400 giây' }, { code: 1, data: [255, 255, 255, 0], display: '255.255.255.0' }, { code: 3, data: [10, 20, 0, 1], display: R1.ip }];
  const dhcp = (hop, src, dst, sp, dp, f, ttl = 64) => ipLayers(hop, src, dst, 17, udp(sp, dp, { proto: 'dhcp', fields: { xid: 0x73a10020, flags: 0x8000, chaddr: PC.mac, ...f } }), { ttl, id: ++id });
  const discover = (xid) => dhcp([PC.mac, BROADCAST_MAC], '0.0.0.0', '255.255.255.255', 68, 67, { op: 1, xid, options: [{ code: 53, data: [DHCP_MSG.DISCOVER] }, list] }, 128);
  const look = (...rows) => tbl('Đã kiểm', ['Việc', 'Kết quả'], rows);

  s.at('pc', 'Triệu chứng: cả VLAN 20 nhận 169.254.x.x',
    '169.254.0.0/16 (APIPA) là địa chỉ máy tự đặt khi không ai trả lời DHCP. Nó cho biết ngay: dây và cổng còn sống, nhưng DHCP không thông. Máy ở VLAN 10 vẫn nhận IP bình thường, vậy server không hỏng.', {
      tables: look(['Máy VLAN 10', 'có IP'], ['Máy VLAN 20', '169.254.x.x']) });

  s.go('pc', 'r1', 'DISCOVER là broadcast, dừng lại ở router', discover(0x73a10020),
    'Nguồn 0.0.0.0, đích 255.255.255.255. Switch flood gói này trong VLAN 20. R1 nhận được nhưng không chuyển sang VLAN khác, vì router không chuyển tiếp broadcast. Server ở VLAN 10 không hề biết có người hỏi.', {
      l: 7, overlay: cut(['l2', 'broadcast không qua']),
      decision: ask('Bắt gói trên DHCP server sẽ thấy gì?', 'Không thấy gói nào từ VLAN 20', ['DISCOVER và server từ chối', 'OFFER bị mất trên đường về', 'NAK liên tục'], 'Biết gói dừng ở đâu thì khỏi mất công sửa server. Nếu server có nhận DISCOVER mà không trả lời, lúc đó mới xem scope.', 2) });

  s.go('pc', 'r1', 'PC hỏi lại vài lần rồi tự đặt 169.254.x.x', discover(0x73a10020),
    'Mỗi lần chờ lâu hơn: khoảng 4, 8, 16 giây. Hết lượt thì Windows tự đặt APIPA và vẫn âm thầm hỏi lại mỗi 5 phút. Đừng đặt IP tĩnh để chữa cháy, lỗi sẽ bị che đi.', { l: 7, overlay: cut(['l2', 'broadcast không qua']) });

  s.at('r1', 'Kiểm trên R1: cổng VLAN 20 thiếu ip helper-address',
    '"show running-config interface" của VLAN 10 và VLAN 20 đặt cạnh nhau là thấy ngay. Hoặc "show ip interface": dòng "Helper address is not set". Sửa: vào cổng VLAN 20, gõ "ip helper-address 10.10.0.5".', {
      tables: look(['Cổng VLAN 20', 'up, có IP 10.20.0.1'], ['ip helper-address', 'KHÔNG có'], ['Ping R1 tới server', 'được']),
      decision: ask('Lệnh ip helper-address đặt ở cổng nào?', 'Cổng nhận broadcast của máy khách (VLAN 20)', ['Cổng phía DHCP server', 'Cả hai cổng', 'Trên switch access'], 'Relay phải nghe được broadcast, nên đặt ở cổng gateway của VLAN có máy khách.', 0) });

  s.go('r1', 'sv', 'R1 làm relay: gửi unicast, ghi giaddr = 10.20.0.1',
    dhcp([R1.srv, SV.mac], R1.ip, SV.ip, 67, 67, { op: 1, xid: 0x73a10021, hops: 1, giaddr: R1.ip, options: [{ code: 53, data: [DHCP_MSG.DISCOVER] }, list] }, 255),
    'Gói đổi từ broadcast thành unicast tới 10.10.0.5. Trường Hops tăng lên 1 và giaddr mang IP cổng VLAN 20. Mở cây trường để xem.', {
      l: 7, overlay: good(['l2', 'unicast']),
      decision: ask('Server có hai scope: 10.10.0.0/24 và 10.20.0.0/24. Nó chọn scope nào?', 'Scope 10.20.0.0/24, theo giaddr', ['Scope 10.10.0.0/24, vì gói tới từ VLAN 10', 'Scope còn nhiều IP nhất', 'Hỏi lại PC'], 'giaddr cho biết máy khách đang ở mạng nào. Không có scope khớp thì server im lặng, và triệu chứng lại giống hệt lúc đầu.', 3) });

  s.go('sv', 'r1', 'OFFER gửi về giaddr, không gửi thẳng cho PC',
    dhcp([SV.mac, R1.srv], SV.ip, R1.ip, 67, 67, { op: 2, xid: 0x73a10021, hops: 1, giaddr: R1.ip, yiaddr: LEASE, options: offerOpts }),
    'Cả hai đầu dùng cổng 67. Server phải có đường về 10.20.0.1: nếu server thiếu route hoặc sai gateway thì OFFER mất ở đây. Đây là bẫy thứ hai hay gặp sau khi đã thêm relay.', { l: 7 });
  s.go('r1', 'pc', 'R1 phát OFFER vào VLAN 20',
    dhcp([R1.mac, BROADCAST_MAC], R1.ip, '255.255.255.255', 67, 68, { op: 2, xid: 0x73a10021, hops: 1, giaddr: R1.ip, yiaddr: LEASE, options: offerOpts }, 255),
    'PC đặt cờ broadcast nên R1 phát cho cả VLAN. REQUEST và ACK sau đó cũng đi qua relay như vậy.', { l: 7, overlay: good(['l1', ''], ['l2', '']) });
  s.at('pc', 'Xong: PC nhận 10.20.0.101',
    'Trình tự kiểm khi máy không có IP: cổng đúng VLAN chưa, có DHCP snooping chặn không, relay có trên gateway chưa, server có scope cho mạng đó không, scope còn IP không, server có đường về không. Lệnh: "show ip dhcp binding", "show ip dhcp pool", "debug ip dhcp server packet".', {
      tables: look(['Máy VLAN 20', LEASE], ['Gateway', R1.ip], ['Thời hạn', '1 ngày']) });
  return s.end();
}
