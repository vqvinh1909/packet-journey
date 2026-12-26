// scenarios/s68-pppoe.js
// Kịch bản 68 (WAN): router quay số PPPoE lên nhà mạng: tìm BRAS, thống nhất đường truyền, xác thực CHAP, nhận IP, rồi gửi dữ liệu với MTU 1492.
// Đơn giản hoá: LCP và IPCP thật chạy hai chiều, ở đây chỉ vẽ chiều đáng chú ý; giá trị CHAP là byte mẫu, không phải MD5 thật.

import { Sim } from '../engine/simulate.js';

const PC = { mac: '00:1a:2b:68:00:10', ip: '192.168.1.10' };
const LAN = { mac: '00:1a:2b:68:00:a0', ip: '192.168.1.1' };
const WAN = { mac: '00:1a:2b:68:00:a1', ip: '203.0.113.57' };
const BRAS = { mac: '00:1a:2b:68:00:fe', name: 'BRAS-HN-01' };
const WEB = '198.51.100.80';
const SID = 0x0a1c, UNIQ = [0xc0, 0xde, 0x00, 0x01], COOKIE = [0x5e, 0x11, 0x9a, 0x37, 0x42, 0x08, 0xbc, 0xd1];
const USER = 'hn_ftth_vanphong01';

const LESSON = { path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-01_Nen-tang-mang/Bai-04_Thiet-bi-ket-noi-mang.md', label: 'Bài 04 — Thiết bị kết nối mạng (modem, router)' };

export const meta = {
  id: 's68-pppoe',
  titleVi: '☎️ PPPoE: router quay số lên nhà mạng',
  titleEn: 'PPPoE dial-up to the ISP',
  descriptionVi: 'Cắm dây quang xong, router phải tìm BRAS, đăng nhập bằng tài khoản nhà mạng rồi mới có IP. Xem từng gói PADI, PADO, PADR, PADS, LCP, CHAP, IPCP và lý do MTU chỉ còn 1492.',
  difficulty: 4,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 260',
    ports: false,
    devices: [
      { id: 'pc', type: 'host', name: 'PC', x: 100, y: 120, lines: [PC.ip] },
      { id: 'r1', type: 'router', name: 'R1', x: 330, y: 120, lines: ['PPPoE client'] },
      { id: 'ont', type: 'switch', name: 'ONT', x: 550, y: 120, lines: ['modem quang, chế độ bridge'] },
      { id: 'bras', type: 'router', name: 'BRAS', x: 780, y: 120, color: '#6b4fa0', lines: ['cổng vào của nhà mạng'] },
      { id: 'net', type: 'cloud', name: 'Internet', x: 940, y: 120 },
    ],
    links: [
      { id: 'l1', a: 'pc', b: 'r1', labelMid: 'LAN' },
      { id: 'l2', a: 'r1', b: 'ont' },
      { id: 'l3', a: 'ont', b: 'bras', labelMid: 'cáp quang' },
      { id: 'l4', a: 'bras', b: 'net' },
    ],
  };
  const sim = new Sim(topology);
  const eth = (dst, src, etherType) => ({ proto: 'ethernet', fields: { dst, src, etherType } });
  const disc = (up, code, session, tags) => sim.frame([
    up ? eth(code === 0x09 ? 'ff:ff:ff:ff:ff:ff' : BRAS.mac, WAN.mac, 0x8863) : eth(WAN.mac, BRAS.mac, 0x8863),
    { proto: 'pppoe', fields: { code, session, tags } }]);
  const sess = (up, pppFields, ...inner) => sim.frame([
    up ? eth(BRAS.mac, WAN.mac, 0x8864) : eth(WAN.mac, BRAS.mac, 0x8864),
    { proto: 'pppoe', fields: { code: 0, session: SID } }, { proto: 'ppp', fields: pppFields }, ...inner]);
  const STEPS = ['1. Tìm BRAS (PADI, PADO, PADR, PADS)', '2. Thống nhất đường truyền (LCP)', '3. Đăng nhập (CHAP)', '4. Nhận IP (IPCP)'];
  const state = (n, more = []) => ({ list: { title: 'Tiến trình kết nối của R1', cols: ['Giai đoạn', 'Trạng thái'], rows: [...STEPS.map((s, i) => [s, i < n ? '✓ xong' : i === n ? 'đang làm' : 'chờ']), ...more] } });
  const up = { fromDevice: 'r1', toDevice: 'bras', kind: 'transit', side: 'encap', activeLayer: 2, lesson: LESSON };
  const down = { ...up, fromDevice: 'bras', toDevice: 'r1', side: 'decap' };

  const padi = disc(true, 0x09, 0, [[0x0101, ''], [0x0103, UNIQ]]);
  sim.capture(padi, 'PPPoE PADI');
  sim.emit({ ...up, titleVi: 'PADI: "Có BRAS nào ở đây không?" (broadcast)', packet: padi, tables: state(0),
    explanationVi: 'R1 chưa có IP và chưa biết MAC của ai, nên hỏi bằng broadcast ở tầng 2, EtherType 0x8863. ONT ở chế độ bridge chỉ chuyển khung đi. Log báo hết giờ ở bước này thường do đứt quang, sai VLAN của nhà mạng, hoặc ONT chưa bật bridge.' });

  const pado = disc(false, 0x07, 0, [[0x0101, ''], [0x0102, BRAS.name], [0x0103, UNIQ], [0x0104, COOKIE]]);
  sim.capture(pado, 'PPPoE PADO');
  sim.emit({ ...down, titleVi: `PADO: ${BRAS.name} chào`, packet: pado, tables: state(0),
    explanationVi: 'BRAS trả lời thẳng cho MAC của R1 và cho biết tên mình. Nhà mạng có thể có nhiều BRAS, R1 thường chọn cái trả lời đầu tiên.' });

  const padr = disc(true, 0x19, 0, [[0x0101, ''], [0x0103, UNIQ], [0x0104, COOKIE]]);
  const pads = disc(false, 0x65, SID, [[0x0101, ''], [0x0103, UNIQ]]);
  sim.capture(padr, 'PPPoE PADR');
  sim.capture(pads, 'PPPoE PADS');
  sim.emit({ ...up, titleVi: 'PADR: R1 xin mở phiên với BRAS này', packet: padr, tables: state(0),
    explanationVi: 'Từ gói này R1 gửi unicast. Bốn gói này giống DHCP về cách nghĩ: hỏi chung, nhận lời chào, chọn một bên, bên đó xác nhận.' });
  sim.emit({ ...down, titleVi: `PADS: BRAS cấp số phiên 0x${SID.toString(16).padStart(4, '0')}`, packet: pads, tables: state(1),
    explanationVi: 'BRAS phân biệt hàng nghìn khách theo MAC cộng Session ID. Hết phần tìm kiếm. Từ đây khung dùng EtherType 0x8864 và mang PPP bên trong.' });

  const lcp = sess(false, { protocol: 0xc021, code: 1, id: 1, mru: 1492, chap: true, magic: 0x3f8a21c7 });
  const lcpAck = sess(true, { protocol: 0xc021, code: 2, id: 1, mru: 1492, chap: true, magic: 0x3f8a21c7 });
  sim.capture(lcp, 'LCP Configure-Request');
  sim.capture(lcpAck, 'LCP Configure-Ack');
  sim.emit({ ...down, titleVi: 'LCP: BRAS đề nghị MRU 1492 và bắt đăng nhập bằng CHAP', packet: lcp, tables: state(1),
    decision: {
      question: 'Ethernet chở được 1500 byte. Vì sao PPPoE chỉ còn 1492?',
      options: ['Nhà mạng bóp băng thông', 'Header PPPoE 6 byte và PPP 2 byte chiếm chỗ', 'CHAP cần 8 byte trong mỗi gói', 'Cáp quang có MTU nhỏ hơn'],
      correct: 1,
      explainVi: 'Hai header này nằm trong phần dữ liệu 1500 byte của khung Ethernet: 1500 − 6 − 2 = 1492.',
    },
    explanationVi: 'LCP thống nhất kích thước gói, cách xác thực và phát hiện lặp vòng. R1 đồng ý bằng Configure-Ack chép lại đúng các lựa chọn này. LCP còn gửi Echo định kỳ để biết đường dây còn sống.' });

  const ch = sess(false, { protocol: 0xc223, code: 1, id: 7, name: BRAS.name, seed: 11 });
  sim.capture(ch, 'CHAP Challenge');
  sim.emit({ ...down, titleVi: 'CHAP: BRAS gửi một số ngẫu nhiên', packet: ch, tables: state(2),
    decision: {
      question: 'R1 phải chứng minh mình biết mật khẩu. Nó gửi gì về?',
      options: ['Mật khẩu dạng chữ', 'Mật khẩu mã hoá bằng khoá của BRAS', 'Tên đăng nhập và mã MD5 tính từ mật khẩu với số ngẫu nhiên', 'Chỉ tên đăng nhập'],
      correct: 2,
      explainVi: 'BRAS (hoặc máy chủ RADIUS phía sau) tự tính lại mã đó và so sánh. Nếu dùng PAP thì mật khẩu đi dạng chữ rõ.',
    },
    explanationVi: 'Số ngẫu nhiên đổi mỗi lần, nên kẻ bắt được gói cũ không phát lại để đăng nhập được.' });

  const rs = sess(true, { protocol: 0xc223, code: 2, id: 7, name: USER, seed: 23 });
  const ok = sess(false, { protocol: 0xc223, code: 3, id: 7, message: 'Authentication success' });
  sim.capture(rs, 'CHAP Response');
  sim.capture(ok, 'CHAP Success');
  sim.emit({ ...up, titleVi: `CHAP: R1 trả lời với tên ${USER}`, packet: rs, tables: state(2),
    explanationVi: 'BRAS chuyển thông tin này sang RADIUS để kiểm tra tài khoản và gói cước. Sai tên, sai mật khẩu hoặc nợ cước thì nhận CHAP Failure. Đây là lỗi hay gặp sau khi thay router mà gõ nhầm tài khoản.' });
  sim.emit({ ...down, titleVi: 'CHAP Success: đăng nhập được', packet: ok, tables: state(3),
    explanationVi: 'R1 vẫn chưa có IP. Bước cuối là IPCP.' });

  const ip0 = sess(true, { protocol: 0x8021, code: 1, id: 1, ip: '0.0.0.0' });
  const nak = sess(false, { protocol: 0x8021, code: 3, id: 1, ip: WAN.ip });
  const ip1 = sess(true, { protocol: 0x8021, code: 1, id: 2, ip: WAN.ip });
  const ack = sess(false, { protocol: 0x8021, code: 2, id: 2, ip: WAN.ip });
  for (const [f, l] of [[ip0, 'IPCP Request 0.0.0.0'], [nak, 'IPCP Nak 203.0.113.57'], [ip1, 'IPCP Request 203.0.113.57'], [ack, 'IPCP Ack']]) sim.capture(f, l);
  sim.emit({ ...up, titleVi: 'IPCP: R1 xin IP bằng địa chỉ 0.0.0.0', packet: ip0, tables: state(3),
    explanationVi: 'Khác DHCP: ở PPP, một bên tự đề nghị địa chỉ, bên kia đồng ý hoặc sửa lại. Gửi 0.0.0.0 là cách nói "tôi chưa có".' });
  sim.emit({ ...down, titleVi: `IPCP Nak: "hãy dùng ${WAN.ip}"`, packet: nak, tables: state(4, [['IP trên cổng Dialer1', `${WAN.ip}/32`], ['MTU', '1492']]),
    explanationVi: 'Nak ở đây không phải lỗi mà là gợi ý. R1 gửi lại Request với đúng IP này và BRAS trả Ack. IP có mặt nạ /32 vì đây là đường nối hai điểm. Default route ra cổng Dialer1 không tự có: cần `ppp ipcp route default` trên Dialer1, hoặc gõ tay `ip route 0.0.0.0 0.0.0.0 Dialer1`. Quên bước này thì cổng có IP mà vẫn không ra được Internet. Kiểm tra bằng show pppoe session và show ip interface brief.' });

  const syn = (e, src, ttl, mss, wrap) => sim.frame([...(wrap || [eth(e[1], e[0], 0x0800)]),
    { proto: 'ipv4', fields: { src, dst: WEB, ttl, id: 0x6801, protocol: 6, flagsDF: true } },
    { proto: 'tcp', fields: { srcPort: 50680, dstPort: 443, seq: 1000, ack: 0, flags: { syn: true }, mss } }]);
  const d1 = syn([PC.mac, LAN.mac], PC.ip, 128, 1460);
  const d2 = syn(null, WAN.ip, 127, 1452, [eth(BRAS.mac, WAN.mac, 0x8864), { proto: 'pppoe', fields: { code: 0, session: SID } }, { proto: 'ppp', fields: { protocol: 0x0021 } }]);
  sim.capture(d1, 'SYN trong LAN, MSS 1460');
  sim.capture(d2, 'SYN trong PPPoE, MSS 1452');
  sim.emit({ kind: 'transit', fromDevice: 'pc', toDevice: 'r1', side: 'encap', activeLayer: 4,
    titleVi: 'PC mở web: SYN với MSS 1460', packet: d1, tables: state(4),
    explanationVi: 'PC không biết phía sau có PPPoE. Nó tính MSS theo MTU 1500 của mạng LAN: 1500 − 20 (IP) − 20 (TCP) = 1460.', lesson: LESSON });
  sim.emit({ ...up, side: 'forward', titleVi: 'R1 bọc gói vào PPPoE và hạ MSS xuống 1452', packet: d2, tables: state(4), changedFields: ['tcp.mss', 'ip.src', 'ip.ttl'],
    explanationVi: 'R1 làm ba việc: PAT đổi IP nguồn, thêm 8 byte PPPoE và PPP, và sửa MSS bằng lệnh ip tcp adjust-mss 1452 (1492 − 40). ' +
      'Quên lệnh này sẽ gặp lỗi khó chịu: ping được, vài trang vào được, nhưng nhiều trang HTTPS treo giữa chừng. Lý do là server gửi gói 1500 byte có cờ DF, gói không lọt qua đường 1492, mà thông báo ICMP lại bị firewall nào đó chặn. ' +
      'Thử nhanh trên Windows: ping -f -l 1464 8.8.8.8 qua được, còn 1465 thì không (1464 + 28 = 1492).' });

  return sim.result();
}
