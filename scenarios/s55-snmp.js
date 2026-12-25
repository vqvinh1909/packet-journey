// scenarios/s55-snmp.js
// Kịch bản 55 (Quản trị): máy giám sát (NMS) hỏi router bằng SNMPv2c GET, router trả Response,
// rồi chủ động gửi Trap khi cổng rớt. Mã hoá BER (ASN.1) thật; community đi dạng rõ.

import { Sim } from '../engine/simulate.js';
import { udpFrame } from './_mgmt.js';

const NMS = { mac: '00:1a:2b:00:55:60', ip: '10.0.0.60', ttl: 64 };
const R1 = { mac: '00:1a:2b:00:55:01', ip: '10.0.0.1' };
const COMM = 'Monitor-RO';
const OID = { sysUpTime: '1.3.6.1.2.1.1.3.0', sysName: '1.3.6.1.2.1.1.5.0', ifInOctets: '1.3.6.1.2.1.2.2.1.10.2', trapOid: '1.3.6.1.6.3.1.1.4.1.0', linkDown: '1.3.6.1.6.3.1.1.5.3', ifIndex: '1.3.6.1.2.1.2.2.1.1.2' };

const LESSON = {
  path: '../Quản trị Hạ tầng mạng (Infrastructure Administrator)/Module-07_Automation-va-Programmability/Bai-29_Network-Automation-va-Programmability.md',
  label: 'Bài 29 — Automation, giám sát',
};

export const meta = {
  id: 's55-snmp',
  titleVi: '📈 Quản trị: SNMP hỏi trạng thái và Trap báo sự cố',
  titleEn: 'SNMP polling and traps',
  descriptionVi: 'Máy giám sát GET các OID trên router (UDP 161), tính băng thông từ bộ đếm, rồi nhận Trap khi cổng rớt (UDP 162). Đọc mã BER và vì sao community v2c không an toàn.',
  difficulty: 3,
  lesson: LESSON,
};

