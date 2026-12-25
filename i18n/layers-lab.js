// i18n/layers-lab.js — phần thực hành của mô hình tầng cho ui/osi3d.js: gây lỗi, lệnh Cisco kèm kết quả mẫu, câu hỏi chấm điểm.

// Mỗi lỗi cho gói dừng ở một bước: host + no + back xác định bước đó trong JOURNEY; layer là tầng OSI của nguyên nhân.
// where: chỗ hỏng thật mà người chơi Đoán lỗi phải chỉ ra (vài lỗi chấp nhận hai chỗ); signs: kết quả khác thường của từng phép kiểm tra trong PROBES;
// say: lời kể của người dùng; hard: lỗi thuộc mức khó.
// stop: câu hiện ở bước dừng; see: người dùng thấy gì; why: vì sao dừng ở đây; check: [lệnh, dấu hiệu]; fix: cách sửa.
export const FAULTS = [
  { id: 'dns', name: 'Sai máy chủ DNS', host: 'pc', no: 7, back: false, layer: 7,
    stop: 'Hỏi DNS không ai trả lời nên không biết IP của trang web. Chưa có gói nào gửi tới máy chủ.',
    see: 'Mọi trang đều báo không tìm thấy máy chủ, nhưng ping 8.8.8.8 vẫn được.',
    why: 'Tên miền phải đổi ra IP trước. Thiếu IP đích thì tầng 3 không có gì để ghi vào header.',
    check: [['ping 8.8.8.8', 'được: từ tầng 3 trở xuống vẫn tốt'], ['ipconfig /all', 'xem dòng DNS Servers có đúng không'], ['nslookup example.com', 'hết giờ chờ (timed out)'], ['nslookup example.com 8.8.8.8', 'hỏi DNS khác thì được: đúng là do DNS đang khai']],
    say: 'Phần mềm chấm công vẫn chạy, nhưng gõ tên trang web nào cũng không ra.',
    where: [['pc', 7]],
    signs: { ipcfg: 'IP 192.168.1.10/24, gateway 192.168.1.1, DNS 192.168.1.99.', dns: 'DNS request timed out. Không máy nào trả lời ở 192.168.1.99.', web: 'ERR_NAME_NOT_RESOLVED: không tìm thấy tên máy chủ.' },
    fix: 'Sửa địa chỉ DNS trên máy, hoặc sửa trong DHCP nếu cả phòng cùng bị.' },
  { id: 'cert', name: 'Chứng chỉ hết hạn', host: 'pc', no: 6, back: false, layer: 6,
    stop: 'Trình duyệt kiểm chứng chỉ thấy đã hết hạn nên dừng lại và cảnh báo. Yêu cầu HTTP chưa được gửi.',
    see: 'Trang cảnh báo "Your connection is not private", mã NET::ERR_CERT_DATE_INVALID.',
    why: 'Kết nối TCP đã mở được, chỉ bước xác thực của TLS không đạt. Mạng không có lỗi.',
    check: [['Bấm vào biểu tượng cạnh địa chỉ web', 'xem ngày hết hạn của chứng chỉ'], ['Xem đồng hồ của máy', 'đồng hồ chạy sai ngày cũng gây đúng lỗi này'], ['Test-NetConnection example.com -Port 443', 'TcpTestSucceeded: True, tức là tầng 4 tốt']],
    say: 'Hôm qua vẫn vào được, sáng nay trang đặt hàng hiện cảnh báo.',
    where: [['server', 6], ['pc', 6]],
    signs: { web: 'NET::ERR_CERT_DATE_INVALID: kết nối không riêng tư.', near: 'Cũng gặp đúng cảnh báo đó.' },
    fix: 'Quản trị máy chủ gia hạn chứng chỉ. Nếu chỉ một máy bị thì chỉnh lại ngày giờ máy đó.' },
  { id: 'gateway', name: 'PC thiếu default gateway', host: 'pc', no: 3, back: false, layer: 3,
    stop: 'Máy chủ ở mạng khác, mà PC không có default gateway nên không biết đưa gói cho ai.',
    see: 'Máy trong cùng mạng vẫn thấy nhau, nhưng không ra được mạng khác. Ping ra ngoài báo lỗi ngay.',
    why: 'PC so IP đích với subnet của mình, thấy khác mạng, rồi tìm đường đi. Bảng định tuyến của PC không có đường mặc định.',
    check: [['ipconfig', 'dòng Default Gateway để trống'], ['ping 192.168.1.20', 'máy cùng mạng: được'], ['route print', 'không có dòng 0.0.0.0']],
    say: 'Em vẫn in được ra máy in trong phòng, nhưng không vào được trang đặt hàng.',
    where: [['pc', 3]],
    signs: { ipcfg: 'IP 192.168.1.10/24, gateway để trống, DNS 192.168.1.53.', srv: 'PING: transmit failed. General failure.', tcp: 'TcpTestSucceeded: False, báo ngay.', web: 'Báo lỗi gần như ngay: không tới được địa chỉ này.' },
    fix: 'Khai default gateway 192.168.1.1, hoặc chuyển máy sang nhận IP tự động từ DHCP.' },
  { id: 'vlan', name: 'Cổng của PC sai VLAN', host: 'switch', no: 2, back: false, layer: 2,
    stop: 'Cổng của PC đang thuộc VLAN 20, nên switch chỉ gửi khung trong VLAN 20. Gateway 192.168.1.1 nằm ở VLAN 10 nên không nhận được gì.',
    see: 'Đèn cổng vẫn sáng, IP khai tĩnh vẫn đúng, nhưng không ping được gateway.',
    why: 'Mỗi VLAN là một mạng riêng ở tầng 2. Câu hỏi ARP của PC cũng không tới được router, nên PC không bao giờ biết MAC của gateway.',
    check: [['ping 192.168.1.1', 'Destination host unreachable, do chính PC báo'], ['arp -a', 'không có dòng của 192.168.1.1'], ['show vlan brief', 'cổng của PC nằm ở VLAN khác'], ['show mac address-table interface gi0/1', 'MAC của PC học ở VLAN sai']],
    say: 'Em mới đổi chỗ ngồi, cắm dây sang ổ khác thì mất mạng.', hard: true,
    where: [['switch', 2]],
    signs: { arp: 'Không có dòng nào cho 192.168.1.10.', gw: 'Reply from 192.168.1.10: Destination host unreachable. Chính PC tự báo.', srv: 'Reply from 192.168.1.10: Destination host unreachable.', dns: 'DNS request timed out.', tcp: 'TcpTestSucceeded: False.', sw: 'Gi0/1 (PC): connected, VLAN 20. Gi0/24 (router): connected, trunk.', web: 'ERR_NAME_NOT_RESOLVED: không tìm thấy tên máy chủ.' },
    fix: 'Vào cổng đó trên switch, gõ: switchport access vlan 10' },
  { id: 'cable', name: 'Đứt cáp mạng của PC', host: 'pc', no: 1, back: false, layer: 1,
    stop: 'Không có đường truyền nên không phát được tín hiệu nào ra ngoài.',
    see: 'Đèn cổng tắt, Windows hiện dấu X đỏ hoặc "Network cable unplugged".',
    why: 'Tầng 1 hỏng thì mọi tầng trên đều không chạy được, dù cấu hình IP đúng hết.',
    check: [['Nhìn đèn ở cổng máy và cổng switch', 'tắt'], ['ipconfig', 'Media disconnected'], ['show interfaces status', 'cổng báo notconnect']],
    say: 'Phòng vừa dọn dẹp xong thì máy em mất mạng.',
    where: [['pc', 1], ['switch', 1]],
    signs: { arp: 'Không có dòng nào cho 192.168.1.10.', led: 'Đèn tắt ở cả PC lẫn switch. Thay dây khác thì đèn sáng lại.', ipcfg: 'Media disconnected.', gw: 'PING: transmit failed. General failure.', srv: 'PING: transmit failed. General failure.', dns: 'Không gửi được câu hỏi nào.', tcp: 'TcpTestSucceeded: False, báo ngay.', sw: 'Gi0/1 (PC): notconnect, VLAN 10. Gi0/24 (router): connected, trunk.', web: 'ERR_INTERNET_DISCONNECTED: máy không có mạng.' },
    fix: 'Cắm chặt lại, thay dây khác đã biết là tốt, rồi thử cổng tường và cổng switch khác.' },
  { id: 'port', name: 'Cổng switch bị khoá (err-disabled)', host: 'switch', no: 1, back: false, layer: 2,
    stop: 'Switch đã tự khoá cổng Gi0/1 vì phát hiện điều bất thường, nên không nhận tín hiệu từ PC nữa.',
    see: 'PC báo như thể rút dây mạng, dù dây vẫn cắm chặt. Đổi dây khác cũng không được.',
    why: 'Đường truyền bị ngắt ở tầng 1, nhưng lý do thường nằm ở tầng 2: port security thấy MAC lạ, hoặc BPDU guard thấy có switch khác cắm vào. Đôi khi do chính tầng 1, như link chập chờn liên tục.',
    check: [['show interfaces status', 'cổng báo err-disabled, không phải notconnect'], ['show interfaces status err-disabled', 'cho biết lý do bị khoá'], ['show port-security interface gi0/1', 'có Security Violation Count hay không']],
    say: 'Em cắm thêm cái switch nhỏ để chia mạng, được một lúc thì mất luôn.', hard: true,
    where: [['switch', 1], ['switch', 2]],
    signs: { arp: 'Không có dòng nào cho 192.168.1.10.', led: 'Đèn PC tắt, đèn cổng switch màu cam. Thay dây khác vẫn vậy.', ipcfg: 'Media disconnected.', gw: 'PING: transmit failed. General failure.', srv: 'PING: transmit failed. General failure.', dns: 'Không gửi được câu hỏi nào.', tcp: 'TcpTestSucceeded: False, báo ngay.', sw: 'Gi0/1 (PC): err-disabled, VLAN 10. Gi0/24 (router): connected, trunk.', web: 'ERR_INTERNET_DISCONNECTED: máy không có mạng.' },
    fix: 'Xử lý nguyên nhân trước (gỡ thiết bị lạ), rồi vào cổng gõ shutdown, sau đó no shutdown.' },
  { id: 'route', name: 'Router thiếu đường đi', host: 'router', no: 3, back: false, layer: 3,
    stop: 'Router tra bảng không thấy dòng nào khớp IP đích nên bỏ gói và thường báo ICMP "không tới được" cho PC.',
    see: 'Ping được gateway nhưng không tới được máy chủ.',
    why: 'Router chỉ chuyển gói khi có đường khớp. Không có cả đường mặc định thì gói bị bỏ.',
    check: [['ping 192.168.1.1', 'được: từ PC tới router tốt'], ['tracert 10.0.0.5', 'dừng ngay ở router đầu tiên'], ['show ip route 10.0.0.5', '% Network not in table, hoặc % Subnet not in table']],
    say: 'Cả phòng không vào được trang đặt hàng, nhưng trong phòng vẫn chia sẻ file cho nhau được.',
    where: [['router', 3]],
    signs: { srv: 'Reply from 192.168.1.1: Destination host unreachable. Router báo về.', tcp: 'TcpTestSucceeded: False.', rt: '% Network not in table', web: 'Không tới được máy chủ.' },
    fix: 'Thêm đường tĩnh, ví dụ: ip route 10.0.0.0 255.255.255.0 172.16.0.2, hoặc sửa OSPF nếu đang dùng.' },
  { id: 'firewall', name: 'Tường lửa máy chủ chặn cổng 443', host: 'server', no: 4, back: false, layer: 4,
    stop: 'Gói đã tới máy chủ, nhưng tường lửa trên máy thấy cổng đích 443 bị cấm nên lặng lẽ bỏ đi.',
    see: 'Trình duyệt quay rất lâu rồi báo ERR_CONNECTION_TIMED_OUT. Ping máy chủ vẫn được.',
    why: 'Ping dùng ICMP, không có số cổng, nên không bị luật chặn cổng 443 ảnh hưởng.',
    check: [['ping 10.0.0.5', 'được: tầng 3 tốt'], ['Test-NetConnection 10.0.0.5 -Port 443', 'TcpTestSucceeded: False, chờ khá lâu'], ['Bắt gói ở máy chủ', 'thấy SYN tới nhiều lần, không có SYN-ACK trả về']],
    say: 'Từ khi máy chủ được cập nhật tối qua, không ai vào được trang.', hard: true,
    where: [['server', 4]],
    signs: { tcp: 'TcpTestSucceeded: False, phải chờ khoảng 20 giây mới báo.', web: 'ERR_CONNECTION_TIMED_OUT: quay rất lâu rồi báo hết giờ chờ.', near: 'Cũng quay rất lâu rồi hết giờ chờ.' },
    fix: 'Mở TCP 443 trên tường lửa của máy chủ, chỉ cho những mạng cần dùng.' },
  { id: 'refused', name: 'Dịch vụ web chưa chạy', host: 'server', no: 4, back: false, layer: 7,
    stop: 'Gói tới nơi, nhưng không có chương trình nào nghe ở cổng 443. Máy chủ trả RST, tức là từ chối.',
    see: 'Trình duyệt báo ngay ERR_CONNECTION_REFUSED, không phải chờ.',
    why: 'Tầng 4 của máy chủ vẫn chạy nên mới trả lời được RST. Nguyên nhân nằm ở ứng dụng phía trên.',
    check: [['Test-NetConnection 10.0.0.5 -Port 443', 'TcpTestSucceeded: False'], ['Trên máy chủ Linux: ss -ltn', 'không có dòng nào nghe ở cổng 443'], ['systemctl status nginx', 'inactive hoặc failed']],
    say: 'Bấm vào trang là báo lỗi ngay lập tức, ai cũng bị.',
    where: [['server', 7]],
    signs: { tcp: 'TcpTestSucceeded: False, nhưng báo rất nhanh.', web: 'ERR_CONNECTION_REFUSED: bị từ chối, báo ngay.', near: 'Cũng bị từ chối ngay.' },
    fix: 'Khởi động lại dịch vụ web và đọc log xem vì sao nó dừng.' },
  { id: 'back', name: 'Máy chủ thiếu default gateway', host: 'server', no: 3, back: true, layer: 3,
    stop: 'Yêu cầu đã tới nơi, nhưng máy chủ không có đường về mạng của PC nên câu trả lời kẹt lại ở đây.',
    see: 'Nhìn từ PC giống hệt như bị chặn: hết giờ chờ. Máy cùng mạng với máy chủ thì vào được bình thường.',
    why: 'Muốn liên lạc được thì cả chiều đi và chiều về đều phải có đường.',
    check: [['ping 10.0.0.5 từ PC', 'Request timed out'], ['ping 10.0.0.5 từ máy cùng mạng với nó', 'được'], ['Trên máy chủ: ip route', 'không có dòng default']],
    say: 'Máy chủ vừa chuyển sang chỗ mới. Người ngồi cạnh nó vào được, còn phòng em thì không.', hard: true,
    where: [['server', 3]],
    signs: { srv: 'Request timed out.', tcp: 'TcpTestSucceeded: False, phải chờ khoảng 20 giây mới báo.', web: 'ERR_CONNECTION_TIMED_OUT: quay rất lâu rồi báo hết giờ chờ.' },
    fix: 'Khai default gateway cho máy chủ. Khi kiểm lỗi, luôn kiểm cả đường về.' },
  { id: 'e404', name: 'Trang không tồn tại (404)', host: 'pc', no: 7, back: true, layer: 7,
    stop: 'Cả đi lẫn về đều trót lọt. Chỉ là máy chủ trả lời: không có trang này.',
    see: 'Trình duyệt hiện 404 Not Found.',
    why: 'Nhận được mã 404 chứng tỏ cả 7 tầng đã làm xong việc. Không cần kiểm cáp, IP hay tường lửa.',
    check: [['Xem lại địa chỉ web', 'gõ sai đường dẫn'], ['curl -I https://example.com/abc', 'HTTP/1.1 404 Not Found hoặc HTTP/2 404'], ['Mở trang chủ của trang đó', 'vẫn vào được']],
    say: 'Em bấm vào link trong một mail cũ thì không ra trang.',
    where: [['server', 7]],
    signs: { web: '404 Not Found, trang do chính máy chủ trả về.', near: 'Cũng gặp 404.' },
    fix: 'Sửa lại đường dẫn, hoặc nhờ người quản trị trang khôi phục trang.' },
  { id: 'dhcp', name: 'DHCP hết địa chỉ', host: 'pc', no: 3, back: false, layer: 7,
    stop: 'PC xin IP mà không được cấp, nên tự đặt 169.254.20.7. Địa chỉ này không có gateway, không ra được mạng khác.',
    see: 'Máy mới mở lên thì không có mạng, máy đã mở từ trước vẫn chạy bình thường.',
    why: 'Dịch vụ cấp IP (DHCP, tầng 7) đã phát hết dải. Hậu quả nhìn thấy ở tầng 3 của PC: IP 169.254.x.x, còn gọi là APIPA.',
    check: [['ipconfig /all', 'IP bắt đầu bằng 169.254, không có gateway'], ['ipconfig /renew', 'báo không liên lạc được máy chủ DHCP'], ['show ip dhcp pool', 'số địa chỉ đã cấp bằng tổng số địa chỉ'], ['show ip dhcp binding', 'danh sách dài kín dải']],
    say: 'Hôm nay phòng có nhiều khách mang máy tới. Máy em mới mở lên thì không có mạng.',
    where: [['pc', 3], ['pc', 7]],
    signs: { ipcfg: 'IP 169.254.20.7/16 (máy tự đặt), gateway trống, DNS trống.', gw: 'PING: transmit failed. General failure.', srv: 'PING: transmit failed. General failure.', dns: 'Không gửi được câu hỏi nào.', tcp: 'TcpTestSucceeded: False, báo ngay.', arp: 'Không có dòng nào cho 192.168.1.10.', web: 'ERR_NAME_NOT_RESOLVED: không tìm thấy tên máy chủ.' },
    fix: 'Mở rộng dải cấp, rút ngắn thời gian thuê (lease), hoặc tách khách sang mạng riêng.' },
  { id: 'wrongip', name: 'PC khai nhầm IP khác mạng', host: 'router', no: 2, back: false, layer: 3,
    stop: 'PC mang IP 192.168.10.10, không thuộc mạng 192.168.1.0/24 ở cổng này, nên router không trả lời ARP của nó.',
    see: 'Có đèn mạng, đúng VLAN, nhưng không ping được gateway.',
    why: 'IP của máy và của gateway phải cùng một mạng con. Ở đây sai một số: 192.168.10.10 thay vì 192.168.1.10.',
    check: [['ipconfig', 'IP và Default Gateway không cùng mạng'], ['ping 192.168.1.1', 'Destination host unreachable, do chính PC báo'], ['show ip arp trên router', 'không có dòng nào của PC']],
    say: 'Em tự đặt IP theo hướng dẫn trên mạng, xong thì không vào được gì.',
    where: [['pc', 3]],
    signs: { ipcfg: 'IP 192.168.10.10/24, gateway 192.168.1.1, DNS 192.168.1.53.', gw: 'Reply from 192.168.10.10: Destination host unreachable. Chính PC tự báo.', srv: 'Reply from 192.168.10.10: Destination host unreachable.', dns: 'DNS request timed out.', tcp: 'TcpTestSucceeded: False.', arp: 'Không có dòng nào cho 192.168.1.10.', web: 'ERR_NAME_NOT_RESOLVED: không tìm thấy tên máy chủ.' },
    fix: 'Sửa lại IP cho đúng mạng, hoặc chuyển sang nhận IP tự động.' },
  { id: 'dupip', name: 'Trùng địa chỉ IP', host: 'switch', no: 2, back: true, layer: 3,
    stop: 'Một máy in cũng mang IP 192.168.1.10. Router đang nhớ MAC của máy in, nên câu trả lời bị gửi nhầm sang cổng của nó.',
    see: 'Mạng lúc được lúc mất, tuỳ lúc đó router đang nhớ MAC của máy nào.',
    why: 'Một IP chỉ được thuộc về một máy. Hai máy cùng trả lời ARP thì bảng ARP của router đổi qua đổi lại.',
    check: [['ping -t 192.168.1.1', 'lúc thông lúc mất'], ['show ip arp 192.168.1.10', 'gõ vài lần thấy MAC đổi'], ['show mac address-table address <MAC lạ>', 'tìm ra máy trùng đang cắm ở cổng nào']],
    say: 'Từ hôm có máy in mới, mạng của em lúc được lúc mất.', hard: true,
    where: [['pc', 3]],
    signs: { gw: 'Lúc Reply, lúc Request timed out, xen kẽ nhau.', srv: 'Lúc Reply, lúc Request timed out, xen kẽ nhau.', dns: 'Lúc ra 10.0.0.5, lúc hết giờ chờ.', tcp: 'Lần True, lần False.', arp: 'Gõ hai lần ra hai MAC khác nhau cho 192.168.1.10.', web: 'Lúc mở được, lúc quay mãi.' },
    fix: 'Đổi IP của máy in, rồi loại các IP đặt tay ra khỏi dải DHCP (ip dhcp excluded-address).' },
  { id: 'trunk', name: 'Trunk không cho VLAN 10 đi qua', host: 'switch', no: 2, back: false, layer: 2,
    stop: 'Cổng trunk Gi0/24 không cho phép VLAN 10, nên khung của PC không ra được phía router.',
    see: 'Cả VLAN 10 mất mạng cùng lúc, các VLAN khác vẫn bình thường.',
    why: 'Trunk chỉ chở những VLAN nằm trong danh sách cho phép. Hay gặp khi ai đó gõ switchport trunk allowed vlan 1,20 mà quên chữ add.',
    check: [['ping 192.168.1.1', 'Destination host unreachable'], ['show interfaces status', 'cổng vẫn connected, dễ tưởng là tốt'], ['show interfaces trunk', 'dòng Vlans allowed on trunk không có 10']],
    say: 'Cả phòng kế toán mất mạng, phòng kỹ thuật ngay bên cạnh vẫn bình thường.', hard: true,
    where: [['switch', 2]],
    signs: { gw: 'Reply from 192.168.1.10: Destination host unreachable. Chính PC tự báo.', srv: 'Reply from 192.168.1.10: Destination host unreachable.', dns: 'DNS request timed out.', tcp: 'TcpTestSucceeded: False.', trunk: 'Gi0/24: VLAN được phép là 1,20.', arp: 'Không có dòng nào cho 192.168.1.10.', web: 'ERR_NAME_NOT_RESOLVED: không tìm thấy tên máy chủ.' },
    fix: 'Vào cổng Gi0/24, gõ: switchport trunk allowed vlan add 10' },
  { id: 'acl', name: 'ACL trên router chặn cổng 443', host: 'router', no: 3, back: false, layer: 4,
    stop: 'Router có đường tới máy chủ, nhưng danh sách kiểm soát (ACL) trên cổng cấm TCP 443 từ mạng của PC nên gói bị bỏ.',
    see: 'Ping máy chủ được mà không mở được trang. Máy ở mạng khác vẫn vào bình thường.',
    why: 'ACL mở rộng đọc cả số cổng của tầng 4. Ping dùng ICMP nên không khớp dòng cấm này.',
    check: [['ping 10.0.0.5', 'được'], ['Thử từ máy ở mạng khác', 'vào được: máy chủ không có lỗi'], ['show access-lists', 'dòng deny có số matches tăng dần'], ['show ip interface gi0/0.10', 'cho biết ACL nào đang gắn vào cổng']],
    say: 'Chỉ phòng em không vào được trang đặt hàng, các việc khác vẫn bình thường.', hard: true,
    where: [['router', 3]],
    signs: { tcp: 'TcpTestSucceeded: False.', acl: '10 deny tcp 192.168.1.0 0.0.0.255 host 10.0.0.5 eq 443 (58 matches), rồi 20 permit ip any any', web: 'Không tới được máy chủ.' },
    fix: 'Thêm dòng permit cho mạng này vào trước dòng deny. Nhớ rằng ACL đọc từ trên xuống.' },
];

