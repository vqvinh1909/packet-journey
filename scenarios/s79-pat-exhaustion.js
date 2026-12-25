// scenarios/s79-pat-exhaustion.js
// Kịch bản 79 (Sự cố): cạn cổng PAT. Kết nối cũ vẫn chạy, kết nối mới thất bại.
// Đơn giản hoá: coi mỗi IP public có 64512 cổng (1024–65535) cho TCP; số liệu bảng NAT là ví dụ.

import { story, tbl, ask, cut, good, ipLayers, tcp } from './_fault.js';
import { meta as pat } from './s11-nat-pat.js';

const A = { mac: '00:1a:2b:79:00:10', ip: '10.0.0.10' };
const B = { mac: '00:1a:2b:79:00:20', ip: '10.0.0.20' };
const BAD = { mac: '00:1a:2b:79:00:66', ip: '10.0.0.66' };
const R1 = { mac: '00:1a:2b:79:00:01', wan: '00:1a:2b:79:00:02', ip: '203.0.113.1' };
const NH = '00:1a:2b:79:00:99', WEB = '198.51.100.80';

export const meta = {
  id: 's79-pat-exhaustion',
  titleVi: '🚪 Sự cố: hết cổng NAT, người đang vào thì được, người mới thì không',
  titleEn: 'PAT port exhaustion',
  descriptionVi: 'Giữa buổi sáng, nhiều người báo không mở được trang mới, trong khi cuộc họp video đang chạy vẫn mượt. Xem bảng NAT đầy lên vì một máy và cách giới hạn.',
  difficulty: 3,
  lesson: pat.lesson,
};

