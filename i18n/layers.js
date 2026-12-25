// i18n/layers.js — nội dung mô hình OSI (7 tầng) và TCP/IP (4 tầng) cho ui/osi3d.js. Xếp từ tầng trên cùng xuống.
// osi: các tầng OSI mà tầng này ứng với; ui dựa vào đó để đặt vị trí, pha màu tầng TCP/IP và nối tầng tương ứng.

export const OSI = [
  {
    id: 'osi7', no: 7, osi: [7], name: 'Application', vi: 'Tầng ứng dụng', color: '#f9772b',
    pdu: 'Data (dữ liệu)', addr: 'Tên miền, URL, địa chỉ email',
    sum: 'Tầng gần người dùng nhất. Nó quy định các chương trình nói chuyện với nhau qua mạng bằng lời lẽ gì: xin trang web ra sao, gửi mail thế nào.',
    like: 'Nội dung lá thư bạn viết: "Cho tôi xin bảng giá".',
    jobs: ['Cung cấp giao thức cho ứng dụng: web, email, truyền file, phân giải tên', 'Quy định câu hỏi và câu trả lời, ví dụ GET và mã 200 của HTTP', 'Lưu ý: trình duyệt Chrome không phải là tầng 7; giao thức HTTP mà Chrome dùng mới là tầng 7'],
    proto: [['HTTP/HTTPS', 'web, cổng 80/443'], ['DNS', 'đổi tên miền ra IP, cổng 53'], ['DHCP', 'cấp IP tự động, cổng 67/68'], ['SMTP, IMAP', 'gửi và đọc mail'], ['SSH, SNMP', 'quản trị thiết bị']],
    dev: 'Máy chủ, proxy, tường lửa đọc được tới ứng dụng (NGFW, WAF)',
    send: 'Ứng dụng tạo dữ liệu, ví dụ một yêu cầu HTTP GET, rồi đưa xuống tầng 6.',
    recv: 'Nhận dữ liệu đã giải mã, hiểu yêu cầu và trả kết quả cho người dùng.',
    faults: ['Ping IP được nhưng gõ tên miền không vào: thường do DNS', 'Web báo 404, 500, 503: mạng thông, lỗi nằm ở dịch vụ'],
    check: [['nslookup example.com', 'DNS có trả về IP không'], ['curl -v https://example.com', 'xem từng bước yêu cầu và trả lời']],
  },
  {
    id: 'osi6', no: 6, osi: [6], name: 'Presentation', vi: 'Tầng trình bày', color: '#ee4591',
    pdu: 'Data (dữ liệu)', addr: 'Không dùng địa chỉ',
    sum: 'Lo cho hai bên đọc được dữ liệu của nhau: cùng bảng mã, cùng định dạng, cùng cách nén và mã hoá.',
    like: 'Người phiên dịch: dịch thư sang ngôn ngữ chung và cho vào phong bì có khoá.',
    jobs: ['Chuyển định dạng và bảng mã, ví dụ UTF-8', 'Nén để gửi ít byte hơn', 'Mã hoá khi gửi, giải mã khi nhận'],
    proto: [['TLS', 'mã hoá; hay được xếp ở đây, thực tế nó chạy giữa TCP và ứng dụng'], ['UTF-8, ASCII', 'bảng mã chữ'], ['JPEG, PNG, MPEG', 'định dạng ảnh, video'], ['gzip', 'nén']],
    dev: 'Không có thiết bị riêng; phần mềm trên hai máy tự làm',
    send: 'Đổi dữ liệu sang định dạng chung, nén và mã hoá nếu cần, rồi đưa xuống tầng 5.',
    recv: 'Giải mã, giải nén, đổi về dạng ứng dụng đọc được.',
    faults: ['Chữ tiếng Việt thành ký tự lạ: hai bên khác bảng mã', 'Trình duyệt báo chứng chỉ hết hạn, hoặc hai bên không có chung phiên bản TLS'],
    check: [['openssl s_client -connect example.com:443', 'xem chứng chỉ và phiên bản TLS']],
  },
  {
    id: 'osi5', no: 5, osi: [5], name: 'Session', vi: 'Tầng phiên', color: '#b660f7',
    pdu: 'Data (dữ liệu)', addr: 'Mã phiên (session ID), tuỳ giao thức',
    sum: 'Mở, giữ và đóng một phiên làm việc giữa hai chương trình, để các lượt trao đổi không lẫn vào nhau.',
    like: 'Một cuộc gọi: chào hỏi để bắt đầu, lần lượt nói, rồi chào để kết thúc.',
    jobs: ['Mở và đóng phiên', 'Điều khiển lượt nói: một chiều một lúc hay cả hai chiều cùng lúc', 'Đặt mốc đồng bộ để nối lại từ giữa chừng khi bị đứt'],
    proto: [['NetBIOS', 'phiên chia sẻ file kiểu cũ trên Windows'], ['RPC', 'gọi hàm trên máy khác'], ['SOCKS', 'phiên đi qua proxy']],
    dev: 'Không có thiết bị riêng; hệ điều hành và ứng dụng tự làm',
    send: 'Gắn dữ liệu vào đúng phiên đang mở rồi đưa xuống tầng 4.',
    recv: 'Xác định dữ liệu thuộc phiên nào rồi đưa lên tầng 6.',
    faults: ['Đang dùng thì bị đăng xuất vì phiên hết hạn', 'Ổ mạng tự ngắt sau một lúc không dùng'],
    check: [['net use', 'Windows: các kết nối chia sẻ đang mở']],
  },
  {
    id: 'osi4', no: 4, osi: [4], name: 'Transport', vi: 'Tầng vận chuyển', color: '#7277ff',
    pdu: 'Segment (TCP) hoặc Datagram (UDP)', addr: 'Số cổng (port), từ 0 đến 65535',
    sum: 'Đưa dữ liệu tới đúng chương trình trên máy đích nhờ số cổng, và chọn giao kiểu chắc chắn (TCP) hay giao nhanh (UDP).',
    like: 'Chọn dịch vụ gửi: thư bảo đảm có ký nhận (TCP) hay thư thường (UDP). Số cổng giống số phòng trong toà nhà.',
    jobs: ['TCP chia dữ liệu thành đoạn nhỏ, bên nhận ghép lại đúng thứ tự; UDP gửi nguyên từng gói ứng dụng đưa xuống', 'Dùng cổng nguồn và cổng đích để phân biệt nhiều ứng dụng trên cùng một máy', 'TCP: bắt tay 3 bước, đánh số, xác nhận, gửi lại đoạn mất, điều chỉnh tốc độ theo cửa sổ', 'UDP: không bắt tay, không gửi lại; hợp với gọi thoại, DNS'],
    proto: [['TCP', 'chắc chắn, có thứ tự: web, mail, SSH'], ['UDP', 'nhanh, nhẹ: DNS, DHCP, thoại, video trực tiếp']],
    dev: 'Tường lửa theo dõi trạng thái kết nối, bộ cân bằng tải tầng 4',
    send: 'Gắn header có cổng nguồn, cổng đích (TCP còn cắt dữ liệu và đánh số thứ tự), đưa xuống tầng 3.',
    recv: 'Kiểm lỗi (TCP còn ghép lại đúng thứ tự), rồi giao cho ứng dụng đang mở cổng đó.',
    faults: ['Ping được nhưng không vào được dịch vụ: cổng bị tường lửa chặn hoặc dịch vụ chưa chạy', 'Báo "connection refused": tới được máy nhưng thường không có chương trình nào nghe ở cổng đó'],
    check: [['Test-NetConnection 10.0.0.5 -Port 443', 'Windows: cổng có mở không'], ['netstat -ano', 'các cổng và kết nối đang mở trên máy']],
  },
  {
    id: 'osi3', no: 3, osi: [3], name: 'Network', vi: 'Tầng mạng', color: '#2f90ff',
    pdu: 'Packet (gói tin)', addr: 'Địa chỉ IP (IPv4 32 bit, IPv6 128 bit)',
    sum: 'Đưa gói tin từ mạng này sang mạng khác. Router đọc IP đích rồi chọn đường đi tiếp.',
    like: 'Địa chỉ nhà ghi trên phong bì; mỗi bưu cục nhìn địa chỉ đó để chuyển tới bưu cục kế tiếp.',
    jobs: ['Đánh địa chỉ IP cho máy và chia mạng con (subnet)', 'Định tuyến: tra bảng định tuyến để chọn đường', 'Giảm TTL mỗi lần qua router để gói không chạy vòng mãi', 'Phân mảnh gói IPv4 khi lớn hơn mức đường truyền cho phép (MTU)'],
    proto: [['IPv4, IPv6', 'địa chỉ và chuyển gói'], ['ICMP', 'báo lỗi; ping dùng nó'], ['OSPF, EIGRP', 'các router trao đổi đường đi'], ['IPsec', 'mã hoá gói IP, dùng cho VPN']],
    dev: 'Router, switch layer 3, tường lửa',
    send: 'Gắn header có IP nguồn và IP đích, chọn chặng kế tiếp, đưa xuống tầng 2.',
    recv: 'Xem IP đích: đúng máy mình thì bóc header đưa lên tầng 4; router thì chuyển tiếp.',
    faults: ['Vào được máy cùng mạng nhưng không ra Internet: thường sai hoặc thiếu default gateway', 'Sai subnet mask, trùng IP, router thiếu đường đi hoặc đường về'],
    check: [['ping 8.8.8.8', 'có tới được đích không'], ['tracert 8.8.8.8', 'dừng ở router nào'], ['show ip route', 'Cisco: bảng định tuyến']],
  },
  {
    id: 'osi2', no: 2, osi: [2], name: 'Data Link', vi: 'Tầng liên kết dữ liệu', color: '#0fabc6',
    pdu: 'Frame (khung)', addr: 'Địa chỉ MAC (48 bit)',
    sum: 'Chuyển khung giữa hai thiết bị trên cùng một đoạn mạng. Switch đọc MAC đích để biết đẩy khung ra cổng nào.',
    like: 'Người đưa thư chỉ lo một chặng: từ bưu cục này sang bưu cục kế tiếp. Hết chặng thì đổi người khác.',
    jobs: ['Đóng gói tin vào khung, ghi MAC nguồn và MAC đích', 'Quyết định lúc nào được gửi trên đường truyền dùng chung', 'Phát hiện khung hỏng bằng FCS ở cuối khung; Ethernet chỉ bỏ khung hỏng, không gửi lại', 'Chia VLAN và chống vòng lặp giữa các switch'],
    proto: [['Ethernet (802.3)', 'mạng dây'], ['Wi-Fi (802.11)', 'mạng không dây, gồm cả tầng 1'], ['802.1Q', 'gắn nhãn VLAN'], ['STP, LACP', 'chống vòng lặp, gộp đường'], ['ARP', 'hỏi MAC từ IP; nằm giữa tầng 2 và 3']],
    dev: 'Switch, card mạng, access point',
    send: 'Thêm header (MAC) ở đầu và FCS ở cuối gói tin thành khung, đưa xuống tầng 1.',
    recv: 'Kiểm FCS, xem MAC đích có phải mình không, bóc khung đưa lên tầng 3.',
    faults: ['Hai máy cắm cùng switch mà không thấy nhau: cổng khác VLAN', 'Vòng lặp switch làm cả mạng nghẽn; cổng bị STP chặn', 'Qua mỗi router MAC đổi, còn IP giữ nguyên (nếu không có NAT); nhầm chỗ này là đọc sai gói'],
    check: [['show mac address-table', 'switch học MAC nào ở cổng nào'], ['show vlan brief', 'cổng thuộc VLAN nào'], ['arp -a', 'bảng IP và MAC trên máy tính']],
  },
  {
    id: 'osi1', no: 1, osi: [1], name: 'Physical', vi: 'Tầng vật lý', color: '#12b07a',
    pdu: 'Bit (0 và 1)', addr: 'Không dùng địa chỉ',
    sum: 'Biến các bit 0 và 1 thành tín hiệu điện, ánh sáng hoặc sóng rồi đưa qua cáp hay không khí.',
    like: 'Con đường và chiếc xe chở thư: không biết trong thư viết gì, chỉ lo chở đi.',
    jobs: ['Quy định cáp, đầu cắm, mức điện áp, bước sóng, tần số', 'Quy định tốc độ và khoảng cách tối đa', 'Mã hoá bit thành tín hiệu và đọc lại ở đầu kia'],
    proto: [['1000BASE-T', '1 Gbps, cáp đồng, tối đa 100 m'], ['10GBASE-SR', '10 Gbps, cáp quang đa mode'], ['RJ45, LC', 'đầu cắm cáp đồng, cáp quang'], ['Sóng 2,4 / 5 / 6 GHz', 'phần vô tuyến của Wi-Fi']],
    dev: 'Cáp, module quang (SFP), hub, repeater',
    send: 'Đổi từng bit của khung thành tín hiệu và phát ra đường truyền.',
    recv: 'Đọc tín hiệu, đổi lại thành bit, đưa lên tầng 2.',
    faults: ['Đèn cổng không sáng: lỏng cáp, đứt cáp, cổng bị tắt (shutdown) hoặc hỏng', 'Cáp quá dài, gần nguồn nhiễu, đầu quang bẩn: mạng chậm, lỗi CRC tăng'],
    check: [['show interfaces status', 'cổng nào connected, notconnect, disabled'], ['show interfaces', 'xem số lỗi CRC, input errors']],
  },
];

