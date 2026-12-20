// Prevod na bosanski. Koristi ga server, a telefon preuzima kad server potroši dnevni limit.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '–', hellip: '…' };
export const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);
export const text = s => dec(dec(String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
// ---- Prevod (MyMemory, besplatno; uz e-mail je dnevni limit deset puta veći)
export const short = (s, n) => { if (s.length <= n) return s; const c = s.slice(0, n); const p = Math.max(c.lastIndexOf('. '), c.lastIndexOf('? '), c.lastIndexOf('! ')); return p > 60 ? c.slice(0, p + 1) : c.slice(0, c.lastIndexOf(' ')) + '…'; };
const FIX = [[/\bBarselon(a|e|i|u|om|o)\b/g, 'Barcelon$1'], [/\bBarca\b/g, 'Barça'], [/\bBarsa\b/g, 'Barça'], [/\bKamp Nou\b/g, 'Camp Nou'], [/\bGarsij(a|e|i|u|om)\b/g, 'Garcíj$1'], [/\bFlik(a|u|om|ov\w*)?\b/g, 'Flick$1'], [/\bRafinj(a|e|i|u|om)\b/g, 'Raphinh$1'], [/\bJamal(a|u|om|ov\w*)?\b/g, 'Yamal$1'], [/\bKunde(a|u|om)?\b/g, 'Koundé$1'], [/\bKubarsi(ja|ju|jem)?\b/g, 'Cubarsí$1'], [/^\s*["“](.*)["”]\s*$/, '$1'], [/\s+([,.!?:;])/g, '$1'], [/(\d): (\d)/g, '$1:$2']];
export async function translate(s, lang, email) {
  if (!s) return '';
  const u = new URL('https://api.mymemory.translated.net/get');
  u.searchParams.set('q', s); u.searchParams.set('langpair', `${lang}|bs`); if (email) u.searchParams.set('de', email);
  const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
  const d = await r.json();
  const t = d.responseData?.translatedText;
  if (r.status === 429 || Number(d.responseStatus) !== 200 || !t || /MYMEMORY WARNING|QUERY LENGTH/i.test(t)) throw Object.assign(new Error('limit prevoda'), { quota: true });
  return keepNumbers(s, FIX.reduce((a, [x, y]) => a.replace(x, y), text(t)));
}
// Mašinski prevod zna promijeniti godinu ili rezultat. Brojevi uvijek ostaju kao u izvoru;
// ako se ne mogu uskladiti, vraća se original.
export function keepNumbers(src, out) {
  const N = /\d+/g, a = src.match(N) || [], b = out.match(N) || [];
  if ([...a].sort().join() === [...b].sort().join()) return out;
  if (a.length === b.length) { let i = 0; return out.replace(N, () => a[i++]); }
  return src;
}
