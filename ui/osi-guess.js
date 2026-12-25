// ui/osi-guess.js — trò Đoán lỗi của mô hình tầng: app giấu lỗi, người học kiểm tra rồi chỉ ra máy và tầng bị hỏng.
// Phần luật chơi ở đây không đụng tới DOM; ui/osi3d.js lo việc vẽ và bấm.
import { esc } from './topo.js';
import { FAULTS, PROBES } from '../i18n/layers-lab.js';

const FREE = 3; // số phép kiểm tra đầu không bị trừ điểm

/** hard: mức khó, gồm các lỗi có triệu chứng giống nhau và không được gợi ý khi đoán sai. */
export function newCase({ last, hard = false, random = Math.random } = {}) {
  const pool = FAULTS.filter((f) => f.id !== last && !!f.hard === hard);
  return { fault: pool[Math.floor(random() * pool.length)], hard, used: [], log: [], misses: [], done: false, gaveUp: false };
}

export const probe = (game, id) => game.fault.signs[id] ?? PROBES.find((p) => p[0] === id)[2];

export const points = (g) => (g.gaveUp ? 0 : Math.max(1, 10 - Math.max(0, g.used.length - FREE) - 3 * g.misses.length));

/** Người chơi chỉ một tầng của một máy. Trả lời nhận xét; đúng thì game.done = true. */
export function guess(game, host, no) {
  const { where } = game.fault;
  if (where.some(([h, n]) => h === host && n === no)) { game.done = true; return 'Chính xác!'; }
  if (!game.misses.some((m) => m.host === host && m.no === no)) game.misses.push({ host, no });
  if (game.hard) return 'Chưa đúng.';
  if (where.some(([h]) => h === host)) return 'Đúng máy rồi, nhưng chưa đúng tầng.';
  if (where.some(([, n]) => n === no)) return 'Đúng tầng rồi, nhưng chưa đúng máy.';
  return 'Chưa đúng cả máy lẫn tầng. Xem lại kết quả nào khác thường.';
}

// Gõ lệnh. a|b nghĩa là phần b gõ thiếu cũng được, như IOS: sh|ow nhận sh, sho, show.
const ios = (spec, tail = '') => new RegExp(`^${spec.split(' ').map((w) => { const [a, b = ''] = w.split('|'); return a + [...b].reduceRight((rest, c) => `(?:${c}${rest})?`, ''); }).join(' ')}${tail}$`);
const PROMPT = { pc: 'C:\\>', switch: 'SW1#', router: 'R1#' };
const COMMANDS = [
  ['ipcfg', 'pc', /^ipconfig( \/all)?$/],
  ['gw', 'pc', /^ping( -t)? 192\.168\.1\.1( -t)?$/],
  ['srv', 'pc', /^ping( -t)? 10\.0\.0\.5( -t)?$/],
  ['dns', 'pc', /^nslookup shop\.example\.com$/],
  ['tcp', 'pc', /^((test-netconnection|tnc) (-computername )?10\.0\.0\.5 -port 443|telnet 10\.0\.0\.5 443)$/],
  ['web', 'pc', /^curl( -\w+)* (https:\/\/)?shop\.example\.com\/?$/],
  ['sw', 'switch', ios('sh|ow int|erfaces st|atus')],
  ['trunk', 'switch', ios('sh|ow int|erfaces tr|unk')],
  ['arp', 'router', ios('sh|ow ip ar|p', '( 192\\.168\\.1\\.10)?')],
  ['arp', 'router', ios('sh|ow ar|p')],
  ['acl', 'router', ios('sh|ow acc|ess-lists')],
  ['acl', 'router', ios('sh|ow ip acc|ess-lists')],
  ['rt', 'router', ios('sh|ow ip ro|ute', '( 10\\.0\\.0\\.[05])?')],
];
const BY_HAND = ['web', 'led', 'near']; // việc làm bằng mắt hoặc bằng tay, không có lệnh
const HINTS = [
  [/^ping( .*)?$/, 'Hãy ping theo IP: 192.168.1.1 (gateway) hoặc 10.0.0.5 (máy chủ).'],
  [/^nslookup/, 'Hãy hỏi tên trang: nslookup shop.example.com'],
  [/^(test-netconnection|tnc|telnet)/, 'Cần IP và cổng: Test-NetConnection 10.0.0.5 -Port 443'],
  [/^(en|enable|conf|int |no |switchport|ip )/, 'Trò này chỉ xem, không sửa cấu hình. Dùng các lệnh show.'],
];
const HELP = 'Trên PC: ipconfig /all, ping, nslookup, Test-NetConnection\nTrên switch: show interfaces status, show interfaces trunk\nTrên router: show ip arp, show access-lists, show ip route';

