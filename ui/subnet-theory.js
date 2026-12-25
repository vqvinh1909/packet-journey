// ui/subnet-theory.js — lý thuyết hiển thị dưới khung "🧮 Luyện subnet" (HTML tĩnh, mỗi mục là một <details>).
// Ví dụ số đã đối chiếu bằng Python ipaddress; quy ước /31, /32 khớp lab/subnet.js (usable() = 0 khi prefix ≥ 31).
const tbl = (head, rows) =>
  `<table class="sn-tbl"><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;

const SECTIONS = [
  ['1. Nền tảng: địa chỉ, prefix, mask, wildcard', `
<p>Địa chỉ IPv4 gồm <b>32 bit</b>, viết thành 4 octet (mỗi octet 8 bit, giá trị 0–255). Prefix <code>/n</code> cho biết <b>n bit đầu là phần mạng</b>, <b>32 − n bit còn lại là phần host</b>.</p>
<ul>
<li><b>Subnet mask</b>: n bit 1 liên tiếp rồi đến bit 0. <code>/24</code> = <code>11111111.11111111.11111111.00000000</code> = <code>255.255.255.0</code>.</li>
<li><b>Wildcard</b> = đảo bit của mask = <code>255.255.255.255 − mask</code>. <code>/26</code> → mask <code>255.255.255.192</code> → wildcard <code>0.0.0.63</code>. Dùng trong ACL và OSPF <code>network</code>.</li>
<li>Một octet chỉ có 9 giá trị mask hợp lệ: <code>0, 128, 192, 224, 240, 248, 252, 254, 255</code> (0 đến 8 bit 1).</li>
</ul>
${tbl(['Prefix', 'Mask (octet đang chia)', 'Bước nhảy', 'Số host dùng được'], [
  ['/25', '128', '128', '126'], ['/26', '192', '64', '62'], ['/27', '224', '32', '30'],
  ['/28', '240', '16', '14'], ['/29', '248', '8', '6'], ['/30', '252', '4', '2'],
])}
<p class="sn-note">Thuộc lòng bảng này là đủ để tính nhẩm hầu hết bài /25–/30. Với /17–/24, cùng quy tắc nhưng áp dụng ở octet thứ 3; với /9–/16, ở octet thứ 2.</p>`],

  ['2. Network, broadcast, host đầu/cuối, số host', `
<ul>
<li><b>Network</b> = IP <code>AND</code> mask (đặt toàn bộ bit host về 0). Đây là địa chỉ định danh subnet, không gán cho máy.</li>
<li><b>Broadcast</b> = network với toàn bộ bit host bằng 1 = network + 2<sup>h</sup> − 1 (h = 32 − n). Không gán cho máy.</li>
<li><b>Host đầu</b> = network + 1. <b>Host cuối</b> = broadcast − 1.</li>
<li><b>Số host dùng được</b> = 2<sup>h</sup> − 2.</li>
</ul>
<p><b>Quy ước ở đây:</b> /31 (liên kết điểm–điểm, RFC 3021) và /32 (một host, route máy) đều không có host "dùng được" theo công thức trên, nên bài luyện coi là 0 host. Subnet nhỏ nhất còn host dùng được là <code>/30</code> (2 host). Cloud còn giữ thêm địa chỉ: AWS VPC giữ 5 IP đầu/cuối mỗi subnet (vì vậy /28 chỉ còn 11 IP dùng được).</p>`],

  ['3. Phương pháp bước nhảy (block size) — cách tính nhẩm', `
<ol>
<li>Tìm <b>octet "thú vị"</b>: octet chứa bit 1 cuối cùng của mask (/26 → octet 4, /20 → octet 3).</li>
<li><b>Bước nhảy</b> = 256 − giá trị mask ở octet đó.</li>
<li>Các subnet bắt đầu ở các bội số của bước nhảy. Network = bội số lớn nhất ≤ octet của IP.</li>
<li>Broadcast = network kế tiếp − 1 (các octet sau là 255, hoặc cộng bước nhảy − 1 ở octet thú vị).</li>
</ol>
<p><b>Ví dụ: <code>192.168.10.77/26</code></b></p>
<pre>mask /26 = 255.255.255.192  → octet thú vị = octet 4 (192)
bước nhảy = 256 − 192 = 64   → các subnet: .0  .64  .128  .192
77 nằm giữa 64 và 128        → network   = 192.168.10.64
broadcast = 128 − 1          →            192.168.10.127
host đầu / cuối              →            .65  /  .126
số host = 2^6 − 2            →            62</pre>
<p><b>Ví dụ octet 3: <code>172.16.37.200/20</code></b>: mask <code>255.255.240.0</code> → bước nhảy ở octet 3 = 16 → 37 nằm trong khối 32–47 → network <code>172.16.32.0</code>, broadcast <code>172.16.47.255</code> (octet 4 lấp đầy bằng .255).</p>
<p>Kiểm tra bằng nhị phân: <code>37 = 00100101</code>, mask octet = <code>11110000</code>, AND = <code>00100000</code> = 32.</p>`],

  ['4. Đổi mask ↔ prefix ↔ wildcard', `
