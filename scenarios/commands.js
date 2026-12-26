// scenarios/commands.js — bảng "Lệnh kiểm tra" hiện ở bước cuối của kịch bản, cho các bài chưa nhắc lệnh kiểm tra trong lời giải thích.
// Khoá: số kịch bản → [lệnh, xem gì (Việt), xem gì (Anh)]. Lệnh show gõ trên Cisco IOS trừ khi ghi khác.

export const CMDS = {
  s01: [
    ['arp -a', 'Trên PC: PC2 đã có MAC trong ARP cache chưa', 'On the PC: is PC2 in the ARP cache with its MAC'],
    ['show mac address-table dynamic', 'Switch học MAC nào ở cổng nào', 'Which MAC the switch learned on which port'],
  ],
  s02: [
    ['tracert -d 192.168.2.10', 'Trên PC: gói dừng ở router nào', 'On the PC: which router the packet stops at'],
    ['show ip route', 'Router có đường tới cả hai mạng không; thiếu chiều về thì ping vẫn hỏng', 'Does the router know both networks; without a return route the ping still fails'],
    ['show ip arp', 'Router đã có MAC của chặng kế chưa', 'Does the router have the MAC of the next hop'],
  ],
  s03: [
    ['show vlan brief', 'Cổng nào thuộc VLAN nào', 'Which port is in which VLAN'],
    ['show mac address-table vlan 10', 'Chỉ các MAC học được trong VLAN 10', 'Only the MACs learned in VLAN 10'],
  ],
  s04: [
    ['show interfaces trunk', 'Cổng có đang là trunk không, native VLAN, VLAN nào được đi qua', 'Is the port trunking, its native VLAN, which VLANs may pass'],
    ['show interfaces switchport', 'Chế độ cấu hình và chế độ đang chạy có khớp nhau không', 'Do the configured mode and the running mode match'],
  ],
  s05: [
    ['show spanning-tree', 'Ai là Root, vai trò và trạng thái từng cổng (Root, Desg, Altn)', 'Who is Root, plus the role and state of each port (Root, Desg, Altn)'],
    ['show spanning-tree root', 'Root của từng VLAN và Root Port đi về nó', 'The Root of each VLAN and the Root Port towards it'],
    ['spanning-tree vlan 1 root primary', 'Cấu hình: chủ động chọn switch làm Root', 'Configuration: choose the Root switch yourself'],
  ],
  s06: [
    ['show ip interface brief', 'Sub-interface của từng VLAN phải up/up và có IP', 'Each VLAN sub-interface must be up/up and have an IP'],
    ['show vlans', 'Trên router: sub-interface nào ứng với nhãn VLAN nào', 'On the router: which sub-interface goes with which VLAN tag'],
    ['show interfaces trunk', 'Trên switch: cổng lên router có cho đủ các VLAN đi qua không', 'On the switch: does the port to the router allow all the VLANs'],
  ],
  s07: [
    ['show ip ospf neighbor', 'Trạng thái FULL với DR và BDR; 2WAY giữa hai DROTHER là bình thường', 'FULL with the DR and BDR; 2WAY between two DROTHERs is normal'],
    ['show ip ospf interface', 'Area, timer Hello/Dead, priority: so hai đầu khi không thành láng giềng', 'Area, Hello/Dead timers, priority: compare both ends when no neighbour forms'],
    ['show ip ospf database', 'LSDB phải giống nhau trên mọi router cùng area', 'The LSDB must be identical on all routers in the area'],
  ],
  s08: [
    ['show ip eigrp neighbors', 'Có đủ láng giềng không, cột Q phải bằng 0', 'Are all neighbours present; the Q column must be 0'],
    ['show ip eigrp topology', 'P là Passive (ổn định), A là Active (đang đi hỏi); thấy cả Successor và Feasible Successor', 'P means Passive (stable), A means Active (querying); shows Successors and Feasible Successors'],
    ['show ip eigrp topology all-links', 'Thêm cả đường không đạt điều kiện khả thi', 'Also lists paths that fail the feasibility condition'],
  ],
  s09: [
    ['ipconfig /all', 'Trên PC: IP, gateway, DNS, máy DHCP nào cấp và hạn thuê', 'On the PC: IP, gateway, DNS, which DHCP server and the lease time'],
    ['show ip dhcp binding', 'IP nào đã cấp cho MAC nào', 'Which IP was given to which MAC'],
    ['show ip dhcp conflict', 'Các IP bị phát hiện trùng nên server không cấp nữa', 'IPs found to be duplicated, which the server no longer gives out'],
  ],
  s10: [
    ['nslookup www.example.com', 'DNS nào trả lời và trả IP gì', 'Which DNS server answered and with what IP'],
    ['ipconfig /displaydns', 'Trên Windows: bản ghi đang nằm trong cache và TTL còn lại', 'On Windows: cached records and the TTL left'],
    ['dig +trace www.example.com', 'Đi lại từng chặng: root, .com, example.com', 'Walks each stage again: root, .com, example.com'],
  ],
  s11: [
    ['show ip nat translations', 'Từng dòng dịch: inside local đổi thành inside global và cổng nào', 'Each translation: inside local to inside global and which port'],
    ['show ip nat statistics', 'Cổng inside/outside đã khai đúng chưa, số bản dịch và số lần trượt (misses)', 'Are the inside/outside ports set correctly, number of translations and misses'],
    ['clear ip nat translation *', 'Xoá bảng để thử lại (làm đứt các phiên đang chạy)', 'Empties the table for a new test (breaks the running sessions)'],
  ],
  s12: [
    ['show access-lists', 'Số lần khớp (matches) của từng dòng: biết dòng nào đang chặn', 'The match count of each line: shows which line is blocking'],
    ['show ip interface', 'ACL nào gắn ở cổng nào, chiều in hay out', 'Which ACL is on which port, inbound or outbound'],
  ],
  s13: [
    ['show standby brief', 'Ai Active, ai Standby, priority, cột P là có bật preempt', 'Who is Active or Standby, the priority; column P means preempt is on'],
    ['show standby', 'Timer, MAC ảo, thứ đang được track và lần đổi vai gần nhất', 'Timers, virtual MAC, tracked objects and the last role change'],
    ['show track', 'Cổng hoặc IP SLA đang theo dõi là Up hay Down', 'Is the tracked port or IP SLA Up or Down'],
  ],
  s14: [
    ['netstat -ano', 'Trên Windows: trạng thái từng kết nối và PID của chương trình', 'On Windows: the state of each connection and the PID of the program'],
    ['tcp.flags.syn == 1', 'Bộ lọc Wireshark: chỉ xem các gói mở kết nối', 'Wireshark filter: only the packets that open a connection'],
    ['tcp.flags.reset == 1', 'Bộ lọc Wireshark: kết nối bị từ chối hoặc bị cắt ngang', 'Wireshark filter: refused or aborted connections'],
  ],
  s16: [
    ['show ip traffic', 'Mục Frags: số gói đã cắt, đã ghép và không cắt được', 'The Frags section: packets fragmented, reassembled and not fragmentable'],
    ['show ip interface', 'MTU của IP trên từng cổng', 'The IP MTU of each port'],
    ['ip.flags.mf == 1 || ip.frag_offset > 0', 'Bộ lọc Wireshark: mọi mảnh của gói bị cắt', 'Wireshark filter: every fragment of a cut packet'],
  ],
  s17: [
    ['show ip bgp summary', 'Cột cuối là con số nghĩa là phiên đã lên; Idle hoặc Active là chưa lên', 'A number in the last column means the session is up; Idle or Active means it is not'],
    ['show ip bgp', 'Các prefix đã nhận, AS_PATH, dấu > là đường được chọn', 'Received prefixes, AS_PATH; the > mark is the chosen path'],
    ['show ip route bgp', 'Prefix đã thật sự vào bảng định tuyến chưa', 'Has the prefix really reached the routing table'],
  ],
  s18: [
    ['show ip route ospf', 'O là trong area, O IA là từ area khác', 'O is inside the area, O IA comes from another area'],
    ['show ip ospf border-routers', 'Router nào là ABR hoặc ASBR và đường tới nó', 'Which router is an ABR or ASBR and the path to it'],
    ['show ip ospf database summary', 'Các LSA Type 3 do ABR tạo', 'The Type 3 LSAs created by the ABR'],
  ],
  s19: [
    ['show spanning-tree', 'Dòng "protocol rstp", vai trò Altn, kiểu link P2p (có vậy mới lên nhanh)', 'The "protocol rstp" line, the Altn role, link type P2p (needed for fast convergence)'],
    ['show spanning-tree detail', 'Số lần đổi topology và lần cuối đến từ cổng nào', 'Number of topology changes and which port the last one came from'],
    ['spanning-tree mode rapid-pvst', 'Cấu hình: bật RSTP trên switch Cisco', 'Configuration: turn on RSTP on a Cisco switch'],
  ],
  s20: [
    ['show policy-map interface', 'Từng class: số gói khớp, số gói bị bỏ và hàng đợi đang dài bao nhiêu', 'For each class: matched packets, drops and the queue depth'],
    ['show class-map', 'Class nhận diện gói theo điều kiện gì', 'How each class recognises its packets'],
    ['ip.dsfield.dscp == 46', 'Bộ lọc Wireshark: gói thoại có còn mang nhãn EF không', 'Wireshark filter: do voice packets still carry the EF mark'],
  ],
  s21: [
    ['show ip route', 'O E2 là route từ ngoài vào OSPF, D EX là route từ ngoài vào EIGRP', 'O E2 is an external route in OSPF, D EX is an external route in EIGRP'],
    ['show ip protocols', 'Giao thức nào đang nhận route của giao thức nào', 'Which protocol is taking routes from which'],
    ['show ip ospf database external', 'LSA Type 5: metric, và tag để chống loop', 'Type 5 LSAs: the metric, and the tag used against loops'],
  ],
  s22: [
    ['ipconfig /all', 'Trên PC: đọc dòng Default Gateway, so với IP thật của router', 'On the PC: read the Default Gateway line and compare it with the real router IP'],
    ['arp -a', 'Gateway không có MAC trong danh sách là dấu hiệu gateway sai hoặc đã tắt', 'No MAC for the gateway in the list means a wrong or dead gateway'],
    ['ping 192.168.1.1', 'Thử thẳng tới router: thông thì chỉ sai cấu hình trên PC', 'Test the router directly: if it works, only the PC settings are wrong'],
  ],
  s23: [
    ['show vlan brief', 'Fa0/1 đang nằm ở dòng VLAN nào', 'Which VLAN line Fa0/1 is on'],
    ['show interfaces Fa0/1 switchport', 'Dòng Access Mode VLAN của đúng cổng đó', 'The Access Mode VLAN line of that very port'],
    ['show mac address-table interface Fa0/1', 'MAC của PC1 đang được học ở VLAN nào', 'In which VLAN the MAC of PC1 is learned'],
  ],
  s24: [
    ['show spanning-tree mst configuration', 'Tên region, revision và VLAN nào thuộc instance nào', 'Region name, revision and which VLAN is in which instance'],
    ['show spanning-tree mst configuration digest', 'So digest giữa các switch: khác nhau là khác region', 'Compare the digest between switches: different means another region'],
    ['show spanning-tree mst 1', 'Root và vai trò cổng của riêng instance 1', 'Root and port roles of instance 1 only'],
  ],
  s25: [
    ['show policy-map interface', 'Số gói khớp, bị bỏ, bị giữ lại theo từng class ở cổng WAN', 'Packets matched, dropped and delayed in each class on the WAN port'],
    ['show interfaces', 'Total output drops tăng đều là cổng đang nghẽn', 'Total output drops that keep growing mean the port is congested'],
  ],
  s26: [
    ['netsh interface ipv6 show neighbors', 'Trên Windows: neighbor cache, thay cho arp -a', 'On Windows: the neighbor cache, in place of arp -a'],
    ['show ipv6 neighbors', 'Trên router: IPv6, MAC và trạng thái (REACH, STALE)', 'On a router: IPv6, MAC and state (REACH, STALE)'],
    ['icmpv6.type == 135 || icmpv6.type == 136', 'Bộ lọc Wireshark: chỉ xem NS và NA', 'Wireshark filter: only NS and NA'],
  ],
  s27: [
    ['show ipv6 ospf neighbor', 'Láng giềng hiện theo Router ID dạng IPv4, trạng thái FULL', 'Neighbours are listed by IPv4-style Router ID, state FULL'],
    ['show ipv6 ospf interface', 'Địa chỉ link-local, area, timer, ai là DR', 'Link-local address, area, timers, who is DR'],
    ['show ipv6 route ospf', 'Next hop luôn là địa chỉ link-local', 'The next hop is always a link-local address'],
  ],
  s28: [
    ['ipconfig /all', 'Trên PC: IPv6 đến từ SLAAC hay DHCPv6, gateway là địa chỉ link-local', 'On the PC: IPv6 from SLAAC or DHCPv6; the gateway is a link-local address'],
    ['show ipv6 interface', 'Trên router: cổng có gửi RA không và máy lấy địa chỉ bằng cách nào', 'On the router: does the port send RAs and how hosts get their addresses'],
    ['show ipv6 dhcp binding', 'Địa chỉ DHCPv6 đã cấp (chỉ có khi dùng kiểu stateful)', 'DHCPv6 addresses given out (stateful mode only)'],
  ],
  s29: [
    ['show mpls ldp neighbor', 'Phiên LDP phải ở trạng thái Oper', 'The LDP session must be in state Oper'],
    ['show mpls forwarding-table', 'Nhãn vào, nhãn ra; Pop Label nghĩa là gỡ nhãn sớm (PHP)', 'Label in, label out; Pop Label means early label removal (PHP)'],
    ['show mpls interfaces', 'Cổng lõi nào chưa bật MPLS', 'Which core port has MPLS off'],
  ],
  s30: [
    ['show nve peers', 'NX-OS: các VTEP khác có đang Up không', 'NX-OS: are the other VTEPs Up'],
    ['show nve vni', 'NX-OS: VNI đang Up và học MAC bằng cách nào (DP là flood, CP là EVPN)', 'NX-OS: is the VNI Up and how it learns MACs (DP is flooding, CP is EVPN)'],
    ['show mac address-table', 'MAC ở xa hiện cổng nve1 kèm IP của VTEP', 'Remote MACs show port nve1 with the VTEP IP'],
  ],
  s31: [
    ['show bgp l2vpn evpn summary', 'NX-OS: phiên EVPN với Spine đã lên và nhận bao nhiêu route', 'NX-OS: is the EVPN session with the Spine up and how many routes came in'],
    ['show bgp l2vpn evpn', 'Route bắt đầu bằng [2] là type 2: MAC và IP của máy', 'Routes that start with [2] are type 2: host MAC and IP'],
    ['show ip arp suppression-cache detail', 'Các cặp IP và MAC mà VTEP tự trả lời thay', 'IP and MAC pairs the VTEP answers for'],
  ],
  s32: [
    ['show mpls forwarding-table', 'Nhãn 16004, 16005 đi ra cổng nào, chỗ nào Pop', 'Which port labels 16004 and 16005 leave by, and where they are popped'],
    ['show segment-routing mpls gb', 'IOS XE: dải SRGB, phải chứa mọi node SID', 'IOS XE: the SRGB range, which must contain all node SIDs'],
  ],
  s33: [
    ['show ip mroute', 'Cây (*,G) và (S,G): cổng vào, danh sách cổng ra, cờ T là đang chạy trên SPT', 'The (*,G) and (S,G) trees: incoming port, outgoing list; flag T means the SPT is in use'],
    ['show ip igmp groups', 'Cổng nào có máy nhận nhóm 239.1.1.1', 'Which port has receivers for group 239.1.1.1'],
    ['show ip pim neighbor', 'Thiếu láng giềng PIM thì cây đứt ở đó', 'A missing PIM neighbour breaks the tree there'],
    ['show ip rpf 10.1.1.10', 'Cổng đúng để nhận gói từ nguồn này', 'The correct port for packets from this source'],
  ],
  s34: [
    ['show ip route vrf A', 'Route của khách A, tách khỏi bảng chung', 'Routes of customer A, separate from the global table'],
    ['show ip bgp vpnv4 all labels', 'Nhãn VPN đã nhận cho từng prefix', 'The VPN label received for each prefix'],
    ['show mpls forwarding-table', 'Nhãn ngoài để tới PE bên kia', 'The outer label that leads to the other PE'],
    ['ping vrf A 192.168.2.20', 'Quên chữ vrf thì router tra nhầm bảng chung', 'Without the word vrf, the router looks in the global table'],
  ],
  s35: [
    ['show ip lisp map-cache', 'Trên ITR: EID nào đang ánh xạ tới RLOC nào', 'On the ITR: which EID maps to which RLOC'],
    ['show ip lisp database', 'Trên ETR: các EID mà nó đăng ký', 'On the ETR: the EIDs it registers'],
    ['show lisp site', 'Trên Map-Server: site nào đã đăng ký, lần cuối khi nào', 'On the Map-Server: which sites registered and when'],
  ],
  s36: [
    ['show authentication sessions', 'Máy ở cổng này đã xác thực chưa', 'Has the host on this port authenticated'],
    ['show cts role-based sgt-map all', 'IP nào đang thuộc nhóm SGT nào', 'Which IP belongs to which SGT'],
    ['show cts role-based permissions', 'Ma trận SGACL mà Edge đã tải từ ISE', 'The SGACL matrix the Edge downloaded from ISE'],
  ],
  s37: [
    ['show sdwan control connections', 'Kết nối tới vBond, vSmart, vManage phải là up', 'Connections to vBond, vSmart and vManage must be up'],
    ['show sdwan omp routes', 'Route của chi nhánh khác và TLOC của nó', 'Routes of other branches and their TLOCs'],
    ['show sdwan bfd sessions', 'Đường hầm nào up, đi qua màu nào', 'Which tunnels are up and over which color'],
  ],
  s38: [
    ['show dmvpn', 'Các spoke đã đăng ký: S là tĩnh, D là đường hầm tạo động', 'Registered spokes: S is static, D is a dynamic tunnel'],
    ['show ip nhrp', 'IP đường hầm nào ứng với IP thật nào', 'Which tunnel IP goes with which real IP'],
    ['show ip route nhrp', 'Các route H do NHRP cài (đường tắt giữa hai spoke)', 'H routes installed by NHRP (the shortcut between two spokes)'],
  ],
  s39: [
    ['show bfd neighbors details', 'Trạng thái Up, chu kỳ thật sau khi thương lượng, giao thức nào đang dùng', 'State Up, the real interval after negotiation, which protocols use it'],
    ['show ip ospf neighbor', 'Láng giềng OSPF phải mất ngay khi BFD xuống', 'The OSPF neighbour must go away as soon as BFD goes down'],
  ],
  s40: [
    ['sip || rtp', 'Bộ lọc Wireshark: xem cả báo hiệu và tiếng nói', 'Wireshark filter: signalling and voice together'],
    ['show call active voice brief', 'Trên voice gateway: cuộc gọi đang chạy, codec, số gói mất', 'On a voice gateway: active calls, codec, lost packets'],
    ['show sip-ua status', 'SIP có bật không và nghe ở cổng nào', 'Is SIP on and on which port it listens'],
  ],
  s42: [
    ['show ip dhcp snooping', 'VLAN nào đã bật và cổng nào được trust', 'Which VLANs are protected and which ports are trusted'],
    ['show ip dhcp snooping binding', 'Máy nào nhận IP gì ở cổng nào', 'Which host got which IP on which port'],
    ['ipconfig /all', 'Trên PC: dòng DHCP Server cho biết ai đã cấp IP', 'On the PC: the DHCP Server line shows who gave the IP'],
  ],
  s46: [
    ['show interfaces trunk', 'Native VLAN của trunk có trùng VLAN người dùng không', 'Is the trunk native VLAN the same as a user VLAN'],
    ['show interfaces switchport', 'Negotiation of Trunking phải là Off ở cổng người dùng', 'Negotiation of Trunking must be Off on user ports'],
  ],
  s47: [
    ['openssl s_client -connect bank.example.vn:443 -tls1_3', 'Chuỗi chứng chỉ, bộ mã đã chọn, có lên được TLS 1.3 không', 'Certificate chain, chosen cipher, does TLS 1.3 work'],
    ['tls.handshake.type == 1', 'Bộ lọc Wireshark: chỉ ClientHello, đọc được SNI', 'Wireshark filter: only ClientHello, where the SNI is readable'],
  ],
  s50: [
    ['netsh wlan show interfaces', 'Trên Windows: đang nối AP nào (BSSID), kênh, tốc độ, mức sóng', 'On Windows: which AP (BSSID), channel, speed and signal'],
    ['netsh wlan show networks mode=bssid', 'Mọi AP nghe được quanh đây và kênh của chúng', 'Every AP heard nearby and its channel'],
    ['show wireless client summary', 'WLC 9800: máy đang ở trạng thái Run là đã dùng được mạng', 'WLC 9800: state Run means the client can use the network'],
  ],
  s51: [
    ['eapol', 'Bộ lọc Wireshark: phải thấy đủ 4 bản tin; dừng ở bản tin 2 thường là sai mật khẩu', 'Wireshark filter: all 4 messages must appear; stopping at message 2 usually means a wrong password'],
    ['show wireless client mac-address <MAC> detail', 'WLC 9800: kiểu bảo mật, cách mã hoá và trạng thái của một máy', 'WLC 9800: security type, encryption and state of one client'],
  ],
  s52: [
    ['show ap summary', 'WLC 9800: AP nào đã gia nhập', 'WLC 9800: which APs have joined'],
    ['show wireless stats ap join summary', 'AP nào gia nhập hỏng và lý do', 'Which APs failed to join and why'],
    ['show capwap client rcb', 'Gõ trên AP: đang nối WLC nào, ở bước nào', 'Typed on the AP: which WLC it uses and at which stage'],
  ],
  s54: [
    ['show logging', 'Mức log gửi tới từng nơi, IP của Syslog server, các log trong bộ đệm', 'Log level for each destination, Syslog server IP, buffered logs'],
    ['show clock detail', 'Giờ hiện tại và nguồn giờ (NTP hay đặt tay)', 'The current time and its source (NTP or set by hand)'],
  ],
  s55: [
    ['snmpwalk -v2c -c <community> <IP> ifHCInOctets', 'Trên Linux: đọc bộ đếm 64 bit của mọi cổng', 'On Linux: read the 64-bit counters of every port'],
    ['show snmp', 'Số yêu cầu đã nhận, số lần sai community', 'Requests received and wrong community attempts'],
    ['show snmp host', 'Trap được gửi tới đâu, phiên bản nào', 'Where traps go and in which version'],
  ],
  s56: [
    ['show ip ssh', 'SSH đã bật chưa, phải là version 2.0', 'Is SSH on; it must be version 2.0'],
    ['show users', 'Ai đang đăng nhập và từ IP nào', 'Who is logged in and from which IP'],
    ['show running-config | section line vty', 'Dòng transport input chỉ được ghi ssh', 'The transport input line must say only ssh'],
  ],
  s57: [
    ['test aaa group tacacs+ <user> <password> legacy', 'Thử một tài khoản mà không cần đăng xuất', 'Tests an account without logging out'],
    ['show tacacs', 'Có nối được máy chủ không, số lần lỗi', 'Is the server reachable, number of failures'],
    ['show aaa servers', 'Máy chủ đang UP hay DEAD', 'Is the server UP or DEAD'],
  ],
  s61: [
    ['tcp.analysis.retransmission', 'Bộ lọc Wireshark: các đoạn phải gửi lại', 'Wireshark filter: segments that were sent again'],
    ['tcp.analysis.zero_window', 'Bộ lọc Wireshark: bên nhận đọc không kịp', 'Wireshark filter: the receiver cannot read fast enough'],
    ['netstat -s', 'Tổng số đoạn đã gửi và số đoạn gửi lại', 'Total segments sent and segments retransmitted'],
  ],
  s62: [
    ['show interfaces Tunnel0', 'Nguồn, đích, MTU và trạng thái của đường hầm', 'Source, destination, MTU and state of the tunnel'],
    ['show ip route 198.51.100.2', 'Đường tới tunnel destination không được đi qua chính Tunnel0', 'The path to the tunnel destination must not use Tunnel0 itself'],
  ],
  s63: [
    ['show vrrp brief', 'Ai Master, ai Backup, priority và IP ảo', 'Who is Master or Backup, the priority and the virtual IP'],
    ['show vrrp', 'MAC ảo, chu kỳ quảng bá, Master Down interval', 'Virtual MAC, advertisement interval, Master Down interval'],
  ],
  s64: [
    ['show ip nat translations', 'Dòng tĩnh luôn có sẵn, dù chưa có gói nào', 'Static lines are always there, even with no traffic'],
    ['show access-lists', 'ACL ở cổng ngoài có đang cho phép IP public đó không', 'Does the ACL on the outside port permit that public IP'],
  ],
  s81: [
    ['netsh wlan show interfaces', 'Trên laptop Windows: BSSID có đổi khi đi sang AP khác không', 'On a Windows laptop: does the BSSID change when you move to another AP'],
    ['show wireless client mac-address <MAC> mobility history', 'WLC 9800: máy đã đi qua những AP nào, lúc nào', 'WLC 9800: which APs the client used and when'],
  ],
};

const HEAD = [['Lệnh kiểm tra', 'Commands to check'], ['Gõ lệnh', 'Type this'], ['Cần để ý', 'What to look for']];
/** Mọi cặp [Việt, Anh] trong bảng lệnh, để ui/lang-dom.js dịch. */
export const CMD_PAIRS = [...HEAD, ...Object.values(CMDS).flat().map(([, vi, en]) => [vi, en])];

/** Gắn bảng lệnh vào bước cuối của kịch bản `id`. */
export function addCommands(id, events) {
  const rows = CMDS[id.slice(0, 3)], last = events.at(-1);
  if (rows) last.tables = { ...last.tables, cmd: { title: HEAD[0][0], cols: [HEAD[1][0], HEAD[2][0]], rows: rows.map(([cmd, vi]) => [cmd, vi]) } };
}
