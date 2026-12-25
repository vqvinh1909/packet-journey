// scenarios/s51-wpa2-4way.js
// Kịch bản 51 (Wi-Fi): bắt tay 4 bước WPA2-Personal sau khi Association xong.
// Mật khẩu không bao giờ đi trên sóng: hai bên cùng tính PMK từ mật khẩu, trao hai số ngẫu nhiên (ANonce, SNonce),
// tính ra PTK, chứng minh cho nhau bằng MIC, rồi AP gửi khoá nhóm GTK.
// Đơn giản hoá: nonce, MIC, GTK là byte mẫu cố định, không tính mật mã thật. File .pcap là khung 802.11 (linktype 105).

import { Sim } from '../engine/simulate.js';

const BC = 'ff:ff:ff:ff:ff:ff';
const STA = { mac: '00:1a:2b:00:00:52' };
const AP = { bssid: '00:1a:2b:aa:00:02' };
const SSID = 'CongTy-WiFi', CH = 36;

const LESSON = {
  path: '../Network security/Module-04_Bao-ve-ha-tang-Server-Network-Cloud/Bai-24_WiFi-Security-WPA3-Enterprise-Guest-Network.md',
  label: 'Bài 24 Security — Bảo mật Wi-Fi, WPA3',
};
const L_WLAN = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-05_Remote-Access-va-Wireless/Bai-24_Wireless-LAN.md',
  label: 'Bài 24 — Wireless LAN',
};

