// lab/basics.js — "🌱 Nền tảng": bài đọc ngắn cho người mới, mỗi bài kèm bài tập sinh ngẫu nhiên không hết.
// gen(r) → { q, table?, options, correct, why }. Đúng PASS câu liên tiếp là đạt bài.
import { ip2n, n2ip, netN, usable } from './subnet.js';

export const PASS = 3;
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pick = (r, a) => a[Math.floor(r() * a.length)];
/** Trộn đáp án; bỏ lựa chọn sai trùng nhau hoặc trùng đáp án đúng. */
function Q(r, q, right, wrong, why, table) {
  const w = [...new Set(wrong.map(String))].filter((x) => x !== String(right)).slice(0, 3);
  const options = [String(right), ...w].map((t) => [r(), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return { q, options, correct: options.indexOf(String(right)), why, table };
}
const vn = (n) => (Math.round(n * 10) / 10).toLocaleString('vi');
const mac = (r) => Array.from({ length: 3 }, () => ri(r, 0, 65535).toString(16).padStart(4, '0')).join('.').replace(/^(.)./, '$10');
const time = (s) => (s < 90 ? `${vn(s)} giây` : s < 5400 ? `${vn(s / 60)} phút` : `${vn(s / 3600)} giờ`);

export const LESSONS = [
  {
    id: 'speed', icon: '⚡', title: 'Mbps và MB/s',
    html: `<p>Nhà mạng bán "300 Mbps", nhưng khi tải file máy chỉ hiện khoảng 35 MB/s. Không ai lừa bạn: hai con số dùng hai đơn vị khác nhau.</p>
<ul><li><b>b</b> nhỏ là <b>bit</b>, dùng cho tốc độ đường truyền: Kbps, Mbps, Gbps.</li><li><b>B</b> hoa là <b>byte</b>, dùng cho cỡ file: KB, MB, GB.</li><li>1 byte = 8 bit, nên <b>chia Mbps cho 8 ra MB/s</b>. 300 Mbps ÷ 8 = 37,5 MB/s.</li></ul>
<p>Thực tế thấp hơn một chút vì mỗi gói còn mang phần đầu (Ethernet, IP, TCP). Qua Wi-Fi thì thường chỉ được khoảng một nửa con số ghi trên hộp, vì sóng dùng chung và chỉ một máy được phát tại một thời điểm.</p>
<p><b>Ba con số hay bị lẫn:</b></p><ul><li><b>Băng thông</b>: đường rộng bao nhiêu (Mbps).</li><li><b>Độ trễ</b>: gói đi và về mất bao lâu (ms). Gọi thoại và chơi game cần độ trễ thấp chứ không cần đường rộng.</li><li><b>Mất gói</b>: bao nhiêu phần trăm gói không tới. Chỉ 1% đã làm TCP chậm hẳn.</li></ul>`,
    gen(r) {
      const k = ri(r, 0, 2), m = pick(r, [40, 80, 100, 200, 300, 400, 500, 800, 1000]);
      if (k === 0) return Q(r, `Đường truyền ${m} Mbps tải file nhanh nhất khoảng bao nhiêu MB/s?`, `${vn(m / 8)} MB/s`, [`${vn(m)} MB/s`, `${vn(m * 8)} MB/s`, `${vn(m / 10)} MB/s`, `${vn(m / 4)} MB/s`], `1 byte = 8 bit: ${m} ÷ 8 = ${vn(m / 8)}.`);
      if (k === 1) { const g = pick(r, [1, 2, 4, 5, 10]), s = (g * 8000) / m; return Q(r, `File ${g} GB, đường truyền ${m} Mbps. Tải nhanh nhất mất khoảng bao lâu? (lấy 1 GB = 1000 MB)`, time(s), [time(s / 8), time(s * 8), time(s * 2)], `${g} GB = ${g * 1000} MB = ${(g * 8000).toLocaleString('vi')} Mbit. Chia ${m} Mbps ra ${vn(s)} giây.`); }
      const [q, a, w, y] = pick(r, [
        ['Gọi video bị trễ tiếng 1 giây, nhưng tải file vẫn nhanh. Số nào đang xấu?', 'Độ trễ', ['Băng thông', 'Cỡ file', 'Số VLAN'], 'Tải file cần đường rộng. Gọi điện cần gói tới sớm.'],
        ['Máy báo tải 12 MB/s. Nhà mạng bán gói khoảng bao nhiêu?', '100 Mbps', ['12 Mbps', '1 Gbps', '25 Mbps'], '12 × 8 = 96, gần đúng gói 100 Mbps.'],
        ['PC và NAS nối bằng dây 1 Gbps. Chép file nhanh nhất cỡ nào?', 'Khoảng 110 đến 120 MB/s', ['1000 MB/s', 'Khoảng 500 MB/s', 'Khoảng 10 MB/s'], '1000 ÷ 8 = 125, trừ phần đầu gói còn khoảng 112 đến 118 MB/s.'],
        ['Cáp cũ chỉ đấu 2 đôi dây. Tốc độ cao nhất?', '100 Mbps', ['1 Gbps', '10 Gbps', '10 Mbps'], '1 Gbps qua cáp đồng cần đủ 4 đôi dây. Đây là lý do hay gặp khi "mạng 1 Gbps mà chỉ tải được 11 MB/s".'],
      ]);
      return Q(r, q, a, w, y);
    },
  },
  {
    id: 'addr', icon: '🏷️', title: 'Các loại địa chỉ',
    html: `<p>Một gói tin mang nhiều địa chỉ cùng lúc, mỗi loại trả lời một câu hỏi khác nhau.</p>
<table class="bs-t"><tr><th>Địa chỉ</th><th>Trả lời câu hỏi</th><th>Ví dụ</th></tr><tr><td>MAC</td><td>Máy nào trong cùng mạng nhận khung này?</td><td>00:1a:2b:3c:4d:5e</td></tr><tr><td>IP</td><td>Máy đích cuối cùng ở đâu?</td><td>192.168.1.10</td></tr><tr><td>Cổng (port)</td><td>Chương trình nào trên máy đó?</td><td>443 là HTTPS</td></tr><tr><td>Tên miền</td><td>Tên cho người nhớ, DNS đổi ra IP</td><td>example.com</td></tr></table>
<p>Đi qua mỗi router, <b>MAC đổi còn IP giữ nguyên</b> (trừ khi có NAT).</p>
<p><b>Nhìn IPv4 biết ngay loại:</b></p><ul><li>10.x.x.x, 172.16 đến 172.31, 192.168.x.x: <b>private</b>, chỉ dùng trong mạng nội bộ.</li><li>169.254.x.x: <b>APIPA</b>, máy không xin được IP. Thấy số này là kiểm DHCP.</li><li>127.x.x.x: <b>loopback</b>, chính máy đó.</li><li>224 đến 239: <b>multicast</b>, gửi cho một nhóm.</li><li>255.255.255.255: <b>broadcast</b>, mọi máy trong mạng.</li><li>Phần lớn các số còn lại: <b>public</b>, đi được trên Internet.</li></ul>
<p><b>IPv6:</b> fe80:: là link-local (chỉ trong một đoạn mạng), fc00::/7 (thường thấy fd…) là nội bộ, bắt đầu bằng 2 hoặc 3 là public, ff là multicast.</p>`,
    gen(r) {
      const T = { private: 'Private, dùng trong mạng nội bộ', public: 'Public, đi được trên Internet', apipa: 'APIPA, máy không xin được IP', loop: 'Loopback, chính máy đó', multi: 'Multicast, gửi cho một nhóm' };
      if (r() < 0.7) {
        const o = () => ri(r, 1, 254);
        const [ip, k, why] = pick(r, [
          [`10.${o()}.${o()}.${o()}`, 'private', 'Mọi địa chỉ bắt đầu bằng 10 là private.'], [`172.${ri(r, 16, 31)}.${o()}.${o()}`, 'private', '172.16 đến 172.31 là private.'], [`192.168.${o()}.${o()}`, 'private', '192.168.x.x là private.'],
          [`172.${pick(r, [15, 32, 40, 64])}.${o()}.${o()}`, 'public', 'Bẫy: chỉ 172.16 đến 172.31 là private.'], [`8.8.${o()}.${o()}`, 'public', 'Không thuộc dải đặc biệt nào.'], [`192.${pick(r, [30, 100, 167, 169])}.${o()}.${o()}`, 'public', 'Bẫy: chỉ 192.168 mới là private.'],
          [`169.254.${o()}.${o()}`, 'apipa', 'Kiểm DHCP: relay, scope, VLAN của cổng.'], [`127.0.0.${ri(r, 1, 9)}`, 'loop', 'Gói tới địa chỉ này không ra khỏi máy.'], [`2${ri(r, 24, 39)}.${o()}.${o()}.${o()}`, 'multi', '224 đến 239 là multicast.'],
          [`fe80::${ri(r, 1, 9999)}`, 'link', 'fe80 là link-local.'], [`2001:db8:${ri(r, 1, 99)}::${ri(r, 1, 99)}`, 'gua', 'Bắt đầu bằng 2 hoặc 3 là global unicast. Riêng 2001:db8 dành cho tài liệu.'],
        ]);
        if (k === 'link' || k === 'gua') return Q(r, `${ip} thuộc loại nào?`, k === 'link' ? 'Link-local, chỉ dùng trong một đoạn mạng' : 'Global unicast, dải địa chỉ public của IPv6', ['Link-local, chỉ dùng trong một đoạn mạng', 'Global unicast, dải địa chỉ public của IPv6', 'Multicast, gửi cho một nhóm', 'Loopback, chính máy đó'], why);
        return Q(r, `${ip} thuộc loại nào?`, T[k], Object.values(T).filter((x) => x !== T[k]).sort(() => r() - 0.5), why);
      }
      const [q, a, w, y] = pick(r, [
        ['PC gửi gói tới một trang web ở nước ngoài. MAC đích trong khung là của ai?', 'Default gateway', ['Máy chủ web', 'DNS server', 'Switch gần nhất'], 'Đích ở mạng khác thì giao khung cho gateway. IP đích vẫn là máy chủ web.'],
        ['Gói đi qua một router (không NAT). Thứ gì thay đổi?', 'MAC nguồn, MAC đích và TTL', ['IP nguồn và IP đích', 'Cổng nguồn', 'Không gì cả'], 'Router tháo khung cũ, đóng khung mới cho chặng sau và trừ TTL đi 1.'],
        ['Trên cùng một máy chủ có web và SSH. Gói tới đúng chương trình nhờ đâu?', 'Số cổng', ['Địa chỉ MAC', 'Subnet mask', 'TTL'], 'Web nghe 443, SSH nghe 22, cùng một IP.'],
        ['Hai máy ở hai mạng khác nhau có cùng địa chỉ 192.168.1.10 được không?', 'Được, vì private chỉ cần khác nhau trong cùng một mạng', ['Không bao giờ', 'Chỉ khi cùng MAC', 'Chỉ khi dùng IPv6'], 'Hàng triệu nhà dùng cùng dải này. Nối VPN hai nơi trùng dải thì mới rắc rối.'],
      ]);
      return Q(r, q, a, w, y);
    },
  },
  {
    id: 'mac', icon: '🔀', title: 'Đọc bảng MAC của switch',
    html: `<p>Switch nhìn <b>MAC nguồn</b> để học và <b>MAC đích</b> để gửi.</p>
<ol><li>Khung đi vào cổng nào thì ghi "MAC nguồn này ở cổng đó".</li><li>Tra MAC đích trong bảng, cùng VLAN: có thì gửi đúng một cổng.</li><li>Không có, hoặc là broadcast, thì gửi ra <b>mọi cổng cùng VLAN trừ cổng vừa vào</b>. Việc này gọi là flood.</li></ol>
<pre class="bs-pre">SW1# show mac address-table
Vlan  Mac Address     Type     Ports
10    001a.2b00.0010  DYNAMIC  Fa0/1
10    001a.2b00.0020  DYNAMIC  Fa0/2
10    001a.2b00.0030  DYNAMIC  Gi0/1
20    001a.2b00.0040  DYNAMIC  Fa0/5</pre>
<ul><li>Nhiều MAC trên một cổng: cổng đó nối sang switch khác (thường là trunk), hoặc sang AP Wi-Fi, máy chủ chạy nhiều máy ảo.</li><li>Một MAC nhảy qua lại giữa hai cổng: nghi có vòng lặp.</li><li>Dòng tự xoá sau 300 giây không thấy khung nào.</li><li>Muốn tìm một máy đang cắm ở đâu: lấy MAC của nó, tra bảng này, lần theo từng switch.</li></ul>`,
    gen(r) {
      const ports = ['Fa0/1', 'Fa0/2', 'Fa0/3', 'Fa0/4', 'Gi0/1'], ms = ports.map(() => mac(r)), vl = [10, 10, 20, 10, 10], known = ports.map((_, i) => i).filter((i) => i !== 3);
      const table = { cols: ['Vlan', 'Mac Address', 'Type', 'Ports'], rows: known.map((i) => [vl[i], ms[i], 'DYNAMIC', ports[i]]) };
      const note = `Cổng Fa0/1, Fa0/2, Fa0/4 thuộc VLAN 10. Fa0/3 thuộc VLAN 20. Gi0/1 là trunk chở cả hai VLAN.`;
      const src = pick(r, [0, 1]), k = ri(r, 0, 3), flood = ['Fa0/1', 'Fa0/2', 'Fa0/4', 'Gi0/1'].filter((p) => p !== ports[src]).join(', ');
      if (k === 0) { const d = pick(r, [0, 1, 4].filter((x) => x !== src)); return Q(r, `${note} Khung vào ${ports[src]}, MAC đích ${ms[d]}. Switch gửi ra đâu?`, `Chỉ ${ports[d]}`, [flood, 'Mọi cổng, kể cả VLAN 20', 'Bỏ khung', `Chỉ ${ports[src]}`], 'MAC đích có trong bảng và cùng VLAN 10, nên gửi đúng một cổng.', table); }
      if (k === 1) return Q(r, `${note} Khung vào ${ports[src]}, MAC đích ${pick(r, [ms[3], 'ffff.ffff.ffff'])}. Switch gửi ra đâu?`, flood, ['Chỉ Gi0/1', 'Bỏ khung vì không biết MAC', `${flood}, Fa0/3`], 'Broadcast, hoặc MAC chưa có trong bảng, thì flood trong VLAN 10. Không ra lại cổng vừa vào, không sang VLAN 20.', table);
      if (k === 2) return Q(r, `${note} Máy có MAC ${ms[2]} ở VLAN 20. Khung vào ${ports[src]} (VLAN 10) gửi tới MAC đó. Chuyện gì xảy ra?`, 'Coi như chưa biết trong VLAN 10: flood VLAN 10, máy kia không nhận được', ['Gửi ra Fa0/3', 'Switch đổi khung sang VLAN 20', 'Xoá dòng đó khỏi bảng'], 'Bảng MAC tách riêng theo VLAN. Muốn sang VLAN khác phải qua router hoặc switch lớp 3.', table);
      return Q(r, `Khung có MAC nguồn ${ms[3]} đi vào Fa0/4 (VLAN 10). Bảng MAC thay đổi thế nào?`, `Thêm dòng: VLAN 10, ${ms[3]}, Fa0/4`, ['Không đổi, vì switch chỉ học MAC đích', 'Xoá dòng của Fa0/1', `Thêm dòng: VLAN 10, ${ms[3]}, Gi0/1`], 'Switch học từ MAC nguồn và cổng mà khung đi vào.', table);
    },
  },
  {
    id: 'arp', icon: '📇', title: 'Đọc bảng ARP',
    html: `<p>Biết IP rồi, máy còn cần MAC để đóng khung. Nó hỏi cả mạng bằng <b>ARP</b> rồi nhớ câu trả lời vào bảng.</p>
<pre class="bs-pre">C:\\> arp -a
Interface: 192.168.1.10
  Internet Address   Physical Address    Type
  192.168.1.1        00-1a-2b-00-00-01   dynamic
  192.168.1.20       00-1a-2b-00-00-20   dynamic
  192.168.1.255      ff-ff-ff-ff-ff-ff   static</pre>
<ul><li>Bảng <b>chỉ có máy cùng mạng</b>. Không bao giờ thấy IP của trang web ở đây, vì gói ra ngoài đi tới MAC của gateway.</li><li>Không có dòng của gateway, hoặc hiện "incomplete": lỗi nằm ở lớp 1 hoặc lớp 2 (dây, VLAN, gateway tắt).</li><li>Hai IP có cùng một MAC: thường là một máy có hai IP, hoặc có người giả mạo ARP nếu một trong hai là gateway.</li><li>Một IP mà MAC cứ đổi: thường là trùng IP, nếu là IP của gateway thì nghi giả mạo ARP.</li></ul>
<p>Mẹo: xoá dòng cũ bằng <code>arp -d</code> (cần quyền Administrator), ping một máy cùng mạng không thấy trả lời, rồi xem <code>arp -a</code>. Có MAC nghĩa là máy đó đang bật và chỉ chặn ping.</p>`,
    gen(r) {
      const n = ri(r, 1, 250), me = `10.0.${n}.10`, gm = mac(r), sm = mac(r), pm = mac(r), T = (rows) => ({ cols: ['Internet Address', 'Physical Address', 'Type'], rows });
      const ok = T([[`10.0.${n}.1`, gm, 'dynamic'], [`10.0.${n}.20`, sm, 'dynamic'], [`10.0.${n}.30`, pm, 'dynamic']]);
      return pick(r, [
        () => Q(r, `PC ${me}/24, gateway 10.0.${n}.1, gửi gói tới 8.8.8.8. MAC đích trong khung?`, gm, [sm, pm, 'ffff.ffff.ffff'], '8.8.8.8 ở mạng khác nên khung giao cho gateway.', ok),
        () => Q(r, `PC ${me}/24 gửi gói tới 10.0.${n}.20. MAC đích trong khung?`, sm, [gm, pm, 'ffff.ffff.ffff'], 'Cùng mạng /24 nên giao thẳng, không qua gateway.', ok),
        () => Q(r, `PC ${me} không ra được Internet. Gateway là 10.0.${n}.1. Bảng ARP gợi ý lỗi ở đâu?`, 'Lớp 1 hoặc lớp 2: PC không nghe được gateway', ['DNS sai', 'Trang web bị sập', 'NAT hết cổng'], 'Không có MAC của gateway thì gói chưa ra khỏi mạng nội bộ. Kiểm dây, VLAN của cổng, gateway còn sống không.', T([[`10.0.${n}.20`, sm, 'dynamic'], [`10.0.${n}.1`, '(incomplete)', '']])),
        () => Q(r, `Gateway là 10.0.${n}.1. Bảng ARP này có gì lạ?`, `Gateway và 10.0.${n}.66 có cùng MAC, nghi giả mạo ARP`, ['Thiếu địa chỉ của 8.8.8.8', 'Có quá nhiều dòng', 'Không có gì lạ'], 'Máy .66 có thể đang tự nhận là gateway để đọc trộm lưu lượng.', T([[`10.0.${n}.1`, pm, 'dynamic'], [`10.0.${n}.20`, sm, 'dynamic'], [`10.0.${n}.66`, pm, 'dynamic']])),
        () => Q(r, `Ping 10.0.${n}.30 không thấy trả lời, nhưng bảng ARP có dòng của nó. Hiểu thế nào?`, 'Máy đang bật và cùng mạng, có thể firewall của nó chặn ping', ['Máy đã tắt', 'Sai subnet mask', 'Dây của PC bị đứt'], 'Máy phải trả lời ARP thì mới có MAC trong bảng.', ok),
      ])();
    },
  },
  {
    id: 'route', icon: '🧭', title: 'Đọc bảng định tuyến',
    html: `<p>Router nhìn IP đích, tìm các dòng chứa IP đó, rồi chọn dòng có <b>prefix dài nhất</b> (cụ thể nhất).</p>
<pre class="bs-pre">R1# show ip route
Gateway of last resort is 203.0.113.1

C   10.1.0.0/24 is directly connected, Gi0/0
O   10.2.0.0/16 [110/20] via 10.1.0.2
S   10.2.5.0/24 [1/0] via 10.1.0.3
S*  0.0.0.0/0 [1/0] via 203.0.113.1</pre>
<ul><li>Chữ đầu dòng là nguồn: <b>C</b> nối trực tiếp, <b>S</b> cấu hình tay, <b>O</b> OSPF, <b>D</b> EIGRP, <b>B</b> BGP.</li><li><b>[110/20]</b>: số đầu là AD (độ tin cậy của nguồn, nhỏ thì hơn), số sau là metric (chi phí).</li><li><b>via</b> là router kế tiếp (next hop).</li><li><b>0.0.0.0/0</b> là đường mặc định, chỉ dùng khi không dòng nào khác khớp.</li></ul>
<p>Gói tới 10.2.5.9 khớp cả /16, /24 và /0. Dòng /24 thắng, nên đi qua 10.1.0.3. Thứ tự dòng trong bảng không quan trọng, và AD chỉ dùng để so hai nguồn có <b>cùng một prefix</b>.</p>`,
    gen(r) {
      const a = ri(r, 1, 200), b = ri(r, 1, 200), rows = [['C', `10.${a}.0.0/24`, 'Gi0/0'], ['O', `10.${b + 20}.0.0/16`, `10.${a}.0.2`], ['S', `10.${b + 20}.${ri(r, 1, 100)}.0/24`, `10.${a}.0.3`], ['S*', '0.0.0.0/0', '203.0.113.1']];
      if (r() < 0.4) rows.splice(3, 0, ['O', rows[2][1].replace(/0\/24$/, `${pick(r, [64, 128])}/26`), `10.${a}.0.4`]);
      const parse = (x) => { const [n, p] = x.split('/'); return [ip2n(n), +p]; };
      const want = pick(r, rows), [n, p] = parse(want[1]);
      const dst = p === 0 ? `${pick(r, [8, 45, 93, 151])}.${ri(r, 1, 250)}.${ri(r, 1, 250)}.${ri(r, 1, 250)}` : n2ip(n + ri(r, 5, Math.min(usable(p), 60000)));
      const match = rows.filter((x) => { const [m, q] = parse(x[1]); return netN(dst, q) === m; }), best = match.sort((x, y) => parse(y[1])[1] - parse(x[1])[1])[0];
      const via = (x) => (x[0] === 'C' ? `Giao thẳng ra ${x[2]}` : `Gửi cho ${x[2]}`);
      return Q(r, `Gói tới ${dst} đi đâu?`, via(best), [...rows.filter((x) => x !== best).map(via).sort(() => r() - 0.5), 'Bỏ gói'], `Dòng khớp: ${match.map((x) => x[1]).join(', ')}. Dài nhất là ${best[1]}.`, { cols: ['', 'Mạng đích', 'Đi qua'], rows });
    },
  },
  {
    id: 'map', icon: '🗺️', title: 'Đọc sơ đồ mạng', pic: true,
    html: `<p>Gặp sơ đồ lạ, đọc theo thứ tự này:</p>
<ol><li><b>Tìm lối ra Internet</b>, rồi đi ngược vào trong: router, firewall, core, access, máy.</li><li><b>Tìm ranh giới mạng con</b>: chỗ nào có router, firewall hoặc switch lớp 3 là chỗ đổi mạng. Mỗi VLAN là một mạng con.</li><li><b>Đọc nhãn trên dây</b>: trunk chở nhiều VLAN, access chở một VLAN.</li><li><b>Tìm điểm chết đơn</b>: hỏng một thứ mà mất nhiều, ví dụ chỉ có một core.</li></ol>
<p>Hai kiểu sơ đồ: <b>vật lý</b> (máy nào cắm cổng nào, tủ nào) và <b>logic</b> (mạng con, VLAN, định tuyến). Sửa lỗi dây thì cần sơ đồ vật lý, sửa lỗi "không tới được" thì cần sơ đồ logic.</p>`,
    gen(r) {
      const [q, a, w, y] = pick(r, [
        ['Lan (VLAN 10) gửi file cho máy in (VLAN 10) cùng SW1. Gói có qua Core không?', 'Không, SW1 chuyển thẳng', ['Có, mọi gói đều qua Core', 'Có, vì khác switch', 'Có, để kiểm tra firewall'], 'Cùng VLAN, cùng switch thì chỉ cần lớp 2.'],
        ['Lan (VLAN 10) mở file trên Server (VLAN 30). Thiết bị nào định tuyến giữa hai VLAN?', 'Core L3', ['SW1', 'Router', 'AP'], 'Gateway của các VLAN nằm trên Core, nên gói không phải lên tới Router.'],
        ['Core hỏng. Ai còn liên lạc được với nhau?', 'Các máy cùng VLAN trên cùng một switch access', ['Mọi người vẫn bình thường', 'Chỉ mất Internet', 'Các máy khác VLAN trên cùng switch'], 'Core là điểm chết đơn của sơ đồ này. Nên có hai core.'],
        ['Dây từ SW1 lên Core ghi "trunk". Vì sao cần trunk?', 'SW1 có máy của nhiều VLAN', ['Để chạy nhanh hơn', 'Vì Core là lớp 3', 'Để cấp nguồn cho SW1'], 'Trunk gắn nhãn VLAN vào khung để đầu kia biết khung thuộc VLAN nào.'],
        ['Hùng (VLAN 20, SW2) không vào được Server, còn Lan vào được. Xem ở đâu trước?', 'Đường riêng của Hùng: cổng trên SW2, VLAN 20, trunk SW2 lên Core', ['Server', 'Đường Internet', 'Dây từ Core tới Server'], 'Lan vào được chứng tỏ Server, dây tới Server và Core đều tốt.'],
        ['Cả công ty mất Internet nhưng vẫn mở được Server nội bộ. Khoanh vùng nào?', 'Firewall, Router hoặc đường nhà mạng', ['Core L3', 'SW1 và SW2', 'Card mạng của từng máy'], 'Nội bộ chạy tốt nên phần từ Core trở xuống không có lỗi.'],
        ['Khách nối Wi-Fi vào VLAN 99. Nên chặn khách vào Server ở đâu?', 'ACL trên Core L3, hoặc cho VLAN 99 đi qua Firewall', ['Trên máy của khách', 'Trên Router nhà mạng', 'Không cần chặn'], 'Core là chỗ các VLAN gặp nhau, nên lọc ở đó thì chặn được.'],
      ]);
      return Q(r, q, a, w, y);
    },
  },
];

/** Sơ đồ của bài "Đọc sơ đồ mạng": thiết bị theo dạng ui/topo.js drawGlyph hiểu, dây [từ, tới, nhãn, dx, dy] (dx, dy: dời nhãn khỏi giữa dây). */
export const MAP = {
  devices: [
    { id: 'net', type: 'server', cloud: true, name: 'Internet', x: 50, y: 110 }, { id: 'r', type: 'router', name: 'Router', x: 190, y: 110 }, { id: 'fw', type: 'router', fw: true, os: 'x', name: 'Firewall', x: 300, y: 110 },
    { id: 'core', type: 'switch', model: '3560', name: 'Core L3', x: 440, y: 110, over: 'gateway mọi VLAN' }, { id: 'sv', type: 'server', name: 'Server', x: 440, y: 230, sub: 'VLAN 30' },
    { id: 's1', type: 'switch', name: 'SW1', x: 600, y: 50 }, { id: 's2', type: 'switch', name: 'SW2', x: 600, y: 190 },
    { id: 'lan', type: 'pc', name: 'Lan', x: 750, y: 40, sub: 'VLAN 10' }, { id: 'in', type: 'pc', name: 'Máy in', x: 860, y: 40, sub: 'VLAN 10' },
    { id: 'hung', type: 'pc', name: 'Hùng', x: 750, y: 190, sub: 'VLAN 20' }, { id: 'ap', type: 'pc', isAp: true, name: 'AP', x: 860, y: 190, sub: 'VLAN 20, 99' },
  ],
  links: [['net', 'r', 'cáp quang', 4, -9], ['r', 'fw', ''], ['fw', 'core', ''], ['core', 'sv', 'access', 26, 22], ['core', 's1', 'trunk', -6, -12], ['core', 's2', 'trunk', 12, -10], ['s1', 'lan', ''], ['s1', 'in', ''], ['s2', 'hung', ''], ['s2', 'ap', '']],
};
