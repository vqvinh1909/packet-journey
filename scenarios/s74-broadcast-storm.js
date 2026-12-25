// scenarios/s74-broadcast-storm.js
// Kịch bản 74 (Sự cố): nối vòng lớp 2 khi STP bị vô hiệu. Một khung broadcast chạy mãi và nhân lên.
// Đơn giản hoá: theo dõi một khung ARP; số liệu tải cổng chỉ để minh hoạ.

import { story, tbl, ask, cut } from './_fault.js';
import { arpFrame, ARP_OP, BROADCAST_MAC } from './_common.js';
import { meta as stp } from './s05-stp-root-election.js';

const PC = { mac: '00:1a:2b:74:00:10', ip: '192.168.10.10' };

export const meta = {
  id: 's74-broadcast-storm',
  titleVi: '🌪️ Sự cố: cắm nhầm một sợi dây, cả tầng mất mạng (loop lớp 2)',
  titleEn: 'Layer 2 loop',
  descriptionVi: 'Ai đó cắm thêm một dây giữa hai switch, STP lại bị tắt trên cổng đó. Theo một khung ARP chạy vòng không dừng, đọc log MAC flapping và tìm đúng cổng để rút.',
  difficulty: 3,
  lesson: stp.lesson,
};

export function build() {
  const s = story({
    viewBox: '0 0 1000 360',
    devices: [
      { id: 'pc', type: 'host', name: 'PC', x: 120, y: 90, lines: [PC.ip] },
      { id: 's1', type: 'switch', name: 'SW1', x: 370, y: 90, lines: ['core'] },
      { id: 's2', type: 'switch', name: 'SW2', x: 830, y: 90, lines: ['tầng 2'] },
      { id: 's3', type: 'switch', name: 'SW3', x: 600, y: 290, lines: ['tầng 3'] },
    ],
    links: [{ id: 'lp', a: 'pc', b: 's1' }, { id: 'a', a: 's1', b: 's2' }, { id: 'b', a: 's2', b: 's3', labelMid: 'dây mới cắm' }, { id: 'c', a: 's3', b: 's1' }],
  }, meta.lesson);
  const arp = arpFrame({ op: ARP_OP.REQUEST, senderMac: PC.mac, senderIp: PC.ip, targetMac: '00:00:00:00:00:00', targetIp: '192.168.10.1', ethDst: BROADCAST_MAC });
  const mac = (port, n) => tbl('SW1 học MAC của PC ở cổng nào', ['Lần', 'Cổng', 'Khung đang chạy vòng'], [[n, port, n < 2 ? '0' : '2, một theo mỗi chiều']]);
  const all = (label) => cut(['a', label], ['b', label], ['c', label]);

  s.at('s3', 'Trước đó: có người cắm thêm dây SW2 – SW3 "cho chắc"',
    'Ba switch thành một vòng kín. Bình thường STP sẽ khoá một cổng. Nhưng cổng này từng được cấu hình "spanning-tree bpdufilter enable" để log đỡ ồn, nên hai switch không thấy BPDU của nhau và cả ba dây cùng chuyển tiếp.', { l: 2 });

  s.go('pc', 's1', 'PC gửi một ARP broadcast bình thường', arp,
    'Mỗi máy gửi vài gói kiểu này mỗi phút, chẳng có gì lạ. SW1 học: MAC của PC ở cổng nối PC. Đích là ff:ff:ff:ff:ff:ff nên SW1 sao gói ra mọi cổng còn lại, tức ra cả SW2 và SW3.', { l: 2, tables: mac('cổng nối PC', 1) });
  s.go('s1', 's2', 'SW1 → SW2: SW2 flood tiếp sang SW3', arp, 'Khung không đổi một byte nào. Cùng lúc đó bản sao kia đi SW1 → SW3. Hai bản chạy ngược chiều nhau quanh vòng.', { l: 2, overlay: cut(['b', 'không bị khoá']) });
  s.go('s2', 's3', 'SW2 → SW3: SW3 lại flood về SW1', arp, 'SW3 không có cách nào biết khung này đã đi qua rồi. Switch không ghi dấu vào khung.', {
    l: 2, overlay: all('đang chạy vòng'),
    decision: ask('Khi nào khung này tự biến mất?', 'Không bao giờ: khung Ethernet không có TTL', ['Sau 64 vòng', 'Sau 300 giây', 'Khi có ARP Reply'], 'Gói IP có TTL nên lặp vòng ở lớp 3 rồi cũng chết. Ethernet không có trường đó, nên vòng ở lớp 2 chỉ dừng khi có người ngắt.', 0) });
  s.go('s3', 's1', 'Khung quay lại SW1: MAC của PC "nhảy" sang cổng khác', arp,
    'SW1 thấy MAC của PC đi vào từ dây nối SW3, nên ghi đè bảng MAC. Vòng sau lại ghi đè lần nữa. Gói trả lời cho PC vì thế bị gửi nhầm cổng. Log: "%SW_MATM-4-MACFLAP_NOTIF: Host 001a.2b74.0010 in vlan 10 is flapping between port ... and port ...".', { l: 2, overlay: all('đang chạy vòng'), tables: mac('cổng nối SW3 (sai)', 2) });

  s.at('s1', 'Vài giây sau: hàng nghìn khung cùng chạy vòng, cả mạng đứng',
    'Mọi broadcast của mọi máy đều kẹt lại và cộng dồn, tới khi dây đầy. CPU switch tăng vì phải xử lý ARP, không SSH vào được. Máy PC cũng chậm vì card mạng nhận bão broadcast. Đèn mọi cổng nháy liên tục cùng nhịp.', {
      l: 2, overlay: all('đầy băng thông'),
      tables: tbl('Dấu hiệu', ['Xem gì', 'Thấy gì'], [['show interfaces | include rate', 'cổng vòng gần đầy, số vào ≈ số ra'], ['show logging', 'MACFLAP liên tục'], ['show processes cpu sorted', 'CPU cao'], ['show spanning-tree', 'mọi cổng FWD, không cổng nào BLK']]),
      decision: ask('Đang bão, không SSH được. Việc đầu tiên?', 'Tới tủ mạng, rút một dây trong vòng rồi quan sát', ['Khởi động lại mọi switch', 'Đổi địa chỉ IP', 'Xoá bảng ARP trên PC'], 'Ngắt vòng là bão tắt ngay trong vài giây. Khởi động lại thì vòng vẫn còn và bão quay lại. Ưu tiên rút dây vừa cắm gần đây nhất.', 2) });

  s.at('s3', 'Rút dây mới: mạng trở lại ngay',
    'Log MACFLAP cho biết hai cổng liên quan, lần theo chúng để tìm switch kế tiếp ("show cdp neighbors"), cứ thế tới đúng sợi dây. Khôi phục dịch vụ trước, tìm nguyên nhân sau.', { l: 2, overlay: { links: { b: { cls: 'blocking', label: 'đã rút' }, a: { cls: 'forwarding' }, c: { cls: 'forwarding' } } } });
  s.at('s1', 'Sửa để không lặp lại: gỡ bpdufilter, STP tự khoá một cổng',
    'Cắm lại dây thì STP khoá một đầu, dây thành đường dự phòng. Cổng người dùng: bật PortFast kèm BPDU Guard để cổng tự tắt khi có ai cắm switch vào. Thêm "storm-control broadcast level" để giới hạn thiệt hại. Không dùng bpdufilter trên cổng nối switch.', {
      l: 2, overlay: { links: { a: { cls: 'forwarding' }, c: { cls: 'forwarding' }, b: { cls: 'blocking', label: 'STP khoá (dự phòng)' } } },
      tables: tbl('Lớp phòng vệ', ['Lệnh', 'Để làm gì'], [['spanning-tree bpduguard enable', 'cổng người dùng thấy BPDU thì tắt'], ['storm-control broadcast level 1', 'quá 1% băng thông thì bỏ bớt'], ['spanning-tree guard loop', 'mất BPDU thì khoá thay vì mở'], ['errdisable recovery', 'tự bật lại sau khi hết lỗi']]) });
  return s.end();
}
