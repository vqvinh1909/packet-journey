// ui/topology.js — vẽ sơ đồ mạng bằng SVG + animation gói tin chạy trên dây.

import { cloudPath, esc, labelRect, layoutPortLabels, nodeBoxes, rectsHit, scenarioPorts } from './topo.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
let svg = null;
let dot = null;
const coords = new Map(); // id -> {x, y}
const linkEls = new Map(); // linkId -> { line, label }
let busy = []; // ô đã có nhãn cổng hoặc thiết bị, nhãn dây phải tránh
const nodeEls = new Map(); // devId -> { group, badge }

// Màu ghi trong kịch bản → biến màu của theme, để nền tối cũng rõ. Xanh dương là màu mặc định nên bỏ qua: lấy theo loại thiết bị.
const TONE = { '#a0433a': 'var(--l7)', '#6b4fa0': 'var(--l25)', '#c8611a': 'var(--changed)', '#2e7d5b': 'var(--ok)', '#6a7686': 'var(--l1)' };

function el(name, attrs = {}, children = []) {
  const n = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  for (const c of children) n.appendChild(c);
  return n;
}

/** Vẽ toàn bộ topology vào <svg id="topology-svg">. */
export function renderTopology(svgEl, topology) {
  svg = svgEl;
  svg.innerHTML = '';
  coords.clear();
  linkEls.clear();
  nodeEls.clear();
  svg.setAttribute('viewBox', topology.viewBox || '0 0 1000 300');

  for (const d of topology.devices) coords.set(d.id, { x: d.x, y: d.y });

  // links trước (nằm dưới node)
  for (const link of topology.links) {
    const a = coords.get(link.a);
    const b = coords.get(link.b);
    const cls = link.wifi ? 'link-line wifi' : 'link-line';
    const line = el('line', { class: cls, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    svg.appendChild(line);
    const base = link.labelMid || '';
    const labelBg = el('rect', { class: 'link-label-bg', rx: 4, opacity: 0 });
    const label = el('text', { class: 'link-label', 'text-anchor': 'middle' });
    const entry = { a: link.a, b: link.b, line, cls, label, labelBg, base };
    linkEls.set(link.id, entry);
  }

  // node
  for (const d of topology.devices) drawNode(d);
  drawPorts(topology);
  fitView();

  // gói tin: phong bì + tên giao thức (ẩn ban đầu)
  dot = el('g', { class: 'pkt', opacity: 0 }, [
    el('rect', { class: 'pkt-bg', y: -12, height: 24, rx: 12 }),
    el('path', { class: 'pkt-env', d: 'M0 -6h17v12h-17z M0 -6l8.5 7l8.5 -7' }),
    el('text', { class: 'pkt-t', y: 4.2 }),
  ]);
  svg.appendChild(dot);
}

/** Khung nhìn ôm sát các thiết bị để sơ đồ to nhất trong cột; sơ đồ ít máy vẫn giữ tối thiểu 600 đơn vị cho khỏi phóng quá to. */
function fitView() {
  let b;
  try { b = svg.getBBox(); } catch { return; } // svg đang ẩn thì giữ viewBox gốc
  if (!b.width) return;
  const w = Math.max(b.width + 24, 600), h = b.height + 60;
  svg.setAttribute('viewBox', `${Math.round(b.x + b.width / 2 - w / 2)} ${Math.round(b.y - 34)} ${Math.round(w)} ${Math.round(h)}`);
  svg.style.setProperty('--vw', Math.round(w));
}

/** Nhãn tên cổng ở hai đầu dây, vẽ sau thiết bị để nền của thiết bị không che mất. */
function drawPorts(topology) {
  const names = scenarioPorts(topology), lineW = (d) => Math.max(0, ...(d.lines || []).map((s) => s.length * 7.4));
  const devices = Object.fromEntries(topology.devices.map((d) => {
    const [icon] = nodeBoxes(d, false), w = Math.max(d.name.length * 8, lineW(d)) + 8;
    return [d.id, { ...d, boxes: [icon, { l: d.x - w / 2, r: d.x + w / 2, t: d.y + 22, b: d.y + 40 + (d.lines || []).length * 14 }] }];
  }));
  const links = topology.links.map((l) => ({ ...l, ap: names[l.id][0], bp: names[l.id][1] }));
  const pos = layoutPortLabels({ devices, links }, (d, port) => port);
  busy = [...links.flatMap((l) => [l.ap && pos[l.id][0], l.bp && pos[l.id][1]]).filter(Boolean).map((p) => labelRect(p, p.w)), ...Object.values(devices).flatMap((d) => d.boxes)];
  for (const e of linkEls.values()) { svg.append(e.labelBg, e.label); setLabel(e, e.base); }
  for (const l of links) [l.ap, l.bp].forEach((text, i) => {
    if (!text) return;
    const p = pos[l.id][i];
    svg.appendChild(el('rect', { class: 'lab-port-bg', x: p.x - p.w / 2, y: p.y - 8, width: p.w, height: 15, rx: 4 }));
    svg.appendChild(el('text', { class: 'lab-port', x: p.x, y: p.y + 3.5, 'text-anchor': 'middle' }, [txt(text)]));
  });
}

function txt(s) { return document.createTextNode(s); }

const midRect = (p, w) => ({ l: p.x - w / 2, r: p.x + w / 2, t: p.y - 11, b: p.y + 5 });

/** Ghi nhãn giữa dây, đặt ở chỗ gần giữa dây nhất mà không đè cổng, thiết bị hay nhãn dây khác. */
function setLabel(e, text) {
  e.label.textContent = text;
  e.rect = null;
  e.labelBg.setAttribute('opacity', text ? 0.9 : 0);
  if (!text) return;
  const a = coords.get(e.a), b = coords.get(e.b), w = text.length * 6.6 + 12;
  const taken = [...busy, ...[...linkEls.values()].map((o) => o.rect).filter(Boolean)];
  const spots = [[0, -6], [0, 18], [0, -22], [0, 34], [w / 2 + 10, 0], [-w / 2 - 10, 0], [0, -38], [w / 2 + 4, 14], [-w / 2 - 4, 14], [w / 2 + 4, -14], [-w / 2 - 4, -14], [0, 50]]
    .flatMap(([dx, dy]) => [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5].map((k) => ({ x: (a.x + b.x) / 2 + (b.x - a.x) * k * 0.06 + dx, y: (a.y + b.y) / 2 + (b.y - a.y) * k * 0.06 + dy })));
  const [vx, vy, vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number);
  // diện tích bị đè; ra ngoài khung thì coi như đè rất nhiều
  const cost = (q) => {
    const m = midRect(q, w), out = m.l < vx || m.r > vx + vw || m.t < vy || m.b > vy + vh;
    return taken.reduce((n, o) => n + (rectsHit(o, m) ? (Math.min(o.r, m.r) - Math.max(o.l, m.l)) * (Math.min(o.b, m.b) - Math.max(o.t, m.t)) : 0), out ? 1e6 : 0);
  };
  let p = spots[0], best = Infinity;
  for (const q of spots) { const n = cost(q); if (n < best) { p = q; best = n; } if (!n) break; }
  e.rect = midRect(p, w);
  e.label.setAttribute('x', p.x); e.label.setAttribute('y', p.y);
  e.labelBg.setAttribute('x', e.rect.l); e.labelBg.setAttribute('y', e.rect.t);
  e.labelBg.setAttribute('width', w); e.labelBg.setAttribute('height', 16);
}

// Mũi tên nhỏ: đoạn thẳng + đầu nhọn tại (x2,y2).
function arrow(x1, y1, x2, y2) {
  const g = el('g', {});
  g.appendChild(el('line', { class: 'glyph-line', x1, y1, x2, y2 }));
  const a = Math.atan2(y2 - y1, x2 - x1);
  const s = 5;
  const p = (ang, w) => `${x2 - s * Math.cos(a) + w * Math.sin(a)},${y2 - s * Math.sin(a) - w * Math.cos(a)}`;
  g.appendChild(el('polygon', { class: 'glyph-arrow', points: `${x2},${y2} ${p(a, 3.4)} ${p(a, -3.4)}` }));
  return g;
}

function drawIcon(d) {
  const { x, y } = d;
  const parts = [];
  if (d.type === 'cloud') {
    // Đám mây "Internet" (vẫn là server giả lập, chỉ đổi hình vẽ)
    parts.push(el('path', { class: 'glyph-body glyph-cloud', d: cloudPath(x, y) }));
  } else if (d.icon === 'server') {
    // Tủ máy chủ đứng: thân cao, ba khay ổ đĩa, mỗi khay một đèn trạng thái
    parts.push(el('rect', { class: 'glyph-body', x: x - 16, y: y - 25, width: 32, height: 42, rx: 3 }));
    for (const t of [-19, -9, 1]) {
      parts.push(el('rect', { class: 'glyph-screen', x: x - 11, y: y + t, width: 22, height: 7, rx: 1 }));
      parts.push(el('circle', { class: 'glyph-fill', cx: x + 6, cy: y + t + 3.5, r: 1.6 }));
      parts.push(el('rect', { class: 'glyph-fill', x: x - 8, y: y + t + 3, width: 9, height: 1.2 }));
    }
  } else if (d.icon === 'fw') {
    // Firewall: bức tường gạch, hàng giữa lệch nửa viên
    parts.push(el('rect', { class: 'glyph-body', x: x - 26, y: y - 20, width: 52, height: 36, rx: 3 }));
    parts.push(el('path', { class: 'glyph-line', d: `M${x - 26} ${y - 8}h52M${x - 26} ${y + 4}h52M${x} ${y - 20}v12M${x - 13} ${y - 8}v12M${x + 13} ${y - 8}v12M${x} ${y + 4}v12` }));
  } else if (d.icon === 'ap') {
    // Access point: hộp dẹt có ăng-ten, sóng vô tuyến toả lên
    parts.push(el('rect', { class: 'glyph-body', x: x - 22, y: y - 2, width: 44, height: 16, rx: 6 }));
    parts.push(el('circle', { class: 'glyph-fill', cx: x, cy: y - 8, r: 3 }));
    for (const r of [9, 16]) parts.push(el('path', { class: 'glyph-line', fill: 'none', d: `M${x - r} ${y - 8 - r * 0.45}A${r} ${r} 0 0 1 ${x + r} ${y - 8 - r * 0.45}` }));
    parts.push(el('circle', { class: 'glyph-fill', cx: x + 13, cy: y + 6, r: 1.8 }));
  } else if (d.icon === 'wlc') {
    // Wireless LAN Controller: hộp thiết bị có sóng vô tuyến bên trái, hai mũi tên điều khiển bên phải
    parts.push(el('rect', { class: 'glyph-body', x: x - 34, y: y - 17, width: 68, height: 32, rx: 4 }));
    parts.push(el('circle', { class: 'glyph-fill', cx: x - 20, cy: y + 7, r: 2.5 }));
    for (const r of [7, 13]) parts.push(el('path', { class: 'glyph-line', fill: 'none', d: `M${x - 20 - r * 0.8} ${y + 7 - r * 0.6}A${r} ${r} 0 0 1 ${x - 20 + r * 0.8} ${y + 7 - r * 0.6}` }));
    parts.push(arrow(x - 2, y - 6, x + 24, y - 6));
    parts.push(arrow(x + 24, y + 6, x - 2, y + 6));
  } else if (d.type === 'host') {
    // Màn hình + chân đế
    parts.push(el('rect', { class: 'glyph-body', x: x - 22, y: y - 22, width: 44, height: 30, rx: 3 }));
    parts.push(el('rect', { class: 'glyph-screen', x: x - 18, y: y - 18, width: 36, height: 22, rx: 1 }));
    parts.push(el('rect', { class: 'glyph-fill', x: x - 5, y: y + 8, width: 10, height: 5 }));
    parts.push(el('rect', { class: 'glyph-fill', x: x - 13, y: y + 13, width: 26, height: 3, rx: 1 }));
  } else if (d.type === 'switch') {
    // Hộp dẹt + 2 mũi tên ngược chiều (⇄)
    parts.push(el('rect', { class: 'glyph-body', x: x - 34, y: y - 17, width: 68, height: 32, rx: 4 }));
    parts.push(arrow(x + 16, y - 7, x - 16, y - 7));
    parts.push(arrow(x - 16, y + 7, x + 16, y + 7));
  } else {
    // Router: hình tròn + 4 mũi tên toả ra
    parts.push(el('circle', { class: 'glyph-body', cx: x, cy: y, r: 24 }));
    parts.push(arrow(x, y, x + 15, y));
    parts.push(arrow(x, y, x - 15, y));
    parts.push(arrow(x, y, x, y + 15));
    parts.push(arrow(x, y, x, y - 15));
  }
  return parts;
}

function drawNode(d) {
  const g = el('g', { class: `dev-node t-${d.icon || d.type}`, 'data-id': d.id });
  if (TONE[d.color]) g.style.setProperty('--g', TONE[d.color]);
  // nền bo tròn: vừa highlight khi active, vừa che đường link chạy phía sau để chữ không chồng lên line
  const nLines = (d.lines || []).length;
  const bgH = 70 + nLines * 14;
  g.appendChild(el('rect', { class: 'node-bg', x: d.x - 74, y: d.y - 30, width: 148, height: bgH, rx: 10 }));
  for (const p of drawIcon(d)) g.appendChild(p);
  // tên thiết bị dưới icon
  g.appendChild(el('text', { class: 'dev-name', x: d.x, y: d.y + 34, 'text-anchor': 'middle' }, [txt(d.name)]));
  // badge phía trên (vd ★ ROOT), ẩn ban đầu
  const badge = el('text', { class: 'dev-badge', x: d.x, y: d.y - 34, 'text-anchor': 'middle', opacity: 0 }, [txt('')]);
  g.appendChild(badge);
  // chú thích dưới tên
  (d.lines || []).forEach((line, i) => {
    g.appendChild(el('text', { class: 'dev-line', x: d.x, y: d.y + 51 + i * 14.5, 'text-anchor': 'middle' }, [txt(line)]));
  });
  svg.appendChild(g);
  nodeEls.set(d.id, { group: g, badge });
}

/** Làm sáng thiết bị đang xử lý. */
export function setActiveDevice(id) {
  svg.querySelectorAll('.dev-node').forEach((n) => {
    n.classList.toggle('active', n.getAttribute('data-id') === id);
  });
  // điện thoại: sơ đồ rộng hơn khung thì tự cuộn tới thiết bị đang xử lý
  const box = svg.parentElement, node = nodeEls.get(id)?.group;
  if (!node || box.scrollWidth <= box.clientWidth) return;
  const n = node.getBoundingClientRect(), b = box.getBoundingClientRect();
  box.scrollTo({ left: box.scrollLeft + n.left + n.width / 2 - b.left - b.width / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/**
 * Áp lớp phủ theo bước: trạng thái/nhãn từng link + badge thiết bị.
 * overlay = { links: { linkId: { cls, label } }, badges: { devId: 'ROOT' } }
 */
export function applyOverlay(overlay) {
  // reset về trạng thái gốc
  for (const entry of linkEls.values()) {
    entry.line.setAttribute('class', entry.cls);
    entry.rect = null;
  }
  for (const [id, entry] of linkEls) setLabel(entry, overlay?.links?.[id]?.label ?? entry.base);
  for (const { badge } of nodeEls.values()) badge.setAttribute('opacity', 0);
  if (!overlay) return;

  for (const [id, cfg] of Object.entries(overlay.links || {})) {
    const le = linkEls.get(id);
    if (!le) continue;
    le.line.setAttribute('class', `${le.cls} ${cfg.cls || ''}`);
  }
  for (const [id, text] of Object.entries(overlay.badges || {})) {
    const ne = nodeEls.get(id);
    if (!ne) continue;
    ne.badge.textContent = text;
    ne.badge.setAttribute('opacity', 1);
  }
}

/** Ghi tên giao thức lên phong bì và lấy màu theo tầng. pkt = { name, layer }. */
function dressDot(pkt) {
  const t = dot.querySelector('.pkt-t'), w = pkt.name.length * 7.6 + 42;
  t.textContent = pkt.name;
  t.setAttribute('x', 32 - w / 2);
  dot.querySelector('.pkt-env').setAttribute('transform', `translate(${10 - w / 2} 0)`);
  dot.querySelector('.pkt-bg').setAttribute('x', -w / 2);
  dot.querySelector('.pkt-bg').setAttribute('width', w);
  svg.style.setProperty('--pkt', `var(${pkt.layer >= 5 ? '--l7' : pkt.layer >= 4 ? '--l4' : pkt.layer >= 3 ? '--l3' : pkt.layer > 2 ? '--l25' : '--l2'})`);
}
const moveDot = (x, y) => { dot.style.transform = `translate(${x}px, ${y}px)`; };

/** Gói nằm chờ ở mép trên thiết bị để không che hình; có nhãn như ★ ROOT thì né sang phải. */
function dockDot(id) {
  const c = coords.get(id), badge = nodeEls.get(id).badge.getAttribute('opacity') === '1';
  dot.style.transition = 'none';
  moveDot(c.x + (badge ? 62 : 0), c.y - 31);
  dot.setAttribute('opacity', 1);
}

/** Dây gói đang chạy qua: nét chạy theo đúng chiều gói. Bước gộp qua một thiết bị ở giữa (thường là switch) thì sáng cả hai đoạn. */
function lightWire(from, to) {
  const wire = (a, b) => [...linkEls.values()].find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
  const light = (a, b) => { const e = wire(a, b); e.line.classList.add('live', e.a === a ? 'fwd' : 'rev'); };
  if (wire(from, to)) return light(from, to);
  const mid = [...coords.keys()].filter((m) => wire(from, m) && wire(m, to));
  if (mid.length === 1) { light(from, mid[0]); light(mid[0], to); } // nhiều đường thì không đoán
}

export function hideDot() {
  if (dot) dot.setAttribute('opacity', 0);
}

/** Đặt gói tại một thiết bị ngay lập tức (dùng khi tua tay, không animation). */
export function placeDot(fromId, toId, pkt) {
  if (!coords.has(toId)) return;
  dressDot(pkt);
  dockDot(toId);
  lightWire(fromId, toId);
}

/** Vẽ các bảng (ARP/MAC/routing) của thiết bị trong bước hiện tại. */
export function renderTables(container, tables, t) {
  container.innerHTML = '';
  const defs = [
    ['arp', t('colArp')],
    ['mac', t('colMac')],
    ['routing', t('colRoute')],
    ['nat', t('colNat')],
    ['list', null], // bảng tự đặt cột: { title, cols, rows:[[...]] }
    ['cmd', null], // lệnh kiểm tra ở bước cuối (scenarios/commands.js), cùng dạng với list
  ];
  let any = false;
  for (const [kind, cols] of defs) {
    const data = tables?.[kind];
    if (!data) continue;
    any = true;
    const head = cols || data.cols;
    const box = document.createElement('div');
    box.className = kind === 'cmd' ? 'dev-table cmds' : 'dev-table';
    const rowsHtml = (data.rows || []).map((r) => {
      let cells;
      if (kind === 'list' || kind === 'cmd') cells = r;
      else if (kind === 'arp') cells = [r.ip, r.mac];
      else if (kind === 'mac') cells = [r.mac, r.port];
      else if (kind === 'nat') cells = [r.insideLocal, r.insideGlobal, r.outside, r.proto];
      else cells = [r.network, '/' + r.prefix, r.nextHop, r.iface, r.kind];
      const key = kind === 'routing' ? `${r.network}/${r.prefix}` : '';
      const hl = data.highlight && data.highlight.startsWith(key) && key ? ' class="hl"' : '';
      return `<tr${hl}>${cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`;
    }).join('');
    box.innerHTML = `<h4>${esc(data.title)}</h4><table>` +
      `<thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>` +
      `<tbody>${rowsHtml || `<tr><td colspan="${head.length}" class="empty">(trống)</td></tr>`}</tbody></table>`;
    container.appendChild(box);
  }
  container.style.display = any ? 'flex' : 'none';
}

/** Cho gói chạy từ thiết bị này sang thiết bị khác rồi đậu ở thiết bị nhận. Trả về Promise khi xong. */
export function animateDot(fromId, toId, durationMs, pkt) {
  return new Promise((resolve) => {
    const from = coords.get(fromId);
    const to = coords.get(toId);
    if (!from || !to) { resolve(); return; }
    dressDot(pkt);
    lightWire(fromId, toId);
    // đặt tại điểm đầu, không transition
    dot.style.transition = 'none';
    moveDot(from.x, from.y);
    dot.setAttribute('opacity', 1);
    // ép trình duyệt áp dụng vị trí đầu trước khi bật transition
    void dot.getBoundingClientRect();
    requestAnimationFrame(() => {
      dot.style.transition = `transform ${durationMs}ms ease-in-out`;
      moveDot(to.x, to.y);
      let done = false;
      const finish = () => { if (done) return; done = true; dot.removeEventListener('transitionend', finish); if (dot.isConnected && coords.get(toId) === to) dockDot(toId); resolve(); };
      dot.addEventListener('transitionend', finish);
      setTimeout(finish, durationMs + 120); // phòng khi transitionend không bắn
    });
  });
}
