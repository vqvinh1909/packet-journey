// scenarios/s72-ospf-exstart.js
// Kịch bản 72 (Sự cố): OSPF kẹt ở EXSTART/EXCHANGE vì lệch MTU. Hello vẫn thông nên láng giềng hiện ra nhưng không bao giờ FULL.
// Đơn giản hoá: hai router trên một đoạn Ethernet, bỏ gói DBD trả lời trung gian; LSA header trong DBD không vẽ ra.

import { story, tbl, ask, cut, good, ipLayers } from './_fault.js';
import { meta as ospf } from './s07-ospf-adjacency.js';
import { OSPF_TYPE } from '../protocols/ospf.js';

const R1 = { mac: '00:1a:2b:72:00:01', ip: '10.0.12.1', rid: '1.1.1.1', mtu: 1500 };
const R2 = { mac: '00:1a:2b:72:00:02', ip: '10.0.12.2', rid: '2.2.2.2', mtu: 1400 };

export const meta = {
  id: 's72-ospf-exstart',
  titleVi: '🧩 Sự cố: OSPF thấy nhau nhưng kẹt EXSTART (lệch MTU)',
  titleEn: 'OSPF stuck in EXSTART',
  descriptionVi: 'show ip ospf neighbor hiện láng giềng nhưng không bao giờ lên FULL, và không có route nào. Đọc trường Interface MTU trong gói DBD để tìm nguyên nhân.',
  difficulty: 4,
  lesson: ospf.lesson,
};

