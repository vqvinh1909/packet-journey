// scenarios/s58-etherchannel-lacp.js
// Kịch bản 58 (Switching): gộp 2 dây SW1–SW2 thành Port-channel 1 bằng LACP.
// LACPDU thật (110 byte, Slow Protocols 0x8809); trạng thái Actor/Partner đổi dần tới Collecting + Distributing.
// Đơn giản hoá: chỉ vẽ một đường cho cả 2 dây; chỉ hiện LACPDU trên Gi0/1 (Gi0/2 giống hệt, khác số cổng).

import { Sim } from '../engine/simulate.js';
import { lacpState } from '../protocols/link.js';

const LACP_MAC = '01:80:c2:00:00:02';
const SW1 = { mac: '00:1a:2b:58:00:01', port: '00:1a:2b:58:01:01' };
const SW2 = { mac: '00:1a:2b:58:00:02', port: '00:1a:2b:58:02:01' };
const NONE = { prio: 0, mac: '00:00:00:00:00:00', key: 0, portPrio: 0, port: 0, state: 0 };
// bit trạng thái: 0x01 Activity, 0x04 Aggregation, 0x08 Sync, 0x10 Collecting, 0x20 Distributing, 0x40 Defaulted
const me = (sw, state) => ({ prio: 32768, mac: sw.mac, key: 1, portPrio: 32768, port: 1, state });

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-02_Switching/Bai-10_STP-va-EtherChannel.md',
  label: 'Bài 10 — STP và EtherChannel',
};