export const meta = {
  id: 's51-wpa2-4way',
  titleVi: '📶 Wi-Fi: bắt tay 4 bước WPA2 (mật khẩu không đi trên sóng)',
  titleEn: 'Wi-Fi: WPA2 4-way handshake',
  descriptionVi: 'Từ mật khẩu Wi-Fi ra khoá mã hoá: PMK, ANonce/SNonce, PTK, MIC và GTK qua 4 bản tin EAPOL-Key. Vì sao mật khẩu yếu vẫn bị dò được.',
  difficulty: 4,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 240',
    ports: false,
    devices: [
      { id: 'sta', type: 'host', name: 'Laptop (supplicant)', x: 180, y: 120, color: '#2c5f8a', lines: [STA.mac] },
      { id: 'ap', type: 'switch', icon: 'ap', name: 'AP (authenticator)', x: 760, y: 120, lines: [`SSID ${SSID}`, 'WPA2-PSK, AES'] },
    ],
    links: [{ id: 'l1', a: 'sta', b: 'ap', wifi: true, labelMid: '802.11, kênh 36' }],
  };
  const sim = new Sim(topology);
  sim.linktype = 105;
  let seq = 40;
  const fromAp = (extra) => ({ kind: 'data', fromDS: true, addr1: STA.mac, addr2: AP.bssid, addr3: AP.bssid, seq: ++seq, ...extra });
  const fromSta = (extra) => ({ kind: 'data', toDS: true, addr1: AP.bssid, addr2: STA.mac, addr3: AP.bssid, seq: ++seq, ...extra });
  const key = (wl, msg, replay) => sim.frame([
    { proto: 'wlan', fields: wl },
    { proto: 'snap', fields: { etherType: 0x888e } },
    { proto: 'eapolKey', fields: { msg, replay } },
  ]);
  const keys = (rows) => ({ list: { title: 'Khoá mỗi bên đang có', cols: ['Khoá', 'Laptop', 'AP'], rows } });
  const PMK = ['PMK (từ mật khẩu + SSID)', '✓', '✓'];

  const beacon = sim.frame([{ proto: 'wlan', fields: { kind: 'beacon', addr1: BC, addr2: AP.bssid, addr3: AP.bssid, seq: ++seq, ssid: SSID, channel: CH, wpa2: 'psk' } }]);
  sim.capture(beacon, 'Beacon (có RSN)');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sta', side: 'encap', activeLayer: 2,
    titleVi: 'Beacon có RSN IE: mạng dùng WPA2-PSK, mã hoá AES', packet: beacon,
    explanationVi: 'Khác mạng mở ở s50: bit Privacy bật và có thêm IE 48 (RSN) báo bộ mã CCMP-AES và kiểu xác thực PSK. Laptop đọc đây để biết sẽ phải bắt tay WPA2 sau khi kết nối.',
    lesson: L_WLAN });

  const aReq = sim.frame([{ proto: 'wlan', fields: { kind: 'assocReq', addr1: AP.bssid, addr2: STA.mac, addr3: AP.bssid, seq: ++seq, ssid: SSID, wpa2: 'psk' } }]);
  sim.capture(aReq, 'Association Request (có RSN)');
  sim.emit({ kind: 'transit', fromDevice: 'sta', toDevice: 'ap', side: 'encap', activeLayer: 2,
    titleVi: 'Probe, Authentication, Association như s50 (gói cuối có RSN)', packet: aReq,
    explanationVi: 'Các bước tìm mạng, Open System và Association giống hệt s50. Khác ở chỗ Association Request mang RSN IE: laptop chọn CCMP và PSK. Sau Association, AP chặn mọi khung dữ liệu của laptop trừ EAPOL cho tới khi bắt tay xong.',
    lesson: L_WLAN });

  sim.emit({ kind: 'process', atDevice: 'sta', side: 'inspect', activeLayer: 2,
    titleVi: 'Cả hai đã có sẵn PMK, tính từ mật khẩu',
    tables: keys([PMK, ['PTK (khoá phiên)', '—', '—'], ['GTK (khoá nhóm)', '—', 'AP tự sinh']]),
    explanationVi: 'PMK = PBKDF2(mật khẩu, SSID, 4096 vòng, 256 bit). Laptop tính từ mật khẩu người dùng gõ; AP tính từ mật khẩu đã cấu hình. Mật khẩu và PMK không bao giờ được gửi đi. Vì SSID góp vào công thức, cùng mật khẩu nhưng khác SSID cho PMK khác.',
    lesson: LESSON });

  // ===== Bản tin 1 =====
  const m1 = key(fromAp(), 1, 1);
  sim.capture(m1, 'EAPOL-Key 1/4');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sta', side: 'encap', activeLayer: 2,
    titleVi: 'Bản tin 1/4: AP gửi ANonce', packet: m1,
    explanationVi: 'ANonce là số ngẫu nhiên AP vừa sinh. Bản tin chưa có MIC (toàn 0) vì AP chưa có khoá phiên. EAPOL chạy trong khung dữ liệu 802.11, SNAP mang EtherType 0x888e.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'sta', side: 'inspect', activeLayer: 2,
    titleVi: 'Laptop sinh SNonce rồi tính PTK',
    tables: keys([PMK, ['PTK = KCK + KEK + TK', '✓', '—'], ['GTK (khoá nhóm)', '—', 'AP tự sinh']]),
    explanationVi: 'PTK = PRF(PMK, ANonce, SNonce, MAC của AP, MAC của laptop). Vì hai nonce mới mỗi lần, mỗi lần kết nối có PTK khác. PTK chia ba: KCK để tính MIC, KEK để mã hoá khoá gửi kèm, TK để mã hoá dữ liệu.',
    lesson: LESSON });

  // ===== Bản tin 2 =====
  const m2 = key(fromSta(), 2, 1);
  sim.capture(m2, 'EAPOL-Key 2/4');
  sim.emit({ kind: 'transit', fromDevice: 'sta', toDevice: 'ap', side: 'encap', activeLayer: 2,
    titleVi: 'Bản tin 2/4: laptop gửi SNonce kèm MIC', packet: m2,
    decision: {
      question: 'Người dùng gõ sai mật khẩu Wi-Fi. Bắt tay hỏng ở đâu?',
      options: ['AP so mật khẩu trong bản tin 2 và thấy sai', 'Laptop có PMK sai nên PTK sai, MIC trong bản tin 2 không khớp, AP bỏ qua', 'Association Request bị từ chối', 'DHCP không cấp IP'],
      correct: 1,
      explainVi: 'Không có trường mật khẩu nào trên sóng. AP tự tính PTK bằng PMK đúng; MIC laptop tính bằng PMK sai nên không khớp. AP lặng lẽ bỏ, laptop báo "sai mật khẩu" sau vài lần thử.',
    },
    explanationVi: 'Laptop gửi SNonce (chưa mã hoá) và MIC tính bằng KCK. MIC chứng minh laptop biết mật khẩu mà không phải gửi mật khẩu. Kèm theo là RSN IE của laptop để AP đối chiếu với Association Request.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'ap', side: 'inspect', activeLayer: 2,
    titleVi: 'AP tính PTK, kiểm MIC: khớp → laptop biết đúng mật khẩu',
    tables: keys([PMK, ['PTK = KCK + KEK + TK', '✓', '✓'], ['GTK (khoá nhóm)', '—', '✓']]),
    explanationVi: 'Có SNonce rồi, AP tính được cùng một PTK. AP dùng KCK của mình tính lại MIC của bản tin 2: khớp nghĩa là hai bên có cùng PMK, tức cùng mật khẩu.',
    lesson: LESSON });

  // ===== Bản tin 3 =====
  const m3 = key(fromAp(), 3, 2);
  sim.capture(m3, 'EAPOL-Key 3/4');
  sim.emit({ kind: 'transit', fromDevice: 'ap', toDevice: 'sta', side: 'encap', activeLayer: 2,
    titleVi: 'Bản tin 3/4: AP bảo cài khoá, gửi GTK đã mã hoá', packet: m3,
    explanationVi: 'Cờ Install bật: hãy cài PTK. Kèm GTK (khoá chung cho broadcast/multicast của cả mạng) đã mã hoá bằng KEK. Bản tin có MIC để laptop biết đúng là AP thật, cũng có cùng PMK. Replay Counter tăng lên 2.',
    lesson: LESSON });

  // ===== Bản tin 4 =====
  const m4 = key(fromSta(), 4, 2);
  sim.capture(m4, 'EAPOL-Key 4/4');
  sim.emit({ kind: 'transit', fromDevice: 'sta', toDevice: 'ap', side: 'encap', activeLayer: 2,
    titleVi: 'Bản tin 4/4: laptop xác nhận, hai bên cài khoá', packet: m4,
    tables: keys([PMK, ['PTK = KCK + KEK + TK', '✓ đã cài', '✓ đã cài'], ['GTK (khoá nhóm)', '✓ đã cài', '✓']]),
    explanationVi: 'Laptop xác nhận đã cài khoá. Từ đây AP mở cổng cho dữ liệu của laptop, và mọi khung dữ liệu đều mã hoá bằng TK.',
    lesson: LESSON });

  // ===== Dữ liệu sau khi có khoá =====
  const enc = sim.frame([{ proto: 'wlan', fields: fromSta({ addr3: BC, ccmp: { pn: 1, size: 310, what: 'gói DHCP DISCOVER' } }) }]);
  sim.capture(enc, 'Dữ liệu đã mã hoá (CCMP)');
  sim.emit({ kind: 'transit', fromDevice: 'sta', toDevice: 'ap', side: 'encap', activeLayer: 2,
    titleVi: 'Khung dữ liệu đầu tiên: đã mã hoá (Protected = 1)', packet: enc,
    explanationVi: 'So với khung DISCOVER ở s50: header 802.11 vẫn đọc được (địa chỉ MAC, cờ), nhưng sau đó chỉ còn CCMP header, phần mã hoá và MIC. Người bắt sóng không đọc được IP hay DHCP bên trong.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'ap', side: 'inspect', activeLayer: 2,
    titleVi: 'Điểm yếu của WPA2-PSK và WPA3 sửa thế nào',
    decision: {
      question: 'Kẻ tấn công bắt được bản tin 1 và 2 của một lần kết nối. Hắn làm gì được?',
      options: ['Đọc ngay mật khẩu trong gói', 'Thử từng mật khẩu trong từ điển ngoại tuyến, mật khẩu nào cho MIC khớp là đúng', 'Không làm gì được vì đã có MIC', 'Lấy được PMK từ ANonce'],
      correct: 1,
      explainVi: 'ANonce, SNonce, hai MAC và SSID đều nằm trong gói. Hắn chỉ cần đoán mật khẩu, tính lại MIC và so. Mật khẩu ngắn hoặc phổ biến bị dò ra nhanh.',
    },
    explanationVi: 'Với WPA2-PSK, mọi thứ trừ mật khẩu đều lộ trên sóng, nên mật khẩu yếu bị dò ngoại tuyến (offline dictionary attack). WPA3-Personal thay PSK bằng SAE: mỗi lần đoán phải trao đổi trực tiếp với AP, không dò ngoại tuyến được, và có forward secrecy. Doanh nghiệp nên dùng WPA2/WPA3-Enterprise (802.1X, mỗi người một tài khoản, như s49).',
    lesson: LESSON });

  return sim.result();
}