// Các phép kiểm tra trong Đoán lỗi: [mã, tên, kết quả khi mọi thứ bình thường]. Lỗi nào khác thường thì ghi đè trong `signs`.
export const PROBES = [
  ['web', 'Đọc thông báo của trình duyệt', 'Trang mở bình thường.'],
  ['led', 'Nhìn đèn cổng, thử thay dây', 'Đèn sáng xanh ở cả hai đầu.'],
  ['ipcfg', 'ipconfig /all trên PC', 'IP 192.168.1.10/24, gateway 192.168.1.1, DNS 192.168.1.53.'],
  ['gw', 'ping 192.168.1.1 (gateway)', 'Reply from 192.168.1.1: thông.'],
  ['srv', 'ping 10.0.0.5 (máy chủ)', 'Reply from 10.0.0.5: thông.'],
  ['dns', 'nslookup shop.example.com', 'Trả về 10.0.0.5, đúng.'],
  ['tcp', 'Test-NetConnection 10.0.0.5 -Port 443', 'TcpTestSucceeded: True.'],
  ['sw', 'show interfaces status trên switch', 'Gi0/1 (PC): connected, VLAN 10. Gi0/24 (router): connected, trunk.'],
  ['trunk', 'show interfaces trunk trên switch', 'Gi0/24: VLAN được phép là 1,10,20.'],
  ['arp', 'show ip arp 192.168.1.10 trên router', 'Có một dòng, đúng MAC của PC.'],
  ['acl', 'show access-lists trên router', 'Không có dòng nào chặn.'],
  ['rt', 'show ip route 10.0.0.5 trên router', 'Có đường tới 10.0.0.0/24.'],
  ['near', 'Mở trang từ một máy cùng mạng với máy chủ', 'Mở được bình thường.'],
];

