// scenarios/s53-ntp.js
// Kịch bản 53 (Quản trị): router đồng bộ giờ với máy chủ NTP.
// Bốn mốc thời gian T1–T4 cho ra độ lệch đồng hồ (offset) và độ trễ đường truyền (delay).
// Số liệu: đồng hồ router chậm 3,2 giây; mỗi chiều mất 12 ms; server xử lý 0,5 ms.

import { Sim } from '../engine/simulate.js';
import { udpFrame } from './_mgmt.js';
import { clock } from '../protocols/mgmt.js';

const R1 = { mac: '00:1a:2b:00:53:01', ip: '10.0.0.1' };
const NTP = { mac: '00:1a:2b:00:53:7b', ip: '10.0.0.123', ttl: 64 };
const UP = '192.0.2.10'; // máy chủ stratum 1 phía trên
// thời điểm theo giây sau 08:00:00 giờ Việt Nam; T1, T4 theo đồng hồ router (chậm 3,2 s), T2, T3 theo đồng hồ server
const T1 = 6.8, T2 = 10.012, T3 = 10.0125, T4 = 6.8245;
const OFFSET = ((T2 - T1) + (T3 - T4)) / 2, DELAY = (T4 - T1) - (T3 - T2);

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-04_Dich-vu-va-Bao-mat-co-ban/Bai-18_NTP-va-Syslog.md',
  label: 'Bài 18 — NTP và Syslog',
};

export const meta = {
  id: 's53-ntp',
  titleVi: '🕒 Quản trị: NTP đồng bộ giờ (4 mốc thời gian)',
  titleEn: 'NTP time synchronization',
  descriptionVi: 'Router hỏi giờ máy chủ NTP qua UDP 123. Từ 4 mốc T1–T4, router tính đồng hồ mình lệch bao nhiêu và đường truyền trễ bao lâu.',
  difficulty: 3,
  lesson: LESSON,
};

const fmt = (x) => `${x.toFixed(4).replace('.', ',')} s`;

