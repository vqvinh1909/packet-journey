// scenarios/quizzes.js
// Bộ câu hỏi quiz theo từng kịch bản (id → mảng câu hỏi). Tách riêng để dễ bổ sung.
// Mỗi câu: { q, options:[...], correct: index, explainVi }

import { HARD } from './quizzes-hard.js';
import { FAULT } from './quizzes-fault.js';
import { BANK as TROUBLE } from '../lab/trouble.js';
import { QGEN, SC_GENS } from './quiz-gen.js';
import { getScenario } from './index.js';
import { BANK } from '../lab/ccna-exam.js';
import { GENS } from '../lab/ccna-gen.js';
import { ROADMAP } from '../lab/roadmap.js';

export const QUIZZES = {
  's01-ping-same-subnet': [
    { q: 'PC1 ping PC2 cùng mạng. Khung ARP Request có MAC đích là gì?', options: ['MAC của PC2', 'ff:ff:ff:ff:ff:ff', 'MAC của switch', '00:00:00:00:00:00'], correct: 1, explainVi: 'ARP Request gửi broadcast vì chưa biết MAC đích.' },
    { q: 'Switch làm gì khi nhận khung broadcast mà chưa biết cổng?', options: ['Bỏ khung vì không biết đích', 'Gửi trả lại cổng nguồn', 'Flood ra mọi cổng khác', 'Gửi lên router để hỏi'], correct: 2, explainVi: 'Broadcast luôn được flood ra mọi cổng trừ cổng nhận.' },
    { q: 'ARP Reply được gửi kiểu gì?', options: ['Broadcast', 'Unicast', 'Multicast', 'Anycast'], correct: 1, explainVi: 'Reply biết MAC người hỏi nên gửi unicast.' },
    { q: 'Vì sao lần ping thứ hai nhanh hơn?', options: ['Switch đã tắt STP cho cổng đó', 'Đã có sẵn trong ARP cache', 'TTL của gói sau lớn hơn', 'Ping lần sau chuyển sang UDP'], correct: 1, explainVi: 'ARP cache còn hạn nên khỏi ARP lại.' },
  ],
  's02-ping-across-router': [
    { q: 'PC1 ping máy khác mạng. Nó hỏi ARP cho IP nào?', options: ['IP đích cuối cùng', 'IP default gateway', 'IP quản lý của switch', 'IP của máy chủ DNS'], correct: 1, explainVi: 'Khác mạng → cần MAC của gateway, không phải đích cuối.' },
    { q: 'Qua mỗi router, trường nào của gói GIỮ NGUYÊN?', options: ['MAC nguồn', 'MAC đích', 'IP nguồn/đích', 'TTL'], correct: 2, explainVi: 'IP không đổi suốt hành trình (trừ NAT); MAC và TTL đổi mỗi chặng.' },
    { q: 'Vì sao router phải tính lại Header Checksum?', options: ['Vì đổi IP đích', 'Vì giảm TTL', 'Vì đổi cổng', 'Vì thêm VLAN tag'], correct: 1, explainVi: 'TTL thay đổi làm header đổi → checksum phải tính lại.' },
    { q: 'Router chọn đường bằng cách nào?', options: ['Longest-prefix match', 'Metric thấp nhất trước tiên', 'Theo MAC đích của khung', 'AD thấp nhất trước tiên'], correct: 0, explainVi: 'Chọn tuyến có prefix khớp dài nhất (cụ thể nhất). AD và metric chỉ dùng để so các tuyến tới cùng một prefix.' },
  ],
  's05-stp-root-election': [
    { q: 'Root Bridge được chọn theo tiêu chí nào trước tiên?', options: ['Địa chỉ MAC thấp nhất', 'Bridge ID thấp nhất', 'Số cổng nhiều nhất', 'Tốc độ cổng cao nhất'], correct: 1, explainVi: 'So Priority trước, hoà thì so MAC.' },
    { q: 'Cổng bị STP chặn ở trạng thái nào?', options: ['Forwarding', 'Learning', 'Blocking', 'Listening'], correct: 2, explainVi: 'Cổng non-designated bị Blocking để phá vòng lặp. RSTP gọi trạng thái này là Discarding.' },
    { q: 'Trên đoạn giữa 2 switch non-root cùng cost, ai có Designated Port?', options: ['Switch Bridge ID lớn hơn', 'Switch Bridge ID nhỏ hơn', 'Cả hai', 'Không ai'], correct: 1, explainVi: 'Cost bằng nhau thì Bridge ID nhỏ hơn thắng → Designated.' },
  ],
  's07-ospf-adjacency': [
    { q: 'OSPF gửi Hello tới địa chỉ nào?', options: ['255.255.255.255', '224.0.0.5', '224.0.0.10', '224.0.0.2'], correct: 1, explainVi: 'AllSPFRouters = 224.0.0.5.' },
    { q: 'Priority bằng nhau thì DR chọn theo gì?', options: ['Router ID cao nhất', 'Router ID thấp nhất', 'MAC cổng cao nhất', 'Số cổng OSPF nhiều nhất'], correct: 0, explainVi: 'Hoà Priority → Router ID cao nhất làm DR.' },
    { q: 'OSPF chạy trực tiếp trên gì?', options: ['TCP cổng 179', 'UDP cổng 520', 'IP protocol 89', 'Ethernet, không có IP'], correct: 2, explainVi: 'OSPF là IP protocol 89, không dùng TCP/UDP.' },
  ],
  's09-dhcp-dora': [
    { q: 'Thứ tự đúng của DHCP?', options: ['Offer-Discover-Request-Ack', 'Discover-Offer-Request-Ack', 'Request-Ack-Discover-Offer', 'Discover-Request-Offer-Ack'], correct: 1, explainVi: 'DORA: Discover → Offer → Request → Ack.' },
    { q: 'Client gửi DISCOVER với IP nguồn là gì?', options: ['IP được cấp', '0.0.0.0', '127.0.0.1', 'IP gateway'], correct: 1, explainVi: 'Chưa có IP nên nguồn 0.0.0.0, đích 255.255.255.255.' },
    { q: 'DHCP dùng cổng UDP nào?', options: ['53/54', '67/68', '80/443', '546/547'], correct: 1, explainVi: 'Server 67, client 68.' },
    { q: 'Server ở mạng khác thì cần gì?', options: ['NAT overload', 'DHCP relay', 'Trunk 802.1Q', 'STP PortFast'], correct: 1, explainVi: 'Relay chuyển broadcast thành unicast tới server. Lệnh Cisco là ip helper-address.' },
  ],
  's11-nat-pat': [
    { q: 'PAT phân biệt nhiều host chung 1 IP public bằng gì?', options: ['MAC nguồn', 'Số cổng', 'VLAN ID', 'Trường TTL'], correct: 1, explainVi: 'PAT/overload dùng cổng để phân biệt từng phiên.' },
    { q: 'Chiều về, router tra NAT table bằng gì?', options: ['IP và cổng đích', 'MAC và cổng nguồn', 'Tên miền trong DNS', 'Số thứ tự của TCP'], correct: 0, explainVi: 'Tra ngược (IP global + cổng) → ra IP local. Đích lúc này là IP global và cổng của nó.' },
    { q: 'Vì sao UDP/TCP checksum phải tính lại khi NAT?', options: ['Vì router đã giảm TTL của gói', 'Vì checksum tính cả địa chỉ IP', 'Vì MAC đổi sau mỗi chặng', 'Vì NAT thêm một header mới vào gói'], correct: 1, explainVi: 'Checksum L4 phụ thuộc IP qua pseudo-header.' },
  ],
  's14-tcp-handshake': [
    { q: 'Thứ tự bắt tay TCP?', options: ['SYN → ACK → SYN-ACK', 'SYN → SYN-ACK → ACK', 'SYN-ACK → SYN → ACK', 'SYN → RST → ACK'], correct: 1, explainVi: '3 bước: SYN, SYN-ACK, ACK.' },
    { q: 'Trong SYN-ACK, ACK number bằng bao nhiêu nếu client ISN=1000?', options: ['1000', '1001', '5000', '0'], correct: 1, explainVi: 'ACK = ISN client + 1 = 1001 (SYN tốn 1 số).' },
    { q: 'MSS được trao đổi ở bản tin nào?', options: ['Chỉ trong SYN', 'Mọi gói', 'Chỉ FIN', 'Không bao giờ'], correct: 0, explainVi: 'MSS là option chỉ gửi trong SYN.' },
  ],
  's17-bgp-ebgp': [
    { q: 'BGP chạy trên gì?', options: ['UDP 520', 'TCP 179', 'IP 89', 'TCP 80'], correct: 1, explainVi: 'BGP dùng TCP cổng 179 (truyền tin cậy).' },
    { q: 'AS_PATH dùng để làm gì?', options: ['Mã hoá bản tin Update', 'Chọn đường và chống lặp', 'Đánh dấu QoS cho gói tin', 'Cấp dải IP cho khách hàng'], correct: 1, explainVi: 'Thấy AS mình trong AS_PATH → loại (chống loop); path ngắn hơn thường tốt hơn.' },
    { q: 'eBGP khác iBGP ở điểm nào?', options: ['eBGP dùng UDP, iBGP dùng TCP', 'eBGP chạy giữa hai AS khác nhau', 'eBGP chỉ dùng cho mạng nội bộ ISP', 'eBGP chỉ mang route IPv6'], correct: 1, explainVi: 'eBGP giữa các AS khác nhau; iBGP trong cùng AS.' },
  ],
  's19-rstp': [
    { q: 'Vai trò cổng MỚI của RSTP (so với STP) là gì?', options: ['Blocking và Listening', 'Alternate và Backup', 'Root và Designated', 'Disabled và Learning'], correct: 1, explainVi: 'RSTP thêm Alternate (backup Root Port) và Backup (backup Designated).' },
    { q: 'Nhờ đâu RSTP chuyển Forwarding gần như tức thì?', options: ['Giảm Forward Delay xuống 1 giây', 'Proposal/Agreement trên link P2P', 'Flood BPDU liên tục ra mọi cổng', 'Tạm tắt STP khi cổng vừa lên'], correct: 1, explainVi: 'Bắt tay Proposal/Agreement bỏ qua chờ timer.' },
  ],
  's22-wrong-gateway': [
    { q: 'Triệu chứng khi PC cấu hình sai default gateway?', options: ['Ping trong mạng cũng hỏng', 'Chỉ ra ngoài mạng mới hỏng', 'Chỉ phân giải tên miền hỏng', 'Máy không nhận được địa chỉ IP'], correct: 1, explainVi: 'Cùng mạng không cần gateway nên vẫn OK; ra ngoài mới hỏng.' },
    { q: 'Vì sao gói không ra được?', options: ['ARP tới gateway không ai trả lời', 'TTL của gói bằng 0 ngay từ đầu', 'Checksum của gói bị tính sai', 'Switch gán cổng PC sang VLAN khác'], correct: 0, explainVi: 'Gateway sai → không host nào trả ARP → không có MAC để gửi.' },
  ],
  's23-vlan-mismatch': [
    { q: 'PC2 bị gán nhầm sang VLAN khác. Hậu quả?', options: ['Hai máy vẫn liên lạc bình thường', 'ARP của hai máy không tới được nhau', 'Hai máy liên lạc được nhưng chậm hơn', 'PC2 mất địa chỉ IP đã đặt'], correct: 1, explainVi: 'Khác VLAN = khác broadcast domain, ARP broadcast không vượt qua.' },
    { q: 'Cách khắc phục đúng?', options: ['Đổi IP của PC2 sang mạng khác', 'Gán đúng access VLAN cho cổng', 'Tắt STP trên cổng của PC2', 'Thêm NAT giữa hai VLAN đó'], correct: 1, explainVi: 'Đưa cổng về đúng VLAN; nếu cần khác VLAN liên lạc thì phải định tuyến.' },
  ],
  's13-hsrp-failover': [
    { q: 'HSRP bầu router Active theo tiêu chí nào?', options: ['Địa chỉ MAC thấp nhất', 'Priority cao nhất', 'Số cổng nhiều nhất', 'Router bật lên sau cùng'], correct: 1, explainVi: 'Priority cao thắng; bằng nhau thì IP lớn hơn.' },
    { q: 'MAC ảo của nhóm HSRP (group 1) là?', options: ['00:00:0c:07:ac:01', 'ff:ff:ff:ff:ff:ff', 'MAC thật của Active', '01:00:5e:00:00:02'], correct: 0, explainVi: '00:00:0c:07:ac:XX với XX = số group.' },
    { q: 'Active chết thì host phải làm gì?', options: ['Đổi default gateway', 'Không cần làm gì', 'Khởi động lại máy', 'Xin lại địa chỉ IP'], correct: 1, explainVi: 'Failover trong suốt: host vẫn dùng IP+MAC ảo cũ.' },
    { q: 'HSRP chạy trên?', options: ['TCP 179', 'UDP 1985', 'IP 89', 'UDP 3222'], correct: 1, explainVi: 'HSRPv1: UDP 1985 tới 224.0.0.2.' },
  ],
  's15-traceroute': [
    { q: 'Router làm TTL về 0 sẽ gửi gì về nguồn?', options: ['ICMP Echo Reply', 'ICMP Time Exceeded', 'ICMP Redirect', 'ICMP Port Unreachable'], correct: 1, explainVi: 'TTL=0 → drop + ICMP Type 11, lộ ra chặng đó.' },
    { q: 'Làm sao traceroute lộ từng chặng?', options: ['Gửi broadcast tới mọi router', 'Tăng dần TTL từ 1', 'Đổi IP đích ở mỗi gói', 'Hỏi DNS tên từng router'], correct: 1, explainVi: 'Mỗi giá trị TTL chết ở một router xa dần.' },
    { q: 'Khi tới ĐÍCH, nguồn nhận gì (thay vì Time Exceeded)?', options: ['Redirect', 'Echo Reply', 'Không nhận gì', 'ARP Reply'], correct: 1, explainVi: 'Nhận phản hồi từ đích = đã tới nơi → dừng. Với probe UDP, đích trả Port Unreachable.' },
  ],
  's16-fragmentation': [
    { q: 'Các mảnh của cùng một gói được nhận biết nhờ trường nào?', options: ['Time To Live', 'Identification', 'Header Checksum', 'Source Port'], correct: 1, explainVi: 'Cùng ID + cùng (src,dst,proto).' },
    { q: 'Fragment Offset tính theo đơn vị?', options: ['1 byte', '8 byte', '4 byte', 'bit'], correct: 1, explainVi: 'Offset đơn vị 8 byte.' },
    { q: 'Gói đặt DF=1 mà lớn hơn MTU?', options: ['Vẫn bị cắt thành nhiều mảnh', 'Bị bỏ, kèm ICMP báo về nguồn', 'Router tự bỏ bớt phần dữ liệu', 'Được chuyển sang gửi bằng UDP'], correct: 1, explainVi: 'DF cấm cắt → drop + báo MTU về nguồn. Bản tin đó là Fragmentation Needed, dùng cho PMTUD.' },
    { q: 'Ai ghép các mảnh lại?', options: ['Mỗi router dọc đường', 'Chỉ ĐÍCH cuối cùng', 'Switch', 'Nguồn'], correct: 1, explainVi: 'Chỉ đích reassembly; router không ghép.' },
  ],
  's18-ospf-multiarea': [
    { q: 'ABR là router thế nào?', options: ['Nằm trọn trong một area duy nhất', 'Có chân ở Area 0 và area khác', 'Chạy cả OSPF lẫn BGP ra ngoài', 'Được bầu làm DR trên segment'], correct: 1, explainVi: 'Area Border Router nối các vùng với backbone.' },
    { q: 'LSA nào quảng bá mạng LIÊN VÙNG?', options: ['Type 1 Router', 'Type 2 Network', 'Type 3 Summary', 'Type 5 External'], correct: 2, explainVi: 'ABR sinh Type 3 Summary giữa các area.' },
    { q: 'Vùng xương sống (backbone) là?', options: ['Area 1', 'Area 0', 'Area 255', 'Mọi area'], correct: 1, explainVi: 'Mọi area phải nối tới Area 0.' },
  ],
  's20-qos-dscp': [
    { q: 'DSCP EF (cho thoại) có giá trị?', options: ['0', '46', '34', '24'], correct: 1, explainVi: 'EF = 46 (Expedited Forwarding).' },
    { q: 'Khi WAN nghẽn, gói thoại được xếp vào?', options: ['Hàng mặc định FIFO', 'Hàng ưu tiên LLQ', 'Hàng bị bỏ trước', 'Hàng xử lý bằng WRED'], correct: 1, explainVi: 'LLQ phục vụ thoại trước, trễ thấp.' },
    { q: 'Trường DSCP nằm ở đâu?', options: ['Nhãn 802.1Q của Ethernet', 'Byte ToS của header IP', 'Phần cờ của header TCP', 'Trường FCS cuối khung'], correct: 1, explainVi: 'DSCP = 6 bit cao của byte ToS/Traffic Class.' },
  ],
  's21-redistribution': [
    { q: 'Router bơm route giữa 2 giao thức định tuyến gọi là?', options: ['ABR', 'ASBR', 'DR', 'Successor'], correct: 1, explainVi: 'ASBR chạy nhiều giao thức và redistribute.' },
    { q: 'Bơm route OSPF → EIGRP cần gì?', options: ['Cùng số AS với OSPF', 'Seed metric cho EIGRP', 'Tắt OSPF trên cổng đó', 'NAT giữa hai miền'], correct: 1, explainVi: 'Không có metric EIGRP → route bị bỏ. Đặt bằng default-metric hoặc metric trong lệnh redistribute.' },
    { q: 'Tránh loop khi redistribute hai chiều nhiều điểm?', options: ['Giảm TTL của gói định tuyến', 'Gắn route tag rồi lọc theo tag', 'Dùng cùng process ID ở hai bên', 'Thêm VLAN riêng cho mỗi giao thức'], correct: 1, explainVi: 'Gắn tag để lọc + chỉnh AD ưu tiên nguồn đúng.' },
  ],
  's24-mst': [
    { q: '3 thứ phải GIỐNG nhau để switch cùng một MST region?', options: ['Hostname, IP quản lý và địa chỉ MAC', 'Region name, revision, bảng VLAN–instance', 'Priority, cost và số thứ tự của cổng', 'VTP domain, mật khẩu VTP và số revision'], correct: 1, explainVi: 'Sai một thứ là rơi ra region khác.' },
    { q: 'MSTI (instance) dùng để?', options: ['Mã hoá BPDU giữa các switch', 'Gom nhiều VLAN vào một cây STP', 'Chặn broadcast đi qua trunk', 'Tạo một cây STP cho mỗi VLAN'], correct: 1, explainVi: 'Ít cây hơn PVST + cân tải VLAN. Mỗi instance có root riêng nên cân tải được.' },
    { q: 'MST tương thích/ kế thừa cơ chế hội tụ của?', options: ['STP cũ (802.1D)', 'RSTP (802.1w)', 'HSRP', 'LACP'], correct: 1, explainVi: 'MST hội tụ nhanh như RSTP.' },
  ],
  's25-qos-advanced': [
    { q: 'CoS (802.1p) được đánh dấu ở đâu?', options: ['Trong header IP', 'Trong nhãn 802.1Q', 'Trong header TCP', 'Trong MAC nguồn của khung'], correct: 1, explainVi: 'CoS = PCP, chỉ tồn tại khi có VLAN tag.' },
    { q: 'Policing khác Shaping thế nào?', options: ['Hai cách chỉ khác tên gọi theo hãng', 'Policing bỏ gói ngay, shaping xếp hàng', 'Shaping bỏ gói ngay, policing xếp hàng', 'Policing chỉ cho IPv6, shaping cho IPv4'], correct: 1, explainVi: 'Shaping mượt hơn nhưng trễ; policing không đệm. Policing cũng có thể hạ DSCP thay vì bỏ gói.' },
    { q: 'WRED giúp gì?', options: ['Nén gói TCP để tăng tốc độ của link', 'Bỏ sớm vài gói để tránh đồng loạt dừng', 'Mã hoá gói nằm chờ trong hàng đợi', 'Đánh lại DSCP cho mọi gói đi qua hàng'], correct: 1, explainVi: 'Chủ động rớt trước khi hàng đợi đầy. Hiện tượng đồng loạt dừng gọi là TCP global synchronization.' },
  ],
  's26-ipv6-ndp': [
    { q: 'IPv6 phân giải địa chỉ → MAC bằng?', options: ['ARP', 'NDP', 'DNS', 'DHCPv6'], correct: 1, explainVi: 'IPv6 bỏ ARP, dùng NDP type 135/136.' },
    { q: 'Header IPv6 có trường checksum không?', options: ['Có, dài 16 bit', 'Không có', 'Có, dài 32 bit', 'Có nếu bật IPsec'], correct: 1, explainVi: 'IPv6 bỏ checksum header cho nhanh. ICMPv6 thì bắt buộc có checksum riêng.' },
    { q: 'Neighbor Solicitation gửi tới địa chỉ nào?', options: ['Broadcast của subnet', 'Solicited-node multicast', 'Multicast mọi router ff02::2', 'Unicast của default gateway'], correct: 1, explainVi: 'Đỡ ồn hơn broadcast ARP. Địa chỉ có dạng ff02::1:ffXX:XXXX.' },
    { q: 'Hop Limit của gói NDP thường là?', options: ['1', '64', '255', '128'], correct: 2, explainVi: 'NDP dùng 255 để chống giả mạo từ xa.' },
  ],
  's27-ospfv3': [
    { q: 'OSPFv3 Hello dùng địa chỉ nguồn loại nào?', options: ['Global unicast', 'Link-local', 'Unique local', 'Loopback'], correct: 1, explainVi: 'Next-hop/giao tiếp OSPFv3 dựa link-local. Link-local thuộc fe80::/10.' },
    { q: 'OSPFv3 chạy trên?', options: ['TCP cổng 179 trên IPv6', 'IPv6, Next Header 89', 'UDP cổng 1985 trên IPv6', 'IPv4, protocol 89'], correct: 1, explainVi: 'OSPFv3 là OSPF cho IPv6. Hello gửi tới ff02::5.' },
    { q: 'So với v2, OSPFv3 bỏ trường nào trong header?', options: ['Header Checksum', 'Authentication', 'Router ID', 'Area ID'], correct: 1, explainVi: 'Bảo mật chuyển sang IPsec của IPv6.' },
    { q: 'Router ID trong OSPFv3 là?', options: ['Địa chỉ IPv6 dài 128 bit', 'Số 32 bit viết như IPv4', 'Địa chỉ MAC của cổng đầu', 'Số ngẫu nhiên dài 64 bit'], correct: 1, explainVi: 'Router ID giữ nguyên dạng 32-bit.' },
  ],
  's03-vlan-segmentation': [
    { q: 'VLAN tách thiết bị thành các gì?', options: ['Collision domain', 'Broadcast domain', 'Subnet IP riêng', 'Area OSPF riêng'], correct: 1, explainVi: 'Mỗi VLAN là một broadcast domain.' },
    { q: 'Hai PC khác VLAN trên cùng switch ping nhau được không?', options: ['Được, vì cùng một switch', 'Không, phải qua định tuyến', 'Được, nếu cùng dải IP', 'Được, nếu tắt STP cho cả hai'], correct: 1, explainVi: 'Khác VLAN = khác broadcast domain, cần L3.' },
    { q: 'Broadcast (vd ARP) lan tới đâu?', options: ['Mọi cổng của switch đó', 'Chỉ các cổng cùng VLAN', 'Cả các mạng sau router', 'Toàn bộ mạng công ty'], correct: 1, explainVi: 'Switch chỉ flood trong cùng VLAN.' },
  ],
  's04-trunk-dot1q': [
    { q: 'Trunk 802.1Q thêm gì vào khung?', options: ['Header IP mới dài 20 byte', 'Nhãn 4 byte chứa VLAN ID', 'Checksum thứ hai ở cuối khung', 'MAC thứ hai của switch gửi'], correct: 1, explainVi: 'Tag 802.1Q mang VID để phân biệt VLAN trên trunk.' },
    { q: 'Native VLAN đi qua trunk thế nào?', options: ['Gắn tag VLAN 1', 'Không gắn tag', 'Bị drop', 'Đổi sang VID khác'], correct: 1, explainVi: 'Native VLAN mặc định không tag.' },
    { q: 'Tag VLAN được gỡ ở đâu?', options: ['Ngay giữa đường trunk', 'Tại cổng access ra host', 'Tại router làm gateway', 'Tại máy nhận cuối cùng'], correct: 1, explainVi: 'Access port gỡ tag trước khi giao host.' },
  ],
  's06-inter-vlan-routing': [
    { q: 'Router-on-a-stick dùng gì để định tuyến nhiều VLAN?', options: ['Mỗi VLAN một router riêng', 'Sub-interface trên 1 trunk', 'Mỗi VLAN một cổng vật lý riêng', 'NAT giữa các VLAN trên router'], correct: 1, explainVi: 'Mỗi VLAN một sub-interface làm gateway.' },
    { q: 'Khi gói qua router giữa 2 VLAN, cái gì đổi?', options: ['IP nguồn và IP đích', 'Tag VLAN, MAC và TTL', 'Không trường nào đổi', 'Cổng nguồn và cổng đích'], correct: 1, explainVi: 'Đổi VID + viết lại MAC, giảm TTL; IP giữ nguyên.' },
    { q: 'Muốn 2 VLAN liên lạc cần thiết bị gì?', options: ['Hub nhiều cổng', 'Thiết bị lớp 3', 'Repeater lớp 1', 'Switch lớp 2'], correct: 1, explainVi: 'Liên VLAN là định tuyến tầng 3. Ví dụ router hoặc switch lớp 3.' },
  ],
  's08-eigrp-dual': [
    { q: 'Successor trong EIGRP là?', options: ['Đường dự phòng, FD lớn hơn', 'Đường tốt nhất, FD nhỏ nhất', 'Láng giềng có Router ID cao nhất', 'Router gốc của cả miền EIGRP'], correct: 1, explainVi: 'Successor = next-hop tốt nhất. Đường này được nạp vào bảng định tuyến.' },
    { q: 'Feasible Successor là?', options: ['Đường chính có FD nhỏ nhất', 'Đường dự phòng có RD < FD', 'Đường dự phòng có RD > FD', 'Đường tốt thứ hai bất kỳ'], correct: 1, explainVi: 'FS là backup không gây loop, chuyển sang được ngay. RD nhỏ hơn FD gọi là Feasibility Condition.' },
    { q: 'Mất Successor mà CÓ Feasible Successor thì?', options: ['Gửi Query hỏi láng giềng', 'Chuyển sang FS tức thì', 'Xoá route rồi chờ Update', 'Chờ 180 giây rồi đổi đường'], correct: 1, explainVi: 'Có FS → hội tụ cực nhanh, không cần Query.' },
    { q: 'EIGRP chạy trên?', options: ['TCP cổng 179', 'IP protocol 88', 'UDP cổng 520', 'IP protocol 89'], correct: 1, explainVi: 'EIGRP là IP proto 88. Hello gửi tới 224.0.0.10.' },
  ],
  's10-dns-resolution': [
    { q: 'Resolver đệ quy hỏi theo thứ tự nào?', options: ['Authoritative → TLD → Root', 'Root → TLD → Authoritative', 'TLD → Root → Authoritative', 'Chỉ hỏi Root một lần'], correct: 1, explainVi: 'Đi từ root xuống dần tới authoritative.' },
    { q: 'Cờ RD = 1 nghĩa là?', options: ['Response Delivered', 'Recursion Desired', 'Reverse DNS', 'Record Deleted'], correct: 1, explainVi: 'Client nhờ resolver làm đệ quy.' },
    { q: 'Kết quả DNS được cache trong bao lâu?', options: ['Vĩnh viễn, tới khi tắt máy', 'Theo TTL của bản ghi', 'Luôn là một giờ', 'Không được lưu cache'], correct: 1, explainVi: 'TTL quyết định thời gian giữ cache.' },
    { q: 'DNS thường dùng cổng?', options: ['80', '53', '67', '179'], correct: 1, explainVi: 'Cổng 53 (UDP chính, TCP khi bản ghi lớn).' },
  ],
  's12-acl-filter': [
    { q: 'Router duyệt ACL thế nào?', options: ['Duyệt hết rồi chọn dòng cuối', 'Dừng ở dòng khớp đầu tiên', 'Chọn dòng khớp chi tiết nhất', 'Duyệt từ dưới lên trên'], correct: 1, explainVi: 'Khớp dòng nào thì thực thi dòng đó và dừng.' },
    { q: 'Cuối mọi ACL luôn (ngầm) có?', options: ['permit any', 'deny any', 'deny tcp any any', 'permit icmp any any'], correct: 1, explainVi: 'Không khớp gì = bị chặn bởi implicit deny.' },
    { q: 'Extended ACL nên đặt ở đâu?', options: ['Gần đích', 'Gần nguồn', 'Trên mọi cổng', 'Ở router của ISP'], correct: 1, explainVi: 'Extended lọc được nguồn+đích+port → đặt gần nguồn; Standard đặt gần đích. Chặn sớm thì đỡ tốn băng thông.' },
  ],
  's28-slaac-dhcpv6': [
    { q: 'Cái gì trong RA quyết định host dùng SLAAC hay DHCPv6?', options: ['Hop Limit', 'Cờ M và cờ A', 'Độ dài prefix', 'MAC của router'], correct: 1, explainVi: 'M=1 → DHCPv6 lấy địa chỉ; A=1,M=0 → SLAAC. M là Managed, A là Autonomous.' },
    { q: 'Trong SLAAC, host lấy prefix từ đâu?', options: ['DHCPv6 Advertise', 'Router Advertisement', 'Bản ghi DNS AAAA', 'Neighbor Advertisement'], correct: 1, explainVi: 'RA mang Prefix Information; host tự ghép prefix + Interface ID.' },
    { q: 'DAD (dò trùng địa chỉ) dùng bản tin gì?', options: ['Router Solicitation', 'Neighbor Solicitation', 'ARP Request', 'ICMPv6 Echo Request'], correct: 1, explainVi: 'NS với nguồn :: gửi tới địa chỉ dự kiến; có ai trả lời là trùng.' },
    { q: 'DHCPv6 dùng cổng UDP nào?', options: ['67/68', '546/547', '53', '389'], correct: 1, explainVi: 'Client 546, server 547 (IPv4 là 67/68).' },
    { q: 'Thứ tự bản tin DHCPv6 (tương tự DORA)?', options: ['Discover/Offer/Request/Ack', 'Solicit/Advertise/Request/Reply', 'RS/RA/NS/NA', 'Request/Reply/Solicit/Advertise'], correct: 1, explainVi: 'Solicit↔Discover, Advertise↔Offer, Request↔Request, Reply↔Ack.' },
  ],
  's29-mpls': [
    { q: 'Router P trong lõi MPLS chuyển tiếp dựa vào?', options: ['IP đích, tra bảng định tuyến', 'Nhãn, tra trong LFIB', 'MAC đích, tra bảng MAC', 'Cổng nguồn của gói TCP'], correct: 1, explainVi: 'MPLS chuyển theo NHÃN, không tra IP.' },
    { q: '3 thao tác nhãn cơ bản là?', options: ['Add, Delete, Edit', 'Push, Swap, Pop', 'In, Out, Drop', 'Set, Get, Clear'], correct: 1, explainVi: 'Ingress push, core swap, egress pop. Push là gắn, swap là đổi, pop là gỡ.' },
    { q: 'Bit S (Bottom of Stack) = 1 nghĩa là?', options: ['Phía sau còn nhãn nữa', 'Đây là nhãn cuối cùng', 'Gói bị lỗi khi truyền', 'TTL của nhãn đã hết'], correct: 1, explainVi: 'S=1 đánh dấu nhãn cuối của stack. Ngay sau nó là gói IP.' },
    { q: 'Khung Ethernet mang MPLS dùng EtherType?', options: ['0x0800', '0x8847', '0x8100', '0x86dd'], correct: 1, explainVi: '0x8847 cho MPLS unicast.' },
  ],
  's30-vxlan': [
    { q: 'VXLAN đóng gói cái gì vào bên trong?', options: ['Chỉ phần gói IP bên trong', 'Cả khung Ethernet gốc', 'Chỉ phần dữ liệu của TCP', 'Chỉ hai địa chỉ MAC'], correct: 1, explainVi: 'VXLAN là L2-trên-L3: bọc cả khung Ethernet.' },
    { q: 'VXLAN chạy trên cổng UDP đích nào?', options: ['67', '4789', '179', '53'], correct: 1, explainVi: 'UDP 4789 (IANA).' },
    { q: 'VNI 24-bit cho phép bao nhiêu mạng ảo?', options: ['~4 nghìn', '~16 triệu', '256', '~65 nghìn'], correct: 1, explainVi: 'Vượt xa giới hạn 4094 VLAN.' },
    { q: 'Thiết bị đóng/gỡ gói VXLAN gọi là?', options: ['Router', 'VTEP', 'Switch L2', 'Gateway'], correct: 1, explainVi: 'VTEP = VXLAN Tunnel End Point.' },
  ],
  's31-evpn': [
    { q: 'EVPN thay đổi phần nào của VXLAN?', options: ['Mặt phẳng dữ liệu, thay UDP 4789 bằng TCP', 'Mặt phẳng điều khiển, học MAC qua BGP', 'Độ dài VNI, tăng lên 32 bit', 'Khung Ethernet gốc, bỏ MAC nguồn'], correct: 1, explainVi: 'Dữ liệu vẫn là VXLAN, EVPN chỉ đổi cách VTEP biết MAC ở đâu. Nhờ vậy không phải flood để học MAC.' },
    { q: 'Route EVPN nào mang MAC và IP của host?', options: ['Type 1', 'Type 2', 'Type 3', 'Type 5'], correct: 1, explainVi: 'Type 2 là MAC/IP Advertisement.' },
    { q: 'ARP suppression hoạt động thế nào?', options: ['VTEP chặn mọi ARP và máy không liên lạc được', 'VTEP tự trả lời ARP từ thông tin EVPN đã học', 'Spine trả lời ARP', 'Host không dùng ARP nữa'], correct: 1, explainVi: 'VTEP có cặp IP và MAC từ route type 2 nên trả lời thay, broadcast không vào fabric.' },
    { q: 'Vì sao dùng Spine làm route reflector?', options: ['Để đóng gói VXLAN thay cho các leaf', 'Tránh full-mesh iBGP giữa mọi VTEP', 'Để tăng số VNI dùng được trong fabric', 'Để bỏ hẳn mạng underlay giữa các leaf'], correct: 1, explainVi: 'VTEP chỉ cần phiên iBGP với route reflector. Next hop vẫn là VTEP gốc.' },
  ],
  's32-sr-mpls': [
    { q: 'Trong SR-MPLS, ai quyết định đường đi của gói?', options: ['Từng router P trong lõi', 'Router đầu vào của miền', 'Router cuối của đường đi', 'Máy khách gửi gói tin'], correct: 1, explainVi: 'Đó là source routing, lõi không giữ trạng thái theo luồng. Router đầu vào ghi đường đi thành chồng nhãn.' },
    { q: 'Node SID được quảng bá bằng gì?', options: ['LDP hoặc RSVP-TE', 'IS-IS hoặc OSPF', 'DHCP option', 'STP và BPDU'], correct: 1, explainVi: 'SR không cần LDP hay RSVP-TE, IGP mang luôn SID.' },
    { q: 'Vì sao nhãn node SID giữ nguyên qua từng chặng?', options: ['Mọi router dùng chung dải SRGB', 'Router lõi không được đổi nhãn', 'Các router P không có bảng LFIB', 'TTL của nhãn luôn được giữ bằng 0'], correct: 0, explainVi: 'Dùng chung SRGB thì SID 4 luôn là nhãn 16004 trên toàn miền.' },
    { q: 'Penultimate Hop Popping nghĩa là?', options: ['Chặng áp chót gỡ nhãn của segment', 'Chặng đầu tiên gỡ hết mọi nhãn', 'Chặng cuối cùng bỏ gói hết TTL', 'Chặng áp chót gắn thêm nhãn mới'], correct: 0, explainVi: 'Router cuối segment đỡ phải tra hai lần.' },
  ],
  's33-multicast': [
    { q: 'Vì sao cần RPF check trong multicast?', options: ['Để mã hoá luồng multicast', 'Để chống gói bị lặp vòng', 'Để chọn RP gần nhất', 'Để tăng TTL cho luồng đi xa'], correct: 1, explainVi: 'Gói vào sai cổng so với đường unicast về nguồn thì bị bỏ.' },
    { q: 'IGMP chạy ở đâu?', options: ['Giữa các router trong lõi', 'Giữa máy nhận và router cuối', 'Giữa RP và nguồn phát', 'Giữa hai switch cùng VLAN'], correct: 1, explainVi: 'Giữa các router dùng PIM.' },
    { q: 'Router đầu tiên gửi gì tới RP khi nguồn bắt đầu phát?', options: ['PIM Register', 'IGMP Report', 'PIM Hello', 'PIM Prune'], correct: 0, explainVi: 'Register bọc gói multicast trong gói unicast.' },
    { q: 'SSM cần gì ở máy nhận?', options: ['IGMPv1', 'IGMPv2', 'IGMPv3', 'Địa chỉ RP'], correct: 2, explainVi: 'IGMPv3 có danh sách nguồn, nên không cần RP.' },
    { q: 'MSDP dùng để làm gì?', options: ['Chia sẻ thông tin nguồn giữa các RP', 'Mã hoá luồng multicast giữa các miền', 'Thay IGMP giữa máy nhận và router', 'Tạo VLAN riêng cho mỗi nhóm'], correct: 0, explainVi: 'Mỗi miền giữ RP riêng và dùng MSDP để biết nguồn của miền khác.' },
  ],
  's34-l3vpn': [
    { q: 'Nhãn ngoài trong L3VPN do ai cấp?', options: ['MP-BGP', 'LDP', 'OSPF', 'CE'], correct: 1, explainVi: 'Nhãn ngoài đưa gói tới PE đích. Nhãn trong do MP-BGP cấp để vào đúng VRF.' },
    { q: 'Vai trò của Route Distinguisher?', options: ['Quyết định VRF nào được nhập route VPNv4', 'Làm các prefix trùng nhau thành duy nhất', 'Mã hoá gói khi đi qua lõi MPLS', 'Chọn next hop tốt nhất cho route'], correct: 1, explainVi: 'RT mới quyết định việc nhập route.' },
    { q: 'Vì sao router P không cần bảng route khách hàng?', options: ['P chỉ chuyển theo nhãn ngoài', 'P dùng NAT để giấu mạng khách', 'P có VRF riêng cho từng khách', 'P học route khách từ router CE'], correct: 0, explainVi: 'Đây là lợi ích chính khi đặt BGP ở biên.' },
    { q: 'Sau PHP, gói L3VPN tới PE đích còn gì?', options: ['Không còn nhãn', 'Nhãn VPN', 'Hai nhãn', 'Nhãn LDP mới'], correct: 1, explainVi: 'P chỉ gỡ nhãn vận chuyển. PE dùng nhãn VPN để chọn VRF.' },
  ],
  's35-lisp': [
    { q: 'EID và RLOC khác nhau thế nào?', options: ['EID là danh tính, RLOC là vị trí', 'EID là vị trí, RLOC là danh tính', 'EID là địa chỉ MAC, RLOC là VLAN', 'EID chỉ dùng cho IPv6, RLOC cho IPv4'], correct: 0, explainVi: 'LISP tách hai vai trò mà địa chỉ IP thường gộp làm một. RLOC là địa chỉ trong underlay.' },
    { q: 'ETR đăng ký EID bằng bản tin nào?', options: ['Map-Request', 'Map-Reply', 'Map-Register', 'Join'], correct: 2, explainVi: 'Map-Register gửi tới Map-Server, UDP 4342.' },
    { q: 'Dữ liệu LISP dùng cổng nào?', options: ['UDP 4341', 'UDP 4789', 'TCP 179', 'UDP 3784'], correct: 0, explainVi: 'UDP 4342 dành cho điều khiển, UDP 4789 là VXLAN.' },
    { q: 'Router lõi có cần biết mạng EID không?', options: ['Có, phải biết mọi EID', 'Không, chỉ cần RLOC', 'Chỉ khi có dùng NAT', 'Chỉ với mạng IPv6'], correct: 1, explainVi: 'Bảng định tuyến lõi nhỏ đi nhờ vậy.' },
  ],
  's36-sd-access': [
    { q: 'Mặt phẳng điều khiển trong SD-Access là gì?', options: ['LISP', 'BGP EVPN', 'OMP', 'STP'], correct: 0, explainVi: 'Control plane node là LISP Map-Server.' },
    { q: 'SGT nằm ở đâu khi gói qua fabric?', options: ['Header VXLAN-GPO', 'Trường TTL của IP', 'MAC nguồn của khung', 'Bản ghi DNS của máy'], correct: 0, explainVi: 'Group Policy ID nằm trong header VXLAN.' },
    { q: 'SGACL thường thực thi ở đâu?', options: ['Edge nguồn', 'Edge đích', 'Catalyst Center', 'ISE'], correct: 1, explainVi: 'Tại đó biết được nhóm của cả nguồn và đích.' },
    { q: 'Phân đoạn vi mô khác phân đoạn vĩ mô thế nào?', options: ['Vi mô tách trong một VN, vĩ mô tách các VN', 'Vi mô dùng VLAN, vĩ mô dùng STP', 'Vi mô tách các VN, vĩ mô tách trong một VN', 'Vi mô chỉ cho Wi-Fi, vĩ mô cho mạng dây'], correct: 0, explainVi: 'SGT là vi mô. VN, tương ứng VRF, là vĩ mô.' },
  ],
  's37-sd-wan': [
    { q: 'vSmart làm nhiệm vụ gì?', options: ['Phát route OMP và chính sách', 'Chuyển dữ liệu của người dùng', 'Xác thực ban đầu và NAT traversal', 'Lưu log và vẽ biểu đồ'], correct: 0, explainVi: 'vBond điều phối, vManage quản lý, WAN Edge chuyển dữ liệu. vSmart là mặt phẳng điều khiển.' },
    { q: 'TLOC gồm những gì?', options: ['System IP, màu, đóng gói', 'MAC, VLAN và cổng switch', 'SGT, VNI và RLOC', 'RD, RT và nhãn VPN'], correct: 0, explainVi: 'TLOC định danh một đầu đường hầm.' },
    { q: 'SD-WAN dùng gì để đo chất lượng đường?', options: ['BFD trong đường hầm', 'STP trên cổng WAN', 'ARP tới gateway ISP', 'SNMP trap từ router'], correct: 0, explainVi: 'Kết quả dùng cho Application-Aware Routing.' },
    { q: 'Mất vSmart thì dữ liệu sao?', options: ['Dừng ngay trên mọi đường hầm', 'Vẫn chạy thêm một thời gian', 'Chuyển hết sang đi qua vBond', 'Chuyển sang định tuyến tĩnh'], correct: 1, explainVi: 'vSmart không nằm trên đường dữ liệu. Edge giữ route OMP theo graceful restart.' },
  ],
  's38-dmvpn': [
    { q: 'NHRP trong DMVPN làm gì?', options: ['Ánh xạ IP tunnel sang IP NBMA', 'Mã hoá gói đi trong đường hầm', 'Chọn hub chính khi có nhiều hub', 'Cấp địa chỉ IP cho các spoke'], correct: 0, explainVi: 'Nó giống ARP cho mạng đa truy cập không broadcast.' },
    { q: 'Lệnh nào trên hub tạo Traffic Indication?', options: ['ip nhrp redirect', 'ip nhrp shortcut', 'tunnel mode gre', 'ip nhrp map'], correct: 0, explainVi: 'Spoke dùng shortcut để cài route.' },
    { q: 'Phase 3 hơn phase 2 ở chỗ nào?', options: ['Hub được phép tóm tắt route', 'Spoke không cần dùng GRE nữa', 'Không còn cần tới NHRP', 'Mọi gói đều phải đi qua hub'], correct: 0, explainVi: 'Phase 2 buộc next hop giữ nguyên nên không tóm tắt được. Spoke vẫn nói chuyện trực tiếp với nhau.' },
    { q: 'GRE Protocol Type của NHRP là?', options: ['0x0800', '0x2001', '0x8847', '0x86DD'], correct: 1, explainVi: '0x0800 là IPv4 bên trong.' },
  ],
  's39-bfd': [
    { q: 'Thời gian phát hiện với interval 50 ms, multiplier 3 là?', options: ['50 ms', '150 ms', '3 giây', '40 giây'], correct: 1, explainVi: '3 × 50 ms.' },
    { q: 'BFD có tự tìm láng giềng không?', options: ['Có, gửi Hello multicast để tìm', 'Không, giao thức khách báo cho nó', 'Có, hỏi tên láng giềng qua DNS', 'Có, đọc thông tin từ CDP'], correct: 1, explainVi: 'OSPF, EIGRP, BGP đăng ký với BFD.' },
    { q: 'Vì sao BFD có ích khi có switch giữa hai router?', options: ['Cổng của router vẫn up khi đoạn kia đứt', 'Switch ở giữa chặn gói Hello của OSPF', 'Router không học được MAC của bên kia', 'Switch ở giữa làm giảm TTL của gói'], correct: 0, explainVi: 'Không có tín hiệu lớp 1 để báo.' },
    { q: 'BFD điều khiển một chặng dùng cổng nào?', options: ['UDP 3784', 'TCP 179', 'UDP 4789', 'IP 89'], correct: 0, explainVi: 'BFD đa chặng dùng UDP 4784.' },
  ],
  's40-voip-call': [
    { q: 'Trong cuộc gọi có tổng đài SIP proxy, âm thanh RTP thường đi thế nào?', options: ['Thẳng giữa hai điện thoại', 'Luôn đi qua tổng đài SIP', 'Qua switch đang làm root STP', 'Nằm ngay trong bản tin SIP'], correct: 0, explainVi: 'SDP cho mỗi bên biết IP và cổng của bên kia. Tổng đài chỉ xử lý báo hiệu, trừ khi được cấu hình để giữ media.' },
    { q: 'Phần nào cho biết IP, cổng nhận RTP và codec?', options: ['SDP', 'Header Via', 'RTCP', 'CSeq'], correct: 0, explainVi: 'Dòng c= chứa IP, dòng m= chứa cổng và payload type.' },
    { q: 'Thứ tự bắt tay một cuộc gọi SIP là?', options: ['INVITE, 200 OK, ACK', 'SYN, SYN-ACK, ACK', 'Discover, Offer, Ack', 'REGISTER, BYE, ACK'], correct: 0, explainVi: '100 Trying và 180 Ringing là các bản tin tạm thời xen giữa.' },
    { q: 'Băng thông IP mỗi chiều của G.711 với gói 20 ms là?', options: ['64 kbps', '80 kbps', '8 kbps', '24 kbps'], correct: 1, explainVi: '(160 + 40 byte) × 8 × 50 gói = 80 kbps. 24 kbps là của G.729.' },
    { q: 'Vì sao RTP chạy trên UDP?', options: ['Gói đến muộn không còn giá trị', 'UDP mã hoá sẵn phần âm thanh', 'TCP không chở được âm thanh', 'UDP tự chọn codec cho cuộc gọi'], correct: 0, explainVi: 'Số thứ tự và timestamp của RTP giúp phát hiện mất gói và phát đều. Gửi lại chỉ làm tăng thêm độ trễ.' },
  ],
  's41-arp-spoofing': [
    { q: 'Vì sao ARP spoofing làm được?', options: ['ARP không xác thực người gửi', 'Switch không lưu bảng MAC', 'IP nguồn trong ARP bị mã hoá', 'Gateway đã tắt trả lời ICMP'], correct: 0, explainVi: 'Máy nhận tin mọi ARP Reply, kể cả khi không hỏi.' },
    { q: 'Sau khi bị đầu độc, khung PC gửi ra Internet có gì sai?', options: ['IP đích', 'MAC đích', 'TTL', 'Checksum'], correct: 1, explainVi: 'IP đích vẫn đúng. MAC đích là MAC của kẻ tấn công vì PC tra ARP cache sai.' },
    { q: 'DAI dựa vào bảng nào để kiểm gói ARP?', options: ['Bảng định tuyến', 'Bảng dịch NAT', 'Bảng DHCP snooping', 'Bảng MAC của switch'], correct: 2, explainVi: 'DAI so IP–MAC trong gói ARP với binding do DHCP snooping ghi lại.' },
    { q: 'Dấu hiệu ARP spoofing khi xem `arp -a` trên PC?', options: ['Bảng ARP không có dòng nào', 'Gateway và một máy khác có cùng MAC', 'MAC của gateway là ff:ff:ff:ff:ff:ff', 'IP của gateway bị đổi sang số khác'], correct: 1, explainVi: 'Hai IP khác nhau cùng trỏ về một MAC là dấu hiệu điển hình.' },
  ],
  's42-dhcp-rogue': [
    { q: 'DHCP server giả cấp thông số nào để nghe lén?', options: ['Subnet mask và lease time', 'Default gateway và DNS', 'Tên miền và múi giờ', 'Địa chỉ IP và hostname'], correct: 1, explainVi: 'Gateway giả cho nghe lén gói; DNS giả cho dẫn tới trang giả.' },
    { q: 'Client thường nhận OFFER nào?', options: ['OFFER đến trước', 'OFFER có IP lớn nhất', 'OFFER của server có MAC nhỏ nhất', 'OFFER cuối cùng'], correct: 0, explainVi: 'Client không kiểm được server thật hay giả, nên nhận OFFER đầu tiên.' },
    { q: 'Trên cổng untrusted, DHCP snooping loại gói nào?', options: ['DISCOVER và REQUEST', 'RELEASE và INFORM', 'OFFER và ACK', 'Mọi gói UDP'], correct: 2, explainVi: 'Gói của server chỉ được đi vào từ cổng trusted.' },
    { q: 'Cổng nào nên đặt `ip dhcp snooping trust`?', options: ['Mọi cổng nối máy người dùng', 'Cổng uplink hướng tới DHCP server', 'Cổng đang shutdown, chưa dùng tới', 'Không cổng nào cần lệnh này'], correct: 1, explainVi: 'Chỉ hướng có DHCP server hợp lệ mới được tin.' },
  ],
  's43-mac-flooding': [
    { q: 'Khi bảng MAC đầy, switch xử lý khung unicast có MAC đích chưa biết thế nào?', options: ['Bỏ khung và ghi log', 'Flood ra mọi cổng trong VLAN', 'Gửi khung về root bridge', 'Gửi ICMP báo lỗi về máy gửi'], correct: 1, explainVi: 'Unknown unicast được flood giống broadcast.' },
    { q: 'Mục tiêu của MAC flooding là gì?', options: ['Chiếm vai trò root bridge của STP', 'Nghe lén lưu lượng của máy khác', 'Chiếm địa chỉ IP của gateway', 'Làm trunk giữa hai switch bị tắt'], correct: 1, explainVi: 'Switch flood khung nên cổng của kẻ tấn công cũng nhận bản sao.' },
    { q: 'Tính năng nào giới hạn số MAC trên một cổng?', options: ['Port security', 'PortFast', 'UDLD', 'Storm control'], correct: 0, explainVi: '`switchport port-security maximum N`.' },
    { q: 'Với violation shutdown, cổng vi phạm vào trạng thái nào?', options: ['blocking', 'err-disabled', 'listening', 'trunking'], correct: 1, explainVi: 'Cổng bị err-disabled, cần `shutdown` rồi `no shutdown` hoặc errdisable recovery.' },
  ],
  's44-syn-flood': [
    { q: 'SYN flood làm cạn tài nguyên nào của server?', options: ['Dung lượng đĩa ghi log', 'Hàng đợi kết nối nửa mở', 'Bảng ARP của server', 'Bảng định tuyến của server'], correct: 1, explainVi: 'Mỗi SYN chiếm một dòng nửa mở chờ ACK.' },
    { q: 'Vì sao kẻ tấn công giả IP nguồn?', options: ['Để nhận SYN-ACK nhanh hơn', 'Để khó bị truy vết', 'Để đi qua được NAT', 'Để tăng MSS của kết nối'], correct: 1, explainVi: 'SYN-ACK đi tới IP giả; kẻ tấn công không cần trả lời.' },
    { q: 'SYN cookies hoạt động thế nào?', options: ['Chặn SYN theo quốc gia của IP nguồn', 'Không lưu trạng thái khi mới nhận SYN', 'Mã hoá dữ liệu trong gói SYN đầu tiên', 'Tăng thời gian chờ ACK từ client'], correct: 1, explainVi: 'Thông tin kết nối được mã hoá vào số thứ tự của SYN-ACK. Server chỉ cấp tài nguyên khi ACK hợp lệ quay về.' },
    { q: 'Biện pháp nào của nhà mạng chặn gói giả IP nguồn?', options: ['uRPF', 'PortFast', 'HSRP', 'DHCP relay'], correct: 0, explainVi: 'uRPF loại gói có IP nguồn không thể đến từ cổng đó. Khuyến nghị lọc nguồn này nằm trong BCP 38.' },
  ],
  's45-dns-spoofing': [
    { q: 'Client so những gì để chấp nhận một câu trả lời DNS thường?', options: ['Chữ ký số và chứng chỉ của server', 'Transaction ID, cổng và IP nguồn', 'MAC nguồn và VLAN của gói', 'TTL của gói IP và độ dài bản tin'], correct: 1, explainVi: 'DNS thường không có xác thực mật mã.' },
    { q: 'Vì sao kẻ tấn công đặt TTL bản ghi giả rất dài?', options: ['Để gói trả lời đi được xa hơn', 'Để bản ghi giả nằm lâu trong cache', 'Để gói trả lời vượt qua firewall', 'Để tránh bị phân mảnh trên đường'], correct: 1, explainVi: 'TTL của bản ghi DNS là thời gian lưu cache.' },
    { q: 'Cơ chế nào kiểm chữ ký số của bản ghi DNS?', options: ['DNSSEC', 'DHCP snooping', 'NAT', 'SNMPv3'], correct: 0, explainVi: 'DNSSEC cho resolver kiểm tra bản ghi có đúng do chủ tên miền ký.' },
    { q: 'Điều gì giúp người dùng phát hiện trang giả dù DNS đã bị giả?', options: ['Tốc độ tải trang chậm hẳn', 'Cảnh báo chứng chỉ HTTPS', 'Biểu tượng Wi-Fi đổi màu', 'Số hop traceroute tăng lên'], correct: 1, explainVi: 'Trang giả không có khoá riêng của chứng chỉ thật.' },
  ],
  's46-vlan-hopping': [
    { q: 'Điều kiện để double tagging thành công?', options: ['Kẻ tấn công ở đúng native VLAN', 'Kẻ tấn công có quyền admin switch', 'Trunk dùng ISL thay cho 802.1Q', 'STP bị tắt trên cổng trunk'], correct: 0, explainVi: 'Nhãn ngoài phải là native VLAN để SW1 gỡ mà không thêm nhãn mới.' },
    { q: 'Switch đầu tiên làm gì với khung hai nhãn?', options: ['Gỡ nhãn ngoài, giữ nhãn trong', 'Gỡ cả hai nhãn rồi chuyển', 'Loại khung vì có hai nhãn', 'Giữ nhãn ngoài, gỡ nhãn trong'], correct: 0, explainVi: 'Khung native VLAN đi lên trunk không nhãn, nên nhãn trong lộ ra.' },
    { q: 'Double tagging có nhận được gói trả lời không?', options: ['Có, như mọi gói bình thường', 'Không, chỉ đi một chiều', 'Có, nếu dùng TCP', 'Có, nếu cùng subnet'], correct: 1, explainVi: 'Chiều về không có nhãn kép nên ở lại VLAN đích.' },
    { q: 'Lệnh nào chặn switch spoofing qua DTP trên cổng người dùng?', options: ['switchport nonegotiate', 'spanning-tree bpduguard enable', 'ip dhcp snooping', 'storm-control broadcast'], correct: 0, explainVi: 'Đặt `switchport mode access` và `switchport nonegotiate` để cổng không tự thành trunk.' },
  ],
  's47-tls-handshake': [
    { q: 'Trong TLS 1.3, phần nào của bắt tay đi dạng rõ?', options: ['ClientHello và ServerHello', 'Chứng chỉ và CertificateVerify', 'Hai bản tin Finished', 'Yêu cầu và trả lời HTTP'], correct: 0, explainVi: 'Hai gói Hello phải đi rõ để trao khoá. Từ sau ServerHello mọi thứ đều mã hoá.' },
    { q: 'Vì sao firewall lọc được trang HTTPS theo tên miền mà không giải mã?', options: ['Đọc cookie của trình duyệt', 'Đọc SNI trong ClientHello', 'Đọc đường dẫn URL trong gói', 'Đọc chứng chỉ đã mã hoá'], correct: 1, explainVi: 'SNI nằm trong ClientHello dạng rõ.' },
    { q: 'Forward secrecy nghĩa là gì?', options: ['Khoá riêng lộ thì phiên cũ vẫn an toàn', 'Chứng chỉ không bao giờ bị hết hạn', 'Client không cần kiểm chứng chỉ server', 'Dữ liệu được nén trước khi mã hoá'], correct: 0, explainVi: 'Khoá phiên sinh từ khoá Diffie-Hellman tạm, dùng xong là bỏ.' },
    { q: 'Điều gì ngăn kẻ tấn công dùng bản sao chứng chỉ thật?', options: ['Chứng chỉ thật được giữ bí mật', 'Kẻ đó không có khoá riêng', 'Chứng chỉ gắn với địa chỉ MAC', 'TLS kiểm địa chỉ IP của server'], correct: 1, explainVi: 'Chứng chỉ là công khai. Chỉ chủ thật mới có khoá riêng tương ứng. Khoá riêng dùng để ký CertificateVerify.' },
  ],
  's48-ipsec-ikev2': [
    { q: 'IKEv2 cần mấy bản tin để dựng xong đường hầm đầu tiên?', options: ['2', '4', '6', '9'], correct: 1, explainVi: 'Hai gói IKE_SA_INIT và hai gói IKE_AUTH.' },
    { q: 'IKE dùng cổng nào khi không có NAT?', options: ['TCP 443', 'UDP 500', 'UDP 1812', 'TCP 179'], correct: 1, explainVi: 'UDP 500. Có NAT thì chuyển sang UDP 4500 (NAT-T).' },
    { q: 'Hai đầu không có bộ thuật toán nào chung thì lỗi gì?', options: ['NO_PROPOSAL_CHOSEN', 'AUTHENTICATION_FAILED', 'TS_UNACCEPTABLE', 'TTL exceeded'], correct: 0, explainVi: 'Lỗi xảy ra ngay ở IKE_SA_INIT.' },
    { q: 'Trong ESP tunnel mode, IP nào hiện ra trên Internet?', options: ['IP nội bộ của hai PC', 'IP công khai của hai router', 'IP loopback của hai router', 'Không có IP nào hiện ra'], correct: 1, explainVi: 'Gói IP gốc nằm trong phần đã mã hoá.' },
  ],
  's49-dot1x-radius': [
    { q: 'Trong 802.1X, switch đóng vai gì?', options: ['Supplicant', 'Authenticator', 'Authentication server', 'Certificate authority'], correct: 1, explainVi: 'Switch chuyển tiếp EAP giữa máy trạm và RADIUS, rồi mở hoặc đóng cổng.' },
    { q: 'Trước khi xác thực xong, cổng cho loại khung nào đi qua?', options: ['Mọi khung', 'Chỉ EAPOL', 'Chỉ DHCP', 'Chỉ ARP'], correct: 1, explainVi: 'Cổng Unauthorized chỉ nhận EAPOL (EtherType 0x888e).' },
    { q: 'RADIUS gán VLAN cho người dùng bằng cách nào?', options: ['Gửi lệnh CLI tới switch qua SSH', 'Bằng thuộc tính trong Access-Accept', 'Bằng một option trong gói DHCP', 'Đổi cơ sở dữ liệu VLAN qua VTP'], correct: 1, explainVi: 'Kèm Tunnel-Type = VLAN và Tunnel-Medium-Type = 802. Thuộc tính chính là Tunnel-Private-Group-ID.' },
    { q: 'Máy in không có supplicant thì dùng cách nào?', options: ['MAB', 'PEAP', 'EAP-TLS', 'EAP-FAST'], correct: 0, explainVi: 'MAC Authentication Bypass yếu hơn vì MAC giả được, nên thường gán vào VLAN hạn chế. MAB dùng địa chỉ MAC làm danh tính.' },
  ],
  's50-wifi-association': [
    { q: 'Thứ tự đúng khi máy trạm vào một mạng Wi-Fi mở?', options: ['Association → Authentication → Probe', 'Probe → Authentication → Association', 'Authentication → Probe → Association', 'DHCP → Probe → Association'], correct: 1, explainVi: 'Tìm mạng (Beacon/Probe), xác thực Open System, rồi Association. Sau đó mới gửi dữ liệu như DHCP.' },
    { q: 'Khung Data có ToDS = 1 (máy trạm gửi ra mạng dây). Địa chỉ 3 là gì?', options: ['BSSID của AP đang kết nối', 'MAC của máy gửi trên sóng', 'MAC đích cuối trên mạng dây', 'Địa chỉ broadcast của mạng dây'], correct: 2, explainVi: 'Địa chỉ 1 = AP nhận trên sóng, 2 = máy gửi, 3 = đích thật mà AP sẽ dùng làm MAC đích Ethernet.' },
    { q: 'AP chuyển khung DHCP của laptop sang Ethernet. MAC nguồn của khung Ethernet là gì?', options: ['MAC của AP', 'MAC của laptop', 'BSSID', 'MAC của gateway'], correct: 1, explainVi: 'AP làm cầu nối nên giữ MAC laptop làm MAC nguồn, giống switch.' },
    { q: 'Ẩn SSID có giấu được tên mạng không?', options: ['Có, không máy nào thấy tên', 'Không, tên vẫn lộ trong Probe', 'Có, miễn là có bật WPA2', 'Có, nhưng chỉ với điện thoại'], correct: 1, explainVi: 'Ẩn SSID chỉ bỏ tên khỏi Beacon. Đây không phải biện pháp bảo mật. Máy đã biết mạng sẽ gửi tên trong Probe Request.' },
  ],
  's51-wpa2-4way': [
    { q: 'Trong WPA2-PSK, mật khẩu Wi-Fi được gửi đi ở bản tin nào?', options: ['Bản tin 1', 'Bản tin 2', 'Association Request', 'Không bản tin nào'], correct: 3, explainVi: 'Hai bên tự tính PMK từ mật khẩu và SSID. Trên sóng chỉ có nonce và MIC.' },
    { q: 'PTK được tính từ những gì?', options: ['Mật khẩu Wi-Fi và tên SSID', 'PMK, hai nonce và MAC hai bên', 'GTK, SSID và số kênh đang dùng', 'Chứng chỉ của AP và của máy'], correct: 1, explainVi: 'Hai nonce đổi mỗi lần kết nối nên PTK mỗi lần một khác.' },
    { q: 'GTK dùng để làm gì?', options: ['Mã hoá khung unicast của một máy', 'Mã hoá broadcast và multicast', 'Tính MIC cho bản tin thứ hai', 'Sinh ra PMK từ mật khẩu'], correct: 1, explainVi: 'Mọi máy cùng nhận một broadcast nên phải dùng chung khoá nhóm GTK. AP gửi GTK trong bản tin 3.' },
    { q: 'Vì sao WPA3-Personal chống được dò mật khẩu ngoại tuyến?', options: ['Mật khẩu bắt buộc phải dài hơn 20 ký tự', 'Mỗi lần đoán phải trao đổi với AP', 'Người dùng không cần mật khẩu nữa', 'Toàn bộ header 802.11 được mã hoá'], correct: 1, explainVi: 'Bắt được gói SAE không đủ để thử mật khẩu ở nhà; mỗi lần thử phải nói chuyện với AP.' },
  ],
  's52-capwap-join': [
    { q: 'CAPWAP dùng cổng nào?', options: ['TCP 5246 và 5247', 'UDP 5246 và 5247', 'UDP 1812 và 1813', 'TCP 443 và 8443'], correct: 1, explainVi: 'Bản tin điều khiển được mã hoá DTLS; dữ liệu mặc định không mã hoá (có thể bật DTLS). Cổng 5246 cho điều khiển, 5247 cho dữ liệu.' },
    { q: 'WLC ở khác subnet. Cách phổ biến để AP biết IP của WLC?', options: ['DHCP option 43', 'DHCP option 3', 'DHCP option 82', 'DHCP option 66'], correct: 0, explainVi: 'Option 43 dạng TLV type 0xF1 chứa danh sách IP WLC. Cách khác: DNS CISCO-CAPWAP-CONTROLLER.' },
    { q: 'Với Split MAC, việc nào do WLC làm?', options: ['Phát Beacon định kỳ', 'Gửi ACK cho từng khung', 'Xác thực và Association', 'Mã hoá khung trên sóng'], correct: 2, explainVi: 'Việc thời gian thực ở AP; việc quản lý (association, xác thực, roaming, RRM) ở WLC.' },
    { q: 'Ở chế độ FlexConnect local switching, dữ liệu của người dùng ra mạng dây ở đâu?', options: ['Tại WLC', 'Ngay tại AP', 'Tại RADIUS', 'Tại DHCP server'], correct: 1, explainVi: 'Hợp với chi nhánh xa: không phải kéo mọi dữ liệu về WLC trung tâm. AP đưa dữ liệu vào VLAN tại chỗ.' },
  ],
  's53-ntp': [
    { q: 'NTP chạy trên giao thức và cổng nào?', options: ['TCP 123', 'UDP 123', 'UDP 514', 'UDP 161'], correct: 1, explainVi: 'Cả client và server đều dùng UDP 123.' },
    { q: 'T1 = 10,0; T2 = 13,1; T3 = 13,2; T4 = 10,3 (giây). Offset là bao nhiêu?', options: ['+3,0 s', '+3,1 s', '+0,2 s', '−3,0 s'], correct: 0, explainVi: '((13,1 − 10,0) + (13,2 − 10,3)) / 2 = (3,1 + 2,9) / 2 = 3,0 s: client chậm 3 giây.' },
    { q: 'Router đồng bộ theo server stratum 2 thì nó là stratum mấy?', options: ['1', '2', '3', '16'], correct: 2, explainVi: 'Mỗi tầng cộng 1. Stratum 16 nghĩa là chưa đồng bộ.' },
    { q: 'Dấu * trước giờ trong log Cisco nghĩa là gì?', options: ['Log thuộc mức nghiêm trọng', 'Giờ chưa được đồng bộ', 'Log đã gửi tới syslog', 'Log bị lặp nhiều lần'], correct: 1, explainVi: 'Đồng bộ NTP xong thì dấu * mất.' },
  ],
  's54-syslog': [
    { q: 'Facility local7 (23), severity 4. PRI là bao nhiêu?', options: ['27', '188', '187', '92'], correct: 1, explainVi: 'PRI = 23 × 8 + 4 = 188.' },
    { q: '`logging trap notifications` (mức 5) gửi những log nào?', options: ['Chỉ mức 5', 'Mức 0 tới 5', 'Mức 5 tới 7', 'Mọi mức'], correct: 1, explainVi: 'Số càng nhỏ càng nặng; chọn mức N là gửi mọi log từ 0 tới N.' },
    { q: 'Trong %LINK-3-UPDOWN, số 3 là gì?', options: ['Số cổng', 'Severity', 'Facility', 'Số lần lặp'], correct: 1, explainVi: 'Dạng %FACILITY-SEVERITY-MNEMONIC. Mức 3 là Error.' },
    { q: 'Syslog truyền thống dùng gì?', options: ['TCP 514, có mã hoá', 'UDP 514, không mã hoá', 'UDP 162, không mã hoá', 'TCP 49, có mã hoá'], correct: 1, explainVi: 'Cần tin cậy và bảo mật thì dùng Syslog qua TLS (TCP 6514). UDP không có xác nhận nên log có thể mất.' },
  ],
  's55-snmp': [
    { q: 'NMS hỏi agent ở cổng nào, Trap gửi tới cổng nào?', options: ['161 và 162', '162 và 161', '514 và 161', '123 và 162'], correct: 0, explainVi: 'Agent nghe UDP 161; NMS nhận Trap ở UDP 162.' },
    { q: 'SNMP v2c xác thực bằng gì?', options: ['User và mật khẩu đã băm', 'Chuỗi community gửi dạng rõ', 'Chứng chỉ do CA nội bộ cấp', 'Khoá chung mã hoá toàn bộ gói'], correct: 1, explainVi: 'Ai bắt được gói là có community. Mạng thật dùng SNMPv3 authPriv.' },
    { q: 'ifInOctets tăng 750 000 000 trong 60 giây. Băng thông vào?', options: ['12,5 Mbit/s', '100 Mbit/s', '750 Mbit/s', '6 Mbit/s'], correct: 1, explainVi: '750 000 000 × 8 / 60 = 100 000 000 bit/s.' },
    { q: 'Khác nhau giữa Trap và Inform?', options: ['Trap được xác nhận, Inform thì không', 'Inform được xác nhận, Trap thì không', 'Inform dùng TCP, Trap dùng UDP', 'Trap chỉ có ở SNMPv3'], correct: 1, explainVi: 'Trap gửi rồi thôi, có thể mất. Inform chờ xác nhận và gửi lại.' },
  ],
  's56-telnet-ssh': [
    { q: 'Vì sao Telnet nguy hiểm?', options: ['Chạy chậm hơn SSH nhiều lần', 'Gửi cả mật khẩu ở dạng rõ', 'Dùng UDP nên hay mất gói', 'Không hỏi mật khẩu khi vào'], correct: 1, explainVi: 'Người nghe lén ghép các gói lại là ra mật khẩu.' },
    { q: 'Lệnh nào cần trước khi `crypto key generate rsa` chạy được?', options: ['ip domain-name', 'ip routing', 'no shutdown', 'service password-encryption'], correct: 0, explainVi: 'Khoá RSA đặt tên theo hostname và domain-name.' },
    { q: 'Lệnh nào chỉ cho SSH vào line vty?', options: ['transport input ssh', 'login local', 'ip ssh version 2', 'access-class 10 in'], correct: 0, explainVi: '`transport input ssh` chặn Telnet. `ip ssh version 2` chỉ tắt SSH v1.' },
    { q: 'Trong phiên SSH, người nghe lén còn đọc được gì?', options: ['Mật khẩu lúc người dùng đăng nhập', 'Các lệnh đã gõ và kết quả trả về', 'Phiên bản và danh sách thuật toán', 'Không gì cả, kể cả địa chỉ IP'], correct: 2, explainVi: 'Trước NEWKEYS chưa có mã hoá. Sau đó chỉ thấy IP, cổng và độ dài gói.' },
  ],
  's57-tacacs-aaa': [
    { q: 'TACACS+ dùng gì để vận chuyển?', options: ['UDP 1812', 'TCP 49', 'UDP 49', 'TCP 22'], correct: 1, explainVi: 'RADIUS mới dùng UDP 1812/1813.' },
    { q: 'Điểm TACACS+ hơn RADIUS khi quản trị thiết bị?', options: ['Chạy nhanh hơn vì dùng UDP', 'Cấp quyền được cho từng lệnh', 'Không cần máy chủ riêng', 'Dùng được cho 802.1X trên switch'], correct: 1, explainVi: 'TACACS+ tách xác thực, cấp quyền, ghi nhật ký; RADIUS gộp hai việc đầu. TACACS+ cũng mã hoá cả thân gói.' },
    { q: '`aaa authentication login default group tacacs+ local`. Máy chủ trả FAIL. Router làm gì?', options: ['Thử tài khoản local', 'Từ chối đăng nhập', 'Cho vào với quyền thấp', 'Thử lại TACACS+'], correct: 1, explainVi: 'Chỉ khi máy chủ không trả lời mới chuyển sang local.' },
    { q: 'Ba chữ A của AAA là gì?', options: ['Access, Authorization, Accounting', 'Authentication, Authorization, Accounting', 'Authentication, Authorization, Auditing', 'Authentication, Access, Accounting'], correct: 1, explainVi: 'Ai bạn là, bạn được làm gì, bạn đã làm gì.' },
  ],
  's58-etherchannel-lacp': [
    { q: 'Cặp chế độ nào KHÔNG tạo được EtherChannel LACP?', options: ['active – active', 'active – passive', 'passive – passive', 'Cả ba đều được'], correct: 2, explainVi: 'Passive chỉ trả lời; hai bên cùng chờ thì không ai gửi LACPDU.' },
    { q: 'LACPDU gửi tới MAC nào?', options: ['ff:ff:ff:ff:ff:ff', '01:80:c2:00:00:02', '01:00:0c:cc:cc:cc', 'MAC của switch bên kia'], correct: 1, explainVi: 'Địa chỉ Slow Protocols, EtherType 0x8809; switch không chuyển tiếp khung này.' },
    { q: 'Po1 gồm 4 dây 1 Gbit/s. Một luồng TCP duy nhất chạy tối đa bao nhiêu?', options: ['4 Gbit/s', '2 Gbit/s', '1 Gbit/s', '250 Mbit/s'], correct: 2, explainVi: 'Một luồng luôn băm ra cùng một dây để giữ thứ tự gói.' },
    { q: 'Vì sao STP không chặn dây thứ hai trong EtherChannel?', options: ['STP tự tắt khi có LACP', 'STP chỉ thấy một cổng logic', 'Hai dây nằm ở hai VLAN khác nhau', 'LACP chặn thay cho STP'], correct: 1, explainVi: 'Các dây thành viên gộp thành một cổng nên không còn vòng lặp. Cổng logic đó là Port-channel.' },
  ],
  's59-cdp-lldp': [
    { q: 'Trong `show cdp neighbors`, cột Port ID là gì?', options: ['Cổng trên thiết bị của mình', 'Cổng ở thiết bị hàng xóm', 'Số VLAN của cổng đó', 'Số TLV trong bản tin'], correct: 1, explainVi: 'Local Intrfce là cổng của mình, Port ID là cổng của bên kia.' },
    { q: 'Thiết bị hãng khác không hiện trong `show cdp neighbors`. Cần làm gì?', options: ['Bật `lldp run`', 'Đổi cáp', 'Bật `cdp run`', 'Đặt IP cho cổng'], correct: 0, explainVi: 'CDP là của Cisco; hãng khác dùng LLDP, Cisco thường tắt LLDP mặc định.' },
    { q: 'LLDP dùng EtherType nào?', options: ['0x0800', '0x8809', '0x88cc', '0x2000'], correct: 2, explainVi: '0x2000 là PID của CDP trong SNAP, 0x8809 là LACP.' },
    { q: 'Vì sao nên tắt CDP ở cổng ra Internet?', options: ['Tốn nhiều băng thông của đường WAN', 'Lộ phiên bản IOS và IP quản trị', 'Gây vòng lặp lớp 2 với nhà mạng', 'Làm chậm việc hội tụ định tuyến'], correct: 1, explainVi: 'Kẻ tấn công dùng phiên bản IOS để tra lỗ hổng. Dùng `no cdp enable` trên cổng đó.' },
  ],
  's60-longest-match-floating': [
    { q: 'Bảng có 10.0.0.0/8, 10.1.0.0/16, 10.1.1.0/24. Gói tới 10.1.2.5 dùng tuyến nào?', options: ['10.0.0.0/8', '10.1.0.0/16', '10.1.1.0/24', 'Tuyến mặc định'], correct: 1, explainVi: '10.1.2.5 không thuộc 10.1.1.0/24; tuyến dài nhất còn khớp là /16.' },
    { q: '`ip route 10.1.5.0 255.255.255.0 172.16.4.2 200`: số 200 là gì?', options: ['Metric của tuyến tĩnh', 'Administrative Distance', 'Số VLAN của cổng ra', 'Thời gian chờ tính bằng giây'], correct: 1, explainVi: 'AD 200 lớn hơn AD tuyến chính nên chỉ vào bảng khi tuyến chính mất.' },
    { q: 'Floating route làm dự phòng cho tuyến OSPF (AD 110). AD tối thiểu nên đặt?', options: ['1', '90', '110', '111'], correct: 3, explainVi: 'AD phải lớn hơn tuyến cần dự phòng.' },
    { q: 'Cổng ra vẫn up nhưng router bên kia hỏng. Floating route có tự chuyển không?', options: ['Có, chuyển ngay lập tức', 'Không, phải thêm IP SLA', 'Có, sau khoảng 3 phút', 'Có, nếu đang chạy OSPF'], correct: 1, explainVi: 'Tuyến tĩnh chỉ bị gỡ khi cổng ra down hoặc next hop không còn trong bảng định tuyến. IP SLA kết hợp với track sẽ gỡ tuyến khi bên kia hỏng.' },
  ],
  's61-tcp-reliability': [
    { q: 'Client đã nhận byte 1–1000 và 2001–3000. ACK gửi đi là bao nhiêu?', options: ['1001', '2001', '3001', '1000'], correct: 0, explainVi: 'ACK là tích luỹ: byte kế tiếp còn thiếu là 1001.' },
    { q: 'Điều gì kích hoạt Fast Retransmit?', options: ['1 ACK trùng', '3 ACK trùng', 'Window = 0', 'Nhận FIN'], correct: 1, explainVi: 'Ba ACK trùng cho thấy gói sau đã tới nhưng một gói bị mất.' },
    { q: 'Client gửi ACK với Window = 0 nghĩa là gì?', options: ['Đóng kết nối vì đã nhận đủ dữ liệu', 'Tạm dừng gửi vì bộ đệm nhận đầy', 'Giảm tốc vì mạng đang bị nghẽn', 'Gửi lại vì gói vừa rồi bị lỗi'], correct: 1, explainVi: 'Đây là kiểm soát luồng do bên nhận quyết định.' },
    { q: 'FIN có chiếm một số thứ tự không?', options: ['Có, giống SYN', 'Không', 'Chỉ khi có dữ liệu', 'Chỉ ở phía client'], correct: 0, explainVi: 'Vì vậy ACK cho FIN bằng seq của FIN cộng 1.' },
  ],
  's62-gre-tunnel': [
    { q: 'GRE dùng IP protocol số mấy?', options: ['17', '47', '50', '112'], correct: 1, explainVi: '50 là ESP (IPsec), 112 là VRRP.' },
    { q: 'GRE thêm bao nhiêu byte vào mỗi gói (không có key)?', options: ['4', '20', '24', '58'], correct: 2, explainVi: '20 byte IP ngoài + 4 byte GRE. Vì thế đặt ip mtu 1476.' },
    { q: 'GRE có mã hoá dữ liệu không?', options: ['Có, mặc định dùng AES', 'Không, phải nhờ tới IPsec', 'Có, nhưng chỉ phần IP bên trong', 'Có, nếu đặt tunnel key'], correct: 1, explainVi: 'Tunnel key chỉ để phân biệt đường hầm, không phải khoá mã hoá.' },
    { q: 'Lợi ích của GRE so với IPsec thuần (policy-based)?', options: ['Mã hoá mạnh hơn IPsec thuần', 'Chở được multicast cho OSPF', 'Không cần IP công cộng ở hai đầu', 'Luôn có độ trễ thấp hơn'], correct: 1, explainVi: 'GRE tạo một cổng ảo nên giao thức định tuyến chạy qua như một dây thật. EIGRP cũng chạy qua được nhờ multicast.' },
  ],
  's63-vrrp': [
    { q: 'MAC ảo của VRRP nhóm 5?', options: ['00:00:0c:07:ac:05', '00:00:5e:00:01:05', '01:00:5e:00:00:12', '00:00:5e:00:02:05'], correct: 1, explainVi: '00:00:0c:07:ac:XX là của HSRP.' },
    { q: 'VRRP Advertisement gửi tới đâu?', options: ['224.0.0.2, UDP 1985', '224.0.0.18, IP protocol 112', '224.0.0.102, UDP 1985', '224.0.0.5, IP protocol 89'], correct: 1, explainVi: 'HSRP mới dùng 224.0.0.2, UDP 1985.' },
    { q: 'Preempt trong VRRP mặc định thế nào?', options: ['Bật', 'Tắt', 'Chỉ bật trên Master', 'Không có preempt'], correct: 0, explainVi: 'Ngược với HSRP, nơi phải gõ preempt.' },
    { q: 'Backup priority 100, interval 1 s. Master Down Interval?', options: ['3,000 s', '3,609 s', '10,00 s', '1,609 s'], correct: 1, explainVi: '3 × 1 + (256 − 100)/256 ≈ 3,609 s.' },
  ],
  's64-static-nat': [
    { q: 'Khách ngoài Internet gọi vào IP public có NAT tĩnh. Router đổi địa chỉ nào của gói đi vào?', options: ['IP nguồn', 'IP đích', 'Cả hai', 'Không đổi'], correct: 1, explainVi: 'Chiều vào đổi đích từ inside global về inside local; chiều ra đổi nguồn.' },
    { q: 'NAT tĩnh khác PAT ở điểm nào?', options: ['NAT tĩnh mã hoá gói, PAT thì không', 'PAT không đổi IP, chỉ đổi số cổng', 'NAT tĩnh chỉ dùng được cho mạng IPv6', 'NAT tĩnh cho bên ngoài chủ động gọi vào'], correct: 3, explainVi: 'PAT chỉ tạo dòng khi máy bên trong gửi ra trước. Dòng NAT tĩnh thì luôn có sẵn.' },
    { q: 'Lệnh nào mở cổng 8080 bên ngoài về cổng 80 của 192.168.10.90?', options: ['ip nat inside source static tcp 192.168.10.90 80 203.0.113.1 8080', 'ip nat inside source static tcp 203.0.113.1 8080 192.168.10.90 80', 'ip nat outside source static 192.168.10.90 8080', 'access-list 1 permit 192.168.10.90 eq 8080'], correct: 0, explainVi: 'Thứ tự: inside local và cổng của nó, rồi tới inside global và cổng của nó.' },
    { q: 'Port forwarding đã đúng, SYN vào tới server nhưng khách không nhận được trả lời. Kiểm gì trước?', options: ['Độ dài cáp nối tới server', 'Phiên bản HTTP của server', 'Default gateway của server', 'Tên miền của trang web đó'], correct: 2, explainVi: 'Thiếu gateway thì server không gửi được gói về cho IP ở mạng khác.' },
  ],
  's65-stateful-firewall': [
    { q: 'Firewall có trạng thái ghi nhớ một kết nối TCP bằng gì?', options: ['Địa chỉ MAC của hai đầu kết nối', 'Tên miền và chứng chỉ của server', 'Chỉ riêng số thứ tự của gói TCP', 'IP và cổng hai đầu cùng giao thức'], correct: 3, explainVi: 'Đó là bộ 5 thông tin (5-tuple). Ngoài ra còn kiểm cờ và số thứ tự.' },
    { q: 'Chính sách outside → inside cấm hết. Trả lời của web vẫn vào được vì?', options: ['Cổng 443 luôn được mở sẵn', 'Gói khớp phiên đã có trong bảng', 'PC đã gửi yêu cầu mở cổng', 'Firewall chỉ chặn các gói UDP'], correct: 1, explainVi: 'Bảng phiên được tra trước chính sách.' },
    { q: 'ACL \'permit tcp any any established\' cho qua gói nào?', options: ['Gói có cờ ACK hoặc RST', 'Gói thuộc phiên đang mở', 'Mọi gói SYN', 'Chỉ gói mã hoá'], correct: 0, explainVi: 'Nó chỉ nhìn cờ nên bị gói ACK giả lừa được.' },
    { q: 'Chiều đi qua firewall A, chiều về qua firewall B. Điều gì xảy ra?', options: ['Tốc độ nhanh gấp đôi vì có hai đường', 'Không ảnh hưởng gì tới kết nối', 'B bỏ gói vì không có phiên', 'B chuyển gói sang cho A xử lý'], correct: 2, explainVi: 'Định tuyến lệch làm hỏng kiểm tra trạng thái, trừ khi hai firewall đồng bộ phiên.' },
  ],
  's66-netflow': [
    { q: 'Một luồng NetFlow truyền thống được nhận diện bằng 7 trường. Trường nào KHÔNG nằm trong đó?', options: ['Cổng nguồn', 'ToS', 'Số thứ tự TCP', 'Cổng vào của router'], correct: 2, explainVi: 'Bảy trường: IP nguồn, IP đích, cổng nguồn, cổng đích, giao thức, ToS, interface vào.' },
    { q: 'SNMP báo cổng WAN đầy 90%. Muốn biết máy nào gây ra thì dùng?', options: ['NetFlow', 'Syslog', 'CDP', 'NTP'], correct: 0, explainVi: 'SNMP đếm tổng số byte theo cổng, NetFlow tách theo từng cặp nói chuyện.' },
    { q: 'Vì sao nên giảm active timeout từ 30 phút xuống 60 giây?', options: ['Để tiết kiệm băng thông đường WAN', 'Để luồng dài sớm hiện lên biểu đồ', 'Để mã hoá dữ liệu NetFlow gửi đi', 'Để bỏ qua những luồng dùng UDP'], correct: 1, explainVi: 'Luồng dài chỉ được xuất khi hết active timeout. Số liệu cũng rơi đúng thời điểm hơn.' },
    { q: 'Trong NetFlow v9, template dùng để làm gì?', options: ['Mã hoá dữ liệu trước khi gửi đi', 'Chọn collector sẽ nhận dữ liệu', 'Nén nhiều gói thành một gói nhỏ hơn', 'Mô tả bản ghi gồm những trường nào'], correct: 3, explainVi: 'Collector chưa có template thì chưa đọc được Data FlowSet.' },
  ],
  's67-igmp-snooping': [
    { q: 'Switch tắt IGMP snooping nhận khung multicast sẽ làm gì?', options: ['Bỏ khung vì không biết cổng đích', 'Đẩy ra mọi cổng khác trong VLAN', 'Chỉ gửi tới cổng nối router', 'Gửi ARP hỏi xem ai cần nhận'], correct: 1, explainVi: 'MAC multicast không bao giờ là MAC nguồn nên không có trong bảng MAC.' },
    { q: 'IGMPv2 Leave gửi tới địa chỉ nào?', options: ['224.0.0.1', '255.255.255.255', '224.0.0.2', 'Địa chỉ của nhóm'], correct: 2, explainVi: '224.0.0.2 là mọi router. Report thì gửi tới chính địa chỉ nhóm.' },
    { q: 'VLAN không có router multicast, video chạy khoảng 4 phút rồi tắt. Cách sửa?', options: ['Bật IGMP snooping querier', 'Tắt STP trên VLAN đó', 'Đổi cáp đồng sang cáp quang', 'Tăng TTL của luồng video'], correct: 0, explainVi: 'Không ai gửi Query thì máy xem không gửi lại Report, và switch xoá cổng khỏi nhóm. Lệnh: ip igmp snooping querier, chỉ cần trên một switch.' },
    { q: 'Với IGMP snooping, cổng nào luôn nhận mọi luồng multicast?', options: ['Cổng của máy có IP nhỏ nhất', 'Cổng access đầu tiên', 'Không có cổng nào như vậy', 'Cổng nối router multicast'], correct: 3, explainVi: 'Người xem có thể ở mạng khác nên router cần nhận luồng để chuyển tiếp. Catalyst gọi đây là cổng mrouter.' },
  ],
  's68-pppoe': [
    { q: 'Thứ tự đúng của bốn gói tìm kiếm PPPoE?', options: ['PADO, PADI, PADS, PADR', 'PADI, PADO, PADR, PADS', 'PADR, PADS, PADI, PADO', 'PADI, PADR, PADO, PADS'], correct: 1, explainVi: 'Initiation, Offer, Request, Session-confirmation.' },
    { q: 'MTU của cổng Dialer dùng PPPoE thường là?', options: ['1500', '1460', '1492', '1400'], correct: 2, explainVi: '1500 trừ 6 byte PPPoE và 2 byte PPP.' },
    { q: 'PPPoE xong, ping được nhưng nhiều trang HTTPS treo. Lệnh nào thường sửa được?', options: ['ip tcp adjust-mss 1452', 'no ip nat inside', 'spanning-tree portfast', 'ip mtu 9000'], correct: 0, explainVi: 'MSS 1452 = 1492 − 40, giúp hai đầu không gửi gói quá lớn.' },
    { q: 'Trong CHAP, thứ gì KHÔNG đi qua đường truyền?', options: ['Số ngẫu nhiên', 'Tên đăng nhập', 'Mã băm trả lời', 'Mật khẩu'], correct: 3, explainVi: 'Hai bên cùng tính MD5 từ mật khẩu; bản thân mật khẩu không được gửi.' },
  ],
  's69-quic-http3': [
    { q: 'HTTP/3 chạy trên gì?', options: ['TCP 443', 'SCTP 443', 'UDP 443', 'ICMP'], correct: 2, explainVi: 'QUIC là giao thức vận chuyển nằm trên UDP.' },
    { q: 'Lần đầu kết nối, QUIC cần mấy vòng đi về trước khi gửi yêu cầu web?', options: ['1', '2', '3', '4'], correct: 0, explainVi: 'TCP cộng TLS 1.3 cần 2 vòng. QUIC gộp chung một vòng.' },
    { q: 'Đổi từ Wi-Fi sang 4G mà kết nối QUIC không đứt nhờ?', options: ['Địa chỉ MAC', 'Số thứ tự TCP', 'DNS', 'Connection ID'], correct: 3, explainVi: 'TCP nhận diện kết nối bằng IP và cổng nên đổi IP là đứt.' },
    { q: 'Firewall công ty chặn UDP 443. Người dùng mở trang có HTTP/3 sẽ thấy gì?', options: ['Trang báo lỗi chứng chỉ hết hạn', 'Trang vẫn mở nhờ HTTP/2 trên TCP', 'Trình duyệt báo mất kết nối mạng', 'Trang chỉ hiện chữ, không có ảnh'], correct: 1, explainVi: 'Trình duyệt luôn có đường lui là TCP 443.' },
  ],
};