export function build() {
  const s = story({
    devices: [
      { id: 'r1', type: 'router', name: 'R1', x: 230, y: 150, lines: [R1.ip, `RID ${R1.rid}`, 'MTU 1500'] },
      { id: 'r2', type: 'router', name: 'R2', x: 770, y: 150, lines: [R2.ip, `RID ${R2.rid}`, 'MTU 1400'] },
    ],
    links: [{ id: 'l', a: 'r1', b: 'r2', labelMid: '10.0.12.0/24, area 0' }],
  }, meta.lesson);
  let id = 0x7200;
  const pkt = (a, b, fields) => ipLayers([a.mac, b ? b.mac : '01:00:5e:00:00:05'], a.ip, b ? b.ip : '224.0.0.5', 89, [{ proto: 'ospf', fields: { routerId: a.rid, ...fields } }], { ttl: 1, id: ++id, dscp: 48 });
  const hello = (a, b) => pkt(a, null, { neighbors: [b.rid], dr: R2.ip, bdr: R1.ip });
  const dbd = (a, b, o) => pkt(a, b, { type: OSPF_TYPE.DBD, mtu: a.mtu, ...o });
  const nb = (x, y) => tbl('show ip ospf neighbor', ['Trên router', 'Láng giềng', 'Trạng thái'], [['R1', R2.rid, x], ['R2', R1.rid, y]]);

  s.at('r1', 'Triệu chứng: có láng giềng, không có route',
    'Hai router ping nhau được. show ip ospf neighbor có hiện láng giềng, nên nhiều người tưởng OSPF đã chạy. Nhưng show ip route không có dòng O nào. Hãy đọc cột State.', { tables: nb('EXCHANGE', 'EXSTART') });

  s.go('r1', 'r2', 'Hello của R1: các tham số đều khớp', hello(R1, R2),
    'Area, Hello 10 giây, Dead 40 giây, mask đều khớp. Trường Neighbor có Router ID của R2, nên hai bên đạt 2-WAY. Hello chỉ dài vài chục byte nên lệch MTU không ảnh hưởng, và Hello cũng không mang MTU.', { tables: nb('INIT', '2WAY') });
  s.go('r2', 'r1', 'Hello của R2: hai bên thấy nhau', hello(R2, R1), 'Bầu DR xong, hai router chuyển sang EXSTART để thống nhất ai làm Master và trao danh mục LSA bằng gói DBD (Database Description).', { tables: nb('EXSTART', 'EXSTART') });

  s.go('r2', 'r1', 'DBD của R2: Router ID cao hơn nên làm Master', dbd(R2, R1, { init: true, more: true, master: true, ddSeq: 4321 }),
    'Gói DBD đầu tiên có ba cờ I, M, MS và trường Interface MTU = 1400. R1 so sánh: 1400 không lớn hơn MTU 1500 của mình, nên nhận. R1 làm Slave và chuyển sang EXCHANGE.', { tables: nb('EXCHANGE', 'EXSTART') });

  s.go('r1', 'r2', 'DBD của R1 ghi MTU 1500: R2 bỏ', dbd(R1, R2, { more: true, ddSeq: 4321 }),
    'Đây là lý do hai bên hiện trạng thái khác nhau. R1 tưởng mọi việc đang tiến triển, còn R2 đứng yên ở EXSTART. Mở trường Interface MTU trong cây trường để thấy con số.', {
      overlay: cut(['l', 'DBD bị bỏ']), tables: nb('EXCHANGE', 'EXSTART'),
      decision: ask('Vì sao R2 bỏ gói DBD này?', 'MTU ghi trong gói (1500) lớn hơn MTU cổng của R2 (1400)', ['Sai mật khẩu OSPF', 'Sai số thứ tự DD', 'R1 không phải DR'], 'RFC 2328: nếu Interface MTU trong DBD lớn hơn cỡ gói mà cổng nhận được thì phải bỏ gói đó.', 1) });

  s.go('r2', 'r1', 'R2 gửi lại DBD, rồi bỏ cuộc và làm lại từ đầu', dbd(R2, R1, { init: true, more: true, master: true, ddSeq: 4321 }),
    'R2 không nhận được trả lời hợp lệ nên gửi lại mỗi 5 giây. Sau nhiều lần, log hiện "%OSPF-5-ADJCHG ... from EXSTART to DOWN, Neighbor Down: Too many retransmissions", rồi mọi thứ lặp lại. Trạng thái nhảy giữa DOWN, INIT, EXSTART, EXCHANGE.', { overlay: cut(['l', 'gửi lại']), tables: nb('EXCHANGE', 'EXSTART') });

  s.at('r2', 'Bằng chứng: so MTU hai đầu',
    '"show ip ospf interface" xem tham số Hello. "show interfaces" xem MTU: một bên 1500, một bên 1400. "debug ip ospf adj" in rõ "Nbr 1.1.1.1 has larger interface MTU". Thử thêm ping cỡ 1500 với df-bit để chắc chắn.', {
      tables: tbl('Kẹt ở đâu thì nghi gì', ['Trạng thái', 'Nguyên nhân hay gặp'], [['không có láng giềng', 'lệch area, timer, mask, xác thực; passive-interface; ACL chặn'], ['INIT', 'Hello chỉ đi được một chiều'], ['2WAY', 'bình thường giữa hai DROTHER'], ['EXSTART / EXCHANGE', 'lệch MTU, trùng Router ID'], ['LOADING', 'mất gói, LSA hỏng']]),
      decision: ask('Nên sửa cách nào?', 'Đặt MTU hai đầu bằng nhau', ['Gõ ip ospf mtu-ignore rồi thôi', 'Tăng Dead timer', 'Xoá tiến trình OSPF'], 'mtu-ignore làm OSPF lên FULL nhưng MTU vẫn lệch: gói dữ liệu lớn vẫn mất, và lỗi sẽ quay lại dưới dạng khó tìm hơn.', 2) });

  s.go('r1', 'r2', 'R2 đổi MTU thành 1500: DBD của R1 được nhận', dbd(R1, R2, { more: true, ddSeq: 4322 }),
    'R2 nhận DBD, hai bên trao nốt danh mục, xin LSA còn thiếu (LSR), nhận LSA (LSU) rồi lên FULL.', { overlay: good(['l', 'MTU 1500 hai đầu']), tables: nb('LOADING', 'LOADING') });
  s.at('r1', 'FULL: có route O trong bảng định tuyến',
    'Ghi nhớ: láng giềng "có hiện" chưa đủ, phải là FULL (hoặc 2WAY giữa hai DROTHER). Lỗi này hay xuất hiện khi thay thiết bị khác hãng, khi một đầu là đường hầm, hoặc khi bật jumbo frame chỉ ở một phía.', { overlay: good(['l', 'FULL']), tables: nb('FULL', 'FULL') });
  return s.end();
}
