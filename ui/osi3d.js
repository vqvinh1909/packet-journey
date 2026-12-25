// ui/osi3d.js — mô hình OSI 7 tầng và TCP/IP 4 tầng: hai chồng phiến kính 3D (SVG), bấm một tầng để đọc chi tiết,
// hoặc xem gói tin đi và về giữa PC, switch, router, máy chủ (có ARP, NAT, gây lỗi),
// hoặc chơi Đoán lỗi (luật ở ui/osi-guess.js).
import { esc } from './topo.js';
import { OSI, TCPIP, journey, chapters, learned, addresses } from '../i18n/layers.js';
import { DEEP } from '../i18n/layers-deep.js';
import { header } from '../i18n/layers-header.js';
import { FAULTS, CLI, TEST } from '../i18n/layers-lab.js';
import { load, save } from './store.js';
import { newCase, guess, points, typeCommand, guessCard, evidence } from './osi-guess.js';

const ALL = [...OSI, ...TCPIP];
const isOsi = (l) => l.id.startsWith('osi');
const label = (l) => `${isOsi(l) ? 'OSI' : 'TCP/IP'} tầng ${l.no} · ${l.name}`;
// Tầng TCP/IP mang màu của chính các tầng OSI mà nó gộp.
const colors = (l) => l.osi.map((n) => OSI.find((o) => o.no === n).color);

// Các phần của gói tin trong hoạt cảnh: [mã, nhãn, tầng OSI gắn nó vào].
const PARTS = [['eth', 'Ethernet', 2], ['tag', 'VLAN', 2], ['arp', 'ARP', 3], ['ip', 'IP', 3], ['tcp', 'TCP', 4], ['udp', 'UDP', 4], ['data', 'Dữ liệu', 7], ['fcs', 'FCS', 2]];
const STEP_MS = 4800;

// Biểu tượng theo số tầng OSI, vẽ quanh gốc (0,0) trong ô 20×20.
const ICONS = {
  7: 'M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M-9 0h18 M0-9c5 5 5 13 0 18c-5-5-5-13 0-18',
  6: 'M-7-1h14v9h-14z M-4-1v-3a4 4 0 0 1 8 0v3',
  5: 'M-9-8h12v8h-7l-3 3v-3h-2z M6-3h3v8h-2v3l-3-3h-6v-2',
  4: 'M-4 8v-15 M-8-3l4-4l4 4 M4-8v15 M0 3l4 4l4-4',
  3: 'M0-9v18 M-9 0h18 M-3-6l3-3l3 3 M-3 6l3 3l3-3 M-6-3l-3 3l3 3 M6-3l3 3l-3 3',
  2: 'M-8-4h15 M3-8l4 4l-4 4 M8 5h-15 M-3 1l-4 4l4 4',
  1: 'M-10 0h3l3-7l5 14l4-10l2 3h3',
};

/** Viền mặt trên của phiến nhìn chính diện từ hơi cao: nửa rộng a, nửa sâu b, bốn góc bo. */
function outline(a, b) {
  const rx = a * 0.24, ry = b * 0.86, pts = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => {
    for (let i = 0; i <= 10; i++) {
      const th = (q + i / 10) * Math.PI / 2;
      pts.push([sx * (a - rx) + rx * Math.cos(th), sy * (b - ry) + ry * Math.sin(th)]);
    }
  });
  return pts;
}
const path = (pts) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;

/** Một phiến kính dày t, tâm mặt trên ở (0,0), tên tầng nằm trên mặt trước. */
function slab(l, a, b, t, small) {
  const top = outline(a, b), rim = top.filter(([, y]) => y > 0).sort((p, q) => p[0] - q[0]);
  const low = rim.map(([x, y]) => [x, y + t]);
  const side = path([...rim, ...[...low].reverse()]) + 'Z', lid = path(top) + 'Z', mid = b + t / 2 - 1;
  const fill = `fill="url(#o3-${l.id})"`, tx = -a + (small ? 29 : 45);
  return `<path d="${side}" ${fill}/><path d="${side}" fill="url(#o3-round)"/><path d="${side}" fill="url(#o3-fall)"/>` +
    `<path d="${path(low)}" class="o3-low" stroke="url(#o3-${l.id})"/>` +
    `<path d="${lid}" ${fill}/><path d="${lid}" fill="url(#o3-gloss)"/>` +
    `<path d="${path(top.map(([x, y]) => [x * 0.9, y * 0.74]))}Z" class="o3-inset"/><path d="${lid}" class="o3-edge"/><path d="${path(rim)}" class="o3-rim"/>` +
    `<text x="${-a + (small ? 12 : 19)}" y="${mid + (small ? 5 : 8)}" class="o3-num">${l.no}</text>` +
    `<text x="${tx}" y="${mid + (small ? 5 : -1)}" class="o3-name">${esc(l.name)}</text>` +
    (small ? '' : `<text x="${tx}" y="${mid + 14}" class="o3-vi">${esc(l.vi)}</text>`) +
    (a < 98 ? '' : `<path d="${ICONS[l.osi[0]]}" class="o3-icon" transform="translate(${a - 25} ${mid})"/>`); // khối hẹp: bỏ biểu tượng để chữ không chạm vào
}