export const TCPIP = [
  {
    id: 'tcp4', no: 4, osi: [7, 6, 5], name: 'Application', vi: 'Tầng ứng dụng',
    pdu: 'Data (dữ liệu)', addr: 'Tên miền, URL, địa chỉ email',
    sum: 'Gộp ba tầng trên của OSI làm một. Ứng dụng tự lo luôn nội dung, định dạng, mã hoá và phiên làm việc.',
    like: 'Tự tay viết thư, dịch thư và khoá phong bì, không qua ba người khác nhau.',
    jobs: ['Việc của tầng 7 OSI: giao thức cho ứng dụng', 'Việc của tầng 6 OSI: định dạng, nén, mã hoá', 'Việc của tầng 5 OSI: mở, giữ và đóng phiên', 'Lý do gộp: trong thực tế các việc này thường do chính ứng dụng và thư viện của nó làm, không tách thành từng lớp riêng'],
    proto: [['HTTP/HTTPS', 'web'], ['DNS, DHCP', 'tên miền, cấp IP'], ['SMTP, IMAP', 'email'], ['SSH, SNMP, NTP', 'quản trị và đồng bộ giờ'], ['TLS', 'mã hoá, thường tính vào tầng này']],
    dev: 'Máy chủ, proxy, tường lửa đọc được tới ứng dụng',
    send: 'Tạo dữ liệu, định dạng và mã hoá xong rồi giao cho tầng Transport.',
    recv: 'Nhận dữ liệu từ Transport, giải mã và xử lý.',
    faults: ['DNS sai, chứng chỉ hết hạn, dịch vụ báo lỗi 500: đều tính vào tầng này'],
    check: [['nslookup example.com', 'kiểm DNS'], ['curl -v https://example.com', 'kiểm cả TLS và HTTP']],
  },
  {
    id: 'tcp3', no: 3, osi: [4], name: 'Transport', vi: 'Tầng vận chuyển',
    pdu: 'Segment (TCP) hoặc Datagram (UDP)', addr: 'Số cổng (port), từ 0 đến 65535',
    sum: 'Giống tầng 4 của OSI: đưa dữ liệu tới đúng ứng dụng bằng số cổng, qua TCP hoặc UDP.',
    like: 'Chọn thư bảo đảm (TCP) hay thư thường (UDP), và ghi số phòng người nhận.',
    jobs: ['TCP: bắt tay 3 bước, đánh số, xác nhận, gửi lại', 'UDP: gửi ngay, không xác nhận', 'Cho nhiều ứng dụng dùng chung một địa chỉ IP nhờ số cổng'],
    proto: [['TCP', 'web, mail, SSH'], ['UDP', 'DNS, DHCP, thoại'], ['QUIC', 'nền của HTTP/3, chạy trên UDP']],
    dev: 'Tường lửa theo dõi kết nối, bộ cân bằng tải tầng 4',
    send: 'Gắn cổng nguồn và cổng đích (TCP còn chia đoạn), giao cho tầng Internet.',
    recv: 'Giao cho ứng dụng đang mở cổng đích (TCP ghép đủ đoạn trước).',
    faults: ['Ping được nhưng cổng dịch vụ không mở', 'Mất gói nhiều làm TCP gửi lại liên tục nên chậm'],
    check: [['Test-NetConnection 10.0.0.5 -Port 443', 'Windows: thử một cổng'], ['netstat -ano', 'các kết nối đang mở']],
  },
  {
    id: 'tcp2', no: 2, osi: [3], name: 'Internet', vi: 'Tầng Internet',
    pdu: 'Packet (gói tin)', addr: 'Địa chỉ IP',
    sum: 'Giống tầng 3 của OSI: đánh địa chỉ IP và chuyển gói qua nhiều mạng. Đây là tầng nối mọi mạng thành Internet.',
    like: 'Địa chỉ nhà trên phong bì và hệ thống bưu cục chuyển tiếp.',
    jobs: ['Đánh địa chỉ IP', 'Chọn đường qua từng router', 'Cố gắng chuyển nhưng không hứa chắc tới nơi; muốn chắc thì TCP ở tầng trên lo'],
    proto: [['IPv4, IPv6', 'chuyển gói'], ['ICMP', 'ping, báo lỗi'], ['OSPF', 'trao đổi đường đi'], ['IPsec', 'mã hoá cho VPN']],
    dev: 'Router, switch layer 3, tường lửa',
    send: 'Gắn IP nguồn và IP đích, chọn chặng kế tiếp.',
    recv: 'Đúng IP của mình thì đưa lên Transport; router thì chuyển tiếp.',
    faults: ['Sai gateway, sai subnet mask', 'Router thiếu đường đi hoặc đường về'],
    check: [['ping 8.8.8.8', 'tới đích được không'], ['tracert 8.8.8.8', 'dừng ở router nào'], ['show ip route', 'Cisco: bảng định tuyến']],
  },
  {
    id: 'tcp1', no: 1, osi: [2, 1], name: 'Network Access', vi: 'Tầng truy cập mạng',
    pdu: 'Frame (khung), rồi thành bit', addr: 'Địa chỉ MAC',
    sum: 'Gộp tầng 2 và tầng 1 của OSI: từ đóng khung, ghi MAC cho tới phát tín hiệu ra cáp hoặc sóng.',
    like: 'Cả người đưa thư lẫn chiếc xe và con đường của chặng đó.',
    jobs: ['Việc của tầng 2 OSI: khung, MAC, VLAN, phát hiện khung hỏng', 'Việc của tầng 1 OSI: cáp, sóng, tín hiệu, tốc độ', 'Lý do gộp: card mạng và chuẩn như Ethernet hay Wi-Fi lo cả hai phần', 'Tên khác: Link hoặc Network Interface. Có sách tách tầng này làm hai nên gọi là mô hình TCP/IP 5 tầng'],
    proto: [['Ethernet (802.3)', 'mạng dây'], ['Wi-Fi (802.11)', 'mạng không dây'], ['802.1Q, STP', 'VLAN, chống vòng lặp'], ['ARP', 'hỏi MAC từ IP; có sách xếp ở tầng Internet']],
    dev: 'Switch, access point, card mạng, cáp, module quang',
    send: 'Đóng gói IP vào khung, đổi thành tín hiệu và phát đi.',
    recv: 'Đọc tín hiệu thành khung, kiểm lỗi, bóc ra gói IP.',
    faults: ['Lỏng cáp, cổng tắt', 'Cổng sai VLAN, vòng lặp giữa các switch'],
    check: [['show interfaces status', 'trạng thái cổng'], ['show mac address-table', 'MAC học ở cổng nào'], ['arp -a', 'bảng IP và MAC trên máy tính']],
  },
];

