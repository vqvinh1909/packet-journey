// scenarios/index.js
// Danh mục kịch bản. Thêm kịch bản mới: tạo file s0X-*.js export { meta, build },
// rồi thêm vào mảng dưới đây (xem README).

import * as s01 from './s01-ping-same-subnet.js';
import * as s02 from './s02-ping-across-router.js';
import * as s03 from './s03-vlan-segmentation.js';
import * as s04 from './s04-trunk-dot1q.js';
import * as s05 from './s05-stp-root-election.js';
import * as s06 from './s06-inter-vlan-routing.js';
import * as s07 from './s07-ospf-adjacency.js';
import * as s08 from './s08-eigrp-dual.js';
import * as s09 from './s09-dhcp-dora.js';
import * as s10 from './s10-dns-resolution.js';
import * as s11 from './s11-nat-pat.js';
import * as s12 from './s12-acl-filter.js';
import * as s13 from './s13-hsrp-failover.js';
import * as s14 from './s14-tcp-handshake.js';
import * as s15 from './s15-traceroute.js';
import * as s16 from './s16-fragmentation.js';
import * as s17 from './s17-bgp-ebgp.js';
import * as s18 from './s18-ospf-multiarea.js';
import * as s19 from './s19-rstp.js';
import * as s20 from './s20-qos-dscp.js';
import * as s21 from './s21-redistribution.js';
import * as s22 from './s22-wrong-gateway.js';
import * as s23 from './s23-vlan-mismatch.js';
import * as s24 from './s24-mst.js';
import * as s25 from './s25-qos-advanced.js';
import * as s26 from './s26-ipv6-ndp.js';
import * as s27 from './s27-ospfv3.js';
import * as s28 from './s28-slaac-dhcpv6.js';
import * as s29 from './s29-mpls.js';
import * as s30 from './s30-vxlan.js';
import * as s31 from './s31-evpn.js';
import * as s32 from './s32-sr-mpls.js';
import * as s33 from './s33-multicast.js';
import * as s34 from './s34-l3vpn.js';
import * as s35 from './s35-lisp.js';
import * as s36 from './s36-sd-access.js';
import * as s37 from './s37-sd-wan.js';
import * as s38 from './s38-dmvpn.js';
import * as s39 from './s39-bfd.js';
import * as s40 from './s40-voip-call.js';
import * as s41 from './s41-arp-spoofing.js';
import * as s42 from './s42-dhcp-rogue.js';
import * as s43 from './s43-mac-flooding.js';
import * as s44 from './s44-syn-flood.js';
import * as s45 from './s45-dns-spoofing.js';
import * as s46 from './s46-vlan-hopping.js';
import * as s47 from './s47-tls-handshake.js';
import * as s48 from './s48-ipsec-ikev2.js';
import * as s49 from './s49-dot1x-radius.js';
import * as s50 from './s50-wifi-association.js';
import * as s51 from './s51-wpa2-4way.js';
import * as s52 from './s52-capwap-join.js';
import * as s53 from './s53-ntp.js';
import * as s54 from './s54-syslog.js';
import * as s55 from './s55-snmp.js';
import * as s56 from './s56-telnet-ssh.js';
import * as s57 from './s57-tacacs-aaa.js';
import * as s58 from './s58-etherchannel-lacp.js';
import * as s59 from './s59-cdp-lldp.js';
import * as s60 from './s60-longest-match-floating.js';
import * as s61 from './s61-tcp-reliability.js';
import * as s62 from './s62-gre-tunnel.js';
import * as s63 from './s63-vrrp.js';
import * as s64 from './s64-static-nat.js';
import * as s65 from './s65-stateful-firewall.js';
import * as s66 from './s66-netflow.js';
import * as s67 from './s67-igmp-snooping.js';
import * as s68 from './s68-pppoe.js';
import * as s69 from './s69-quic-http3.js';
import * as s70 from './s70-mtu-blackhole.js';
import * as s71 from './s71-asymmetric-routing.js';
import * as s72 from './s72-ospf-exstart.js';
import * as s73 from './s73-dhcp-relay-missing.js';
import * as s74 from './s74-broadcast-storm.js';
import * as s75 from './s75-duplicate-ip.js';
import * as s76 from './s76-bgp-route-filtered.js';
import * as s77 from './s77-rogue-ra.js';
import * as s78 from './s78-dns-stale-cache.js';
import * as s79 from './s79-pat-exhaustion.js';
import * as s80 from './s80-dot1x-reject.js';
import * as s81 from './s81-wifi-roaming.js';

export const SCENARIOS = [
  s01, s02, s03, s04, s05, s06, s07, s08, s09, s10, s11, s12,
  s13, s14, s15, s16, s17, s18, s19, s20, s21, s22, s23,
  s24, s25, s26, s27, s28, s29, s30, s31, s32,
  s33, s34, s35, s36, s37, s38, s39, s40,
  s41, s42, s43, s44, s45, s46, s47, s48, s49,
  s50, s51, s52, s53, s54, s55, s56, s57,
  s58, s59, s60, s61, s62, s63,
  s64, s65, s66, s67, s68, s69,
  s70, s71, s72, s73, s74, s75, s76, s77, s78, s79, s80, s81,
];

// Nhóm cho 📦 Kho kịch bản [tên, kịch bản, biểu tượng]: các kịch bản cùng mảng đứng cạnh nhau (số kịch bản = 3 ký tự đầu của id).
export const GROUPS = [
  ['Nền tảng: gói tin đi qua mạng', ['s01', 's02', 's14', 's61', 's15', 's16', 's69'], '📦'],
  ['Switching (Layer 2)', ['s03', 's04', 's06', 's05', 's19', 's24', 's58', 's59', 's67'], '🔀'],
  ['Định tuyến và WAN', ['s60', 's07', 's18', 's08', 's17', 's21', 's39', 's62', 's68'], '🧭'],
  ['Dịch vụ IP và QoS', ['s09', 's10', 's11', 's64', 's12', 's13', 's63', 's20', 's25', 's40'], '🛎️'],
  ['IPv6', ['s26', 's27', 's28'], '🌐'],
  ['Wi-Fi', ['s50', 's51', 's52'], '📶'],
  ['Quản trị thiết bị', ['s53', 's54', 's55', 's66', 's56', 's57'], '🛠️'],
  ['Xử lý sự cố', ['s22', 's23', 's75', 's73', 's78', 's74', 's77', 's79', 's80', 's71', 's72', 's70', 's76', 's81'], '🔧'],
  ['Nâng cao: SP, data center, SD-WAN', ['s29', 's32', 's34', 's33', 's30', 's31', 's35', 's36', 's37', 's38'], '🏢'],
  ['Bảo mật và tấn công', ['s65', 's41', 's42', 's43', 's44', 's45', 's46', 's47', 's48', 's49'], '🛡️'],
];

export function getScenario(id) {
  return SCENARIOS.find((s) => s.meta.id === id) || null;
}
