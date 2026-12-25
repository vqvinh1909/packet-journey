// i18n/layers-header.js — soi từng header của gói tin trong hoạt cảnh OSI: mỗi trường dài bao nhiêu bit, giá trị ở bước đó, ý nghĩa.
// Giá trị là số minh hoạ nhưng khớp nhau: độ dài cộng đúng, checksum của IP tính thật.
import { side } from './layers.js';
import { internetChecksum } from '../packet/checksum.js';

const MAC = { pc: '001a.2b3c.4d5e', lan: '001a.2b3c.0001', wan: '001a.2b3c.0002', server: '001a.2b3c.00aa', printer: '001a.2b3c.0077', all: 'ffff.ffff.ffff' };
const GATEWAY = '192.168.1.1', NAT_IP = '203.0.113.5';
const SIZE = { web: [200, 1000], dns: [34, 50] }; // byte dữ liệu lượt đi, lượt về
const hex = (n) => '0x' + n.toString(16).padStart(4, '0');

function ipFields(j, nat) {
  const pc = side(j, nat).outside ? NAT_IP : j.pcIp ?? '192.168.1.10', server = j.udp ? '10.0.0.53' : '10.0.0.5';
  const [src, dst] = j.back ? [server, pc] : [pc, server], ttl = j.hop === 1 ? 64 : 63, proto = j.udp ? 17 : 6;
  const len = 20 + (j.udp ? 8 : 20) + SIZE[j.udp ? 'dns' : 'web'][+j.back], id = j.back ? 0x5a21 : 0x1c46;
  const sum = internetChecksum(Uint8Array.from([0x45, 0, len >> 8, len & 255, id >> 8, id & 255, 0x40, 0, ttl, proto, 0, 0, ...src.split('.'), ...dst.split('.')]));
  return { src, dst, ttl, proto, len, id, sum };
}

