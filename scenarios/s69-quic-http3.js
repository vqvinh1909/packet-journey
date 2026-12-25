// scenarios/s69-quic-http3.js
// Kịch bản 69 (Nền tảng): QUIC và HTTP/3: bắt tay một vòng, luồng độc lập khi mất gói, đổi mạng không đứt kết nối.
// Đơn giản hoá: gói ghi ở phía điện thoại, bỏ NAT và các chặng giữa; phần mã hoá là byte mẫu nên Wireshark không giải mã được;
// chứng chỉ thật thường cần vài datagram, ở đây gộp vào một.

import { Sim } from '../engine/simulate.js';

const WIFI = { mac: '00:1a:2b:69:00:23', ip: '192.168.1.23', port: 55001, gw: '00:1a:2b:69:00:a0' };
const CELL = { mac: '00:1a:2b:69:01:23', ip: '100.72.5.9', port: 55001, gw: '00:1a:2b:69:01:a0' };
const SV = { ip: '198.51.100.43' };
const FIRST = [0x83, 0x94, 0xc8, 0xf0, 0x3e, 0x51, 0x57, 0x08]; // client tự chọn cho gói đầu
const CID_C = [0x1f, 0x22, 0x90, 0x4b, 0xaa, 0x07, 0xd3, 0x10], CID_C2 = [0x66, 0x3a, 0x0c, 0xf5, 0x18, 0x9e, 0x72, 0x04];
const CID_S = [0xf0, 0x67, 0xa5, 0x50, 0x2a, 0x42, 0x62, 0xb5], CID_S2 = [0x2b, 0xd8, 0x71, 0x0e, 0x94, 0xc6, 0x35, 0xaf];

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-01_Nen-tang-mang/Bai-02_Mo-hinh-OSI-TCPIP.md',
  label: 'Bài 02 — OSI và TCP/IP',
};

