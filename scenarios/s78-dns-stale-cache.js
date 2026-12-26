// scenarios/s78-dns-stale-cache.js
// Kịch bản 78 (Sự cố): chuyển máy chủ xong, đổi bản ghi DNS rồi mà nhiều người vẫn vào máy cũ vì cache còn hạn.

import { story, tbl, ask, cut, good, ipLayers, udp, tcp } from './_fault.js';
import { meta as dns } from './s10-dns-resolution.js';

const PC = { mac: '00:1a:2b:78:00:10', ip: '192.168.1.10' };
const RS = { mac: '00:1a:2b:78:00:53', ip: '192.168.1.53' };
const GW = { mac: '00:1a:2b:78:00:01', wan: '00:1a:2b:78:00:02' };
const NS = { ip: '198.51.100.53' };
const OLD = '203.0.113.10', NEW = '203.0.113.20', NAME = 'www.example.com';

export const meta = {
  id: 's78-dns-stale-cache',
  titleVi: '🗂️ Sự cố: đổi máy chủ rồi mà vẫn vào máy cũ (DNS cache)',
  titleEn: 'Stale DNS cache',
  descriptionVi: 'Web đã chuyển sang máy chủ mới từ tối qua. Người ngoài công ty vào được, trong công ty thì không. So câu trả lời của DNS nội bộ với DNS gốc và đọc TTL.',
  difficulty: 2,
  lesson: dns.lesson,
};

