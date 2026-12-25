// scenarios/s64-static-nat.js
// Kịch bản 64 (Dịch vụ IP): NAT tĩnh và mở port (port forwarding): đưa máy chủ nội bộ ra Internet.
// Đơn giản hoá: khách nối thẳng tới R1, bỏ các router của nhà mạng; switch trong LAN chỉ chuyển tiếp nên không tách bước.

import { Sim, diffFields } from '../engine/simulate.js';

const CLI = { mac: '00:1a:2b:64:00:20', ip: '198.51.100.20' };
const OUT = { mac: '00:1a:2b:64:00:a1', ip: '203.0.113.1' };
const IN = { mac: '00:1a:2b:64:00:a0', ip: '192.168.10.1' };
const WEB = { mac: '00:1a:2b:64:00:80', ip: '192.168.10.80', pub: '203.0.113.10' };
const NVR = { mac: '00:1a:2b:64:00:90', ip: '192.168.10.90' };

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-04_Dich-vu-va-Bao-mat-co-ban/Bai-20_NAT.md',
  label: 'Bài 20 — NAT',
};

export const meta = {
  id: 's64-static-nat',
  titleVi: '🚪 NAT tĩnh và mở port: đưa server ra Internet',
  titleEn: 'Static NAT and port forwarding',
  descriptionVi: 'Khách ngoài Internet mở web nội bộ qua một IP public riêng (NAT tĩnh), rồi mở trang camera qua cổng 8080 (port forwarding). Xem địa chỉ nào bị đổi ở mỗi chiều.',
  difficulty: 3,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 300',
    ports: false,
    devices: [
      { id: 'cli', type: 'host', name: 'Khách', x: 110, y: 150, lines: [CLI.ip, 'ngoài Internet'] },
      { id: 'r1', type: 'router', name: 'R1 (NAT)', x: 400, y: 150, lines: [`ngoài ${OUT.ip}`, `trong ${IN.ip}`] },
      { id: 'sw', type: 'switch', name: 'SW', x: 640, y: 150, lines: ['LAN 192.168.10.0/24'] },
      { id: 'web', type: 'host', icon: 'server', name: 'Web server', x: 880, y: 60, lines: [WEB.ip] },
      { id: 'nvr', type: 'host', icon: 'server', name: 'Đầu ghi camera', x: 880, y: 220, lines: [NVR.ip] },
    ],
    links: [
      { id: 'lo', a: 'cli', b: 'r1', labelMid: 'outside' },
      { id: 'li', a: 'r1', b: 'sw', labelMid: 'inside' },
      { id: 'lw', a: 'sw', b: 'web' },
      { id: 'ln', a: 'sw', b: 'nvr' },
    ],
  };
  const sim = new Sim(topology);
  let id = 0x6400;
  const seg = (e, src, dst, sport, dport, flags, seq, ack, ttl, ipId = ++id) => sim.frame([
    { proto: 'ethernet', fields: { dst: e[1].mac, src: e[0].mac, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src, dst, ttl, id: ipId, protocol: 6, flagsDF: true } },
    { proto: 'tcp', fields: { srcPort: sport, dstPort: dport, seq, ack, flags, mss: 1460 } },
  ]);
  const S = { syn: true }, SA = { syn: true, ack: true };
  const T1 = { insideLocal: WEB.ip, insideGlobal: WEB.pub, outside: '---', proto: '---' };
  const T2 = { insideLocal: `${NVR.ip}:80`, insideGlobal: `${OUT.ip}:8080`, outside: '---', proto: 'tcp' };
  const nat = (...more) => ({ nat: { title: 'NAT table R1', rows: [T1, T2, ...more] } });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 3,
    titleVi: 'Hai dòng NAT tĩnh nằm sẵn trong bảng', tables: nat(),
    explanationVi: `Với PAT (kịch bản s11), bảng NAT chỉ có dòng khi máy BÊN TRONG gửi ra trước, nên người ngoài không tự gọi vào được. NAT tĩnh thì dòng có sẵn từ lúc cấu hình. ` +
      `Dòng 1, một đổi một: ip nat inside source static ${WEB.ip} ${WEB.pub}. ` +
      `Dòng 2, mở một port: ip nat inside source static tcp ${NVR.ip} 80 ${OUT.ip} 8080. Dòng 2 dùng chung IP public của R1, chỉ mượn cổng 8080.`,
    lesson: LESSON });

  const a1 = seg([CLI, OUT], CLI.ip, WEB.pub, 51200, 80, S, 1000, 0, 57);
  sim.capture(a1, 'SYN tới 203.0.113.10:80 (ngoài)');
  sim.emit({ kind: 'transit', fromDevice: 'cli', toDevice: 'r1', side: 'encap', activeLayer: 4,
    titleVi: `Khách mở web: SYN tới ${WEB.pub}:80`, packet: a1, tables: nat(),
    decision: {
      question: `Gói tới R1 có IP đích ${WEB.pub}. R1 sẽ đổi trường nào?`,
      options: ['IP nguồn, thành IP của R1', 'Cổng nguồn', `IP đích, thành ${WEB.ip}`, 'Không đổi gì, chỉ chuyển tiếp'],
      correct: 2,
      explainVi: 'Chiều từ ngoài vào, thứ cần dịch là ĐÍCH: từ inside global về inside local. IP nguồn của khách giữ nguyên, nên log của web server vẫn thấy IP thật của khách.',
    },
    explanationVi: `Khách chỉ biết IP public ${WEB.pub} (thường qua DNS). IP này không gắn trên cổng nào, nhưng R1 vẫn trả lời ARP thay cho nó vì nó nằm trong dải của cổng ngoài.`,
    lesson: LESSON });

  const a2 = seg([IN, WEB], CLI.ip, WEB.ip, 51200, 80, S, 1000, 0, 56, id);
  const F1 = { insideLocal: `${WEB.ip}:80`, insideGlobal: `${WEB.pub}:80`, outside: `${CLI.ip}:51200`, proto: 'tcp' };
  sim.emit({ kind: 'process', atDevice: 'r1', side: 'forward', activeLayer: 3,
    titleVi: `R1 đổi đích: ${WEB.pub} → ${WEB.ip}`, packet: a2, changedFields: diffFields(a1.tree, a2.tree), tables: nat(F1),
    explanationVi: 'Chiều ngoài vào trong, router dịch NAT TRƯỚC rồi mới tra bảng định tuyến theo địa chỉ mới. R1 cũng thêm một dòng chi tiết cho kết nối này. Cổng 80 giữ nguyên vì NAT tĩnh một đổi một chỉ đổi IP.',
    lesson: LESSON });
  sim.capture(a2, 'SYN tới 192.168.10.80:80 (trong)');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'web', side: 'decap', activeLayer: 4,
    titleVi: 'Web server nhận SYN như thể khách gọi thẳng', packet: a2, tables: nat(F1),
    explanationVi: 'Web server phải có default gateway là 192.168.10.1. Thiếu gateway thì SYN vào được nhưng trả lời không ra được. Đây là lỗi rất hay gặp khi mở port.',
    lesson: LESSON });

  const b1 = seg([WEB, IN], WEB.ip, CLI.ip, 80, 51200, SA, 7000, 1001, 64);
  const b2 = seg([OUT, CLI], WEB.pub, CLI.ip, 80, 51200, SA, 7000, 1001, 63, id);
  sim.capture(b1, 'SYN-ACK từ 192.168.10.80 (trong)');
  sim.capture(b2, 'SYN-ACK từ 203.0.113.10 (ngoài)');
  sim.emit({ kind: 'transit', fromDevice: 'web', toDevice: 'r1', side: 'encap', activeLayer: 4,
    titleVi: 'Web server trả lời bằng IP private', packet: b1, tables: nat(F1),
    explanationVi: `Nguồn đang là ${WEB.ip}. Nếu gói ra Internet như vậy, khách sẽ bỏ vì khách đang chờ trả lời từ ${WEB.pub}.`,
    lesson: LESSON });
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'cli', side: 'forward', activeLayer: 3,
    titleVi: `Chiều về: R1 đổi nguồn thành ${WEB.pub}`, packet: b2, changedFields: diffFields(b1.tree, b2.tree), tables: nat(F1),
    explanationVi: 'Chiều ra đổi NGUỒN, chiều vào đổi ĐÍCH, cùng dựa trên một dòng trong bảng. NAT tĩnh dùng được cả hai chiều: web server tự ra Internet cũng mang IP public này.',
    lesson: LESSON });

  const c1 = seg([CLI, OUT], CLI.ip, OUT.ip, 51300, 8080, S, 3000, 0, 57);
  sim.capture(c1, 'SYN tới 203.0.113.1:8080 (ngoài)');
  sim.emit({ kind: 'transit', fromDevice: 'cli', toDevice: 'r1', side: 'encap', activeLayer: 4,
    titleVi: `Mở trang camera: SYN tới ${OUT.ip}:8080`, packet: c1, tables: nat(F1),
    decision: {
      question: `Đích là IP của chính R1, cổng 8080. Sau khi qua R1, đích của gói là gì?`,
      options: [`${NVR.ip}:80`, `${NVR.ip}:8080`, `${WEB.ip}:80`, 'R1 giữ lại vì gói gửi cho nó'],
      correct: 0,
      explainVi: 'Dòng NAT ghi 203.0.113.1:8080 ↔ 192.168.10.90:80, nên đổi cả IP lẫn cổng. Cổng nào không có dòng NAT thì R1 coi là gói gửi cho chính nó.',
    },
    explanationVi: 'Nhiều công ty chỉ có một IP public. Mở port cho phép nhiều dịch vụ dùng chung IP đó, mỗi dịch vụ một cổng.',
    lesson: LESSON });

  const c2 = seg([IN, NVR], CLI.ip, NVR.ip, 51300, 80, S, 3000, 0, 56, id);
  const F2 = { insideLocal: `${NVR.ip}:80`, insideGlobal: `${OUT.ip}:8080`, outside: `${CLI.ip}:51300`, proto: 'tcp' };
  sim.capture(c2, 'SYN tới 192.168.10.90:80 (trong)');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'nvr', side: 'forward', activeLayer: 4,
    titleVi: `R1 đổi cả IP và cổng: 8080 → 80`, packet: c2, changedFields: diffFields(c1.tree, c2.tree), tables: nat(F1, F2),
    explanationVi: 'Đầu ghi camera nghe ở cổng 80 và không biết bên ngoài dùng 8080. TCP checksum phải tính lại vì cổng và IP trong pseudo-header đều đổi.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 4,
    titleVi: 'Mở port là mở cửa: giới hạn ai được vào', tables: nat(F1, F2),
    explanationVi: `Máy quét tự động tìm ra cổng mở trong vài phút tới vài giờ. Camera và đầu ghi lại hay có lỗ hổng, nên cách tốt hơn là vào qua VPN. ` +
      `Nếu vẫn phải mở, đặt ACL trên cổng ngoài. Router IOS xét ACL chiều vào TRƯỚC khi NAT, nên ACL phải ghi IP public: permit tcp host ${CLI.ip} host ${OUT.ip} eq 8080. ` +
      'Mở port mà vẫn không vào được, hãy kiểm lần lượt: IP ngoài của router có đúng là IP public không (nhà mạng dùng CGNAT thì không mở được), server có gateway chưa, tường lửa trên server, rồi thử từ mạng ngoài như 4G vì thử từ trong LAN thường không được.',
    lesson: LESSON });

  return sim.result();
}
