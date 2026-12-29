// lab/trouble.js — "🔧 Quiz sự cố": câu hỏi trắc nghiệm xử lý sự cố mạng theo kiểu ticket.
// Mỗi câu: triệu chứng (+ kết quả lệnh show/ping/log nếu có) → chọn nguyên nhân hoặc hướng sửa đúng.
// Dữ liệu: [nhóm, mức 1–3, triệu chứng, bằng chứng ('' nếu không có), 4 lựa chọn (ĐÚNG ĐỨNG ĐẦU), giải thích].
// pick() chọn câu theo nhóm/mức và trộn lựa chọn; thống kê theo nhóm giống lab/subnet.js.

import { CATS2, BANK2 } from './trouble-bank2.js';
import { CATS3, BANK3 } from './trouble-bank3.js';

export const CATS = {
  l1: 'Lớp 1: cáp, cổng, duplex',
  vlan: 'VLAN, trunk, router-on-a-stick',
  stp: 'STP và vòng lặp lớp 2',
  ip: 'Địa chỉ IP, mask, gateway',
  dhcp: 'DHCP và DNS',
  route: 'Định tuyến (static, OSPF)',
  acl: 'ACL',
  nat: 'NAT và ra Internet',
  ...CATS2,
  ...CATS3,
};

const BASE = [
  // ------------------------------------------------------------------ l1
  ['l1', 1, 'Vừa lắp thêm một switch, cổng Gi0/1 nối lên core cho kết quả dưới đây và PC phía sau không có mạng. Bước đúng?',
    'Gi0/1 is administratively down, line protocol is down',
    ['Vào Gi0/1 gõ no shutdown', 'Vào Gi0/1 gõ switchport mode trunk', 'Thay cáp nối giữa hai switch', 'Gõ clear mac address-table'],
    '"administratively down" nghĩa là cổng bị tắt bằng lệnh shutdown. Cáp, IP hay ARP chưa phải vấn đề ở đây.'],
  ['l1', 1, 'Cắm PC vào Fa0/3 nhưng cổng báo notconnect và đèn link không sáng. Việc nên kiểm tra đầu tiên?',
    'Fa0/3   notconnect   1   auto   auto   10/100BaseTX',
    ['Cáp, đầu nối và card mạng của PC', 'VLAN đang gán cho cổng Fa0/3', 'Default gateway và DNS của PC', 'Bảng MAC và STP của switch'],
    'notconnect là chưa có tín hiệu lớp 1. VLAN, định tuyến, DNS chỉ có nghĩa khi link đã lên. Xử lý sự cố đi từ lớp 1 lên trên.'],
  ['l1', 1, 'PC không ra mạng. Cách tiếp cận nào đúng với phương pháp xử lý sự cố theo mô hình OSI?',
    '',
    ['Kiểm tra cáp và link trước, rồi lên lớp 2, lớp 3', 'Kiểm tra bảng định tuyến trước vì đó là lỗi hay gặp', 'Khởi động lại switch và router rồi mới kiểm tra', 'Đặt lại IP tĩnh cho PC rồi thử mở web'],
    'Lỗi ở lớp thấp làm hỏng mọi lớp trên, nên đi từ dưới lên (hoặc chia đôi) để khỏi mất công sửa cấu hình lớp trên khi cáp hỏng.'],
  ['l1', 2, 'Hai router nối serial, đầu A cấu hình encapsulation ppp, đầu B để mặc định (HDLC). Router A báo gì và vì sao?',
    'Serial0/0/0 is up, line protocol is down',
    ['Encapsulation hai đầu không khớp', 'Hai đầu đặt IP khác subnet nhau', 'Cáp serial chưa được cắm chặt', 'Cổng bị tắt bằng lệnh shutdown'],
    'Lớp 1 up nhưng lớp 2 down: encapsulation lệch (hoặc thiếu clock rate ở đầu DCE). Đây là mẫu "up/down" kinh điển.'],
  ['l1', 2, 'Một đầu link cố định 100/full, đầu kia để auto. Người dùng than mạng chậm, link vẫn up. Dấu hiệu điển hình?',
    '  1250 late collision\n  3128 input errors, 3128 CRC',
    ['Duplex mismatch: đầu auto tụt về half-duplex', 'Speed mismatch: hai đầu chạy khác tốc độ', 'Cổng bị storm control giới hạn lưu lượng', 'Hàng đợi ra của cổng bị đầy vào giờ cao điểm'],
    'Khi đầu kia bị tắt negotiation, đầu auto chỉ dò được tốc độ và rơi về half-duplex. Link vẫn lên nhưng lỗi tăng. Sửa: để auto ở cả hai đầu hoặc cố định giống nhau.'],
  ['l1', 2, 'Sau khi cắm một thiết bị lạ vào Fa0/5 (đang bật port-security), cổng ngừng hoạt động. Cách khôi phục đúng?',
    '%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/5, putting Fa0/5 in err-disable state',
    ['Gỡ thiết bị lạ, rồi shutdown và no shutdown cổng', 'Gỡ thiết bị lạ, cổng sẽ tự mở lại ngay sau đó', 'Tắt port-security trên mọi cổng của switch', 'Đổi cổng sang trunk rồi cắm lại thiết bị'],
    'err-disable do port-security tự khoá cổng. Phải xử lý nguyên nhân (MAC lạ) rồi mới đưa cổng về lại bằng shutdown và no shutdown. Có thể bật errdisable recovery để cổng tự mở lại sau một khoảng thời gian.'],

  // ------------------------------------------------------------------ vlan
  ['vlan', 1, 'PC cắm vào Fa0/4 (access VLAN 20) nhưng gateway của PC là router ở VLAN 10. Ping gateway thất bại. Nguyên nhân?',
    'Fa0/4   active   20   (VLAN 20)',
    ['Cổng Fa0/4 gán sai VLAN, khác VLAN với gateway', 'Cổng Fa0/4 đang ở chế độ trunk nên bỏ khung của PC', 'Router ở VLAN 10 thiếu default route', 'Port-security đã khoá cổng Fa0/4'],
    'Hai thiết bị khác VLAN là hai broadcast domain khác nhau, không liên lạc được nếu không qua router. Sửa bằng switchport access vlan 10.'],
  ['vlan', 2, 'Hai PC cùng VLAN 10 ở hai switch khác nhau không ping được, trunk giữa hai switch đang up. Bạn đọc được kết quả bên dưới. Nguyên nhân?',
    'Port   Mode   Encapsulation   Status    Native vlan\nGi0/1  on     802.1q          trunking  1\n\nPort   Vlans allowed on trunk\nGi0/1  1,20,30',
    ['VLAN 10 chưa được phép đi qua trunk', 'Native VLAN hai đầu trunk lệch nhau', 'Trunk dùng sai kiểu encapsulation', 'Switch chưa bật ip routing cho VLAN 10'],
    'Trunk chỉ chuyển VLAN trong allowed list. VLAN 10 bị thiếu nên khung VLAN 10 không qua được. Sửa: switchport trunk allowed vlan add 10.'],
  ['vlan', 2, 'Log liên tục báo lỗi dưới đây, một số khung không đi đúng VLAN. Nguyên nhân?',
    '%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW2 GigabitEthernet0/1 (99).',
    ['Native VLAN hai đầu trunk khác nhau', 'Danh sách allowed VLAN hai đầu khác nhau', 'Một đầu là trunk, đầu kia là access', 'VLAN 99 chưa được tạo trên SW2'],
    'Khung không gắn tag đi qua trunk bị gán vào native VLAN khác nhau ở hai đầu, gây rò VLAN. Đặt native giống nhau bằng switchport trunk native vlan.'],
  ['vlan', 2, 'Router-on-a-stick: sub-interface VLAN 10 như dưới đây nhưng PC VLAN 10 không ping được gateway 192.168.10.1. Thiếu gì?',
    'interface GigabitEthernet0/0.10\n ip address 192.168.10.1 255.255.255.0',
    ['encapsulation dot1Q 10', 'switchport access vlan 10', 'ip helper-address 192.168.10.1', 'ip routing'],
    'Sub-interface cần encapsulation dot1Q <vlan> để biết tag nào thuộc nó. Thiếu lệnh này, nó không nhận khung VLAN 10.'],
  ['vlan', 2, 'Router-on-a-stick: chỉ VLAN 10 thông, VLAN 20 và 30 không ra khỏi VLAN. Cổng switch nối router đang được cấu hình như bên dưới. Sửa thế nào?',
    'interface FastEthernet0/1\n switchport mode access\n switchport access vlan 10',
    ['Đổi cổng sang switchport mode trunk', 'Đổi cổng sang switchport access vlan 20', 'Thêm lệnh ip routing trên switch', 'Thêm default route trên router'],
    'Cổng access chỉ mang một VLAN (không tag). Router cần nhận nhiều VLAN có tag qua một link nên cổng phải là trunk.'],
  ['vlan', 3, 'Hai switch nối bằng cổng cùng cấu hình mặc định (dynamic auto) nhưng show interfaces trunk không có gì. Giải thích và cách sửa?',
    'SW1# show interfaces trunk\n(không có kết quả)',
    ['Hai đầu auto đều chờ, không đầu nào mời lập trunk', 'Hai đầu auto lệch native VLAN nên trunk bị huỷ', 'Cổng auto phải được đặt IP thì mới lập được trunk', 'Switch cần được reload sau khi nối dây'],
    'dynamic auto chỉ trở thành trunk khi đầu kia chủ động (trunk hoặc desirable). Hai đầu auto cùng chờ nhau và rơi về access. Sửa: đặt một đầu desirable, hoặc cả hai đầu switchport mode trunk.'],

  // ------------------------------------------------------------------ stp
  ['stp', 1, 'Mạng đột ngột chậm, mọi đèn switch nhấp nháy liên tục, CPU cao, log báo MAC liên tục nhảy giữa các cổng. Chẩn đoán đầu tiên?',
    '%SW_MATM-4-MACFLAP_NOTIF: Host 0050.7966.6801 in vlan 1 is flapping between port Fa0/1 and port Fa0/2',
    ['Vòng lặp lớp 2 gây bão broadcast', 'Vòng lặp định tuyến giữa hai router', 'Hai máy trong mạng đặt trùng địa chỉ IP', 'DHCP server đã cấp hết địa chỉ trong pool'],
    'MAC flap giữa hai cổng và lưu lượng đầy mạng là dấu hiệu vòng lặp lớp 2. Kiểm tra STP và các cáp nối vòng.'],
  ['stp', 1, 'PC cắm vào cổng switch phải đợi khoảng 30 giây mới có mạng, và lần đầu hay nhận 169.254.x.x. Cách khắc phục cho cổng access?',
    '',
    ['Bật spanning-tree portfast trên cổng nối PC', 'Tắt spanning-tree trên toàn bộ VLAN', 'Giảm priority của switch để switch làm root', 'Tăng thời gian lease trên DHCP server'],
    'Mặc định cổng đi qua Listening và Learning (khoảng 30 giây) trước khi Forwarding. PortFast cho cổng access lên ngay.'],
  ['stp', 2, 'Một switch access cũ ở rìa bỗng trở thành Root Bridge, lưu lượng đi đường vòng. Cách sửa đúng?',
    'SW-Access# show spanning-tree\n  This bridge is the root',
    ['Hạ priority của switch core để core làm root', 'Tăng priority của switch core để core làm root', 'Bật PortFast trên cổng uplink của switch access', 'Bật BPDU Guard trên cổng uplink của switch core'],
    'Root là switch có Bridge ID nhỏ nhất. Cố định root bằng priority thấp trên core, thêm root guard để thiết bị lạ không cướp vai trò.'],
  ['stp', 2, 'Cổng bị tự tắt và hiện log này sau khi nhân viên mang switch mini về cắm vào bàn. Điều gì xảy ra?',
    '%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port Fa0/2 with BPDU Guard enabled. Disabling port.',
    ['BPDU Guard tắt cổng vì cổng nhận BPDU', 'Root Guard chặn cổng vì có BPDU tốt hơn', 'Port-security tắt cổng vì có thêm MAC lạ', 'Loop Guard chặn cổng vì cổng mất BPDU'],
    'Cổng PortFast không được nhận BPDU. BPDU Guard đưa cổng vào err-disable để chặn vòng lặp tiềm ẩn. Gỡ thiết bị rồi shutdown / no shutdown.'],
  ['stp', 2, 'Trên switch chạy RSTP, bạn thấy cổng Altn BLK và lo đó là lỗi. Đánh giá đúng?',
    'Gi0/2   Altn BLK   4   128.2   P2p',
    ['Bình thường, đây là đường dự phòng về root', 'Lỗi, cổng đang bị err-disable do BPDU Guard', 'Lỗi, cổng bị shutdown nên phải mở lại', 'Bình thường, vì cổng này đang nối với PC'],
    'Alternate port là cổng dự phòng của RSTP: sẵn sàng chuyển Forwarding nhanh khi root port mất. Blocking ở đây là hoạt động đúng.'],
  ['stp', 3, 'Cổng xuống access bị khoá với log dưới đây. Điều gì đã xảy ra?',
    '%SPANTREE-2-ROOTGUARD_BLOCK: Root guard blocking port Gi0/3 on VLAN0010.',
    ['Cổng nhận BPDU tốt hơn BPDU của root hiện tại', 'Cổng PortFast nhận được BPDU từ switch lạ', 'Cổng ngừng nhận BPDU do link chỉ thông một chiều', 'Cổng nhận BPDU có native VLAN không khớp'],
    'Root guard không cho thiết bị ở cổng đó trở thành root: nhận superior BPDU thì cổng chuyển root-inconsistent (blocking) cho đến khi BPDU đó biến mất.'],

  // ------------------------------------------------------------------ ip
  ['ip', 1, 'PC 192.168.1.10/24 có gateway 192.168.2.1. Ping máy cùng mạng được nhưng không ra ngoài. Nguyên nhân?',
    'IPv4 Address . . . : 192.168.1.10\nSubnet Mask . . . . : 255.255.255.0\nDefault Gateway . . : 192.168.2.1',
    ['Gateway nằm ngoài subnet của PC', 'IP 192.168.1.10 không gán được cho PC', 'PC đang trùng IP với gateway', 'PC chưa được cấp DNS server'],
    'Gateway phải cùng subnet với PC. 192.168.2.1 không thuộc 192.168.1.0/24 nên PC không gửi được gói đến gateway.'],
  ['ip', 1, 'Log báo trùng IP và hai máy chập chờn mạng. Hiểu thế nào?',
    '%IP-4-DUPADDR: Duplicate address 10.0.0.5 on Vlan10, sourced by 0050.7966.6801',
    ['Hai thiết bị đang dùng chung IP 10.0.0.5', 'Hai thiết bị đang dùng chung một địa chỉ MAC', 'Máy 10.0.0.5 cắm vào sai VLAN', 'Pool DHCP của Vlan10 đã hết địa chỉ'],
    'Cùng IP trên hai MAC làm ARP cache liên tục đổi, nên cả hai máy chập chờn. Tìm máy có MAC trong log và cấp lại IP khác.'],
  ['ip', 2, 'A ping B bị timeout dù bắt gói trên B thấy Echo Request đã tới. B ping A cũng không được. Hai máy cùng switch, không đặt gateway. Nguyên nhân?',
    'A: 192.168.1.10   255.255.255.0    gateway: (trống)\nB: 192.168.1.200  255.255.255.128  gateway: (trống)',
    ['B có mask /25 nên coi A là khác mạng', 'A có mask /24 nên coi B là khác mạng', 'A và B nằm ở hai VLAN khác nhau', 'A không học được địa chỉ MAC của B'],
    'Với /25, B ở mạng 192.168.1.128/25 nên coi A (.10) là ngoài subnet và không gửi thẳng. Nếu B có gateway chuyển được thì ping vẫn thông nhưng đi vòng, nên lỗi này dễ bị che. Mask phải khớp.'],
  ['ip', 2, 'Ping tới đích 10.9.9.9, bạn nhận kết quả bên dưới từ chính gateway 192.168.1.1. Ý nghĩa?',
    'Reply from 192.168.1.1: Destination net unreachable.',
    ['Gateway không có route tới mạng đích', 'Máy đích đang tắt nên không trả lời', 'Gói hết TTL trước khi tới được máy đích', 'Switch chưa học được MAC của gateway'],
    '"Reply from <router>: Destination net unreachable" là router chủ động báo không có route (host unreachable thì thường là không ARP được đích ở mạng nối trực tiếp). Còn "Request timed out" là gói bị mất mà không ai báo, thường do ACL, firewall hoặc đích im lặng.'],
  ['ip', 2, 'Traceroute lặp lại hai hop mãi cho đến khi hết TTL. Kết luận?',
    ' 3  10.0.12.2  4 msec\n 4  10.0.12.1  5 msec\n 5  10.0.12.2  5 msec\n 6  10.0.12.1  6 msec\n 7  10.0.12.2  6 msec',
    ['Hai router trỏ route về nhau tạo vòng lặp', 'Hai router chặn ICMP nên hop bị lặp lại', 'Hai đường cân bằng tải nên hop xen kẽ nhau', 'Hai cổng của router trùng địa chỉ IP'],
    'Gói bị chuyền qua lại giữa hai router cho đến khi TTL về 0. Thường do hai static route trỏ ngược nhau hoặc summary/default quá rộng.'],
  ['ip', 2, 'Ping 127.0.0.1 trên một PC thất bại. Điều này cho biết?',
    'C:\\> ping 127.0.0.1\nPING: transmit failed. General failure.',
    ['Lỗi ở phần mềm TCP/IP trên chính máy đó', 'Lỗi ở cáp nối từ máy đó tới switch', 'Lỗi ở default gateway đặt trên máy đó', 'Lỗi ở cổng switch mà máy đó đang cắm vào'],
    'Loopback không đi ra khỏi máy. Nếu nó hỏng thì lỗi nằm ở phần mềm mạng trên máy (driver, TCP/IP stack, firewall cục bộ), không phải đường truyền.'],

  // ------------------------------------------------------------------ dhcp
  ['dhcp', 1, 'Một PC có IP 169.254.37.8 và không ra mạng, các PC khác bình thường. Điều gì đã xảy ra?',
    'IPv4 Address . . . : 169.254.37.8\nSubnet Mask . . . . : 255.255.0.0',
    ['PC không nhận được trả lời từ DHCP server', 'PC được DHCP server cấp nhầm dải địa chỉ', 'PC đang dùng IP tĩnh trùng với máy khác', 'PC không liên lạc được với DNS server'],
    '169.254.0.0/16 là APIPA do hệ điều hành tự đặt khi DHCP thất bại. Cần xem Discover có tới server không (cổng, VLAN, relay).'],
  ['dhcp', 2, 'DHCP server nằm ở VLAN 99, PC ở VLAN 10 không nhận được IP dù server hoạt động. Router có interface VLAN 10 như dưới. Thiếu gì?',
    'interface Vlan10\n ip address 192.168.10.1 255.255.255.0',
    ['ip helper-address trỏ tới DHCP server', 'ip dhcp excluded-address cho dải VLAN 99', 'ip nat inside trên interface Vlan10', 'ip dhcp snooping trust trên Vlan10'],
    'DHCP Discover là broadcast, không qua router. Relay agent (ip helper-address) chuyển nó thành unicast tới server ở mạng khác.'],
  ['dhcp', 2, 'Máy mới không nhận được IP, máy cũ vẫn bình thường. Kết quả pool như dưới. Nguyên nhân?',
    'Pool LAN10 :\n Total addresses  : 254\n Leased addresses : 254',
    ['Pool đã cấp hết 254 địa chỉ', 'Pool thiếu lệnh default-router', 'Relay trên router trỏ sai DHCP server', 'Máy mới không hỗ trợ DHCP relay'],
    'Số leased bằng tổng nghĩa là không còn địa chỉ để cấp. Giảm thời gian lease hoặc dùng mạng lớn hơn.'],
  ['dhcp', 1, 'Ping 8.8.8.8 được nhưng ping www.example.com báo không tìm thấy host. Lỗi nằm ở đâu?',
    'C:\\> ping www.example.com\nPing request could not find host www.example.com.',
    ['Máy không phân giải được tên miền', 'Máy không tới được default gateway', 'Router biên chưa bật NAT overload', 'Máy chủ web đang chặn gói ICMP'],
    'Ping bằng IP thành công nghĩa là lớp 1–3 và NAT ổn. Chỉ tên không phân giải được nên nghi DNS.'],
  ['dhcp', 2, 'Một số PC nhận gateway 192.168.1.254 và DNS lạ, trong khi router thật là 192.168.1.1. Chuyện gì xảy ra và phòng thế nào?',
    'Default Gateway . . : 192.168.1.254\nDHCP Server . . . . : 192.168.1.77',
    ['Có DHCP server giả, chặn bằng DHCP snooping', 'Có máy trùng IP gateway, chặn bằng port-security', 'Có ARP giả mạo, chặn bằng Dynamic ARP Inspection', 'DHCP server thật hết địa chỉ, cần mở rộng pool'],
    'DHCP snooping chỉ cho phép trả lời DHCP từ cổng trusted, chặn rogue server khỏi việc phát gateway hoặc DNS giả.'],
  ['dhcp', 3, 'Sau khi bật DHCP snooping, không ai nhận được IP dù server sống, server cắm ở cổng uplink. Cần làm gì?',
    'SW(config)# ip dhcp snooping\nSW(config)# ip dhcp snooping vlan 10',
    ['Đặt cổng uplink là ip dhcp snooping trust', 'Đặt cổng của client là ip dhcp snooping trust', 'Đặt ip helper-address trên cổng uplink', 'Tạo lại pool DHCP cho VLAN 10 trên server'],
    'Mặc định mọi cổng là untrusted nên Offer từ server bị bỏ. Cổng nối tới server hợp pháp phải được trust.'],

  // ------------------------------------------------------------------ route
  ['route', 1, 'Router A có static route đúng tới LAN B, ping từ LAN A tới LAN B vẫn timed out dù gói đã tới tận B (capture thấy request). Thiếu gì?',
    'RouterB# show ip route\nGateway of last resort is not set\nC 10.2.0.0/16 is directly connected, Gi0/1',
    ['Router B không có route về LAN A', 'Router A không có route tới LAN B', 'Máy ở LAN B đặt sai DNS server', 'Cổng LAN của router B đang down'],
    'Gói đi tới nhưng không về được: định tuyến phải đúng cả hai chiều. Thiếu route về mạng nguồn là lỗi một chiều kinh điển.'],
  ['route', 2, 'Hai router nối trực tiếp cấu hình OSPF nhưng show ip ospf neighbor trống. Cấu hình interface hai bên như dưới. Nguyên nhân?',
    'R1: Hello 10, Dead 40\nR2: Hello 30, Dead 120',
    ['Hello và Dead hai đầu không khớp', 'Router ID của hai router trùng nhau', 'Hai router dùng khác process ID', 'MTU của hai cổng không khớp nhau'],
    'OSPF yêu cầu Hello, Dead, area, subnet và loại xác thực khớp trên link. Lệch timer là không lên neighbor.'],
  ['route', 3, 'Neighbor OSPF bị kẹt mãi ở trạng thái EXSTART/EXCHANGE, hello vẫn thông. Nguyên nhân thường gặp?',
    'Neighbor ID  Pri  State           Dead Time  Address     Interface\n2.2.2.2        1  EXSTART/DR      00:00:33   10.0.12.2   Gi0/0',
    ['MTU hai đầu không khớp nhau', 'Hello timer hai đầu không khớp', 'Area ID hai đầu không khớp', 'Process ID hai đầu khác nhau'],
    'Hello nhỏ đi qua được nhưng DBD lớn bị drop khi MTU lệch, neighbor treo ở EXSTART/EXCHANGE. Đặt MTU giống nhau.'],
  ['route', 3, 'Trên segment Ethernet 3 router OSPF, hai router DROTHER hiển thị nhau ở trạng thái 2-WAY. Có phải lỗi không?',
    'Neighbor ID  Pri  State        Dead Time  Address\n3.3.3.3        1  2WAY/DROTHER 00:00:35   10.0.0.3',
    ['Không, hai DROTHER chỉ dừng ở 2-WAY với nhau', 'Có, router phải lên FULL với mọi láng giềng', 'Có, MTU lệch nên hai router kẹt lại ở 2-WAY', 'Không, vì hai router đang trong lúc bầu lại DR'],
    'Trên mạng broadcast, DROTHER chỉ FULL với DR/BDR. Với nhau thì dừng ở 2-WAY là đúng thiết kế.'],
  ['route', 2, 'Cả static route (AD 1) lẫn OSPF (AD 110) cùng có đường tới 10.1.0.0/16. Traffic luôn theo static dù muốn đi đường OSPF. Vì sao và muốn static chỉ làm dự phòng thì sao?',
    'R1# show ip route 10.1.0.0\nS  10.1.0.0/16 [1/0] via 10.0.0.2\nR1# show ip ospf rib   (OSPF có biết, nhưng không được đưa vào bảng)\n   10.1.0.0/16, Intra, cost 20, via 10.0.1.2',
    ['Static có AD nhỏ hơn, tăng AD static lên trên 110', 'Static có metric nhỏ hơn, tăng metric static lên trên 20', 'OSPF có cost quá cao, hạ cost OSPF xuống dưới 1', 'Static có prefix dài hơn, đổi static sang /8'],
    'Cùng một prefix, router chỉ đưa vào bảng route của nguồn có administrative distance nhỏ nhất. Floating static dùng AD cao hơn giao thức chính để chỉ xuất hiện khi route chính mất.'],
  ['route', 2, 'Log cho thấy lỗi dưới đây và OSPF chập chờn. Nguyên nhân?',
    '%OSPF-4-DUP_RTRID_NBR: OSPF detected duplicate router-id 1.1.1.1 from 10.0.12.2 on interface Gi0/0',
    ['Hai router OSPF trùng router-id', 'Hai router OSPF trùng IP trên Gi0/0', 'Hai router OSPF đặt khác area', 'Hai router OSPF khác process ID'],
    'Router-id phải duy nhất trong domain OSPF. Đặt lại router-id và khởi động lại tiến trình để áp dụng.'],

  // ------------------------------------------------------------------ acl
  ['acl', 1, 'Sau khi áp ACL chỉ có một dòng chặn Telnet, mọi lưu lượng khác cũng không đi được. Vì sao?',
    'access-list 100 deny tcp any any eq 23\ninterface Gi0/0\n ip access-group 100 in',
    ['Cuối ACL có dòng deny any ngầm', 'Dòng deny tcp chặn cả UDP và ICMP', 'ACL phải áp chiều out mới đúng', 'ACL số 100 chỉ lọc được IP nguồn'],
    'Gói không khớp dòng nào bị chặn bởi implicit deny ở cuối. Muốn cho phần còn lại phải thêm permit rõ ràng. Ở đây cần thêm permit ip any any.'],
  ['acl', 1, 'Máy 10.1.1.10 không ra được web dù ACL có dòng permit cho nó. Nguyên nhân?',
    'access-list 110 deny   ip 10.1.1.0 0.0.0.255 any\naccess-list 110 permit tcp host 10.1.1.10 any eq 80',
    ['Dòng deny khớp trước nên dòng permit bị bỏ qua', 'Dòng permit cần ghi thêm wildcard 0.0.0.255', 'Dòng permit phải dùng udp thay cho tcp', 'Dòng deny phải được đặt trong một ACL riêng'],
    'Thứ tự dòng quyết định. Dòng cụ thể (host .10) phải đặt trước dòng chung (cả /24).'],
  ['acl', 1, 'Muốn cho 192.168.1.0/24, một người viết dòng dưới đây. Lỗi là gì?',
    'access-list 10 permit 192.168.1.0 255.255.255.0',
    ['Phải ghi wildcard 0.0.0.255 thay cho mask', 'Phải ghi wildcard 0.0.255.255 thay cho mask', 'Phải thêm từ khoá host trước địa chỉ mạng', 'Phải đổi số ACL từ 10 sang 100'],
    'ACL dùng wildcard (đảo của mask). /24 tương ứng 0.0.0.255, không phải 255.255.255.0.'],
  ['acl', 2, 'ACL chặn mạng 10.1.1.0/24 đã tạo, nhưng counter không tăng và lưu lượng vẫn đi. Việc cần kiểm tra?',
    'Extended IP access list BLOCK\n    10 deny ip 10.1.1.0 0.0.0.255 any (0 matches)',
    ['ACL đã áp đúng interface và đúng chiều chưa', 'ACL đã có dòng permit ip any any ở cuối chưa', 'ACL đã được lưu vào startup-config chưa', 'ACL đã đổi sang loại standard chưa'],
    'Tạo ACL không có tác dụng cho đến khi áp bằng ip access-group đúng interface và đúng chiều in hoặc out. 0 match là dấu hiệu nó chưa thấy lưu lượng.'],
  ['acl', 2, 'Muốn chặn LAN không ra ngoài, ACL được áp out trên cổng LAN (Gi0/0) nhưng lưu lượng LAN vẫn đi ra. Sai ở đâu?',
    'interface Gi0/0  ! cổng nối LAN\n ip access-group BLOCK out',
    ['Phải áp in, vì gói từ LAN đi vào qua Gi0/0', 'Phải đổi BLOCK sang ACL standard mới lọc được', 'Phải reload router để ACL có hiệu lực', 'Phải đặt ip nat inside trước khi áp ACL'],
    'In/out tính theo router. Gói đi từ LAN vào router là inbound trên cổng LAN; outbound trên cổng đó chỉ lọc gói từ router ra LAN.'],
  ['acl', 3, 'ACL deny icmp áp out trên Gi0/1 nhưng ping từ chính router ra qua Gi0/1 vẫn đi được. Vì sao?',
    'interface Gi0/1\n ip access-group NO-ICMP out',
    ['ACL chiều out không lọc gói do router tự tạo', 'ACL chiều out chỉ lọc được TCP và UDP', 'ACL chiều out chỉ có hiệu lực sau khi reload', 'ACL chiều out không dùng được trên cổng Gigabit'],
    'Gói do router sinh ra không bị ACL outbound kiểm tra. Thử ping từ máy phía sau thiết bị khác, hoặc dùng ACL inbound ở đầu đối diện.'],

  // ------------------------------------------------------------------ nat
  ['nat', 1, 'LAN không ra Internet, show ip nat translations trống. Kết quả thống kê dưới đây. Sửa gì?',
    'Inside interfaces:\n  none\nOutside interfaces:\n  GigabitEthernet0/1',
    ['Đặt ip nat inside trên cổng LAN', 'Đặt ip nat outside trên cổng LAN', 'Đặt default route trỏ về cổng LAN', 'Xoá bảng dịch bằng clear ip nat translation'],
    'NAT cần biết đâu là inside và outside. Không có inside interface nào nên chẳng gói nào được dịch.'],
  ['nat', 1, 'Từ LAN ping tới router OK nhưng không ra Internet. Bảng định tuyến của router biên như dưới. Nguyên nhân?',
    'Gateway of last resort is not set\nC 192.168.1.0/24 is directly connected, Gi0/0\nC 203.0.113.0/30 is directly connected, Gi0/1',
    ['Thiếu default route trỏ tới ISP', 'Thiếu route về mạng 192.168.1.0/24', 'Cổng Gi0/1 đang bị shutdown', 'Thiếu ip helper-address trên cổng LAN'],
    'Router chỉ biết mạng nối trực tiếp, không có đường tới đích Internet nên bỏ gói. Default route chỉ ra next hop ở phía ISP. Sửa: ip route 0.0.0.0 0.0.0.0 203.0.113.2.'],
  ['nat', 2, 'NAT cấu hình như dưới nhưng không dịch gì cho LAN 192.168.20.0/24. Nguyên nhân?',
    'access-list 1 permit 192.168.10.0 0.0.0.255\nip nat inside source list 1 interface Gi0/1 overload',
    ['ACL của NAT không khớp dải LAN thật', 'Thiếu từ khoá overload ở lệnh NAT', 'Lệnh NAT phải dùng pool thay cho interface', 'ACL của NAT phải là loại extended'],
    'NAT chỉ dịch gói khớp ACL. Sai subnet trong ACL nghĩa là LAN thật không bao giờ được dịch.'],
  ['nat', 2, 'Chỉ một máy trong LAN ra Internet được tại một thời điểm; máy thứ hai chỉ ra được khi bản dịch của máy đầu đã hết hạn. Cấu hình bên dưới. Thiếu gì?',
    'ip nat pool PUB 203.0.113.10 203.0.113.10 netmask 255.255.255.0\nip nat inside source list 1 pool PUB',
    ['Từ khoá overload ở cuối lệnh NAT', 'Từ khoá extendable ở cuối lệnh NAT', 'Lệnh ip nat outside trên cổng LAN', 'Dòng permit any ở cuối access-list 1'],
    'Không overload thì NAT động là 1-1, pool một IP chỉ phục vụ một máy. PAT ghép nhiều phiên vào một IP bằng port.'],
  ['nat', 2, 'Static NAT cho web server 10.0.0.10 → 203.0.113.10. Người ngoài không vào được dù cấu hình dòng static. Cần kiểm tra điều gì?',
    'ip nat inside source static 10.0.0.10 203.0.113.10\nShow ip nat translations: --- 203.0.113.10 10.0.0.10',
    ['ip nat outside, ACL chiều vào và route của ISP', 'ip helper-address, DNS server và lease DHCP', 'Từ khoá overload và số lượng IP trong pool', 'Hello timer, area và router-id của OSPF'],
    'Static NAT chỉ là ánh xạ. Gói còn phải vào đúng interface đã đánh dấu outside, không bị ACL chặn, và đường về được định tuyến.'],
  ['nat', 2, 'Capture ở ISP thấy gói từ LAN có nguồn 192.168.1.x và không bao giờ có trả lời. Vì sao?',
    'Source: 192.168.1.20  Destination: 93.184.216.34',
    ['Gói chưa được NAT ở router biên', 'Gói hết TTL trước khi tới ISP', 'Gói bị máy chủ đích từ chối', 'Gói đi sai cổng TCP của dịch vụ'],
    'Địa chỉ private không được định tuyến ngoài Internet. Router biên phải dịch sang IP công cộng thì mới có đường trả về.'],
];