export function build() {
  const topology = {
    viewBox: '0 0 1000 240',
    ports: false,
    devices: [
      { id: 'r1', type: 'router', name: 'R1', x: 200, y: 120, lines: [R1.ip, 'ntp server 10.0.0.123'] },
      { id: 'ntp', type: 'host', icon: 'server', name: 'NTP server', x: 760, y: 120, color: '#2e7d5b', lines: [NTP.ip, `stratum 2 (theo ${UP})`] },
    ],
    links: [{ id: 'l', a: 'r1', b: 'ntp', labelMid: 'UDP 123' }],
  };
  const sim = new Sim(topology);
  const marks = (rows) => ({ list: { title: 'Các mốc thời gian', cols: ['Mốc', 'Ý nghĩa', 'Giá trị'], rows } });
  const row1 = ['T1', 'R1 gửi (đồng hồ R1)', clock(T1)];
  const row2 = ['T2', 'Server nhận (đồng hồ server)', clock(T2)];
  const row3 = ['T3', 'Server gửi (đồng hồ server)', clock(T3)];
  const row4 = ['T4', 'R1 nhận (đồng hồ R1)', clock(T4)];

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 7,
    titleVi: 'Đồng hồ R1 đang chậm: log và chứng chỉ sẽ sai giờ',
    tables: { list: { title: 'Vì sao giờ phải đúng', cols: ['Việc', 'Khi giờ sai'], rows: [['Đọc log nhiều thiết bị', 'không ghép được sự kiện theo thứ tự'], ['Chứng chỉ (SSH, DTLS, HTTPS)', 'bị coi là chưa hiệu lực hoặc hết hạn'], ['Xác thực Kerberos/AD', 'lệch quá 5 phút là từ chối'], ['Log trên router', 'có dấu * = giờ chưa đồng bộ']] } },
    explanationVi: 'Cấu hình `ntp server 10.0.0.123` cho R1 hỏi giờ định kỳ. NTP chạy trên UDP 123, cả hai đầu đều dùng cổng 123.',
    lesson: LESSON });

  const req = udpFrame(sim, R1, NTP, 123, 123, { proto: 'ntp', fields: { mode: 3, stratum: 0, poll: 6, xmt: T1 } }, 0x5301);
  sim.capture(req, 'NTP client (mode 3)');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'ntp', side: 'encap', activeLayer: 7,
    titleVi: 'R1 hỏi giờ: ghi T1 vào Transmit Timestamp', packet: req, tables: marks([row1]),
    explanationVi: `Gói 48 byte, mode 3 (client). R1 ghi T1 = ${clock(T1)} theo đồng hồ của nó, vốn đang chậm. Mốc thời gian NTP tính bằng giây từ năm 1900 cộng phần lẻ 32 bit (độ phân giải khoảng 0,2 ns).`,
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'ntp', side: 'inspect', activeLayer: 7,
    titleVi: 'Server ghi T2 lúc nhận, T3 lúc gửi',
    tables: marks([row1, row2, row3]),
    explanationVi: 'Server đóng dấu thời điểm nhận (T2) và thời điểm gửi trả lời (T3) bằng đồng hồ của nó. T3 − T2 là thời gian server xử lý, cần trừ ra khi tính độ trễ đường truyền.',
    lesson: LESSON });

  const resp = udpFrame(sim, NTP, R1, 123, 123, { proto: 'ntp', fields: { mode: 4, stratum: 2, poll: 6, refId: UP, ref: -40.5, org: T1, rec: T2, xmt: T3 } }, 0x7b01);
  sim.capture(resp, 'NTP server (mode 4)');
  sim.emit({ kind: 'transit', fromDevice: 'ntp', toDevice: 'r1', side: 'encap', activeLayer: 7,
    titleVi: 'Server trả lời: chép lại T1, kèm T2 và T3', packet: resp, tables: marks([row1, row2, row3]),
    explanationVi: `Mode 4 (server), stratum 2: server đồng bộ theo ${UP} (stratum 1). Origin Timestamp chép nguyên T1 của R1, để R1 biết đây là trả lời cho gói nào và chống gói giả.`,
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'decap', activeLayer: 7,
    titleVi: `R1 ghi T4, tính: lệch ${fmt(OFFSET)}, trễ ${fmt(DELAY)}`,
    tables: marks([row1, row2, row3, row4, ['offset', '((T2 − T1) + (T3 − T4)) / 2', `+${fmt(OFFSET)} (R1 chậm)`], ['delay', '(T4 − T1) − (T3 − T2)', fmt(DELAY)]]),
    decision: {
      question: 'Công thức offset giả định điều gì về đường truyền?',
      options: ['Chiều đi và chiều về mất thời gian bằng nhau', 'Không có độ trễ', 'Server nhanh hơn client', 'Gói không bao giờ mất'],
      correct: 0,
      explainVi: 'NTP lấy trung bình hai chiều. Nếu đường đi và đường về lệch nhau (ví dụ đi đường cáp quang, về đường vệ tinh), offset sai đúng bằng nửa phần chênh.',
    },
    explanationVi: `T4 − T1 = ${fmt(T4 - T1)} là cả vòng đi–về theo đồng hồ R1; trừ thời gian server xử lý (T3 − T2) ra delay ${fmt(DELAY)}. Offset cho biết đồng hồ R1 chậm ${fmt(OFFSET)} so với server. Cái hay: không cần biết đồng hồ nào đúng trước, chỉ cần 4 mốc.`,
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 7,
    titleVi: 'R1 chỉnh giờ, lên stratum 3, giãn chu kỳ hỏi',
    tables: { list: { title: 'show ntp status (rút gọn)', cols: ['Mục', 'Giá trị'], rows: [['Clock', 'synchronized'], ['Stratum', '3'], ['Reference', NTP.ip], ['Poll', '64 s, tăng dần tới 1024 s khi ổn định']] } },
    explanationVi: 'Lệch nhỏ thì NTP chỉnh từ từ (slew: chạy nhanh hoặc chậm hơn một chút) để log không bị nhảy giờ; lệch lớn thì đặt lại một lần (step). R1 thành stratum 3 và có thể cấp giờ cho thiết bị khác. Nên dùng ít nhất 3 server để loại server sai, bật xác thực NTP, và chặn truy vấn từ ngoài để tránh bị lợi dụng khuếch đại DDoS (xem case study trong bài).',
    lesson: LESSON });

  return sim.result();
}
