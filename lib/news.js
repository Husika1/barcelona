// Vijesti: zvanični kanali kluba + veliki mediji. Prolazi samo bitno, sve se prevodi na bosanski.
import crypto from 'node:crypto';
import { q, one, kv, setKv } from './db.js';

const UA = { 'user-agent': 'barcelona-app/1.0' };
const FCB = 'https://www.fcbarcelona.com';
export const SOURCES = [
  { id: 'fcb', name: 'FC Barcelona', url: `${FCB}/en/football/first-team/news`, type: 'fcb', official: true, lang: 'en' },
  { id: 'fcbclub', name: 'FC Barcelona', url: `${FCB}/en/club/news`, type: 'fcb', official: true, lang: 'en' },
  { id: 'fcbtv', name: 'FC Barcelona YouTube', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC14UlmYlSNiQCBe9Eookf_A', type: 'yt', official: true, lang: 'en' },
  { id: 'espn', name: 'ESPN', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/news?team=83&limit=25', type: 'espn', lang: 'en' },
  { id: 'bbc', name: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/football/teams/barcelona/rss.xml', type: 'rss', lang: 'en' },
  { id: 'guardian', name: 'The Guardian', url: 'https://www.theguardian.com/football/barcelona/rss', type: 'rss', lang: 'en' },
  { id: 'sky', name: 'Sky Sports', url: 'https://www.skysports.com/rss/11945', type: 'rss', lang: 'en', filter: true },
  { id: 'md', name: 'Mundo Deportivo', url: 'https://www.mundodeportivo.com/rss/futbol/fc-barcelona', type: 'rss', lang: 'es' },
  { id: 'marca', name: 'Marca', url: 'https://e00-marca.uecdn.es/rss/futbol/primera-division.xml', type: 'rss', lang: 'es', filter: true },
  { id: 'as', name: 'AS', url: 'https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/subsection/primera/', type: 'rss', lang: 'es', filter: true },
];
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '–', hellip: '…' };
const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);
export const text = s => dec(dec(String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, n) => x.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'))?.[1];

export function parseRss(xml, s) {
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/g) || []).map(x => ({
    title: text(tag(x, 'title')), descr: text(tag(x, 'description')), url: text(tag(x, 'link')) || text(tag(x, 'guid')),
    at: new Date(text(tag(x, 'pubDate'))), img: dec(x.match(/<(?:enclosure|media:content|media:thumbnail)[^>]*url="([^"]+)"/)?.[1] || '') }));
}
export function parseYt(xml) {
  return (xml.match(/<entry>[\s\S]*?<\/entry>/g) || []).map(x => ({
    title: text(tag(x, 'title')), descr: '', url: x.match(/<link rel="alternate" href="([^"]+)"/)?.[1], at: new Date(tag(x, 'published')),
    img: x.match(/<media:thumbnail url="([^"]+)"/)?.[1] || '', video: true }))
    .filter(v => !/#shorts/i.test(v.title) && !/\/shorts\//.test(v.url || '') && /\d+\s?(vs|-|–)\s?\d+|highlights|press conference|official|announce|welcome|presentation|new signing|camp nou works/i.test(v.title) && !/live/i.test(v.title));
}
function ago(s, now) {
  const d = s.match(/(\d{1,2}) ([A-Z][a-z]{2}) (\d{2})\b/); if (d) return new Date(`${d[1]} ${d[2]} 20${d[3]} 12:00 UTC`);
  const m = s.match(/(\d+)\s*(min|hr|hour|day|wk|week|month)/i); if (!m) return null;
  return new Date(now - +m[1] * { min: 6e4, hr: 36e5, hou: 36e5, day: 864e5, wk: 6048e5, wee: 6048e5, mon: 2592e6 }[m[2].toLowerCase().slice(0, 3)]);
}
export function parseFcb(html, now = Date.now()) {
  const out = [];
  for (const b of html.split(/<a href="(?=\/en\/(?:football\/first-team|club)\/news\/\d+\/)/).slice(1)) {
    const url = b.slice(0, b.indexOf('"')); const a = b.slice(0, b.indexOf('</a>'));
    const title = text(a.match(/thumbnail__title">([\s\S]*?)<\/div>/)?.[1]); if (!title) continue;
    const at = ago(text(a.match(/<time[\s\S]*?<\/time>/)?.[0]), now);
    if (!at || /\/featured$/.test(url)) continue; // istaknute stare teme
    out.push({ title, descr: text(a.match(/thumbnail__desc">([\s\S]*?)<\/div>/)?.[1]), url: FCB + url.replace(/\/featured$/, ''), at,
      img: dec(a.match(/data-img-src="([^"]+)"/)?.[1] || '') });
  }
  return out;
}
const parseEspn = d => (d.articles || []).filter(a => a.type !== 'Media').map(a => ({ title: a.headline, descr: a.description || '', url: a.links?.web?.href, at: new Date(a.published), img: a.images?.[0]?.url || '' }));

const BARCA_RE = /\bbar[cç]a\b|barcelona|barcelonista|blaugrana|azulgrana|\bflick\b|camp nou|espai bar|laporta/i;
const DROP = /\bpatri\b|guijarro|alexia|putellas|aitana|bonmat|pajor|\bpina\b|graham hansen|salma|pere romeu|cata coll|ona batlle|\bmapi\b|femen[ií]|\bwomen|\bliga f\b|basket|b[aá]squet|handball|balonmano|futsal|f[uú]tbol sala|hockey|e-?sports|valorant|juvenil|barça atl[eè]tic|under-?\d\d|\bu1\d\b|quiz|podcast|when and where|where to watch|how to watch|d[oó]nde ver|horario|a qu[eé] hora|en directo|ver en (tv|vivo)|apuestas|betting|\bodds\b|gallery|galer[ií]a|wallpaper|ticket|entradas|merch|summer camp|academy|photos|crossword|fantasy|hydration|partner(ship)?\b|patrocin|porra|encuesta|v[ií]deo:|loter[ií]a|navidad|christmas|^preview|^previa/i;
const TOPICS = [
  ['stadion', 5, /camp nou (works?|licen|reopen|capacity|stand|roof|phase)|espai bar|stadium|(tercera|third) (grader|tier|grad)|aforo|licencia|obras|\broof\b|cubierta|palau blaugrana|lloyd|limak/i],
  ['transferi', 4, /\bsign(s|ed|ing)?\b|transfer|fichaj|\bficha(r|do|n)?\b|renov|renew|contract|contrato|\bloan|cedid|cesi[oó]n|clause|cl[aá]usula|\bbid\b|release|new deal|deal (to|with|for)|traspas|salida|mercado|window|free agent/i],
  ['povrede', 4, /injur|lesi[oó]n|lesionad|\bbaja\b|recover|fractur|broken|hamstring|surgery|operad|sidelined|return from|back after|medical (report|update|statement)|parte m[eé]dico|alta m[eé]dica|are available|sancionad|suspen(ded|sion)|(match|game|touchline) ban/i],
  ['klub', 2, /laporta|president|board|statement|comunicado|financ|fair play|uefa|sanction|sanci[oó]n|assembly|asamblea|budget|deco\b|sporting director|court|juez|tribunal/i],
  ['utakmice', 2, /flick|lineup|line-up|squad|convocatoria|preview|previa|\d\s?[-–]\s?\d|\bwin\b|victor|draw(n)?\b|sorteo|victoria|remontada|champions|copa|laliga|la liga|cl[aá]sico|record/i],
];
const RUMOR = /interes|\btarget|\bwant|linked|sondea|objetivo|rumou?r|could|podr[ií]a|eyeing|monitor|consider|keen|sue[nñ]a|quiere|negocia|pretend|report/i;
const STRONG = /official|oficial|confirm|agree|acuerdo|here we go|announce|anuncia|cierra|complete|unveil|breaking|[uú]ltima hora/i;

export function rate(n, s) {
  const t = `${n.title} ${n.descr || ''}`;
  if (DROP.test(n.title) || /femen|basket|handbol|futsal|balonmano|juvenil/i.test(n.url || '')) return null;
  if (s.filter && !BARCA_RE.test(n.title)) return null;
  let topic = TOPICS.find(([, , re]) => re.test(n.title)) || (s.official && TOPICS.find(([, , re]) => re.test(t)));
  if (!topic && !s.official) return null;
  let [name, sc] = topic || ['klub', 0];
  if (s.official) sc += 2;
  if (STRONG.test(n.title)) sc += 1;
  if (!s.official && name === 'transferi' && RUMOR.test(n.title) && !STRONG.test(n.title)) { name = 'glasine'; sc -= 1; }
  return { topic: name, score: sc };
}
const COMMON = new Set('barcelona barça barca fc laliga la liga real madrid the el los las flick hansi camp nou spotify copa champions league rey del de un una al en con why how what when who his after for and with inter over'.split(' '));
export function names(title) { // vlastita imena, da se ista priča iz više medija spoji
  return [...new Set((title.match(/(?:\p{Lu}[\p{L}’'-]{2,})/gu) || []).map(w => w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()).filter(w => !COMMON.has(w)))];
}
const id = u => crypto.createHash('sha1').update(u).digest('hex').slice(0, 16);

async function grab(s) {
  const r = await fetch(s.url, { headers: UA, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(`${r.status}`);
  const items = s.type === 'espn' ? parseEspn(await r.json()) : s.type === 'fcb' ? parseFcb(await r.text()) : s.type === 'yt' ? parseYt(await r.text()) : parseRss(await r.text(), s);
  return items.filter(n => n.title && /^https?:\/\//.test(n.url || '') && n.at instanceof Date && !isNaN(n.at)).slice(0, 40);
}

export async function refreshNews() {
  const health = {}; const now = Date.now();
  const res = await Promise.allSettled(SOURCES.map(grab));
  const cand = [];
  res.forEach((r, i) => {
    const s = SOURCES[i]; health[s.id] = r.status === 'fulfilled' ? r.value.length : `greška ${String(r.reason.message).slice(0, 60)}`;
    if (r.status !== 'fulfilled') return;
    for (const n of r.value) {
      if (now - n.at > 3 * 864e5 || n.at - now > 36e5) continue;
      const k = rate(n, s); if (k) cand.push({ ...n, ...k, s, id: id(n.url), keys: names(n.title) });
    }
  });
  cand.sort((a, b) => (b.s.official ? 1 : 0) - (a.s.official ? 1 : 0) || b.score - a.score || a.at - b.at);
  const recent = await q(`select id,source,topic,score,keys,also,official from barca.news where at > now() - interval '3 days'`);
  const added = [];
  for (const n of cand) {
    if (recent.some(r => r.id === n.id)) continue;
    const twin = recent.find(r => r.also.some(a => a.id === n.id)) || recent.find(r => {
      const c = r.keys.filter(k => n.keys.includes(k)).length;
      return (c >= 2 || (c >= 1 && Math.min(r.keys.length, n.keys.length) === 1)) && (r.topic === n.topic || [r.topic, n.topic].includes('glasine') || [r.topic, n.topic].includes('utakmice'));
    });
    if (twin) {
      if (!twin.also.some(a => a.id === n.id)) {
        const fresh = twin.source !== n.s.name && !twin.also.some(a => a.source === n.s.name);
        twin.also.push({ id: n.id, source: n.s.name, url: n.url }); if (fresh) twin.score++;
        await q('update barca.news set also=$2, score=$3 where id=$1', [twin.id, JSON.stringify(twin.also), twin.score]);
      }
      continue;
    }
    if (n.score < 3) continue;
    const row = { id: n.id, source: n.s.name, topic: n.topic, score: n.score, keys: n.keys, also: [], official: !!n.s.official };
    await q(`insert into barca.news(id,source,official,topic,score,title,descr,url,img,keys,lang,at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) on conflict do nothing`,
      [n.id, n.s.name, !!n.s.official, n.topic, n.score, n.title, (n.descr || '').slice(0, 600), n.url, n.img || '', JSON.stringify(n.keys), n.s.lang, n.at]);
    recent.push(row); added.push(row);
  }
  await setKv('newsHealth', { at: new Date().toISOString(), health });
  await q(`delete from barca.news where at < now() - interval '45 days'`);
  return added.length;
}

// ---- Prevod (MyMemory, besplatno; uz e-mail je dnevni limit deset puta veći)
const short = (s, n) => { if (s.length <= n) return s; const c = s.slice(0, n); const p = Math.max(c.lastIndexOf('. '), c.lastIndexOf('? '), c.lastIndexOf('! ')); return p > 60 ? c.slice(0, p + 1) : c.slice(0, c.lastIndexOf(' ')) + '…'; };
const FIX = [[/\bBarselon(a|e|i|u|om|o)\b/g, 'Barcelon$1'], [/\bBarca\b/g, 'Barça'], [/\bBarsa\b/g, 'Barça'], [/\bKamp Nou\b/g, 'Camp Nou'], [/\bGarsij(a|e|i|u|om)\b/g, 'Garcíj$1'], [/\bFlik(a|u|om|ov\w*)?\b/g, 'Flick$1'], [/\bRafinj(a|e|i|u|om)\b/g, 'Raphinh$1'], [/\bJamal(a|u|om|ov\w*)?\b/g, 'Yamal$1'], [/\bKunde(a|u|om)?\b/g, 'Koundé$1'], [/\bKubarsi(ja|ju|jem)?\b/g, 'Cubarsí$1'], [/^\s*["“](.*)["”]\s*$/, '$1'], [/\s+([,.!?:;])/g, '$1'], [/(\d): (\d)/g, '$1:$2']];
export async function translate(s, lang, email) {
  if (!s) return '';
  const u = new URL('https://api.mymemory.translated.net/get');
  u.searchParams.set('q', s); u.searchParams.set('langpair', `${lang}|bs`); if (email) u.searchParams.set('de', email);
  const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
  const d = await r.json();
  const t = d.responseData?.translatedText;
  if (Number(d.responseStatus) !== 200 || !t || /MYMEMORY WARNING|QUERY LENGTH/i.test(t)) throw Object.assign(new Error('limit prevoda'), { quota: true });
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
export async function translatePending(limit = 6) {
  const pause = await kv('trPause'); if (pause && new Date(pause.until) > new Date()) return 0;
  const email = (await kv('settings'))?.email || '';
  const rows = await q(`select id,title,descr,lang from barca.news where title_bs is null and at > now() - interval '4 days' order by official desc, score desc, at desc limit $1`, [limit]);
  let n = 0;
  for (const r of rows) {
    try {
      const t = await translate(short(r.title, 200), r.lang, email);
      const d = r.descr && r.descr !== r.title ? await translate(short(r.descr, 230), r.lang, email) : '';
      await q('update barca.news set title_bs=$2, descr_bs=$3 where id=$1', [r.id, t, d]); n++;
    } catch (e) { if (e.quota) { await setKv('trPause', { until: new Date(Date.now() + 36e5).toISOString() }); } break; }
  }
  return n;
}
export async function listNews(limit = 60) {
  // najviše 10 najbitnijih dnevno
  return q(`select id,source,official,topic,score,coalesce(title_bs,title) as title,coalesce(descr_bs,case when title_bs is null then descr end,'') as descr,title_bs is not null as tr,url,img,at,
      (select coalesce(jsonb_agg(distinct a->>'source'),'[]') from jsonb_array_elements(also) a where a->>'source'<>n.source) as also
    from (select *, row_number() over (partition by date_trunc('day',at at time zone 'Europe/Sarajevo') order by score desc, official desc, at desc) as rn, row_number() over (partition by topic, date_trunc('day',at at time zone 'Europe/Sarajevo') order by score desc, official desc, at desc) as tn from barca.news) n
    where rn<=10 and (topic<>'utakmice' or tn<=3) order by at desc limit $1`, [limit]);
}
export async function newsToPush() {
  const today = await one(`select count(*)::int as n from barca.news where pushed and created > now() - interval '24 hours'`);
  if (today.n >= 4) return null;
  return one(`select id,coalesce(title_bs,title) as title,source,topic,url from barca.news where not pushed and title_bs is not null and score>=6 and topic<>'utakmice' and at > now() - interval '12 hours' and created > now() - interval '3 hours' order by score desc limit 1`);
}
