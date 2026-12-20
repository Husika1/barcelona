import { SOURCES, parseRss, parseYt, parseFcb, rate, names, text } from '../lib/news.js';
for (const s of SOURCES) {
  try {
    const r = await fetch(s.url, { headers: { 'user-agent': 'barcelona-app/1.0' } });
    const b = s.type === 'espn' ? await r.json() : await r.text();
    let it = s.type === 'fcb' ? parseFcb(b) : s.type === 'yt' ? parseYt(b) : s.type === 'espn' ? b.articles.map(a => ({ title: a.headline, descr: a.description, at: new Date(a.published), url: 'x' })) : parseRss(b, s);
    const fresh = it.filter(n => Date.now() - n.at < 3 * 864e5);
    console.log(`\n## ${s.name} ${r.status} ukupno ${it.length}, 3 dana ${fresh.length}`);
    for (const n of fresh) { const k = rate(n, s); if (k && k.score >= 3) console.log(`  + ${k.score} ${k.topic.padEnd(9)} ${n.title.slice(0, 105)}`); }
    console.log('  odbačeno:', fresh.filter(n => !(rate(n, s)?.score >= 3)).map(n => n.title.slice(0, 60)).slice(0, 7).join(' | '));
  } catch (e) { console.log(s.name, e.message); }
}
