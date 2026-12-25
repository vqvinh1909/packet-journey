// scenarios/s80-dot1x-reject.js
// Kịch bản 80 (Sự cố): cắm dây có đèn mà không có mạng, vì 802.1X bị RADIUS từ chối (chứng chỉ máy hết hạn).
// Đơn giản hoá: bỏ các vòng EAP-TLS ở giữa, chỉ vẽ gói mở đầu và gói kết luận.

import { story, tbl, ask, cut, good, ipLayers, udp } from './_fault.js';
import { meta as dot1x } from './s49-dot1x-radius.js';

const PC = { mac: '00:1a:2b:80:00:10' };
const SW = { mac: '00:1a:2b:80:00:02', ip: '10.0.0.2' };
const SV = { mac: '00:1a:2b:80:00:12', ip: '10.0.0.12' };
const PAE = '01:80:c2:00:00:03', USER = 'host/PC-KETOAN-07';

export const meta = {
  id: 's80-dot1x-reject',
  titleVi: '⛔ Sự cố: cổng sáng đèn mà không vào được mạng (802.1X từ chối)',
  titleEn: '802.1X authentication failure',
  descriptionVi: 'Sáng thứ Hai, một nhóm máy cắm dây không có mạng dù cổng up. Theo gói EAP và RADIUS để phân biệt "bị từ chối" với "không ai trả lời", rồi tìm ra chứng chỉ hết hạn.',
  difficulty: 3,
  lesson: dot1x.lesson,
};