// Hành trình một gói tin, đi rồi về. Đi: PC 7→1, switch 1→2→1, router 1→3→1, máy chủ 1→7. Về: ngược lại.
// no: tầng OSI đang xử lý. parts: các phần của gói sau khi tầng đó làm xong. lock: dữ liệu đang được mã hoá. bits: đang ở dạng bit.
// hop: chặng 1 (trước khi router xử lý) hay chặng 2 (sau đó). nat: lời giải thích thay cho text khi router có làm NAT.
// hs: cờ TCP ở các bước bắt tay, cũng bỏ qua được. udp: gói của bản UDP.
// learn: máy mà switch vừa học MAC. arp: 'ask' | 'reply' là các bước hỏi MAC của router, có thể bỏ qua.
const D = ['data'], S = ['tcp', 'data'], P = ['ip', 'tcp', 'data'], F = ['eth', 'ip', 'tcp', 'data', 'fcs'];
const T = ['eth', 'tag', 'ip', 'tcp', 'data', 'fcs']; // khung trên đường trunk giữa switch và router: có nhãn VLAN 802.1Q
const SENDER = [[7, D], [6, D], [5, D], [4, S], [3, P], [2, F], [1, F, true]].map(([no, parts, bits]) => ({ dir: 'down', no, parts, bits }));
const through = (into, out) => [{ dir: 'up', no: 1, parts: into, bits: true }, { dir: 'down', no: 2, parts: out }, { dir: 'down', no: 1, parts: out, bits: true }];
const route = (into, out) => [{ dir: 'up', no: 1, parts: into, bits: true }, { dir: 'up', no: 2, parts: P }, { dir: 'down', no: 3, parts: P }, { dir: 'down', no: 2, parts: out }, { dir: 'down', no: 1, parts: out, bits: true }];
const RECEIVER = [[1, F, true], [2, P], [3, S], [4, D], [5, D], [6, D], [7, D]].map(([no, parts, bits]) => ({ dir: 'up', no, parts, bits }));
const SHAPE = { pc: [SENDER, RECEIVER], switch: [through(F, T), through(T, F)], router: [route(T, F), route(F, T)], server: [RECEIVER, SENDER] };

