// scenarios/s61-tcp-reliability.js
// Kịch bản 61 (Nền tảng): TCP giữ cho dữ liệu đủ và đúng thứ tự: số thứ tự, ACK tích luỹ,
// mất gói → 3 ACK trùng → gửi lại nhanh; cửa sổ nhận = 0; đóng kết nối bằng FIN.
// Đơn giản hoá: MSS 1000 byte, bỏ bắt tay mở kết nối (xem s14), bỏ tuỳ chọn SACK và timestamp.

import { Sim } from '../engine/simulate.js';

const CL = { mac: '00:1a:2b:61:00:10', ip: '192.168.1.10', port: 50123 };
const SV = { mac: '00:1a:2b:61:00:80', ip: '192.168.1.80', port: 80 };
const MSS = 1000;

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-01_Nen-tang-mang/Bai-02_Mo-hinh-OSI-TCPIP.md',
  label: 'Bài 02 — OSI và TCP/IP',
};

export const meta = {
  id: 's61-tcp-reliability',
  titleVi: '📦 TCP: mất gói, ACK trùng, gửi lại, cửa sổ và đóng kết nối',
  titleEn: 'TCP reliability',
  descriptionVi: 'Server gửi 5 đoạn dữ liệu, đoạn 2 bị mất. Theo dõi số thứ tự, ACK tích luỹ, 3 ACK trùng kích hoạt gửi lại nhanh, cửa sổ nhận về 0, và 4 bước FIN đóng kết nối.',
  difficulty: 3,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 240',
    ports: false,
    devices: [
      { id: 'cl', type: 'host', name: 'Client', x: 130, y: 120, color: '#2c5f8a', lines: [`${CL.ip}:${CL.port}`] },
      { id: 'sw', type: 'switch', name: 'SW (nghẽn)', x: 500, y: 120, lines: ['bộ đệm đầy, bỏ 1 gói'] },
      { id: 'sv', type: 'host', icon: 'server', name: 'Web server', x: 870, y: 120, color: '#2e7d5b', lines: [`${SV.ip}:${SV.port}`] },
    ],
    links: [{ id: 'l1', a: 'cl', b: 'sw' }, { id: 'l2', a: 'sw', b: 'sv' }],
  };
  const sim = new Sim(topology);
  let ipId = [0x6100, 0x6180];
  const seg = (fromSv, seq, ack, flags, len = 0, window = 64000) => {
    const [a, b] = fromSv ? [SV, CL] : [CL, SV];
    return sim.frame([
      { proto: 'ethernet', fields: { dst: b.mac, src: a.mac, etherType: 0x0800 } },
      { proto: 'ipv4', fields: { src: a.ip, dst: b.ip, ttl: 64, id: ++ipId[fromSv ? 1 : 0], protocol: 6, flagsDF: true } },
      { proto: 'tcp', fields: { srcPort: a.port, dstPort: b.port, seq, ack, flags, window } },
      ...(len ? [{ proto: 'raw', fields: { data: new Array(len).fill(0x41), desc: `${len} byte nội dung file.` } }] : []),
    ]);
  };
  const A = { ack: true }, PA = { psh: true, ack: true };
  const S = 5001; // số thứ tự byte đầu của file
  const at = (i) => S + i * MSS;
  const recv = (rows) => ({ list: { title: 'Bộ đệm nhận của client', cols: ['Đoạn', 'Byte', 'Trạng thái'], rows } });
  const R = [['1', `${at(0)}–${at(1) - 1}`, 'đã nhận'], ['2', `${at(1)}–${at(2) - 1}`, 'THIẾU'], ['3', `${at(2)}–${at(3) - 1}`, 'giữ chờ'], ['4', `${at(3)}–${at(4) - 1}`, 'giữ chờ'], ['5', `${at(4)}–${at(5) - 1}`, 'giữ chờ']];

  sim.emit({ kind: 'process', atDevice: 'sv', side: 'inspect', activeLayer: 4,
    titleVi: 'Kết nối đã mở; server gửi file thành 5 đoạn 1000 byte',
    explanationVi: `Sau bắt tay 3 bước (kịch bản s14), số thứ tự đầu của server là ${S}. Mỗi đoạn mang Sequence Number = số của byte đầu tiên trong đoạn. Server được gửi liền nhiều đoạn mà chưa cần ACK, miễn là tổng chưa vượt cửa sổ nhận client báo (64000 byte).`,
    lesson: LESSON });

  const d1 = seg(true, at(0), 1001, PA, MSS);
  sim.capture(d1, 'Đoạn 1 (seq 5001)');
  sim.emit({ kind: 'transit', fromDevice: 'sv', toDevice: 'cl', side: 'encap', activeLayer: 4,
    titleVi: `Đoạn 1: seq ${at(0)}, 1000 byte`, packet: d1, tables: recv([R[0]]),
    explanationVi: `Byte ${at(0)} tới ${at(1) - 1}. Client sẽ báo ACK ${at(1)}: "tôi đã có mọi thứ trước byte ${at(1)}, gửi tiếp từ đó".`,
    lesson: LESSON });

  sim.capture(seg(false, 1001, at(1), A), 'ACK 6001');
  const d2 = seg(true, at(1), 1001, PA, MSS); // mất trước khi tới client nên không có trong pcap
  sim.emit({ kind: 'transit', fromDevice: 'sv', toDevice: 'sw', side: 'encap', activeLayer: 4,
    titleVi: `Đoạn 2 (seq ${at(1)}) bị switch bỏ vì bộ đệm đầy`, packet: d2,
    explanationVi: 'Mất gói ở mạng IP là bình thường: hàng đợi đầy, lỗi đường truyền. IP không báo cho ai. TCP ở hai đầu phải tự phát hiện. Đoạn 3, 4, 5 vẫn đi tiếp.',
    lesson: LESSON });

  let dup;
  for (let i = 2; i < 5; i++) {
    sim.capture(seg(true, at(i), 1001, PA, MSS), `Đoạn ${i + 1} (seq ${at(i)})`);
    dup = seg(false, 1001, at(1), A);
    sim.capture(dup, `ACK 6001 trùng lần ${i - 1}`);
  }
  sim.emit({ kind: 'transit', fromDevice: 'cl', toDevice: 'sv', side: 'encap', activeLayer: 4,
    titleVi: `Đoạn 3, 4, 5 tới: mỗi lần client lại gửi ACK ${at(1)}`, packet: dup, tables: recv(R),
    decision: {
      question: `Client đã có byte ${at(2)} tới ${at(5) - 1}. Sao vẫn ACK ${at(1)}?`,
      options: ['Client bị lỗi', 'ACK là tích luỹ: chỉ báo phần liền mạch, còn thiếu đoạn 2', 'Để server gửi chậm lại', 'Vì cửa sổ bằng 0'],
      correct: 1,
      explainVi: 'ACK nói "tôi có ĐỦ mọi byte trước số này". Thiếu đoạn 2 thì không được nhảy qua. Đoạn 3–5 được giữ trong bộ đệm, không bỏ.',
    },
    explanationVi: `Ba ACK giống hệt nhau (ACK trùng) đến server. Đây là tín hiệu: "có gì đó sau ${at(1)} đã tới, nhưng ${at(1)} thì chưa".`,
    lesson: LESSON });

  const re = seg(true, at(1), 1001, PA, MSS);
  sim.capture(re, 'Gửi lại đoạn 2 (fast retransmit)');
  sim.emit({ kind: 'transit', fromDevice: 'sv', toDevice: 'cl', side: 'encap', activeLayer: 4,
    titleVi: `3 ACK trùng: server gửi lại ngay đoạn seq ${at(1)}`, packet: re,
    decision: {
      question: 'Vì sao server không chờ hết giờ (timeout) rồi mới gửi lại?',
      options: ['Chờ timeout mất quá lâu; 3 ACK trùng đã đủ cho biết gói nào mất', 'Vì timeout bị tắt', 'Vì UDP', 'Không có lý do'],
      correct: 0,
      explainVi: 'Retransmission timeout thường từ 200 ms tới vài giây. Fast retransmit gửi lại ngay khi đủ bằng chứng. Server cũng giảm tốc độ gửi (cửa sổ tắc nghẽn) vì mất gói nghĩa là mạng đang nghẽn.',
    },
    explanationVi: 'Gói gửi lại giống gói cũ: cùng số thứ tự, cùng nội dung. Chỉ IP ID khác. Wireshark đánh dấu "TCP Fast Retransmission" và "TCP Dup ACK".',
    lesson: LESSON });

  const ack = seg(false, 1001, at(5), A);
  sim.capture(ack, 'ACK 10001 (tích luỹ)');
  sim.emit({ kind: 'transit', fromDevice: 'cl', toDevice: 'sv', side: 'encap', activeLayer: 4,
    titleVi: `Lấp chỗ trống: một ACK ${at(5)} xác nhận cả 4 đoạn`, packet: ack,
    tables: recv(R.map(([a, b]) => [a, b, 'đã nhận'])),
    explanationVi: `Đoạn 2 vào đúng chỗ trống; đoạn 3–5 đã có sẵn. Client nhảy thẳng tới ACK ${at(5)}. Ứng dụng nhận được file đủ và đúng thứ tự, không biết đã có gói mất.`,
    lesson: LESSON });

  const zw = seg(false, 1001, at(5), A, 0, 0);
  sim.capture(zw, 'Cửa sổ nhận = 0');
  sim.emit({ kind: 'transit', fromDevice: 'cl', toDevice: 'sv', side: 'encap', activeLayer: 4,
    titleVi: 'Ứng dụng client đọc chậm: báo Window = 0', packet: zw,
    explanationVi: 'Trường Window cho biết client còn chứa thêm được bao nhiêu byte. Bằng 0 nghĩa là "dừng gửi". Server dừng, thỉnh thoảng gửi gói thăm dò 1 byte; khi client đọc bớt, nó gửi ACK với Window lớn hơn và việc truyền tiếp tục. Đây là kiểm soát luồng (flow control), khác kiểm soát tắc nghẽn ở bước trước.',
    lesson: LESSON });

  const f1 = seg(true, at(5), 1001, { fin: true, ack: true });
  sim.capture(f1, 'FIN từ server');
  sim.emit({ kind: 'transit', fromDevice: 'sv', toDevice: 'cl', side: 'encap', activeLayer: 4,
    titleVi: 'Gửi xong: server gửi FIN', packet: f1,
    explanationVi: `FIN nghĩa là "tôi hết dữ liệu để gửi". FIN chiếm 1 số thứ tự, nên client sẽ ACK ${at(5) + 1}. Mỗi chiều đóng riêng: client vẫn có thể gửi tiếp nếu còn dữ liệu.`,
    lesson: LESSON });

  const f2 = seg(false, 1001, at(5) + 1, { fin: true, ack: true });
  sim.capture(f2, 'FIN + ACK từ client');
  sim.emit({ kind: 'transit', fromDevice: 'cl', toDevice: 'sv', side: 'encap', activeLayer: 4,
    titleVi: 'Client xác nhận FIN và gửi FIN của mình', packet: f2,
    tables: { list: { title: 'Đóng kết nối 4 bước (2 bước gộp làm một ở đây)', cols: ['Bước', 'Gói', 'Trạng thái'], rows: [['1', 'Server → FIN', 'server: FIN_WAIT_1'], ['2 + 3', 'Client → ACK + FIN', 'client: LAST_ACK'], ['4', `Server → ACK ${1002}`, 'server: TIME_WAIT 2 × MSL rồi mới xoá']] } },
    explanationVi: 'ACK và FIN của client đi chung một gói. Server gửi ACK cuối và giữ trạng thái TIME_WAIT một lúc để bắt các gói lạc tới muộn. Muốn huỷ ngay thì dùng RST, nhưng khi đó dữ liệu đang trên đường có thể mất.',
    lesson: LESSON });

  return sim.result();
}
