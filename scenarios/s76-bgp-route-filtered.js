// scenarios/s76-bgp-route-filtered.js
// Kịch bản 76 (Sự cố): phiên BGP Established nhưng thiếu route vì prefix-list chiều vào.
// Đơn giản hoá: phiên đã mở sẵn; mỗi UPDATE mang một prefix; bỏ các ACK rỗng của TCP.

import { story, tbl, ask, cut, good, ipLayers, tcp } from './_fault.js';
import { BGP_TYPE } from '../protocols/bgp.js';
import { meta as bgp } from './s17-bgp-ebgp.js';

const R1 = { mac: '00:1a:2b:76:00:01', ip: '203.0.113.2', as: 64500 };
const ISP = { mac: '00:1a:2b:76:00:02', ip: '203.0.113.1', as: 64510 };
const NEW = '198.51.100.0';

export const meta = {
  id: 's76-bgp-route-filtered',
  titleVi: '🚧 Sự cố: BGP Established mà không tới được đối tác',
  titleEn: 'BGP route filtered',
  descriptionVi: 'Phiên BGP với nhà mạng vẫn lên, các mạng khác vào tốt, riêng mạng của đối tác mới thì không. Theo UPDATE từ lúc tới router đến lúc bị prefix-list loại.',
  difficulty: 4,
  lesson: bgp.lesson,
};