const GO = {
  pc: [
    'Trình duyệt tạo yêu cầu HTTP: "cho tôi xin trang chủ". Đây là dữ liệu gốc.',
    'Dữ liệu được mã hoá bằng TLS. Từ đây người ở giữa đường không đọc được nội dung.',
    'Dữ liệu được gắn vào đúng phiên đang mở với máy chủ. Thực tế ứng dụng tự lo việc này.',
    'Gắn header TCP: cổng nguồn, cổng đích, số thứ tự. Giờ gọi là segment.',
    'Gắn header IP: IP nguồn và IP đích. Máy chủ ở mạng khác nên phải nhờ router. Giờ gọi là packet.',
    'Gắn header Ethernet ở đầu và FCS ở cuối. MAC đích là của router, chưa phải của máy chủ. Giờ gọi là frame.',
    'Cả khung thành dãy bit 0 và 1, phát ra cáp hoặc sóng.',
  ],
  switch: [
    'Switch nhận tín hiệu ở cổng Gi0/1 và đọc lại thành bit.',
    'Ghi MAC nguồn (PC) vào cổng Gi0/1. MAC đích là router, ở cổng trunk Gi0/24, nên gắn thêm nhãn VLAN 10 rồi đẩy ra đó. Hai địa chỉ MAC giữ nguyên.',
    'Phát khung ra cổng Gi0/24, về phía router.',
  ],
  router: [
    'Router nhận tín hiệu ở cổng vào và đọc lại thành bit.',
    'Kiểm FCS, thấy MAC đích là của mình nên nhận. Bỏ khung Ethernet cũ, cả nhãn VLAN.',
    'Đọc IP đích, tra bảng định tuyến, trừ TTL từ 64 còn 63. Router không đụng tới TCP và dữ liệu.',
    'Đóng khung mới: MAC nguồn giờ là router, MAC đích là máy chủ (router cũng tra bảng ARP của nó). Header IP không đổi nữa.',
    'Phát khung mới ra cổng đi về phía máy chủ.',
  ],
  server: [
    'Card mạng của máy chủ nhận tín hiệu và đọc lại thành bit.',
    'Kiểm FCS thấy khung không hỏng, MAC đích đúng là mình. Bỏ header Ethernet và FCS.',
    'IP đích đúng là mình. Bỏ header IP, thấy bên trong là TCP nên đưa lên tầng 4.',
    'Xếp đúng thứ tự, gửi ACK báo đã nhận. Bỏ header TCP, đưa cho chương trình ở cổng 443.',
    'Xác định dữ liệu thuộc phiên nào.',
    'Giải mã TLS, đọc lại được nội dung gốc.',
    'Máy chủ web đọc yêu cầu và chuẩn bị trang. Các bước sau là chiều trả lời.',
  ],
};
const BACK = {
  server: [
    'Máy chủ web tạo câu trả lời: mã 200 OK kèm nội dung trang.',
    'Mã hoá câu trả lời bằng khoá chung đã thống nhất lúc bắt tay TLS.',
    'Gắn đúng phiên của bạn, để không trả nhầm cho người khác.',
    'Gắn header TCP, hai cổng đảo lại: nguồn là 443, đích là cổng mà yêu cầu đã dùng. Nội dung dài thì cắt thành nhiều segment.',
    'Gắn header IP: nguồn là máy chủ, đích là địa chỉ đã gửi yêu cầu. TTL bắt đầu lại từ 64.',
    'Đóng khung. MAC đích là của router, vì PC ở mạng khác.',
    'Cả khung thành dãy bit, phát ra đường truyền.',
  ],
  router: [
    'Router nhận tín hiệu ở cổng phía máy chủ.',
    'MAC đích đúng là router nên nhận. Bỏ khung cũ.',
    'Đọc IP đích, thấy mạng của PC nối trực tiếp với mình. Trừ TTL từ 64 còn 63.',
    'Đóng khung mới: MAC nguồn là router, MAC đích là PC. Đường này là trunk nên có gắn nhãn VLAN 10.',
    'Phát khung ra cổng phía switch.',
  ],
  switch: [
    'Switch nhận tín hiệu ở cổng Gi0/24, phía router.',
    'MAC nguồn là router, đúng cổng Gi0/24. MAC đích là PC, ở cổng access Gi0/1, nên bỏ nhãn VLAN rồi chỉ đẩy ra cổng đó.',
    'Phát khung ra cổng Gi0/1, về PC.',
  ],
  pc: [
    'Card mạng của PC nhận tín hiệu và đọc lại thành bit.',
    'Kiểm FCS, MAC đích đúng là mình. Bỏ header Ethernet và FCS.',
    'IP đích đúng là mình. Bỏ header IP, đưa lên TCP.',
    'Xếp đúng thứ tự, gửi ACK, bỏ header TCP. Nhờ số cổng mà biết giao cho trình duyệt.',
    'Dữ liệu thuộc đúng phiên đang mở.',
    'Giải mã TLS, đọc lại được nội dung.',
    'Trình duyệt đọc HTML và vẽ trang lên màn hình. Xong một lượt hỏi và đáp.',
  ],
};
const NAT_TEXT = [
  'Tra bảng định tuyến, trừ TTL. Rồi NAT: đổi nguồn 192.168.1.10:51000 thành 203.0.113.5:40001. Bảng NAT giữ cặp này để lát nữa đổi ngược lại.',
  'Tra bảng NAT: cổng 40001 là của PC. Đổi đích 203.0.113.5:40001 về 192.168.1.10:51000, trừ TTL còn 63.',
];

