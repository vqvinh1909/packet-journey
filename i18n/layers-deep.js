// i18n/layers-deep.js — phần kiến thức sâu của từng tầng cho ui/osi3d.js (bản tóm tắt nằm ở i18n/layers.js).
// deep: [tiêu đề, đoạn giải thích]; tables: [tên bảng, các hàng [mục, nghĩa]]; ex: ví dụ từng bước; mix: chỗ dễ nhầm; qa: [câu hỏi, đáp án].
// fig: hình minh hoạ. seq: hai bên a, b trao đổi, '>' là a gửi b. path: các chặng nối tiếp. fields: ô trong header, số là độ rộng tương đối.
// wave: dãy bit vẽ thành tín hiệu.

export const DEEP = {
  osi7: {
    fig: [
      { type: 'seq', title: 'Hỏi DNS rồi mới xin trang web', a: 'Máy bạn', b: 'DNS, rồi máy chủ web', msgs: [['>', 'DNS: IP của example.com là gì?'], ['<', 'DNS: là 203.0.113.10'], ['>', 'HTTP: GET / (tới 203.0.113.10)'], ['<', 'HTTP: 200 OK và nội dung trang']] },
      { type: 'seq', title: 'DHCP cấp IP: 4 bước DORA', a: 'Máy mới cắm', b: 'Máy chủ DHCP', msgs: [['>', 'Discover: có ai cấp IP không?'], ['<', 'Offer: dùng 192.168.1.50 nhé'], ['>', 'Request: tôi xin 192.168.1.50'], ['<', 'Acknowledge: chốt, kèm gateway và DNS']] },
    ],
    deep: [
      ['Mở một trang web thì tầng 7 làm gì', 'Trình duyệt hỏi DNS để đổi tên miền ra IP. Khi kết nối và mã hoá đã xong, nó gửi yêu cầu HTTP. Máy chủ trả về mã trạng thái, các dòng header và nội dung trang.'],
      ['DNS đổi tên ra IP thế nào', 'Máy bạn hỏi máy chủ DNS đã cấu hình (resolver). Nếu chưa biết, resolver lần lượt hỏi máy chủ gốc, máy chủ quản lý .com, rồi máy chủ của example.com. Kết quả được nhớ tạm trong thời gian gọi là TTL.'],
      ['DHCP cấp IP qua 4 bước DORA', 'Discover: máy hỏi có ai cấp IP không. Offer: máy chủ mời một IP. Request: máy xin đúng IP đó. Acknowledge: máy chủ chốt. Ngoài IP còn có subnet mask, default gateway và DNS.'],
      ['Client-server và ngang hàng', 'Web, mail, DNS theo kiểu client hỏi, server trả lời. Kiểu ngang hàng (peer-to-peer) như BitTorrent thì máy nào cũng vừa hỏi vừa trả lời.'],
    ],
    tables: [
      ['Một yêu cầu HTTP/1.1 trông thế này', [['GET /index.html HTTP/1.1', 'xin trang index.html'], ['Host: example.com', 'tên miền cần xin; một máy chủ có thể chứa nhiều trang'], ['Accept-Language: vi', 'muốn nội dung tiếng Việt']]],
      ['Mã trạng thái HTTP', [['2xx', 'thành công, ví dụ 200'], ['3xx', 'chuyển hướng, ví dụ 301'], ['4xx', 'lỗi phía người gọi: 403 bị cấm, 404 không có trang'], ['5xx', 'lỗi phía máy chủ: 500 lỗi bên trong, 503 tạm không phục vụ']]],
      ['Bản ghi DNS hay gặp', [['A', 'tên ra IPv4'], ['AAAA', 'tên ra IPv6'], ['CNAME', 'bí danh trỏ sang tên khác'], ['MX', 'máy chủ nhận mail của tên miền']]],
    ],
    ex: ['Bạn gõ https://example.com', 'Máy hỏi DNS, nhận được một địa chỉ IP', 'Trình duyệt gửi GET / kèm Host: example.com', 'Máy chủ trả 200 OK kèm mã HTML', 'Trình duyệt đọc HTML rồi xin tiếp ảnh, CSS, JavaScript'],
    mix: ['HTTPS không phải giao thức khác hẳn: đó là HTTP chạy bên trong lớp mã hoá TLS.', 'DNS không chỉ dùng UDP. Câu trả lời quá dài hoặc khi đồng bộ vùng (zone transfer) thì dùng TCP, cũng cổng 53.', 'Phần mềm không phải tầng 7. Outlook là phần mềm; SMTP và IMAP mà nó dùng mới thuộc tầng 7.'],
    qa: [['Ping 8.8.8.8 được nhưng không mở được trang nào bằng tên miền. Kiểm tra gì trước?', 'Kiểm DNS bằng nslookup. Đường mạng tới Internet đã thông, chỉ khâu đổi tên ra IP có vấn đề.'], ['Trang web báo 503 thì có nên đi kiểm cáp mạng không?', 'Không. Nhận được mã 503 nghĩa là yêu cầu đã tới một máy chủ và nó đã trả lời, nên cần xem dịch vụ phía máy chủ.']],
  },
  osi6: {
    fig: [
      { type: 'seq', title: 'Bắt tay TLS 1.3 (rút gọn)', a: 'Trình duyệt', b: 'Máy chủ', msgs: [['>', 'ClientHello: các bộ mã tôi hỗ trợ, phần khoá của tôi'], ['<', 'ServerHello: chọn bộ mã này, phần khoá của tôi, chứng chỉ'], ['>', 'Finished: chứng chỉ hợp lệ, đã tính ra khoá chung'], ['>', '🔒 HTTP GET đã mã hoá'], ['<', '🔒 200 OK đã mã hoá']] },
    ],
    deep: [
      ['Từ chữ thành byte', 'Máy chỉ truyền byte nên phải có bảng mã chung. Trong UTF-8, chữ "A" là 1 byte (41), còn chữ "ế" là 3 byte (E1 BA BF). Bên nhận đọc bằng bảng mã khác thì sẽ ra ký tự lạ.'],
      ['TLS mã hoá thế nào', 'Hai bên dùng cặp khoá công khai và khoá riêng để xác thực và thống nhất một khoá chung. Sau đó dữ liệu được mã hoá bằng khoá chung đó (ví dụ AES) vì cách này nhanh hơn nhiều.'],
      ['Chứng chỉ để làm gì', 'Chứng chỉ chứng minh khoá công khai đúng là của tên miền đó. Trình duyệt kiểm ba điều: đúng tên miền, còn hạn, và do tổ chức nó tin cậy (CA) ký.'],
      ['Nén có hai kiểu', 'Không mất dữ liệu: giải nén ra y hệt, như gzip, PNG. Có mất dữ liệu: bỏ bớt chi tiết mắt tai khó nhận ra, như JPEG, MP3.'],
    ],
    tables: [
      ['Các định dạng hay gặp', [['Chữ', 'ASCII, UTF-8'], ['Ảnh', 'JPEG, PNG, WebP'], ['Âm thanh, video', 'MP3, AAC, H.264'], ['Dữ liệu có cấu trúc', 'JSON, XML, ASN.1']]],
      ['Ba việc hay bị gọi lẫn', [['Encoding (Base64, UTF-8)', 'đổi cách viết, ai cũng đổi ngược được'], ['Encryption (AES)', 'cần đúng khoá mới đọc được'], ['Hashing (SHA-256)', 'tạo dấu vân tay, không dịch ngược được']]],
    ],
    ex: ['Trình duyệt gửi ClientHello: các phiên bản TLS và bộ mã nó hỗ trợ', 'Máy chủ chọn một bộ mã rồi gửi chứng chỉ', 'Trình duyệt kiểm chứng chỉ', 'Hai bên tính ra cùng một khoá chung', 'Từ đây mọi yêu cầu HTTP đều được mã hoá'],
    mix: ['Base64 không phải mã hoá bảo mật. Ai cũng giải ngược được trong một giây.', 'TLS không nằm gọn trong một tầng OSI. Sách xếp vào tầng 6 hoặc tầng 5; thực tế nó chạy trên TCP và dưới HTTP.', 'Biểu tượng ổ khoá chỉ cho biết đường truyền được mã hoá, không bảo đảm trang web là thật thà.'],
    qa: [['File JSON có tên tiếng Việt mở ra thành "Nguyá»…n". Vì sao?', 'File lưu bằng UTF-8 nhưng bị đọc bằng bảng mã khác (thường là Windows-1252). Dữ liệu không hỏng, chỉ cần đọc lại bằng UTF-8.'], ['Vì sao TLS không dùng luôn khoá công khai để mã hoá toàn bộ dữ liệu?', 'Vì chậm. Nó chỉ dùng loại khoá đó lúc đầu để xác thực và thống nhất khoá chung, rồi dùng khoá chung cho dữ liệu.']],
  },
  osi5: {
    fig: [
      { type: 'seq', title: 'Vòng đời một phiên', a: 'Máy bạn', b: 'Máy chủ file', msgs: [['>', 'Mở phiên: tên và thông tin đăng nhập'], ['<', 'Đồng ý, mã phiên là 7F2A'], ['>', 'Phiên 7F2A: đọc file bao-cao.xlsx'], ['<', 'Phiên 7F2A: đây là nội dung'], ['>', 'Đóng phiên 7F2A']] },
    ],
    deep: [
      ['Ba giai đoạn của một phiên', 'Mở phiên: hai bên đồng ý nói chuyện, có thể kèm đăng nhập. Giữ phiên: trao đổi dữ liệu, thỉnh thoảng báo "tôi vẫn còn đây". Đóng phiên: kết thúc gọn gàng và giải phóng tài nguyên.'],
      ['Ba kiểu nói chuyện', 'Simplex: chỉ một chiều, như loa phát thanh. Half-duplex: hai chiều nhưng lần lượt, như bộ đàm. Full-duplex: hai chiều cùng lúc, như điện thoại.'],
      ['Mốc đồng bộ', 'Khi chép file 1 GB có đặt mốc mỗi 100 MB mà đứt ở 750 MB, hai bên nối lại từ mốc 700 MB thay vì chép lại từ đầu.'],
      ['Phiên khác kết nối TCP', 'Bạn đăng nhập một trang web cả ngày là một phiên, dù trong ngày đó trình duyệt đã mở và đóng nhiều kết nối TCP. Web giữ phiên bằng cookie, do chính ứng dụng lo.'],
    ],
    tables: [
      ['Phiên trong thực tế', [['Đăng nhập web', 'cookie chứa mã phiên'], ['Ổ mạng Windows (SMB)', 'phiên gắn với tài khoản đăng nhập'], ['Cuộc gọi IP', 'SIP mở và kết thúc cuộc gọi; SIP là giao thức tầng ứng dụng'], ['Truy cập từ xa (SSH)', 'một phiên có thể mở nhiều kênh']]],
    ],
    ex: ['Bạn mở ổ mạng \\\\server\\data', 'Máy tính kết nối tới máy chủ file và gửi thông tin đăng nhập', 'Máy chủ tạo một phiên cho tài khoản của bạn', 'Bạn mở, sửa nhiều file trong cùng phiên đó', 'Không dùng một lúc lâu thì máy chủ đóng phiên; mở lại thì tạo phiên mới'],
    mix: ['Rất ít giao thức ngày nay nằm riêng ở tầng 5. Việc của nó thường do ứng dụng làm, đó là lý do TCP/IP bỏ tầng này.', 'Half-duplex, full-duplex ở tầng 5 nói về lượt trao đổi giữa hai chương trình; half/full-duplex ở cổng switch là chuyện của tầng 1 và 2.'],
    qa: [['Rút dây mạng 5 giây rồi cắm lại, trang web vẫn còn đăng nhập. Vì sao?', 'Mã phiên nằm trong cookie ở trình duyệt và trên máy chủ. Kết nối TCP có thể mất, nhưng phiên đăng nhập vẫn còn hạn.'], ['Bộ đàm là kiểu hội thoại nào?', 'Half-duplex: cả hai đều nói được nhưng mỗi lúc chỉ một người.']],
  },
  osi4: {
    fig: [
      { type: 'seq', title: 'Bắt tay 3 bước', a: 'Máy bạn', b: 'Máy chủ', msgs: [['>', 'SYN, số của tôi là 100'], ['<', 'SYN-ACK, số của tôi là 300, chờ 101'], ['>', 'ACK, chờ 301']] },
      { type: 'seq', title: 'Mất một đoạn, TCP gửi lại', a: 'Bên gửi', b: 'Bên nhận', msgs: [['>', 'Đoạn 1: byte 1 đến 1000'], ['x', 'Đoạn 2: byte 1001 đến 2000 (mất)'], ['>', 'Đoạn 3: byte 2001 đến 3000'], ['<', 'ACK 1001: vẫn chờ byte 1001'], ['>', 'Gửi lại đoạn 2'], ['<', 'ACK 3001: đã đủ tới byte 3000']] },
      { type: 'fields', title: 'Header TCP, mỗi hàng 32 bit', rows: [[['Source port', 16], ['Destination port', 16]], [['Sequence number', 32]], [['Acknowledgment number', 32]], [['Offset, dự phòng', 8], ['Flags', 8], ['Window', 16]], [['Checksum', 16], ['Urgent pointer', 16]]] },
      { type: 'fields', title: 'Header UDP, mỗi hàng 32 bit', rows: [[['Source port', 16], ['Destination port', 16]], [['Length', 16], ['Checksum', 16]]] },
    ],
    deep: [
      ['Bắt tay 3 bước', 'Máy A gửi SYN kèm số thứ tự x. Máy B trả SYN-ACK, số của nó là y và xác nhận x+1. Máy A gửi ACK xác nhận y+1. Xong ba bước, hai bên biết chắc đều gửi và nhận được.'],
      ['Số thứ tự và ACK', 'TCP đánh số theo từng byte. ACK 1001 nghĩa là "tôi đã nhận đủ tới byte 1000, hãy gửi từ byte 1001".'],
      ['Mất gói thì sao', 'Bên gửi gửi lại khi chờ quá lâu không thấy ACK, hoặc khi nhận ba ACK trùng nhau (dấu hiệu một đoạn ở giữa bị mất).'],
      ['Hai cách giữ tốc độ vừa phải', 'Điều khiển luồng: bên nhận báo cửa sổ (window), tức còn chứa được bao nhiêu byte. Điều khiển tắc nghẽn: bên gửi tự dò, bắt đầu chậm rồi tăng dần, thấy mất gói thì giảm.'],
      ['Đóng kết nối', 'Đóng bình thường: mỗi chiều gửi FIN và nhận ACK. Cắt ngang: gửi RST, bên kia dừng ngay.'],
      ['Một kết nối được nhận ra bằng gì', 'Bằng giao thức cùng bốn giá trị: IP nguồn, cổng nguồn, IP đích, cổng đích. Vì vậy mở 10 tab tới cùng một trang vẫn không lẫn, do cổng nguồn khác nhau.'],
    ],
    tables: [
      ['Header TCP (ít nhất 20 byte)', [['Source port, Destination port', '16 bit mỗi trường, cổng nguồn và cổng đích'], ['Sequence number', '32 bit, số thứ tự byte đầu của đoạn'], ['Acknowledgment number', '32 bit, byte kế tiếp đang chờ'], ['Flags', 'SYN, ACK, FIN, RST, PSH, URG...'], ['Window', '16 bit, còn nhận được bao nhiêu byte'], ['Checksum', '16 bit, phát hiện lỗi']]],
      ['Header UDP (8 byte)', [['Source port, Destination port', '16 bit mỗi trường'], ['Length', '16 bit, độ dài cả header và dữ liệu'], ['Checksum', '16 bit, phát hiện lỗi']]],
      ['Các dải cổng', [['0 đến 1023', 'dịch vụ phổ biến: 22 SSH, 53 DNS, 80 HTTP, 443 HTTPS'], ['1024 đến 49151', 'đăng ký cho ứng dụng: 3306 MySQL, 3389 RDP'], ['49152 đến 65535', 'cổng tạm, thường dùng làm cổng nguồn']]],
    ],
    ex: ['Máy bạn chọn cổng nguồn 51000, đích là cổng 443', 'Bắt tay 3 bước: SYN, SYN-ACK, ACK', 'Dữ liệu lớn được cắt thành đoạn, thường tối đa 1460 byte (1500 trừ 20 IP trừ 20 TCP)', 'Đoạn thứ 3 bị mất, bên nhận cứ báo ACK là vẫn đang chờ đoạn 3', 'Bên gửi gửi lại đoạn 3, bên nhận ghép đủ rồi đưa lên ứng dụng'],
    mix: ['"Connection refused" khác "timed out". Refused: thường là máy đích trả RST vì cổng đó không mở. Timed out: không ai trả lời, hay do tường lửa chặn im lặng hoặc sai đường.', 'Cổng 53 của TCP và cổng 53 của UDP là hai cổng riêng. Mở một cái không có nghĩa là mở cả hai.', 'Cổng ở tầng 4 là con số trong phần mềm, không phải cổng cắm dây trên switch.'],
    qa: [['Vì sao gọi thoại dùng UDP mà không dùng TCP?', 'Tiếng nói cần tới đúng lúc. Mất một mẩu 20 ms gần như không nghe ra, còn chờ gửi lại sẽ gây khựng.'], ['Máy nhận được đoạn 1, 2, 4 nhưng thiếu đoạn 3. Nó gửi ACK gì?', 'Nó lặp lại ACK chỉ tới đầu đoạn 3, tức là vẫn đang chờ đoạn 3. Ba ACK trùng như vậy làm bên gửi gửi lại ngay.']],
  },
  osi3: {
    fig: [
      { type: 'path', title: 'IP giữ nguyên, MAC đổi ở mỗi chặng', nodes: ['PC 192.168.1.10', 'Router', 'Máy chủ 10.0.0.5'], legs: [['IP: 192.168.1.10 → 10.0.0.5', 'MAC: PC → Router', 'TTL 64'], ['IP: 192.168.1.10 → 10.0.0.5', 'MAC: Router → Máy chủ', 'TTL 63']] },
      { type: 'fields', title: 'Header IPv4, mỗi hàng 32 bit', rows: [[['Ver', 4], ['IHL', 4], ['DSCP, ECN', 8], ['Total length', 16]], [['Identification', 16], ['Flags', 3], ['Fragment offset', 13]], [['TTL', 8], ['Protocol', 8], ['Header checksum', 16]], [['Source IP', 32]], [['Destination IP', 32]]] },
    ],
    deep: [
      ['Cùng mạng hay khác mạng', 'Trước khi gửi, máy so phần mạng của IP đích với của mình bằng subnet mask. Cùng mạng thì gửi thẳng. Khác mạng thì gửi cho default gateway: IP đích vẫn là máy đích, nhưng MAC đích là của gateway.'],
      ['Router chọn đường thế nào', 'Dòng nào khớp dài nhất thì thắng: tới 10.1.1.5 thì 10.1.1.0/24 thắng 10.1.0.0/16. Nếu hai nguồn cùng đưa ra một mạng y hệt nhau, router chọn nguồn đáng tin hơn (AD nhỏ hơn), rồi mới so metric.'],
      ['TTL chống chạy vòng', 'Mỗi router trừ TTL đi 1. Về 0 thì router bỏ gói và thường báo ICMP Time Exceeded. Lệnh tracert dựa vào chính báo cáo này để tìm từng router trên đường.'],
      ['IP riêng và NAT', 'Địa chỉ riêng không chạy trên Internet. Khi ra ngoài, router đổi IP riêng thành IP công cộng (NAT) và thường dùng thêm số cổng để nhiều máy chung một IP (PAT).'],
      ['MTU và phân mảnh', 'Ethernet thường chở gói tối đa 1500 byte. Gói IPv4 lớn hơn sẽ bị router cắt nhỏ, hoặc bị bỏ nếu có cờ DF. Với IPv6, router không cắt gói; máy gửi phải tự lo.'],
      ['IP không hứa giao tới nơi', 'IP chỉ cố gắng chuyển. Gói có thể mất, trùng hoặc tới sai thứ tự. Cần chắc chắn thì TCP ở tầng 4 lo.'],
    ],
    tables: [
      ['Header IPv4 (ít nhất 20 byte)', [['Version, IHL', '4 bit mỗi trường: phiên bản và độ dài header'], ['DSCP, ECN', '8 bit, mức ưu tiên (QoS) và báo nghẽn'], ['Total length', '16 bit, độ dài cả gói'], ['Identification, Flags, Fragment offset', '32 bit, dùng khi phân mảnh'], ['TTL', '8 bit, số chặng còn được đi'], ['Protocol', '8 bit, bên trong là gì: 1 ICMP, 6 TCP, 17 UDP, 89 OSPF'], ['Header checksum', '16 bit, kiểm lỗi riêng phần header'], ['Source, Destination', '32 bit mỗi trường, IP nguồn và IP đích']]],
      ['Dải IP riêng', [['10.0.0.0/8', '10.0.0.0 đến 10.255.255.255'], ['172.16.0.0/12', '172.16.0.0 đến 172.31.255.255'], ['192.168.0.0/16', '192.168.0.0 đến 192.168.255.255']]],
      ['Độ tin cậy của đường đi (AD) trên Cisco', [['0', 'mạng nối trực tiếp'], ['1', 'static route'], ['20', 'eBGP'], ['90', 'EIGRP'], ['110', 'OSPF'], ['120', 'RIP']]],
    ],
    ex: ['PC 192.168.1.10/24 gửi tới 10.0.0.5', 'So subnet: khác mạng, nên cần default gateway 192.168.1.1', 'PC hỏi ARP để biết MAC của gateway rồi gửi khung cho nó', 'Router bóc khung, đọc 10.0.0.5, tra bảng định tuyến, trừ TTL', 'Router đóng khung mới với MAC của chặng kế tiếp', 'Router cuối gửi thẳng cho 10.0.0.5'],
    mix: ['Default gateway phải nằm cùng mạng con với máy. Khai gateway khác mạng thì máy không tới được nó.', 'Ping không được chưa chắc máy đích đã tắt; nhiều nơi chặn ICMP.', 'Đi được mà không về được vẫn là lỗi. Router phía bên kia cũng phải có đường về mạng của bạn.'],
    qa: [['Máy 192.168.1.10/24 muốn gửi cho 192.168.1.200. Có qua router không?', 'Không. Hai máy cùng mạng 192.168.1.0/24 nên nó hỏi ARP lấy MAC và gửi thẳng qua switch.'], ['Bảng định tuyến có 0.0.0.0/0 và 172.16.5.0/24. Gói tới 172.16.5.9 đi đường nào?', 'Theo 172.16.5.0/24 vì khớp dài hơn. 0.0.0.0/0 là đường mặc định, chỉ dùng khi không dòng nào khớp hơn.']],
  },
  osi2: {
    fig: [
      { type: 'seq', title: 'ARP: biết IP, hỏi MAC', a: 'PC', b: 'Gateway 192.168.1.1', msgs: [['>', 'Gửi mọi máy: ai có IP 192.168.1.1?'], ['<', 'Trả lời riêng PC: tôi, MAC 00:1a:2b:3c:00:01'], ['>', 'Gửi khung tới 00:1a:2b:3c:00:01']] },
      { type: 'fields', title: 'Khung Ethernet II (số byte xem ở thẻ Tra cứu)', rows: [[['Dest MAC', 6], ['Source MAC', 6], ['802.1Q', 4], ['Type', 4], ['Data (gói IP)', 9], ['FCS', 4]]] },
    ],
    deep: [
      ['Địa chỉ MAC', 'Dài 48 bit, viết bằng 12 số hex, ví dụ 00:1a:2b:3c:4d:5e. Nửa đầu (OUI) cho biết hãng sản xuất, nửa sau do hãng đặt. ff:ff:ff:ff:ff:ff là gửi cho mọi máy trong mạng (broadcast).'],
      ['Switch học và chuyển khung', 'Khung vào cổng nào, switch ghi MAC nguồn vào cổng đó. Biết MAC đích ở đâu thì gửi đúng một cổng. Chưa biết, hoặc là broadcast, thì gửi ra mọi cổng cùng VLAN trừ cổng vừa vào (flood).'],
      ['ARP: biết IP, cần MAC', 'Máy hỏi broadcast "ai có IP 192.168.1.1?". Máy giữ IP đó trả lời riêng "là tôi, MAC của tôi là...". Câu trả lời được nhớ tạm trong bảng ARP.'],
      ['VLAN và trunk', 'VLAN chia một switch thành nhiều mạng tách biệt. Cổng access thuộc một VLAN và nối máy tính. Cổng trunk chở nhiều VLAN giữa hai switch, mỗi khung gắn nhãn 802.1Q dài 4 byte.'],
      ['Vì sao cần STP', 'Khung Ethernet không có TTL như gói IP. Nối switch thành vòng thì khung broadcast chạy mãi và nhân lên, làm sập mạng. STP khoá bớt cổng để phá vòng, khi dây chính đứt thì mở lại.'],
      ['Hai nửa của tầng 2', 'LLC (nửa trên) giúp nhận ra giao thức tầng 3 nào ở bên trong. MAC (nửa dưới) lo địa chỉ và quyền dùng đường truyền: Wi-Fi dùng CSMA/CA để tránh va chạm; mạng dây full-duplex ngày nay không còn va chạm.'],
    ],
    tables: [
      ['Khung Ethernet II', [['Destination MAC', '6 byte, gửi cho ai'], ['Source MAC', '6 byte, ai gửi'], ['802.1Q tag', '4 byte, chỉ có trên đường trunk; chứa số VLAN'], ['EtherType', '2 byte, bên trong là gì: 0800 IPv4, 0806 ARP, 86DD IPv6'], ['Data', '46 đến 1500 byte, là gói tin tầng 3'], ['FCS', '4 byte, phát hiện khung hỏng']]],
      ['Access và trunk', [['Access', 'một VLAN, nối PC, máy in; khung không gắn nhãn'], ['Trunk', 'nhiều VLAN, nối switch với switch hoặc router; khung có nhãn, trừ native VLAN']]],
    ],
    ex: ['PC A gửi khung cho PC B trên cùng switch', 'Switch ghi: MAC của A ở cổng Fa0/1', 'Chưa biết B ở đâu nên switch gửi ra mọi cổng cùng VLAN', 'Chỉ B nhận, các máy khác thấy không phải mình nên bỏ', 'B trả lời, switch ghi: MAC của B ở cổng Fa0/2', 'Từ đó khung giữa A và B chỉ đi qua đúng hai cổng này'],
    mix: ['MAC đích thay đổi ở mỗi chặng router, còn IP đích thường giữ nguyên tới cuối.', 'FCS chỉ phát hiện lỗi, không sửa. Ethernet bỏ khung hỏng, việc gửi lại do TCP lo.', 'VLAN khác nhau không nói chuyện trực tiếp được dù cắm cùng một switch; phải qua router hoặc switch layer 3.', 'Mỗi cổng switch là một vùng va chạm riêng, còn mỗi VLAN là một vùng broadcast.'],
    qa: [['Switch vừa khởi động, bảng MAC trống. Khung đầu tiên được gửi đi đâu?', 'Ra mọi cổng cùng VLAN, trừ cổng nó vừa vào, vì switch chưa biết MAC đích ở đâu.'], ['PC ở VLAN 10 và PC ở VLAN 20 cắm chung switch layer 2 mà không ping được nhau. Hỏng gì không?', 'Không hỏng. Hai VLAN là hai mạng tách biệt, cần router hoặc switch layer 3 để đi giữa chúng.']],
  },
  osi1: {
    fig: [
      { type: 'wave', title: 'Bit 1 là mức cao, bit 0 là mức thấp (cách mã hoá đơn giản nhất)', bits: '10110010' },
      { type: 'path', title: 'Một bit đi qua những gì', nodes: ['Card mạng PC', 'Ổ cắm tường và patch panel', 'Cổng switch'], legs: [['Dây nhảy RJ45, vài mét'], ['Cáp trong tường; cả đường không quá 100 m']] },
    ],
    deep: [
      ['Bit đi bằng gì', 'Cáp đồng dùng tín hiệu điện, cáp quang dùng ánh sáng, Wi-Fi dùng sóng vô tuyến. Tầng 1 quy định cách biến 0 và 1 thành tín hiệu để đầu kia đọc lại đúng.'],
      ['Cáp quang đơn mode và đa mode', 'Đơn mode có lõi rất nhỏ (khoảng 9 micromet), đi được hàng chục km, thiết bị đắt hơn. Đa mode có lõi 50 hoặc 62,5 micromet, đi vài trăm mét, hay dùng trong toà nhà. Hai đầu phải cùng loại module.'],
      ['Tốc độ và duplex', 'Hai đầu tự thương lượng tốc độ và kiểu truyền (auto-negotiation). Nếu một đầu bị đặt cứng full-duplex còn đầu kia để tự động, đầu tự động có thể rơi về half-duplex: mạng vẫn lên nhưng rất chậm và nhiều lỗi.'],
      ['Băng thông, thông lượng, độ trễ', 'Băng thông là mức tối đa của đường. Thông lượng là lượng thực sự chạy được. Độ trễ là thời gian đi từ đầu này sang đầu kia. Đường rộng vẫn có thể trễ cao, ví dụ vệ tinh.'],
      ['Cấp điện qua cáp mạng (PoE)', 'Switch có PoE cấp luôn điện cho camera, điện thoại IP, access point. Mức tối đa ở đầu switch: 802.3af 15,4 W, 802.3at 30 W, 802.3bt tới 90 W.'],
    ],
    tables: [
      ['Cáp đồng xoắn đôi', [['Cat5e', '1 Gbps, tới 100 m'], ['Cat6', '1 Gbps tới 100 m; 10 Gbps chỉ đoạn ngắn, khoảng 55 m'], ['Cat6A', '10 Gbps, tới 100 m']]],
      ['Đọc trạng thái cổng Cisco', [['up / up', 'cổng hoạt động'], ['down / down', 'không có tín hiệu: cáp, đầu cắm, hoặc đầu kia tắt'], ['up / down', 'có tín hiệu nhưng tầng 2 chưa chạy'], ['administratively down', 'bị tắt bằng lệnh shutdown; mở bằng no shutdown']]],
    ],
    ex: ['Người dùng báo mất mạng, nhìn đèn cổng thấy tắt', 'Cắm chặt lại, đổi dây khác đã biết là tốt', 'Đổi sang cổng switch khác', 'Gõ show interfaces status: thấy disabled hay notconnect', 'Nếu disabled thì vào cổng gõ no shutdown; nếu err-disabled thì tìm lý do switch tự khoá trước'],
    mix: ['100 Mbps không phải 100 MB mỗi giây. 1 byte là 8 bit, nên tối đa khoảng 12,5 MB/s.', 'Hub ở tầng 1, chép tín hiệu ra mọi cổng. Switch ở tầng 2, đọc MAC rồi mới chuyển.', 'Đèn cổng sáng chỉ cho biết có tín hiệu, chưa chắc đúng VLAN hay đúng IP.'],
    qa: [['Cổng báo "administratively down". Có cần đổi cáp không?', 'Không. Cổng bị tắt bằng cấu hình. Vào cổng đó gõ no shutdown.'], ['Kéo cáp Cat6 dài 130 m, mạng chập chờn. Vì sao?', 'Quá giới hạn 100 m của Ethernet cáp đồng nên tín hiệu suy yếu, sinh lỗi. Thêm switch ở giữa hoặc dùng cáp quang.']],
  },
  tcp4: {
    fig: [
      { type: 'fields', title: 'Một chương trình lo cả ba việc của OSI', rows: [[['HTTP: nội dung (tầng 7)', 1]], [['TLS, nén: mã hoá và định dạng (tầng 6)', 1]], [['Cookie, mã phiên: giữ phiên (tầng 5)', 1]]] },
      { type: 'path', title: 'Dữ liệu đi trong trình duyệt', nodes: ['Bạn bấm link', 'Trình duyệt', 'Hệ điều hành'], legs: [['Tạo yêu cầu GET, kèm cookie'], ['Mã hoá TLS xong mới giao cho TCP']] },
    ],
    deep: [
      ['Vì sao gộp ba tầng làm một', 'TCP/IP ra đời từ các giao thức đang chạy thật, trong đó định dạng, mã hoá và phiên đều do ứng dụng tự lo. OSI được soạn như bản tham chiếu nên chia nhỏ hơn để dễ phân tích.'],
      ['Ứng dụng chọn TCP hay UDP', 'Cần đúng và đủ thì chọn TCP: web, mail, chép file. Cần nhanh, chịu được mất ít thì chọn UDP: gọi thoại, game, hỏi DNS.'],
      ['HTTP đã đổi ra sao', 'HTTP/1.1 xin lần lượt trên mỗi kết nối. HTTP/2 gửi nhiều yêu cầu cùng lúc trên một kết nối TCP. HTTP/3 chạy trên QUIC, tức là trên UDP, để mất một gói không làm cả trang phải chờ.'],
    ],
    tables: [
      ['Dịch vụ và cổng', [['FTP', 'TCP 20, 21'], ['SSH', 'TCP 22'], ['Telnet', 'TCP 23, không mã hoá, nên tránh'], ['SMTP', 'TCP 25; gửi mail từ máy người dùng thường là 587'], ['DNS', 'UDP và TCP 53'], ['DHCP', 'UDP 67 (máy chủ), 68 (máy khách)'], ['HTTP, HTTPS', 'TCP 80, 443; HTTP/3 dùng UDP 443'], ['NTP', 'UDP 123'], ['SNMP', 'UDP 161, 162'], ['Syslog', 'UDP 514']]],
    ],
    ex: ['Trình duyệt tạo yêu cầu GET (việc của tầng 7 OSI)', 'Dữ liệu được nén và mã hoá bằng TLS (việc của tầng 6)', 'Cookie giữ phiên đăng nhập (việc của tầng 5)', 'Tất cả nằm trong một chương trình, rồi giao cho TCP'],
    mix: ['Người ta vẫn nói "tường lửa tầng 7" dù mạng chạy TCP/IP. Số tầng trong công việc hằng ngày gần như luôn là số của OSI.', 'Tầng 4 của TCP/IP là Application, còn tầng 4 của OSI là Transport. Khi nói "tầng 4" hãy hiểu là Transport.'],
    qa: [['Tầng Application của TCP/IP ứng với những tầng OSI nào?', 'Tầng 7, 6 và 5: Application, Presentation, Session.'], ['TLS thuộc tầng nào của TCP/IP?', 'Thường được tính vào Application vì nó nằm trên Transport, do thư viện của ứng dụng xử lý.']],
  },
  tcp3: {
    fig: [
      { type: 'path', title: 'PAT: hai PC dùng chung một IP công cộng', nodes: ['PC A và PC B', 'Router làm NAT', 'Máy chủ web'], legs: [['A: nguồn 192.168.1.10:51000', 'B: nguồn 192.168.1.11:51000'], ['A thành 203.0.113.5:40001', 'B thành 203.0.113.5:40002']] },
    ],
    deep: [
      ['Tầng này chạy ở đâu', 'Chỉ hai máy đầu cuối xử lý TCP đầy đủ. Router bình thường không cần đọc tới cổng; tường lửa và thiết bị NAT thì có đọc.'],
      ['Nhiều máy chung một IP nhờ số cổng', 'Với PAT, router đổi cả IP nguồn lẫn cổng nguồn rồi ghi vào bảng. Khi gói trả lời về, nó tra theo cổng để biết đưa cho máy nào bên trong.'],
      ['QUIC là gì', 'Giao thức vận chuyển mới chạy trên UDP. Nó có sẵn mã hoá, tự gửi lại gói mất và mở kết nối nhanh hơn. HTTP/3 dùng nó.'],
      ['Vì sao đường dài thấy chậm', 'TCP chỉ gửi trước một lượng bằng cửa sổ rồi chờ ACK. Độ trễ càng cao thì chờ càng lâu, nên đường rộng mà xa vẫn có thể chậm nếu cửa sổ nhỏ.'],
    ],
    tables: [
      ['TCP và UDP', [['Kết nối', 'TCP bắt tay trước; UDP gửi luôn'], ['Mất gói', 'TCP gửi lại; UDP không'], ['Thứ tự', 'TCP bảo đảm; UDP không'], ['Header', 'TCP từ 20 byte; UDP 8 byte'], ['Gửi cho nhiều máy cùng lúc', 'UDP làm được (broadcast, multicast); TCP không']]],
      ['Trạng thái hay thấy trong netstat', [['LISTENING', 'dịch vụ đang chờ kết nối'], ['SYN_SENT', 'đã gửi SYN, chưa ai trả lời; dừng lâu ở đây hay do bị chặn'], ['ESTABLISHED', 'đang kết nối'], ['TIME_WAIT', 'vừa đóng, chờ một lúc cho chắc; bình thường']]],
    ],
    ex: ['Hai PC trong nhà cùng mở một trang web, tình cờ cùng dùng cổng nguồn 51000', 'Router đổi thành IP công cộng với hai cổng khác nhau, ví dụ 40001 và 40002', 'Máy chủ trả lời về hai cổng đó', 'Router tra bảng, đưa đúng gói về từng PC'],
    mix: ['UDP cũng có checksum phát hiện lỗi; nó chỉ không gửi lại.', 'Mở cổng trên tường lửa chưa đủ. Phải có chương trình đang nghe ở cổng đó thì mới kết nối được.'],
    qa: [['netstat hiện nhiều dòng SYN_SENT tới một máy chủ. Nghi gì?', 'SYN đi mà không có SYN-ACK về: sai đường, máy chủ tắt, hoặc tường lửa chặn im lặng.'], ['Vì sao DHCP dùng UDP?', 'Lúc đó máy chưa có IP nên phải gửi broadcast. TCP cần hai địa chỉ rõ ràng để bắt tay, không broadcast được.']],
  },
  tcp2: {
    fig: [
      { type: 'path', title: 'TTL giảm 1 ở mỗi router', nodes: ['PC', 'Router 1', 'Router 2', '8.8.8.8'], legs: [['TTL 64'], ['TTL 63'], ['TTL 62']] },
    ],
    deep: [
      ['Eo của đồng hồ cát', 'Phía trên có vô số ứng dụng, phía dưới có nhiều loại đường truyền, ở giữa chỉ có IP. Nhờ vậy Wi-Fi, cáp quang hay 5G đều chạy được mọi ứng dụng mà không cần sửa ứng dụng.'],
      ['Từng router tự quyết', 'Không ai vẽ trước cả con đường. Mỗi router chỉ biết chặng kế tiếp theo bảng của mình. Đường đi và đường về có thể khác nhau.'],
      ['ICMP báo tin', 'ICMP dùng để báo lỗi và thử đường: không tới được đích, hết TTL, gói quá lớn. Chặn hết ICMP có thể làm hỏng việc dò kích thước gói (Path MTU Discovery).'],
      ['Vì sao có IPv6', 'IPv4 chỉ có khoảng 4,3 tỷ địa chỉ và đã cạn. IPv6 dài 128 bit nên dư dùng. IPv6 bỏ broadcast, dùng multicast và thay ARP bằng NDP.'],
    ],
    tables: [
      ['IPv4 và IPv6', [['Độ dài', '32 bit và 128 bit'], ['Cách viết', '192.168.1.10 và 2001:db8::10'], ['Header', 'từ 20 byte và cố định 40 byte'], ['Tìm MAC', 'ARP và NDP'], ['Broadcast', 'IPv4 có; IPv6 không, dùng multicast'], ['Phân mảnh', 'router IPv4 cắt được; IPv6 chỉ máy gửi cắt']]],
      ['Địa chỉ đặc biệt', [['127.0.0.1', 'chính máy mình (loopback)'], ['169.254.x.x', 'máy tự đặt khi không xin được DHCP'], ['0.0.0.0/0', 'đường mặc định, tức là mọi đích'], ['224.0.0.0 đến 239.255.255.255', 'multicast, gửi cho một nhóm']]],
    ],
    ex: ['Gõ tracert 8.8.8.8', 'Máy gửi gói TTL = 1, router đầu trừ về 0 và báo lại', 'Máy gửi TTL = 2, router thứ hai báo lại', 'Cứ thế cho tới khi 8.8.8.8 trả lời', 'Danh sách các router hiện ra chính là đường đi'],
    mix: ['Dấu * trong tracert không hẳn là hỏng. Router đó có thể chỉ không trả lời ICMP; nếu các chặng sau vẫn hiện thì đường vẫn thông.', 'Máy có IP 169.254.x.x là dấu hiệu không xin được DHCP, không phải IP hợp lệ để ra Internet.'],
    qa: [['PC nhận IP 169.254.10.20. Kiểm tra gì?', 'Kiểm vì sao không tới được DHCP: cáp, VLAN của cổng, máy chủ DHCP, hoặc thiếu DHCP relay (ip helper-address).'], ['Tầng Internet có bảo đảm gói tới nơi không?', 'Không. Nó chỉ cố gắng chuyển. Bảo đảm là việc của TCP.']],
  },
  tcp1: {
    fig: [
      { type: 'path', title: 'Khung đổi, gói IP bên trong giữ nguyên', nodes: ['Laptop', 'Access point', 'Switch', 'Router'], legs: [['Khung Wi-Fi, chở gói IP'], ['Khung Ethernet, chở đúng gói IP đó'], ['Vẫn khung Ethernet ấy, switch chỉ đọc MAC']] },
    ],
    deep: [
      ['Mỗi chặng một khung mới', 'Gói IP đi qua nhiều loại đường truyền. Ở mỗi router, khung cũ bị bóc bỏ và khung mới được tạo cho chặng sau. Vì thế khung chỉ sống trong một chặng, còn gói IP đi suốt đường.'],
      ['Đổi loại đường truyền', 'Laptop gửi khung Wi-Fi tới access point, access point đổi thành khung Ethernet để đưa vào switch. Gói IP bên trong không đổi.'],
      ['Card mạng làm phần lớn việc này', 'Card mạng tự kiểm FCS, lọc khung không phải của mình và phát tín hiệu. Driver nối nó với hệ điều hành.'],
      ['Mô hình 5 tầng', 'Nhiều sách, trong đó có tài liệu CCNA, tách tầng này thành Data Link và Physical như OSI. Nội dung không đổi, chỉ khác cách đếm.'],
    ],
    tables: [
      ['Một gói đi từ PC qua router tới máy chủ', [['PC tới router', 'IP: PC tới máy chủ. MAC: PC tới router'], ['Router tới máy chủ', 'IP: PC tới máy chủ. MAC: router tới máy chủ'], ['Nhận xét', 'IP giữ nguyên (nếu không có NAT), MAC đổi ở mỗi chặng']]],
      ['Đường truyền hay gặp', [['Ethernet cáp đồng', 'trong văn phòng, tới 100 m'], ['Ethernet cáp quang', 'giữa các tầng, toà nhà, trung tâm dữ liệu'], ['Wi-Fi', 'dùng chung sóng nên càng đông càng chậm'], ['4G, 5G', 'mạng di động']]],
    ],
    ex: ['Laptop gửi gói IP trong khung Wi-Fi', 'Access point đổi sang khung Ethernet', 'Switch đọc MAC, đẩy ra cổng nối router', 'Router bóc khung, tạo khung mới cho đường cáp quang ra nhà mạng'],
    mix: ['Khi xử lý sự cố, nên tách tầng này làm hai: kiểm cáp và đèn trước (tầng 1), rồi mới kiểm VLAN và MAC (tầng 2).', 'Tốc độ ghi trên bộ phát Wi-Fi là mức lý thuyết trên sóng, thực tế thấp hơn nhiều.'],
    qa: [['Gói đi qua 3 router thì được đóng khung mấy lần?', 'Bốn lần: máy gửi đóng một lần, rồi mỗi router đóng lại một lần cho chặng tiếp theo.'], ['Bắt gói ở máy chủ, MAC nguồn có phải của PC ở mạng khác không?', 'Không. Đó là MAC của router cuối cùng, vì khung của PC đã bị bóc ở router đầu tiên.']],
  },
};