export function build() {
  const s = story({
    viewBox: '0 0 1000 360',
    devices: [
      { id: 'a', type: 'host', name: 'PC-A (đang họp)', x: 130, y: 60, lines: [A.ip] },
      { id: 'b', type: 'host', name: 'PC-B', x: 130, y: 180, lines: [B.ip] },
      { id: 'bad', type: 'host', name: 'Máy nhiễm mã độc', x: 130, y: 300, color: '#a0433a', lines: [BAD.ip] },
      { id: 'r1', type: 'router', name: 'R1 (PAT)', x: 520, y: 180, lines: ['1 IP public', R1.ip] },
      { id: 'w', type: 'host', icon: 'server', name: 'Internet', x: 860, y: 180, lines: [WEB] },
    ],
    links: [{ id: 'la', a: 'a', b: 'r1' }, { id: 'lb', a: 'b', b: 'r1' }, { id: 'lx', a: 'bad', b: 'r1' }, { id: 'lw', a: 'r1', b: 'w' }],
  }, meta.lesson);
  let id = 0x7900;
  const inn = (m, sp, ...r) => ipLayers([m.mac, R1.mac], m.ip, WEB, 6, tcp(sp, 443, ...r), { ttl: 128, id: ++id, flagsDF: true });
  const out = (sp, ...r) => ipLayers([R1.wan, NH], R1.ip, WEB, 6, tcp(sp, 443, ...r), { ttl: 127, id, flagsDF: true });
  const use = (a, b, x) => { const n = a + b + x; return tbl('show ip nat statistics (theo máy)', ['Máy', 'Số bản dịch TCP'], [[A.ip, a], [B.ip, b], [BAD.ip, x], ['Tổng / tối đa một IP', `${n} / 64512`]]); };
  const FULL = use(40, 0, 64472);

  s.go('a', 'r1', 'PC-A đang họp: gói tới R1', inn(A, 50791, 'PA', 1001, 2001, { len: 100, desc: 'Dữ liệu cuộc họp (đã mã hoá).' }), 'Kết nối này mở từ 8 giờ sáng, đã có một dòng trong bảng NAT.', { l: 4, tables: use(40, 25, 300) });
  s.go('r1', 'w', 'R1 đổi nguồn thành 203.0.113.1, cổng 50791', out(50791, 'PA', 1001, 2001, { len: 100, desc: 'Dữ liệu cuộc họp (đã mã hoá).' }),
    'PAT dùng số cổng để phân biệt các máy đi chung một IP. Mỗi kết nối chiếm một cổng cho tới khi đóng hoặc hết hạn.', { l: 4, tables: use(40, 25, 300) });
  s.go('bad', 'r1', 'Một máy nhiễm mã độc mở hàng chục nghìn kết nối', inn(BAD, 1024, 'S', 7000, 0), 'Mỗi SYN tới một địa chỉ hoặc cổng khác là một dòng NAT mới. Phần mềm tải torrent, máy quét, ứng dụng viết lỗi không đóng kết nối cũng gây ra điều tương tự.', {
    l: 4, tables: use(40, 25, 41800),
    decision: ask('Một IP public phục vụ được khoảng bao nhiêu bản dịch TCP cùng lúc?', 'Khoảng 64 nghìn, vì số cổng chỉ có 16 bit', ['Khoảng 1 nghìn', 'Không giới hạn', 'Đúng 254'], 'Cổng dài 16 bit nên tối đa 65536, trừ dải thấp ra còn khoảng 64 nghìn cho mỗi giao thức. Một số thiết bị dùng lại được cổng khi đích khác nhau nên chịu được nhiều hơn.', 2) });
  s.go('b', 'r1', 'PC-B mở trang mới: R1 hết cổng, bỏ gói', inn(B, 50792, 'S', 3000, 0),
    'R1 cần một cổng trống để tạo bản dịch mà không còn. Gói bị bỏ, thường không có ICMP báo lại. PC-B thấy trang quay mãi rồi "timed out". Trên ASA có log kiểu "PAT pool exhausted".', {
      l: 4, tables: FULL, overlay: cut(['lb', 'không còn cổng']),
      decision: ask('Cùng lúc đó PC-A đang họp thì sao?', 'Vẫn bình thường, vì bản dịch của nó đã có sẵn', ['Cũng mất ngay', 'Chuyển sang IPv6', 'Bị đổi IP'], 'Đây là dấu hiệu nhận ra cạn tài nguyên: cái cũ chạy, cái mới hỏng. Ping cũng có thể vẫn được, vì ICMP tính riêng với TCP.', 0) });
  s.at('r1', 'Bằng chứng: đếm bản dịch theo từng máy',
    '"show ip nat statistics" cho tổng số và số đỉnh. "show ip nat translations | count 10.0.0.66" đếm cho một máy. Không cần đoán: máy nào chiếm gần hết là thủ phạm. NetFlow (kịch bản s66) cũng chỉ ra ngay.', { l: 4, tables: FULL });
  s.at('r1', 'Xử lý theo thứ tự: cứu mạng trước, sửa gốc sau',
    'Chặn máy 10.0.0.66 ở cổng switch, rồi xoá bản dịch của nó. Sau đó đặt giới hạn để một máy không bao giờ chiếm hết được. Thời gian giữ TCP mặc định trên IOS là 24 giờ, rút xuống 1 đến 2 giờ là hợp lý với văn phòng.', {
      l: 4, tables: tbl('Các cách sửa', ['Lệnh', 'Tác dụng'], [['ip nat translation max-entries all-host 1000', 'mỗi máy tối đa 1000 bản dịch'], ['ip nat translation tcp-timeout 7200', 'kết nối im lặng 2 giờ thì xoá'], ['ip nat pool ... (nhiều IP public)', 'mỗi IP thêm khoảng 64 nghìn cổng'], ['triển khai IPv6', 'lưu lượng IPv6 không cần NAT']]),
      decision: ask('Sếp hỏi: "nâng gói Internet lên 1 Gbps có hết lỗi không?"', 'Không, vì thiếu cổng chứ không thiếu băng thông', ['Có, vì mạng nhanh hơn', 'Có, nếu đổi cả router Wi-Fi', 'Chỉ hết vào buổi tối'], 'Đường truyền có thể đang rất rỗng mà bảng NAT vẫn đầy. Phải đo đúng thứ đang cạn.', 1) });
  s.go('b', 'r1', 'PC-B thử lại: có cổng, tạo bản dịch mới', inn(B, 50793, 'S', 4000, 0), 'Bảng NAT đã trống lại.', { l: 4, tables: use(40, 1, 0), overlay: cut(['lx', 'đã cô lập']) });
  s.go('r1', 'w', 'SYN ra Internet bình thường', out(50793, 'S', 4000, 0), 'Nên đặt cảnh báo khi số bản dịch vượt 80% mức tối đa, để biết trước khi người dùng gọi.', { l: 4, tables: use(40, 1, 0), overlay: good(['lb', ''], ['lw', '']) });
  return s.end();
}