function leg(texts, back) {
  let hop = 1;
  const steps = Object.entries(texts).flatMap(([host, lines]) => SHAPE[host][+back].map((shape, i) => {
    const routing = host === 'router' && shape.no === 3;
    if (routing) hop = 2;
    return { ...shape, host, back, hop, text: lines[i], ...(routing && { nat: NAT_TEXT[+back] }), ...(host === 'switch' && shape.no === 2 && { learn: back ? 'router' : 'pc' }) };
  }));
  // mã hoá ở tầng 6 bên gửi, giải mã ở tầng 6 bên nhận (hai bước cuối đã đọc được)
  return steps.map((j, i) => ({ ...j, lock: i > 0 && i < steps.length - 2 }));
}
export const JOURNEY = [...leg(GO, false), ...leg(BACK, true)];

// Trước khi đóng được khung đầu tiên, PC phải hỏi MAC của router.
const A = ['eth', 'arp', 'fcs'], AT = ['eth', 'tag', 'arp', 'fcs'];
const ARP = [
  { host: 'pc', dir: 'down', arp: 'ask', text: 'PC chưa biết MAC của router nên phải hỏi bằng ARP. MAC đích là broadcast, tức là gửi cho mọi máy.' },
  { host: 'switch', dir: 'down', arp: 'ask', learn: 'pc', parts: AT, text: 'Ghi MAC của PC vào cổng Gi0/1. Vì là broadcast nên chép câu hỏi ra mọi cổng cùng VLAN 10, trừ cổng vừa nhận.' },
  { host: 'router', dir: 'up', arp: 'ask', parts: AT, text: 'Đúng IP của mình nên router trả lời riêng cho PC, kèm MAC của nó. Các máy khác thấy không phải mình thì bỏ qua.' },
  { host: 'switch', dir: 'down', arp: 'reply', learn: 'router', text: 'Ghi MAC của router vào cổng Gi0/24. Đã biết PC ở Gi0/1 nên chỉ gửi ra đúng cổng đó.' },
  { host: 'pc', dir: 'up', arp: 'reply', text: 'PC ghi MAC của router vào bảng ARP. Giờ mới đóng khung cho gói IP đang chờ được.' },
].map((j) => ({ parts: A, ...j, no: 2, back: false, hop: 1 }));

