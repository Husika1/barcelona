// Izvlači samo tekst članka (bez menija, reklama i preporuka), da se može prevesti.
import { text } from '../public/tr.js';
const JUNK = /cookie|subscri|newsletter|sign up|log ?in to|©|all rights reserved|read more|related:|follow us|download the app|lee también|te puede interesar|suscr[ií]b|inicia sesión|más noticias|publicidad|advertisement|click here|watch:|listen:|^\W*(image|photo|foto)\b|getty images|reuters$|^by [A-Z]|haz clic|licenciar contenido|^\s*(more|más):/i;
function ldBody(html) {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let d; try { d = JSON.parse(m[1].trim()); } catch { continue; }
    const st = [d]; while (st.length) { const x = st.pop(); if (!x || typeof x !== 'object') continue; if (typeof x.articleBody === 'string' && x.articleBody.length > 300) return x.articleBody; st.push(...(Array.isArray(x) ? x : Object.values(x))); }
  }
  return null;
}
const strip = h => h.replace(/<(script|style|noscript|svg|figure|figcaption|aside|nav|footer|header|form|button|iframe)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
function region(html) {
  const arts = [...html.matchAll(/<article\b[\s\S]*?<\/article>/gi)].map(m => m[0]).sort((a, b) => (b.match(/<p[\s>]/gi) || []).length - (a.match(/<p[\s>]/gi) || []).length);
  if (arts[0] && (arts[0].match(/<p[\s>]/gi) || []).length >= 3) return arts[0];
  return html.match(/<main\b[\s\S]*?<\/main>/i)?.[0] || html.match(/<body\b[\s\S]*<\/body>/i)?.[0] || html;
}
const split = s => { // dug blok u pasuse od po 2-3 rečenice
  const out = []; let cur = '';
  for (const x of s.match(/[^.!?]+[.!?]+["”»)]*\s*|[^.!?]+$/g) || [s]) { cur += x; if (cur.length > 280) { out.push(cur.trim()); cur = ''; } }
  if (cur.trim()) out.push(cur.trim()); return out;
};
export function extract(html, max = 6000) {
  let paras = [];
  const ld = ldBody(html);
  if (ld) paras = text(ld.replace(/\r/g, '')).length > 300 ? ld.split(/\n\s*\n|\n/).map(text).filter(Boolean).flatMap(p => p.length > 600 ? split(p) : [p]) : [];
  if (!paras.length) {
    const r = strip(region(html)); const seen = new Set();
    for (const m of r.matchAll(/<(p|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
      const t = text(m[2]); if (!t || seen.has(t)) continue; seen.add(t);
      const h = m[1].toLowerCase() !== 'p';
      if (h ? t.length < 8 || t.length > 140 : t.length < 40 && !/[.!?:"”]$/.test(t)) continue;
      if ((JUNK.test(t) && t.length < 220) || (t.match(/\|/g) || []).length >= 3) continue;
      paras.push(h ? { h: t } : t);
    }
    while (paras.length && typeof paras.at(-1) === 'object') paras.pop();
  }
  const out = []; let n = 0;
  for (const p of paras) { const l = (p.h || p).length; if (n + l > max && out.length) return { paras: out, cut: true }; out.push(p); n += l; }
  return { paras: out, cut: false };
}

const UA = { 'user-agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Mobile Safari/537.36', 'accept-language': 'en,es;q=0.8' };
const bad = m => Object.assign(new Error(m), { status: 422 });
// Tekst članka s izvora. Stranicu koja odbije preuzimanje ne zaobilazimo.
export async function fetchArticle(url) {
  const u = new URL(url);
  if (/youtube\.com|youtu\.be/.test(u.hostname)) throw bad('Ovo je video. Pogledaj ga na izvoru.');
  if (/espn\./.test(u.hostname)) {
    if (/\/video\//.test(u.pathname)) throw bad('Ovo je video. Pogledaj ga na izvoru.');
    const id = u.pathname.match(/\/id\/(\d+)/)?.[1];
    if (id) { const r = await fetch(`https://content.core.api.espn.com/v1/sports/news/${id}`, { signal: AbortSignal.timeout(9000) }); if (r.ok) { const st = (await r.json()).headlines?.[0]?.story; if (st) return extract(`<article>${st}</article>`); } }
  }
  const r = await fetch(url, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw bad(r.status === 403 || r.status === 401 ? 'Ovaj izvor ne dozvoljava preuzimanje teksta. Otvori vijest na izvoru.' : 'Izvor trenutno ne odgovara. Pokušaj kasnije.');
  const a = extract(await r.text());
  if (a.paras.length < 2 && (a.paras[0]?.length || 0) < 200) throw bad('Tekst ovog članka se ne može izdvojiti. Otvori ga na izvoru.');
  return a;
}
// Komadi do 450 znakova (MyMemory prima do 500), rezani na kraju rečenice
export function chunks(p) {
  if (p.length <= 450) return [p];
  const out = []; let cur = '';
  for (const x of p.match(/[^.!?]+[.!?]+["”»)]*\s*|[^.!?]+$/g) || [p]) { if ((cur + x).length > 450 && cur) { out.push(cur.trim()); cur = ''; } cur += x; }
  if (cur.trim()) out.push(cur.trim());
  return out.flatMap(c => c.length <= 450 ? [c] : c.match(/.{1,440}(\s|$)/g).map(x => x.trim()));
}