export function build() {
  const s = story({
    devices: [
      { id: 'pc', type: 'host', name: 'PC-KETOAN-07', x: 150, y: 150, lines: ['chứng chỉ máy'] },
      { id: 'sw', type: 'switch', name: 'SW-ACC', x: 500, y: 150, lines: [SW.ip, 'dot1x bật'] },
      { id: 'sv', type: 'host', icon: 'server', name: 'RADIUS server', x: 850, y: 150, lines: [SV.ip] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'sw' }, { id: 'l2', a: 'sw', b: 'sv' }],
  }, meta.lesson);
  let id = 0x8000;
  const eap = (fromPc, f) => [{ proto: 'ethernet', fields: { dst: fromPc ? PAE : PC.mac, src: fromPc ? PC.mac : SW.mac, etherType: 0x888e } }, { proto: 'eapol', fields: f }];
  const eapBytes = (code, n, type, text = '') => { const d = type ? [type, ...new TextEncoder().encode(text)] : []; return [code, n, 0, 4 + d.length, ...d]; };
  const auth = { t: 80, name: 'Message-Authenticator', val: Array.from({ length: 16 }, (_, i) => (i * 61 + 23) & 255), desc: 'Mã HMAC-MD5 tính bằng shared secret. Sai secret thì server bỏ gói.' };
  const rad = (toSv, f) => ipLayers(toSv ? [SW.mac, SV.mac] : [SV.mac, SW.mac], toSv ? SW.ip : SV.ip, toSv ? SV.ip : SW.ip, 17, udp(toSv ? 49180 : 1812, toSv ? 1812 : 49180, { proto: 'radius', fields: { ...f, attrs: [...f.attrs, auth] } }), { id: ++id });
  const port = (st, vlan, what) => tbl('show authentication sessions', ['Mục', 'Giá trị'], [['MAC', '001a.2b80.0010'], ['Trạng thái', st], ['VLAN', vlan], ['Được phép', what]]);
  const NO = port('Unauthorized', 'chưa gán', 'chỉ EAPOL'), YES = port('Authorized', '20', 'mọi lưu lượng');

  s.at('pc', 'Triệu chứng: đèn cổng sáng, IP là 169.254.x.x',
    '"show interfaces status" ghi connected. Nhiều người nghĩ tới DHCP. Nhưng cổng có 802.1X thì trước khi xác thực xong, DHCP cũng bị chặn ngay tại cổng. Link up không có nghĩa là được phép vào mạng.', {
      l: 2, tables: NO, decision: ask('Nên xem gì trước tiên trên switch?', 'show authentication sessions của cổng đó', ['show ip route', 'show ip dhcp binding', 'show spanning-tree root'], 'Một lệnh cho biết cổng đã Authorized chưa, dùng phương thức nào, ở VLAN nào.', 1) });
  s.go('pc', 'sw', 'PC gửi EAPOL-Start', eap(true, { start: true }), 'PC có phần mềm 802.1X và đang cố xác thực. Nếu không thấy gói này thì dịch vụ "Wired AutoConfig" trên Windows đang tắt, và đó là một lỗi khác.', { l: 2, tables: NO });
  s.go('pc', 'sw', `PC khai danh tính: ${USER}`, eap(true, { code: 2, id: 1, type: 1, data: USER }), 'Danh tính bắt đầu bằng host/ nghĩa là xác thực bằng tài khoản máy, không phải người dùng.', { l: 2, tables: NO });
  s.go('sw', 'sv', 'Switch hỏi RADIUS: Access-Request', rad(true, { code: 1, id: 21, attrs: [
    { t: 1, name: 'User-Name', val: USER, desc: 'Danh tính máy.' },
    { t: 4, name: 'NAS-IP-Address', val: [10, 0, 0, 2], show: SW.ip, desc: 'IP của switch.' },
    { t: 79, name: 'EAP-Message', val: eapBytes(2, 1, 1, USER), desc: 'Bản tin EAP của máy trạm.' }] }),
  'Switch chỉ chuyển lời. Quyết định nằm ở server.', {
    l: 7, tables: NO, decision: ask('Nếu shared secret trên switch và server lệch nhau thì thấy gì?', 'Server bỏ gói, switch báo RADIUS timeout', ['Access-Reject ngay lập tức', 'Access-Accept', 'PC hiện sai mật khẩu'], 'Hai triệu chứng này phải phân biệt. Timeout: hỏng đường đi, sai secret, chưa khai báo switch. Reject: server nghe rõ và nói không.', 0) });
  s.go('sv', 'sw', 'Server trả Access-Reject', rad(false, { code: 3, id: 21, attrs: [{ t: 79, name: 'EAP-Message', val: eapBytes(4, 9), desc: 'EAP-Failure để switch chuyển cho máy trạm.' }] }),
    'Server trả lời rõ ràng, vậy đường mạng, IP, secret đều tốt. Lý do từ chối không nằm trong gói, để kẻ dò không biết. Phải đọc log trên server.', { l: 7, tables: NO, overlay: cut(['l1', 'vẫn khoá']) });
  s.go('sw', 'pc', 'Switch gửi EAP-Failure, cổng vẫn đóng', eap(false, { code: 4, id: 9 }), 'Có cấu hình thì switch đưa cổng vào VLAN khách ("authentication event fail action authorize vlan 99"), không thì cổng nằm im và thử lại sau 60 giây.', { l: 2, tables: NO, overlay: cut(['l1', 'vẫn khoá']) });

  s.at('sv', 'Log của RADIUS nói thẳng lý do',
    'Cisco ISE: Operations, RADIUS Live Logs. Windows NPS: Event Viewer, sự kiện 6273, đọc dòng Reason. Ở đây chứng chỉ máy hết hạn đêm Chủ Nhật, nên cả nhóm máy cấp cùng ngày hỏng cùng lúc.', {
      l: 7, tables: tbl('Lý do hay gặp trong log', ['Log ghi', 'Nghĩa là', 'Sửa'], [['certificate expired', 'chứng chỉ hết hạn', 'cấp lại'], ['unknown CA', 'server không tin CA của máy', 'thêm CA'], ['user not found', 'máy chưa vào domain', 'join domain'], ['no matching policy', 'không luật nào khớp', 'sửa policy'], ['wrong time', 'đồng hồ lệch', 'NTP']]),
      decision: ask('Nhiều máy cùng hỏng vào đúng một buổi sáng. Gợi ý điều gì?', 'Có thứ chung vừa hết hạn hoặc vừa đổi: chứng chỉ, policy, CA', ['Từng máy bị hỏng dây', 'Người dùng quên mật khẩu', 'Switch hết cổng'], 'Luôn hỏi "có gì chung giữa các máy hỏng" và "hôm qua có thay đổi gì".', 3) });
  s.go('sv', 'sw', 'Cấp lại chứng chỉ, xác thực lại: Access-Accept, VLAN 20', rad(false, { code: 2, id: 34, attrs: [
    { t: 79, name: 'EAP-Message', val: eapBytes(3, 12), desc: 'EAP-Success.' },
    { t: 64, name: 'Tunnel-Type', val: [0, 0, 0, 13], show: '13 (VLAN)', desc: 'Kiểu gán: VLAN.' },
    { t: 65, name: 'Tunnel-Medium-Type', val: [0, 0, 0, 6], show: '6 (802)', desc: 'Môi trường: IEEE 802.' },
    { t: 81, name: 'Tunnel-Private-Group-ID', val: '20', desc: 'VLAN gán cho máy này.' }] }),
  'Máy chưa có mạng thì lấy chứng chỉ mới bằng cách nào? Cho tạm vào VLAN khách có đường tới máy chủ cấp chứng chỉ, hoặc tạm tắt dot1x trên đúng cổng đó. Đây là lý do nên có VLAN dự phòng từ đầu.', { l: 7, tables: YES, overlay: good(['l2', '']) });
  s.go('sw', 'pc', 'EAP-Success: cổng mở, DHCP chạy được', eap(false, { code: 3, id: 12 }), 'Để không lặp lại: bật tự động gia hạn chứng chỉ qua Group Policy, và đặt cảnh báo trước 30 ngày.', { l: 2, tables: YES, overlay: good(['l1', 'Authorized']) });
  return s.end();
}
