// scenarios/_mgmt.js — tiện ích chung cho kịch bản quản trị (s53–s57): dựng gói UDP/TCP giữa hai máy trên cùng một đoạn mạng.
// TCP: số thứ tự mỗi chiều tăng đúng số byte dữ liệu đã gửi (bắt tay 3 bước coi như đã xong, ISN cho sẵn).

/** Gói UDP: a, b = { mac, ip }; app = một hoặc nhiều layer phía trên UDP. */
export function udpFrame(sim, a, b, sport, dport, app, ipId) {
  return sim.frame([
    { proto: 'ethernet', fields: { dst: b.mac, src: a.mac, etherType: 0x0800 } },
    { proto: 'ipv4', fields: { src: a.ip, dst: b.ip, ttl: a.ttl ?? 255, id: ipId, protocol: 17 } },
    { proto: 'udp', fields: { srcPort: sport, dstPort: dport } },
    ...[app].flat(),
  ]);
}

/** Một kết nối TCP đã mở giữa client c và server s: send(fromClient, layer) trả gói và tăng số thứ tự. */
export function tcpConn(sim, c, s, cport, sport, isn = [1001, 5001]) {
  const next = [isn[0], isn[1]];
  let ipId = 0x4000 + cport % 1000;
  return (fromClient, app) => {
    const [a, b] = fromClient ? [c, s] : [s, c];
    const i = fromClient ? 0 : 1;
    const f = sim.frame([
      { proto: 'ethernet', fields: { dst: b.mac, src: a.mac, etherType: 0x0800 } },
      { proto: 'ipv4', fields: { src: a.ip, dst: b.ip, ttl: a.ttl ?? 255, id: ++ipId, protocol: 6 } },
      { proto: 'tcp', fields: { srcPort: fromClient ? cport : sport, dstPort: fromClient ? sport : cport, seq: next[i], ack: next[1 - i], flags: { psh: true, ack: true }, window: 4128 } },
      app,
    ]);
    next[i] += f.bytes.length - 54;
    return f;
  };
}
