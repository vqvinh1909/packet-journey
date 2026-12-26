// scenarios/s54-syslog.js
// Kịch bản 54 (Quản trị): router gửi log về máy chủ Syslog qua UDP 514.
// PRI = facility × 8 + severity; `logging trap` quyết định mức nào được gửi đi.

import { Sim } from '../engine/simulate.js';
import { udpFrame } from './_mgmt.js';

const R1 = { mac: '00:1a:2b:00:54:01', ip: '10.0.0.1' };
const LOG = { mac: '00:1a:2b:00:54:32', ip: '10.0.0.50' };
const LOCAL7 = 23;

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-04_Dich-vu-va-Bao-mat-co-ban/Bai-18_NTP-va-Syslog.md',
  label: 'Bài 18 — NTP và Syslog',
};

export const meta = {
  id: 's54-syslog',
  titleVi: '📜 Quản trị: Syslog gửi log tập trung (PRI, severity)',
  titleEn: 'Syslog to a central server',
  descriptionVi: 'Cổng mạng rớt, router gửi log về máy chủ Syslog qua UDP 514. Đọc PRI, 8 mức severity và cách `logging trap` lọc log.',
  difficulty: 2,
  lesson: LESSON,
};

const SEV = [['0', 'Emergency', 'hệ thống không dùng được'], ['1', 'Alert', 'cần xử lý ngay'], ['2', 'Critical', 'lỗi nghiêm trọng'], ['3', 'Error', 'lỗi, ví dụ cổng down'], ['4', 'Warning', 'cảnh báo'], ['5', 'Notice', 'bình thường nhưng đáng chú ý'], ['6', 'Informational', 'thông tin'], ['7', 'Debug', 'gỡ lỗi, rất nhiều']];

export function build() {
  const topology = {
    viewBox: '0 0 1000 240',
    ports: false,
    devices: [
      { id: 'r1', type: 'router', name: 'R1', x: 200, y: 120, lines: [R1.ip, 'logging host 10.0.0.50'] },
      { id: 'log', type: 'host', icon: 'server', name: 'Syslog server', x: 760, y: 120, color: '#2e7d5b', lines: [LOG.ip, 'UDP 514'] },
    ],
    links: [{ id: 'l', a: 'r1', b: 'log', labelMid: 'UDP 514' }],
  };
  const sim = new Sim(topology);
  let n = 51, id = 0x5400;
  const send = (sev, text) => udpFrame(sim, R1, LOG, 51514, 514, { proto: 'syslog', fields: { facility: LOCAL7, severity: sev, text: `${++n}: ${text}` } }, ++id);
  const seen = [];
  const inbox = (line) => { seen.push(line); return { list: { title: 'Syslog server đã nhận', cols: ['Mức', 'Nội dung'], rows: [...seen] } }; };

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 7,
    titleVi: 'Cấu hình: gửi log mức 0–6 về 10.0.0.50',
    tables: { list: { title: '8 mức severity (số nhỏ = nặng)', cols: ['Mức', 'Tên', 'Ví dụ'], rows: SEV } },
    explanationVi: '`logging host 10.0.0.50` chỉ nơi nhận; `logging trap informational` (mức 6) gửi mọi log từ 0 tới 6, bỏ debug; `service timestamps log datetime msec` gắn giờ tới mili giây. Giờ chỉ đúng khi đã đồng bộ NTP (kịch bản s53). Mẹo nhớ thứ tự: "Every Awesome Cisco Engineer Will Need Ice cream Daily".',
    lesson: LESSON });

  const down = send(3, 'Nov 25 08:15:02.117: %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down');
  sim.capture(down, '%LINK-3-UPDOWN');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'log', side: 'encap', activeLayer: 7,
    titleVi: 'Cổng Gi0/1 rớt: gửi %LINK-3-UPDOWN (PRI 187)', packet: down, tables: inbox(['3 Error', '%LINK-3-UPDOWN Gi0/1 down']),
    explanationVi: 'PRI = 23 (local7, mặc định của Cisco) × 8 + 3 (Error) = 187. Trong nội dung: số thứ tự, thời gian, rồi %LINK-3-UPDOWN = facility LINK, severity 3, tên sự kiện UPDOWN. Dấu * trước giờ nghĩa là đồng hồ chưa đáng tin, dấu chấm nghĩa là đã mất đồng bộ NTP. Ở đây không có dấu nào; muốn chắc giờ lấy từ NTP thì gõ `show clock detail`.',
    lesson: LESSON });

  const proto = send(5, 'Nov 25 08:15:03.118: %LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to down');
  sim.capture(proto, '%LINEPROTO-5-UPDOWN');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'log', side: 'encap', activeLayer: 7,
    titleVi: 'Một giây sau: %LINEPROTO-5-UPDOWN (PRI 189)', packet: proto, tables: inbox(['5 Notice', '%LINEPROTO-5-UPDOWN Gi0/1 down']),
    explanationVi: 'Hai dòng đi đôi: LINK là tầng 1 (tín hiệu), LINEPROTO là tầng 2 (giao thức đường truyền). PRI = 23 × 8 + 5 = 189.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 7,
    titleVi: 'Log debug (mức 7) không được gửi đi',
    decision: {
      question: 'Đổi thành `logging trap warning`. Hai log vừa rồi (mức 3 và 5), log nào còn được gửi tới server?',
      options: ['Cả hai', 'Chỉ mức 3 (%LINK-3)', 'Chỉ mức 5 (%LINEPROTO-5)', 'Không log nào'],
      correct: 1,
      explainVi: 'warning = mức 4: gửi các log có số từ 0 tới 4. Mức 3 qua, mức 5 (Notice) bị bỏ.',
    },
    explanationVi: 'R1 đang bật `debug ip ospf adj` nên sinh nhiều log mức 7. Với `logging trap informational` (mức 6), các log mức 7 không gửi lên server. Chúng chỉ còn ở bộ đệm hoặc màn hình của router, nếu hai nơi đó được bật cho mức 7. Mức càng cao thì càng nhiều log và càng tốn băng thông, dung lượng lưu trữ.',
    lesson: LESSON });

  const cfg = send(5, 'Nov 25 08:16:40.502: %SYS-5-CONFIG_I: Configured from console by admin on vty0 (10.0.0.99)');
  sim.capture(cfg, '%SYS-5-CONFIG_I');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'log', side: 'encap', activeLayer: 7,
    titleVi: 'Có người sửa cấu hình: %SYS-5-CONFIG_I', packet: cfg, tables: inbox(['5 Notice', '%SYS-5-CONFIG_I admin từ 10.0.0.99']),
    explanationVi: 'Log cho biết ai sửa cấu hình, qua đường nào (vty0 = SSH/Telnet) và từ IP nào. Đây là dấu vết quan trọng khi điều tra sự cố hoặc tấn công, vì thế log cần gửi ra ngoài: kẻ tấn công vào được router có thể xoá log trong bộ đệm, nhưng không xoá được bản đã gửi đi.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'log', side: 'decap', activeLayer: 7,
    titleVi: 'Server lưu, lọc và cảnh báo; nhưng UDP có thể mất log',
    explanationVi: 'Máy chủ Syslog (Kiwi, rsyslog, Graylog, SIEM) gom log nhiều thiết bị, lọc theo mức, và báo qua email hoặc chat khi có log mức thấp số (0–3). Hạn chế: UDP 514 không xác nhận, không mã hoá, nên log có thể mất hoặc bị đọc trộm. Khi cần chắc chắn và bảo mật thì dùng Syslog qua TCP và TLS (cổng 6514).',
    lesson: LESSON });

  return sim.result();
}