export function build() {
  const topology = {
    viewBox: '0 0 1000 240',
    ports: false,
    devices: [
      { id: 'nms', type: 'host', icon: 'server', name: 'NMS (Zabbix/PRTG)', x: 200, y: 120, color: '#2e7d5b', lines: [NMS.ip] },
      { id: 'r1', type: 'router', name: 'R1 (agent)', x: 760, y: 120, lines: [R1.ip, `community ${COMM} RO`] },
    ],
    links: [{ id: 'l', a: 'nms', b: 'r1', labelMid: 'UDP 161 / 162' }],
  };
  const sim = new Sim(topology);
  const v = (name, o, type, val, show, desc) => ({ name, oid: o, type, val, show, desc });
  const sn = (a, b, sp, dp, f, id) => udpFrame(sim, a, b, sp, dp, { proto: 'snmp', fields: { community: COMM, ...f } }, id);

  sim.emit({ kind: 'process', atDevice: 'r1', side: 'inspect', activeLayer: 7,
    titleVi: 'Router bật SNMP agent, chỉ cho đọc, chỉ NMS được hỏi',
    tables: { list: { title: 'Cấu hình trên R1', cols: ['Lệnh', 'Ý nghĩa'], rows: [[`snmp-server community ${COMM} RO 10`, 'chỉ đọc (RO), ACL 10 chỉ cho 10.0.0.60'], ['snmp-server host 10.0.0.60 version 2c Monitor-RO', 'gửi Trap về NMS'], ['snmp-server enable traps snmp linkdown linkup', 'báo khi cổng lên/xuống']] } },
    explanationVi: 'Ba vai: NMS (máy giám sát) hỏi; agent trên thiết bị trả lời; MIB là "cây" các biến, mỗi biến có một OID dạng số chấm. Ví dụ 1.3.6.1.2.1.1.5.0 = sysName. Không bao giờ dùng community mặc định "public"/"private" hoặc quyền RW khi không cần.',
    lesson: LESSON });

  const get = sn(NMS, R1, 50161, 161, { pdu: 0xa0, reqId: 4711, vars: [
    v('sysName.0', OID.sysName, 'null', 0, 'NULL (đang hỏi)', 'Tên thiết bị. Trong GetRequest, giá trị để NULL.'),
    v('sysUpTime.0', OID.sysUpTime, 'null', 0, 'NULL (đang hỏi)', 'Thời gian chạy từ lần khởi động gần nhất.'),
    v('ifInOctets.2', OID.ifInOctets, 'null', 0, 'NULL (đang hỏi)', 'Bộ đếm số byte đã nhận trên cổng có ifIndex 2 (Gi0/1).'),
  ] }, 0x5501);
  sim.capture(get, 'SNMP GetRequest');
  sim.emit({ kind: 'transit', fromDevice: 'nms', toDevice: 'r1', side: 'encap', activeLayer: 7,
    titleVi: 'NMS gửi GetRequest 3 OID tới UDP 161', packet: get,
    decision: {
      question: 'Người bắt được gói này trên đường truyền đọc được gì?',
      options: ['Không đọc được gì, SNMP đã mã hoá', 'Đọc được community "Monitor-RO" và các OID', 'Chỉ đọc được OID', 'Chỉ đọc được IP'],
      correct: 1,
      explainVi: 'SNMPv1/v2c không mã hoá. Có community là hỏi được thiết bị (nếu ACL không chặn). SNMPv3 với authPriv mới xác thực người dùng và mã hoá nội dung.',
    },
    explanationVi: 'BER mã hoá mọi thứ dạng Type–Length–Value: 0x30 SEQUENCE, 0x02 INTEGER, 0x04 chuỗi, 0x06 OID, 0x05 NULL. OID 1.3.6.1… được nén: hai số đầu gộp thành 1×40+3 = 43 (0x2B). Xem tab Hex để thấy byte 2B 06 01 02 01 ở mỗi biến.',
    lesson: LESSON });

  const resp = sn(R1, NMS, 161, 50161, { pdu: 0xa2, reqId: 4711, vars: [
    v('sysName.0', OID.sysName, 'str', 'R1-CORE', 'R1-CORE', 'OCTET STRING: tên thiết bị.'),
    v('sysUpTime.0', OID.sysUpTime, 'ticks', 123456700, '14 ngày 6 giờ 56 phút', 'TimeTicks (0x43): đơn vị 1/100 giây. 123456700 = khoảng 14,3 ngày.'),
    v('ifInOctets.2', OID.ifInOctets, 'counter', 3000000000, '3 000 000 000 byte', 'Counter32 (0x41): chỉ tăng, tới 2^32 thì quay về 0. Cổng nhanh nên dùng bộ đếm 64 bit ifHCInOctets.'),
  ] }, 0x5502);
  sim.capture(resp, 'SNMP Response');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'nms', side: 'encap', activeLayer: 7,
    titleVi: 'R1 trả Response: tên, uptime, bộ đếm byte', packet: resp,
    explanationVi: 'Cùng Request ID 4711, cùng 3 OID, nay có giá trị thật với kiểu riêng: chuỗi, TimeTicks, Counter32. Error Status 0 = không lỗi (hỏi OID không có thì nhận noSuchObject).',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'nms', side: 'decap', activeLayer: 7,
    titleVi: 'NMS hỏi lại sau 60 giây, tính ra băng thông',
    tables: { list: { title: 'Tính băng thông từ hai lần đọc ifInOctets.2', cols: ['Lần đọc', 'Giá trị'], rows: [['Lần 1', '3 000 000 000'], ['Lần 2 (sau 60 s)', '3 450 000 000'], ['Chênh lệch', '450 000 000 byte'], ['Băng thông vào', '450 000 000 × 8 / 60 = 60 Mbit/s']] } },
    explanationVi: 'SNMP không trả "băng thông", chỉ trả bộ đếm. NMS đọc định kỳ (polling) rồi lấy hiệu chia thời gian. Hỏi càng dày thì biểu đồ càng mịn nhưng càng tải thiết bị.',
    lesson: LESSON });

  const trap = sn(R1, NMS, 50162, 162, { pdu: 0xa7, reqId: 802, vars: [
    v('sysUpTime.0', OID.sysUpTime, 'ticks', 123462700, '14 ngày 6 giờ 57 phút', 'Thời điểm xảy ra sự kiện.'),
    v('snmpTrapOID.0', OID.trapOid, 'oid', OID.linkDown, 'linkDown (1.3.6.1.6.3.1.1.5.3)', 'Loại sự kiện: một cổng chuyển sang down.'),
    v('ifIndex.2', OID.ifIndex, 'int', 2, '2 (Gi0/1)', 'Cổng nào bị down.'),
  ] }, 0x5503);
  sim.capture(trap, 'SNMPv2-Trap linkDown');
  sim.emit({ kind: 'transit', fromDevice: 'r1', toDevice: 'nms', side: 'encap', activeLayer: 7,
    titleVi: 'Gi0/1 rớt: R1 tự gửi Trap linkDown tới UDP 162', packet: trap,
    explanationVi: 'Trap đi chiều ngược lại: agent báo ngay khi có sự cố, không chờ NMS hỏi. Hai varbind đầu luôn là sysUpTime và snmpTrapOID; phía sau là chi tiết. Trap không được xác nhận nên có thể mất; muốn có xác nhận thì dùng Inform.',
    lesson: LESSON });

  sim.emit({ kind: 'process', atDevice: 'nms', side: 'inspect', activeLayer: 7,
    titleVi: 'Polling và Trap bổ sung cho nhau; v3 để bảo mật',
    tables: { list: { title: 'So sánh phiên bản', cols: ['', 'v2c', 'v3'], rows: [['Xác thực', 'community dạng rõ', 'user + SHA/HMAC'], ['Mã hoá', 'không', 'AES (mức authPriv)'], ['Dùng khi', 'lab, mạng cô lập', 'mạng thật']] } },
    explanationVi: 'Polling cho số liệu đều đặn (băng thông, CPU); Trap/Inform báo sự kiện tức thì. Mạng hiện đại còn dùng streaming telemetry (thiết bị tự đẩy số liệu theo gRPC/NETCONF) thay cho polling dày.',
    lesson: LESSON });

  return sim.result();
}