// TCP mở kết nối trước khi gửi dữ liệu. Vẽ tắt: chỉ hiện ở tầng 4 của hai đầu.
const HANDSHAKE = [
  { host: 'pc', dir: 'down', hs: 'SYN', text: 'Chưa gửi dữ liệu vội: TCP phải mở kết nối trước. PC gửi SYN để xin mở. Gói này cũng qua switch và router, ở đây vẽ tắt.' },
  { host: 'server', dir: 'up', hs: 'SYN', learn: 'pc', text: 'Máy chủ nhận SYN. Cổng 443 đang có chương trình chờ nên đồng ý.' },
  { host: 'server', dir: 'down', hs: 'SYN, ACK', text: 'Máy chủ trả SYN, ACK: "đã nhận lời xin, và tôi cũng xin mở chiều ngược lại".' },
  { host: 'pc', dir: 'up', hs: 'SYN, ACK', learn: 'router', text: 'PC nhận SYN, ACK. Vậy là hai chiều đều thông.' },
  { host: 'pc', dir: 'down', hs: 'ACK', text: 'PC gửi ACK, kết nối đã mở. Ngoài đời, bước mã hoá TLS chỉ bắt đầu từ sau chỗ này.' },
].map((j) => ({ parts: ['tcp'], ...j, no: 4, back: false, hop: 1 }));