// Lệnh trên thiết bị Cisco: [lệnh, kết quả mẫu, cách đọc].
export const CLI = {
  osi7: [
    ['R1#show ip dhcp binding', `Bindings from all pools not associated with VRF:
IP address       Client-ID/           Lease expiration        Type
                 Hardware address
192.168.1.50     0100.1a2b.3c4d.5e    Mar 02 2026 09:15 AM    Automatic`, 'Router đang làm máy chủ DHCP. IP 192.168.1.50 đã cấp cho máy có MAC 001a.2b3c.4d5e; số 01 ở đầu nghĩa là Ethernet.'],
    ['R1#ping example.com', `Translating "example.com"...domain server (192.168.1.53) [OK]

Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 203.0.113.10, timeout is 2 seconds:
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 1/2/4 ms`, 'Dòng đầu cho biết DNS trả lời được. Dấu ! là một lần ping thành công, dấu . là hết giờ chờ.'],
  ],
  osi6: [
    ['R1#show ip ssh', `SSH Enabled - version 2.0
Authentication methods:publickey,keyboard-interactive,password
Authentication timeout: 120 secs; Authentication retries: 3
Minimum expected Diffie Hellman key size : 2048 bits`, 'Quản trị từ xa đang được mã hoá bằng SSH phiên bản 2. Nếu thấy version 1.99 nghĩa là vẫn nhận cả bản 1 đã cũ, nên gõ ip ssh version 2.'],
  ],
  osi5: [
    ['R1#show users', `    Line       User       Host(s)              Idle       Location
*  0 con 0                idle                 00:00:00
   2 vty 0     admin      idle                 00:03:12 192.168.1.10`, 'Có hai phiên đang mở: một qua cổng console (dấu * là phiên của bạn) và một từ xa của admin, từ máy 192.168.1.10, đã để không 3 phút 12 giây.'],
  ],
  osi4: [
    ['R1#show tcp brief', `TCB       Local Address           Foreign Address         (state)
6523A4FC  192.168.1.1.22          192.168.1.10.51000      ESTAB`, 'Router có một kết nối TCP đã mở: cổng 22 (SSH) với máy 192.168.1.10. Số sau dấu chấm cuối cùng là số cổng.'],
    ['R1#show access-lists', `Extended IP access list WEB
    10 permit tcp any host 10.0.0.5 eq 443 (152 matches)
    20 deny ip any any (37 matches)`, 'Đọc từ trên xuống, khớp dòng nào thì dừng ở dòng đó. Chỉ cho TCP 443 tới 10.0.0.5; đã có 37 gói khác bị chặn.'],
  ],
  osi3: [
    ['R1#show ip route', `Gateway of last resort is 203.0.113.1 to network 0.0.0.0

S*    0.0.0.0/0 [1/0] via 203.0.113.1
      10.0.0.0/24 is subnetted, 1 subnets
O        10.0.0.0 [110/2] via 172.16.0.2, 00:12:41, GigabitEthernet0/1
      (bỏ bớt vài dòng)
      192.168.1.0/24 is variably subnetted, 2 subnets, 2 masks
C        192.168.1.0/24 is directly connected, GigabitEthernet0/0.10
L        192.168.1.1/32 is directly connected, GigabitEthernet0/0.10`, 'C là mạng nối trực tiếp, L là IP của chính router, O học từ OSPF, S* là đường mặc định khai tay. Trong [110/2], 110 là AD và 2 là metric.'],
    ['R1#show ip interface brief', `Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     unassigned      YES unset  up                    up
GigabitEthernet0/0.10  192.168.1.1     YES manual up                    up
GigabitEthernet0/1     172.16.0.1      YES manual up                    up
GigabitEthernet0/2     203.0.113.5     YES manual up                    up
Serial0/0/0            unassigned      YES unset  administratively down down`, 'Status là tầng 1, Protocol là tầng 2. Gi0/0.10 là cổng con (subinterface) lo VLAN 10, vì đường nối với switch là trunk; IP nằm ở cổng con nên cổng chính để trống. Cổng Serial0/0/0 bị tắt bằng lệnh; muốn mở thì gõ no shutdown.'],
  ],
  osi2: [
    ['SW1#show mac address-table', `          Mac Address Table
-------------------------------------------

Vlan    Mac Address       Type        Ports
----    -----------       --------    -----
  10    001a.2b3c.4d5e    DYNAMIC     Gi0/1
  10    001a.2b3c.0001    DYNAMIC     Gi0/24`, 'Switch học được máy 001a.2b3c.4d5e ở cổng Gi0/1, thuộc VLAN 10. DYNAMIC nghĩa là tự học, lâu không thấy sẽ xoá.'],
    ['SW1#show vlan brief', `VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Gi0/3, Gi0/4
10   KETOAN                           active    Gi0/1
20   KYTHUAT                          active    Gi0/2`, 'Mỗi cổng access nằm ở đúng một VLAN. Cổng trunk (ở đây là Gi0/24) không hiện trong bảng này; xem nó bằng show interfaces trunk.'],
  ],
  osi1: [
    ['SW1#show interfaces status', `Port      Name        Status       Vlan   Duplex  Speed Type
Gi0/1     PC-KeToan   connected    10     a-full  a-1000 10/100/1000BaseTX
Gi0/2                 notconnect   20       auto    auto 10/100/1000BaseTX
Gi0/3                 err-disabled 1        auto    auto 10/100/1000BaseTX
Gi0/4                 disabled     1        auto    auto 10/100/1000BaseTX`, 'connected: tốt. notconnect: không có tín hiệu, kiểm cáp. err-disabled: switch tự khoá vì phát hiện lỗi. disabled: bị tắt bằng shutdown. Chữ a- nghĩa là tự thương lượng.'],
    ['SW1#show interfaces gi0/1', `GigabitEthernet0/1 is up, line protocol is up (connected)
  Full-duplex, 1000Mb/s, media type is 10/100/1000BaseTX
     (bỏ bớt vài dòng)
     1254 input errors, 1254 CRC, 0 frame, 0 overrun, 0 ignored
     0 output errors, 0 collisions, 1 interface resets`, 'Số CRC tăng dần là khung đến bị hỏng, hay do cáp xấu, đầu bấm lỗi hoặc nhiễu. Gõ lại lệnh sau một phút xem số có tăng tiếp không.'],
  ],
  tcp4: [
    ['R1#show running-config | include name-server|logging|ntp', `ip name-server 192.168.1.53
logging host 192.168.1.60
ntp server 192.168.1.61`, 'Ba dịch vụ tầng ứng dụng mà router đang dùng: hỏi tên ở 192.168.1.53, gửi log về 192.168.1.60, lấy giờ từ 192.168.1.61.'],
  ],
  tcp3: [
    ['R1#show ip nat translations', `Pro Inside global      Inside local       Outside local      Outside global
tcp 203.0.113.5:40001  192.168.1.10:51000 198.51.100.20:443  198.51.100.20:443
tcp 203.0.113.5:40002  192.168.1.11:51000 198.51.100.20:443  198.51.100.20:443`, 'Hai máy bên trong dùng chung IP công cộng 203.0.113.5, phân biệt nhau bằng cổng 40001 và 40002. Inside local là IP thật trong nhà, Inside global là IP bên ngoài nhìn thấy.'],
  ],
  tcp2: [
    ['R1#show ip arp', `Protocol  Address          Age (min)  Hardware Addr   Type   Interface
Internet  192.168.1.1             -   001a.2b3c.0001  ARPA   GigabitEthernet0/0.10
Internet  192.168.1.10            4   001a.2b3c.4d5e  ARPA   GigabitEthernet0/0.10
Internet  192.168.1.77            0   Incomplete      ARPA`, 'Dấu - ở cột Age là IP của chính router. Incomplete nghĩa là đã hỏi mà không ai trả lời: máy 192.168.1.77 tắt hoặc ở VLAN khác.'],
    ['R1#traceroute 10.0.0.5', `Type escape sequence to abort.
Tracing the route to 10.0.0.5
VRF info: (vrf in name/id, vrf out name/id)
  1 172.16.0.2 1 msec 1 msec 2 msec
  2 10.0.0.5 2 msec 2 msec 3 msec`, 'Tới đích qua một router trung gian là 172.16.0.2. Mỗi dòng là một chặng, ba con số là ba lần đo.'],
  ],
  tcp1: [
    ['SW1#show cdp neighbors', `Capability Codes: R - Router, T - Trans Bridge, B - Source Route Bridge
                  S - Switch, H - Host, I - IGMP, r - Repeater, P - Phone

Device ID        Local Intrfce     Holdtme    Capability  Platform  Port ID
R1               Gig 0/24          155              R S I CISCO2911 Gig 0/0
SW2              Gig 0/23          143              S I   WS-C2960X Gig 0/23`, 'Cho biết thiết bị Cisco nào cắm vào cổng nào, rất tiện để vẽ sơ đồ. Cổng Gi0/24 của máy này nối tới cổng Gi0/0 của R1.'],
  ],
};