export const meta = {
  id: 's69-quic-http3',
  titleVi: '⚡ QUIC và HTTP/3: web chạy trên UDP',
  titleEn: 'QUIC and HTTP/3',
  descriptionVi: 'Điện thoại mở một trang web bằng HTTP/3. Bắt tay chỉ một vòng, mất một gói không làm cả trang đứng lại, và chuyển từ Wi-Fi sang 4G mà kết nối không đứt.',
  difficulty: 4,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 300',
    ports: false,
    devices: [
      { id: 'ph', type: 'host', name: 'Điện thoại', x: 120, y: 140, lines: ['trình duyệt'] },
      { id: 'wf', type: 'router', name: 'Wi-Fi nhà', x: 480, y: 50, lines: [WIFI.ip] },
      { id: 'lte', type: 'router', name: 'Mạng 4G', x: 480, y: 220, lines: [CELL.ip] },
      { id: 'sv', type: 'host', icon: 'server', name: 'Web server', x: 860, y: 140, lines: [SV.ip, 'UDP 443'] },
    ],
    links: [
      { id: 'w1', a: 'ph', b: 'wf' }, { id: 'w2', a: 'wf', b: 'sv' },
      { id: 'c1', a: 'ph', b: 'lte' }, { id: 'c2', a: 'lte', b: 'sv' },
    ],
  };
  const sim = new Sim(topology);
  let id = 0x6900;
  const pkt = (up, net, ...q) => sim.frame([
    { proto: 'ethernet', fields: { dst: up ? net.gw : net.mac, src: up ? net.mac : net.gw, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: up ? net.ip : SV.ip, dst: up ? SV.ip : net.ip, ttl: up ? 64 : 54, id: ++id, protocol: 17, flagsDF: true } },
    { proto: 'udp', fields: { srcPort: up ? net.port : 443, dstPort: up ? 443 : net.port } },
    ...q.map((fields) => ({ proto: 'quic', fields }))]);
  const LONG = 25; // header dài với hai CID 8 byte; gói Initial thêm 1 byte độ dài token
  const onWifi = { links: { w1: { cls: 'forwarding' }, w2: { cls: 'forwarding' } } };
  const onCell = { links: { c1: { cls: 'forwarding' }, c2: { cls: 'forwarding' }, w1: { cls: 'blocking', label: 'mất sóng' } } };
  const up = { kind: 'transit', fromDevice: 'ph', toDevice: 'sv', side: 'encap', activeLayer: 4, overlay: onWifi, lesson: LESSON };
  const down = { ...up, fromDevice: 'sv', toDevice: 'ph', side: 'decap' };
  const cmp = { list: { title: 'Số vòng đi về trước khi gửi được yêu cầu web', cols: ['Cách', 'Bắt tay', 'Tổng'], rows: [['HTTP/2: TCP + TLS 1.3', 'TCP 1 vòng, rồi TLS 1 vòng', '2 vòng'], ['HTTP/3: QUIC', 'kết nối và TLS 1.3 chung một vòng', '1 vòng'], ['HTTP/3 vào lại (0-RTT)', 'gửi luôn dữ liệu trong gói đầu', '0 vòng']] } };
  const streams = (a, b, c) => ({ list: { title: 'Các luồng trong kết nối', cols: ['Luồng', 'Nội dung', 'Trạng thái'], rows: [['0', 'trang HTML', a], ['4', 'ảnh bìa', b], ['8', 'file CSS', c]] } });

  sim.emit({ kind: 'process', atDevice: 'ph', side: 'inspect', activeLayer: 7,
    titleVi: 'Trình duyệt biết server có HTTP/3', tables: cmp,
    explanationVi: 'Lần đầu vào trang, trình duyệt thường dùng TCP. Server báo trong header trả lời: alt-svc: h3=":443", nghĩa là "tôi có HTTP/3 ở UDP 443". Lần sau trình duyệt thử QUIC. Bản ghi DNS loại HTTPS cũng báo được điều này ngay từ lần đầu.',
    lesson: LESSON });

  const i1 = pkt(true, WIFI, { type: 'initial', dcid: FIRST, scid: CID_C, pn: 0, size: 1200 - LONG - 1, what: 'TLS 1.3 ClientHello (tên miền, ALPN h3, khoá công khai tạm), rồi byte đệm cho đủ 1200' });
  sim.capture(i1, 'QUIC Initial (ClientHello)');
  sim.emit({ ...up, titleVi: 'Gói Initial: mở kết nối và gửi luôn ClientHello', packet: i1, tables: cmp,
    decision: {
      question: 'ClientHello ở đây chỉ vài trăm byte. Vì sao gói UDP này được đệm lên 1200 byte?',
      options: ['Để che độ dài tên miền', 'UDP bắt buộc tối thiểu 1200 byte', 'Để server không bị lợi dụng khuếch đại DDoS, và để thử đường đi có chở nổi gói cỡ này', 'Để checksum chính xác hơn'],
      correct: 2,
      explainVi: 'Trước khi xác minh địa chỉ client, server chỉ được gửi tối đa gấp 3 lần số byte đã nhận. Gói đầu càng nhỏ thì server càng khó trả lời, và kẻ giả IP nguồn cũng không lợi dụng được nhiều.',
    },
    explanationVi: 'TCP phải bắt tay xong mới tới lượt TLS. QUIC gộp hai việc vào một gói. Phần Initial có mã hoá nhưng khoá tính từ Connection ID nằm ngay trong gói, nên thiết bị giữa đường vẫn đọc được tên miền (SNI).' });

  const hs = pkt(false, WIFI,
    { type: 'initial', dcid: CID_C, scid: CID_S, pn: 0, size: 140, what: 'ACK và TLS ServerHello' },
    { type: 'handshake', dcid: CID_C, scid: CID_S, pn: 0, size: 1200 - (LONG + 1 + 140) - LONG, what: 'chứng chỉ, chữ ký và Finished của server' });
  sim.capture(hs, 'QUIC Initial + Handshake (ServerHello)');
  sim.emit({ ...down, titleVi: 'Server trả lời: hai gói QUIC trong một datagram UDP', packet: hs, tables: cmp,
    explanationVi: 'Gói Initial mang ServerHello, gói Handshake mang chứng chỉ và đã mã hoá bằng khoá thật. Server chọn Connection ID của mình (0xf067…). Từ đây điện thoại ghi mã này vào mọi gói gửi tới server.' });

  const g = pkt(true, WIFI, { type: 'handshake', dcid: CID_S, scid: CID_C, pn: 0, size: 60, what: 'ACK và Finished của client' }, { type: '1rtt', dcid: CID_S, pn: 0, size: 120, what: 'HTTP/3 GET / trên luồng 0, GET ảnh trên luồng 4, GET CSS trên luồng 8' });
  sim.capture(g, 'QUIC Handshake + 1-RTT (HTTP/3 GET)');
  sim.emit({ ...up, titleVi: 'Mới một vòng đi về đã gửi được yêu cầu web', packet: g, tables: streams('đang xin', 'đang xin', 'đang xin'),
    explanationVi: 'Ba yêu cầu đi trên ba luồng (stream) của cùng một kết nối. Client mở luồng số 0, 4, 8… Server gửi trả lời trên đúng luồng đó. Header HTTP được nén bằng QPACK.' });

  const s0 = pkt(false, WIFI, { type: '1rtt', dcid: CID_C, pn: 1, size: 1100, what: 'luồng 0: trang HTML; kèm Connection ID dự phòng cho client dùng sau (NEW_CONNECTION_ID)' });
  const s8 = pkt(false, WIFI, { type: '1rtt', dcid: CID_C, pn: 3, size: 700, what: 'luồng 8: file CSS' });
  sim.capture(s0, 'QUIC 1-RTT: HTML (pn 1)');
  sim.capture(s8, 'QUIC 1-RTT: CSS (pn 3), thiếu pn 2');
  sim.emit({ ...down, titleVi: 'Gói chứa ảnh bị mất, gói CSS vẫn tới', packet: s8, tables: streams('✓ đủ', 'THIẾU (gói số 2 mất)', '✓ đủ, dùng được ngay'),
    decision: {
      question: 'Gói số 2 (ảnh, luồng 4) mất trên đường. File CSS ở gói số 3 thì sao?',
      options: ['Trình duyệt dùng được ngay', 'Phải chờ gói số 2 được gửi lại', 'Bị bỏ và phải xin lại', 'Cả kết nối bắt đầu lại'],
      correct: 0,
      explainVi: 'QUIC giữ thứ tự riêng cho từng luồng. Với HTTP/2 trên TCP, mọi thứ nằm chung một dãy byte nên mất một đoạn là tất cả phải chờ (head-of-line blocking).',
    },
    explanationVi: 'Điện thoại thấy số gói nhảy từ 1 sang 3 nên biết thiếu số 2, và báo lại trong khung ACK. Mạng càng hay rớt gói, lợi ích này càng rõ.' });

  const s4 = pkt(false, WIFI, { type: '1rtt', dcid: CID_C, pn: 4, size: 1100, what: 'luồng 4: gửi lại dữ liệu ảnh' });
  sim.capture(s4, 'QUIC 1-RTT: gửi lại ảnh (pn 4)');
  sim.emit({ ...down, titleVi: 'Gửi lại ảnh trong một gói mang số MỚI', packet: s4, tables: streams('✓ đủ', '✓ đủ', '✓ đủ'),
    explanationVi: 'TCP gửi lại với đúng số thứ tự cũ (kịch bản s61), nên khi nhận ACK không biết đó là của lần gửi nào. QUIC luôn dùng số gói mới, còn vị trí dữ liệu trong luồng thì ghi riêng. Nhờ vậy đo độ trễ chính xác hơn.' });

  const mv = pkt(true, CELL, { type: '1rtt', dcid: CID_S2, pn: 5, size: 1191, what: 'PATH_CHALLENGE (thử đường mới) và yêu cầu tiếp theo, đệm cho đủ cỡ' });
  sim.capture(mv, 'QUIC 1-RTT từ mạng 4G (đổi IP)');
  sim.emit({ ...up, overlay: onCell, titleVi: `Ra khỏi nhà: chuyển sang 4G, IP nguồn thành ${CELL.ip}`, packet: mv,
    tables: { list: { title: 'Server nhận ra kết nối bằng gì?', cols: ['Giao thức', 'Khoá nhận diện', 'Khi đổi IP'], rows: [['TCP', 'IP và cổng hai đầu', 'đứt, phải kết nối lại'], ['QUIC', 'Connection ID', 'vẫn chạy tiếp']] } },
    decision: {
      question: 'IP nguồn đã đổi hẳn. Server làm sao biết đây vẫn là kết nối cũ?',
      options: ['Nhờ tên miền trong gói', 'Nhờ Connection ID server đã cấp', 'Không biết, phải bắt tay lại', 'Nhờ địa chỉ MAC của điện thoại'],
      correct: 1,
      explainVi: 'Client dùng một Connection ID dự phòng mà server đã cấp từ trước. Đổi sang mã mới khi đổi mạng để người quan sát không ghép được hai nơi là cùng một người.',
    },
    explanationVi: 'Cuộc gọi video hay lượt tải file đang dở không bị ngắt. Server chưa tin ngay địa chỉ mới mà phải thử trước.' });

  const pr = pkt(false, CELL, { type: '1rtt', dcid: CID_C2, pn: 5, size: 1191, what: 'PATH_RESPONSE và PATH_CHALLENGE của server' });
  sim.capture(pr, 'QUIC PATH_RESPONSE');
  sim.emit({ ...down, overlay: onCell, titleVi: 'Server xác nhận đường mới', packet: pr,
    explanationVi: 'Server cũng gửi một thử thách riêng tới IP mới và chờ trả lời đúng. Nhờ vậy kẻ xấu không thể giả IP để bắt server dội dữ liệu vào người khác.' });

  sim.emit({ kind: 'process', atDevice: 'sv', side: 'inspect', activeLayer: 4,
    titleVi: 'Người quản trị mạng cần biết gì về QUIC',
    explanationVi: 'Gần như mọi thứ trong QUIC đều được mã hoá, kể cả số gói và ACK, nên firewall khó soi nội dung. Nhiều công ty vì thế chặn UDP 443. Khi đó trình duyệt tự quay về TCP 443 với HTTP/2, người dùng gần như không nhận ra. ' +
      'Nếu cho phép QUIC, nhớ để thời gian giữ phiên UDP trên firewall đủ dài. Xem trang đang dùng giao thức nào: mở DevTools (F12), thẻ Network, bật cột Protocol; h3 là HTTP/3, h2 là HTTP/2. Trong Wireshark lọc bằng quic.',
    lesson: LESSON });

  return sim.result();
}
