// Crteži i pomoćne funkcije.
import baked from './kits.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const P = {
  home: '<path d="M4 11 12 4l8 7v9h-5.500v-6h-5v6H4z"/>', match: '<rect x="3" y="5" width="18" height="14" rx="1.500"/><path d="M12 5v14M3 9.500h3v5H3M21 9.500h-3v5h3"/><circle cx="12" cy="12" r="2.400"/>',
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-3 1.700M7.500 9h6M7.500 12.500h6M7.500 16h4"/>', duel: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.500 3.400 5M17 6h3c0 3-1 4.500-3.400 5M12 14v3M8.500 20h7"/>',
  chat: '<path d="M4 5h16v11H11l-4.500 4v-4H4z"/>', send: '<path d="M4 12 20 4l-5 16-3.500-6.500z"/>', link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
  ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', ball: '<circle cx="12" cy="12" r="8.500"/><path d="m12 8 3.600 2.600-1.400 4.200H9.800l-1.400-4.200zM12 3.500V8M20 9.800l-4.400.8M17 19l-2.800-4.200M7 19l2.800-4.200M4 9.800l4.400.8"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="1.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', gear: '<g transform="translate(1.200 1.200) scale(.9)"><path d="M12.220 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.730l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.730.73l-.22.38a2 2 0 0 0 .73 2.730l.15.1a2 2 0 0 1 1 1.720v.51a2 2 0 0 1-1 1.740l-.15.09a2 2 0 0 0-.73 2.730l.22.38a2 2 0 0 0 2.730.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.730V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.730l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.730-.73l.22-.39a2 2 0 0 0-.73-2.730l-.15-.08a2 2 0 0 1-1-1.740v-.5a2 2 0 0 1 1-1.740l.15-.09a2 2 0 0 0 .73-2.730l-.22-.38a2 2 0 0 0-2.730-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.730V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></g>',
  sub: '<path d="M7 20V5M3.500 8.500 7 5l3.500 3.500M17 4v15M13.500 15.500 17 19l3.500-3.500"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  eye: '<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.500"/>', smile: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14.500c1.800 2 5.200 2 7 0M9 9.500v.1M15 9.500v.1"/>', pause: '<path d="M8.500 5.500v13M15.500 5.500v13"/>', mic: '<rect x="9" y="3.500" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v2.500"/>', trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500"/>', play: '<path d="M8 5.500v13l10.500-6.500z"/>',
};
export const ic = (k, s) => svg(P[k], s);

