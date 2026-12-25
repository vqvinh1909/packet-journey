// scenarios/s56-telnet-ssh.js
// Kịch bản 56 (Quản trị/Bảo mật): đăng nhập router bằng Telnet rồi bằng SSH, nhìn từ phía người nghe lén.
// Telnet: mỗi phím gõ là một gói dạng chữ. SSH: chỉ dòng phiên bản và KEXINIT đọc được, còn lại đã mã hoá.
// Đơn giản hoá: bỏ bắt tay TCP và các vòng trao khoá ECDH ở giữa; phần mã hoá là byte mẫu.

import { Sim } from '../engine/simulate.js';
import { tcpConn } from './_mgmt.js';

const PC = { mac: '00:1a:2b:00:56:99', ip: '10.0.0.99', ttl: 128 };
const R1 = { mac: '00:1a:2b:00:56:01', ip: '10.0.0.1' };
const PASS = 'Cisco@123';

const LESSON = {
  path: '../Network security/Module-04_Bao-ve-ha-tang-Server-Network-Cloud/Bai-23_Hardening-Switch-Router-ACL-SSH-Telnet.md',
  label: 'Bài 23 Security — Hardening, SSH và Telnet',
};
const L_SW = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-02_Switching/Bai-07_Gioi-thieu-va-cau-hinh-Switch-Cisco.md',
  label: 'Bài 07 — Cấu hình switch Cisco (mục SSH)',
};

