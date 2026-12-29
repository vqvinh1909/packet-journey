// scenarios/quizzes-hard.js — câu tình huống cho quiz từng kịch bản: đọc output, tính toán, tìm lỗi.
// Đáp án đúng luôn viết trước; quiz trộn thứ tự đáp án mỗi lần mở (buildQuiz trong quizzes.js).

const H = (q, right, wrongs, explainVi) => ({ q, options: [right, ...wrongs], correct: 0, explainVi });

export const HARD = {
  's01-ping-same-subnet': [
    H('Router Cisco ping máy cùng mạng lần đầu ra ".!!!!". Dấu chấm đầu là do?', 'Gói đầu bị bỏ trong lúc chờ ARP', ['Máy đích chặn gói ICMP đầu tiên', 'STP đang hội tụ trên cổng đó', 'Gói đầu lớn hơn MTU của cổng'], 'Router không giữ gói chờ ARP; khi đã có MAC thì các gói sau đi được.'),
    H('Switch học MAC của PC1 từ đâu khi nhận ARP Request?', 'MAC nguồn trong header Ethernet', ['MAC đích trong header Ethernet', 'Trường Target MAC trong gói ARP', 'Bảng ARP lưu trên PC1'], 'Switch chỉ đọc header Ethernet; MAC nguồn + cổng vào được ghi vào bảng MAC.'),
    H('PC2 vừa thay card mạng (MAC mới), PC1 còn mục ARP cũ. Hiện tượng?', 'Ping lỗi cho tới khi mục ARP cũ bị xoá', ['Switch tự sửa MAC đích trong khung', 'Ping vẫn được vì IP của PC2 không đổi', 'PC1 tự gửi lại ARP trước mỗi gói ping'], 'Gratuitous ARP từ PC2 hoặc "arp -d" trên PC1 sẽ sửa nhanh. PC1 vẫn gửi khung tới MAC cũ; mục ARP cũng tự mất khi hết hạn.'),
  ],
  's02-ping-across-router': [
    H('Gói từ PC1 tới 192.168.2.10 rời R1 sang R2. MAC nguồn và MAC đích lúc này là?', 'Nguồn là R1, đích là R2', ['Nguồn là PC1, đích là PC2', 'Nguồn là PC1, đích là R2', 'Nguồn là R1, đích là PC2'], 'MAC viết lại ở mỗi chặng; IP nguồn và đích giữ nguyên. Ở đây nguồn là cổng ra của R1, đích là cổng vào của R2.'),
    H('R1 có 10.0.0.0/8 qua A, 10.1.0.0/16 qua B, 0.0.0.0/0 qua C. Gói tới 10.1.5.5 đi đâu?', 'Qua B', ['Qua A', 'Qua C', 'Chia đều A và B'], 'Longest-prefix match: /16 dài hơn /8 và /0.'),
    H('Gói tới router với TTL = 1, đích ở mạng phía sau. Router làm gì?', 'Bỏ gói, báo ICMP Time Exceeded', ['Chuyển tiếp gói với TTL bằng 0', 'Đặt lại TTL bằng 64 rồi chuyển', 'Bỏ gói, không báo gì về nguồn'], 'TTL giảm về 0 thì không được chuyển tiếp; traceroute dựa vào điều này.'),
  ],
  's03-vlan-segmentation': [
    H('VLAN 10 gồm cổng 1–4, VLAN 20 gồm cổng 5–8. PC ở cổng 2 gửi broadcast. Cổng nào nhận?', 'Cổng 1, 3, 4', ['Cổng 1–8 trừ 2', 'Cổng 5–8', 'Không cổng nào'], 'Broadcast chỉ flood trong VLAN của cổng nhận (và trunk mang VLAN đó).'),
    H('"show vlan brief" không thấy Fa0/24 ở VLAN nào. Lý do hay gặp nhất?', 'Fa0/24 đang là cổng trunk', ['Fa0/24 bị shutdown', 'Fa0/24 thuộc VLAN 1', 'Switch chưa lưu cấu hình'], 'Bảng này chỉ liệt kê cổng access; trunk xem bằng "show interfaces trunk".'),
    H('Gõ "switchport access vlan 30" khi VLAN 30 chưa tạo. IOS làm gì?', 'Tự tạo VLAN 30 rồi gán cổng vào', ['Báo lỗi và không nhận lệnh đó', 'Nhận lệnh nhưng đưa cổng về VLAN 1', 'Tắt cổng cho tới khi có VLAN 30'], 'VLAN được tạo với tên mặc định VLAN0030. IOS báo "Access VLAN does not exist. Creating vlan 30".'),
  ],
  's04-trunk-dot1q': [
    H('Hai đầu trunk lệch native VLAN (1 và 99). Điều gì xảy ra?', 'Khung không tag lọt sang VLAN khác', ['Trunk tự tắt vì err-disabled', 'Mọi VLAN trên trunk mất kết nối', 'Không ảnh hưởng gì tới dữ liệu'], 'Khung native không có tag nên đầu kia hiểu theo native VLAN của nó. CDP cũng báo native VLAN mismatch.'),
    H('Trunk chỉ cho phép VLAN 10,20. Hai PC VLAN 30 ở hai switch ping nhau?', 'Không, VLAN 30 bị chặn trên trunk', ['Được, khung đi qua native VLAN', 'Được, miễn là hai PC cùng subnet', 'Được, sau khi STP hội tụ xong'], 'Xem cột "Vlans allowed and active" trong "show interfaces trunk".'),
    H('Muốn thêm VLAN 40 vào trunk mà giữ các VLAN cũ, gõ lệnh nào?', 'switchport trunk allowed vlan add 40', ['switchport trunk allowed vlan 40', 'switchport trunk native vlan 40', 'switchport access vlan 40'], 'Thiếu chữ "add" sẽ thay cả danh sách, chỉ còn VLAN 40.'),
  ],
  's05-stp-root-election': [
    H('Root port của switch non-root được chọn theo thứ tự nào?', 'Root path cost thấp nhất, rồi Bridge ID người gửi', ['Bridge ID người gửi thấp nhất, rồi root path cost', 'Tốc độ cổng cao nhất, rồi số thứ tự cổng', 'MAC cổng thấp nhất, rồi root path cost'], 'Cùng bộ tiêu chí so sánh BPDU nhận được. Vẫn hoà thì so Port ID người gửi, cái nào thấp hơn được chọn.'),
    H('Gõ "spanning-tree vlan 10 priority 4097". Kết quả?', 'Báo lỗi vì không phải bội số của 4096', ['Nhận lệnh và làm tròn về 4096', 'Nhận lệnh và giữ đúng giá trị 4097', 'Nhận lệnh và switch thành root ngay'], '12 bit thấp của Bridge ID dành cho số VLAN (extended system ID).'),
  ],
  's06-inter-vlan-routing': [
    H('Đặt IP lên g0/0.20 khi chưa gõ "encapsulation dot1Q 20". Kết quả?', 'IOS từ chối, không nhận địa chỉ IP', ['Sub-interface tự gắn vào VLAN 20', 'Chạy được, khung gửi đi không có tag', 'Mọi VLAN dùng chung địa chỉ IP đó'], 'Sub-interface phải gắn VLAN trước rồi mới đặt IP. VLAN 20 vì thế không có gateway.'),
    H('Cổng switch nối với router-on-a-stick phải ở chế độ nào?', 'Trunk', ['Access VLAN 1', 'Access VLAN của router', 'Routed port'], 'Router cần nhận khung có tag của mọi VLAN.'),
    H('PC VLAN 10 ping PC VLAN 20 qua router-on-a-stick. Mỗi gói đi qua link switch–router mấy lần?', '2 lần', ['1 lần', '3 lần', '0 lần'], 'Link này dễ nghẽn; switch Layer 3 với SVI bỏ được vòng này. Gói lên với tag 10, xuống với tag 20.'),
  ],
  's07-ospf-adjacency': [
    H('R1 Hello 10 Dead 40, R2 Hello 5 Dead 20 trên cùng link. Kết quả?', 'Không lên láng giềng vì lệch timer', ['Lên láng giềng, dùng timer nhỏ hơn', 'Lên láng giềng, dùng timer lớn hơn', 'Lên nhưng không bầu DR'], 'Hello, Dead, area, subnet, xác thực, cờ stub phải khớp.'),
    H('Hai router kẹt ở EXSTART/EXCHANGE. Nguyên nhân hay gặp?', 'Lệch MTU trên hai đầu link', ['Khác Router ID giữa hai bên', 'Lệch cost trên hai đầu link', 'Lệch priority của hai router'], 'DBD khai MTU lớn hơn MTU của cổng nhận thì bị bỏ; sửa MTU hoặc "ip ospf mtu-ignore".'),
    H('Trên Ethernet có 4 router OSPF, hai DROTHER với nhau ở trạng thái nào?', '2-WAY', ['FULL', 'EXSTART', 'INIT'], 'DROTHER chỉ FULL với DR và BDR; 2-WAY giữa các DROTHER là bình thường.'),
  ],
  's08-eigrp-dual': [
    H('Hai router không lên láng giềng EIGRP, log báo "K-value mismatch". Nghĩa là?', 'Hệ số metric K1–K5 khác nhau', ['Số AS của hai router khác nhau', 'Mật khẩu xác thực khác nhau', 'Hello timer khác nhau'], 'K1–K5 phải giống nhau, mặc định K1 = K3 = 1.'),
    H('Mất Successor và KHÔNG có Feasible Successor. Router làm gì?', 'Đưa route sang Active và gửi Query', ['Xoá route rồi chờ láng giềng Update', 'Dùng ngay đường có FD nhỏ kế tiếp', 'Gửi Hello dồn dập tới láng giềng'], 'Router stub và tóm tắt route giúp giới hạn phạm vi Query.'),
  ],
  's09-dhcp-dora': [
    H('Máy Windows nhận 169.254.x.x. Khả năng cao nhất?', 'Không nhận được DHCP Offer', ['Trùng IP với máy khác trong LAN', 'Nhận IP từ DHCP server giả', 'Sai default gateway trong scope'], 'APIPA là địa chỉ tự đặt khi DHCP thất bại. Nguyên nhân hay gặp là server lỗi hoặc thiếu ip helper-address.'),
    H('"ip helper-address" đặt ở interface nào?', 'Interface nhận broadcast của client', ['Interface nối tới DHCP server', 'Interface nối ra Internet của router', 'Cổng switch nối với DHCP server'], 'Router đổi broadcast thành unicast gửi tới server. Đó thường là gateway của VLAN người dùng.'),
    H('Server DHCP trên router cấp trùng IP với máy in đặt tĩnh. Cách phòng?', 'Khai báo ip dhcp excluded-address', ['Giảm thời gian lease của pool', 'Tắt DHCP snooping trên VLAN đó', 'Đổi default-router trong DHCP pool'], 'Pool sẽ bỏ qua các IP bị loại trừ.'),
  ],
  's10-dns-resolution': [
    H('ping 8.8.8.8 được nhưng ping google.com báo không tìm thấy host. Lỗi ở đâu?', 'Phân giải tên DNS', ['Default gateway', 'Card mạng của máy', 'Định tuyến ra Internet'], 'Đã ra được Internet bằng IP thì lớp mạng ổn. Thường do sai DNS server hoặc cổng 53 bị chặn.'),
    H('Đã đổi bản ghi A nhưng nhiều người vẫn vào IP cũ vài giờ. Vì sao?', 'Cache còn giữ bản cũ tới hết TTL', ['Máy chủ DNS lỗi nên trả sai IP', 'Trình duyệt chặn địa chỉ IP mới', 'DNS toàn cầu chỉ cập nhật mỗi ngày'], 'Hạ TTL trước khi đổi để chuyển nhanh hơn.'),
    H('Phản hồi DNS quá lớn so với UDP (không có EDNS) thì?', 'Client hỏi lại bằng TCP 53', ['Gói bị phân mảnh rồi bị bỏ', 'Server nén lại rồi gửi tiếp', 'Client bỏ qua câu trả lời đó'], 'Chuyển vùng (zone transfer) cũng dùng TCP 53. Server đặt cờ TC để báo câu trả lời bị cắt.'),
  ],
  's11-nat-pat': [
    H('Đã có "ip nat inside source list 1 interface g0/1 overload" mà bảng NAT trống. Kiểm tra gì trước?', 'ip nat inside/outside và ACL 1', ['ip routing đã được bật chưa', 'Có cần đổi sang static NAT không', 'Route mặc định có bị thừa không'], 'Thiếu một trong hai lệnh inside/outside là NAT không chạy. Kiểm hai lệnh đặt đúng cổng và ACL 1 khớp dải nội bộ.'),
    H('Muốn Internet vào web server nội bộ 192.168.1.10 sau PAT. Cần gì?', 'Static NAT cho TCP 80 tới 192.168.1.10', ['Thêm overload vào lệnh NAT đang có', 'ACL permit TCP 80 tới 192.168.1.10', 'Route tĩnh trên ISP tới 192.168.1.10'], 'PAT động chỉ tạo mục khi bên trong đi ra trước. Lệnh: ip nat inside source static tcp 192.168.1.10 80 IP-public 80.'),
    H('Trong "show ip nat translations", cột Inside global là?', 'IP public của máy bên trong', ['IP thật của máy bên trong', 'IP thật của máy ngoài Internet', 'IP gateway của máy bên trong'], 'Inside local là IP thật; inside global là IP sau khi dịch.'),
  ],
  's12-acl-filter': [
    H('ACL 100: deny tcp any host 10.1.1.10 eq 80, rồi permit ip any any. Ping tới 10.1.1.10?', 'Được, chỉ TCP 80 bị chặn', ['Bị chặn', 'Bị chặn vì implicit deny', 'Chỉ được chiều về'], 'ICMP khớp dòng permit ip any any.'),
    H('access-list 1 permit 192.168.1.0 0.0.0.255 áp chiều out ra Internet. Máy 192.168.2.5 ra được không?', 'Không, bị implicit deny cuối ACL', ['Được vì ACL standard chỉ xét nguồn', 'Được vì áp chiều out', 'Được nếu có NAT'], 'Mọi ACL kết thúc bằng deny any ngầm.'),
    H('10.0.0.16 với wildcard 0.0.0.15 khớp dải nào?', '10.0.0.16 – 10.0.0.31', ['10.0.0.0 – 10.0.0.15', '10.0.0.16 – 10.0.0.255', 'Chỉ 10.0.0.16'], '4 bit cuối tuỳ ý = 16 địa chỉ bắt đầu từ .16.'),
  ],
  's13-hsrp-failover': [
    H('R1 priority 110, R2 100, cả hai có preempt. R1 chết rồi sống lại. Ai Active?', 'R1 lấy lại vai trò Active', ['R2 tiếp tục giữ Active', 'Cả hai router cùng Active', 'Router có IP cao hơn thành Active'], 'Không có preempt thì R2 giữ Active tới khi R2 lỗi. R1 có priority cao hơn nên nhờ preempt mà lấy lại vai trò.'),
    H('R1 đang Active, link WAN của R1 đứt nhưng LAN vẫn lên. Để R2 tiếp quản cần?', 'Track cổng WAN để giảm priority của R1', ['Tăng hello timer của HSRP trên R1', 'Đổi virtual IP sang IP của R2', 'Không cần gì, HSRP tự phát hiện được'], 'HSRP chỉ thấy LAN; track báo cho nó biết WAN đã đứt. R2 cũng phải có preempt.'),
  ],
  's14-tcp-handshake': [
    H('Client gửi SYN, server trả RST. Nghĩa là?', 'Cổng đó không có ứng dụng nghe', ['Firewall đang lặng lẽ bỏ gói', 'Server quá tải nên trả lời chậm', 'Gói SYN bị mất trên đường đi'], 'Firewall chặn thường im lặng nên client chờ tới timeout.'),
    H('Client gửi SYN mãi không thấy trả lời. Khả năng cao nhất?', 'Firewall bỏ gói, hoặc đường bị đứt', ['Cổng đích đóng trên server', 'MSS của hai bên không khớp nhau', 'Chứng chỉ của server đã hết hạn'], 'Cổng đóng thì có RST trả về ngay.'),
  ],
  's15-traceroute': [
    H('Traceroute chặng 3 hiện "* * *" nhưng chặng 4 trở đi bình thường. Nghĩa là?', 'Router chặng 3 không trả ICMP về', ['Đường đi bị đứt ở ngay chặng 3', 'Có vòng lặp định tuyến ở chặng 3', 'MTU ở chặng 3 quá nhỏ cho gói'], 'Nhiều router giới hạn hoặc tắt việc gửi ICMP.'),
    H('tracert của Windows khác traceroute của Cisco ở điểm nào?', 'Windows gửi ICMP, Cisco gửi UDP', ['Windows gửi UDP, Cisco gửi ICMP', 'Cisco chỉ thử một lần mỗi chặng', 'Windows không dùng trường TTL'], 'Firewall chặn UDP thì traceroute Cisco dừng sớm hơn.'),
    H('Traceroute hiện hai IP lặp xen kẽ tới khi hết TTL. Dấu hiệu gì?', 'Vòng lặp giữa hai router đó', ['Hai router đang chia tải ECMP', 'Router cuối đang chặn ICMP', 'Máy đích đã tắt từ trước'], 'Hai router chỉ route của nhau cho cùng đích.'),
  ],
  's16-fragmentation': [
    H('VPN: web nhỏ mở được, tải file lớn bị treo. Ping với DF và gói 1472 byte báo cần phân mảnh. Sửa thế nào?', 'Giảm MTU và MSS trên tunnel', ['Tăng TTL của gói qua tunnel', 'Tăng MTU của máy lên 9000', 'Đổi default gateway của máy'], 'Header tunnel làm gói gốc vượt MTU; ICMP Frag Needed bị chặn thì PMTUD không chạy. Ví dụ: ip tcp adjust-mss 1360.'),
  ],
  's17-bgp-ebgp': [
    H('"show ip bgp summary" có neighbor ở trạng thái Active. Nghĩa là?', 'Chưa lập được phiên, vẫn đang thử', ['Phiên đã lên và đang hoạt động', 'Phiên đã lên và đang nhận route', 'Láng giềng bị shutdown bằng tay'], 'Lên phiên thì cột này hiện số prefix nhận được. Router chưa mở được TCP 179 tới láng giềng.'),
    H('eBGP qua loopback không lên dù ping loopback được. Thiếu gì?', 'ebgp-multihop và update-source loopback', ['next-hop-self và route-reflector-client', 'Route reflector đứng giữa hai router', 'Quảng bá loopback bằng lệnh network'], 'eBGP mặc định TTL 1 và lấy nguồn là cổng ra.'),
    H('Hai đường cùng prefix, weight bằng nhau. Local preference 200 và 100 thì?', 'Chọn đường có giá trị 200', ['Chọn đường có giá trị 100', 'Chia tải đều qua hai đường', 'So AS_PATH trước rồi mới chọn'], 'Local preference cao hơn thắng, xét trước AS_PATH.'),
  ],
  's18-ospf-multiarea': [
    H('Area 1 không nối trực tiếp area 0 nên mất route liên vùng. Cách tạm?', 'Tạo virtual link tới area 0', ['Đổi area 1 thành area stub', 'Redistribute connected vào area 1', 'Tăng cost trên cổng của ABR'], 'Mọi area phải nối với backbone. Virtual link đi qua một area trung gian.'),
    H('Area totally stubby nhận từ ABR loại route liên vùng nào?', 'Chỉ một default route', ['Mọi LSA loại 3 và 5', 'Chỉ các LSA loại 5', 'Không nhận route nào'], 'Giảm bảng route cho chi nhánh nhỏ. Default route này là LSA loại 3.'),
    H('Tóm tắt route liên vùng ở ABR dùng lệnh nào?', 'area range', ['summary-address', 'ip summary-address eigrp', 'aggregate-address'], 'summary-address dùng ở ASBR cho route ngoài. Cú pháp: area, số area, range, mạng, mask.'),
  ],
  's19-rstp': [
    H('Cổng nối PC có PortFast và BPDU Guard, có người cắm switch vào. Kết quả?', 'Cổng vào err-disabled', ['Cổng thành root port', 'Cổng chuyển Discarding rồi tự mở', 'Không có gì'], 'Bật lại bằng shutdown/no shutdown hoặc errdisable recovery.'),
    H('RSTP gộp Blocking và Listening của STP thành trạng thái nào?', 'Discarding', ['Learning', 'Disabled', 'Forwarding'], 'RSTP còn ba trạng thái: Discarding, Learning, Forwarding.'),
    H('Link half-duplex (qua hub) trong RSTP có link type gì?', 'Shared', ['Point-to-point', 'Edge', 'Alternate'], 'Full-duplex mặc định là point-to-point. Link shared không dùng được Proposal/Agreement nhanh.'),
  ],
  's20-qos-dscp': [
    H('Đã có LLQ mà thoại vẫn rè khi tải file lớn. Kiểm tra gì trước?', 'Gói thoại có được đánh dấu EF không', ['Hello timer của OSPF có quá dài không', 'Codec có phải là G.711 không', 'CDP có đang bật trên cổng WAN không'], '"show policy-map interface" cho biết lớp nào đang khớp gói.'),
    H('"priority percent 33" trong policy-map nghĩa là?', 'Thoại được ưu tiên tới 33% băng thông', ['Thoại luôn chiếm đúng 33% băng thông', 'Tối đa 33 cuộc gọi được đi cùng lúc', 'Thoại chỉ được gửi khi link rảnh 33%'], 'Giới hạn này chống hàng ưu tiên chiếm hết link. Khi nghẽn, phần vượt mức bị cắt.'),
  ],
  's21-redistribution': [
    H('Route OSPF học từ redistribute mặc định hiện mã gì, metric bao nhiêu?', 'O E2, metric 20', ['O IA, metric 20', 'O E1, metric 20', 'O N2, metric 110'], 'Route từ BGP vào OSPF mặc định metric 1.'),
    H('AD của route EIGRP external là?', '170', ['90', '110', '120'], 'EIGRP internal 90, external 170.'),
    H('IOS cũ: "redistribute eigrp 100" vào OSPF mà thiếu "subnets". Kết quả?', 'Chỉ mạng classful được đưa vào', ['Mọi route EIGRP được đưa vào', 'Không route nào được đưa vào', 'IOS báo lỗi cú pháp, bỏ lệnh'], 'IOS XE mới tự thêm subnets. Các subnet bị bỏ.'),
  ],
  's22-wrong-gateway': [
    H('PC sai gateway, "arp -a" không có mục nào cho IP gateway. Điều đó cho thấy?', 'Không thiết bị nào giữ IP gateway đó', ['Router chặn gói ping từ PC tới nó', 'Switch không học được MAC của PC', 'Máy chủ DNS của PC đang bị sai'], 'Gateway đúng sẽ có mục ARP sau lần thử đầu.'),
    H('Cách nhanh xác định gateway đúng cho LAN của PC?', 'Xem IP cổng router nối vào LAN', ['Hỏi máy chủ DNS về tên gateway', 'Xem bảng MAC trên switch của LAN', 'Chạy tracert tới chính PC đó'], 'Gateway là IP cổng router trong cùng subnet. Dùng show ip interface brief trên router.'),
  ],
  's23-vlan-mismatch': [
    H('PC2 sai VLAN vẫn nhận IP qua DHCP nhưng thuộc dải của VLAN 20. Điều đó cho thấy?', 'Cổng của PC2 đang ở VLAN 20', ['DHCP server cấp nhầm dải IP', 'PC2 đang dùng IP đặt tĩnh', 'Trunk bị lệch native VLAN'], 'Dải IP nhận được là manh mối nhanh để biết cổng thuộc VLAN nào. DHCP cấp đúng theo VLAN đó.'),
    H('Trong "show mac address-table", dấu hiệu nào cho biết PC2 sai VLAN?', 'MAC của PC2 nằm dưới VLAN 20', ['MAC của PC2 không có trong bảng', 'MAC của PC2 hiện trên mọi cổng', 'MAC của PC2 có kiểu STATIC'], 'Cột Vlan cho biết khung vào được gán VLAN nào.'),
  ],
  's24-mst': [
    H('Hai switch cùng tên region và revision nhưng bảng ánh xạ VLAN khác nhau. Kết quả?', 'Thành hai region khác nhau', ['Vẫn chung một region như cũ', 'Switch tự đồng bộ bảng VLAN', 'Mọi cổng giữa hai bên bị chặn'], 'Tên, revision và bảng VLAN–instance phải khớp hoàn toàn. Qua ranh giới, hai region chạy như một cây chung.'),
    H('MST: muốn VLAN 10 đi qua SW1, VLAN 20 qua SW2. Làm thế nào?', 'Tách hai instance, mỗi switch root một cái', ['Tắt STP ở VLAN 20 để đi thẳng qua SW2', 'Gộp vào một instance, SW1 làm root chính', 'Đổi cost trên cổng access của hai VLAN'], 'Đó là cân tải bằng nhiều instance.'),
    H('IST là instance số mấy?', '0', ['1', '4094', '15'], 'IST (MSTI 0) chạy với bên ngoài region.'),
  ],
  's25-qos-advanced': [
    H('ISP bán 10 Mbps trên cổng 100 Mbps. Vì sao nên shaping thay vì để ISP policing?', 'Shaping làm mượt thay vì để gói bị bỏ', ['Shaping giúp link chạy nhanh hơn 10 Mbps', 'Router không hỗ trợ policing chiều ra', 'Shaping mã hoá gói trước khi gửi đi'], 'Đi kèm hàng đợi con để thoại vẫn được ưu tiên.'),
    H('Switch access tin DSCP từ cổng nối thẳng PC người dùng. Rủi ro?', 'Người dùng tự đánh EF để được ưu tiên', ['PC mất kết nối khi đổi giá trị DSCP', 'Cổng bị lặp vòng vì STP tin sai BPDU', 'CPU của switch tăng vì phải đổi DSCP'], 'Chỉ nên tin dấu từ điện thoại IP (trust device cisco-phone).'),
    H('CS6 thường dùng cho loại lưu lượng nào?', 'Giao thức định tuyến', ['Thoại qua IP', 'Video hội nghị', 'Dữ liệu sao lưu chạy nền'], 'Thoại dùng EF, video AF41, nền CS1.'),
  ],
  's26-ipv6-ndp': [
    H('Router Cisco không gửi RA nên máy không tự cấu hình được. Lý do hay gặp?', 'Chưa bật ipv6 unicast-routing', ['Chưa bật CDP trên cổng LAN', 'Thiếu ip helper-address trên cổng', 'MTU của cổng LAN quá nhỏ'], 'Không có lệnh này, router chạy như một máy IPv6 thường.'),
  ],
  's27-ospfv3': [
    H('Router chỉ chạy IPv6, OSPFv3 không khởi động được vì thiếu router-id. Sửa thế nào?', 'Đặt router-id thủ công dạng 32 bit', ['Đặt router-id bằng một địa chỉ IPv6', 'Bật ipv6 cef trên mọi cổng', 'Đổi area đang dùng thành area 0'], 'Router-id vẫn là số 32 bit; không có IPv4 thì không tự chọn được. Ví dụ: router-id 1.1.1.1.'),
    H('LSA mới của OSPFv3 mang prefix IPv6 trong area là?', 'Intra-Area-Prefix LSA', ['Inter-Area-Router LSA', 'Network LSA', 'AS-External LSA'], 'OSPFv3 tách prefix ra khỏi LSA 1 và 2; LSA 8 là Link LSA. LSA này là type 9.'),
  ],
  's28-slaac-dhcpv6': [
    H('RA có cờ M = 0, O = 1. Host làm gì?', 'Dùng SLAAC, hỏi DHCPv6 để lấy DNS', ['Xin cả địa chỉ lẫn DNS từ DHCPv6', 'Dùng SLAAC, không hỏi DHCPv6 nữa', 'Chỉ dùng địa chỉ link-local'], 'M = 1 mới là xin địa chỉ từ DHCPv6. Cách này gọi là DHCPv6 stateless.'),
    H('DHCPv6 không cấp default gateway. Host lấy gateway từ đâu?', 'Từ IP nguồn của bản tin RA', ['Từ một option của DHCPv6', 'Từ bản ghi AAAA trong DNS', 'Tự đặt theo địa chỉ ::1'], 'Vì vậy dù dùng DHCPv6 stateful vẫn cần RA. Đó là địa chỉ link-local của router.'),
  ],
  's29-mpls': [
    H('LDP đã lên nhưng "show mpls forwarding-table" ghi "No Label" cho loopback PE kia. Nguyên nhân hay gặp?', 'Chặng sau chưa bật mpls ip trên cổng', ['Hai router nằm ở hai area OSPF khác nhau', 'PC của khách hàng chưa bật ip cef', 'Phiên MP-BGP giữa hai PE chưa lên'], 'Mỗi cổng trong lõi đều cần LDP để LSP liền mạch. Khi đó không có nhãn cho prefix này.'),
    H('Cột Outgoing ghi "Pop Label" nghĩa là?', 'Gỡ nhãn trên cùng rồi gửi đi', ['Gắn thêm một nhãn mới vào gói', 'Bỏ gói vì không có nhãn', 'Đổi nhãn trên cùng thành nhãn 0'], 'Router áp chót bỏ nhãn để PE cuối đỡ phải tra hai lần. Cơ chế này gọi là PHP.'),
    H('Muốn khách hàng không thấy các router P khi traceroute qua lõi MPLS, dùng?', 'no mpls ip propagate-ttl', ['no mpls ip', 'mpls ldp router-id loopback0', 'mpls label range 16 1000'], 'Mặc định TTL IP được chép vào nhãn nên các router P hiện ra.'),
  ],
  's30-vxlan': [
    H('VXLAN trên underlay IPv4 thêm khoảng bao nhiêu byte? MTU underlay cần ít nhất?', '50 byte, MTU từ 1550', ['8 byte, giữ MTU 1500', '20 byte, MTU từ 1520', '100 byte, MTU từ 1600'], 'Gồm Ethernet ngoài 14, IP 20, UDP 8, VXLAN 8.'),
    H('Không có control plane (flood-and-learn), gói BUM được gửi thế nào?', 'Qua multicast hoặc chép tới từng VTEP', ['Bỏ đi vì không có control plane', 'Gửi lên controller để phát lại', 'Chỉ gửi tới VTEP gần nhất trong fabric'], 'BUM là broadcast, unknown unicast, multicast. Cách chép tới từng VTEP gọi là ingress replication.'),
    H('Hai VTEP gắn cùng VLAN 10 nhưng khác VNI. Máy hai bên?', 'Không liên lạc lớp 2 được với nhau', ['Vẫn thông vì có cùng số VLAN 10', 'Thông qua trunk giữa hai VTEP', 'Thông sau khi STP hội tụ xong'], 'Trong fabric, VNI mới là định danh của mạng lớp 2.'),
  ],
  's31-evpn': [
    H('Route EVPN type 3 dùng để làm gì?', 'Báo VTEP nào tham gia một VNI', ['Mang MAC và IP của từng máy', 'Quảng bá prefix IP giữa các VRF', 'Bầu designated forwarder'], 'Type 3 là Inclusive Multicast Ethernet Tag. Từ đó VTEP dựng danh sách gửi BUM.'),
    H('Route EVPN type 5 dùng để làm gì?', 'Quảng bá prefix IP', ['Báo VTEP tham gia VNI', 'Mang MAC của máy', 'Đồng bộ bảng ARP'], 'Dùng cho mạng ngoài và định tuyến giữa VRF.'),
    H('Anycast gateway trên mọi leaf giúp gì?', 'Máy chuyển leaf không cần ARP lại', ['Giảm số VNI phải khai trên leaf', 'Mã hoá dữ liệu giữa hai leaf', 'Không còn cần mạng underlay nữa'], 'Gateway luôn ở ngay leaf gần máy nhất. Mọi leaf dùng cùng IP và MAC gateway.'),
  ],
  's32-sr-mpls': [
    H('Adjacency SID khác Node SID ở điểm nào?', 'Chỉ có nghĩa cục bộ trên một router', ['Giống nhau trên mọi router trong miền', 'Do LDP cấp chứ không phải do IGP', 'Chỉ dùng được cho mạng IPv6'], 'Node SID toàn cục, đi theo đường IGP ngắn nhất. Adjacency SID ép gói đi qua một link cụ thể.'),
    H('TI-LFA đem lại gì?', 'Đường dự phòng đã được tính sẵn', ['Nhãn được mã hoá khi qua lõi', 'Thay thế BGP giữa các router PE', 'Tự cân tải theo băng thông trống'], 'Danh sách nhãn đẩy gói đi vòng qua chỗ hỏng. Chuyển đường trong khoảng 50 ms, với mọi topology.'),
  ],
  's33-multicast': [
    H('Máy đã gửi IGMP Join nhưng không nhận luồng; router báo RPF fail. Nguyên nhân?', 'Đường về nguồn đi qua một cổng khác', ['Switch chưa bật IGMP snooping', 'TTL của luồng đã đặt quá lớn', 'Máy tham gia sai địa chỉ nhóm'], 'Sửa route unicast hoặc thêm ip mroute tĩnh. Router so cổng nhận luồng với route unicast về nguồn.'),
    H('Mặc định trên Cisco, router cuối chuyển từ cây chung sang cây nguồn khi nào?', 'Ngay khi nhận gói đầu tiên', ['Sau khi nhận luồng được 1 phút', 'Khi luồng vượt quá 1 Mbps', 'Không bao giờ tự chuyển'], 'Đổi bằng ip pim spt-threshold infinity. Ngưỡng mặc định là 0.'),
  ],
  's34-l3vpn': [
    H('Route Target dùng để làm gì?', 'Quyết định VRF nào nhập route VPNv4', ['Phân biệt hai prefix trùng nhau', 'Cấp nhãn ngoài để đi tới PE đích', 'Chọn đường ngắn nhất qua lõi MPLS'], 'RD làm prefix duy nhất; RT quyết định ai nhận.'),
    H('PE thấy route VPNv4 của khách nhưng ping không qua; P và PE không có LDP neighbor. Hậu quả?', 'Không có nhãn ngoài nên gói bị bỏ', ['Gói vẫn đi bằng IP thường qua P', 'Nhãn trong được dùng thay thế', 'BGP tự tạo nhãn ngoài để thay LDP'], 'Router P không biết route khách nên không chuyển IP thường được. LSP tới PE kia bị gãy.'),
    H('Xem bảng route của VRF KHACH-A trên PE bằng lệnh nào?', 'show ip route vrf KHACH-A', ['show ip route', 'show mpls forwarding-table', 'show ip bgp summary'], 'Bảng route toàn cục không có route khách.'),
  ],
  's35-lisp': [
    H('ITR chưa có ánh xạ cho EID đích thì làm gì?', 'Gửi Map-Request tới Map-Resolver', ['Gửi ARP broadcast ra underlay', 'Gửi gói tới mọi ETR trong miền', 'Bỏ hẳn luồng, không thử lại nữa'], 'Ánh xạ nhận về được cache theo TTL. Vài gói đầu có thể bị bỏ trong lúc chờ.'),
    H('Máy giữ IP và chuyển sang site khác. LISP cập nhật thế nào?', 'ETR mới gửi Map-Register cho EID', ['Máy phải xin IP mới ở site đó', 'Mọi router lõi học lại route của EID', 'ITR phát broadcast để tìm máy'], 'Đây là lợi ích chính của việc tách EID khỏi RLOC. Map-Server gắn EID với RLOC mới.'),
  ],
  's36-sd-access': [
    H('Máy mới cắm vào edge node. Ai gán SGT cho nó?', 'ISE, sau khi xác thực máy', ['Edge node, chọn ngẫu nhiên', 'DHCP server, khi cấp địa chỉ', 'Control plane node'], 'SGT đi theo danh tính, không theo địa chỉ IP. ISE xác thực bằng 802.1X hoặc MAB.'),
    H('Máy ở hai virtual network khác nhau muốn liên lạc phải đi qua đâu?', 'Border node rồi tới fusion router', ['Trực tiếp giữa hai edge node', 'Control plane node của fabric', 'ISE, nơi gán SGT cho máy'], 'VN là phân đoạn vĩ mô, tách bảng định tuyến. Thiết bị bên ngoài cũng có thể là firewall.'),
  ],
  's37-sd-wan': [
    H('Edge không lên control connection, đồng hồ lệch 2 ngày. Vì sao?', 'Chứng chỉ bị coi là chưa hợp lệ', ['VPN 512 chưa được gán cổng', 'BFD chưa bật trên đường hầm', 'Thiếu route OMP từ vSmart về edge'], 'Cấu hình NTP trước khi onboard. Vì vậy phiên DTLS thất bại.'),
    H('AAR: đường MPLS mất gói 5%, SLA thoại cho phép 2%. Lưu lượng thoại sẽ?', 'Chuyển sang đường khác đạt SLA', ['Ở lại MPLS vì có độ ưu tiên cao', 'Bị bỏ cho tới khi MPLS tốt lại', 'Chia đều qua cả hai đường'], 'BFD đo liên tục từng đường hầm.'),
    H('TLOC color mpls có "restrict" nghĩa là?', 'Chỉ dựng hầm tới TLOC cùng color', ['Không dựng hầm tới TLOC nào cả', 'Chỉ dùng TLOC này cho quản lý', 'Ưu tiên MPLS hơn các color khác'], 'Dùng khi hai mạng truyền dẫn không thông nhau.'),
  ],
  's38-dmvpn': [
    H('Hub không thấy spoke nào trong "show ip nhrp". Kiểm tra gì trước?', 'Cấu hình NHRP và tunnel key trên spoke', ['Area OSPF của hub và các spoke', 'Native VLAN trên cổng LAN của spoke', 'ip helper-address trên cổng LAN'], 'Spoke phải đăng ký được với hub trước khi chạy định tuyến. Gồm NHS, ip nhrp map và authentication; tất cả phải khớp với hub.'),
    H('DMVPN phase 2 với EIGRP cần gì trên hub?', 'Tắt split horizon và next-hop-self', ['Bật ip nhrp redirect và shortcut', 'Đặt hub làm stub trong EIGRP', 'Đổi sang tunnel mode gre ip'], 'Giữ next-hop là spoke để spoke đi thẳng tới nhau. Lệnh: no ip split-horizon eigrp và no ip next-hop-self eigrp.'),
    H('Tunnel mGRE cấu hình bằng lệnh nào?', 'tunnel mode gre multipoint', ['tunnel mode gre ip', 'tunnel mode ipsec ipv4', 'tunnel mode mpls traffic-eng'], 'Một interface tunnel nói chuyện với nhiều đầu kia.'),
  ],
  's39-bfd': [
    H('Bật BFD cho OSPF trên interface Cisco cần gì?', 'bfd interval và ip ospf bfd', ['ip ospf hello-interval 1', 'router bfd và network area 0', 'ip sla 1 và track 1'], 'Hoặc gõ bfd all-interfaces trong router ospf. Ví dụ: bfd interval 50 min_rx 50 multiplier 3.'),
    H('BFD echo mode hoạt động thế nào?', 'Gửi gói để láng giềng dội lại cho mình', ['Gửi Hello tới địa chỉ multicast của BFD', 'Dùng ICMP Echo do hệ điều hành gửi', 'Hỏi trạng thái láng giềng qua SNMP'], 'Kiểm cả đường chuyển tiếp mà không tốn CPU bên kia. Láng giềng chuyển gói lại bằng phần cứng.'),
  ],
  's40-voip-call': [
    H('Gọi được nhưng chỉ nghe một chiều khi điện thoại nằm sau NAT. Nguyên nhân hay gặp?', 'SDP mang IP private của điện thoại', ['Hai điện thoại không chung codec', 'SIP đang dùng TCP thay vì UDP', 'Gói thoại chưa được đánh dấu QoS'], 'Sửa bằng SIP ALG, SBC hoặc STUN. Bên kia gửi RTP tới địa chỉ không tới được.'),
    H('SIP trả "486 Busy Here" nghĩa là?', 'Máy bị gọi đang bận', ['Không tìm thấy máy', 'Sai mật khẩu', 'Cuộc gọi đã kết nối'], '404 là không tìm thấy, 401/407 là cần xác thực.'),
    H('Jitter buffer làm gì?', 'Giữ gói một chút để phát cho đều', ['Nén âm thanh để đỡ tốn băng thông', 'Mã hoá luồng RTP giữa hai máy', 'Chọn codec phù hợp cho cuộc gọi'], 'Buffer quá nhỏ gây rè, quá lớn gây trễ.'),
  ],
  's64-static-nat': [
    H('ACL chiều vào trên cổng outside của router IOS phải ghi IP nào của web server có NAT tĩnh?', 'IP public (inside global)', ['IP private (inside local)', 'IP của cổng inside', 'IP của khách'], 'IOS xét ACL chiều vào trước khi NAT, lúc đó đích vẫn là IP public. Cisco ASA từ bản 8.3 thì ngược lại, ghi IP thật.'),
    H('Router ở nhà có IP WAN là 100.72.5.9. Vì sao mở port mãi không được?', 'Nhà mạng dùng CGNAT cho đường này', ['Cổng WAN của router đã bị hỏng', 'Phải mở thêm UDP 53 trên router', 'Địa chỉ này là loopback của router'], '100.64.0.0/10 dành cho CGNAT. Phải xin IP public, hoặc dùng VPN hay dịch vụ tunnel. IP WAN này không phải IP public.'),
  ],
  's65-stateful-firewall': [
    H('Ứng dụng giữ kết nối tới database, để im 2 giờ thì lỗi. Firewall có TCP timeout 1 giờ. Cách sửa hợp lý?', 'Bật TCP keepalive ở ứng dụng', ['Mở mọi cổng từ ngoài vào trong', 'Tắt firewall trong giờ làm việc', 'Đổi ứng dụng từ TCP sang ICMP'], 'Phiên im lặng bị xoá khỏi bảng, gói sau đó không khớp phiên nên bị bỏ. Cách khác là tăng timeout riêng cho luồng này.'),
    H('Log firewall báo \'TCP not SYN\' hoặc \'no connection\' hàng loạt. Nghi ngờ gì đầu tiên?', 'Đường đi và đường về khác nhau', ['Người dùng gõ sai mật khẩu Wi-Fi', 'DHCP server đã hết địa chỉ', 'Trunk bị lệch native VLAN'], 'Firewall thấy gói giữa chừng của kết nối mà nó chưa từng thấy SYN.'),
  ],
  's66-netflow': [
    H('Trong 60 giây một luồng có 337500000 byte. Tốc độ trung bình?', '45 Mbps', ['5,6 Mbps', '337 Mbps', '450 Mbps'], '337500000 × 8 / 60 = 45000000 bit mỗi giây.'),
    H('Collector mới khởi động lại, nhận gói NetFlow v9 nhưng chưa hiện dữ liệu. Vì sao?', 'Chưa nhận được template từ router', ['Sai community SNMP trên collector', 'Router đã hết bộ nhớ lưu luồng', 'NetFlow v9 phải chạy trên TCP'], 'Router gửi template theo chu kỳ. Có thể giảm chu kỳ này để collector đọc được sớm hơn.'),
  ],
  's67-igmp-snooping': [
    H('50 camera, mỗi cái 8 Mbps multicast, chung một VLAN không có snooping. Mỗi cổng nhận bao nhiêu?', '400 Mbps', ['8 Mbps', '50 Mbps', '58 Mbps'], 'Flood nên cổng nào cũng nhận đủ mọi luồng: 50 × 8 = 400 Mbps.'),
    H('Lệnh nào xem cổng nào đang tham gia nhóm multicast trên Catalyst?', 'show ip igmp snooping groups', ['show mac address-table static', 'show ip route multicast', 'show vlan brief'], 'Cổng có router thì xem bằng show ip igmp snooping mrouter.'),
  ],
  's68-pppoe': [
    H('Debug chỉ thấy PADI gửi đi, không có PADO về. Hướng kiểm tra?', 'Dây quang, VLAN và chế độ của ONT', ['Tên đăng nhập và mật khẩu PPPoE', 'Giá trị MSS trên cổng Dialer', 'Số phiên NAT đang mở trên router'], 'Chưa tới bước đăng nhập, nên lỗi nằm ở tầng 1 và tầng 2. ONT phải ở chế độ bridge, VLAN đúng với nhà mạng.'),
    H('PADS đã nhận, LCP xong rồi phiên bị cắt ngay, log có CHAP Failure. Nguyên nhân hay gặp?', 'Sai tên đăng nhập hoặc mật khẩu', ['Cáp quang tới nhà bị đứt', 'MTU của cổng Dialer quá lớn', 'Có hai máy trùng IP trong LAN'], 'Đã qua phần tìm kiếm và LCP nên đường truyền tốt, chỉ hỏng ở bước xác thực.'),
  ],
  's69-quic-http3': [
    H('Trang web tải 20 ảnh, mạng rớt 2% gói. Vì sao HTTP/3 thường mượt hơn HTTP/2?', 'Mất gói chỉ làm chậm một luồng', ['Gói UDP không bao giờ bị mất', 'HTTP/3 không cần xác nhận gói', 'HTTP/3 bỏ luôn những ảnh bị mất'], 'HTTP/2 trên TCP phải chờ đoạn mất rồi mới giao phần sau, kể cả của ảnh khác.'),
    H('Vì sao gói UDP chứa Initial của client phải dài ít nhất 1200 byte?', 'Để hạn chế tấn công khuếch đại', ['Vì header UDP dài 1200 byte', 'Để vừa khớp với MTU của PPPoE', 'Để chứa đủ mật khẩu của client'], 'Trước khi xác minh địa chỉ client, server chỉ được gửi tối đa gấp 3 lần số byte đã nhận. Cỡ này cũng thử xem đường đi chở được gói 1200 byte không.'),
  ],
};