export function quizFor(id) {
  return QUIZZES[id] || null;
}

for (const [id, qs] of Object.entries({ ...HARD, ...FAULT })) QUIZZES[id] = [...(QUIZZES[id] || []), ...qs];

/** Số câu mỗi lần làm quiz; Lộ trình tính đạt khi đúng từ 60% số này. */
export const QUIZ_LEN = 40;

// nhóm của Lộ trình CCNA → mảng của ngân hàng Thi thử và các dạng câu sinh cùng mảng
const CCNA_STAGES = { infra: 'infra', switching: 'sw', routing: 'rt', services: 'svc' };
const DOMAIN_GENS = { infra: ['broadcast', 'hosts', 'validHost', 'dhcp'], rt: ['wildcard', 'summary', 'lpm', 'ad'], svc: ['acl', 'wildcard'], sw: [] };
const DOMAIN_QGEN = { infra: ['tcpAck', 'frag', 'solicited'], sw: ['stpRoot'], rt: ['eigrpFs', 'hsrpMac'], svc: ['natPat', 'dnsTtl'] };
const fullId = (short) => Object.keys(QUIZZES).find((k) => k.startsWith(short));
const stageOf = (short) => ROADMAP.find((st) => st.topics.some((t) => (t.sc || []).includes(short)));
const ccnaShorts = new Set(ROADMAP.filter((st) => CCNA_STAGES[st.id]).flatMap((st) => st.topics.flatMap((t) => t.sc || [])));
const titleOf = (id) => getScenario(id)?.meta.titleVi || id;

