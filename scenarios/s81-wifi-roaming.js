// scenarios/s81-wifi-roaming.js
// Kịch bản 81 (Sự cố): đang gọi thoại qua Wi-Fi, đi sang phòng khác thì đứt tiếng. Máy bám AP cũ quá lâu và chuyển AP quá chậm.
// Đơn giản hoá: khung 802.11 thô; mức sóng và thời gian là ví dụ điển hình, thực tế tuỳ máy và RADIUS.

import { story, tbl, ask, cut, good } from './_fault.js';
import { meta as wifi } from './s50-wifi-association.js';

const STA = '00:1a:2b:81:00:10', A1 = '00:1a:2b:81:01:01', A2 = '00:1a:2b:81:02:02', GW = '00:1a:2b:81:00:01';
const BC = 'ff:ff:ff:ff:ff:ff', SSID = 'CONGTY';

export const meta = {
  id: 's81-wifi-roaming',
  titleVi: '🚶 Sự cố: đi qua phòng khác thì cuộc gọi Wi-Fi đứt tiếng (roaming)',
  titleEn: 'Wi-Fi roaming failure',
  descriptionVi: 'Sóng vẫn đầy vạch mà gọi thoại đứt mỗi khi di chuyển. Theo máy từ AP1 sang AP2, xem vì sao nó không chịu chuyển, mất bao lâu để chuyển, và 802.11k/v/r giúp gì.',
  difficulty: 4,
  lesson: wifi.lesson,
};