<ul>
<li><b>Prefix → mask</b>: điền n bit 1, chia 4 nhóm 8 bit, đổi thập phân. /20 = <code>11111111.11111111.11110000.00000000</code> = <code>255.255.240.0</code>.</li>
<li><b>Mask → prefix</b>: cộng số bit 1. <code>255.255.255.224</code> = 8 + 8 + 8 + 3 = <b>/27</b>.</li>
<li><b>Mask → wildcard</b>: lấy 255 trừ từng octet. <code>255.255.240.0</code> → <code>0.0.15.255</code>.</li>
</ul>
<p>Mẹo: octet mask <code>128, 192, 224, 240, 248, 252, 254, 255</code> tương ứng 1, 2, 3, 4, 5, 6, 7, 8 bit 1. Mask không liền mạch (ví dụ <code>255.0.255.0</code>) không hợp lệ cho subnet thông thường.</p>`],

  ['5. Cần N host → prefix nhỏ nhất', `
<p>Tìm số bit host <b>h nhỏ nhất</b> sao cho <code>2<sup>h</sup> − 2 ≥ N</code>, rồi <code>prefix = 32 − h</code>. Chọn prefix <b>lớn nhất</b> (subnet nhỏ nhất) vẫn đủ chỗ để khỏi lãng phí.</p>
${tbl(['Cần ít nhất', 'h nhỏ nhất đủ', 'Số host dùng được', 'Prefix'], [
  ['2', '2', '2', '/30'], ['6', '3', '6', '/29'], ['20', '5', '30', '/27'],
  ['50', '6', '62', '/26'], ['90', '7', '126', '/25'], ['300', '9', '510', '/23'],
])}
<p class="sn-note">Cẩn thận ở biên: cần <b>62</b> host thì /26 vừa đủ, cần <b>63</b> host phải lên /25. Quên trừ 2 địa chỉ network/broadcast là lỗi phổ biến nhất ở dạng này. Nếu hạ tầng có thêm địa chỉ gateway, HSRP/VRRP, hãy cộng vào N trước khi tính.</p>`],

  ['6. VLSM — chia khối theo nhu cầu', `
<p><b>VLSM</b> (Variable Length Subnet Mask) cho phép mỗi subnet có prefix khác nhau theo nhu cầu thật, thay vì chia đều. Quy trình:</p>
<ol>
<li>Với mỗi nhu cầu, tính prefix nhỏ nhất đủ host (mục 5).</li>
<li><b>Sắp xếp từ lớn đến nhỏ</b> (prefix nhỏ trước).</li>
<li>Cấp liên tiếp từ đầu khối: subnet sau bắt đầu ngay sau khi subnet trước kết thúc, và mỗi subnet phải <b>bắt đầu ở bội số kích thước của chính nó</b> (căn lề).</li>
<li>Kiểm tra tổng không vượt khối cha, không có hai subnet chồng lấn.</li>
</ol>
<p><b>Ví dụ:</b> khối <code>192.168.1.0/24</code>, nhu cầu LAN A 100 host, LAN B 50, LAN C 20, link WAN 2.</p>
${tbl(['Nhu cầu', 'Prefix', 'Cấp phát', 'Dải'], [
  ['LAN A (100)', '/25', '192.168.1.0/25', '.0 – .127'],
  ['LAN B (50)', '/26', '192.168.1.128/26', '.128 – .191'],
  ['LAN C (20)', '/27', '192.168.1.192/27', '.192 – .223'],
  ['WAN (2)', '/30', '192.168.1.224/30', '.224 – .227'],
])}
<p>Còn trống <code>192.168.1.228</code> – <code>.255</code> để mở rộng. Nếu xếp LAN C trước LAN A thì LAN A (/25) không còn vị trí căn lề hợp lệ, phải bỏ một khoảng trống lớn: đây là lý do luôn <b>xếp lớn trước</b>. Bài luyện chấp nhận cách xếp khác miễn đúng prefix, không chồng lấn và nằm trong khối.</p>`],

  ['7. Gộp route (summary / supernet)', `
