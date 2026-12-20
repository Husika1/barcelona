// Dresovi Barcelone za tekuću sezonu. Telefon jednom sedmično pročita krojeve i boje iz članka o
// sezoni na Wikipediji (uzorci su na Wikimedia Commons), pa se 1. jula sami prebace na novu sezonu.
const UA = { 'api-user-agent': 'barcelona-private-app/1.0 (https://github.com/Husika1/barcelona)' };
export const seasonOf = (d = new Date()) => { const y = d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; return `${y}–${String(y + 1).slice(2)}`; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, tries = 3, headers) {
  for (let i = 0; ; i++) { const r = await fetch(url, { headers, signal: AbortSignal.timeout(8000) }); if (r.ok) return r; if (r.status === 404 || i + 1 >= tries) throw new Error(`${r.status}`); await sleep(2500 * (i + 1)); }
}
export function parseKitBoxes(t) {
  const out = []; let i = 0;
  while ((i = t.indexOf('{{Football kit', i)) >= 0) {
    let d = 0, j = i; for (; j < t.length; j++) { if (t.startsWith('{{', j)) { d++; j++; } else if (t.startsWith('}}', j)) { d--; j++; if (!d) break; } }
    const b = t.slice(i, j); i = j; if (/^\{\{Football kit box/i.test(b)) continue;
    const f = k => b.match(new RegExp(`\\|\\s*${k}\\s*=[ \\t]*([^\\n|{<]*)`))?.[1].trim() || '';
    out.push({ noted: /title\s*=[^\n]*(\{\{efn|<ref)/.test(b), title: f('title'), b: f('pattern_b'), la: f('pattern_la'), ra: f('pattern_ra'), body: f('body'), arm: f('leftarm'), shorts: f('shorts') });
  }
  return out;
}
const hex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const dist = (a, b) => { const [x, y] = [rgb(a), rgb(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const norm = h => /^[0-9a-f]{6}$/i.test(h || '') ? '#' + h.toLowerCase() : null;
const mode = a => { const m = new Map(); let best = null; for (const x of a) if (x) { m.set(x, (m.get(x) || 0) + 1); if (!best || m.get(x) > m.get(best)) best = x; } return best; };
const px = (p, bg) => (x, y) => { const i = (y * p.width + x) * 4; const a = p.data[i + 3] / 255; if (a < .5) return bg; return hex(p.data[i], p.data[i + 1], p.data[i + 2]); };
const runs = (cols, tol = 14) => { const o = []; for (const c of cols) { const l = o.at(-1); if (l && dist(l[0], c) < tol) l[1]++; else o.push([c, 1]); } return o; };
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);

// 38x59 uzorak -> nekoliko čistih traka koje se crtaju vektorski
export function vectorise(body, arms, k) {
  const bg = norm(k.body) || '#ffffff', at = px(body, bg), W = body.width;
  const row = (y0, y1) => range(5, W - 5).map(x => mode(range(y0, y1).map(y => at(x, y))));
  const mid = row(22, 33), low = row(50, 57);
  let bands = runs(mid).filter(b => b[1] > 1 || runs(mid).length < 5); let fade = null;
  const diff = mid.reduce((s, c, i) => s + dist(c, low[i]), 0) / mid.length;
  if (diff > 45 && runs(mid, 60).length <= 3) { const c = Math.floor(W / 2); const from = mid[c - 5], to = low[c - 5]; const y = range(30, 57).find(y => dist(at(c, y), from) > 12) || 34; fade = { to, y: +(y / body.height).toFixed(2) }; bands = runs(mid, 60); }
  const c = Math.floor(W / 2); const neck = range(6, 14).map(y => at(c, y)).filter(x => x !== bg && x !== '#000000' && x !== '#ffffff'); const collar = mode(neck);
  // rukavi: trake niz rukav i boja ruba, posebno lijevi i desni (treći dres ih ima različite)
  const ok = x => x && x !== '#000000' && x !== '#ffffff'; const side = (p, inner, outer) => { if (!p) return null; const ab = px(p, null); const col = range(0, p.height).map(y => ab(inner, y)).filter(ok); if (col.length < 4) return null;
    const bs = runs(col, 20).filter(b => b[1] > 1); const cuff = mode(range(0, p.height).flatMap(y => outer.map((x, i) => [i, ab(x, y)])).filter(q => ok(q[1])).sort((m, n) => m[0] - n[0]).slice(0, 5).map(q => q[1])); return { bs: bs.length ? bs : runs(col, 60), cuff }; };
  const R = side(arms.r, 5, range(12, 31).reverse()), L = side(arms.l, 25, range(0, 19)); const plain = [[norm(k.arm) || bands[0][0], 1]];
  const sl = (L || R)?.bs || plain, sr = (R || L)?.bs || plain, cuff = (R || L)?.cuff;
  // nazubljena linija na sredini (polovine)
  let zig = false; if (bands.length === 2) { const e = range(18, 48).map(y => range(8, W - 8).find(x => dist(at(x, y), bands[1][0]) < 25) ?? 0); zig = Math.max(...e) !== Math.min(...e); }
  return { bands, ...(zig && { zig }), ...(fade && { fade }), sl, ...(JSON.stringify(sl) !== JSON.stringify(sr) && { sr }), ...(cuff && { cuff }), ...(collar && { collar }) };
}
const TYPES = [['home', /^home$/i], ['away', /^away$/i], ['third', /^third$/i], ['fourth', /^(fourth|special)$/i], ['extra', /^fifth$/i], ['gk', /^(goalkeeper( 1)?|home goalkeeper|goalkeeper home)$/i]];
const gone = new Map(); let urls = {};
// Jedan zahtjev vrati adrese svih slika; upload.wikimedia.org dozvoljava čitanje iz preglednika.
async function locate(names) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url&format=json&formatversion=2&origin=*&titles=${encodeURIComponent(names.map(n => 'File:' + n).join('|'))}`;
  const d = await (await get(u, 3, UA)).json(); const back = Object.fromEntries((d.query?.normalized || []).map(n => [n.to, n.from])); urls = {};
  for (const p of d.query?.pages || []) if (p.imageinfo) urls[(back[p.title] || p.title).slice(5)] = p.imageinfo[0].url;
}
async function png(name, decode) { if (!urls[name]) throw new Error('nema slike'); if (!gone.has(name)) gone.set(name, get(urls[name]).then(r => r.blob()).then(decode)); return gone.get(name); }
export async function canvasDecode(blob) { const b = await createImageBitmap(blob, { colorSpaceConversion: 'none' }); const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return { width: b.width, height: b.height, data: x.getImageData(0, 0, b.width, b.height).data }; }
export async function kits(season = seasonOf(), decode = canvasDecode) {
  gone.clear();
  const page = encodeURIComponent(`${season}_FC_Barcelona_season`);
  const d = await (await get(`https://en.wikipedia.org/w/api.php?action=parse&page=${page}&prop=wikitext&format=json&formatversion=2&origin=*`, 3, UA)).json();
  const boxes = parseKitBoxes(d.parse?.wikitext || ''); const out = { season, kits: {} };
  const pick = TYPES.map(([t, re]) => [t, boxes.find(b => re.test(b.title)) || (t === 'gk' && boxes.find(b => /goalkeeper/i.test(b.title)))]).filter(([t, k]) => k?.b && (t !== 'fourth' || k.noted)); // četvrti tek kad ga klub predstavi
  if (!pick.length) return out;
  await locate([...new Set(pick.flatMap(([, k]) => [`Kit_body${k.b}.png`, ...(k.ra ? [`Kit_right_arm${k.ra}.png`] : []), ...(k.la ? [`Kit_left_arm${k.la}.png`] : [])]))]);
  for (const [t, k] of pick) {
    try { const body = await png(`Kit_body${k.b}.png`, decode); await sleep(150); const r = k.ra ? await png(`Kit_right_arm${k.ra}.png`, decode).catch(() => null) : null; await sleep(150); const l = k.la ? await png(`Kit_left_arm${k.la}.png`, decode).catch(() => null) : null; out.kits[t] = vectorise(body, { l, r }, k); } catch (e) { (out.missing ??= []).push(`${t}: ${e.message}`); }
  }
  return out;
}