export const meta = {
  id: 's56-telnet-ssh',
  titleVi: '🔑 Quản trị: Telnet lộ mật khẩu, SSH thì không',
  titleEn: 'Telnet vs SSH',
  descriptionVi: 'Cùng một lần đăng nhập router, nhìn qua mắt người nghe lén: Telnet gửi từng ký tự mật khẩu dạng chữ; SSH trao khoá trước rồi mã hoá mọi thứ.',
  difficulty: 2,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 300',
    ports: false,
    devices: [
      { id: 'pc', type: 'host', name: 'Máy quản trị', x: 150, y: 110, color: '#2c5f8a', lines: [PC.ip] },
      { id: 'sw', type: 'switch', name: 'SW1', x: 480, y: 110, lines: ['cổng 5 nhân bản (SPAN)'] },
      { id: 'r1', type: 'router', name: 'R1', x: 830, y: 110, lines: [R1.ip] },
      { id: 'att', type: 'host', name: 'Người nghe lén', x: 480, y: 240, color: '#a0433a', lines: ['Wireshark'] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'sw' }, { id: 'l2', a: 'sw', b: 'r1' }, { id: 'l3', a: 'sw', b: 'att', labelMid: 'bản sao lưu lượng' }],
  };
  const sim = new Sim(topology);
  const tel = tcpConn(sim, PC, R1, 51023, 23, [3001, 9001]);
  const t = (fromPc, text, desc) => tel(fromPc, { proto: 'telnet', fields: { text, desc } });
  const sniff = (rows) => ({ list: { title: 'Người nghe lén thấy', cols: ['Gói', 'Nội dung đọc được'], rows } });

  // ===== Telnet =====
  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 7,
    titleVi: 'Router còn cho Telnet (TCP 23): `transport input telnet ssh`',
    explanationVi: 'Cấu hình cũ hay gặp: line vty cho cả Telnet và SSH. Người nghe lén chỉ cần thấy lưu lượng, ví dụ qua cổng SPAN, Wi-Fi không mã hoá, hoặc ARP spoofing (s41).',
    lesson: LESSON });

  const prompt = t(false, '\r\n\r\nUser Access Verification\r\n\r\nPassword: ', 'Router in lời mời nhập mật khẩu. Mọi thứ đi nguyên dạng chữ.');
  sim.capture(prompt, 'Telnet: lời mời Password');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'pc', side: 'encap', activeLayer: 7,
    titleVi: 'Router hỏi mật khẩu (dạng chữ, đọc được ngay)', packet: prompt, tables: sniff([['R1 → PC', '"Password: "']]),
    explanationVi: 'Telnet chỉ là kênh chở chữ qua TCP 23, không có mã hoá nào. Xem tab Hex: các byte chính là mã ASCII của câu chữ.',
    lesson: LESSON });

  const c = t(true, 'C', 'Một phím gõ = một gói. Ký tự đầu tiên của mật khẩu.');
  sim.capture(c, 'Telnet: phím "C"');
  sim.emit({ kind: 'transit', fromDevice: 'pc', toDevice: 'r1', side: 'encap', activeLayer: 7,
    titleVi: 'Người quản trị gõ phím đầu của mật khẩu: gói chứa "C"', packet: c, tables: sniff([['R1 → PC', '"Password: "'], ['PC → R1', '"C"']]),
    decision: {
      question: 'Người nghe lén bắt hết các gói của lần đăng nhập Telnet này. Hắn có được mật khẩu không?',
      options: ['Không, mật khẩu được băm', 'Có: ghép các gói một ký tự lại là ra mật khẩu', 'Chỉ được độ dài mật khẩu', 'Chỉ khi biết khoá TCP'],
      correct: 1,
      explainVi: 'Wireshark có sẵn "Follow TCP Stream" để ghép lại cả phiên. Router không hiện lại mật khẩu lên màn hình, nhưng gói đi thì vẫn có.',
    },
    explanationVi: 'Gói TCP chỉ chở 1 byte dữ liệu: 0x43 = "C". Mỗi phím tiếp theo là một gói như vậy.',
    lesson: LESSON });

  for (const ch of PASS.slice(1)) sim.capture(t(true, ch, ''), `Telnet: phím "${ch}"`);
  const cr = t(true, '\r', 'Phím Enter kết thúc mật khẩu.');
  sim.capture(cr, 'Telnet: phím Enter');
  const motd = t(false, '\r\nR1>', 'Đăng nhập thành công, router hiện dấu nhắc.');
  sim.capture(motd, 'Telnet: đăng nhập xong');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'pc', side: 'encap', activeLayer: 7,
    titleVi: 'Thêm 9 gói một ký tự, rồi dấu nhắc R1>', packet: motd,
    tables: sniff([['R1 → PC', '"Password: "'], ['PC → R1 (9 gói)', PASS.split('').map((x) => `"${x}"`).join(' ')], ['PC → R1', '"\\r" (Enter)'], ['Ghép lại', `mật khẩu = ${PASS}`], ['R1 → PC', '"R1>" đăng nhập thành công']]),
    explanationVi: `Gói cuối của mật khẩu là "\\r" (${cr.bytes.length - 54} byte). Bảng bên cho thấy người nghe lén ghép được nguyên mật khẩu ${PASS} và biết đăng nhập đã thành công. Mọi lệnh gõ sau đó (kể cả \`enable\` và mật khẩu enable) cũng lộ như vậy.`,
    lesson: LESSON });

  // ===== SSH =====
  const ss = tcpConn(sim, PC, R1, 51022, 22, [7001, 12001]);
  const s = (fromPc, f) => ss(fromPc, { proto: 'ssh', fields: f });
  const cv = s(true, { banner: 'SSH-2.0-OpenSSH_9.6' });
  sim.capture(cv, 'SSH: phiên bản client');
  sim.emit({ kind: 'transit', fromDevice: 'pc', toDevice: 'r1', side: 'encap', activeLayer: 7,
    titleVi: 'Lần này dùng SSH (TCP 22): hai bên chào bằng dòng phiên bản', packet: cv,
    explanationVi: 'Mở kết nối TCP 22, hai bên gửi một dòng chữ: "SSH-2.0-" và tên phần mềm. Router trả "SSH-2.0-Cisco-1.25". Phiên bản 1 (SSH-1.x) có lỗ hổng, phải tắt bằng `ip ssh version 2`.',
    lesson: LESSON });

  const kx = s(true, { kexinit: { kex: 'curve25519-sha256,ecdh-sha2-nistp256', hostkey: 'rsa-sha2-256,ssh-ed25519', enc: 'aes256-gcm@openssh.com,aes128-ctr', mac: 'hmac-sha2-256' }, seed: 56 });
  sim.capture(kx, 'SSH: KEXINIT');
  sim.emit({ kind: 'transit', fromDevice: 'pc', toDevice: 'r1', side: 'encap', activeLayer: 7,
    titleVi: 'KEXINIT: mỗi bên liệt kê thuật toán, chọn cái chung', packet: kx,
    explanationVi: 'Gói nhị phân đầu tiên: danh sách cách trao khoá, loại khoá ký, thuật toán mã hoá và kiểm tra toàn vẹn. Router gửi KEXINIT của nó; mỗi mục chọn thuật toán đầu tiên của client mà router cũng có. Vẫn chưa có gì bí mật trong gói này.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'pc', side: 'inspect', activeLayer: 7,
    titleVi: 'Trao khoá ECDH, router ký bằng khoá RSA của nó',
    decision: {
      question: 'Lần đầu SSH tới R1, máy quản trị hỏi "The authenticity of host 10.0.0.1 can\'t be established… fingerprint SHA256:…, continue?". Nên làm gì?',
      options: ['Luôn bấm yes cho nhanh', 'So vân tay với giá trị lấy từ router qua đường tin cậy (console, tài liệu) rồi mới yes', 'Tắt kiểm tra khoá host', 'Chuyển sang Telnet'],
      correct: 1,
      explainVi: 'Vân tay chứng minh đang nói chuyện với đúng R1. Nếu có kẻ đứng giữa, vân tay sẽ khác. Sau lần đầu, máy lưu khoá vào known_hosts và cảnh báo nếu khoá đổi.',
    },
    explanationVi: 'Hai bên trao khoá công khai tạm (Curve25519) và tự tính ra cùng một khoá phiên, không gửi khoá đó qua mạng. Router ký kết quả bằng khoá RSA tạo từ `crypto key generate rsa modulus 2048`, để máy quản trị chắc mình nói chuyện với đúng router. Sau bản tin NEWKEYS, mọi gói đều được mã hoá.',
    lesson: LESSON });

  const auth = s(true, { encrypted: 92, what: `yêu cầu đăng nhập (userauth): tên admin và mật khẩu ${PASS}`, seed: 57 });
  sim.capture(auth, 'SSH: đăng nhập (đã mã hoá)');
  sim.emit({ kind: 'transit', fromDevice: 'pc', toDevice: 'r1', side: 'encap', activeLayer: 7,
    titleVi: 'Gửi tên và mật khẩu: người nghe lén chỉ thấy byte vô nghĩa', packet: auth,
    tables: sniff([['PC → R1', '"SSH-2.0-OpenSSH_9.6"'], ['KEXINIT', 'danh sách thuật toán'], ['Gói đăng nhập', '92 byte vô nghĩa'], ['Mật khẩu', 'không đọc được']]),
    explanationVi: 'Cả mật khẩu được gửi một lần trong gói đã mã hoá (không phải từng ký tự lộ ra). Người nghe lén chỉ biết có một phiên SSH tới R1 và độ dài gói. Tốt hơn nữa là đăng nhập bằng khoá công khai thay vì mật khẩu.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 7,
    titleVi: 'Tắt Telnet, chỉ cho SSH v2',
    tables: { list: { title: 'Cấu hình SSH tối thiểu trên Cisco', cols: ['Lệnh', 'Để làm gì'], rows: [['hostname R1 / ip domain-name corp.local', 'cần cho tên khoá RSA'], ['crypto key generate rsa modulus 2048', 'tạo khoá ký của router'], ['ip ssh version 2', 'tắt SSH v1'], ['username admin secret …', 'tài khoản local (hoặc AAA, s57)'], ['line vty 0 4 / transport input ssh / login local', 'chỉ cho SSH, dùng tài khoản'], ['access-class 10 in', 'chỉ mạng quản trị được vào']] } },
    explanationVi: 'Telnet chỉ còn chấp nhận được trong lab cô lập. Thiết bị thật: chỉ SSH v2, giới hạn IP được vào, khoá tài khoản khi nhập sai nhiều lần (`login block-for`), và ghi log đăng nhập.',
    lesson: L_SW });

  return sim.result();
}
