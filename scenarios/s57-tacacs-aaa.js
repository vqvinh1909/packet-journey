// scenarios/s57-tacacs-aaa.js
// Kịch bản 57 (Quản trị/Bảo mật): AAA bằng TACACS+. Router hỏi máy chủ TACACS+ (TCP 49) ba việc tách riêng:
// xác thực (ai), cấp quyền từng lệnh (được làm gì), ghi nhật ký (đã làm gì).
// Đơn giản hoá: bỏ bắt tay TCP và các bản tin GETPASS/CONTINUE ở giữa; thân gói đã che là byte mẫu.

import { Sim } from '../engine/simulate.js';
import { tcpConn } from './_mgmt.js';

const R1 = { mac: '00:1a:2b:00:57:01', ip: '10.0.0.1' };
const ISE = { mac: '00:1a:2b:00:57:20', ip: '10.0.0.20', ttl: 64 };

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-06_Bao-mat-nang-cao/Bai-27_AAA.md',
  label: 'Bài 27 — AAA',
};

export const meta = {
  id: 's57-tacacs-aaa',
  titleVi: '🛂 Quản trị: AAA bằng TACACS+ (xác thực, cấp quyền từng lệnh, nhật ký)',
  titleEn: 'AAA with TACACS+',
  descriptionVi: 'Quản trị viên SSH vào router; router hỏi máy chủ TACACS+ qua TCP 49 ai được vào, được gõ lệnh nào, và ghi lại đã gõ gì. So sánh với RADIUS.',
  difficulty: 3,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 240',
    ports: false,
    devices: [
      { id: 'pc', type: 'host', name: 'Quản trị viên', x: 130, y: 120, color: '#2c5f8a', lines: ['user: minh.nv', 'SSH tới R1'] },
      { id: 'r1', type: 'router', name: 'R1 (NAS)', x: 480, y: 120, lines: [R1.ip, 'aaa new-model'] },
      { id: 'ise', type: 'host', icon: 'server', name: 'TACACS+ (ISE)', x: 840, y: 120, color: '#2e7d5b', lines: [ISE.ip, 'TCP 49'] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'r1', labelMid: 'SSH' }, { id: 'l2', a: 'r1', b: 'ise', labelMid: 'TCP 49' }],
  };
  const sim = new Sim(topology);
  let isn = 20001;
  // mỗi phiên TACACS+ một kết nối TCP và một session ID riêng
  const session = (sid) => { const c = tcpConn(sim, R1, ISE, 30000 + (isn % 97), 49, [isn, isn + 50000]); isn += 1000; return (fromR1, type, seq, size, what) => c(fromR1, { proto: 'tacacs', fields: { type, seq, session: sid, size, what } }); };
  const log = [];
  const acct = (row) => { if (row) log.push(row); return { list: { title: 'Nhật ký trên máy chủ TACACS+', cols: ['Người', 'Việc', 'Kết quả'], rows: [...log] } }; };

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 7,
    titleVi: 'Cấu hình AAA: hỏi TACACS+ trước, rớt server thì dùng tài khoản local',
    tables: { list: { title: 'Cấu hình trên R1', cols: ['Lệnh', 'Ý nghĩa'], rows: [['aaa new-model', 'bật AAA'], ['tacacs server ISE / address ipv4 10.0.0.20 / key …', 'máy chủ và khoá chung'], ['aaa authentication login default group tacacs+ local', 'xác thực: TACACS+ trước, local dự phòng'], ['aaa authorization commands 15 default group tacacs+ local', 'hỏi quyền cho từng lệnh mức 15'], ['aaa accounting commands 15 default start-stop group tacacs+', 'ghi lại mọi lệnh mức 15']] } },
    explanationVi: 'Thay vì tạo tài khoản trên từng router, mọi thiết bị hỏi một máy chủ chung. Nhân viên nghỉ việc chỉ cần khoá một chỗ. Từ `local` ở cuối là đường lui: chỉ dùng khi máy chủ không trả lời, không dùng khi máy chủ từ chối.',
    lesson: LESSON });

  // ===== Xác thực =====
  const a = session(0x3fa2c901);
  const start = a(true, 1, 1, 34, 'START: kiểu đăng nhập ASCII, user "minh.nv", cổng vty0, IP nguồn 10.0.0.99');
  sim.capture(start, 'TACACS+ Authentication START');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'ise', side: 'encap', activeLayer: 7,
    titleVi: 'Xác thực: R1 gửi START với tên người dùng', packet: start,
    explanationVi: 'Quản trị viên SSH vào R1 (đường SSH đã mã hoá, s56). R1 mở TCP 49 tới máy chủ. Type 1 = Authentication, seq 1 (số lẻ = phía router). Toàn bộ thân gói đã bị che bằng khoá chung, kể cả tên người dùng; phần header vẫn đọc được. Cách che này dựa trên MD5, chỉ là làm rối chứ không phải mã hoá mạnh, nên hãy đặt máy chủ trong mạng quản trị riêng.',
    lesson: LESSON });

  const pass = a(false, 1, 4, 6, 'REPLY: PASS (đăng nhập thành công)');
  sim.capture(pass, 'TACACS+ Authentication REPLY PASS');
  sim.emit({ kind: 'transit', fromDevice: 'ise', toDevice: 'r1', side: 'encap', activeLayer: 7,
    titleVi: 'Máy chủ hỏi mật khẩu, kiểm tra với AD, trả PASS', packet: pass, tables: acct(['minh.nv', 'đăng nhập R1', 'PASS']),
    explanationVi: 'Ở giữa còn hai bản tin bị lược: máy chủ trả GETPASS (seq 2), router gửi CONTINUE chứa mật khẩu (seq 3). Máy chủ đối chiếu với Active Directory rồi trả PASS (seq 4). Số thứ tự chẵn = phía máy chủ.',
    lesson: LESSON });

  // ===== Cấp quyền từng lệnh =====
  const z = session(0x3fa2c902);
  const q1 = z(true, 2, 1, 58, 'REQUEST: user minh.nv, service=shell, cmd=configure, cmd-arg=terminal');
  sim.capture(q1, 'TACACS+ Authorization REQUEST (configure terminal)');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'ise', side: 'encap', activeLayer: 7,
    titleVi: 'Gõ `configure terminal`: R1 hỏi "người này được gõ lệnh này không?"', packet: q1,
    explanationVi: 'Type 2 = Authorization, phiên mới với session ID khác. Với cấp quyền theo lệnh, router hỏi trước khi chạy MỖI lệnh mức 15. Đây là điểm RADIUS không làm được.',
    lesson: LESSON });

  const r1 = z(false, 2, 2, 6, 'RESPONSE: PASS_ADD (được phép)');
  sim.capture(r1, 'TACACS+ Authorization RESPONSE PASS');
  sim.emit({ kind: 'transit', fromDevice: 'ise', toDevice: 'r1', side: 'encap', activeLayer: 7,
    titleVi: 'Máy chủ cho phép: lệnh chạy', packet: r1, tables: acct(['minh.nv', 'configure terminal', 'cho phép']),
    explanationVi: 'Nhóm "NetOps" của minh.nv được phép vào chế độ cấu hình. Router chạy lệnh.',
    lesson: LESSON });

  const y = session(0x3fa2c903);
  const q2 = y(true, 2, 1, 40, 'REQUEST: user minh.nv, service=shell, cmd=reload');
  sim.capture(q2, 'TACACS+ Authorization REQUEST (reload)');
  const deny = y(false, 2, 2, 6, 'RESPONSE: FAIL (không được phép)');
  sim.capture(deny, 'TACACS+ Authorization RESPONSE FAIL');
  sim.emit({ kind: 'transit', fromDevice: 'ise', toDevice: 'r1', side: 'encap', activeLayer: 7,
    titleVi: 'Gõ `reload`: máy chủ trả FAIL', packet: deny, tables: acct(['minh.nv', 'reload', 'từ chối']),
    decision: {
      question: 'Máy chủ trả FAIL cho lệnh reload. Router làm gì?',
      options: ['Thử lại bằng tài khoản local', 'Không chạy lệnh, báo "Command authorization failed"', 'Vẫn chạy vì đã đăng nhập', 'Ngắt phiên SSH'],
      correct: 1,
      explainVi: 'Từ chối là câu trả lời dứt khoát, router không chuyển sang local. Chỉ khi máy chủ không trả lời (timeout) thì mới thử phương thức kế tiếp trong danh sách.',
    },
    explanationVi: 'Nhóm NetOps không có quyền khởi động lại thiết bị. Router không chạy lệnh và báo lỗi trên màn hình. Cùng một tài khoản nhưng mỗi lệnh có thể được hoặc không.',
    lesson: LESSON });

  // ===== Nhật ký =====
  const c = session(0x3fa2c904);
  const ac = c(true, 3, 1, 72, 'REQUEST: STOP, user minh.nv, cmd="interface GigabitEthernet0/1", thời điểm, vty0, 10.0.0.99');
  sim.capture(ac, 'TACACS+ Accounting REQUEST');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'ise', side: 'encap', activeLayer: 7,
    titleVi: 'Accounting: R1 báo đã chạy lệnh gì, của ai, lúc nào', packet: ac, tables: acct(['minh.nv', 'interface Gi0/1', 'đã ghi']),
    explanationVi: 'Type 3 = Accounting. Mỗi lệnh đã chạy được gửi về máy chủ kèm người, thời điểm, IP nguồn. Khi có sự cố "ai đã sửa cấu hình", nhật ký trả lời được ngay. Máy chủ trả REPLY SUCCESS (seq 2).',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'ise', side: 'inspect', activeLayer: 7,
    titleVi: 'TACACS+ cho quản trị thiết bị, RADIUS cho người dùng vào mạng',
    tables: { list: { title: 'So sánh', cols: ['', 'TACACS+', 'RADIUS'], rows: [['Vận chuyển', 'TCP 49', 'UDP 1812/1813'], ['Che giấu', 'cả thân gói', 'chỉ mật khẩu'], ['Tách AAA', 'tách 3 việc', 'gộp xác thực + cấp quyền'], ['Cấp quyền từng lệnh', 'có', 'không'], ['Dùng cho', 'quản trị thiết bị mạng', '802.1X, VPN, Wi-Fi (s49)']] } },
    explanationVi: 'Thực tế dùng cả hai trên cùng một máy chủ (Cisco ISE): TACACS+ để kiểm soát ai cấu hình router, switch; RADIUS để kiểm soát ai cắm máy vào mạng. Luôn giữ một tài khoản local mạnh để vào được khi máy chủ AAA hỏng.',
    lesson: LESSON });

  return sim.result();
}
