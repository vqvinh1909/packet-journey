// scenarios/_fault.js — khung chung cho kịch bản sự cố (s70–s81): bớt phần lặp khi dựng gói và ghi bước.
import { Sim } from '../engine/simulate.js';

export const tbl = (title, cols, rows) => ({ list: { title, cols, rows } });
/** Câu đoán bước: đáp án đúng nằm ở vị trí `at`. */
export const ask = (question, right, wrong, explainVi, at = 1) => {
  const options = [...wrong]; options.splice(at, 0, right);
  return { question, options, correct: at, explainVi };
};
const mark = (cls) => (...links) => ({ links: Object.fromEntries(links.map(([id, label]) => [id, { cls, label }])) });
export const cut = mark('blocking'), good = mark('forwarding');

/** Khung Ethernet + IPv4 giữa hai máy trên một chặng: hop = [mac gửi, mac nhận]. */
export const ipLayers = (hop, src, dst, protocol, rest, o = {}) => [
  { proto: 'ethernet', fields: { src: hop[0], dst: hop[1], etherType: 0x0800 } },
  { proto: 'ipv4', fields: { src, dst, ttl: 64, id: 0, protocol, ...o } },
  ...rest,
];
export const udp = (srcPort, dstPort, app) => [{ proto: 'udp', fields: { srcPort, dstPort } }, app];
/** Đoạn TCP; flags viết tắt: S SYN, A ACK, P PSH, F FIN, R RST; len = số byte dữ liệu. */
export const tcp = (srcPort, dstPort, flags, seq, ack, { len = 0, desc = `${len} byte dữ liệu.`, ...o } = {}) => [
  { proto: 'tcp', fields: { srcPort, dstPort, seq, ack, window: 64240, ...o, flags: { syn: flags.includes('S'), ack: flags.includes('A'), psh: flags.includes('P'), fin: flags.includes('F'), rst: flags.includes('R') } } },
  ...(len ? [{ proto: 'raw', fields: { data: new Array(len).fill(0x41), desc } }] : []),
];

/** go = gói đi từ a tới b (tự ghi vào pcap), at = việc xảy ra trong thiết bị. o: { l: tầng, tables, overlay, decision, side }. */
export function story(topology, lesson, linktype = 1) {
  const sim = new Sim({ viewBox: '0 0 1000 300', ports: false, ...topology });
  sim.linktype = linktype;
  const step = (titleVi, explanationVi, { l = 3, ...o }) => ({ activeLayer: l, titleVi, explanationVi, lesson, ...o });
  return {
    frame: (layers) => sim.frame(layers),
    go(from, to, title, layers, text, o = {}) {
      const packet = layers.bytes ? layers : sim.frame(layers);
      sim.capture(packet, title);
      sim.emit({ kind: 'transit', side: 'encap', fromDevice: from, toDevice: to, packet, ...step(title, text, o) });
      return packet;
    },
    at: (dev, title, text, o = {}) => sim.emit({ kind: 'process', side: 'inspect', atDevice: dev, ...step(title, text, o) }),
    end: () => sim.result(),
  };
}