// Câu hỏi chấm điểm: [câu hỏi, các lựa chọn, vị trí đáp án đúng, giải thích].
export const TEST = {
  osi7: [
    ['Mở trang bằng IP được, bằng tên miền thì không. Lỗi ở đâu?', ['Cáp mạng', 'DNS', 'Default gateway', 'VLAN'], 1, 'Vào được bằng IP nghĩa là đường mạng tốt. Chỉ khâu đổi tên ra IP có vấn đề.'],
    ['Thứ tự đúng của DHCP là gì?', ['Request, Offer, Discover, Acknowledge', 'Discover, Request, Offer, Acknowledge', 'Discover, Offer, Request, Acknowledge', 'Offer, Discover, Acknowledge, Request'], 2, 'Nhớ chữ DORA: Discover, Offer, Request, Acknowledge.'],
    ['Bản ghi DNS nào chỉ ra máy chủ nhận mail?', ['MX', 'A', 'CNAME', 'AAAA'], 0, 'MX là Mail Exchange. A và AAAA đổi tên ra IPv4 và IPv6.'],
    ['Máy chủ trả mã 500. Bạn xem gì trước?', ['Cáp của máy người dùng', 'Bảng định tuyến', 'Cấu hình DNS', 'Log của ứng dụng trên máy chủ'], 3, 'Mã 5xx là lỗi phía máy chủ. Có mã trả về nghĩa là mạng đã thông.'],
  ],
  osi6: [
    ['Cái nào KHÔNG giữ bí mật được dữ liệu?', ['AES', 'TLS', 'Base64', 'ChaCha20'], 2, 'Base64 chỉ là cách viết lại, ai cũng đổi ngược được mà không cần khoá.'],
    ['Chứng chỉ của trang web dùng để làm gì?', ['Tăng tốc trang', 'Chứng minh khoá công khai đúng là của tên miền đó', 'Nén dữ liệu', 'Cấp địa chỉ IP'], 1, 'Trình duyệt kiểm tên miền, hạn dùng và tổ chức ký chứng chỉ.'],
    ['Chữ tiếng Việt hiện thành ký tự lạ thường do đâu?', ['Đọc sai bảng mã', 'Mất gói tin', 'Sai subnet mask', 'Hết TTL'], 0, 'Dữ liệu vẫn nguyên, chỉ bị đọc bằng bảng mã khác với lúc ghi.'],
    ['Vì sao TLS dùng khoá chung để mã hoá dữ liệu?', ['Vì không cần bí mật', 'Vì không phải trao đổi khoá', 'Vì luật bắt buộc', 'Vì nhanh hơn nhiều so với khoá công khai'], 3, 'Khoá công khai chỉ dùng lúc đầu để xác thực và thống nhất khoá chung.'],
  ],
  osi5: [
    ['Bộ đàm là kiểu hội thoại nào?', ['Half-duplex', 'Simplex', 'Full-duplex', 'Multicast'], 0, 'Hai bên đều nói được nhưng phải lần lượt.'],
    ['Trang web thường nhớ bạn đã đăng nhập bằng gì?', ['Địa chỉ MAC', 'TTL', 'Cookie chứa mã phiên', 'Số thứ tự TCP'], 2, 'Kết nối TCP có thể đóng mở nhiều lần, mã phiên trong cookie vẫn giữ nguyên.'],
    ['Mốc đồng bộ có ích khi nào?', ['Khi đổi tên miền', 'Khi chép file lớn mà bị đứt giữa chừng', 'Khi cấp IP', 'Khi học MAC'], 1, 'Hai bên chép tiếp từ mốc gần nhất, không phải làm lại từ đầu.'],
    ['TCP/IP xử lý việc của tầng 5 ở đâu?', ['Tầng Internet', 'Tầng Network Access', 'Không ai làm', 'Trong tầng Application'], 3, 'Ứng dụng tự lo việc giữ phiên, nên TCP/IP không tách riêng tầng này.'],
  ],
  osi4: [
    ['Thứ tự bắt tay của TCP là gì?', ['ACK, SYN, SYN-ACK', 'SYN, ACK, SYN-ACK', 'SYN, SYN-ACK, ACK', 'SYN, FIN, ACK'], 2, 'Bên mở gửi SYN, bên kia trả SYN-ACK, bên mở xác nhận bằng ACK.'],
    ['Bên nhận gửi ACK 2001. Nghĩa là gì?', ['Đã nhận đủ tới byte 2000, chờ byte 2001', 'Đã nhận byte 2001', 'Mất byte 2001', 'Cửa sổ còn 2001 byte'], 0, 'Số ACK là byte kế tiếp đang chờ.'],
    ['Trình duyệt báo connection refused ngay lập tức. Hợp lý nhất là gì?', ['Đứt cáp', 'Sai DNS', 'Hết TTL', 'Máy chủ tới được nhưng không có dịch vụ ở cổng đó'], 3, 'Có trả lời từ chối ngay tức là gói đã tới nơi và có máy trả RST.'],
    ['Dịch vụ nào hợp với UDP nhất?', ['Chép file quan trọng', 'Gọi thoại trực tiếp', 'Gửi mail', 'Đăng nhập SSH'], 1, 'Thoại cần đúng lúc hơn là đủ từng gói.'],
  ],
  osi3: [
    ['Máy 192.168.1.10/24 gửi tới 192.168.2.10. MAC đích của khung đầu tiên là của ai?', ['Máy 192.168.2.10', 'Default gateway', 'Switch', 'Broadcast'], 1, 'Khác mạng nên khung gửi cho gateway, còn IP đích vẫn là 192.168.2.10.'],
    ['Bảng có 10.0.0.0/8 và 10.1.1.0/24. Gói tới 10.1.1.9 theo dòng nào?', ['10.0.0.0/8', 'Chia đều cả hai', 'Bị bỏ', '10.1.1.0/24'], 3, 'Router chọn dòng khớp dài nhất.'],
    ['TTL dùng để làm gì?', ['Không cho gói chạy vòng mãi', 'Mã hoá gói', 'Đánh số thứ tự gói', 'Chọn VLAN'], 0, 'Mỗi router trừ 1, về 0 thì bỏ gói.'],
    ['Địa chỉ nào là IP riêng?', ['8.8.8.8', '172.32.0.1', '172.20.5.1', '192.169.1.1'], 2, 'Dải riêng là 172.16.0.0 đến 172.31.255.255. 172.32.0.1 đã nằm ngoài.'],
  ],
  osi2: [
    ['Switch chưa biết MAC đích thì làm gì?', ['Bỏ khung', 'Hỏi router', 'Gửi ra mọi cổng cùng VLAN, trừ cổng vừa vào', 'Gửi lại cho máy gửi'], 2, 'Việc này gọi là flood. Khi máy đích trả lời, switch học được cổng của nó.'],
    ['ARP dùng để tìm gì?', ['MAC khi đã biết IP', 'IP khi đã biết tên miền', 'Đường đi ngắn nhất', 'Cổng TCP'], 0, 'Máy hỏi: ai có IP này thì cho xin MAC.'],
    ['Hai VLAN khác nhau muốn nói chuyện thì cần gì?', ['Cáp chéo', 'STP', 'Thêm switch layer 2', 'Router hoặc switch layer 3'], 3, 'Mỗi VLAN là một mạng riêng nên phải định tuyến.'],
    ['Nối hai switch thành vòng mà tắt STP thì sao?', ['Mạng nhanh gấp đôi', 'Khung broadcast chạy mãi, mạng sập', 'Không có gì xảy ra', 'Chỉ mất VLAN 1'], 1, 'Khung Ethernet không có TTL nên chạy vòng và nhân lên không ngừng.'],
  ],
  osi1: [
    ['Cáp đồng Ethernet dài tối đa bao nhiêu?', ['30 m', '100 m', '500 m', '2 km'], 1, 'Xa hơn thì thêm switch ở giữa hoặc dùng cáp quang.'],
    ['Cổng báo err-disabled nghĩa là gì?', ['Chưa cắm dây', 'Cáp quá dài', 'Bị người quản trị gõ shutdown', 'Switch tự khoá cổng vì phát hiện lỗi'], 3, 'Tìm nguyên nhân trước (ví dụ port security, BPDU guard) rồi mới mở lại cổng.'],
    ['Số lỗi CRC trên cổng tăng đều. Nghi gì trước?', ['Cáp hoặc đầu cắm', 'DNS', 'Bảng định tuyến', 'Mật khẩu'], 0, 'CRC tăng là khung đến bị hỏng trên đường truyền.'],
    ['Đường 100 Mbps tải tối đa khoảng bao nhiêu mỗi giây?', ['100 MB', '50 MB', '12,5 MB', '1 MB'], 2, '1 byte là 8 bit: 100 chia 8 là 12,5. Thực tế còn thấp hơn một chút.'],
  ],
  tcp4: [
    ['Tầng Application của TCP/IP gộp những tầng OSI nào?', ['7 và 6', '7, 6 và 5', '4 và 3', '2 và 1'], 1, 'Gộp Application, Presentation và Session.'],
    ['HTTP/3 chạy trên gì?', ['TCP cổng 80', 'ICMP', 'SMTP', 'QUIC, tức là trên UDP'], 3, 'HTTP/3 dùng QUIC, thường ở UDP cổng 443.'],
    ['Giao thức quản trị từ xa nào nên tránh vì không mã hoá?', ['Telnet', 'SSH', 'HTTPS', 'SNMPv3'], 0, 'Telnet gửi cả mật khẩu mà không mã hoá, ai bắt được gói là đọc được. Dùng SSH thay thế.'],
    ['Máy chủ DHCP nghe ở cổng nào?', ['TCP 53', 'TCP 443', 'UDP 67', 'UDP 123'], 2, 'Máy chủ dùng UDP 67, máy khách dùng UDP 68.'],
  ],
  tcp3: [
    ['Nhiều máy chung một IP công cộng thì router phân biệt bằng gì?', ['Địa chỉ MAC', 'TTL', 'Số cổng', 'Tên máy'], 2, 'Đây là PAT: mỗi kết nối được gán một cổng riêng ở phía ngoài.'],
    ['netstat đứng lâu ở SYN_SENT. Nghĩa là gì?', ['Đang kết nối tốt', 'Đã gửi SYN mà chưa ai trả lời', 'Vừa đóng kết nối', 'Dịch vụ đang chờ khách'], 1, 'Hay do sai đường, máy đích tắt hoặc tường lửa chặn im lặng.'],
    ['Điều nào đúng về UDP?', ['Có checksum nhưng không gửi lại', 'Bắt tay 3 bước', 'Luôn đúng thứ tự', 'Header 20 byte'], 0, 'Header UDP chỉ 8 byte và không có cơ chế gửi lại.'],
    ['Vì sao DHCP không dùng TCP?', ['TCP quá nhanh', 'TCP không có cổng', 'TCP cần mã hoá', 'Máy chưa có IP và phải gửi broadcast'], 3, 'TCP cần hai địa chỉ rõ ràng để bắt tay.'],
  ],
  tcp2: [
    ['Máy có IP 169.254.10.20. Chuyện gì đã xảy ra?', ['Máy có IP công cộng', 'Bị trùng MAC', 'Sai DNS', 'Không xin được IP từ DHCP'], 3, 'Máy tự đặt địa chỉ dải 169.254 khi không có máy chủ DHCP trả lời.'],
    ['IPv6 dùng gì thay cho ARP?', ['NDP', 'NAT', 'IGMP', 'STP'], 0, 'NDP (Neighbor Discovery) chạy trên ICMPv6.'],
    ['tracert hiện * * * ở chặng 3 nhưng chặng 4, 5 vẫn có. Kết luận?', ['Đường đứt ở chặng 3', 'Router chặng 3 không trả lời, đường vẫn thông', 'Máy đích tắt', 'DNS hỏng'], 1, 'Các chặng sau vẫn hiện nghĩa là gói vẫn đi qua được.'],
    ['Địa chỉ IPv6 dài bao nhiêu bit?', ['32', '64', '128', '256'], 2, 'IPv4 dài 32 bit, MAC 48 bit, IPv6 128 bit.'],
  ],
  tcp1: [
    ['Gói đi qua router thì cái gì thay đổi ở mỗi chặng (không có NAT)?', ['Địa chỉ MAC', 'IP nguồn', 'IP đích', 'Cổng đích'], 0, 'Khung được đóng lại ở mỗi router. TTL cũng giảm 1.'],
    ['Access point làm gì với gói IP bên trong?', ['Đổi IP nguồn', 'Mã hoá lại bằng TLS', 'Bỏ header IP', 'Giữ nguyên, chỉ đổi từ khung Wi-Fi sang khung Ethernet'], 3, 'Access point làm việc ở tầng 2.'],
    ['Gói đi qua 2 router thì được đóng khung mấy lần?', ['1', '2', '3', '4'], 2, 'Máy gửi một lần, mỗi router một lần nữa.'],
    ['Tầng Network Access ứng với tầng OSI nào?', ['Tầng 3 và 4', 'Tầng 2 và 1', 'Chỉ tầng 1', 'Tầng 5'], 1, 'Gồm Data Link và Physical.'],
  ],
};