<p>Gộp nhiều subnet liền kề thành một route để bảng định tuyến gọn hơn. Điều kiện cần của một cụm gộp được thành <b>một</b> prefix:</p>
<ul>
<li>Số subnet là lũy thừa của 2 (2, 4, 8, …).</li>
<li>Các subnet <b>liên tiếp</b> và subnet đầu tiên nằm ở <b>ranh giới căn lề</b> của khối gộp.</li>
</ul>
<p><b>Cách làm:</b> so sánh nhị phân từ trái, <b>số bit giống nhau liên tiếp</b> = prefix của summary. Hoặc dùng octet thú vị: 4 subnet /24 → lùi 2 bit → /22.</p>
<pre>192.168.16.0/24   ...00010000.
192.168.17.0/24   ...00010001.
192.168.18.0/24   ...00010010.
192.168.19.0/24   ...00010011.
                  ───────────  22 bit đầu giống nhau
→ summary 192.168.16.0/22  (16 chia hết cho bước nhảy 4: hợp lệ)</pre>
<p><b>Không gộp được thành một:</b> <code>10.1.4.0/24</code>, <code>.5.0/24</code>, <code>.6.0/24</code> chỉ có 3 subnet. Gộp thành <code>10.1.4.0/22</code> sẽ kéo cả <code>10.1.7.0/24</code> (không thuộc bạn) vào route: sai. Cách đúng: <code>10.1.4.0/23</code> + <code>10.1.6.0/24</code>.</p>
<p class="sn-note">Summary quá rộng gây blackhole hoặc rò rỉ route; thực tế router còn dùng route null0 cho summary để chống loop.</p>`],

  ['8. Hai IP có cùng subnet không?', `
<p>Tính network của <b>cả hai</b> địa chỉ bằng <b>cùng một mask</b>, rồi so sánh. Giống nhau là cùng subnet (giao tiếp trực tiếp ở L2, không cần router); khác nhau thì cần gateway.</p>
<p><b>Ví dụ:</b> <code>10.0.5.200</code> và <code>10.0.6.10</code>:</p>
<ul>
<li>Mask <code>/23</code> (bước nhảy 2 ở octet 3): 5 ∈ khối 4–5, 6 ∈ khối 6–7 → network <code>10.0.4.0</code> ≠ <code>10.0.6.0</code> → <b>khác subnet</b>.</li>
<li>Mask <code>/22</code> (bước nhảy 4): cả 5 và 6 ∈ khối 4–7 → cùng network <code>10.0.4.0</code> → <b>cùng subnet</b>.</li>
</ul>
<p class="sn-note">Lỗi thật ngoài đời: hai máy cấu hình mask khác nhau trên cùng đường mạng. Một máy coi đích là cùng subnet nên gửi thẳng, máy kia coi là khác subnet nên gửi cho gateway. Không có gateway thì ping hỏng từ cả hai phía, có gateway thì lúc được lúc không, rất khó đoán. Hãy kiểm tra mask ở cả hai đầu.</p>`],

  ['9. Quy trình giải nhanh và lỗi thường gặp', `
${tbl(['Dạng đề', 'Làm gì đầu tiên'], [
  ['IP/prefix → network…', 'Tìm octet thú vị, tính bước nhảy, xác định khối chứa IP'],
  ['Mask ↔ prefix ↔ wildcard', 'Đếm bit 1; wildcard = 255 trừ mask'],
  ['Cần N host', 'Tìm h nhỏ nhất thỏa 2^h − 2 ≥ N'],
  ['VLSM', 'Tính prefix từng nhu cầu, xếp lớn → nhỏ, cấp liên tiếp'],
  ['Gộp route', 'Kiểm tra liên tiếp + căn lề, rồi lùi số bit = log2(số subnet)'],
  ['Cùng subnet?', 'Network của cả hai theo cùng một mask, so sánh'],
])}
<p><b>Lỗi hay gặp:</b></p>
<ul>
<li>Quên trừ 2 (network, broadcast) khi đếm host.</li>
<li>Tính bước nhảy ở sai octet (lấy 256 − 255 = 1 ở octet đã đầy).</li>
<li>Gán nhầm địa chỉ network hoặc broadcast cho máy.</li>
<li>VLSM: xếp nhỏ trước làm lệch căn lề, subnet lớn không còn chỗ.</li>
<li>Gộp route không căn lề (ví dụ <code>192.168.17.0/24</code> + <code>192.168.18.0/24</code> không phải một /23).</li>
<li>Dùng nhầm wildcard khi cần mask (ACL/OSPF dùng wildcard, interface dùng mask).</li>
</ul>
<p>Mục tiêu luyện tập: Dễ → Vừa → Khó, rồi bộ 10 câu tính giờ. Hãy thử đạt 8/10 trong dưới 5 phút trước khi thi chứng chỉ.</p>`],
];

export function subnetTheoryHtml() {
  return `<section class="sn-theory"><h3>📘 Lý thuyết subnet</h3>` +
    SECTIONS.map(([title, html], i) => `<details${i === 0 ? ' open' : ''}><summary>${title}</summary><div class="sn-th-b">${html}</div></details>`).join('') +
    `</section>`;
}