const STACKS = {
  model: [{ host: 'osi', title: 'OSI · 7 tầng', layers: OSI }, { host: 'tcp', title: 'TCP/IP · 4 tầng', layers: TCPIP }],
  trip: [{ host: 'pc', title: '💻 PC', layers: OSI }, { host: 'switch', title: '🔁 Switch', layers: OSI.slice(5), sub: 'chỉ đọc MAC' }, { host: 'router', title: '🔀 Router', layers: OSI.slice(4), sub: 'đọc tới tầng 3' }, { host: 'server', title: '🖥️ Máy chủ', layers: OSI }],
};

/** Vẽ cả cảnh theo kích thước thật của khung (1 đơn vị SVG = 1px nên chữ không bị co trên điện thoại). mode: 'model' | 'trip'. */
function draw(view, H, mode) {
  const stacks = STACKS[mode], n = stacks.length, small = view < 480, trip = mode === 'trip';
  const wide = small && trip, W = wide ? Math.round(view * 2.9) : view; // điện thoại: cảnh rộng hơn khung, mỗi lúc xem một máy rồi vuốt ngang
  const gap = trip ? (small ? 14 : W * 0.035) : small ? 40 : W * 0.15;
  const a = Math.min((W - gap * (n - 1) - (small ? (trip ? 12 : 20) : trip ? 40 : 64)) / (2 * n), 150), low = H < 400, b = small || low ? 11 : 17;
  const head = low ? 34 : small || H < 520 ? 40 : 58, ex = small || low ? 6 : 12; // ex: khoảng tách của các phiến trên và dưới tầng đang chọn
  const step = Math.min((H - head - 2 * b - 2 * ex - (low ? 22 : small ? 44 : 64)) / 6.62, 80), t = step * 0.62;
  const tight = small || t < 33 || a < 90; // khối nhỏ: chỉ đủ chỗ cho một dòng tên
  const xs = Object.fromEntries(stacks.map((s, i) => [s.host, W / 2 + (i - (n - 1) / 2) * (2 * a + gap)]));
  const y0 = head + b + ex + Math.max(0, (H - head - 2 * b - 2 * ex - (low ? 22 : 64) - 6.62 * step) / 2);
  const yOf = (l) => y0 + (7 - l.osi.reduce((s, k) => s + k, 0) / l.osi.length) * step;
  const floor = y0 + 6 * step + t + ex + b * 0.6;

  const stops = (c) => c.map((x, i) => `<stop offset="${c.length > 1 ? i / (c.length - 1) : 0}" stop-color="${x}"/>`).join('');
  const dark = (id, list, attr = '') => `<linearGradient id="${id}" ${attr}>${list.map(([o, c, k]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${k}"/>`).join('')}</linearGradient>`;
  const DOWN = 'x1="0" y1="0" x2="0" y2="1"', INK = '#060b26';
  const layer = (s, l) => `<g class="o3-layer" role="button" tabindex="0" data-id="${l.id}" data-host="${s.host}" aria-label="${esc((trip ? s.title + ', ' : '') + label(l))}" style="--c:${colors(l)[0]}">` +
    `<g transform="translate(${xs[s.host]} ${yOf(l)})"><g class="o3-plate">${slab(l, a, b, t, tight)}</g></g></g>`;
  const stack = (s) => { // vẽ từ dưới lên để phiến trên che phiến dưới
    const x = xs[s.host], ty = s.sub ? yOf(s.layers[0]) - b - ex - 28 : small || low ? 25 : 34;
    return `<text x="${x}" y="${ty}" class="o3-title">${s.title}</text>` + (s.sub ? `<text x="${x}" y="${ty + 17}" class="o3-sub" data-sub="${s.host}">${s.sub}</text>` : '') +
      `<ellipse cx="${x}" cy="${floor}" rx="${a * 1.2}" ry="${b * 1.5}" fill="url(#o3-floor)"/><ellipse cx="${x}" cy="${floor}" rx="${Math.min(a * 1.1, a + gap / 3)}" ry="${b * 1.25}" class="o3-ring"/>` +
      [...s.layers].reverse().map((l) => layer(s, l)).join('');
  };

  const svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="${tight ? 'small' : ''}${a < 62 ? ' tiny' : ''}"><defs>` +
    ALL.map((l) => `<linearGradient id="o3-${l.id}" x1="0" y1="0" x2="1" y2="0.2">${stops(colors(l))}</linearGradient>`).join('') +
    // mặt trước tối dần về hai mép (khối tròn cạnh) và xuống đáy, để chữ trắng đọc rõ
    dark('o3-round', [[0, INK, 0.52], [0.08, INK, 0.3], [0.35, INK, 0.24], [0.8, INK, 0.32], [1, INK, 0.58]]) +
    dark('o3-fall', [[0, '#fff', 0.1], [0.25, INK, 0.04], [1, INK, 0.3]], DOWN) +
    dark('o3-gloss', [[0, '#fff', 0.62], [0.6, '#fff', 0.14], [1, '#fff', 0.3]], DOWN) +
    `<radialGradient id="o3-floor"><stop offset="0" stop-color="#5b7cff" stop-opacity=".55"/><stop offset="1" stop-color="#5b7cff" stop-opacity="0"/></radialGradient></defs>` +
    (trip ? stacks.slice(1).map((s, i) => `<path class="o3-wire" data-to="${s.host}" d="M${xs[stacks[i].host]} ${floor}H${xs[s.host]}"/>`).join('')
      : TCPIP.flatMap((l) => l.osi.map((k) => `<path class="o3-link" data-n="${k}" data-to="${l.id}" stroke="${OSI[7 - k].color}"/>`)).join('')) +
    stacks.map(stack).join('') + (trip ? '<g class="o3-token"></g>' : '') + '</svg>';

  /** Phiến trên tầng đang chọn nhích lên, phiến dưới nhích xuống. */
  const shift = (l, cur) => (Math.min(...l.osi) > Math.max(...cur.osi) ? -ex : Math.max(...l.osi) < Math.min(...cur.osi) ? ex : 0);
  const link = (k, l, cur) => {
    const o = OSI[7 - k], ya = yOf(o) + shift(o, cur) + t / 2, yb = yOf(l) + shift(l, cur) + t / 2, xa = xs.osi + a - 1, xb = xs.tcp - a + 1, m = (xa + xb) / 2;
    return `M${xa} ${ya}C${m} ${ya} ${m} ${yb} ${xb} ${yb}`;
  };
  /** Chỗ gói tin đứng ở một bước, và chỗ nó chạm dây dưới chân máy đó. */
  const at = (x, y) => `translate(${x}px, ${y}px) scale(${a < 62 ? 0.82 : 1})`;
  const spot = (j) => at(xs[j.host], yOf(OSI[7 - j.no]) - 3);
  const foot = (j) => at(xs[j.host], floor);
  return { svg, shift, link, spot, foot, xs, wide };
}

