// ui/pcapview.js — "📂 Mở .pcap": xem file bắt gói của người học. File được đọc ngay trong trình duyệt, không gửi đi đâu.
import { esc } from './topo.js';
import { readPcap, MAX_PACKETS } from '../packet/readpcap.js';
import { dissect, analyze } from '../packet/dissect.js';
import { buildPcap } from '../packet/pcap.js';
import { compileFilter } from '../lab/capture.js';
import { flattenFields } from '../packet/serialize.js';
import { renderFieldTree, highlightFieldRow, clearFieldHighlight } from './fieldtree.js';
import { renderHex, highlightRange, clearHexHighlight } from './hexview.js';

const MAX_MB = 50, ROWS = 500;
const size = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n >= 1024 ? (n / 1024).toFixed(1) + ' KB' : n + ' byte');
let cur = null; // file đang mở, giữ lại khi đóng rồi mở lại cửa sổ

/** o.sample() → { title, packets, linktype }: gói của kịch bản đang mở, dùng làm file mẫu. */
export function openPcapView(o = {}) {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div');
  back.className = 'modal-backdrop'; back.dataset.nav = 'btn-openpcap';
  back.innerHTML = `<div class="modal"><div class="modal-h"><span>📂 Mở file .pcap</span><button class="modal-x" aria-label="Đóng">✕</button></div><div class="pv"></div><input type="file" id="pv-file" accept=".pcap,.pcapng,.cap" hidden></div>`;
  const box = back.querySelector('.pv'), file = back.querySelector('#pv-file');
  let filter = '', sel = null, rows = ROWS;
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
  function onKey(e) {
    if (e.key === 'Escape') return close();
    if (!cur || e.target.matches('input') || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const list = shown(), i = list.findIndex((p) => p.no === sel) + (e.key === 'ArrowDown' ? 1 : -1);
    if (list[i]) { e.preventDefault(); pick(list[i].no); }
  }

  const start = (msg = '') => {
    box.className = 'pv pv-empty';
    box.innerHTML = `<div class="pv-drop"><b>Kéo file .pcap hoặc .pcapng vào đây</b><p>File bắt bằng Wireshark, tcpdump hoặc tải từ switch, firewall. App đọc ngay trên máy bạn và không gửi file đi đâu.</p>` +
      `<div class="pv-acts"><button class="btn-accent" data-a="file">Chọn file</button>${o.sample ? '<button data-a="sample">Thử với gói của kịch bản đang mở</button>' : ''}</div>${msg ? `<p class="low" role="alert">${esc(msg)}</p>` : ''}</div>` +
      `<div class="pv-how"><h3>Tự bắt gói lần đầu</h3><ol><li>Cài Wireshark, mở lên và nháy đúp vào card mạng đang dùng (Wi-Fi hoặc Ethernet).</li><li>Mở một trang web, hoặc chạy <code>ping 8.8.8.8</code>.</li><li>Bấm nút vuông đỏ để dừng, rồi File → Save As, lưu thành .pcapng.</li><li>Kéo file vào đây.</li></ol>` +
      `<p>Chỉ bắt gói trên mạng của bạn hoặc khi được phép. File bắt gói có thể chứa mật khẩu, cookie, tên trang đã vào, nên đừng gửi cho người lạ.</p></div>`;
  };

  function show(name, bytes) {
    try {
      const f = readPcap(bytes);
      if (!f.packets.length) return start('File đúng định dạng nhưng không có gói nào.');
      const pkts = f.packets.map(dissect);
      cur = { name, bytes: bytes.length, pkts, format: f.format, truncated: f.truncated, more: f.more, an: analyze(pkts) };
    } catch (e) { return start(e.message); }
    filter = ''; sel = null; rows = ROWS; view();
  }
  async function take(f) {
    if (!f) return;
    if (f.size > MAX_MB * 1048576) return start(`File ${size(f.size)} quá lớn, app chỉ nhận tới ${MAX_MB} MB. Trong Wireshark: lọc bớt rồi File → Export Specified Packets.`);
    show(f.name, new Uint8Array(await f.arrayBuffer()));
  }
  const compiled = () => compileFilter(filter);
  const shown = () => { const c = compiled(); return c.error ? cur.pkts : cur.pkts.filter(c.fn); };

  function view() {
    const { an, pkts } = cur, last = pkts.at(-1).t;
    box.className = 'pv';
    box.innerHTML = `<div class="pv-main ws-capbody"><div class="ws-cap-bar"><input class="ws-cap-f" spellcheck="false" autocomplete="off" aria-label="Bộ lọc hiển thị" placeholder="Lọc: dns · tls · http · ip.addr == 10.0.0.1 · tcp.port == 443 · tcp.flags.syn == 1"><button data-a="clear">Xoá lọc</button></div><div class="ws-cap-err" role="alert"></div>` +
      `<div class="ws-cap-list" tabindex="0" aria-label="Danh sách gói"><table class="ws-cap-t"><thead><tr><th>No.</th><th>Time</th><th>Source</th><th>Destination</th><th>Protocol</th><th>Length</th><th>Info</th></tr></thead><tbody></tbody></table></div>` +
      `<div class="ws-cap-det" hidden><div class="ws-cap-tree ftree"></div><div class="ws-cap-hex hexview"></div></div><div class="ws-cap-foot"></div></div>` +
      `<aside class="pv-side"><h3>${esc(cur.name)}</h3><p>${pkts.length.toLocaleString('vi')} gói · ${size(cur.bytes)} · ${last.toFixed(1)} giây · ${cur.format}</p>` +
      `${cur.more ? `<p class="low">Chỉ đọc ${MAX_PACKETS.toLocaleString('vi')} gói đầu.</p>` : ''}${cur.truncated ? '<p class="low">File bị cụt ở cuối, các gói trước đó vẫn đọc được.</p>' : ''}<button data-a="other">Mở file khác</button>` +
      `<h4>Đáng chú ý</h4>${an.finds.length ? an.finds.map((f) => `<button class="pv-find ${f.level}" data-f="${esc(f.filter)}"${f.first ? ` data-no="${f.first}"` : ''}><b>${esc(f.title)}</b><span>${esc(f.why)}</span></button>`).join('') : '<p>Không thấy dấu hiệu lỗi quen thuộc nào.</p>'}` +
      `<h4>Giao thức</h4><div class="chips">${an.protos.slice(0, 12).map(([n, c]) => { const w = n.toLowerCase(), ok = !compileFilter(w).error; return ok ? `<button data-f="${esc(w)}">${esc(n)} <small>${c}</small></button>` : `<span class="pv-p">${esc(n)} <small>${c}</small></span>`; }).join('')}</div>` +
      `<h4>Trao đổi nhiều nhất</h4>${an.talks.map((t) => `<button class="pv-talk" data-f="${esc(t.filter)}"><span>${esc(t.pair)}</span><small>${t.n} gói · ${size(t.bytes)}</small></button>`).join('') || '<p>Không có gói IP.</p>'}</aside>`;
    const f = box.querySelector('.ws-cap-f');
    f.oninput = () => { clearTimeout(f.t); f.t = setTimeout(() => { filter = f.value; rows = ROWS; table(); }, 200); };
    table();
  }
  function table() {
    const c = compiled(), list = shown();
    box.querySelector('.ws-cap-err').textContent = c.error ? `Bộ lọc chưa đúng: ${c.error}` : '';
    box.querySelector('.ws-cap-f').classList.toggle('bad', !!c.error);
    box.querySelector('tbody').innerHTML = list.slice(0, rows).map((p) => { const r = p.row; return `<tr data-no="${p.no}" class="pc-${r.cls}${p.no === sel ? ' sel' : ''}"><td>${p.no}</td><td>${p.t.toFixed(6)}</td><td>${esc(r.src)}</td><td>${esc(r.dst)}</td><td>${esc(r.proto)}</td><td>${p.len}</td><td>${r.vlan != null ? `<span class="ws-vtag">VLAN ${r.vlan}</span> ` : ''}${esc(r.info)}</td></tr>`; }).join('') +
      (list.length > rows ? `<tr class="pv-more"><td colspan="7"><button data-a="more">Hiện thêm ${Math.min(ROWS, list.length - rows)} gói</button></td></tr>` : '');
    box.querySelector('.ws-cap-foot').textContent = `Khớp bộ lọc: ${list.length} / ${cur.pkts.length} gói. Bấm một gói để xem từng trường, phím ↑ ↓ để chuyển gói.`;
  }
  function pick(no) {
    sel = no;
    box.querySelector('tr.sel')?.classList.remove('sel');
    const tr = box.querySelector(`tr[data-no="${no}"]`), p = cur.pkts[no - 1], det = box.querySelector('.ws-cap-det');
    tr?.classList.add('sel');
    det.hidden = false; tr?.scrollIntoView({ block: 'nearest' });
    const tree = det.querySelector('.ws-cap-tree'), hex = det.querySelector('.ws-cap-hex'), flat = flattenFields(p.tree);
    renderFieldTree(tree, p.tree, [], { onFieldHover: (s, n) => highlightRange(hex, s, n), onFieldLeave: () => clearHexHighlight(hex) });
    renderHex(hex, p.bytes, [], {
      onByteHover: (i) => { const f = flat.filter((x) => i >= x.byteOffset && i < x.byteOffset + x.byteLength).sort((a, b) => a.byteLength - b.byteLength)[0]; if (f) highlightFieldRow(tree, f.name); },
      onByteLeave: () => clearFieldHighlight(tree),
    });
    tree.scrollTop = hex.scrollTop = 0;
  }

  back.addEventListener('click', (e) => {
    if (e.target === back || e.target.closest('.modal-x')) return close();
    const a = e.target.closest('[data-a]')?.dataset.a, f = e.target.closest('[data-f]'), tr = e.target.closest('tr[data-no]');
    if (a === 'file' || a === 'other') file.click();
    else if (a === 'sample') { const s = o.sample(); if (s.packets.length) show(`${s.title}.pcap`, buildPcap(s.packets, s.linktype)); else start('Kịch bản đang mở không có gói thật nào, hãy chọn kịch bản khác.'); }
    else if (a === 'more') { rows += ROWS; table(); }
    else if (a === 'clear' || f) { filter = f ? f.dataset.f : ''; box.querySelector('.ws-cap-f').value = filter; rows = ROWS; table(); if (f?.dataset.no) pick(+f.dataset.no); }
    else if (tr) pick(+tr.dataset.no);
  });
  file.onchange = () => { take(file.files[0]); file.value = ''; };
  back.addEventListener('dragover', (e) => { e.preventDefault(); back.classList.add('drag'); });
  back.addEventListener('dragleave', (e) => { if (!back.contains(e.relatedTarget)) back.classList.remove('drag'); });
  back.addEventListener('drop', (e) => { e.preventDefault(); back.classList.remove('drag'); take(e.dataTransfer.files[0]); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back);
  if (cur) view(); else start();
}
