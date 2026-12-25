// lab/design.js — "Thiết kế mạng": đề bài là yêu cầu của một công ty, người học điền VLAN, mạng con, gateway; app chấm từng dòng.
// Có vô số lời giải đúng nên chấm theo luật (đủ chỗ, không chồng, nằm trong dải...), không so với đáp án mẫu.
import { ip2n, n2ip, maskN, netN, isIp, prefixForHosts, usable, vlsmPlan, prefixToMask } from './subnet.js';

export const BRIEFS = [
  { id: 'd1', lv: 1, title: 'Văn phòng 40 người', block: '192.168.10.0', bp: 24, grow: 0,
    story: 'Công ty du lịch thuê một tầng nhỏ. Chỉ có một switch 48 cổng và một router. Chủ công ty muốn khách dùng Wi-Fi không thấy máy nhân viên.',
    groups: [{ name: 'Nhân viên', hosts: 40 }, { name: 'Khách Wi-Fi', hosts: 50, why: 'thiết bị của khách, chỉ ra Internet' }, { name: 'Máy in và camera', hosts: 12 }] },
  { id: 'd2', lv: 2, title: 'Công ty 3 phòng có máy chủ', block: '10.20.0.0', bp: 23, grow: 20,
    story: 'Công ty kế toán có máy chủ riêng. Ban giám đốc yêu cầu máy chủ nằm ở mạng riêng để sau này đặt luật truy cập. Mỗi phòng có thể tuyển thêm 20% người trong hai năm.',
    groups: [{ name: 'Kế toán', hosts: 90 }, { name: 'Kinh doanh', hosts: 60 }, { name: 'Khách Wi-Fi', hosts: 80 }, { name: 'Máy chủ', hosts: 10 }, { name: 'Quản trị thiết bị', hosts: 12, why: 'IP quản lý của switch, AP, router' }] },
  { id: 'd3', lv: 3, title: 'Nhà máy có camera và điện thoại IP', block: '172.16.40.0', bp: 22, grow: 25,
    story: 'Nhà máy có 180 camera, 100 điện thoại IP và khối văn phòng. Dải địa chỉ do trụ sở cấp và không xin thêm được, nên phải chia cẩn thận. Cần chừa 25% cho mở rộng.',
    groups: [{ name: 'Camera', hosts: 180 }, { name: 'Điện thoại IP', hosts: 100 }, { name: 'Văn phòng', hosts: 150 }, { name: 'Máy sản xuất', hosts: 45 }, { name: 'Máy chủ', hosts: 20 }, { name: 'Quản trị thiết bị', hosts: 22 }] },
  { id: 'd4', lv: 3, title: 'Trường học 4 khu', block: '10.64.0.0', bp: 20, grow: 10,
    story: 'Trường có hai phòng máy, phòng giáo viên và Wi-Fi cho học sinh. Giờ ra chơi có tới 900 máy vào Wi-Fi cùng lúc. Router nối nhà mạng cần một mạng nhỏ chỉ có 2 địa chỉ.',
    groups: [{ name: 'Wi-Fi học sinh', hosts: 900 }, { name: 'Phòng máy A', hosts: 50 }, { name: 'Phòng máy B', hosts: 50 }, { name: 'Giáo viên', hosts: 120 }, { name: 'Máy chủ', hosts: 12 }, { name: 'Nối router với firewall', hosts: 2, fixed: true }] },
];

/** Số địa chỉ cần: người dùng + phần tăng trưởng, cộng 1 cho gateway. Mạng nối điểm (fixed) đã tính đủ hai đầu. */
export const needOf = (b, g) => (g.fixed ? g.hosts : Math.ceil(g.hosts * (1 + b.grow / 100)) + 1);

/** Lời giải mẫu: nhu cầu lớn xếp trước, gateway là địa chỉ đầu tiên. */
export function sample(b) {
  return vlsmPlan(b.block, b.bp, b.groups.map((g) => ({ name: g.name, hosts: needOf(b, g) }))).map((x, i) => ({ vlan: String((i + 1) * 10), net: `${x.net}/${x.p}`, gw: n2ip(ip2n(x.net) + 1) }));
}