// Bản UDP: PC hỏi DNS thay vì mở trang web. Chỉ ghi các bước khác bản TCP, khoá là chiều-máy-tầng.
const UDP_TEXT = {
  'go-pc-7': 'PC cần biết IP của shop.example.com nên tạo một câu hỏi DNS. Ở ví dụ này máy chủ DNS (10.0.0.53) nằm ở mạng khác. Đây là dữ liệu gốc.',
  'go-pc-6': 'Câu hỏi viết theo khuôn của DNS. DNS thường không mã hoá, nên người ở giữa đường đọc được.',
  'go-pc-5': 'UDP không có phiên hay kết nối: hỏi một câu, nhận một câu là xong.',
  'go-pc-4': 'Gắn header UDP, chỉ 8 byte. Không bắt tay, không số thứ tự, gửi luôn. Giờ gọi là datagram.',
  'go-router-3': 'Đọc IP đích, tra bảng định tuyến, trừ TTL từ 64 còn 63. Với router, bên trong là TCP hay UDP cũng vậy.',
  'go-server-3': 'IP đích đúng là mình. Bỏ header IP, thấy bên trong là UDP nên đưa lên tầng 4.',
  'go-server-4': 'Kiểm checksum, bỏ header UDP, đưa cho chương trình ở cổng 53. Không gửi ACK báo đã nhận.',
  'go-server-5': 'Không có phiên nào để tìm, nên chuyển thẳng lên trên.',
  'go-server-6': 'Đọc câu hỏi theo khuôn DNS, không phải giải mã gì.',
  'go-server-7': 'Máy chủ DNS tìm ra shop.example.com là 10.0.0.5. Các bước sau là chiều trả lời.',
  'back-server-7': 'Máy chủ DNS soạn câu trả lời: shop.example.com có IP 10.0.0.5.',
  'back-server-6': 'Viết câu trả lời theo khuôn DNS, vẫn không mã hoá.',
  'back-server-5': 'Không cần gắn phiên. PC nhận ra câu trả lời nhờ mã số ID giống câu hỏi.',
  'back-server-4': 'Gắn header UDP, hai cổng đảo lại: nguồn là 53. Nếu gói này mất, UDP không gửi lại.',
  'back-pc-3': 'IP đích đúng là mình. Bỏ header IP, đưa lên UDP.',
  'back-pc-4': 'Kiểm checksum, bỏ header UDP. Nhờ số cổng mà biết giao cho chương trình nào.',
  'back-pc-5': 'So mã số ID, đúng là câu trả lời cho câu vừa hỏi.',
  'back-pc-6': 'Đọc câu trả lời theo khuôn DNS.',
  'back-pc-7': 'Có IP rồi. Cả lượt chỉ tốn 2 gói tin. Nếu dùng TCP thì phải thêm 3 gói bắt tay và các gói ACK.',
};
const UDP = JOURNEY.map((j) => ({ ...j, udp: true, lock: false, parts: j.parts.map((p) => (p === 'tcp' ? 'udp' : p)), text: UDP_TEXT[`${j.back ? 'back' : 'go'}-${j.host}-${j.no}`] ?? j.text }));