/** Hiểu một dòng lệnh: { id, on } là phép kiểm tra và máy chạy nó, hoặc { say } là lời nhắc. */
export function command(text) {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const hit = COMMANDS.find(([, , re]) => re.test(t));
  if (hit) return { id: hit[0], on: hit[1] };
  return { say: t === '?' || t === 'help' ? HELP : HINTS.find(([re]) => re.test(t))?.[1] ?? 'App không hiểu lệnh này. Gõ ? để xem các lệnh dùng được.' };
}

/** Chạy lệnh người chơi gõ. Lệnh sai hay gõ lại lệnh cũ thì không mất điểm. */
export function typeCommand(game, text) {
  const { id, on, say } = command(text);
  if (id && !game.used.includes(id)) game.used.push(id);
  game.log.push([`${PROMPT[on] ?? '>'} ${text.trim()}`, id ? probe(game, id) : say]);
}

const buttons = (game, list) => `<div class="o3-probes">${list.map(([id, name]) => {
  const used = game.used.includes(id);
  return `<button data-probe="${id}"${used ? ' disabled' : ''}>${esc(name)}</button>${used ? `<p>${esc(probe(game, id))}</p>` : ''}`;
}).join('')}</div>`;
const terminal = (game) => `<div class="o3-term"><div class="log" aria-live="polite">${game.log.map(([cmd, out]) => `<b>${esc(cmd)}</b>\n${esc(out)}\n`).join('\n') || 'App tự chọn đúng máy để chạy lệnh. Gõ ? để xem các lệnh dùng được.'}</div>` +
  `<form data-cli><input name="cmd" aria-label="Gõ lệnh kiểm tra" placeholder="ví dụ: ipconfig /all" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button>Chạy</button></form></div>`;

/** typed: người chơi tự gõ lệnh thay vì bấm nút. */
export function guessCard(game, stats, typed) {
  const avg = stats.n ? ` Đã làm ${stats.n} ca, trung bình ${(stats.sum / stats.n).toFixed(1).replace('.', ',')} điểm.` : '';
  return `<p class="o3-levels"><button data-level="" aria-current="${!game.hard}">Dễ</button><button data-level="hard" aria-current="${game.hard}">Khó</button><span>${game.hard ? 'Triệu chứng giống nhau, đoán sai không có gợi ý.' : 'Đoán sai có gợi ý.'}</span></p>` +
    `<p class="o3-levels"><button data-typed="" aria-current="${!typed}">Bấm chọn</button><button data-typed="1" aria-current="${typed}">⌨️ Tự gõ lệnh</button></p>` +
    `<p class="o3-sum">${typed ? 'Gõ lệnh' : 'Chọn phép kiểm tra'} để xem kết quả. ${FREE} phép đầu miễn phí, sau đó mỗi phép trừ 1 điểm, mỗi lần đoán sai trừ 3.${typed ? ' Gõ nhầm lệnh không mất điểm.' : ''}${avg}</p>` +
    (typed ? `${terminal(game)}<h4>Việc không cần gõ lệnh</h4>${buttons(game, PROBES.filter(([id]) => BY_HAND.includes(id)))}` : buttons(game, PROBES)) + `<p class="o3-note"><button data-giveup>Chịu, xem đáp án</button></p>`;
}

/** Sau khi có đáp án: đọc lại toàn bộ bằng chứng, kết quả khác thường xếp trước. */
export function evidence(game) {
  const odd = PROBES.filter(([id]) => game.fault.signs[id]), fine = PROBES.filter(([id]) => !game.fault.signs[id]);
  const block = (list, cls) => `<div class="o3-probes ${cls}">${list.map(([id, name]) => `<div>${esc(name)}${game.used.includes(id) ? ' <small>(bạn đã kiểm)</small>' : ''}<p>${esc(probe(game, id))}</p></div>`).join('')}</div>`;
  return `<h4>Bằng chứng: khác thường</h4>${block(odd, 'odd')}<h4>Bình thường, nên loại trừ được</h4>${block(fine, 'fine')}`;
}
