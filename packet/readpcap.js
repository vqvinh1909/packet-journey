// packet/readpcap.js — đọc file .pcap (libpcap, micro/nano giây, cả hai thứ tự byte) và .pcapng do Wireshark ghi.
// Hàm thuần: nhận Uint8Array, trả { format, packets: [{ no, t, len, bytes, linktype }], truncated, more }.
// `t` là giây tính từ gói đầu tiên; `len` là độ dài thật trên dây (bytes có thể ngắn hơn nếu lúc bắt có đặt snaplen).

export const MAX_PACKETS = 20000; // shortcut: giới hạn để trình duyệt không treo; nâng lên khi bảng gói vẽ theo khung nhìn

export function readPcap(file, max = MAX_PACKETS) {
  const b = file instanceof Uint8Array ? file : new Uint8Array(file);
  if (b.length < 24) throw new Error('File quá ngắn, không phải file bắt gói.');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), m = v.getUint32(0, false);
  const out = m === 0x0a0d0d0a ? readNg(b, v, max) : readClassic(b, v, m, max);
  const t0 = out.packets.length ? out.packets[0].t : 0;
  out.t0 = t0;
  out.packets.forEach((p, i) => { p.no = i + 1; p.t -= t0; });
  return out;
}

function readClassic(b, v, magic, max) {
  const kind = { 0xa1b2c3d4: [false, 1e6], 0xd4c3b2a1: [true, 1e6], 0xa1b23c4d: [false, 1e9], 0x4d3cb2a1: [true, 1e9] }[magic];
  if (!kind) throw new Error('Không nhận ra định dạng. App đọc được .pcap và .pcapng (file .gz phải giải nén trước).');
  const [le, unit] = kind, linktype = v.getUint32(20, le) & 0x0fffffff, packets = [];
  let i = 24, truncated = false;
  while (i + 16 <= b.length && packets.length < max) {
    const cap = v.getUint32(i + 8, le);
    if (i + 16 + cap > b.length) { truncated = true; break; }
    packets.push({ t: v.getUint32(i, le) + v.getUint32(i + 4, le) / unit, len: v.getUint32(i + 12, le), bytes: b.subarray(i + 16, i + 16 + cap), linktype });
    i += 16 + cap;
  }
  return { format: 'pcap', packets, truncated, more: !truncated && i + 16 <= b.length };
}

function readNg(b, v, max) {
  const packets = [];
  let i = 0, le = true, ifs = [], truncated = false;
  while (i + 12 <= b.length && packets.length < max) {
    if (v.getUint32(i, false) === 0x0a0d0d0a) { // Section Header: mỗi section có thứ tự byte và danh sách cổng riêng
      const bom = v.getUint32(i + 8, true);
      if (bom !== 0x1a2b3c4d && bom !== 0x4d3c2b1a) throw new Error('Phần đầu file .pcapng bị hỏng.');
      le = bom === 0x1a2b3c4d; ifs = [];
    }
    const type = v.getUint32(i, le), size = v.getUint32(i + 4, le), end = i + size;
    if (size < 12 || size % 4 || end > b.length) { truncated = true; break; }
    if (type === 1 && size >= 20) {
      const f = { linktype: v.getUint16(i + 8, le), snap: v.getUint32(i + 12, le), unit: 1e6 };
      for (let o = i + 16; o + 4 <= end - 4;) {
        const code = v.getUint16(o, le), n = v.getUint16(o + 2, le);
        if (!code) break;
        if (code === 9 && n === 1 && o + 4 < end) { const r = b[o + 4]; f.unit = r & 0x80 ? 2 ** (r & 0x7f) : 10 ** r; } // if_tsresol
        o += 4 + ((n + 3) & ~3);
      }
      ifs.push(f);
    } else if (type === 6 && size >= 32) { // Enhanced Packet Block
      const f = ifs[v.getUint32(i + 8, le)], cap = v.getUint32(i + 20, le);
      if (f && i + 28 + cap <= end - 4) packets.push({ t: (v.getUint32(i + 12, le) * 4294967296 + v.getUint32(i + 16, le)) / f.unit, len: v.getUint32(i + 24, le), bytes: b.subarray(i + 28, i + 28 + cap), linktype: f.linktype });
    } else if (type === 3 && size >= 16 && ifs[0]) { // Simple Packet Block: không có giờ
      const len = v.getUint32(i + 8, le), cap = Math.min(len, ifs[0].snap || len, size - 16);
      packets.push({ t: packets.at(-1)?.t ?? 0, len, bytes: b.subarray(i + 12, i + 12 + cap), linktype: ifs[0].linktype });
    }
    i = end;
  }
  return { format: 'pcapng', packets, truncated, more: !truncated && i + 12 <= b.length };
}