// Hai lỗi làm sai chính địa chỉ ghi trong gói.
const TWIST = {
  wrongip: (j) => ({ ...j, pcIp: '192.168.10.10' }),
  dupip: (j) => (j.back && j.hop === 2 ? { ...j, toPrinter: true, ...(j.host === 'router' && j.no === 2 && { text: 'Đóng khung mới. Nhưng bảng ARP đang ghi MAC của máy in cho IP 192.168.1.10, nên MAC đích bị sai.' }) } : j),
};

/** Các bước sẽ đi: có hay không phần hỏi ARP và bắt tay TCP (hs), bản UDP, và cắt ở chỗ bị kẹt nếu có lỗi (một mục của FAULTS). */
export function journey({ arp = false, hs = false, udp = false, fault = null } = {}) {
  const base = udp ? UDP : JOURNEY;
  // Bắt tay vẽ tắt nên chỉ hiện khi nó đi trót lọt, hoặc khi lỗi nằm đúng ở tầng 4 của máy chủ.
  const shake = hs && !udp && (!fault || (fault.host === 'server' && fault.no === 4) || (fault.back && fault.no > 4));
  // Lỗi tầng 1 thì ngay ARP cũng không đi được, nên bỏ phần ARP để gói dừng đúng ở tầng 1.
  const first = base.findIndex((j) => j.no === (shake ? 4 : 2));
  const all = [...base.slice(0, first), ...(arp && fault?.no !== 1 ? ARP : []), ...(shake ? HANDSHAKE : []), ...base.slice(first)];
  if (!fault) return all;
  const cut = all.slice(0, all.findIndex((j) => j.host === fault.host && j.no === fault.no && j.back === fault.back) + 1);
  return TWIST[fault.id] ? cut.map(TWIST[fault.id]) : cut;
}

/** Các chặng để nhảy nhanh: [tên, bước bắt đầu]. Lỗi cắt mất chặng nào thì chặng đó không có. */
export function chapters(path) {
  const at = (test) => path.findIndex((j) => !j.arp && !j.hs && test(j));
  const ready = path.findLastIndex((j) => j.arp || j.hs) + 1; // xong phần chuẩn bị
  return [
    ['PC', 0],
    ['ARP', path.findIndex((j) => j.arp)],
    ['Bắt tay', path.findIndex((j) => j.hs)],
    ['Gửi', ready || at((j) => j.host === 'pc' && j.no === 2 && !j.back)],
    ['Switch', at((j) => j.host === 'switch')],
    ['Router', at((j) => j.host === 'router')],
    ['Máy chủ', at((j) => j.host === 'server')],
    ['Chiều về', at((j) => j.back)],
  ].filter(([, i]) => i >= 0 && i < path.length);
}

/** Những gì switch và PC đã học được tính tới bước `at`. */
export function learned(path, at, fault = null) {
  const seen = path.slice(0, at + 1), knows = (who) => seen.some((j) => j.learn === who);
  return {
    mac: [
      knows('pc') && { name: 'PC', port: 'Gi0/1', vlan: fault?.id === 'vlan' ? 20 : 10 },
      knows('router') && { name: 'Router', port: 'Gi0/24', vlan: 10 },
    ].filter(Boolean),
    nat: seen.some((j) => j.nat || (j.hs && j.host === 'server')), // router đã ghi bảng NAT (chỉ dùng khi bật NAT)
    arp: !path.some((j) => j.arp) || seen.some((j) => j.arp === 'reply' && j.host === 'pc'),
  };
}

/** Gói đang ở đoạn nào. near: giữa PC và router. outside: phía ngoài NAT, nơi địa chỉ PC đã bị thay. */
export const side = (j, nat = false) => ({ near: j.hop === (j.back ? 2 : 1), outside: nat && (j.hs ? j.host === 'server' : j.hop === (j.back ? 1 : 2)) });

/** Địa chỉ đang ghi trong gói ở một bước: các cặp [phần, chữ hiển thị]. */
export function addresses(j, nat) {
  if (j.bits) return [];
  if (j.arp) return j.arp === 'ask' ? [['eth', 'MAC: PC → mọi máy'], ['arp', 'Ai có IP 192.168.1.1?']] : [['eth', 'MAC: Router → PC'], ['arp', '192.168.1.1 là tôi']];
  const { near, outside } = side(j, nat), port = outside ? 40001 : 51000;
  if (j.hs) return [['tcp', `Cờ: ${j.hs}`], ['tcp', j.hs === 'SYN, ACK' ? `Cổng: 443 → ${port}` : `Cổng: ${port} → 443`]];
  const way = (a, b) => (j.back ? `${b} → ${a}` : `${a} → ${b}`);
  return [
    ['eth', `MAC: ${near ? way(j.toPrinter ? 'Máy in' : 'PC', 'Router') : way('Router', 'Máy chủ')}`],
    ['ip', `IP: ${way(outside ? 'Router' : 'PC', 'Máy chủ')}, TTL ${j.hop === 1 ? 64 : 63}`],
    [j.udp ? 'udp' : 'tcp', `Cổng: ${way(port, j.udp ? 53 : 443)}`],
  ].filter(([part]) => j.parts.includes(part));
}
