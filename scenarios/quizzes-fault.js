// scenarios/quizzes-fault.js — câu hỏi cho các kịch bản sự cố s70–s81. Cùng dạng với quizzes-hard.js: H(câu, đáp án đúng, [3 câu sai], giải thích).
const H = (q, right, wrong, explainVi) => ({ q, options: [right, ...wrong], correct: 0, explainVi });

export const FAULT = {
  's70-mtu-blackhole': [
    H('SSH đăng nhập được, nhưng gõ "show running-config" thì đứng hình. Nghi gì đầu tiên?', 'MTU: gói nhỏ qua, gói lớn bị bỏ', ['DNS: không phân giải được tên', 'VTY: đã dùng hết số phiên', 'Gateway: PC trỏ sai địa chỉ IP'], 'Đăng nhập chỉ dùng gói nhỏ. In nhiều dòng thì server gửi gói đầy cỡ và bị mất trên đường.'),
    H('ping -f -l 1400 qua, ping -f -l 1401 không qua. MTU của đường đi là bao nhiêu?', '1428', ['1400', '1420', '1440'], '1400 byte dữ liệu + 8 byte ICMP + 20 byte IP = 1428.'),
    H('Vì sao không nên chặn toàn bộ ICMP trên firewall?', 'PMTUD cần ICMP type 3 code 4', ['DNS cần ICMP để phân giải tên', 'HTTP cần ICMP để chở dữ liệu', 'OSPF cần ICMP để lập láng giềng'], 'Có thể giới hạn ping, nhưng phải cho qua các bản tin báo lỗi. Chặn hết thì kết nối TCP có thể treo.'),
    H('Đường hầm có MTU 1400. Lệnh nào đúng trên cổng tunnel?', 'ip tcp adjust-mss 1360', ['ip tcp adjust-mss 1400', 'ip tcp adjust-mss 1440', 'ip tcp adjust-mss 1372'], '1400 − 20 (IP) − 20 (TCP) = 1360.'),
  ],
  's71-asymmetric-routing': [
    H('Bắt gói trên Firewall B chỉ thấy SYN-ACK, không thấy SYN. Kết luận?', 'Chiều đi không qua Firewall B', ['Server đang bị tấn công SYN flood', 'PC đang trỏ sai máy chủ DNS', 'Firewall B bị hỏng phần cứng'], 'Mỗi firewall chỉ thấy một nửa kết nối là dấu hiệu của đường đi không đối xứng.'),
    H('Đường đi không đối xứng gây lỗi ở thiết bị nào?', 'Thiết bị có nhớ trạng thái', ['Mọi router trên đường đi', 'Switch lớp 2 ở phía người dùng', 'Máy chủ DNS của công ty'], 'Router thường chỉ tra bảng định tuyến cho từng gói nên không quan tâm chiều về. Ví dụ: firewall, NAT, cân bằng tải.'),
    H('Ứng dụng báo "connection refused" thay vì "timed out". Điều này cho biết?', 'Gói đã tới nơi và có RST trả về', ['Gói bị firewall lặng lẽ bỏ đi', 'Cáp mạng của máy khách bị đứt', 'Subnet mask của máy khách bị sai'], 'Refused nghĩa là có trả lời. Timed out nghĩa là im lặng.'),
  ],
  's72-ospf-exstart': [
    H('show ip ospf neighbor: một bên EXCHANGE, một bên EXSTART, lặp lại mãi. Kiểm gì?', 'MTU hai đầu', ['Hello interval', 'Area ID', 'Router priority'], 'Lệch Hello hoặc area thì đã không lên được 2-WAY.'),
    H('Vì sao lệch MTU mà Hello vẫn thông?', 'Hello không mang trường MTU', ['Hello đi trên TCP nên không mất', 'Hello được mã hoá riêng', 'Hello không đi qua cổng vật lý'], 'MTU chỉ xuất hiện trong gói DBD. Gói Hello cũng nhỏ nên không bị bỏ.'),
    H('ip ospf mtu-ignore làm láng giềng lên FULL. Rủi ro còn lại?', 'Gói dữ liệu lớn vẫn bị mất', ['OSPF không còn xác thực nữa', 'Router hết bộ nhớ cho LSDB', 'Không còn rủi ro nào khác'], 'Lệnh chỉ tắt phép kiểm của OSPF, không sửa đường truyền.'),
  ],
  's73-dhcp-relay-missing': [
    H('Trường nào trong gói DHCP cho server biết cần cấp IP thuộc mạng nào khi đi qua relay?', 'giaddr', ['ciaddr', 'siaddr', 'xid'], 'Relay ghi IP cổng phía máy khách vào giaddr.'),
    H('Đã có ip helper-address, server nhận DISCOVER nhưng không trả lời. Nguyên nhân hay gặp?', 'Không có scope khớp với giaddr', ['PC chưa được đặt máy chủ DNS', 'Cổng nối PC đang là cổng trunk', 'Trunk bị lệch native VLAN'], 'Hoặc scope đã hết IP. Xem log DHCP server.'),
    H('Máy nhận địa chỉ 169.254.10.5. Điều gì chắc chắn đúng?', 'Máy không nhận được trả lời DHCP', ['Máy đã ra được Internet bình thường', 'DHCP server đã cấp nhầm dải IP', 'Cáp mạng của máy đã bị đứt'], 'Đứt cáp thì Windows báo Media disconnected và không có địa chỉ này. Card mạng vẫn hoạt động.'),
  ],
  's74-broadcast-storm': [
    H('Log liên tục báo một MAC nhảy qua lại giữa hai cổng. Nghi gì?', 'Có vòng lặp lớp 2', ['Hết IP trong DHCP', 'Sai mật khẩu VTP', 'Lệch múi giờ'], 'Cùng một khung đi vào từ hai hướng nên bảng MAC bị ghi đè liên tục.'),
    H('Vì sao gói IP lặp vòng ở lớp 3 không gây bão kéo dài như ở lớp 2?', 'Gói IP có TTL giảm dần rồi bị bỏ', ['Router không chuyển gói đã đi qua', 'Mạng IP không có gói broadcast', 'Router có bảng MAC lớn hơn switch'], 'Khung Ethernet không có trường đếm chặng.'),
    H('Bảo vệ nào hợp nhất cho cổng nối máy người dùng?', 'PortFast kèm BPDU Guard', ['BPDU Filter và UDLD', 'Trunk với native VLAN 1', 'Tắt hẳn STP trên switch'], 'Có ai cắm switch vào, cổng nhận BPDU và tự tắt.'),
  ],
  's75-duplicate-ip': [
    H('arp -a chạy hai lần cho hai MAC khác nhau với cùng một IP máy chủ. Hai khả năng là gì?', 'Trùng IP, hoặc có người ARP spoofing', ['Hỏng DNS, hoặc đặt sai subnet mask', 'Hết băng thông, hoặc cáp bị lỗi', 'Sai VLAN, hoặc sai default gateway'], 'Phân biệt bằng cách tìm chủ của MAC lạ. Cụm HSRP hay NIC teaming cũng có thể đổi MAC một cách hợp lệ.'),
    H('Lệnh nào trên switch cho biết MAC lạ đang ở cổng nào?', 'show mac address-table address', ['show ip route', 'show ip arp inspection statistics', 'show vlan brief'], 'Lần theo từng switch tới khi gặp cổng access.'),
    H('Ping thử một IP không thấy trả lời rồi đặt IP đó cho máy mới. Sai ở đâu?', 'Máy giữ IP đó có thể chặn ping', ['Ping chỉ kiểm được địa chỉ IPv6', 'Phải ping hai lần mới đủ kết luận', 'Không sai, làm vậy là đủ'], 'Xem thêm bảng ARP sau khi ping: có MAC nghĩa là có máy. Tốt nhất là tra danh sách IP. Máy đó cũng có thể đang tắt.'),
  ],
  's76-bgp-route-filtered': [
    H('received-routes có prefix, routes không có. Lỗi ở đâu?', 'Chính sách chiều vào của router mình', ['ISP không quảng bá prefix đó sang', 'Phiên BGP với ISP chưa lên được', 'Mật khẩu MD5 hai bên không khớp'], 'Hai lệnh này là trước và sau khi lọc.'),
    H('Cuối mỗi prefix-list có gì?', 'Một dòng ẩn cấm tất cả', ['Một dòng ẩn cho tất cả', 'Không có gì', 'Dòng ghi log'], 'Prefix không khớp dòng nào thì bị loại.'),
    H('Áp chính sách BGP mới mà không làm đứt phiên thì dùng?', 'clear ip bgp ... soft in', ['clear ip bgp *', 'clear ip route *', 'neighbor ... shutdown'], 'Soft in gửi ROUTE-REFRESH để xin lại route.'),
  ],
  's77-rogue-ra': [
    H('Bộ lọc Wireshark nào chỉ hiện Router Advertisement?', 'icmpv6.type == 134', ['icmpv6.type == 128', 'dhcpv6', 'arp.opcode == 2'], '133 là Router Solicitation, 134 là Router Advertisement.'),
    H('Tính năng nào chặn RA từ cổng người dùng?', 'RA Guard', ['DHCP snooping', 'Root Guard', 'Port security'], 'Root Guard thuộc STP. DHCP snooping dành cho DHCPv4.'),
    H('Vì sao trang web vẫn mở được dù IPv6 hỏng?', 'Trình duyệt tự chuyển sang IPv4', ['DNS tự sửa lại địa chỉ bị sai', 'Switch đổi gói IPv6 thành IPv4', 'Trang web không cần địa chỉ IP'], 'Cơ chế này gọi là Happy Eyeballs. Nó che lỗi nên người dùng chỉ thấy chậm.'),
  ],
  's78-dns-stale-cache': [
    H('Bản ghi có TTL 86400. Muốn chuyển máy chủ lúc 20 giờ tối thứ Bảy thì hạ TTL khi nào?', 'Trước đó ít nhất 24 giờ', ['Đúng 20 giờ thứ Bảy', 'Sau khi chuyển xong', 'Trước đó khoảng 1 giờ'], 'Máy đã nhớ bản cũ chỉ hỏi lại khi hết TTL cũ.'),
    H('Trả lời DNS có AA = 0 nghĩa là gì?', 'Không đến từ máy chủ có thẩm quyền', ['Trả lời đã bị giả mạo trên đường', 'Tên miền được hỏi không tồn tại', 'Máy chủ gặp lỗi khi tra bản ghi'], 'AA là Authoritative Answer. Thường là trả lời lấy từ cache.'),
    H('Đã chạy ipconfig /flushdns mà PC vẫn nhận IP cũ. Vì sao?', 'DNS nội bộ vẫn còn giữ bản cũ', ['Lệnh gõ sai cú pháp nên bị bỏ qua', 'PC đang đặt sai subnet mask', 'PC phải đổi IP rồi mới nhận'], 'Phải xoá từ máy chủ DNS trước, rồi mới tới PC.'),
  ],
  's79-pat-exhaustion': [
    H('Cuộc gọi đang diễn ra vẫn tốt nhưng không mở được trang mới. Kiểu lỗi này gợi ý?', 'Cạn tài nguyên cho phiên mới', ['Cáp mạng của PC bị đứt', 'Subnet mask của PC bị đặt sai', 'Default gateway bị sai'], 'Đứt cáp hay sai gateway thì phiên đang chạy cũng hỏng. Ví dụ hay gặp là hết cổng NAT.'),
    H('Tìm máy chiếm nhiều bản dịch NAT nhất trên router IOS bằng gì?', 'Đếm dòng trong bảng dịch NAT', ['Xem bảng định tuyến của router', 'Xem trạng thái spanning tree', 'Xem phiên bản IOS đang chạy'], 'NetFlow cũng cho câu trả lời tương tự. Dùng show ip nat translations, đếm theo từng IP nội bộ.'),
    H('Cách nào làm tăng số bản dịch tối đa?', 'Thêm IP public vào NAT pool', ['Tăng băng thông đường WAN', 'Đổi cáp đồng sang cáp quang', 'Tăng TTL của gói đi ra'], 'Mỗi IP public thêm khoảng 64 nghìn cổng cho mỗi giao thức.'),
  ],
  's80-dot1x-reject': [
    H('Switch báo RADIUS timeout chứ không phải reject. Kiểm gì?', 'Đường tới server và shared secret', ['Mật khẩu mà người dùng đã gõ', 'Chứng chỉ cài trên PC người dùng', 'VLAN được gán cho người dùng'], 'Timeout là không có trả lời. Reject là server có trả lời và nói không. Xem cả việc switch đã được khai báo trên server chưa.'),
    H('Vì sao PC nhận 169.254.x.x khi 802.1X thất bại?', 'Cổng chưa cho gói DHCP đi qua', ['DHCP server đang bị hỏng', 'DHCP server đã hết địa chỉ IP', 'PC đặt sai máy chủ DNS'], 'Đừng sửa DHCP khi cổng chưa Authorized. Lúc này cổng chỉ cho EAPOL qua.'),
    H('Lý do cụ thể của Access-Reject xem ở đâu?', 'Log trên RADIUS server', ['Trong gói Access-Reject', 'Trên màn hình PC', 'Trong bảng MAC'], 'Gói không ghi lý do để tránh lộ thông tin cho người dò.'),
  ],
  's81-wifi-roaming': [
    H('Ai quyết định khi nào máy khách Wi-Fi chuyển sang AP khác?', 'Máy khách', ['WLC', 'AP đang nối', 'Switch'], '802.11v chỉ cho mạng gợi ý.'),
    H('802.11r rút ngắn phần nào?', 'Xác thực lại khi chuyển AP', ['Cấp địa chỉ IP qua DHCP', 'Khoảng cách giữa hai Beacon', 'Khởi động AP sau khi mất điện'], 'Nhờ đó máy không phải hỏi lại RADIUS. Việc tạo khoá cũng nhanh hơn.'),
    H('Tắt các tốc độ 1, 2, 5.5, 11 Mbps trên AP giúp gì?', 'Máy ở xa phải chuyển AP sớm hơn', ['AP tự tăng công suất phát sóng', 'Dữ liệu được mã hoá mạnh hơn', 'Số kênh bị nhiễu giảm đi một nửa'], 'Beacon cũng gửi nhanh hơn nên đỡ tốn thời gian phát sóng.'),
  ],
};