export function build() {
  const s = story({
    viewBox: '0 0 1000 340',
    devices: [
      { id: 'pc', type: 'host', name: 'PC', x: 120, y: 80, lines: [PC.ip] },
      { id: 'rs', type: 'host', icon: 'server', name: 'DNS nội bộ', x: 120, y: 270, lines: [RS.ip, 'có cache'] },
      { id: 'gw', type: 'router', name: 'Router', x: 430, y: 170, lines: ['ra Internet'] },
      { id: 'ns', type: 'host', icon: 'server', name: 'DNS gốc của tên miền', x: 800, y: 60, lines: [NS.ip] },
      { id: 'old', type: 'host', icon: 'server', name: 'Web cũ (đã tắt)', x: 800, y: 170, color: '#a0433a', lines: [OLD] },
      { id: 'new', type: 'host', icon: 'server', name: 'Web mới', x: 800, y: 280, color: '#2e7d5b', lines: [NEW] },
    ],
    links: [{ id: 'l1', a: 'pc', b: 'gw' }, { id: 'lr', a: 'pc', b: 'rs' }, { id: 'l2', a: 'rs', b: 'gw' }, { id: 'l3', a: 'gw', b: 'ns' }, { id: 'l4', a: 'gw', b: 'old' }, { id: 'l5', a: 'gw', b: 'new' }],
  }, meta.lesson);
  let id = 0x7800;
  const q = (hop, src, dst, sp, fields, ttl = 128) => ipLayers(hop, src, dst, 17, udp(fields.response ? 53 : sp, fields.response ? sp : 53, { proto: 'dns', fields: { qname: NAME, qtype: 1, ...fields } }), { ttl, id: ++id });
  const syn = (dst, sp) => ipLayers([PC.mac, GW.mac], PC.ip, dst, 6, tcp(sp, 443, 'S', 1000, 0, { mss: 1460 }), { ttl: 128, id: ++id, flagsDF: true });
  const cache = (ip, ttl) => tbl('Cache của DNS nội bộ', ['Tên', 'IP', 'Còn sống'], ip ? [[NAME, ip, ttl]] : []);
  const C = cache(OLD, '79200 giây (22 giờ)');

  s.go('pc', 'rs', `PC hỏi: ${NAME} ở đâu?`, q([PC.mac, RS.mac], PC.ip, RS.ip, 53001, { id: 0x7801 }), 'PC hỏi DNS nội bộ của công ty. Máy này có nhớ câu trả lời từ hôm qua.', { l: 7, tables: C });
  s.go('rs', 'pc', 'DNS nội bộ trả IP cũ, TTL còn 79200', q([RS.mac, PC.mac], RS.ip, PC.ip, 53001, { id: 0x7801, response: true, answers: [{ ip: OLD, ttl: 79200 }] }, 64),
    'Bản ghi gốc có TTL 86400 giây (1 ngày). Còn 79200 nghĩa là được lấy về cách đây 2 giờ. Nhìn cờ trong gói: AA = 0, tức là trả từ cache chứ không phải từ máy chủ có thẩm quyền.', {
      l: 7, tables: C,
      decision: ask('DNS nội bộ có bị hỏng không?', 'Không, nó làm đúng: được phép dùng cache tới khi hết TTL', ['Có, phải cài lại', 'Có, nó bị giả mạo', 'Không biết được'], 'TTL là lời hứa của chủ tên miền: "cứ dùng câu trả lời này chừng đó giây". Người đổi IP mà quên hạ TTL trước mới là nguyên nhân.', 1) });
  s.go('pc', 'old', 'PC kết nối tới máy cũ: không ai trả lời', syn(OLD, 50781), 'Máy cũ đã tắt nên SYN rơi vào im lặng. Người dùng thấy "trang web chết", trong khi web mới đang chạy tốt.', { l: 4, tables: C, overlay: cut(['l4', 'máy đã tắt']) });

  s.go('pc', 'ns', 'Kiểm chéo: hỏi thẳng máy DNS quản lý tên miền', q([PC.mac, GW.mac], PC.ip, NS.ip, 53002, { id: 0x7802 }),
    `Lệnh: "nslookup ${NAME} ${NS.ip}" hoặc "dig @${NS.ip} ${NAME}". Tham số thêm vào là máy DNS muốn hỏi. "DNS gốc" ở bài này là máy giữ bản ghi của example.com (authoritative), không phải root server ở đỉnh hệ thống DNS. Đây là phép thử quan trọng nhất khi nghi DNS.`, { l: 7, tables: C });
  s.go('ns', 'pc', 'DNS gốc trả IP mới, cờ AA = 1', q([GW.mac, PC.mac], NS.ip, PC.ip, 53002, { id: 0x7802, response: true, flags: 0x8500, answers: [{ ip: NEW, ttl: 86400 }] }, 55),
    'Hai câu trả lời khác nhau là đủ kết luận: bản ghi gốc đã đúng, chỉ có cache cũ.', {
      l: 7, tables: tbl('Cùng một câu hỏi, hai nơi trả lời', ['Hỏi ai', 'IP', 'AA'], [['DNS nội bộ', OLD, '0 (cache)'], ['DNS gốc', NEW, '1 (có thẩm quyền)']]),
      decision: ask('Sửa nhanh cho cả công ty bằng cách nào?', 'Xoá cache trên DNS nội bộ, rồi xoá cache trên PC', ['Sửa file hosts từng máy', 'Đổi IP của PC', 'Bật lại máy cũ vĩnh viễn'], 'Xoá trên PC trước thì PC lại hỏi DNS nội bộ và nhận đúng câu trả lời cũ. File hosts thì sẽ bị quên và gây lỗi lần sau.', 0) });

  s.at('rs', 'Xoá cache: từ máy chủ DNS ra tới trình duyệt',
    'Có nhiều tầng cache: DNS nội bộ, hệ điều hành của PC, trình duyệt. Xoá theo thứ tự từ trên xuống.', {
      l: 7, tables: tbl('Lệnh xoá cache', ['Nơi', 'Lệnh'], [['Windows DNS Server', 'Clear-DnsServerCache'], ['BIND', 'rndc flushname www.example.com'], ['PC Windows', 'ipconfig /flushdns'], ['Linux (systemd-resolved)', 'resolvectl flush-caches']]) });
  s.go('rs', 'pc', 'Hỏi lại: DNS nội bộ trả IP mới', q([RS.mac, PC.mac], RS.ip, PC.ip, 53003, { id: 0x7803, response: true, answers: [{ ip: NEW, ttl: 86400 }] }, 64), 'DNS nội bộ không còn bản cũ nên đi hỏi lại từ đầu và nhớ câu trả lời mới.', { l: 7, tables: cache(NEW, '86400 giây') });
  s.go('pc', 'new', 'PC vào đúng web mới', syn(NEW, 50782),
    'Lần sau làm đúng quy trình: trước ngày chuyển ít nhất một TTL cũ (ở đây 1 ngày), hạ TTL xuống 300 giây. Chuyển xong, giữ máy cũ chạy thêm ít nhất 5 phút tới một ngày. Ổn định rồi mới nâng TTL lại.', { l: 4, tables: cache(NEW, '86400 giây'), overlay: good(['l1', ''], ['l5', '']) });
  return s.end();
}
