// Vijesti: zvanični kanali kluba + veliki mediji. Prolazi samo bitno, sve se prevodi na bosanski.
import crypto from 'node:crypto';
import { text, dec, short, translate, keepNumbers } from '../public/tr.js';
export { text, keepNumbers };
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
  // Novinari za transfere. Fabrizio Romano: YouTube i njegov newsletter Daily Briefing (samo njegovi tekstovi o Barceloni).
  // Gerard Romero (Jijantes): YouTube, samo emisije o tržištu.
  { id: 'romanotv', name: 'Fabrizio Romano', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCX1em-uaFMS02Rrk_Bowyng', type: 'yt', lang: 'en', filter: true, insider: true, all: true },
  { id: 'romano', name: 'Fabrizio Romano, Daily Briefing', url: 'https://thedailybriefing.io/feed', type: 'rss', lang: 'en', filter: true, deep: true, insider: true, author: /^the daily briefing$/i },
  { id: 'romero', name: 'Gerard Romero, Jijantes', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC0Cbaofl1u2ZSCUjZ9yy-wg', type: 'yt', lang: 'es', insider: true, all: true, market: true },
  // Katalonski mediji koji prate samo Barcelonu iz blizine (RAC1 je radio s kojeg je došao i Gerard Romero)
  { id: 'rac1', name: 'RAC1', url: 'https://www.rac1.cat/rss/esports', type: 'rss', lang: 'ca' },
  { id: 'ara', name: 'Ara', url: 'https://www.ara.cat/rss/esports/barca/', type: 'rss', lang: 'ca', deep: true },
  { id: 'as', name: 'AS', url: 'https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/subsection/primera/', type: 'rss', lang: 'es', filter: true },
];
const tag = (x, n) => x.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'))?.[1];

export function parseRss(xml, s) {
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/g) || []).map(x => ({
    title: text(tag(x, 'title')), descr: text(tag(x, 'description')), url: text(tag(x, 'link')) || text(tag(x, 'guid')),
    by: text(tag(x, 'dc:creator')), at: new Date(text(tag(x, 'pubDate'))), img: dec(x.match(/<(?:enclosure|media:content|media:thumbnail)[^>]*url="([^"]+)"/)?.[1] || '') }));
}
export function parseYt(xml, s = {}) {
  return (xml.match(/<entry>[\s\S]*?<\/entry>/g) || []).map(x => ({
    title: text(tag(x, 'title')), descr: '', url: x.match(/<link rel="alternate" href="([^"]+)"/)?.[1], at: new Date(tag(x, 'published')),
    img: x.match(/<media:thumbnail url="([^"]+)"/)?.[1] || '', video: true }))
    
    .filter(v => !/#shorts/i.test(v.title) && !/\/shorts\//.test(v.url || '') && (s.all || /\d+\s?(vs|-|–)\s?\d+|highlights|press conference|official|announce|welcome|presentation|new signing|camp nou works/i.test(v.title) && !/live/i.test(v.title)));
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
const parseEspn = d => (d.articles || []).filter(a => a.type !== 'Media').map(a => ({ title: a.headline, descr: a.description || '', by: a.byline || '', url: a.links?.web?.href, at: new Date(a.published), img: a.images?.[0]?.url || '' }));

const BARCA_RE = /\bbar[cç]a\b|barcelona|barcelonis(ta|me|mo)|blaugrana|azulgrana|\bcul[eé]s?(?![a-z])|\bflick\b|camp nou|espai bar|laporta|\bdeco\b|la masia|ciutat esportiva|joan gamper/i;
// Drugi klubovi: ako je naslov o njima, a ne spominje Barcelonu, vijest ne ulazi ni kad je Barcelona tek u opisu
const OTHER = /real madrid|madridista|atl[eé]tico|atleti\b|arsenal|chelsea|liverpool|manchester|man (utd|united|city)|tottenham|newcastle|bayern|dortmund|\bpsg\b|juventus|\binter\b|\bmilan\b|napoli|sevilla|valencia|betis|villarreal|athletic|real sociedad|girona|espanyol|celta|osasuna|mallorca|getafe|rayo|alav[eé]s|levante|oviedo|elche|europa\b|selecci[oó]|england|spain national/i;
const DROP = /\bpatri\b|guijarro|alexia|putellas|aitana|bonmat|pajor|\bpina\b|graham hansen|salma|pere romeu|cata coll|ona batlle|\bmapi\b|femen[ií]|\bwomen|\bliga f\b|basket|b[aá]squet|handball|balonmano|futsal|f[uú]tbol sala|hockey|e-?sports|valorant|juvenil|barça atl[eè]tic|under-?\d\d|\bu1\d\b|quiz|podcast|when and where|where to watch|how to watch|d[oó]nde ver|horario|a qu[eé] hora|en directo|ver en (tv|vivo)|apuestas|betting|\bodds\b|gallery|galer[ií]a|wallpaper|ticket|entradas|merch|summer camp|academy|photos|crossword|fantasy|hydration|partner(ship)?\b|patrocin|porra|encuesta|v[ií]deo:|loter[ií]a|navidad|christmas|^preview|^previa|copa de la reina|palau blaugrana|eurolli?ga|euroleague|\bacb\b|wanapix|f[uú]tbol sala|femen[ií]/i;
const TOPICS = [
  ['stadion', 5, /camp nou (works?|licen|reopen|capacity|stand|roof|phase)|espai bar|stadium|(tercera|third) (grader|tier|grad)|aforo|licencia|obras|\broof\b|cubierta|lloyd|limak|grader[ií]a|remodelaci/i],
  ['transferi', 4, /\bsign(s|ed|ing)?\b|transfer|fichaj|\bficha(r|do|n)?\b|renov|renew|contract|contrato|\bloan|cedid|cesi[oó]n|clause|cl[aá]usula|\bbid\b|release|new deal|deal (to|with|for)|traspas|salida|mercado|window|free agent|fitxatge|fitxa(r|t)?\b|renovaci[oó]|contracte|cessi[oó]|traspàs|mercat|cl[aà]usula|sortida/i],
  ['povrede', 4, /injur|lesi[oó]n|lesionad|\bbaja\b|recover|fractur|broken|hamstring|surgery|operad|sidelined|return from|back after|medical (report|update|statement)|parte m[eé]dico|alta m[eé]dica|are available|sancionad|suspen(ded|sion)|(match|game|touchline) ban|lesi[oó]|lesionat|baixa\b|trencat|operat|m[aà]scara/i],
  ['klub', 3, /laporta|president|board|statement|comunicado|fiscal|querell|junta|assemblea|judici|financ|fair play|uefa|sanction|sanci[oó]n|assembly|asamblea|budget|deco\b|sporting director|court|juez|tribunal/i],
  ['utakmice', 3, /flick|lineup|line-up|squad|convocatoria|preview|previa|\d\s?[-–]\s?\d|\bwin\b|victor|draw(n)?\b|sorteo|victoria|remontada|champions|copa|laliga|la liga|cl[aá]sico|record/i],
];
// Kod novinara za transfere prolaze samo transferi; njihovi naslovi znaju biti samo imena igrača
const MARKET = /here we go|move|truth|swap|bomba|dream|sue[nñ]o|futuro|future|leave|marcha|se va|llega|venta|vender|sell|precio|mill[oó]n|€|\bdeal\b|\bbid\b|offer|oferta|negoci|interest|inter[eé]s|target|objetivo|mercado|january|enero|summer|verano|agent|agente|exit|salida|fichaje|ficha|renueva|renovaci|contract|contrato|loan|cesi[oó]n|clause|cl[aá]usula|sign|transfer|traspaso|quiere (salir|venir|jugar)|wants? to (leave|join)|talks|conversaciones|acuerdo|agree/i;
let SQUAD = null; // prezimena igrača Barcelone, da se prepozna i naslov bez riječi "Barcelona"
const CSUR = /^(garcia|martin|fernandez|lopez|rodriguez|gonzalez|sanchez|perez|gomez|jesus|ruiz|diaz|torres|alvarez|moreno|romero|navarro|silva|santos|costa|souza|oliveira|junior)$/i;
export const setSquad = list => { const w = (list || []).map(p => { const n = String(p.name || '').normalize('NFD').replace(/\p{M}/gu, '').trim(), last = n.split(' ').pop(); return CSUR.test(last) ? n.replace(/[.*+?^${}()|[\]\\]/g, '') : last; }).filter(x => x.length >= 4); SQUAD = w.length ? new RegExp(`\\b(${w.join('|')})\\b`, 'i') : null; };
const aboutBarca = t => BARCA_RE.test(t) || !!SQUAD?.test(t.normalize('NFD').replace(/\p{M}/gu, ''));
// Najpouzdaniji novinari za Barcelonu (po vodiču Barça Universal) i oznake koje nisu imena
export const TIER1 = /marsden|llorens|fernando polo|helena cond|sique rodr|marcelo bechler|alfredo mart[ií]nez|ver[oó]nica brunati|mar[cç]al llorente|gerard romero|fabrizio romano/i;
const NOT_NAME = /redac|news|services|staff|agenc|mundo deportivo|\bespn\b|^pa$|\befe\b|europa press|daily briefing|reuters|^ap$|sport$/i;
export const byline = b => { b = text(String(b || '')).replace(/^by\s+/i, '').split(/,| and | y | i /)[0].trim(); return b && b.length < 40 && !NOT_NAME.test(b) ? b : ''; };
const RUMOR = /interes|\btarget|\bwant|linked|sondea|objetivo|rumou?r|could|podr[ií]a|eyeing|monitor|consider|keen|sue[nñ]a|quiere|negocia|pretend|report/i;
const STRONG = /official|oficial|confirm|agree|acuerdo|here we go|announce|anuncia|cierra|complete|unveil|breaking|[uú]ltima hora/i;

export function rate(n, s) {
  const t = `${n.title} ${n.descr || ''}`;
  if (DROP.test(n.title) || /femen|basket|b[aà]squet|handbol|futsal|futbol-sala|balonmano|hoquei|hockey|juvenil/i.test(n.url || '')) return null;
  if (s.author && !s.author.test(n.by || '')) return null;
  // Samo Barcelona: svaki izvor osim zvaničnog sajta kluba mora u naslovu imati Barcelonu ili njenog igrača/trenera
  if (!s.official && !aboutBarca(n.title) && !(s.deep && !OTHER.test(n.title) && aboutBarca(n.descr || ''))) return null;
  if (s.insider) { if (s.market && !MARKET.test(n.title)) return null; const strong = STRONG.test(n.title), hwg = /here we go/i.test(n.title); return { topic: strong ? 'transferi' : 'glasine', score: 4 + (strong ? 1 : -1) + 1 + (hwg ? 3 : 0) }; }
  let topic = TOPICS.find(([, , re]) => re.test(n.title)) || (s.official && TOPICS.find(([, , re]) => re.test(t)));
  let [name, sc] = topic || ['klub', s.official ? 0 : 3]; // vijest o Barceloni bez posebne teme ide pod Klub
  if (s.official) sc += 2;
  if (TIER1.test(n.by || '')) sc += 1; // provjereni novinari (Marsden, Llorens, Polo...)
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
  const items = s.type === 'espn' ? parseEspn(await r.json()) : s.type === 'fcb' ? parseFcb(await r.text()) : s.type === 'yt' ? parseYt(await r.text(), s) : parseRss(await r.text(), s);
  return items.filter(n => n.title && /^https?:\/\//.test(n.url || '') && n.at instanceof Date && !isNaN(n.at)).slice(0, 40);
}

async function gather() {
  const health = {}; const now = Date.now(); try { setSquad(await kv('squad')); } catch {}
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
  return { cand, health };
}
const twinOf = (n, recent) => recent.find(r => r.also.some(a => a.id === n.id)) || recent.find(r => {
  const c = r.keys.filter(k => n.keys.includes(k)).length;
  return (c >= 2 || (c >= 1 && Math.min(r.keys.length, n.keys.length) === 1)) && (r.topic === n.topic || [r.topic, n.topic].every(t => t === 'glasine' || t === 'transferi') || ([r.topic, n.topic].includes('utakmice') && !(r.topic === 'glasine' || n.topic === 'glasine')));
});
export async function refreshNews() {
  const { cand, health } = await gather();
  const recent = await q(`select id,source,topic,score,keys,also,official from barca.news where at > now() - interval '3 days'`);
  const added = [];
  for (const n of cand) {
    if (recent.some(r => r.id === n.id)) continue;
    const twin = twinOf(n, recent);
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
    await q(`insert into barca.news(id,source,official,topic,score,title,descr,url,img,keys,lang,at,by) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) on conflict do nothing`,
      [n.id, n.s.name, !!n.s.official, n.topic, n.score, n.title, (n.descr || '').slice(0, 600), n.url, n.img || '', JSON.stringify(n.keys), n.s.lang, n.at, byline(n.by) || null]);
    recent.push(row); added.push(row);
  }
  await setKv('newsHealth', { at: new Date().toISOString(), health });
  await cleanNews();
  return added.length;
}
// Brisanje: tema s puno vijesti (više od 40 u sedmici) čuva 7 dana, rijetke teme 30 dana. Uz vijest ide i njen sačuvani prevod.
export async function cleanNews() {
  const busy = (await q(`select topic from barca.news where at > now() - interval '7 days' group by topic having count(*) > 40`)).map(r => r.topic);
  const del = await q(`delete from barca.news where at < now() - interval '30 days' or (topic = any($1) and at < now() - interval '7 days') returning id`, [busy]);
  if (del.length) await q(`delete from barca.kv where key = any($1)`, [del.map(r => `art:${r.id}`)]);
  return del.length;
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
export async function listNews(limit = 160) {
  // najviše 10 najbitnijih dnevno
  return q(`select * from (select id,source,official,topic,score,lang,by,coalesce(title_bs,title) as title,case when title_bs is null then descr end as descr0,coalesce(descr_bs,'') as descr,title_bs is not null as tr,url,img,at,
      (select coalesce(jsonb_agg(distinct a->>'source'),'[]') from jsonb_array_elements(also) a where a->>'source'<>n.source) as also,
      row_number() over (partition by case when topic='glasine' then 'transferi' else topic end order by at desc) as tk
    from (select *, row_number() over (partition by date_trunc('day',at at time zone 'Europe/Sarajevo') order by score desc, official desc, at desc) as rn, row_number() over (partition by topic, date_trunc('day',at at time zone 'Europe/Sarajevo') order by score desc, official desc, at desc) as tn from barca.news) n
    where (rn<=15 or (topic in ('transferi','glasine') and tn<=8)) and (topic<>'utakmice' or tn<=3)) x where tk<=30 order by at desc limit $1`, [limit]);
}
export async function newsToPush() {
  const today = await one(`select count(*)::int as n from barca.news where pushed and created > now() - interval '24 hours'`);
  if (today.n >= 4) return null;
  return one(`select id,coalesce(title_bs,title) as title,source,topic,url from barca.news where not pushed and title_bs is not null and score>=6 and topic<>'utakmice' and at > now() - interval '12 hours' and created > now() - interval '3 hours' order by score desc limit 1`);
}

// Za probni način, bez baze: najbitnije iz zadnja tri dana
const trCache = new Map();
export async function probaNews() {
  const { cand, health } = await gather(); const okAll = Object.values(health).every(v => typeof v === 'number'); const list = []; const per = {};
  for (const n of cand) {
    if (list.some(r => r.id === n.id)) continue; const t = twinOf(n, list);
    if (t) { if (t.source !== n.s.name && !t.also.some(a => a.source === n.s.name)) t.also.push({ id: n.id, source: n.s.name }); continue; }
    if (n.score < 3 || (n.topic === 'utakmice' && (per.u = (per.u || 0) + 1) > 4)) continue;
    list.push({ id: n.id, source: n.s.name, official: !!n.s.official, topic: n.topic, score: n.score, keys: n.keys, also: [], src: n.title, descr0: n.descr || '', lang: n.s.lang, url: n.url, img: n.img || '', at: n.at });
  }
  const top = list.sort((a, b) => b.score - a.score || b.at - a.at).slice(0, 12); let stop = false; const end = Date.now() + 12000;
  const tr = async (x, l) => { const k = l + x; if (trCache.has(k)) return trCache.get(k); if (!x) return '';
    for (let i = 0; i < 2 && !stop && Date.now() < end; i++) try { const r = await translate(x, l); trCache.set(k, r); return r; } catch (e) { if (e.quota) stop = true; else await new Promise(r => setTimeout(r, 400)); }
    return null; };
  for (const n of top) n.t = await tr(short(n.src, 200), n.lang); // prvo svi naslovi, pa opisi dok ima vremena
  for (const n of top) n.d = n.descr0 && n.descr0 !== n.src ? await tr(short(n.descr0, 180), n.lang) : '';
  return { full: okAll && top.every(n => n.t), health, news: top.sort((a, b) => b.at - a.at).map(n => ({ id: n.id, source: n.source, official: n.official, topic: n.topic, score: n.score, title: n.t || n.src, descr: n.d || '', tr: !!n.t, lang: n.lang, ...(!n.t && { descr0: short(n.descr0, 230) }), url: n.url, img: n.img, at: n.at, also: n.also.map(a => a.source) })) };
}