export const BANK = [...BASE, ...BANK2, ...BANK3];

// ------------------------------------------------------------------ tiện ích
const LEVELS = { 1: 'Dễ', 2: 'Vừa', 3: 'Khó' };
export const LEVEL_LABEL = LEVELS;

/** RNG tất định (mulberry32), giống lab/subnet.js. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(a, r) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Biến một dòng BANK thành câu hỏi có lựa chọn đã trộn; correct = chỉ số đáp án đúng. */
export function toQuestion(row, r = Math.random) {
  const [cat, level, text, ev, opts, why] = row;
  const order = shuffle([0, 1, 2, 3], r);
  return { cat, level, text, ev, options: order.map((i) => opts[i]), correct: order.indexOf(0), why };
}

/**
 * Chọn một câu theo nhóm ('mix' = tất cả) và mức (0 = mọi mức). Câu thuộc `seen` (tập chỉ số BANK) bị bỏ khi còn
 * câu khác; hết câu thì xoá `seen` để vòng mới. Trả về { q, idx } hoặc null nếu bộ lọc rỗng.
 */
export function pick(cat = 'mix', level = 0, r = Math.random, seen = new Set()) {
  const pool = BANK.map((row, idx) => ({ row, idx })).filter(({ row }) => (cat === 'mix' || row[0] === cat) && (!level || row[1] === level));
  if (!pool.length) return null;
  let fresh = pool.filter(({ idx }) => !seen.has(idx));
  if (!fresh.length) { for (const { idx } of pool) seen.delete(idx); fresh = pool; }
  const { row, idx } = fresh[Math.floor(r() * fresh.length)];
  seen.add(idx);
  return { q: toQuestion(row, r), idx };
}