let n = 0;
const BODY = 'M9 3 L2 7 L4.500 14 L8 12.600 V29 H24 V12.600 L27.500 14 L30 7 L23 3 C21 6.200 11 6.200 9 3Z';
function fill(k) {
  const r = `<rect width="32" height="32" fill="${k.a}"/>`;
  if (k.p === 'stripes') return r + [8, 14.4, 20.8].map(x => `<rect x="${x}" width="3.200" height="32" fill="${k.b}"/>`).join('');
  if (k.p === 'half') return r + `<rect x="16" width="16" height="32" fill="${k.b}"/>`;
  if (k.p === 'hoops') return r + [5, 13, 21, 29].map(y => `<rect y="${y}" width="32" height="4" fill="${k.b}"/>`).join('');
  if (k.p === 'sash') return r + `<path d="M4 4 10 2 28 26 24 32z" fill="${k.b}"/>`;
  return r;
}
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
export function inkOn(k) { const l = k.p === 'plain' ? lum(k.a) : Math.max(lum(k.a), lum(k.b)); return l > .45 ? { f: '#14204A', s: '#fff' } : { f: '#fff', s: 'rgba(20,32,74,.55)' }; }
// ---- Pravi dresovi Barcelone (kits.js, pa osvježenje sa servera)
let KITS = baked;
export const setKits = k => { if (k?.kits?.home) KITS = k; };
export const kitsNow = () => KITS;
export const KNAME = { home: 'Domaći', away: 'Gostujući', third: 'Treći', fourth: 'Četvrti' };
const vec = t => KITS.kits[t] || KITS.kits.home;
const total = b => b.reduce((x, y) => x + y[1], 0);
function strips(b, x0, w, h, y0 = 0, vert) { const k = w / total(b); let x = x0; return b.map(([c, n]) => { const r = vert ? `<rect x="-3" y="${x.toFixed(2)}" width="16" height="${(n * k + .06).toFixed(2)}" fill="${c}"/>` : `<rect x="${x.toFixed(2)}" y="${y0}" width="${(n * k + .06).toFixed(2)}" height="${h}" fill="${c}"/>`; x += n * k; return r; }).join(''); }
function drawKit(v, id) {
  let o = strips(v.bands, 8, 16, 32);
  if (v.zig) { const c = v.bands[1][0]; o += `<path d="M16 0${Array.from({ length: 22 }, (_, i) => `L${i % 2 ? 16 : 15.1} ${(i + .5) * 1.5}`).join('')}L17 33V0z" fill="${c}"/>`; }
  if (v.fade) o += `<linearGradient id="f${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v.fade.to}" stop-opacity="0"/><stop offset="1" stop-color="${v.fade.to}"/></linearGradient><rect x="8" y="${(3 + 26 * v.fade.y).toFixed(1)}" width="16" height="${(26 * (1 - v.fade.y)).toFixed(1)}" fill="url(#f${id})"/>`;
  const sr = v.sr || v.sl;
  o += `<clipPath id="l${id}"><path d="M0 0H9.200L8 13.500 0 20z"/></clipPath><clipPath id="r${id}"><path d="M32 0H22.800L24 13.500 32 20z"/></clipPath>`
    + `<g clip-path="url(#l${id})"><g transform="matrix(-.868 .496 .496 .868 9 3)">${strips(v.sl, -.3, 8.6, 0, 0, true)}</g>${v.cuff ? `<path d="M2 7 4.500 14" stroke="${v.cuff}" stroke-width="2.200"/>` : ''}</g><g clip-path="url(#r${id})"><g transform="matrix(.868 .496 -.496 .868 23 3)">${strips(sr, -.3, 8.6, 0, 0, true)}</g>${v.cuff ? `<path d="M30 7 27.500 14" stroke="${v.cuff}" stroke-width="2.200"/>` : ''}</g>`;
  if (v.collar) o += `<path d="M9 3C11 6.200 21 6.200 23 3" fill="none" stroke="${v.collar}" stroke-width="2"/>`;
  return o;
}
// Boja zaglavlja prati domaći dres tekuće sezone
export function heroStripes() { const b = vec('home').bands; const c = b.map(x => x[0]); if (new Set(c).size < 2) return null; let per = c.length; for (let i = 2; i < c.length; i++) if (c[i] === c[0]) { per = i; break; } const u = c.slice(0, per), w = Math.round(78 / u.length); return `repeating-linear-gradient(90deg,${u.map((h, i) => `${h} ${i * w}px ${(i + 1) * w}px`).join(',')})`; }
// Koji dres je nošen na utakmici: po tipu iz izvora, uz provjeru boje
export function kitOf(m) {
  const u = m?.kits?.[m.home?.id === '83' ? 'home' : 'away']; if (!u) return { p: 'barca', t: 'home' };
  if (u.type in KITS.kits && u.type !== 'fourth') return { p: 'barca', t: u.type };
  const d = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0);
  const near = Object.entries(KITS.kits).filter(([t]) => t !== 'gk').map(([t, v]) => [d(v.bands[0][0], u.color), t]).sort((x, y) => x[0] - y[0])[0];
  return near[0] < 110 ? { p: 'barca', t: near[1] } : { p: 'plain', a: u.color, b: u.alt || u.color };
}
// Dres s leđa; uz ime i broj kad su zadani.
export function jersey(k, { size = 28, num, name, label } = {}) {
  const id = 'j' + (++n), real = k.p === 'barca', v = real && vec(k.t), t = inkOn(real ? { p: 'x', a: v.bands[0][0], b: v.bands.at(-1)[0] } : k); const nm = esc(name || ''); const L = (name || '').length;
  return `<svg class="jersey" width="${size}" height="${size}" viewBox="0 0 32 32" role="img" aria-label="${esc(label || (name ? `Dres: ${name}, broj ${num}` : 'Dres'))}"><clipPath id="${id}"><path d="${BODY}"/></clipPath><g clip-path="url(#${id})">${real ? drawKit(v, id) : fill(k)}</g><path d="${BODY}" fill="none" stroke="rgba(20,32,74,.35)" stroke-width="${size > 90 ? .35 : .9}" stroke-linejoin="round"/>
  ${name ? `<text x="16" y="10.600" text-anchor="middle" font-size="${L > 9 ? 2.6 : 3.2}" class="jt" fill="${t.f}" stroke="${t.s}" stroke-width=".5">${nm}</text>` : ''}
  ${num ? `<text x="16" y="${name ? 22.6 : 22}" text-anchor="middle" font-size="${name ? 13 : 12}" class="jt" fill="${t.f}" stroke="${t.s}" stroke-width="${name ? .7 : 1}">${esc(num)}</text>` : ''}</svg>`;
}
const K = (a, b, p = 'stripes') => ({ a, b: b || a, p });
export const CLUB = { 83: { p: 'barca', t: 'home' }, 88: K('#1E6FD0', '#ffffff'), 89: K('#2460C4', '#ffffff'), 86: K('#ffffff', '', 'plain'), 1068: K('#C8202F', '#ffffff'), 244: K('#ffffff', '#1C8A4A'), 243: K('#ffffff', '', 'plain'),
  94: K('#ffffff', '', 'plain'), 97: K('#B3122A', '', 'plain'), 102: K('#FFE11A', '', 'plain'), 93: K('#D3202E', '#ffffff'), 96: K('#1B4FA8', '#ffffff'), 85: K('#8FC4EA', '', 'plain'), 99: K('#4FA3DC', '#ffffff'), 90: K('#2A5FC0', '#ffffff'),
  87: K('#ffffff', '#1D7A3B', 'plain'), 3751: K('#ffffff', '#1C8A4A', 'hoops'), 2922: K('#1857B0', '', 'plain'), 101: K('#ffffff', '#D3202E', 'sash'), 1538: K('#1E4FA8', '#A0173A'), 382: K('#86BDE6', '', 'plain'), 160: K('#10285C', '#D3202E', 'half'),
  3788: K('#D3202E', '#ffffff'), 2250: K('#13834B', '#ffffff', 'hoops'), 2572: K('#1F5FC4', '', 'plain'), 91: K('#ffffff', '#1F4FA8', 'plain'), 362: K('#7A1F45', '#8FC4EA', 'half'), 432: K('#F5A81B', '#A5113D', 'half'), 142: K('#D3202E', '#ffffff', 'half'), 124: K('#FFE11A', '#111111', 'plain'), 364: K('#C8102E', '', 'plain'), 359: K('#D3202E', '', 'plain'), 110: K('#0B2E8A', '#111111'), 437: K('#1F4FA8', '#ffffff'), 132: K('#D3172E', '', 'plain'), 360: K('#D3202E', '', 'plain'), 114: K('#2F9FD8', '', 'plain'), 104: K('#8E1B2E', '', 'plain'), 570: K('#1F4FA8', '#111111'), 134: K('#ffffff', '#D3202E', 'hoops') };
