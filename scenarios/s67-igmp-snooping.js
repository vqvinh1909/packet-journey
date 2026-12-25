// scenarios/s67-igmp-snooping.js
// Kịch bản 67 (Switching): IGMP snooping. Switch nghe trộm IGMP để chỉ gửi multicast tới cổng có người xem.
// Đơn giản hoá: bỏ tuỳ chọn Router Alert trong header IP của gói IGMP. Phần router với nhau (PIM) xem s33.

import { Sim } from '../engine/simulate.js';

const G = '239.1.1.1', MAC_G = '01:00:5e:01:01:01';
const SRC = { mac: '00:1a:2b:67:00:99', ip: '10.1.1.100' };
const R1 = { mac: '00:1a:2b:67:00:a0', ip: '10.1.1.1' };
const PC = [1, 2, 3].map((n) => ({ mac: `00:1a:2b:67:00:0${n}`, ip: `10.1.1.1${n}` }));

const LESSON = { path: '../CCNP/Module-01_ENCOR/Bai-11_Multicast.md', label: 'Bài 11 ENCOR — Multicast' };

export const meta = {
  id: 's67-igmp-snooping',
  titleVi: '📺 IGMP snooping: chỉ gửi multicast tới máy cần',
  titleEn: 'IGMP snooping',
  descriptionVi: 'Camera phát video tới nhóm 239.1.1.1. Không có IGMP snooping thì switch đẩy ra mọi cổng. Xem switch nghe Query, Report và Leave để biết cổng nào có người xem.',
  difficulty: 3,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 380',
    devices: [
      { id: 'src', type: 'host', name: 'Camera', x: 130, y: 60, lines: [SRC.ip, `phát tới ${G}`] },
      { id: 'r1', type: 'router', name: 'R1', x: 130, y: 260, lines: [R1.ip, 'IGMP querier'] },
      { id: 'sw', type: 'switch', name: 'SW1', x: 480, y: 160 },
      { id: 'pc1', type: 'host', name: 'PC1', x: 860, y: 40, lines: [PC[0].ip] },
      { id: 'pc2', type: 'host', name: 'PC2', x: 860, y: 160, lines: [PC[1].ip] },
      { id: 'pc3', type: 'host', name: 'PC3', x: 860, y: 280, lines: [PC[2].ip] },
    ],
    links: [
      { id: 'ls', a: 'src', b: 'sw', bp: 'Fa0/9' },
      { id: 'lr', a: 'r1', b: 'sw', ap: 'Gi0/0', bp: 'Gi0/1' },
      { id: 'l1', a: 'sw', b: 'pc1', ap: 'Fa0/1' },
      { id: 'l2', a: 'sw', b: 'pc2', ap: 'Fa0/2' },
      { id: 'l3', a: 'sw', b: 'pc3', ap: 'Fa0/3' },
    ],
  };
  const sim = new Sim(topology);
  let id = 0x6700;
  const mc = (mac, from, dst, ttl, protocol, ...up) => sim.frame([
    { proto: 'ethernet', fields: { dst: mac, src: from.mac, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: from.ip, dst, ttl, id: ++id, protocol } }, ...up]);
  const video = () => mc(MAC_G, SRC, G, 16, 17, { proto: 'udp', fields: { srcPort: 40000, dstPort: 5004 } }, { proto: 'raw', fields: { data: new Array(188).fill(0x47), desc: 'Một mẩu video của camera.' } });
  const igmp = (mac, from, dst, fields) => mc(mac, from, dst, 1, 2, { proto: 'igmp', fields });
  const snoop = (ports, router = 'Gi0/1') => ({ list: { title: 'Bảng IGMP snooping của SW1 (VLAN 1)', cols: ['Loại', 'Nhóm', 'Cổng'], rows: [...(router ? [['Cổng có router', 'mọi nhóm', router]] : []), ...(ports ? [['Cổng có người xem', G, ports]] : [])] } });
  const on = (...ids) => ({ links: Object.fromEntries(ids.map((x) => [x, { cls: 'forwarding' }])) });

  const v0 = video();
  sim.capture(v0, 'Video multicast (chưa có snooping)');
  sim.emit({ kind: 'transit', fromDevice: 'src', toDevice: 'sw', side: 'encap', activeLayer: 2,
    titleVi: `Camera phát video tới nhóm ${G}`, packet: v0,
    decision: {
      question: `SW1 đang TẮT IGMP snooping. Khung có MAC đích ${MAC_G}. SW1 gửi ra đâu?`,
      options: ['Mọi cổng trừ cổng vào', 'Chỉ cổng của PC1', 'Không cổng nào', 'Chỉ cổng tới router'],
      correct: 0,
      explainVi: 'Switch học MAC từ địa chỉ NGUỒN. MAC multicast không bao giờ là nguồn nên không bao giờ có trong bảng MAC. Không biết thì flood.',
    },
    explanationVi: 'MAC đích lấy 01:00:5e cộng 23 bit cuối của IP nhóm. Camera chỉ gửi MỘT luồng dù có bao nhiêu người xem, việc nhân bản là của switch.',
    lesson: LESSON });
  sim.emit({ kind: 'process', atDevice: 'sw', side: 'forward', activeLayer: 2,
    titleVi: 'Không có snooping: đẩy ra mọi cổng', packet: v0, overlay: on('l1', 'l2', 'l3', 'lr'),
    explanationVi: 'Cả ba PC đều nhận video dù chưa ai xem. Một camera 8 Mbps thì chưa sao. 50 camera là 400 Mbps dội vào từng cổng: cổng 100 Mbps nghẽn ngay, Wi-Fi thì gần như tê liệt.',
    lesson: LESSON });

  const q = igmp('01:00:5e:00:00:01', R1, '224.0.0.1', { type: 0x11, group: '0.0.0.0', maxResp: 100 });
  sim.capture(q, 'IGMP General Query');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'sw', side: 'encap', activeLayer: 3,
    titleVi: 'Bật snooping. R1 hỏi: "Có ai xem nhóm nào không?"', packet: q, tables: snoop(null),
    explanationVi: 'R1 là querier, cứ 125 giây hỏi một lần (số theo chuẩn; router Cisco IOS mặc định 60 giây). General Query gửi tới 224.0.0.1 (mọi máy) và để nhóm 0.0.0.0. SW1 nghe trộm gói này và ghi nhớ: cổng Gi0/1 có router. Query vẫn được chuyển tới mọi cổng vì máy nào cũng cần nghe.',
    lesson: LESSON });

  const r = igmp(MAC_G, PC[0], G, { type: 0x16, group: G });
  sim.capture(r, 'IGMPv2 Report từ PC1');
  sim.emit({ kind: 'transit', fromDevice: 'pc1', toDevice: 'sw', side: 'encap', activeLayer: 3,
    titleVi: `PC1 mở camera: gửi Report "tôi xem ${G}"`, packet: r, tables: snoop('Fa0/1'),
    explanationVi: 'SW1 là thiết bị tầng 2 nhưng vẫn mở gói ra đọc phần IGMP ở tầng 3, nên mới gọi là snooping (nghe trộm). Nó ghi Fa0/1 vào nhóm, rồi chỉ chuyển Report tới cổng có router, không cho PC2 và PC3 thấy.',
    lesson: LESSON });

  const v1 = video();
  sim.capture(v1, 'Video multicast (đã có snooping)');
  sim.emit({ kind: 'transit', fromDevice: 'src', toDevice: 'sw', side: 'encap', activeLayer: 2,
    titleVi: 'Gói video tiếp theo tới SW1', packet: v1, tables: snoop('Fa0/1'),
    decision: {
      question: 'Bảng snooping có Fa0/1 (người xem) và Gi0/1 (router). Video đi ra cổng nào?',
      options: ['Mọi cổng trừ cổng vào', 'Chỉ Fa0/1', 'Fa0/1 và Gi0/1', 'Fa0/1, Fa0/2, Fa0/3'],
      correct: 2,
      explainVi: 'Cổng có router luôn nhận multicast, vì người xem có thể ở mạng khác và router cần luồng này để chuyển tiếp. PC2 và PC3 không còn bị làm phiền.',
    },
    explanationVi: 'Khung vẫn y hệt lúc đầu. Khác biệt chỉ nằm ở chỗ SW1 đã biết cổng nào cần.',
    lesson: LESSON });
  sim.emit({ kind: 'transit', fromDevice: 'sw', toDevice: 'pc1', side: 'forward', activeLayer: 2,
    titleVi: 'Chỉ PC1 và router nhận video', packet: v1, tables: snoop('Fa0/1'), overlay: on('lr'),
    explanationVi: 'Thêm PC3 vào xem thì SW1 chỉ thêm Fa0/3 vào danh sách. Camera vẫn phát một luồng duy nhất.',
    lesson: LESSON });

  const r3 = igmp(MAC_G, PC[2], G, { type: 0x16, group: G });
  sim.capture(r3, 'IGMPv2 Report từ PC3');
  sim.emit({ kind: 'transit', fromDevice: 'pc3', toDevice: 'sw', side: 'encap', activeLayer: 3,
    titleVi: 'PC3 cũng vào xem', packet: r3, tables: snoop('Fa0/1, Fa0/3'),
    explanationVi: 'Xem bảng này trên Catalyst bằng show ip igmp snooping groups, và cổng có router bằng show ip igmp snooping mrouter. IGMP snooping bật sẵn trên hầu hết switch Cisco.',
    lesson: LESSON });

  const lv = igmp('01:00:5e:00:00:02', PC[0], '224.0.0.2', { type: 0x17, group: G });
  sim.capture(lv, 'IGMPv2 Leave từ PC1');
  sim.emit({ kind: 'transit', fromDevice: 'pc1', toDevice: 'sw', side: 'encap', activeLayer: 3,
    titleVi: 'PC1 tắt camera: gửi Leave', packet: lv, tables: snoop('Fa0/1, Fa0/3'),
    explanationVi: 'Leave gửi tới 224.0.0.2 (mọi router). Chưa thể cắt ngay, vì sau cổng Fa0/1 có thể là một switch nhỏ với nhiều máy khác vẫn đang xem.',
    lesson: LESSON });

  const gq = igmp(MAC_G, R1, G, { type: 0x11, group: G, maxResp: 10 });
  sim.capture(gq, 'IGMP Group-Specific Query');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'sw', side: 'encap', activeLayer: 3,
    titleVi: 'Hỏi lại riêng nhóm này: "Còn ai xem không?"', packet: gq, tables: snoop('Fa0/3'),
    explanationVi: 'Max Resp Time chỉ còn 1 giây. Hỏi 2 lần mà cổng Fa0/1 im lặng thì SW1 bỏ cổng này khỏi nhóm. PC3 trả lời nên Fa0/3 còn lại. Mỗi cổng chỉ có đúng một máy thì có thể bật immediate-leave để cắt ngay.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'sw', side: 'inspect', activeLayer: 3,
    titleVi: 'Lỗi hay gặp: video chạy vài phút rồi tắt', tables: snoop('Fa0/3'),
    explanationVi: 'VLAN camera thường không có router chạy multicast, nên không có ai gửi Query. Máy xem chỉ gửi Report lúc mở, sau đó không ai hỏi lại. Khoảng 260 giây sau SW1 coi như hết người xem, và tuỳ dòng switch, luồng bị cắt hoặc bị flood trở lại. ' +
      'Cách sửa: cho một switch đóng vai querier bằng lệnh ip igmp snooping querier (cần IP trên VLAN đó). Đừng tắt snooping, vì như vậy là quay về flood. Các nhóm 224.0.0.x dành cho giao thức như OSPF thì luôn được gửi ra mọi cổng.',
    lesson: LESSON });

  return sim.result();
}