/** Chấm. rows: [{ vlan, net, gw }] theo thứ tự b.groups. Trả { rows: [{ errs, tips }], ok, score } với score theo %. */
export function gradeDesign(b, rows) {
  const bs = ip2n(b.block), be = bs + 2 ** (32 - b.bp) - 1;
  const parsed = b.groups.map((g, i) => {
    const m = String(rows[i]?.net ?? '').trim().match(/^([\d.]+)\s*\/\s*(\d{1,2})$/);
    if (!m || !isIp(m[1]) || +m[2] > 32) return null;
    const p = +m[2], n = ip2n(m[1]);
    return { p, n, start: netN(m[1], p), end: netN(m[1], p) + 2 ** (32 - p) - 1 };
  });
  const out = b.groups.map((g, i) => {
    const errs = [], tips = [], x = parsed[i], v = String(rows[i]?.vlan ?? '').trim(), gw = String(rows[i]?.gw ?? '').trim(), need = needOf(b, g);
    if (!/^\d+$/.test(v) || +v < 1 || +v > 4094) errs.push('VLAN phải là số từ 2 đến 4094.');
    else if (+v === 1) errs.push('Đừng dùng VLAN 1: mọi cổng mặc định nằm ở đó, nên máy lạ cắm vào là lọt.');
    else if (+v >= 1002 && +v <= 1005) errs.push('VLAN 1002 đến 1005 đã bị Cisco giữ chỗ.');
    else if (b.groups.some((_, j) => j < i && String(rows[j]?.vlan ?? '').trim() === v)) errs.push(`VLAN ${v} đã dùng ở dòng trên. Mỗi nhóm một VLAN.`);
    if (!x) errs.push('Ghi mạng con dạng địa chỉ/prefix, ví dụ 192.168.10.0/26.');
    else {
      if (x.n !== x.start) errs.push(`${n2ip(x.n)}/${x.p} không phải địa chỉ mạng. Mạng chứa nó bắt đầu từ ${n2ip(x.start)}.`);
      if (x.start < bs || x.end > be) errs.push(`Nằm ngoài dải được cấp ${b.block}/${b.bp}.`);
      const p2p = g.fixed && x.p === 31; // RFC 3021: mạng nối điểm được dùng cả hai địa chỉ
      if (!p2p && usable(x.p) < need) errs.push(`Cần ${need} địa chỉ, /${x.p} chỉ dùng được ${usable(x.p)}. Lấy /${prefixForHosts(need)}.`);
      else if (x.p < prefixForHosts(need) - 1) tips.push(`Đúng nhưng rộng tay: /${prefixForHosts(need)} đã đủ ${need} địa chỉ.`);
      const hit = parsed.findIndex((y, j) => j !== i && y && y.start <= x.end && x.start <= y.end);
      if (hit >= 0) errs.push(`Chồng lên mạng của "${b.groups[hit].name}".`);
      if (!isIp(gw)) errs.push('Ghi IP của gateway.');
      else if (p2p ? ip2n(gw) < x.start || ip2n(gw) > x.end : ip2n(gw) <= x.start || ip2n(gw) >= x.end) errs.push(ip2n(gw) === x.start ? 'Gateway trùng địa chỉ mạng.' : ip2n(gw) === x.end ? 'Gateway trùng địa chỉ broadcast.' : 'Gateway phải nằm trong mạng con này.');
      else if (!p2p && ip2n(gw) !== x.start + 1 && ip2n(gw) !== x.end - 1) tips.push('Gateway thường đặt ở địa chỉ đầu hoặc cuối để dễ nhớ.');
    }
    return { errs, tips };
  });
  const good = out.filter((r) => !r.errs.length).length;
  return { rows: out, ok: good === out.length, score: Math.round((good / out.length) * 100) };
}

const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase().replace(/[^A-Z0-9]+/g, '-');
/** Cấu hình cho switch lớp 3 từ một thiết kế đã đạt. Nhóm khách bị chặn vào mọi mạng nội bộ khác. */
export function designConfig(b, rows) {
  const L = ['ip routing', '!'], net = rows.map((r) => { const [n, p] = r.net.replace(/\s/g, '').split('/'); return { n, p: +p, mask: prefixToMask(+p), wild: n2ip(~maskN(+p) >>> 0) }; });
  b.groups.forEach((g, i) => L.push(`vlan ${+rows[i].vlan}`, ` name ${slug(g.name)}`));
  L.push('!');
  const guest = b.groups.findIndex((g) => /^(Khách|Wi-Fi học sinh)/.test(g.name));
  if (guest >= 0) {
    L.push('ip access-list extended CHAN-KHACH', ' permit udp any any eq 67');
    net.forEach((x, i) => { if (i !== guest) L.push(` deny ip any ${x.n} ${x.wild}`); });
    L.push(' permit ip any any', '!');
  }
  b.groups.forEach((g, i) => { L.push(`interface Vlan${+rows[i].vlan}`, ` description ${slug(g.name)}`, ` ip address ${rows[i].gw.trim()} ${net[i].mask}`); if (i === guest) L.push(' ip access-group CHAN-KHACH in'); L.push(' no shutdown', '!'); });
  b.groups.forEach((g, i) => { if (/chủ|Quản trị|Nối/.test(g.name)) return; L.push(`ip dhcp excluded-address ${rows[i].gw.trim()}`, `ip dhcp pool ${slug(g.name)}`, ` network ${net[i].n} ${net[i].mask}`, ` default-router ${rows[i].gw.trim()}`, ' dns-server 1.1.1.1 8.8.8.8', '!'); });
  return L.join('\n');
}
