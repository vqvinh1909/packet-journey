// scenarios/s63-vrrp.js
// Kịch bản 63 (Dịch vụ IP): VRRP v2 — hai router chung một gateway ảo 10.1.1.254.
// Master gửi Advertisement mỗi giây (IP 112 tới 224.0.0.18, MAC nguồn là MAC ảo); Backup lên thay khi im lặng.

import { Sim } from '../engine/simulate.js';
import { arpFrame, ARP_OP } from './_common.js';

const VRID = 10, VIP = '10.1.1.254';
const VMAC = '00:00:5e:00:01:0a';
const PC = { mac: '00:1a:2b:63:00:10', ip: '10.1.1.10' };
const R1 = { ip: '10.1.1.1', prio: 120 };
const R2 = { ip: '10.1.1.2', prio: 100 };
const SKEW = (256 - R2.prio) / 256;

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-05_Remote-Access-va-Wireless/Bai-21_FHRP.md',
  label: 'Bài 21 — FHRP',
};

export const meta = {
  id: 's63-vrrp',
  titleVi: '🛟 VRRP: gateway dự phòng theo chuẩn mở',
  titleEn: 'VRRP first-hop redundancy',
  descriptionVi: 'R1 làm Master cho IP ảo 10.1.1.254, gửi quảng bá mỗi giây. R1 chết, R2 chờ hết Master Down Interval rồi lên thay; máy tính không phải đổi gì vì MAC ảo giữ nguyên. So sánh với HSRP (s13).',
  difficulty: 2,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 300',
    ports: false,
    devices: [
      { id: 'pc', type: 'host', name: 'PC', x: 120, y: 150, color: '#2c5f8a', lines: [PC.ip, `gateway ${VIP}`] },
      { id: 'sw', type: 'switch', name: 'SW1', x: 400, y: 150, lines: [] },
      { id: 'r1', type: 'router', name: 'R1 (Master)', x: 700, y: 70, lines: [R1.ip, `priority ${R1.prio}`] },
      { id: 'r2', type: 'router', name: 'R2 (Backup)', x: 700, y: 230, lines: [R2.ip, `priority ${R2.prio}`] },
      { id: 'up', type: 'cloud', name: 'WAN', x: 910, y: 150, lines: [] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'sw' }, { id: 'l2', a: 'sw', b: 'r1' }, { id: 'l3', a: 'sw', b: 'r2' }, { id: 'l4', a: 'r1', b: 'up' }, { id: 'l5', a: 'r2', b: 'up' }],
  };
  const sim = new Sim(topology);
  const adv = (from, priority, id) => sim.frame([
    { proto: 'ethernet', fields: { dst: '01:00:5e:00:00:12', src: VMAC, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: from.ip, dst: '224.0.0.18', ttl: 255, id, protocol: 112 } },
    { proto: 'vrrp', fields: { vrid: VRID, priority, vip: VIP } },
  ]);

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 3,
    titleVi: 'Cấu hình: cùng nhóm 10, cùng IP ảo, R1 ưu tiên cao hơn',
    tables: { list: { title: 'Cấu hình', cols: ['R1', 'R2'], rows: [['vrrp 10 ip 10.1.1.254', 'vrrp 10 ip 10.1.1.254'], ['vrrp 10 priority 120', '(mặc định 100)'], ['(preempt bật sẵn)', '(preempt bật sẵn)']] } },
    explanationVi: 'Mọi máy trỏ gateway về 10.1.1.254, một IP không thuộc riêng router nào. Router đang làm Master trả lời thay cho IP đó. VRRP là chuẩn mở (RFC 3768/5798, bản mới nhất là RFC 9568 gọi Master là Active Router), chạy được giữa router Cisco và hãng khác; HSRP (s13) là của Cisco.',
    lesson: LESSON });

  const a1 = adv(R1, R1.prio, 0x6301);
  sim.capture(a1, 'VRRP Advertisement từ R1 (priority 120)');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'sw', side: 'encap', activeLayer: 3,
    titleVi: 'R1 (Master) quảng bá mỗi giây tới 224.0.0.18', packet: a1,
    explanationVi: `IP protocol 112, TTL 255 (gói đến từ nơi khác sẽ có TTL nhỏ hơn và bị bỏ). MAC nguồn là MAC ẢO ${VMAC} chứ không phải MAC thật của R1: switch nhờ đó học MAC ảo ở cổng nối R1. R2 nghe thấy priority 120 > 100 nên đứng làm Backup, không gửi gì.`,
    lesson: LESSON });

  const arp = sim.frame(arpFrame({ op: ARP_OP.REPLY, senderMac: VMAC, senderIp: VIP, targetMac: PC.mac, targetIp: PC.ip, ethDst: PC.mac }));
  sim.capture(arp, 'ARP Reply: 10.1.1.254 là 00:00:5e:00:01:0a');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'pc', side: 'encap', activeLayer: 2,
    titleVi: 'PC hỏi ARP gateway: Master trả MAC ảo', packet: arp,
    tables: { list: { title: 'Bảng ARP của PC', cols: ['IP', 'MAC'], rows: [[VIP, VMAC]] } },
    explanationVi: `MAC ảo của VRRP luôn là 00:00:5e:00:01:<VRID>: nhóm 10 = 0x0a. Chỉ Master trả lời ARP cho ${VIP}.`,
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r2', side: 'inspect', activeLayer: 3,
    titleVi: `R1 mất điện: R2 không nghe quảng bá trong ${(3 + SKEW).toFixed(3)} giây`,
    tables: { list: { title: 'Master Down Interval của R2', cols: ['Phần', 'Giá trị'], rows: [['3 × Advertisement Interval', '3 × 1 = 3 s'], ['Skew Time = (256 − priority) / 256', `(256 − ${R2.prio}) / 256 = ${SKEW.toFixed(3)} s`], ['Tổng', `${(3 + SKEW).toFixed(3)} s`]] } },
    decision: {
      question: 'Vì sao có thêm Skew Time phụ thuộc priority?',
      options: ['Cho đẹp số', 'Để khi có nhiều Backup, router priority cao hết giờ chờ trước và lên Master trước', 'Để chống tấn công', 'Vì đồng hồ lệch'],
      correct: 1,
      explainVi: 'Priority càng cao, Skew càng nhỏ, chờ càng ngắn. Các Backup không phải tranh nhau cùng lúc.',
    },
    explanationVi: 'Trong khoảng này gói từ PC tới MAC ảo bị mất. Muốn nhanh hơn: giảm advertisement interval xuống mili giây (VRRPv3) hoặc dùng BFD.',
    lesson: LESSON });

  const a2 = adv(R2, R2.prio, 0x6302);
  sim.capture(a2, 'VRRP Advertisement từ R2 (Master mới)');
  sim.emit({ kind: 'transit', fromDevice: 'r2', toDevice: 'sw', side: 'encap', activeLayer: 3,
    titleVi: 'R2 thành Master: quảng bá với MAC nguồn là MAC ảo', packet: a2,
    explanationVi: 'R2 gửi quảng bá và một gratuitous ARP. Cả hai đều có MAC nguồn là MAC ảo, nên switch chuyển MAC ảo sang cổng nối R2. PC không cần ARP lại: cùng IP gateway, cùng MAC, chỉ là router khác đứng sau.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 3,
    titleVi: 'R1 khởi động lại: lấy lại vai Master ngay (preempt mặc định bật)',
    tables: { list: { title: 'VRRP và HSRP', cols: ['', 'VRRP', 'HSRP'], rows: [['Chuẩn', 'IETF (RFC 3768, 5798, 9568)', 'Cisco'], ['Vai', 'Master / Backup', 'Active / Standby'], ['Gửi tới', '224.0.0.18, IP protocol 112', '224.0.0.2, UDP 1985'], ['MAC ảo', '00:00:5e:00:01:XX', '00:00:0c:07:ac:XX'], ['Preempt mặc định', 'bật', 'tắt'], ['IP ảo trùng IP thật', 'được (priority 255)', 'không']] } },
    decision: {
      question: 'R1 (priority 120) lên lại trong khi R2 đang là Master. Với cấu hình mặc định, ai làm Master?',
      options: ['R2 giữ vai', 'R1 giành lại vì preempt bật sẵn trong VRRP', 'Cả hai cùng Master', 'Không ai'],
      correct: 1,
      explainVi: 'VRRP bật preempt mặc định; HSRP thì phải gõ `standby 1 preempt`. Có thể thêm `vrrp 10 preempt delay minimum 60` để R1 đợi định tuyến ổn định rồi mới giành lại.',
    },
    explanationVi: 'Một điểm khác: VRRP cho phép dùng chính IP thật của một router làm IP ảo; router đó luôn có priority 255 và làm Master.',
    lesson: LESSON });

  return sim.result();
}
