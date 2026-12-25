// scenarios/quizzes-fault.js — câu hỏi cho các kịch bản sự cố s70–s81. Cùng dạng với quizzes-hard.js: H(câu, đáp án đúng, [3 câu sai], giải thích).
const H = (q, right, wrong, explainVi) => ({ q, options: [right, ...wrong], correct: 0, explainVi });

export const FAULT = {
  's70-mtu-blackhole': [
    H('SSH đăng nhập được, nhưng gõ "show running-config" thì đứng hình. Nghi gì đầu tiên?', 'MTU: gói nhỏ qua, gói lớn bị bỏ', ['Sai mật khẩu', 'Hết phiên VTY', 'Sai default gateway'], 'Đăng nhập chỉ dùng gói nhỏ. In nhiều dòng thì server gửi gói đầy cỡ và bị mất trên đường.'),
    H('ping -f -l 1400 qua, ping -f -l 1401 không qua. MTU của đường đi là bao nhiêu?', '1428', ['1400', '1420', '1440'], '1400 byte dữ liệu + 8 byte ICMP + 20 byte IP = 1428.'),
    H('Vì sao không nên chặn toàn bộ ICMP trên firewall?', 'ICMP type 3 code 4 cần cho PMTUD, chặn thì kết nối TCP có thể treo', ['ICMP dùng để phân giải tên miền', 'ICMP chở dữ liệu web', 'Router cần ICMP để định tuyến'], 'Có thể giới hạn ping, nhưng phải cho qua các bản tin báo lỗi.'),
    H('Đường hầm có MTU 1400. Lệnh nào đúng trên cổng tunnel?', 'ip tcp adjust-mss 1360', ['ip tcp adjust-mss 1400', 'ip tcp adjust-mss 1440', 'ip tcp adjust-mss 1372'], '1400 − 20 (IP) − 20 (TCP) = 1360.'),
  ],
  's71-asymmetric-routing': [
    H('Bắt gói trên Firewall B chỉ thấy SYN-ACK, không thấy SYN. Kết luận?', 'Chiều đi không qua Firewall B', ['Server bị SYN flood', 'PC sai DNS', 'Firewall B hỏng phần cứng'], 'Mỗi firewall chỉ thấy một nửa kết nối là dấu hiệu của đường đi không đối xứng.'),
    H('Đường đi không đối xứng gây lỗi ở thiết bị nào?', 'Thiết bị nhớ trạng thái: firewall, NAT, cân bằng tải', ['Mọi router', 'Switch lớp 2', 'Chỉ máy chủ DNS'], 'Router thường chỉ tra bảng định tuyến cho từng gói nên không quan tâm chiều về.'),
    H('Ứng dụng báo "connection refused" thay vì "timed out". Điều này cho biết?', 'Gói đã tới nơi và có RST trả về', ['Gói bị firewall bỏ lặng lẽ', 'Mất cáp', 'Sai mask'], 'Refused nghĩa là có trả lời. Timed out nghĩa là im lặng.'),
  ],
  's72-ospf-exstart': [
    H('show ip ospf neighbor: một bên EXCHANGE, một bên EXSTART, lặp lại mãi. Kiểm gì?', 'MTU hai đầu', ['Hello interval', 'Area ID', 'Router priority'], 'Lệch Hello hoặc area thì đã không lên được 2-WAY.'),
    H('Vì sao lệch MTU mà Hello vẫn thông?', 'Hello nhỏ và không mang trường MTU', ['Hello đi qua TCP', 'Hello được mã hoá', 'Hello bỏ qua cổng vật lý'], 'MTU chỉ xuất hiện trong gói DBD.'),
    H('ip ospf mtu-ignore làm láng giềng lên FULL. Rủi ro còn lại?', 'Gói dữ liệu lớn vẫn bị mất vì MTU vẫn lệch', ['OSPF mất xác thực', 'Hết bộ nhớ LSDB', 'Không còn rủi ro nào'], 'Lệnh chỉ tắt phép kiểm của OSPF, không sửa đường truyền.'),
  ],
  's73-dhcp-relay-missing': [
    H('Trường nào trong gói DHCP cho server biết cần cấp IP thuộc mạng nào khi đi qua relay?', 'giaddr', ['ciaddr', 'siaddr', 'xid'], 'Relay ghi IP cổng phía máy khách vào giaddr.'),
    H('Đã có ip helper-address, server nhận DISCOVER nhưng không trả lời. Nguyên nhân hay gặp?', 'Không có scope khớp với giaddr', ['PC thiếu DNS', 'Cổng PC là trunk', 'Sai native VLAN'], 'Hoặc scope đã hết IP. Xem log DHCP server.'),
    H('Máy nhận địa chỉ 169.254.10.5. Điều gì chắc chắn đúng?', 'Card mạng hoạt động nhưng không nhận được trả lời DHCP', ['Máy đã có Internet', 'DHCP server cấp nhầm', 'Cáp bị đứt'], 'Đứt cáp thì Windows báo Media disconnected và không có địa chỉ này.'),
  ],
  's74-broadcast-storm': [
    H('Log liên tục báo một MAC nhảy qua lại giữa hai cổng. Nghi gì?', 'Có vòng lặp lớp 2', ['Hết IP trong DHCP', 'Sai mật khẩu VTP', 'Lệch múi giờ'], 'Cùng một khung đi vào từ hai hướng nên bảng MAC bị ghi đè liên tục.'),
    H('Vì sao gói IP lặp vòng ở lớp 3 không gây bão kéo dài như ở lớp 2?', 'Gói IP có TTL giảm dần rồi bị bỏ', ['Router không chuyển gói IP', 'IP không có broadcast', 'Router có bảng MAC lớn hơn'], 'Khung Ethernet không có trường đếm chặng.'),
    H('Bảo vệ nào hợp nhất cho cổng nối máy người dùng?', 'PortFast kèm BPDU Guard', ['BPDU Filter', 'Trunk và native VLAN 1', 'Tắt STP'], 'Có ai cắm switch vào, cổng nhận BPDU và tự tắt.'),
  ],
  's75-duplicate-ip': [
    H('arp -a chạy hai lần cho hai MAC khác nhau với cùng một IP máy chủ. Hai khả năng là gì?', 'Trùng IP, hoặc có người ARP spoofing', ['Hỏng DNS, hoặc sai mask', 'Hết băng thông, hoặc lỗi cáp', 'Sai VLAN, hoặc sai gateway'], 'Phân biệt bằng cách tìm chủ của MAC lạ. Cụm HSRP hay NIC teaming cũng có thể đổi MAC một cách hợp lệ.'),
    H('Lệnh nào trên switch cho biết MAC lạ đang ở cổng nào?', 'show mac address-table address', ['show ip route', 'show arp inspection log', 'show vlan brief'], 'Lần theo từng switch tới khi gặp cổng access.'),
    H('Ping thử một IP không thấy trả lời rồi đặt IP đó cho máy mới. Sai ở đâu?', 'Máy đang dùng IP đó có thể chặn ping hoặc đang tắt', ['Ping chỉ chạy với IPv6', 'Phải ping hai lần', 'Không sai'], 'Xem thêm bảng ARP sau khi ping: có MAC nghĩa là có máy. Tốt nhất là tra danh sách IP.'),
  ],
  's76-bgp-route-filtered': [
    H('received-routes có prefix, routes không có. Lỗi ở đâu?', 'Chính sách chiều vào của router mình', ['ISP không quảng bá', 'Phiên BGP chưa lên', 'Sai mật khẩu MD5'], 'Hai lệnh này là trước và sau khi lọc.'),
    H('Cuối mỗi prefix-list có gì?', 'Một dòng ẩn cấm tất cả', ['Một dòng ẩn cho tất cả', 'Không có gì', 'Dòng ghi log'], 'Prefix không khớp dòng nào thì bị loại.'),
    H('Áp chính sách BGP mới mà không làm đứt phiên thì dùng?', 'clear ip bgp ... soft in', ['clear ip bgp *', 'reload', 'shutdown neighbor'], 'Soft in gửi ROUTE-REFRESH để xin lại route.'),
  ],
  's77-rogue-ra': [
    H('Bộ lọc Wireshark nào chỉ hiện Router Advertisement?', 'icmpv6.type == 134', ['icmpv6.type == 128', 'dhcpv6', 'arp.opcode == 2'], '133 là Router Solicitation, 134 là Router Advertisement.'),
    H('Tính năng nào chặn RA từ cổng người dùng?', 'RA Guard', ['DHCP snooping', 'Root Guard', 'Port security'], 'Root Guard thuộc STP. DHCP snooping dành cho DHCPv4.'),
    H('Vì sao trang web vẫn mở được dù IPv6 hỏng?', 'Trình duyệt thử IPv6 rồi chuyển sang IPv4', ['DNS tự sửa', 'IPv6 được đổi thành IPv4 trên switch', 'Web không dùng IP'], 'Cơ chế này gọi là Happy Eyeballs. Nó che lỗi nên người dùng chỉ thấy chậm.'),
  ],
  's78-dns-stale-cache': [
    H('Bản ghi có TTL 86400. Muốn chuyển máy chủ lúc 20 giờ tối thứ Bảy thì hạ TTL khi nào?', 'Trước đó ít nhất 24 giờ', ['Đúng 20 giờ thứ Bảy', 'Sau khi chuyển xong', 'Không cần hạ'], 'Máy đã nhớ bản cũ chỉ hỏi lại khi hết TTL cũ.'),
    H('Trả lời DNS có AA = 0 nghĩa là gì?', 'Không đến từ máy chủ có thẩm quyền, thường là từ cache', ['Trả lời bị giả mạo', 'Tên miền không tồn tại', 'Máy chủ bị lỗi'], 'AA là Authoritative Answer.'),
    H('Đã chạy ipconfig /flushdns mà PC vẫn nhận IP cũ. Vì sao?', 'DNS nội bộ vẫn còn giữ bản cũ', ['Lệnh sai cú pháp', 'PC sai mask', 'Phải đổi IP của PC'], 'Phải xoá từ máy chủ DNS trước, rồi mới tới PC.'),
  ],
  's79-pat-exhaustion': [
    H('Cuộc gọi đang diễn ra vẫn tốt nhưng không mở được trang mới. Kiểu lỗi này gợi ý?', 'Cạn tài nguyên cho phiên mới, ví dụ hết cổng NAT', ['Đứt cáp', 'Sai DNS', 'Sai gateway'], 'Đứt cáp hay sai gateway thì phiên đang chạy cũng hỏng.'),
    H('Tìm máy chiếm nhiều bản dịch NAT nhất trên router IOS bằng gì?', 'Đếm show ip nat translations theo từng IP nội bộ', ['show ip route', 'show spanning-tree', 'show version'], 'NetFlow cũng cho câu trả lời tương tự.'),
    H('Cách nào làm tăng số bản dịch tối đa?', 'Thêm IP public vào NAT pool', ['Tăng băng thông', 'Đổi sang cáp quang', 'Tăng TTL của gói'], 'Mỗi IP public thêm khoảng 64 nghìn cổng cho mỗi giao thức.'),
  ],
  's80-dot1x-reject': [
    H('Switch báo RADIUS timeout chứ không phải reject. Kiểm gì?', 'Đường tới server, shared secret, switch đã khai báo trên server chưa', ['Mật khẩu người dùng', 'Chứng chỉ của PC', 'VLAN của người dùng'], 'Timeout là không có trả lời. Reject là server có trả lời và nói không.'),
    H('Vì sao PC nhận 169.254.x.x khi 802.1X thất bại?', 'Cổng chỉ cho EAPOL qua nên DHCP bị chặn', ['DHCP server hỏng', 'Hết IP', 'Sai DNS'], 'Đừng sửa DHCP khi cổng chưa Authorized.'),
    H('Lý do cụ thể của Access-Reject xem ở đâu?', 'Log trên RADIUS server', ['Trong gói Access-Reject', 'Trên màn hình PC', 'Trong bảng MAC'], 'Gói không ghi lý do để tránh lộ thông tin cho người dò.'),
  ],
  's81-wifi-roaming': [
    H('Ai quyết định khi nào máy khách Wi-Fi chuyển sang AP khác?', 'Máy khách', ['WLC', 'AP đang nối', 'Switch'], '802.11v chỉ cho mạng gợi ý.'),
    H('802.11r rút ngắn phần nào?', 'Xác thực lại và tạo khoá khi chuyển AP', ['Thời gian cấp IP', 'Thời gian phát Beacon', 'Thời gian khởi động AP'], 'Nhờ đó máy không phải hỏi lại RADIUS.'),
    H('Tắt các tốc độ 1, 2, 5.5, 11 Mbps trên AP giúp gì?', 'Máy ở xa không bám được, buộc chuyển AP sớm hơn', ['Tăng công suất phát', 'Mã hoá mạnh hơn', 'Giảm số kênh'], 'Beacon cũng gửi nhanh hơn nên đỡ tốn thời gian phát sóng.'),
  ],
};
