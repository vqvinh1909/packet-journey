// scenarios/s60-longest-match-floating.js
// Kịch bản 60 (Định tuyến): router chọn tuyến theo tiền tố dài nhất (longest prefix match),
// rồi dùng floating static route (AD 200) làm đường dự phòng khi dây chính đứt.

import { Sim } from '../engine/simulate.js';
import { echoFrame, ICMP_TYPE } from './_common.js';

const PC = { mac: '00:1a:2b:60:00:10', ip: '192.168.1.10' };
const R1 = { lan: '00:1a:2b:60:01:01', toR3: '00:1a:2b:60:01:03', toR4: '00:1a:2b:60:01:04' };
const R3 = '00:1a:2b:60:03:01', R4 = '00:1a:2b:60:04:01';
const DST = '10.1.5.9';

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-03_Routing/Bai-13_Static-Route.md',
  label: 'Bài 13 — Static Route',
};

export const meta = {
  id: 's60-longest-match-floating',
  titleVi: '🎯 Định tuyến: tiền tố dài nhất thắng và floating static route',
  titleEn: 'Longest prefix match and floating static',
  descriptionVi: 'Gói tới 10.1.5.9 khớp ba tuyến /0, /8, /24; router chọn /24. Khi dây chính đứt, tuyến dự phòng AD 200 mới vào bảng định tuyến.',
  difficulty: 2,
  lesson: LESSON,
};

const ping = (ethSrc, ethDst, ttl) => echoFrame({ ethDst, ethSrc, srcIp: PC.ip, dstIp: DST, ttl, ipId: 0x6001, identifier: 1, seq: 1, type: ICMP_TYPE.ECHO_REQUEST });