const list = (items) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
const rows = (items, tag) => `<div class="o3-rows">${items.map(([a, b]) => `<${tag}>${esc(a)}</${tag}><span>${esc(b)}</span>`).join('')}</div>`;

// Hình minh hoạ, theo `type` của mục fig trong i18n/layers-deep.js.
const FIGS = {
  seq: (f) => `<div class="o3-seq"><div class="ends"><b>${esc(f.a)}</b><b>${esc(f.b)}</b></div>${f.msgs.map(([d, x]) => `<p class="${{ '>': 'r', '<': 'l', x: 'r lost' }[d]}">${esc(x)}</p>`).join('')}</div>`,
  path: (f) => `<div class="o3-path">${f.nodes.map((n, i) => `<b>${esc(n)}</b>` + (f.legs[i] ? `<p>${f.legs[i].map(esc).join('<br>')}</p>` : '')).join('')}</div>`,
  fields: (f) => `<div class="o3-fields">${f.rows.map((r) => `<div>${r.map(([n, w]) => `<span style="flex:${w} 1 0">${esc(n)}</span>`).join('')}</div>`).join('')}</div>`,
  wave: (f) => {
    const w = 44, y = (b) => (b === '1' ? 28 : 62), bits = [...f.bits];
    return `<svg class="o3-wave" viewBox="0 0 ${w * bits.length} 74" role="img" aria-label="Dãy bit ${f.bits}">` +
      bits.map((b, i) => `<text x="${i * w + w / 2}" y="14">${b}</text>`).join('') + `<path d="M0 ${y(bits[0])}${bits.map((b, i) => `V${y(b)}H${(i + 1) * w}`).join('')}"/></svg>`;
  },
};
const figure = (f) => `<figure><figcaption>${esc(f.title)}</figcaption>${FIGS[f.type](f)}</figure>`;

// Các thẻ của phần kiến thức. Sau đó còn hai thẻ chỉ hiện khi cần: FAULT lúc thử một lỗi, LOOK lúc soi một header. [tên, hàm dựng nội dung từ tầng l, phần sâu d, các tầng tương ứng].
const TABS = [
  ['Tổng quan', (l, d, peers) => `<p class="o3-sum">${esc(l.sum)}</p><p class="o3-like"><b>✉️ Ví như gửi thư</b>${esc(l.like)}</p>` +
    `<dl><div><dt>Đơn vị dữ liệu</dt><dd>${esc(l.pdu)}</dd></div><div><dt>Địa chỉ dùng</dt><dd>${esc(l.addr)}</dd></div><div><dt>Thiết bị</dt><dd>${esc(l.dev)}</dd></div></dl>` +
    `<h4>Nhiệm vụ</h4>${list(l.jobs)}` +
    `<h4>Khi gửi và khi nhận</h4><div class="o3-flow"><p><b>⬇ Khi gửi</b>${esc(l.send)}</p><p><b>⬆ Khi nhận</b>${esc(l.recv)}</p></div>` +
    `<h4>Tương ứng ở ${isOsi(l) ? 'TCP/IP' : 'OSI'}</h4><div class="o3-peers">${peers.map((p) => `<button data-id="${p.id}" style="--c:${colors(p)[0]}">${p.no} · ${esc(p.name)}</button>`).join('')}</div>`],
  ['Cơ chế', (l, d) => d.fig.map(figure).join('') + `<div class="o3-deep">${d.deep.map(([h, p]) => `<section><h5>${esc(h)}</h5><p>${esc(p)}</p></section>`).join('')}</div>`],
  ['Tra cứu', (l, d) => [['Giao thức và chuẩn', l.proto], ...d.tables].map(([name, r]) => `<h4>${esc(name)}</h4>${rows(r, 'b')}`).join('')],
  ['Lệnh', (l) => `<h4>Trên máy tính</h4>${rows(l.check, 'code')}<h4>Trên thiết bị Cisco</h4>${CLI[l.id].map(([cmd, out, read]) => `<div class="o3-cli"><pre tabindex="0"><b>${esc(cmd)}</b>\n${esc(out)}</pre><p>${esc(read)}</p></div>`).join('')}`],
  ['Thực tế', (l, d) => `<h4>Ví dụ từng bước</h4><ol>${d.ex.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><h4>Lỗi hay gặp</h4>${list(l.faults)}<h4>Dễ nhầm</h4>${list(d.mix)}`],
  ['Kiểm tra', (l, d) => `<p class="o3-score"></p>${TEST[l.id].map(([q, opts], i) => `<div class="quiz-q" data-q="${i}"><div class="quiz-qt"><b>Câu ${i + 1}.</b> ${esc(q)}</div><div class="quiz-opts">${opts.map((o, k) => `<button class="quiz-opt" data-opt="${k}">${esc(o)}</button>`).join('')}</div></div>`).join('')}` +
    `<h4>Câu hỏi mở</h4><div class="o3-qa">${d.qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`],
];
const FAULT = TABS.length, LOOK = FAULT + 1;
const PASS = 4; // số câu của mỗi tầng trong TEST

