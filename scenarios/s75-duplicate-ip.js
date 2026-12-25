// scenarios/s75-duplicate-ip.js
// Kịch bản 75 (Sự cố): hai máy cùng một IP. Bảng ARP của PC đổi qua đổi lại nên dịch vụ lúc được lúc không.

import { story, tbl, ask, cut, good, ipLayers, tcp } from './_fault.js';
import { arpFrame, ARP_OP, BROADCAST_MAC } from './_common.js';
import { meta as ping } from './s01-ping-same-subnet.js';

const PC = { mac: '00:1a:2b:75:00:10', ip: '192.168.1.10' };
const SV = { mac: '00:1a:2b:75:00:50', ip: '192.168.1.50' };
const CAM = { mac: '00:1a:2b:75:00:ca', ip: '192.168.1.50' };
const P = 50750;

export const meta = {
  id: 's75-duplicate-ip',
  titleVi: '👥 Sự cố: trùng địa chỉ IP, server lúc vào được lúc không',
  titleEn: 'Duplicate IP address',
  descriptionVi: 'Máy chủ file chập chờn từ sáng nay. Camera mới lắp đặt trùng IP với nó. Theo dõi bảng ARP đổi chủ, kết nối bị RST, rồi lần theo MAC để tìm thiết bị trùng.',
  difficulty: 2,
  lesson: ping.lesson,
};

export function build() {
  const s = story({
    viewBox: '0 0 1000 340',
    devices: [
      { id: 'pc', type: 'host', name: 'PC', x: 140, y: 170, lines: [PC.ip] },
      { id: 'sw', type: 'switch', name: 'SW1', x: 480, y: 170, lines: ['192.168.1.0/24'] },
      { id: 'sv', type: 'host', icon: 'server', name: 'File server', x: 830, y: 70, lines: [SV.ip, 'MAC …00:50'] },
      { id: 'cam', type: 'host', name: 'Camera mới', x: 830, y: 260, color: '#a0433a', lines: [CAM.ip, 'MAC …00:ca'] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'sw' }, { id: 'l2', a: 'sw', b: 'sv' }, { id: 'l3', a: 'sw', b: 'cam' }],
  }, meta.lesson);
  let id = 0x7500;
  const seg = (a, b, sp, dp, ...r) => ipLayers([a.mac, b.mac], a.ip, b.ip, 6, tcp(sp, dp, ...r), { ttl: a === PC ? 128 : 64, id: ++id, flagsDF: true });
  const arpOf = (m, who) => tbl('Bảng ARP của PC (arp -a)', ['IP', 'MAC', 'Là máy nào'], [[SV.ip, m, who]]);
  const OK = arpOf(SV.mac, 'File server'), BAD = arpOf(CAM.mac, 'Camera (sai)');
  const gratuitous = (x) => arpFrame({ op: ARP_OP.REQUEST, senderMac: x.mac, senderIp: x.ip, targetMac: '00:00:00:00:00:00', targetIp: x.ip, ethDst: BROADCAST_MAC });

  s.go('sv', 'pc', 'Lúc bình thường: server trả lời ARP', arpFrame({ op: ARP_OP.REPLY, senderMac: SV.mac, senderIp: SV.ip, targetMac: PC.mac, targetIp: PC.ip, ethDst: PC.mac }),
    'PC hỏi "ai là 192.168.1.50", server trả lời bằng MAC của mình. PC ghi vào bảng ARP và mở được thư mục chia sẻ.', { l: 2, tables: OK, overlay: good(['l2', '']) });
  s.go('cam', 'sw', 'Camera khởi động, tự giới thiệu cùng IP 192.168.1.50', gratuitous(CAM),
    'Đây là gratuitous ARP: thiết bị báo cho cả mạng biết IP và MAC của mình, IP nguồn và IP đích trong gói giống nhau. Người lắp đặt IP tĩnh .50 vì ping thử thấy "không ai trả lời", trong khi server đang chặn ping.', {
      l: 2, tables: OK,
      decision: ask('PC nhận gói này thì bảng ARP thế nào?', 'Dòng 192.168.1.50 đổi sang MAC của camera', ['Giữ nguyên vì đã có sẵn', 'Lưu cả hai MAC', 'Xoá dòng đó'], 'ARP không có xác thực. Thông tin tới sau ghi đè thông tin cũ, giống hệt cách ARP spoofing hoạt động, chỉ khác là ở đây không ai cố ý.', 1) });
  s.go('pc', 'cam', 'PC mở lại file: SYN đi tới camera', seg(PC, CAM, P, 445, 'S', 1000, 0),
    'IP đích vẫn đúng là .50, nhưng MAC đích trong khung Ethernet là của camera. Switch chỉ nhìn MAC nên giao gói cho camera.', { l: 2, tables: BAD, overlay: cut(['l3', 'nhầm máy']) });
  s.go('cam', 'pc', 'Camera trả RST: "cổng 445 không mở"', seg(CAM, PC, 445, P, 'RA', 0, 1001),
    'Người dùng thấy "không kết nối được" ngay lập tức, không phải chờ. Kết nối đang mở dở với server thật cũng đứt.', { l: 4, tables: BAD, overlay: cut(['l3', 'RST']) });
  s.go('sv', 'sw', 'Server cũng lên tiếng: bảng ARP lại đổi về', gratuitous(SV),
    'Windows phát hiện trùng thì ghi sự kiện "address conflict" và báo lại địa chỉ của mình. Bảng ARP đổi về server, dịch vụ chạy lại vài phút, rồi camera nói và lại hỏng. Vì vậy lỗi chập chờn và mỗi PC gặp vào lúc khác nhau.', { l: 2, tables: OK });

  s.at('pc', 'Bằng chứng: cùng một IP mà MAC thay đổi',
    'Chạy "arp -a" vài lần cách nhau một phút, thấy MAC khác nhau là chắc chắn. "arping" trên Linux gửi một câu hỏi mà nhận hai trả lời. 3 byte đầu của MAC (OUI) cho biết hãng sản xuất, nhờ đó đoán được loại thiết bị.', {
      l: 2, tables: tbl('Lần theo MAC lạ', ['Bước', 'Lệnh'], [['1. Lấy MAC', 'arp -a (trên PC) hoặc show ip arp (trên gateway)'], ['2. Tìm cổng', 'show mac address-table address 001a.2b75.00ca'], ['3. Cổng đó nối ai', 'show cdp neighbors, nhãn dây'], ['4. Cô lập', 'shutdown cổng, rồi đi tìm thiết bị']]),
      decision: ask('Biết MAC của máy trùng rồi, tìm nó ở đâu?', 'Tra bảng MAC của switch để ra cổng', ['Ping broadcast', 'Tra bảng định tuyến', 'Hỏi DNS'], 'Bảng MAC cho biết cổng. Nếu cổng đó nối sang switch khác thì lặp lại trên switch kia.', 0) });
  s.go('pc', 'sv', 'Đổi IP camera, xoá ARP: PC gặp lại đúng server', seg(PC, SV, P + 1, 445, 'S', 5000, 0),
    'Đặt camera sang dải riêng rồi chạy "arp -d 192.168.1.50" trên PC, hoặc chờ dòng cũ hết hạn. Về lâu dài: giữ danh sách IP (IPAM), loại dải IP tĩnh khỏi DHCP bằng "ip dhcp excluded-address", cho camera nhận IP cố định qua DHCP reservation, tách camera ra VLAN riêng.', { l: 4, tables: OK, overlay: good(['l1', ''], ['l2', '']) });
  return s.end();
}