export function build() {
  const topology = {
    viewBox: '0 0 1000 320',
    ports: false,
    devices: [
      { id: 'pc', type: 'host', name: 'PC', x: 90, y: 160, color: '#2c5f8a', lines: [PC.ip] },
      { id: 'r1', type: 'router', name: 'R1', x: 300, y: 160, lines: ['bảng định tuyến'] },
      { id: 'r2', type: 'cloud', name: 'Mạng lõi 10.0.0.0/8', x: 560, y: 50, lines: ['qua 172.16.0.2'] },
      { id: 'r3', type: 'router', name: 'R3 (đường chính)', x: 560, y: 160, lines: ['172.16.3.2'] },
      { id: 'r4', type: 'router', name: 'R4 (dự phòng)', x: 560, y: 270, lines: ['172.16.4.2'] },
      { id: 'srv', type: 'host', icon: 'server', name: 'Server', x: 870, y: 215, color: '#2e7d5b', lines: [DST, 'mạng 10.1.5.0/24'] },
    ],
    links: [
      { id: 'l0', a: 'pc', b: 'r1' }, { id: 'l1', a: 'r1', b: 'r2' }, { id: 'l2', a: 'r1', b: 'r3', labelMid: 'Gi0/1' },
      { id: 'l3', a: 'r1', b: 'r4', labelMid: 'Gi0/2' }, { id: 'l4', a: 'r3', b: 'srv' }, { id: 'l5', a: 'r4', b: 'srv' },
    ],
  };
  const sim = new Sim(topology);
  const rt = (rows, title = 'show ip route (rút gọn)') => ({ list: { title, cols: ['Mã', 'Mạng đích', '[AD/metric]', 'Next hop', 'Khớp 10.1.5.9?'], rows } });
  const S0 = ['S*', '0.0.0.0/0', '[1/0]', '172.16.0.2', 'khớp 0 bit'];
  const S8 = ['S', '10.0.0.0/8', '[1/0]', '172.16.0.2', 'khớp 8 bit'];
  const S24 = ['S', '10.1.5.0/24', '[1/0]', '172.16.3.2 (R3)', 'khớp 24 bit ✔'];

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 3,
    titleVi: 'Cấu hình: ba tuyến tĩnh và một tuyến dự phòng',
    tables: { list: { title: 'Cấu hình trên R1', cols: ['Lệnh', 'Ý nghĩa'], rows: [['ip route 0.0.0.0 0.0.0.0 172.16.0.2', 'mặc định: mọi thứ khác ra mạng lõi'], ['ip route 10.0.0.0 255.0.0.0 172.16.0.2', 'cả khối 10.x về mạng lõi'], ['ip route 10.1.5.0 255.255.255.0 172.16.3.2', 'riêng mạng server đi R3'], ['ip route 10.1.5.0 255.255.255.0 172.16.4.2 200', 'dự phòng qua R4, AD 200']] } },
    explanationVi: 'Tuyến cuối có số 200 ở cuối: đó là Administrative Distance (AD). Tuyến tĩnh thường có AD 1. Cùng một mạng đích, AD nhỏ hơn được vào bảng; tuyến AD 200 "trôi" bên ngoài, chờ tới lượt. Vì vậy gọi là floating static route.',
    lesson: LESSON });

  const p1 = sim.frame(ping(PC.mac, R1.lan, 128));
  sim.capture(p1, 'Ping tới 10.1.5.9 (PC → R1)');
  sim.emit({ kind: 'transit', fromDevice: 'pc', toDevice: 'r1', side: 'encap', activeLayer: 3,
    titleVi: 'PC ping 10.1.5.9, gửi cho gateway R1', packet: p1,
    explanationVi: 'Đích khác mạng nên PC gửi khung tới MAC của gateway R1. IP đích vẫn là 10.1.5.9.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'decap', activeLayer: 3,
    titleVi: 'Ba tuyến cùng khớp: chọn tuyến có tiền tố dài nhất (/24)', tables: rt([S0, S8, S24]),
    decision: {
      question: 'Gói tới 10.1.5.9 khớp cả /0, /8 và /24. R1 chọn tuyến nào?',
      options: ['/0 vì là tuyến mặc định', '/8 vì được cấu hình trước', '/24 vì khớp nhiều bit nhất', 'Chia đều cho cả ba'],
      correct: 2,
      explainVi: 'Longest prefix match: tuyến càng cụ thể càng được ưu tiên. AD và metric chỉ dùng để so các tuyến tới CÙNG một mạng với CÙNG độ dài tiền tố.',
    },
    explanationVi: 'Đổi 10.1.5.9 sang nhị phân và so với từng mạng: /0 khớp 0 bit, 10.0.0.0/8 khớp 8 bit đầu, 10.1.5.0/24 khớp 24 bit đầu. Tuyến khớp nhiều bit nhất thắng, bất kể AD hay thứ tự cấu hình. Gói tới 10.1.6.1 thì chỉ khớp /8 và /0, nên đi mạng lõi.',
    lesson: LESSON });

  const p2 = sim.frame(ping(R1.toR3, R3, 127));
  sim.capture(p2, 'Ping đi đường chính (R1 → R3)');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'r3', side: 'encap', activeLayer: 3,
    titleVi: 'R1 chuyển gói sang R3 (TTL 127)', packet: p2,
    explanationVi: 'R1 viết lại MAC nguồn/đích cho chặng R1–R3 và giảm TTL. R3 nối thẳng mạng 10.1.5.0/24 nên giao tới server.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 3,
    titleVi: 'Gi0/1 đứt: tuyến qua R3 biến mất, tuyến AD 200 vào bảng',
    tables: rt([S0, S8, ['S', '10.1.5.0/24', '[200/0]', '172.16.4.2 (R4)', 'khớp 24 bit ✔']], 'show ip route sau khi Gi0/1 down'),
    decision: {
      question: 'Nếu KHÔNG cấu hình floating route, sau khi Gi0/1 đứt gói tới 10.1.5.9 đi đâu?',
      options: ['Bị bỏ', 'Theo tuyến 10.0.0.0/8 ra mạng lõi', 'Vẫn đi R3', 'Đi R4'],
      correct: 1,
      explainVi: 'Tuyến /24 mất, tuyến dài nhất còn lại là /8. Gói ra mạng lõi, có khi tới được, có khi lòng vòng. Floating route giữ đúng đường mình muốn.',
    },
    explanationVi: 'Cổng ra Gi0/1 down nên next hop 172.16.3.2 không còn tới được; R1 gỡ tuyến AD 1. Tuyến cùng mạng với AD 200 giờ là tốt nhất nên được cài vào. Mã [200/0] cho thấy đang chạy đường dự phòng.',
    lesson: LESSON });

  const p3 = sim.frame(ping(R1.toR4, R4, 127));
  sim.capture(p3, 'Ping đi đường dự phòng (R1 → R4)');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'r4', side: 'encap', activeLayer: 3,
    titleVi: 'Gói đi đường dự phòng qua R4', packet: p3,
    explanationVi: 'Cùng IP nguồn, IP đích; chỉ khác MAC của chặng này. Khi Gi0/1 lên lại, tuyến AD 1 trở về và đẩy tuyến AD 200 ra.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 3,
    titleVi: 'Giới hạn: floating route chỉ biết khi cổng của chính mình down',
    explanationVi: 'Nếu Gi0/1 vẫn up nhưng R3 hỏng hoặc đường phía sau R3 đứt, tuyến AD 1 vẫn ở lại và gói bị mất. Cách khắc phục: IP SLA gửi ping đều đặn tới đích, gắn với `track` vào tuyến chính để gỡ tuyến khi ping thất bại. Floating route cũng hay dùng làm dự phòng cho tuyến học từ OSPF (AD 110) hay EIGRP (AD 90): đặt AD tuyến tĩnh lớn hơn các số đó.',
    lesson: LESSON });

  return sim.result();
}