const faultCard = (f) => `<p class="o3-sum"><b>${esc(f.name)}</b></p><dl><div><dt>Gói dừng ở</dt><dd>${STACKS.trip.find((s) => s.host === f.host).title}, tầng ${f.no}${f.back ? ' (chiều về)' : ''}</dd></div><div><dt>Nguyên nhân thuộc</dt><dd>Tầng ${f.layer} ${OSI[7 - f.layer].name}</dd></div></dl>` +
  `<h4>Bạn sẽ thấy gì</h4><p>${esc(f.see)}</p><h4>Vì sao dừng ở đó</h4><p>${esc(f.why)}</p><h4>Kiểm tra lần lượt</h4>${rows(f.check, 'code')}<h4>Cách sửa</h4><p>${esc(f.fix)}</p>` +
  `<p class="o3-note">Ngoài đời, lỗi mạng thường lộ ra sớm hơn, ngay ở gói ARP hoặc SYN đầu tiên. Hoạt cảnh gộp lại cho dễ theo dõi.</p>`;

/** Nội dung thẻ soi header: phần k của gói ở bước at. */
function headerCard(path, at, k, nat) {
  const h = header(path, at, k, nat), [, name, no] = PARTS.find((p) => p[0] === k);
  const nav = `<div class="o3-peers">${PARTS.filter((p) => path[at].parts.includes(p[0])).map((p) => `<button data-look="${p[0]}" style="--c:${OSI[7 - p[2]].color}" aria-current="${p[0] === k}">${p[1]}</button>`).join('')}</div>`;
  if (!h) return `<p class="o3-sum">Ở bước này gói không có phần ${name}. Chọn phần khác để soi, hoặc bấm sang bước kế.</p>${nav}`;
  return `<p class="o3-sum"><b>${h.name}</b>${h.bytes ? `, ${h.bytes} byte` : ''}, do tầng ${no} ${OSI[7 - no].name} thêm vào. ${esc(h.note)}</p>${nav}<div class="o3-hdr">` +
    h.rows.map(([f, bits, v, why, changed]) => `<div${changed ? ' class="new"' : ''}><b>${esc(f)}</b><small>${changed ? 'vừa đổi · ' : ''}${bits ? `${bits} bit` : ''}</small><code>${esc(v)}</code><p>${esc(why)}</p></div>`).join('') + '</div>';
}