export function build() {
  const s = story({
    devices: [
      { id: 'lan', type: 'host', name: 'PC công ty', x: 110, y: 150, lines: ['192.0.2.10'] },
      { id: 'r1', type: 'router', name: 'R1', x: 370, y: 150, lines: [`AS ${R1.as}`, R1.ip] },
      { id: 'isp', type: 'router', name: 'ISP', x: 650, y: 150, lines: [`AS ${ISP.as}`, ISP.ip] },
      { id: 'pt', type: 'host', icon: 'server', name: 'Đối tác', x: 900, y: 150, lines: [`${NEW}/24`, 'AS 64499'] },
    ],
    links: [{ id: 'l1', a: 'lan', b: 'r1' }, { id: 'l2', a: 'r1', b: 'isp', labelMid: 'eBGP' }, { id: 'l3', a: 'isp', b: 'pt' }],
  }, meta.lesson);
  const next = { r1: 4001, isp: 7001 };
  let id = 0x7600;
  const msg = (from, fields) => {
    const [a, b, k, o] = from === 'r1' ? [R1, ISP, 'r1', 'isp'] : [ISP, R1, 'isp', 'r1'];
    const f = s.frame(ipLayers([a.mac, b.mac], a.ip, b.ip, 6, [...tcp(from === 'r1' ? 50176 : 179, from === 'r1' ? 179 : 50176, 'PA', next[k], next[o]), { proto: 'bgp', fields }], { ttl: 1, id: ++id, dscp: 48 }));
    next[k] += f.bytes.length - 54;
    return f;
  };
  const upd = (prefix, path) => msg('isp', { type: BGP_TYPE.UPDATE, asPath: path, nextHop: ISP.ip, nlri: { prefix, len: 24 } });
  const rib = (st) => tbl('Đường đi của một prefix trong R1', ['Prefix', 'Nhận từ ISP', 'Qua prefix-list', 'Bảng BGP', 'Bảng định tuyến'], [['198.18.5.0/24', 'có', 'cho', 'có', 'có'], [`${NEW}/24`, ...st]]);
  const BADR = ['có', 'LOẠI', 'không', 'không'], OKR = ['có', 'cho', 'có', 'có'];

  s.go('isp', 'r1', 'Phiên BGP vẫn sống: KEEPALIVE đều đặn', msg('isp', { type: BGP_TYPE.KEEPALIVE }),
    '"show ip bgp summary" hiện một con số ở cột State/PfxRcd chứ không phải Idle hay Active, tức là Established. Nhiều người dừng ở đây và báo "BGP tốt". Nhưng Established chỉ nói hai router còn nói chuyện, không nói route nào đã được nhận.', {
      l: 7, decision: ask('Cột State/PfxRcd hiện "12". Nghĩa là gì?', 'Đã Established và nhận 12 prefix (sau khi lọc)', ['Phiên lỗi mã 12', 'Phiên lên được 12 giờ', 'Còn 12 giây là hết hạn'], 'Khi phiên chưa lên thì cột này hiện chữ (Idle, Active...). Khi đã lên thì hiện số prefix được chấp nhận.', 1) });

  const u1 = upd('198.18.5.0', [ISP.as, 64498]);
  s.go('isp', 'r1', 'UPDATE của một mạng cũ: vào bình thường', u1, 'Prefix này có trong prefix-list của R1 nên được nhận, đưa vào bảng BGP rồi xuống bảng định tuyến.', { l: 7, tables: rib(['chưa', '-', '-', '-']) });

  s.go('isp', 'r1', `UPDATE của đối tác mới: ${NEW}/24`, upd(NEW, [ISP.as, 64499]),
    'Gói tới R1 đầy đủ: AS_PATH [64510 64499], NEXT_HOP đúng là ISP. Nhà mạng làm đúng phần của họ. Từ đây trở đi là việc trong nội bộ R1.', { l: 7, tables: rib(['có', '?', '?', '?']) });

  s.at('r1', 'prefix-list chiều vào không có mạng này: loại lặng lẽ',
    'R1 có "neighbor 203.0.113.1 prefix-list TU-ISP in". Danh sách chỉ ghi các mạng cũ và cuối danh sách luôn có một dòng ẩn: cấm tất cả. BGP không báo lỗi, không ghi log khi loại route.', {
      l: 7, tables: rib(BADR), overlay: cut(['l3', 'không có route']),
      decision: ask('Lệnh nào phân biệt "ISP không gửi" với "mình tự loại"?', 'So show ip bgp neighbors ... received-routes với ... routes', ['show ip bgp summary', 'ping ISP', 'show ip interface brief'], 'received-routes là trước khi lọc, routes là sau khi lọc. Có ở cái đầu mà thiếu ở cái sau là do chính sách của mình. (received-routes cần bật soft-reconfiguration inbound.)', 0) });

  s.at('r1', 'Bằng chứng nằm ở chênh lệch giữa hai lệnh',
    'Nếu received-routes cũng không có thì gọi ISP và hỏi họ có đang quảng bá prefix đó cho mình không ("advertised-routes" phía họ). Biết chắc lỗi ở bên nào trước khi gọi giúp tiết kiệm hàng giờ. Lưu ý: received-routes chỉ chạy khi đã bật "neighbor 203.0.113.1 soft-reconfiguration inbound"; chưa bật thì router báo lỗi.', {
      l: 7, tables: tbl('Kiểm theo thứ tự', ['Câu hỏi', 'Lệnh trên R1'], [['ISP có gửi không?', 'show ip bgp neighbors 203.0.113.1 received-routes'], ['Mình có nhận không?', 'show ip bgp neighbors 203.0.113.1 routes'], ['Luật nào loại?', 'show ip prefix-list detail TU-ISP (xem số lần khớp)'], ['Có được chọn không?', `show ip bgp ${NEW} (dấu > là best)`], ['Đã vào bảng chưa?', `show ip route ${NEW}`]]) });

  s.go('r1', 'isp', 'Thêm luật rồi xin gửi lại: ROUTE-REFRESH', msg('r1', { type: BGP_TYPE.ROUTE_REFRESH }),
    `Gõ "ip prefix-list TU-ISP seq 25 permit ${NEW}/24", rồi "clear ip bgp 203.0.113.1 soft in". Chữ soft rất quan trọng: nó gửi gói ROUTE-REFRESH này để xin lại route.`, {
      l: 7, tables: rib(BADR),
      decision: ask('Nếu gõ "clear ip bgp *" (không có soft) giữa giờ làm việc thì sao?', 'Mọi phiên BGP đứt, mất Internet tới khi phiên lên lại và nhận đủ route', ['Không có gì khác', 'Chỉ xoá bộ đếm', 'Chỉ xoá prefix-list'], 'Hard reset cắt kết nối TCP. Với bảng định tuyến đầy đủ, hội tụ lại có thể mất nhiều phút.', 2) });
  s.go('isp', 'r1', 'ISP gửi lại UPDATE, lần này qua được', upd(NEW, [ISP.as, 64499]), 'Prefix khớp dòng seq 25. BGP chọn nó làm best rồi đưa vào bảng định tuyến với AD 20.', { l: 7, tables: rib(OKR), overlay: good(['l2', ''], ['l3', '']) });
  s.at('lan', 'Tới được đối tác, nhớ kiểm cả chiều ngược lại',
    'Đối tác cũng phải có route về mạng của bạn. Kiểm "advertised-routes" để biết mình đang quảng bá gì. Lỗi hay gặp khác cho triệu chứng tương tự: next hop không tới được, "network" ghi sai mask, vượt maximum-prefix làm phiên bị đóng.', { tables: rib(OKR), overlay: good(['l1', ''], ['l2', ''], ['l3', '']) });
  return s.end();
}