function shuffle(a, rnd) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
/** Sinh tối đa n biến thể khác nhau của một dạng câu (bỏ biến thể trùng chữ). */
function variants(gen, n, rnd) {
  const out = new Map();
  for (let t = 0; t < n * 6 && out.size < n; t++) { const q = gen(rnd); if (q) out.set(q.q, q); }
  return [...out.values()];
}
const fromGen = (g) => g && { q: g.text, options: g.opts, correct: g.ans, explainVi: g.explain };

/**
 * Một lượt quiz QUIZ_LEN câu: câu của kịch bản và câu sinh với số liệu mới, rồi câu của các kịch bản cùng nhóm Lộ trình,
 * câu cùng mảng trong ngân hàng Thi thử. Câu chưa có trong `seen` được lấy trước nên các lượt liên tiếp ít trùng nhau.
 * Thứ tự câu và đáp án đều được trộn. Mỗi câu có `from`: tên nguồn khi không phải câu của chính kịch bản này.
 */
export function buildQuiz(id, rnd = Math.random, n = QUIZ_LEN, seen = new Set()) {
  if (!QUIZZES[id]) return null;
  const short = id.slice(0, 3), stage = stageOf(short), dom = CCNA_STAGES[stage?.id];
  const own = [...QUIZZES[id], ...(SC_GENS[short] || []).flatMap((g) => variants(QGEN[g], 3, rnd))];
  const fault = stage?.id === 'fault'; // sự cố: chỉ hỏi về sự cố
  // CCNA: kịch bản cùng nhóm; ngoài CCNA: mọi kịch bản CCNP với nhau
  const peers = Object.keys(QUIZZES).filter((k) => k !== id && (dom || fault ? stageOf(k.slice(0, 3)) === stage : !ccnaShorts.has(k.slice(0, 3))));
  const extra = [
    ...peers.flatMap((k) => QUIZZES[k].map((q) => ({ ...q, from: `Cùng nhóm: ${titleOf(k)}` }))),
    ...(dom ? BANK.filter((b) => b[0] === dom && Array.isArray(b[2]) && Number.isInteger(b[3])).map(([, q, options, correct, explainVi]) => ({ q, options, correct, explainVi, from: 'Ngân hàng thi thử' })) : []),
    ...(fault ? TROUBLE.map(([, , q, ev, options, explainVi]) => ({ q: ev ? `${q}\n${ev}` : q, options, correct: 0, explainVi, from: 'Quiz sự cố' })) : []),
  ];
  const fresh = (q) => !seen.has(q.q);
  // câu của chính kịch bản luôn có; phần còn lại ưu tiên câu chưa gặp
  const first = [...shuffle(own, rnd), ...shuffle(extra, rnd).filter(fresh)];
  // chưa đủ thì bù bằng câu sinh cùng mảng (số liệu mới nên luôn là câu mới), mỗi dạng tối đa 6 câu cho khỏi lệch đề
  const gens = dom ? [...DOMAIN_GENS[dom].map((g) => (r) => fromGen(GENS[g](r))), ...DOMAIN_QGEN[dom].map((g) => QGEN[g])] : [];
  const made = new Set(first.map((q) => q.q)), cap = gens.length * 6;
  for (let t = 0, k = 0; gens.length && first.length < n && k < cap && t < n * 30; t++) {
    const q = gens[t % gens.length](rnd);
    if (q && !made.has(q.q)) { made.add(q.q); k++; first.push({ ...q, from: 'Câu sinh tự động' }); }
  }
  const picked = [...first, ...shuffle(extra, rnd).filter((q) => !fresh(q))].slice(0, n);
  return shuffle(picked, rnd).map((q) => {
    const o = shuffle(q.options.map((t, i) => ({ t, ok: i === q.correct })), rnd);
    return { ...q, options: o.map((x) => x.t), correct: o.findIndex((x) => x.ok) };
  });
}