export function build() {
  const s = story({
    viewBox: '0 0 1000 340',
    devices: [
      { id: 'a1', type: 'host', icon: 'ap', name: 'AP1', x: 230, y: 80, lines: ['kênh 1', 'phòng họp'] },
      { id: 'a2', type: 'host', icon: 'ap', name: 'AP2', x: 770, y: 80, lines: ['kênh 6', 'hành lang'] },
      { id: 'sta', type: 'host', name: 'Điện thoại', x: 640, y: 270, lines: ['đang gọi thoại'] },
    ],
    links: [{ id: 'l1', a: 'sta', b: 'a1' }, { id: 'l2', a: 'sta', b: 'a2' }],
  }, meta.lesson, 105);
  let seq = 80;
  const w = (f) => [{ proto: 'wlan', fields: { seq: ++seq, ...f } }];
  const mg = (kind, from, to, bss, f = {}) => w({ kind, addr1: to, addr2: from, addr3: bss, ...f });
  const voice = (ap, pn) => w({ kind: 'data', toDS: true, addr1: ap, addr2: STA, addr3: GW, ccmp: { pn, size: 220, what: 'gói thoại RTP' } });
  const air = (r1, r2, on, rate) => tbl('Điện thoại đo được', ['AP', 'Mức sóng', 'Đang dùng'], [['AP1', `${r1} dBm`, on === 1 ? `có, ${rate}` : '-'], ['AP2', `${r2} dBm`, on === 2 ? `có, ${rate}` : '-']]);

  s.go('sta', 'a1', 'Trong phòng họp: gọi qua AP1 rất tốt', voice(A1, 101), 'Mức sóng −50 dBm là mạnh. Thoại gửi một gói mỗi 20 ms, nên chỉ cần ngắt quãng trên 150 ms là nghe thấy tiếng đứt.', { l: 2, tables: air(-50, -82, 1, '144 Mbps'), overlay: good(['l1', '']) });
  s.go('sta', 'a1', 'Đi ra hành lang: vẫn bám AP1 dù sóng yếu', voice(A1, 940), 'Sóng AP1 tụt còn −79 dBm, trong khi AP2 ở ngay trên đầu với −52 dBm. Khung phải gửi lại nhiều lần, tốc độ rớt. Người dùng nhìn vẫn thấy "có sóng".', {
    l: 2, tables: air(-79, -52, 1, '6 Mbps, gửi lại nhiều'), overlay: cut(['l1', '−79 dBm']),
    decision: ask('Ai quyết định lúc nào chuyển AP?', 'Chính điện thoại', ['AP1', 'WLC', 'Switch'], 'Mạng chỉ gợi ý được. Mỗi hãng máy có ngưỡng riêng, ví dụ quanh −70 đến −75 dBm. Máy cứ bám AP xa gọi là "sticky client".', 0) });
  s.go('sta', 'a2', 'Cuối cùng máy đi tìm AP khác: Probe Request', mg('probeReq', STA, BC, BC, { ssid: SSID }), 'Máy phải rời kênh 1 để dò từng kênh khác, mỗi kênh vài chục ms. Trong lúc dò, gói thoại bị dồn lại. Mạng 5 GHz nhiều kênh thì dò càng lâu.', { l: 2, tables: air(-84, -50, 1, 'gần như mất'), overlay: cut(['l1', 'gần mất']) });
  s.go('a2', 'sta', 'AP2 trả lời: cùng tên mạng, sóng mạnh', mg('probeResp', A2, STA, A2, { ssid: SSID, channel: 6, wpa2: 'eap' }), 'Hai AP phải cùng SSID và cùng kiểu bảo mật thì máy mới chuyển được. Cùng VLAN là cách đơn giản nhất để giữ nguyên IP. Khác VLAN thì máy phải xin IP lại và cuộc gọi rớt hẳn, trừ khi WLC hỗ trợ roaming lớp 3: lưu lượng được chuyển ngược về WLC cũ nên máy vẫn dùng IP cũ.', { l: 2, tables: air(-84, -50, 1, 'gần như mất') });
  s.go('sta', 'a2', 'Reassociation Request: "tôi chuyển từ AP1 sang"', mg('reassocReq', STA, A2, A2, { ssid: SSID, wpa2: 'eap', oldAp: A1 }), 'Khác Association thường ở trường Current AP Address: nó cho AP2 biết máy đang ở AP nào, để hệ thống chuyển nốt gói còn chờ.', { l: 2, tables: air(-85, -50, 0, '') });
  s.go('a2', 'sta', 'AP2 chấp nhận, nhưng chưa gửi dữ liệu được', mg('reassocResp', A2, STA, A2, { wpa2: 'eap', aid: 3 }), 'Mạng dùng WPA2-Enterprise và chưa bật cách dùng lại khoá nào (PMK caching, OKC hay 802.11r), nên máy phải xác thực 802.1X lại từ đầu với RADIUS, rồi bắt tay 4 bước. Khoảng 10 lượt hỏi đáp; RADIUS đặt ở trụ sở xa thì mất cả giây.', {
    l: 2, tables: tbl('Thời gian ngắt khi chuyển AP (ví dụ)', ['Phần việc', 'Thường', 'Có 802.11r'], [['Dò kênh', '200 ms', '50 ms (nhờ 802.11k)'], ['802.1X với RADIUS', '500 ms', '0'], ['Bắt tay 4 bước', '40 ms', 'gộp vào Reassociation'], ['Tổng', '≈ 740 ms: đứt tiếng', '≈ 60 ms: không nhận ra']]),
    decision: ask('Phần nào chiếm nhiều thời gian nhất?', 'Xác thực 802.1X lại với RADIUS', ['Gói Reassociation', 'Beacon', 'Cấp lại IP'], '802.11r (Fast Transition) cho phép dùng lại khoá đã có trong cùng nhóm AP, khỏi hỏi RADIUS.', 2) });

  s.at('a2', 'Bằng chứng: xem trên WLC, đừng chỉ nhìn vạch sóng',
    'Trên WLC mở chi tiết máy khách: RSSI, SNR, tỉ lệ gửi lại, lịch sử chuyển AP. RSSI dưới −70 dBm mà vẫn ở AP cũ là sticky client. SNR dưới 25 dB thì thoại kém dù vạch sóng còn cao.', {
      l: 2, tables: tbl('Sửa gì', ['Việc', 'Để làm gì'], [['Giảm công suất phát của AP', 'vùng phủ vừa đủ chồng nhau 15 đến 20%, máy chịu chuyển sớm'], ['Tắt tốc độ thấp (1, 2, 5.5, 11 Mbps)', 'máy ở xa không bám được nữa'], ['802.11k', 'AP đưa danh sách AP lân cận, khỏi dò mọi kênh'], ['802.11v', 'mạng gợi ý máy nên chuyển'], ['802.11r', 'chuyển nhanh, không hỏi lại RADIUS']]),
      decision: ask('Có người đề nghị tăng công suất phát của AP lên hết cỡ. Nên không?', 'Không, máy sẽ bám AP xa lâu hơn và nhiễu nhiều hơn', ['Nên, sóng càng mạnh càng tốt', 'Nên, nhưng chỉ ban đêm', 'Không, vì tốn điện'], 'Điện thoại phát yếu hơn AP nhiều. AP phát mạnh thì máy nghe AP rõ nhưng AP không nghe được máy.', 1) });
  s.go('sta', 'a2', 'Sau khi chỉnh: chuyển AP ở −70 dBm, thoại liền mạch', voice(A2, 12), 'Kiểm lại bằng cách vừa gọi vừa đi hết hành lang, và xem lịch sử chuyển AP trên WLC. Máy cũ có thể không hỗ trợ 802.11r, nên bật kiểu "adaptive" hoặc thử trên một SSID riêng trước.', { l: 2, tables: air(-71, -50, 2, '144 Mbps'), overlay: good(['l2', '−50 dBm']) });
  return s.end();
}