// Mỗi phần: [tên đầy đủ, ghi chú, hàm trả các dòng [trường, số bit, giá trị, ý nghĩa]].
const HEADERS = {
  eth: ['Header Ethernet', 'Chỉ dùng cho một chặng. Router bỏ đi rồi đóng header mới.', (j) => {
    const { near } = side(j), [pc, router] = j.arp || near ? [j.toPrinter ? MAC.printer : MAC.pc, MAC.lan] : [MAC.server, MAC.wan];
    const fromRouter = j.arp ? j.arp === 'reply' : near === j.back; // router là bên gửi: gần PC ở chiều về, gần máy chủ ở chiều đi
    const [src, dst] = fromRouter ? [router, pc] : [pc, j.arp ? MAC.all : router];
    return [
      ['MAC đích', 48, dst, dst === MAC.all ? 'Địa chỉ broadcast: mọi máy trong VLAN đều nhận.' : 'Máy nhận ở chặng này. Đứng đầu để switch đọc được sớm.'],
      ['MAC nguồn', 48, src, 'Máy gửi ở chặng này. Switch đọc nó để biết máy nào ở cổng nào.'],
      ['EtherType', 16, j.arp ? '0x0806' : '0x0800', `Bên trong là ${j.arp ? 'ARP' : 'IPv4'}.${j.parts.includes('tag') ? ' Khi có nhãn VLAN, trường này nằm sau nhãn.' : ''}`],
    ];
  }],
  tag: ['Nhãn VLAN 802.1Q', 'Chèn vào giữa MAC nguồn và EtherType, chỉ có trên đường trunk.', () => [
    ['TPID', 16, '0x8100', 'Báo rằng khung này có gắn nhãn VLAN.'],
    ['PCP', 3, '0', 'Mức ưu tiên từ 0 đến 7. Thoại thường dùng 5.'],
    ['DEI', 1, '0', 'Bằng 1 thì khi nghẽn, khung này bị bỏ trước.'],
    ['VLAN ID', 12, '10', 'Số VLAN. Có 12 bit nên dùng được từ 1 đến 4094.'],
  ]],
  arp: ['Gói ARP', 'Đi thẳng trong khung Ethernet, không có header IP.', (j) => {
    const ask = j.arp === 'ask', pc = [MAC.pc, j.pcIp ?? '192.168.1.10'], router = [MAC.lan, GATEWAY];
    const [from, to] = ask ? [pc, ['0000.0000.0000', GATEWAY]] : [router, pc];
    return [
      ['Loại phần cứng', 16, '1', 'Ethernet.'],
      ['Loại giao thức', 16, '0x0800', 'Đang hỏi cho địa chỉ IPv4.'],
      ['Độ dài MAC', 8, '6', 'MAC dài 6 byte.'],
      ['Độ dài IP', 8, '4', 'IPv4 dài 4 byte.'],
      ['Opcode', 16, ask ? '1' : '2', ask ? 'Đây là câu hỏi (request).' : 'Đây là câu trả lời (reply).'],
      ['MAC người gửi', 48, from[0], ask ? 'MAC của PC. Router ghi luôn vào bảng ARP của mình.' : 'Đây là thứ PC đang cần.'],
      ['IP người gửi', 32, from[1], ask ? 'IP của PC.' : 'IP của router.'],
      ['MAC cần tìm', 48, to[0], ask ? 'Chưa biết nên để toàn số 0.' : 'MAC của PC, máy đã hỏi.'],
      ['IP cần tìm', 32, to[1], ask ? 'Hỏi: ai đang giữ IP này?' : 'IP của máy đã hỏi.'],
    ];
  }],
  ip: ['Header IP', 'Giữ nguyên từ đầu tới cuối đường, trừ TTL, checksum và những gì NAT đổi.', (j, nat) => {
    const f = ipFields(j, nat);
    return [
      ['Version', 4, '4', 'IPv4.'],
      ['IHL', 4, '5', 'Header dài 5 × 4 = 20 byte.'],
      ['DSCP và ECN', 8, '0', 'Mức ưu tiên (QoS). 0 là bình thường.'],
      ['Total Length', 16, `${f.len}`, `Cả gói IP: 20 byte IP + ${j.udp ? '8 byte UDP' : '20 byte TCP'} + ${SIZE[j.udp ? 'dns' : 'web'][+j.back]} byte dữ liệu.`],
      ['Identification', 16, hex(f.id), 'Số hiệu của gói, dùng để ghép lại nếu bị cắt nhỏ.'],
      ['Flags', 3, 'DF', 'Don\'t Fragment: không được cắt nhỏ gói này.'],
      ['Fragment Offset', 13, '0', 'Vị trí của mảnh. Gói không bị cắt nên bằng 0.'],
      ['TTL', 8, `${f.ttl}`, 'Mỗi router trừ 1. Về 0 thì gói bị bỏ, để gói không chạy vòng mãi.'],
      ['Protocol', 8, `${f.proto}`, `Bên trong là ${j.udp ? 'UDP' : 'TCP'}.`],
      ['Header Checksum', 16, hex(f.sum), 'Kiểm lỗi cho riêng header IP. TTL đổi thì phải tính lại.'],
      ['IP nguồn', 32, f.src, f.src === NAT_IP ? 'Địa chỉ của router, do NAT thay vào.' : 'Máy gửi ban đầu.'],
      ['IP đích', 32, f.dst, f.dst === NAT_IP ? 'Địa chỉ của router. NAT sẽ đổi lại thành IP của PC.' : 'Máy nhận cuối cùng. Router đọc trường này để chọn đường.'],
    ];
  }],
  tcp: ['Header TCP', 'Số thứ tự ở đây chọn cho dễ đọc và bỏ qua phần bắt tay TLS. Thực tế số bắt đầu là ngẫu nhiên.', (j, nat) => {
    const pc = side(j, nat).outside ? 40001 : 51000, back = j.back || j.hs === 'SYN, ACK';
    const [seq, ack] = { SYN: [1000, 0], 'SYN, ACK': [5000, 1001], ACK: [1001, 5001] }[j.hs] ?? (j.back ? [5001, 1201] : [1001, 5001]);
    return [
      ['Cổng nguồn', 16, `${back ? 443 : pc}`, back ? 'HTTPS.' : 'Số tạm, để nhận ra đúng cửa sổ trình duyệt.'],
      ['Cổng đích', 16, `${back ? pc : 443}`, back ? 'Cổng mà PC đã dùng để hỏi.' : 'HTTPS.'],
      ['Sequence Number', 32, `${seq}`, j.hs?.startsWith('SYN') ? 'Số bắt đầu của bên gửi. SYN tính là 1 byte.' : 'Số thứ tự của byte đầu tiên trong đoạn này.'],
      ['Acknowledgment Number', 32, `${ack}`, ack ? `Đã nhận đủ tới byte ${ack - 1}, chờ byte ${ack}.` : 'Chưa nhận được gì nên chưa dùng.'],
      ['Data Offset', 4, '5', 'Header dài 5 × 4 = 20 byte. Gói SYN thật thường dài hơn vì có thêm tuỳ chọn như MSS.'],
      ['Dự phòng', 4, '0', 'Để dành.'],
      ['Cờ', 8, j.hs ?? 'PSH, ACK', { SYN: 'Xin mở kết nối.', 'SYN, ACK': 'Đồng ý, và cũng xin mở chiều ngược lại.', ACK: 'Đã nhận. Kết nối mở xong.' }[j.hs] ?? 'ACK: có báo đã nhận. PSH: giao ngay cho ứng dụng.'],
      ['Window', 16, '64240', 'Còn nhận được chừng này byte rồi mới cần chờ báo tiếp.'],
      ['Checksum', 16, 'tính trên cả đoạn', 'Gồm cả IP nguồn, IP đích, nên NAT đổi địa chỉ thì phải tính lại.'],
      ['Urgent Pointer', 16, '0', 'Gần như không còn dùng.'],
    ];
  }],
  udp: ['Header UDP', 'Chỉ có 4 trường. Không số thứ tự, không cờ, không ACK như TCP.', (j, nat) => {
    const pc = side(j, nat).outside ? 40001 : 51000;
    return [
      ['Cổng nguồn', 16, `${j.back ? 53 : pc}`, j.back ? 'DNS.' : 'Số tạm, để nhận lại câu trả lời.'],
      ['Cổng đích', 16, `${j.back ? pc : 53}`, j.back ? 'Cổng mà PC đã dùng để hỏi.' : 'DNS.'],
      ['Length', 16, `${8 + SIZE.dns[+j.back]}`, `8 byte header + ${SIZE.dns[+j.back]} byte dữ liệu.`],
      ['Checksum', 16, 'tính trên cả gói', 'Phát hiện hỏng, nhưng UDP không gửi lại.'],
    ];
  }],
  data: ['Dữ liệu', '', (j) => {
    if (j.udp) return [
      ['ID', 16, '0x2b1f', 'Câu trả lời phải mang đúng số này.'],
      ['Flags', 16, j.back ? '0x8180' : '0x0100', j.back ? 'Đây là câu trả lời, không có lỗi.' : 'Đây là câu hỏi, nhờ máy chủ tìm giúp tới cùng.'],
      ['Câu hỏi', 0, 'shop.example.com, loại A', 'Loại A là hỏi địa chỉ IPv4.'],
      ...(j.back ? [['Trả lời', 0, '10.0.0.5', 'IP của trang web.'], ['TTL', 32, '300', 'PC được nhớ câu trả lời này 300 giây. Khác với TTL của IP.']] : []),
    ];
    if (j.lock) return [
      ['Loại', 8, '23', 'Dữ liệu ứng dụng, đã mã hoá.'],
      ['Phiên bản', 16, '0x0303', 'TLS 1.2. TLS 1.3 cũng ghi số này để thiết bị cũ không chặn.'],
      ['Length', 16, `${SIZE.web[+j.back] - 5}`, 'Độ dài phần mã hoá, tính bằng byte.'],
      ['Nội dung', 0, '9f 3a c1 7e 04 …', 'Người ở giữa đường chỉ thấy như thế này.'],
    ];
    return j.back ? [['Dòng đầu', 0, 'HTTP/1.1 200 OK', 'Mã 200: thành công.'], ['Content-Type', 0, 'text/html', 'Nội dung là một trang web.'], ['Nội dung', 0, '<html>…', 'Trang để trình duyệt vẽ ra.']]
      : [['Dòng đầu', 0, 'GET / HTTP/1.1', 'Xin trang chủ.'], ['Host', 0, 'shop.example.com', 'Tên trang, vì một máy chủ có thể chứa nhiều trang.']];
  }],
  fcs: ['FCS', 'Nằm ở cuối khung.', () => [['CRC-32', 32, 'tính trên cả khung', 'Bên nhận tính lại, lệch thì bỏ khung. Khung đổi, như thêm nhãn VLAN hay thay MAC, thì phải tính lại.']]],
};

/** Header `part` của gói ở bước `at`, hoặc null nếu bước đó gói không có phần này. Phần tử thứ năm của mỗi dòng: vừa đổi so với lần trước. */
export function header(path, at, part, nat) {
  const j = path[at], [name, note, read] = HEADERS[part];
  if (!j.parts.includes(part)) return null;
  const before = path.slice(0, at).findLast((p) => p.parts.includes(part) && p.back === j.back && p.arp === j.arp && !p.hs && !j.hs);
  const old = before && new Map(read(before, nat).map(([k, , v]) => [k, v]));
  const rows = read(j, nat).map((r) => [...r, !!old && old.has(r[0]) && old.get(r[0]) !== r[2]]);
  return { name, note, bytes: part === 'data' ? 0 : rows.reduce((s, r) => s + r[1], 0) / 8, rows };
}