export const meta = {
  id: 's58-etherchannel-lacp',
  titleVi: '🔗 EtherChannel: LACP gộp 2 dây thành một',
  titleEn: 'EtherChannel with LACP',
  descriptionVi: 'Hai switch trao LACPDU để thống nhất gộp Gi0/1 và Gi0/2 thành Port-channel 1. Xem các bit trạng thái, cách chia tải theo hash và vì sao STP không chặn dây thứ hai.',
  difficulty: 2,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 260',
    ports: false,
    devices: [
      { id: 'pc', type: 'host', name: 'PC (10.1.1.10)', x: 110, y: 130, color: '#2c5f8a', lines: ['và 50 máy khác'] },
      { id: 'sw1', type: 'switch', name: 'SW1', x: 360, y: 130, lines: ['Po1 = Gi0/1 + Gi0/2', 'mode active'] },
      { id: 'sw2', type: 'switch', name: 'SW2', x: 650, y: 130, lines: ['Po1 = Gi0/1 + Gi0/2', 'mode passive'] },
      { id: 'srv', type: 'host', icon: 'server', name: 'Server', x: 900, y: 130, color: '#2e7d5b', lines: ['10.1.1.100'] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'sw1' }, { id: 'po', a: 'sw1', b: 'sw2', labelMid: '2 × 1 Gbit/s = Po1' }, { id: 'l3', a: 'sw2', b: 'srv' }],
  };
  const sim = new Sim(topology);
  const pdu = (from, actor, partner) => sim.frame([
    { proto: 'ethernet', fields: { dst: LACP_MAC, src: from.port, etherType: 0x8809 } },
    { proto: 'lacp', fields: { actor, partner } },
  ]);
  const st = (rows) => ({ list: { title: 'Trạng thái cổng Gi0/1', cols: ['Switch', 'State', 'Nghĩa'], rows } });

  sim.emit({ kind: 'process', atDevice: 'sw1', side: 'inspect', activeLayer: 2,
    titleVi: 'Cấu hình: `channel-group 1 mode active` trên Gi0/1–2',
    tables: { list: { title: 'Hai đầu có thành EtherChannel không?', cols: ['SW1', 'SW2', 'Kết quả'], rows: [['active', 'active', 'có (LACP)'], ['active', 'passive', 'có (LACP)'], ['passive', 'passive', 'KHÔNG: không ai mở lời'], ['on', 'on', 'có, nhưng không có giao thức kiểm tra'], ['on', 'active', 'KHÔNG']] } },
    explanationVi: 'Không có EtherChannel, STP thấy hai dây song song là vòng lặp và chặn một dây: chỉ dùng được 1 Gbit/s. Gộp thành Port-channel, STP chỉ thấy một cổng logic nên cả hai dây cùng chạy. LACP (chuẩn IEEE) là cách khuyên dùng; PAgP là của riêng Cisco; mode `on` thì gộp luôn mà không hỏi bên kia.',
    lesson: LESSON });

  const s1 = 0x45;
  const p1 = pdu(SW1, me(SW1, s1), NONE);
  sim.capture(p1, 'LACPDU 1: SW1 chưa biết đối tác');
  sim.emit({ kind: 'transit', fromDevice: 'sw1', toDevice: 'sw2', side: 'encap', activeLayer: 2,
    titleVi: 'SW1 (active) gửi LACPDU đầu tiên', packet: p1, tables: st([['SW1', `0x45: ${lacpState(s1)}`, 'đang mở lời, chưa có đối tác']]),
    explanationVi: 'Đích 01:80:c2:00:00:02 là địa chỉ của Slow Protocols: switch không bao giờ chuyển tiếp khung này, chỉ hai đầu dây đọc. Phần Partner toàn số 0 vì SW1 chưa nghe ai. Bit Defaulted = đang dùng giá trị mặc định cho đối tác.',
    lesson: LESSON });

  const s2 = 0x0c;
  const p2 = pdu(SW2, me(SW2, s2), me(SW1, s1));
  sim.capture(p2, 'LACPDU 2: SW2 trả lời');
  sim.emit({ kind: 'transit', fromDevice: 'sw2', toDevice: 'sw1', side: 'encap', activeLayer: 2,
    titleVi: 'SW2 (passive) trả lời, chép thông tin của SW1 vào Partner', packet: p2,
    tables: st([['SW1', `0x45: ${lacpState(s1)}`, ''], ['SW2', `0x0c: ${lacpState(s2)}`, 'không có Activity: chỉ trả lời']]),
    decision: {
      question: 'Nếu cả SW1 và SW2 cùng để `mode passive` thì sao?',
      options: ['Vẫn gộp được', 'Không gộp: không bên nào gửi LACPDU trước', 'Chỉ gộp 1 dây', 'Gộp nhưng STP chặn'],
      correct: 1,
      explainVi: 'Passive chỉ trả lời khi nghe thấy LACPDU. Hai bên cùng chờ thì không có khung nào; hai cổng chạy riêng lẻ và STP chặn một cái.',
    },
    explanationVi: 'Passive không tự mở lời nhưng trả lời ngay khi nghe LACPDU. Partner của SW2 nay là thông tin SW1 vừa gửi: hai bên đã biết nhau. Key 1 khớp với số channel-group.',
    lesson: LESSON });

  const s3 = 0x3d;
  const p3 = pdu(SW1, me(SW1, s3), me(SW2, s2));
  sim.capture(p3, 'LACPDU 3: SW1 sẵn sàng truyền');
  sim.emit({ kind: 'transit', fromDevice: 'sw1', toDevice: 'sw2', side: 'encap', activeLayer: 2,
    titleVi: 'Đã khớp: Synchronization, Collecting, Distributing', packet: p3,
    tables: st([['SW1', `0x3d: ${lacpState(s3)}`, 'gửi và nhận dữ liệu trên cổng này'], ['SW2', '0x3c (lượt kế tiếp)', 'tương tự']]),
    explanationVi: 'Hai bên kiểm tra tốc độ, duplex, VLAN, chế độ trunk của Gi0/1 và Gi0/2 giống nhau, rồi bật Collecting (nhận) và Distributing (gửi). Port-channel 1 lên. Sau đó LACPDU gửi mỗi 30 giây (hoặc 1 giây với `lacp rate fast`) để phát hiện dây hỏng.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'sw1', side: 'inspect', activeLayer: 2,
    titleVi: 'Chia tải: mỗi luồng đi trên một dây theo hash',
    tables: { list: { title: 'port-channel load-balance src-dst-ip', cols: ['Luồng', 'Hash (bit cuối của IP nguồn XOR đích)', 'Dây'], rows: [['10.1.1.10 → 10.1.1.100', '0 XOR 0 = 0', 'Gi0/1'], ['10.1.1.11 → 10.1.1.100', '1 XOR 0 = 1', 'Gi0/2'], ['10.1.1.12 → 10.1.1.100', '0 XOR 0 = 0', 'Gi0/1']] } },
    decision: {
      question: 'PC tải một file lớn từ Server qua Po1 (2 × 1 Gbit/s). Tốc độ tối đa của lần tải đó?',
      options: ['2 Gbit/s', '1 Gbit/s', '500 Mbit/s', 'Tuỳ STP'],
      correct: 1,
      explainVi: 'Cùng IP nguồn, cùng IP đích thì luôn ra cùng một hash, cùng một dây, để gói không bị đảo thứ tự. Po1 nhanh hơn khi có NHIỀU luồng, không làm một luồng nhanh gấp đôi.',
    },
    explanationVi: 'Switch không chia từng gói luân phiên (gói sẽ tới sai thứ tự). Nó băm địa chỉ của mỗi khung để chọn dây. Nhiều máy thì tải chia đều; ít máy thì có thể lệch. Chọn kiểu hash hợp với lưu lượng: src-dst-ip, src-dst-mac, hoặc thêm cổng TCP/UDP.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'sw2', side: 'inspect', activeLayer: 2,
    titleVi: 'Đứt Gi0/2: Po1 vẫn lên, STP không phải tính lại',
    tables: { list: { title: 'show etherchannel summary (rút gọn)', cols: ['Group', 'Port-channel', 'Protocol', 'Ports'], rows: [['1', 'Po1(SU)', 'LACP', 'Gi0/1(P) Gi0/2(D)']] } },
    explanationVi: 'Các luồng của Gi0/2 được băm lại sang Gi0/1 trong vài trăm mili giây. Port-channel vẫn up nên STP không hội tụ lại. Ký hiệu: SU = Layer 2 đang dùng; P = cổng đã gộp; D = down; I = đứng riêng (thường do cấu hình hai đầu lệch nhau).',
    lesson: LESSON });

  return sim.result();
}