export function openOsi3d() {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-osi';
  back.innerHTML = `<div class="modal" role="dialog" aria-label="Mô hình OSI và TCP/IP"><div class="modal-h"><span>🧊 Mô hình OSI và TCP/IP</span><span class="o3-win"><button data-read hidden>📖 Kiến thức</button><button data-full></button><button class="modal-x" aria-label="Đóng">✕</button></span></div>` +
    `<div class="modal-b o3-body"><div class="o3-left"><nav class="o3-modes"><button data-mode="model">Hai mô hình</button><button data-mode="trip">Hành trình<span> gói tin</span></button><button data-mode="guess">🕵️ Đoán lỗi</button></nav><nav class="o3-devs" aria-label="Chọn máy để xem">${STACKS.trip.map((s) => `<button data-dev="${s.host}">${s.title}</button>`).join('')}</nav><div class="o3-stage"></div>` +
    `<div class="o3-opts"><div class="o3-pick"><div class="o3-proto" role="group" aria-label="Giao thức tầng 4"><button data-proto="tcp" title="Mở trang web, có bắt tay">TCP</button><button data-proto="udp" title="Hỏi tên miền DNS, gửi luôn">UDP</button></div><select aria-label="Thử gây lỗi"><option value="">🔧 Thử gây lỗi…</option>${FAULTS.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select></div><div class="o3-flags"><label><input type="checkbox" data-flag="arp" checked> ARP, bắt tay</label><label><input type="checkbox" data-flag="nat"> Router làm NAT</label></div><div class="o3-mac"></div></div>` +
    `<div class="o3-play"><nav class="o3-chaps" aria-label="Nhảy tới chặng"></nav><div class="o3-ctl"><button data-go="-1" aria-label="Bước trước">◀</button><button data-go="0" class="o3-run"></button><button data-go="1" aria-label="Bước sau">▶▌</button><button data-speed>1×</button><small></small></div>` +
    `<div class="o3-pkt">${PARTS.map(([k, name, no]) => `<button data-part="${k}" data-look="${k}" title="Soi bên trong" style="--c:${OSI[7 - no].color}">${name}</button>`).join('')}<i>0110 1001 1101 0010 1100 0101</i></div><div class="o3-addr"></div><p class="o3-say" aria-live="polite"></p></div><div class="o3-task" aria-live="polite"></div></div>` +
    `<article class="o3-detail"><header></header><nav class="o3-tabs">${TABS.map(([name], i) => `<button data-tab="${i}">${name}</button>`).join('')}<button data-tab="${FAULT}" hidden>🔧 Lỗi</button><button data-tab="${LOOK}" hidden>🔍 Soi</button></nav><div class="o3-panel"></div></article></div></div>`;
  const $ = (s) => back.querySelector(s);
  const stage = $('.o3-stage'), box = $('.o3-detail'), panel = $('.o3-panel');
  let cur = OSI[0], mode = 'model', tab = 0, scene, at = 0, last = null, ride = null, timer = 0, speed = 1;
  let nat = false, arp = true, udp = false, look = 'data', fault = null, path = journey({ arp, hs: arp }), keep = 0, game = null, verdict = '', typed = load('osi-guess-typed', false); // path: các bước sẽ đi, cắt ngắn khi có lỗi; keep: thẻ đang đọc trước khi hiện thẻ lỗi hay thẻ soi
  let full = false, read = false, size = ''; // full: toàn màn hình; read: vẫn mở phần kiến thức khi toàn màn hình
  const failed = () => !!fault && at === path.length - 1;
  const seenAt = () => (failed() && at ? at - 1 : at); // bị chặn thì gói còn nguyên như trước khi tầng này xử lý

  /** Cập nhật vị trí và độ sáng theo tầng đang chọn. */
  function place() {
    const trip = mode === 'trip', guessing = mode === 'guess', j = path[at];
    stage.querySelectorAll('.o3-layer').forEach((g) => {
      const l = ALL.find((x) => x.id === g.dataset.id), { host } = g.dataset;
      const on = trip ? l.no === j.no && host === j.host : guessing ? game.done && game.fault.where.some(([h, n]) => h === host && n === l.no) : l === cur;
      g.classList.toggle('miss', guessing && game.misses.some((m) => m.host === host && m.no === l.no));
      // Trong hành trình các phiến đứng yên, để đường đi của gói tin không bị xê dịch.
      g.style.transform = `translateY(${trip || guessing ? 0 : scene.shift(l, cur)}px)`;
      g.classList.toggle('on', on);
      g.classList.toggle('peer', mode === 'model' && l !== cur && isOsi(l) !== isOsi(cur) && l.osi.some((n) => cur.osi.includes(n)));
      g.setAttribute('aria-pressed', on);
    });
    stage.querySelectorAll('.o3-link').forEach((p) => {
      p.setAttribute('d', scene.link(+p.dataset.n, ALL.find((x) => x.id === p.dataset.to), cur));
      p.classList.toggle('on', cur.osi.includes(+p.dataset.n));
    });
    if (trip) { $('[data-sub=router]').textContent = nat ? 'sửa cả số cổng' : 'đọc tới tầng 3'; placePacket(); }
  }
  /** Vẽ gói tin ở bước `at`: khối nhỏ trên mô hình, thanh các phần và địa chỉ bên dưới. */
  function placePacket() {
    const j = path[at], token = $('.o3-token'), bad = failed();
    const now = path[seenAt()];
    const has = PARTS.filter(([k]) => now.parts.includes(k)), w = (k) => (k === 'data' ? 30 : 13);
    let px = -has.reduce((s, [k]) => s + w(k), 0) / 2;
    token.style.transform = scene.spot(j);
    ride?.cancel(); // bấm nhanh thì bỏ chuyến đi dở
    ride = null;
    if (last && last.host !== j.host && Math.abs(path.indexOf(last) - at) === 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Sang máy khác thì đi vòng xuống dây chứ không bay ngang qua các tầng.
      ride = token.animate([scene.spot(last), scene.foot(last), scene.foot(j), scene.spot(j)].map((transform) => ({ transform })), { duration: 1500, easing: 'ease-in-out' });
    }
    if (last !== j) follow(j.host);
    last = j;
    token.innerHTML = has.map(([k, , no]) => { const r = `<rect x="${px}" y="-7" width="${w(k)}" height="14" rx="3" fill="${OSI[7 - no].color}"/>`; px += w(k); return r; }).join('') + `<text x="${px + 5}" y="5">${bad ? '✕' : j.dir === 'down' ? '⬇' : '⬆'}</text>`;
    token.classList.toggle('bad', bad);
    back.querySelectorAll('[data-part]').forEach((s) => { const on = !now.bits && now.parts.includes(s.dataset.part); s.classList.toggle('in', on); s.disabled = !on; });
    $('[data-part=data]').textContent = now.lock ? '🔒 Dữ liệu' : 'Dữ liệu';
    $('.o3-pkt').classList.toggle('bits', !!now.bits);
    $('.o3-addr').innerHTML = addresses(now, nat).map(([k, x]) => `<button data-look="${k}" title="Soi bên trong" style="--c:${OSI[7 - PARTS.find((p) => p[0] === k)[2]].color}">${x}</button>`).join('') || (now.bits ? 'Địa chỉ vẫn nằm trong dãy bit này' : j.host === (j.back ? 'server' : 'pc') ? 'Chưa gắn địa chỉ. Bấm vào khối để soi bên trong.' : 'Đã bóc hết địa chỉ');
    const know = learned(path, at, fault);
    $('.o3-mac').innerHTML = `<b>Bảng MAC của switch</b>${know.mac.map((m) => `<span>${m.name}: ${m.port}, VLAN ${m.vlan}</span>`).join('') || '<span>còn trống</span>'}` +
      // Tới lúc router đổi địa chỉ thì việc ARP đã xong, nên bảng NAT thế chỗ bảng ARP.
      (nat && know.nat ? '<b>Bảng NAT của router</b><span>192.168.1.10:51000 ↔ 203.0.113.5:40001</span>' : `<b>Bảng ARP của PC</b><span>${know.arp ? '192.168.1.1: MAC router' : 'chưa có 192.168.1.1'}</span>`);
    const chaps = chapters(path), here = chaps.findLast(([, i]) => i <= at);
    $('.o3-chaps').innerHTML = chaps.map((c) => `<button data-step="${c[1]}" aria-current="${c === here}">${c[0]}</button>`).join('');
    stage.querySelector('.o3-wire[data-to=switch]').classList.toggle('cut', bad && fault.no === 1);
    $('.o3-ctl small').textContent = `${at + 1}/${path.length}`;
    $('.o3-run').textContent = timer ? '⏸ Dừng' : at === path.length - 1 ? '↻ Chạy lại' : '▶ Chạy';
    $('.o3-say').classList.toggle('bad', bad);
    $('.o3-say').innerHTML = `<b>${bad ? '✕ ' : j.back ? '↩ ' : ''}${STACKS.trip.find((s) => s.host === j.host).title} · tầng ${j.no} ${OSI[7 - j.no].name}.</b> ${esc(bad ? fault.stop : nat && j.nat ? j.nat : j.text)}`;
  }
  /** Điện thoại: đưa máy đó vào giữa khung. */
  function follow(host) {
    if (!scene.wide) return;
    stage.scrollTo({ left: scene.xs[host] - stage.clientWidth / 2, behavior: last && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
  }
  function markDev() {
    if (!scene?.wide) return;
    const mid = stage.scrollLeft + stage.clientWidth / 2;
    const near = STACKS.trip.reduce((a, b) => (Math.abs(scene.xs[b.host] - mid) < Math.abs(scene.xs[a.host] - mid) ? b : a)).host;
    back.querySelectorAll('[data-dev]').forEach((b) => b.setAttribute('aria-current', b.dataset.dev === near));
  }
  /** Áp trạng thái toàn màn hình; mô hình tự vẽ lại khi khung đổi cỡ (ResizeObserver). */
  function layout() {
    back.classList.toggle('o3-full', full);
    $('.o3-body').classList.toggle('solo', full && !read && mode !== 'guess');
    $('[data-full]').textContent = full ? '🗗 Thu nhỏ' : '⛶ Toàn màn hình';
    $('[data-read]').hidden = !full || mode === 'guess';
    $('[data-read]').setAttribute('aria-pressed', read);
  }
  const stop = () => { clearTimeout(timer); timer = 0; };
  function go(i) {
    at = Math.max(0, Math.min(path.length - 1, i));
    const l = OSI[7 - path[at].no], want = failed() ? FAULT : tab === FAULT ? keep : tab;
    if (l !== cur) { tab = want; select(l); return; }
    if (want !== tab || tab === LOOK) showTab(want);
    place();
  }
  function tick() {
    if (!back.isConnected || at === path.length - 1) { stop(); if (back.isConnected) place(); return; }
    timer = setTimeout(tick, STEP_MS / speed); // đặt trước để nút hiện đúng "Dừng"
    go(at + 1);
  }
  function control(d) {
    if (d) { stop(); go(at + d); return; }
    if (timer) { stop(); place(); return; }
    timer = setTimeout(tick, STEP_MS / speed);
    go(at === path.length - 1 ? 0 : at);
  }
  function makePath() {
    path = journey({ arp, hs: arp, udp, fault });
    last = null;
    back.querySelectorAll('[data-proto]').forEach((b) => b.setAttribute('aria-current', (b.dataset.proto === 'udp') === udp));
  }
  function setFault(id) {
    stop();
    fault = FAULTS.find((f) => f.id === id) || null;
    if (fault) udp = false; // các lỗi đều kể theo chuyện mở trang web
    makePath();
    $(`[data-tab="${FAULT}"]`).hidden = !fault;
    if (tab === FAULT) showTab(keep);
    if (fault && path.length > 1) { timer = setTimeout(tick, STEP_MS / speed); } // chọn lỗi là chạy luôn từ đầu
    go(0);
  }
  function showTab(i) {
    tab = i;
    if (tab < FAULT) keep = tab;
    $(`[data-tab="${LOOK}"]`).hidden = tab !== LOOK;
    panel.innerHTML = tab === LOOK ? headerCard(path, seenAt(), look, nat) : tab === FAULT ? faultCard(fault) : TABS[tab][1](cur, DEEP[cur.id], (isOsi(cur) ? TCPIP : OSI).filter((l) => l.osi.some((n) => cur.osi.includes(n))));
    panel.scrollTop = 0;
    back.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-current', +b.dataset.tab === tab));
    showScore();
  }
  function showScore() {
    const el = $('.o3-score');
    if (!el) return;
    const right = panel.querySelectorAll('.quiz-opt.picked.right').length, done = panel.querySelectorAll('.quiz-opt.picked').length, best = load('osi-quiz', {})[cur.id];
    el.textContent = (done === PASS ? `Bạn đúng ${right}/${PASS} câu. ` : `Chọn đáp án, app chấm ngay. Đã làm ${done}/${PASS} câu. `) + (best === undefined ? '' : `Điểm cao nhất của tầng này: ${best}/${PASS}.`);
    if (done === PASS) el.insertAdjacentHTML('beforeend', ' <button data-again>↻ Làm lại</button>');
  }
  function answer(btn) {
    const q = btn.closest('[data-q]'), [, , right, why] = TEST[cur.id][+q.dataset.q];
    q.querySelectorAll('.quiz-opt').forEach((b, k) => { b.disabled = true; b.classList.toggle('right', k === right); });
    btn.classList.add('picked');
    const ok = +btn.dataset.opt === right;
    if (!ok) btn.classList.add('wrong');
    q.insertAdjacentHTML('beforeend', `<div class="quiz-ex" role="status"><b>${ok ? 'Đúng.' : 'Chưa đúng.'}</b> ${esc(why)}</div>`);
    if (panel.querySelectorAll('.quiz-opt.picked').length === PASS) {
      const best = load('osi-quiz', {}), n = panel.querySelectorAll('.quiz-opt.picked.right').length;
      save('osi-quiz', { ...best, [cur.id]: Math.max(best[cur.id] ?? 0, n) });
    }
    showScore();
  }
  function select(l) {
    cur = l;
    const c = colors(cur);
    box.style.setProperty('--c', c[0]);
    box.style.setProperty('--g', `linear-gradient(135deg, ${c[0]}, ${c.at(-1)})`);
    $('.o3-detail > header').innerHTML = `<b>${l.no}</b><div><small>${isOsi(l) ? 'Mô hình OSI' : 'Mô hình TCP/IP'} · tầng ${l.no}</small><h3>${esc(l.name)}</h3><span>${esc(l.vi)}</span></div>`;
    showTab(tab);
    place();
  }
  // ----- Đoán lỗi -----
  const scoreKey = () => (game.hard ? 'osi-guess-hard' : 'osi-guess'), stats = () => load(scoreKey(), { n: 0, sum: 0 });
  const nameOf = (host, no) => `${STACKS.trip.find((s) => s.host === host).title}, tầng ${no}`;
  function showGame() {
    const { fault: f, done } = game;
    box.style.setProperty('--c', '#7277ff');
    box.style.setProperty('--g', 'linear-gradient(135deg, #7277ff, #2f90ff)');
    $('.o3-detail > header').innerHTML = `<b>${done ? points(game) : '?'}</b><div><small>${done ? 'Điểm của ca này' : 'Ca đang xử lý'}</small><h3>${done ? esc(f.name) : 'Đoán lỗi'}</h3><span>${done ? 'Đáp án: ' + f.where.map(([h, n]) => nameOf(h, n)).join(' hoặc ') : `“${esc(f.say)}”`}</span></div>`;
    panel.innerHTML = (done ? `<p class="o3-sum"><button data-new>Ca mới</button> <button data-replay>▶ Xem gói dừng ở đâu</button></p>` + faultCard(f) + evidence(game) : guessCard(game, stats(), typed));
    const log = $('.o3-term .log');
    if (log) log.scrollTop = log.scrollHeight;
    $('.o3-task').innerHTML = `<b>${done ? (game.gaveUp ? 'Đáp án đang sáng trên hình.' : `${verdict} Bạn được ${points(game)}/10 điểm.`) : verdict || 'Lỗi nằm ở máy nào, tầng nào?'}</b> ${done ? 'Đọc cách sửa, rồi thử ca mới.' : 'Kiểm tra vài thứ trước, rồi bấm vào tầng bạn nghĩ là hỏng.'}`;
    place();
  }
  function finish() {
    const st = stats();
    save(scoreKey(), { n: st.n + 1, sum: st.sum + points(game) });
    follow(game.fault.where[0][0]);
    panel.scrollTop = 0;
  }
  function play(host, no) {
    if (game.done) return;
    verdict = guess(game, host, no);
    if (game.done) finish();
    showGame();
  }
  function newGame(hard = game.hard) { game = newCase({ last: game.fault.id, hard }); verdict = ''; showGame(); panel.scrollTop = 0; }

  const render = () => {
    size = `${stage.clientWidth}x${stage.clientHeight}`;
    scene = draw(stage.clientWidth, stage.clientHeight, mode === 'model' ? 'model' : 'trip');
    stage.innerHTML = scene.svg;
    stage.classList.toggle('wide', scene.wide);
    last = null;
    place();
    markDev();
  };
  function setMode(m) {
    stop();
    mode = m;
    $('.o3-play').hidden = $('.o3-opts').hidden = m !== 'trip';
    $('.o3-task').hidden = $('.o3-tabs').hidden = false;
    $(m === 'guess' ? '.o3-tabs' : '.o3-task').hidden = true;
    $('.o3-body').classList.toggle('flow', m !== 'model');
    if (m === 'guess') game ??= newCase();
    layout();
    if (tab >= FAULT && m !== 'trip') tab = keep;
    $(`[data-tab="${FAULT}"]`).hidden = !fault || m !== 'trip';
    back.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-current', b.dataset.mode === m));
    render();
    if (m === 'guess') { showGame(); return; }
    if (m === 'trip') at = Math.min(at, path.length - 1);
    select(m === 'trip' ? OSI[7 - path[at].no] : cur);
  }
  function pick(el) {
    const l = ALL.find((x) => x.id === el.dataset.id), { host } = el.dataset;
    stop();
    if (mode === 'guess') { play(host, l.no); return; }
    if (full && !read) { read = true; layout(); }
    if (mode === 'trip' && host) {
      // Ưu tiên bước cùng chiều đang xem. Lỗi chặn trước đó thì gói không tới được tầng này: chỉ hiện mô tả.
      const same = path.findIndex((j) => j.host === host && j.no === l.no && j.back === path[at].back && !j.arp && !j.hs);
      const i = same < 0 ? path.findIndex((j) => j.host === host && j.no === l.no) : same;
      if (i < 0) { if (tab >= FAULT) tab = keep; select(l); } else go(i);
      return;
    }
    if (mode === 'trip') setMode('model'); // bấm tầng tương ứng ở phần mô tả
    select(l);
    // Màn hẹp: phần mô tả nằm dưới mô hình nên cuộn tới cho thấy.
    if (matchMedia('(max-width: 960px)').matches) box.scrollIntoView({ block: 'start' });
  }
  function inspect(k) {
    stop();
    look = k;
    if (full && !read) { read = true; layout(); }
    showTab(LOOK);
    place();
    if (matchMedia('(max-width: 960px)').matches) box.scrollIntoView({ block: 'start' });
  }
  /** Vẽ lại ca đang chơi mà không làm nhảy trang; gõ lệnh thì giữ con trỏ trong ô gõ. */
  function redrawGame(focus) {
    const y = panel.scrollTop;
    showGame();
    panel.scrollTop = y;
    if (focus) $('[data-cli] input').focus({ preventScroll: true });
  }
  back.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = e.target.elements.cmd.value;
    if (text.trim()) { typeCommand(game, text); redrawGame(true); }
  });
  back.addEventListener('click', (e) => {
    const hit = e.target.closest('[data-id]'), btn = e.target.closest('button');
    if (hit) pick(hit);
    else if (btn?.dataset.go) control(+btn.dataset.go);
    else if (btn?.dataset.tab) showTab(+btn.dataset.tab);
    else if (btn?.dataset.opt) answer(btn);
    else if (btn && 'again' in btn.dataset) showTab(tab);
    else if (btn?.dataset.step) { stop(); go(+btn.dataset.step); $('.o3-chaps [aria-current=true]').focus(); }
    else if (btn?.dataset.probe) { game.used.push(btn.dataset.probe); redrawGame(); }
    else if (btn?.dataset.look) inspect(btn.dataset.look);
    else if (btn?.dataset.proto) { udp = btn.dataset.proto === 'udp'; if (udp) $('.o3-opts select').value = ''; setFault($('.o3-opts select').value); }
    else if (btn && 'typed' in btn.dataset) { typed = !!btn.dataset.typed; save('osi-guess-typed', typed); redrawGame(typed); }
    else if (btn && 'giveup' in btn.dataset) { game.done = game.gaveUp = true; finish(); showGame(); panel.scrollTop = 0; }
    else if (btn && 'new' in btn.dataset) newGame();
    else if (btn && 'level' in btn.dataset) newGame(btn.dataset.level === 'hard');
    else if (btn?.dataset.dev) follow(btn.dataset.dev);
    else if (btn && 'full' in btn.dataset) { full = !full; read = false; layout(); }
    else if (btn && 'read' in btn.dataset) { read = !read; layout(); }
    else if (btn && 'replay' in btn.dataset) { const { id } = game.fault; $('.o3-opts select').value = id; setMode('trip'); setFault(id); }
    else if (btn?.dataset.mode) setMode(btn.dataset.mode);
    else if (btn && 'speed' in btn.dataset) { speed = { 1: 2, 2: 0.5, 0.5: 1 }[speed]; btn.textContent = `${speed}×`; btn.setAttribute('aria-label', `Tốc độ ${speed}×`); }
    else if (e.target === back || e.target.closest('.modal-x')) back.remove();
  });
  back.addEventListener('change', (e) => {
    if (e.target.matches('.o3-opts select')) setFault(e.target.value);
    else if (e.target.dataset.flag === 'nat') { nat = e.target.checked; place(); if (tab === LOOK) showTab(LOOK); }
    else if (e.target.dataset.flag === 'arp') { arp = e.target.checked; stop(); makePath(); go(0); }
  });
  stage.addEventListener('scroll', markDev, { passive: true });
  stage.addEventListener('keydown', (e) => {
    const hit = e.target.closest('[data-id]');
    if (hit && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(hit); }
  });
  document.addEventListener('keydown', function onEsc(e) {
    if (!back.isConnected) document.removeEventListener('keydown', onEsc);
    else if (e.key === 'Escape' && full) { full = false; layout(); }
    else if (e.key === 'Escape') { back.remove(); document.removeEventListener('keydown', onEsc); }
  });
  document.body.appendChild(back);
  makePath();
  setMode('model');
  new ResizeObserver(() => { if (stage.clientWidth && size !== `${stage.clientWidth}x${stage.clientHeight}`) render(); }).observe(stage);
}