export const club = id => CLUB[id] || K('#8B94AF', '#B9C0D4', 'half');

const D = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'], DS = ['ned', 'pon', 'uto', 'sri', 'čet', 'pet', 'sub'];
const M = ['januar', 'februar', 'mart', 'april', 'maj', 'juni', 'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar'];
const p2 = x => String(x).padStart(2, '0');
export const hm = d => { d = new Date(d); return `${d.getHours()}:${p2(d.getMinutes())}`; };
export const day = d => { d = new Date(d); return `${D[d.getDay()]} ${d.getDate()}. ${M[d.getMonth()]}`; };
export const dayS = d => { d = new Date(d); return `${DS[d.getDay()]} ${d.getDate()}. ${d.getMonth() + 1}.`; };
export const same = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
export const month = d => M[new Date(d).getMonth()];
export const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
export function ago(d, now = Date.now()) {
  const m = Math.max(0, Math.round((now - new Date(d)) / 60000));
  if (m < 1) return 'sada'; if (m < 60) return `prije ${m} min`; if (m < 60 * 20) return `prije ${Math.round(m / 60)} h`;
  return same(d, now - 864e5) ? 'jučer' : same(d, now) ? `danas u ${hm(d)}` : dayS(d);
}
export const FORM = {
  '4-3-3': [['Golman', 50, 89], ['Desni bek', 85, 66], ['Štoper', 63, 72], ['Štoper', 37, 72], ['Lijevi bek', 15, 66], ['Vezni', 77, 45], ['Zadnji vezni', 50, 51], ['Vezni', 23, 45], ['Desno krilo', 83, 21], ['Napadač', 50, 13], ['Lijevo krilo', 17, 21]],
  '4-2-3-1': [['Golman', 50, 89], ['Desni bek', 85, 67], ['Štoper', 63, 73], ['Štoper', 37, 73], ['Lijevi bek', 15, 67], ['Zadnji vezni', 66, 53], ['Zadnji vezni', 34, 53], ['Desno krilo', 83, 31], ['Polušpic', 50, 34], ['Lijevo krilo', 17, 31], ['Napadač', 50, 12]],
  '4-4-2': [['Golman', 50, 89], ['Desni bek', 85, 67], ['Štoper', 63, 73], ['Štoper', 37, 73], ['Lijevi bek', 15, 67], ['Desni vezni', 85, 42], ['Vezni', 62, 48], ['Vezni', 38, 48], ['Lijevi vezni', 15, 42], ['Napadač', 66, 16], ['Napadač', 34, 16]],
  '3-4-3': [['Golman', 50, 89], ['Štoper', 78, 71], ['Štoper', 50, 73], ['Štoper', 22, 71], ['Desni vezni', 86, 46], ['Vezni', 62, 50], ['Vezni', 38, 50], ['Lijevi vezni', 14, 46], ['Desno krilo', 80, 20], ['Napadač', 50, 13], ['Lijevo krilo', 20, 20]],
  '3-5-2': [['Golman', 50, 89], ['Štoper', 78, 72], ['Štoper', 50, 74], ['Štoper', 22, 72], ['Desni vezni', 87, 44], ['Vezni', 69, 51], ['Zadnji vezni', 50, 54], ['Vezni', 31, 51], ['Lijevi vezni', 13, 44], ['Napadač', 65, 16], ['Napadač', 35, 16]],
};
export const ROLE = { Golman: 'G', 'Desni bek': 'D', 'Lijevi bek': 'D', Štoper: 'D', Napadač: 'F', 'Desno krilo': 'F', 'Lijevo krilo': 'F' };
const row = a => a === 'G' ? 0 : /^(CD|LB|RB|D|LWB|RWB)/.test(a) && !/^DM/.test(a) ? 1 : /^DM/.test(a) ? 2 : /^(CM|LM|RM|M)/.test(a) ? 3 : /^AM/.test(a) ? 4 : 5;
const sx = a => /^(RB|RWB|RM|RF|RW)/.test(a) ? 2 : /^(LB|LWB|LM|LF|LW)/.test(a) ? -2 : /-R$/.test(a) ? 1 : /-L$/.test(a) ? -1 : 0;
// Zvanični sastav -> tačke na terenu
export function spread(xi) {
  const rows = new Map(); for (const p of xi) { const r = row(p.pos); (rows.get(r) || rows.set(r, []).get(r)).push(p); }
  const ks = [...rows.keys()].sort((a, b) => a - b); const out = [];
  ks.forEach((r, i) => { const ps = rows.get(r).sort((a, b) => sx(b.pos) - sx(a.pos)); const y = r === 0 ? 89 : 72 - (i - 1) * (58 / Math.max(1, ks.length - 2));
    ps.forEach((p, j) => { const c = ps.length; const x = c === 1 ? 50 : c === 2 ? [66, 34][j] : 86 - j * (72 / (c - 1)); out.push({ ...p, x, y: y + (c >= 4 && (j === 0 || j === c - 1) ? -5 : c === 3 && j === 1 && r === 3 ? 4 : c === 3 && j === 1 && r === 5 ? -3 : 0) }); }); });
  return out;
}
export const lines = '<svg class="lines" viewBox="0 0 340 360" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-width="2.500" aria-hidden="true"><rect x="9" y="-40" width="322" height="391"/><path d="M9 62H331"/><ellipse cx="170" cy="62" rx="46" ry="46"/><rect x="85" y="284" width="170" height="67"/><rect x="128" y="323" width="84" height="28"/></svg>';