/**
 * Bộ đề n câu không trùng, theo nhóm/mức. Nhóm 'mix' chia đều giữa các nhóm (xoay vòng) để bài thi không lệch chủ đề.
 * Ít câu hơn n thì trả hết số có. Mỗi phần tử: câu hỏi đã trộn lựa chọn (toQuestion).
 */
export function makeSet(cat = 'mix', level = 0, n = 20, r = Math.random) {
  const rows = BANK.filter((row) => (cat === 'mix' || row[0] === cat) && (!level || row[1] === level));
  const by = {};
  for (const row of rows) (by[row[0]] ||= []).push(row);
  const groups = Object.values(by).map((g) => shuffle(g, r));
  const out = [];
  for (let i = 0; out.length < n && groups.some((g) => g.length > i); i++) {
    for (const g of shuffle(groups, r)) if (g[i] && out.length < n) out.push(g[i]);
  }
  return shuffle(out, r).map((row) => toQuestion(row, r));
}

/** Cộng thêm một lượt vào thống kê { nhóm: { n, ok } } (không sửa object cũ). */
export function addStat(stats, cat, ok) {
  const x = stats?.[cat] || { n: 0, ok: 0 };
  return { ...stats, [cat]: { n: x.n + 1, ok: x.ok + (ok ? 1 : 0) } };
}
export function statRows(stats) {
  return Object.entries(CATS).map(([cat, label]) => {
    const x = stats?.[cat] || { n: 0, ok: 0 };
    return { cat, label, n: x.n, rate: x.n ? x.ok / x.n : null };
  });
}
