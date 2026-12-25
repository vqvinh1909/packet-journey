// scenarios/s62-gre-tunnel.js
// Kịch bản 62 (Định tuyến/VPN): đường hầm GRE nối hai chi nhánh qua Internet.
// Gói IP gốc được bọc trong header GRE (4 byte) và một header IP mới (protocol 47).

import { Sim } from '../engine/simulate.js';
import { echoFrame, ICMP_TYPE } from './_common.js';

const PC1 = { mac: '00:1a:2b:62:00:10', ip: '192.168.1.10' };
const PC2 = { mac: '00:1a:2b:62:00:20', ip: '192.168.2.20' };
const R1 = { lan: '00:1a:2b:62:01:01', wan: '00:1a:2b:62:01:02', pub: '203.0.113.1' };
const R2 = { lan: '00:1a:2b:62:02:01', pub: '198.51.100.2' };
const ISP = '00:1a:2b:62:0e:01';

const LESSON = {
  path: '../CCNP/Module-01_ENCOR/Bai-06_VRF-GRE-IPsec.md',
  label: 'Bài 6 ENCOR — VRF, GRE, IPsec',
};

export const meta = {
  id: 's62-gre-tunnel',
  titleVi: '🚇 Đường hầm GRE: nối hai chi nhánh qua Internet',
  titleEn: 'GRE tunnel',
  descriptionVi: 'Gói ping 192.168.1.10 → 192.168.2.20 được bọc trong GRE và một header IP công cộng để đi qua Internet, rồi được bóc ra ở đầu kia. Xem phần đầu thêm 24 byte, MTU 1476 và vì sao GRE không mã hoá.',
  difficulty: 3,
  lesson: LESSON,
};

const inner = (ttl) => echoFrame({ ethDst: '00:00:00:00:00:00', ethSrc: '00:00:00:00:00:00', srcIp: PC1.ip, dstIp: PC2.ip, ttl, ipId: 0x6201, identifier: 7, seq: 1, type: ICMP_TYPE.ECHO_REQUEST }).slice(1);

export function build() {
  const topology = {
    viewBox: '0 0 1000 280',
    ports: false,
    devices: [
      { id: 'pc1', type: 'host', name: 'PC1', x: 80, y: 140, color: '#2c5f8a', lines: [PC1.ip] },
      { id: 'r1', type: 'router', name: 'R1 (trụ sở)', x: 270, y: 140, lines: [R1.pub, 'Tunnel0 172.16.0.1'] },
      { id: 'inet', type: 'cloud', name: 'Internet', x: 500, y: 140, lines: ['không biết 192.168.x.x'] },
      { id: 'r2', type: 'router', name: 'R2 (chi nhánh)', x: 730, y: 140, lines: [R2.pub, 'Tunnel0 172.16.0.2'] },
      { id: 'pc2', type: 'host', name: 'PC2', x: 920, y: 140, color: '#2c5f8a', lines: [PC2.ip] },
    ],
    links: [{ id: 'l1', a: 'pc1', b: 'r1' }, { id: 'l2', a: 'r1', b: 'inet' }, { id: 'l3', a: 'inet', b: 'r2' }, { id: 'l4', a: 'r2', b: 'pc2' }],
  };
  const sim = new Sim(topology);

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 3,
    titleVi: 'Cấu hình Tunnel0: một "dây ảo" giữa hai IP công cộng',
    tables: { list: { title: 'Cấu hình trên R1', cols: ['Lệnh', 'Ý nghĩa'], rows: [['interface Tunnel0', 'cổng ảo'], ['ip address 172.16.0.1 255.255.255.252', 'IP trong đường hầm'], [`tunnel source ${R1.pub}`, 'IP công cộng của mình'], [`tunnel destination ${R2.pub}`, 'IP công cộng của đầu kia'], ['ip mtu 1476 / ip tcp adjust-mss 1436', 'chừa chỗ cho 24 byte GRE + IP mới'], ['ip route 192.168.2.0 255.255.255.0 172.16.0.2', 'mạng chi nhánh đi qua đường hầm']] } },
    explanationVi: 'Internet không định tuyến được địa chỉ riêng 192.168.x.x. GRE giải quyết bằng cách bọc gói riêng trong một gói có địa chỉ công cộng. Hai router coi Tunnel0 như một dây nối thẳng, nên có thể chạy cả OSPF, EIGRP và multicast qua đó.',
    lesson: LESSON });

  const p1 = sim.frame([{ proto: 'ethernet', fields: { dst: R1.lan, src: PC1.mac, etherType: 0x0800 } }, ...inner(128)]);
  sim.capture(p1, 'Ping gốc (PC1 → R1)');
  sim.emit({ kind: 'transit', fromDevice: 'pc1', toDevice: 'r1', side: 'encap', activeLayer: 3,
    titleVi: 'PC1 ping PC2 như bình thường', packet: p1,
    explanationVi: 'PC1 không biết gì về đường hầm: nó chỉ gửi gói tới gateway R1.',
    lesson: LESSON });

  const g = sim.frame([
    { proto: 'ethernet', fields: { dst: ISP, src: R1.wan, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: R1.pub, dst: R2.pub, ttl: 255, id: 0x62a1, protocol: 47 } },
    { proto: 'gre', fields: { ptype: 0x0800 } },
    ...inner(127),
  ]);
  sim.capture(g, 'GRE: gói gốc bọc trong IP công cộng');
  sim.emit({ kind: 'process', atDevice: 'r1', side: 'encap', activeLayer: 3,
    titleVi: 'R1: tuyến tới 192.168.2.0 ra Tunnel0, bọc GRE + IP mới', packet: g,
    tables: { list: { title: 'Các lớp của gói sau khi bọc', cols: ['Lớp', 'Nguồn → đích', 'Độ dài'], rows: [['IP ngoài (mới)', `${R1.pub} → ${R2.pub}, protocol 47`, '20 byte'], ['GRE', 'Protocol Type 0x0800 = bên trong là IPv4', '4 byte'], ['IP trong (gốc)', `${PC1.ip} → ${PC2.ip}, TTL 127`, 'giữ nguyên'], ['ICMP Echo', '', 'giữ nguyên']] } },
    explanationVi: 'Mỗi gói dài thêm 24 byte. Một gói 1500 byte từ LAN sẽ thành 1524 byte, vượt MTU Internet, phải phân mảnh hoặc bị bỏ. Vì thế đặt `ip mtu 1476` trên Tunnel0 và `ip tcp adjust-mss 1436` để máy tính tự gửi gói nhỏ hơn.',
    lesson: LESSON });

  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'inet', side: 'encap', activeLayer: 3,
    titleVi: 'Qua Internet: router dọc đường chỉ nhìn IP ngoài', packet: g,
    decision: {
      question: 'Người bắt gói ở giữa Internet đọc được gì?',
      options: ['Chỉ IP công cộng của hai router', 'Mọi thứ, kể cả IP riêng và nội dung ping', 'Không gì cả, GRE đã mã hoá', 'Chỉ header GRE'],
      correct: 1,
      explainVi: 'GRE chỉ bọc, không mã hoá. Muốn an toàn phải chạy GRE bên trong IPsec (GRE over IPsec, xem s48), hoặc dùng IPsec VTI.',
    },
    explanationVi: 'Router Internet định tuyến theo 198.51.100.2 và không quan tâm bên trong. TTL của gói gốc chỉ giảm ở R1 và R2: cả Internet được tính như một chặng.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r2', side: 'decap', activeLayer: 3,
    titleVi: 'R2: thấy protocol 47 gửi tới mình, bóc ra gói gốc',
    explanationVi: `IP đích ${R2.pub} là của R2, protocol 47 = GRE, nguồn ${R1.pub} khớp tunnel destination của Tunnel0. R2 bỏ IP ngoài và GRE, coi gói gốc như vừa nhận từ Tunnel0, rồi tra bảng định tuyến: 192.168.2.0/24 nối trực tiếp.`,
    lesson: LESSON });

  const p2 = sim.frame([{ proto: 'ethernet', fields: { dst: PC2.mac, src: R2.lan, etherType: 0x0800 } }, ...inner(126)]);
  sim.capture(p2, 'Ping gốc tới PC2 (TTL 126)');
  sim.emit({ kind: 'transit', fromDevice: 'r2', toDevice: 'pc2', side: 'decap', activeLayer: 3,
    titleVi: 'PC2 nhận gói như từ một mạng LAN kế bên', packet: p2,
    explanationVi: 'TTL 128 → 127 (R1) → 126 (R2): traceroute từ PC1 chỉ thấy 2 chặng dù Internet có thể là 15 router.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 3,
    titleVi: 'Lỗi hay gặp: recursive routing',
    decision: {
      question: 'R1 chạy OSPF qua Tunnel0 và học được tuyến tới 198.51.100.0/24 qua chính Tunnel0. Điều gì xảy ra?',
      options: ['Không sao', 'Tunnel tự sập: muốn tới đầu kia đường hầm lại phải đi qua đường hầm', 'Nhanh hơn', 'Chỉ mất multicast'],
      correct: 1,
      explainVi: 'IOS báo "%TUN-5-RECURDOWN". Không quảng bá mạng chứa IP công cộng vào đường hầm; đường tới tunnel destination phải đi ra cổng thật.',
    },
    explanationVi: 'Thêm `keepalive 10 3` để cổng Tunnel0 xuống khi đầu kia chết (mặc định Tunnel0 luôn up nếu có đường tới tunnel destination). Nhiều chi nhánh thì dùng DMVPN (s38) thay vì tạo từng đường hầm.',
    lesson: LESSON });

  return sim.result();
}
