import manifest from './manifest.js';
import { q, one, kv, setKv, ensureCron, token } from './db.js';
import * as espn from './espn.js';
import { clean, score, lockTimes, QUICK, POINTS, LINEUP_LOCK_MIN } from './game.js';
import { tick, refreshSchedule, current, nextMatch, bumpRev, settle, now } from './tick.js';
import { listNews, probaNews } from './news.js';
import { enqueue, flush } from './push.js';
import { fetchArticle, chunks } from './article.js';
import { translate } from '../public/tr.js';

const bad = (m, s = 400) => Object.assign(new Error(m), { status: s });
const HEX = /^#[0-9a-f]{6}$/i;
function profile(b) {
  const name = String(b.name || '').trim().slice(0, 14); const number = Math.trunc(Number(b.number));
  if (name.length < 2) throw bad('Upiši ime'); if (!(number >= 1 && number <= 99)) throw bad('Broj je od 1 do 99');
  const k = b.kit || {}; if (k.p === 'barca' && ['home', 'away', 'third', 'fourth'].includes(k.t)) return { name, number, kit: { p: 'barca', t: k.t } };
  if (!HEX.test(k.a) || !HEX.test(k.b)) throw bad('Izaberi boje dresa');
  return { name, number, kit: { a: k.a, b: k.b, p: ['stripes', 'plain', 'half', 'sash', 'hoops'].includes(k.p) ? k.p : 'stripes' } };
}
const pub = p => p && { id: p.id, name: p.name, number: p.number, kit: p.kit, online: p.last_seen && Date.now() - new Date(p.last_seen) < 60000, seen: Number(p.seen) };

const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
function audio(b) { // glasovna poruka: MP3 iz aplikacije, najviše 3 minute
  if (!b.audio) return null; if (typeof b.audio !== 'string' || b.audio.length > 1.6e6) throw bad('Snimak je predug');
  const buf = Buffer.from(b.audio, 'base64'), dur = Number(b.dur);
  if (buf.length < 200 || !(buf.subarray(0, 3).toString() === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0))) throw bad('Snimak nije ispravan');
  if (!(dur >= 0.3 && dur <= 182)) throw bad('Snimak je prekratak ili predug');
  const peaks = (Array.isArray(b.peaks) ? b.peaks : []).slice(0, 48).map(x => Math.max(0, Math.min(9, Math.round(Number(x) || 0))));
  return { buf, dur: Math.round(dur * 10) / 10, peaks };
}
async function messages(after = 0, limit = 80) {
  return (await q(`select * from (select id,player,kind,body,reacts,at from barca.msgs where id>$1 order by id desc limit $2) x order by id`, [after, limit])).map(m => ({ ...m, id: Number(m.id) }));
}
async function match(id) {
  const c = await kv(`m:${id}`); if (c && c.state !== 'pre') return c;
  const m = await espn.match(id); if (m.state === 'post') await setKv(`m:${id}`, m); return m;
}
function hide(pred, m, mine) { // tuđa prognoza je skrivena dok se ne zaključa
  if (!pred) return null;
  const d = { ...pred.data }; const t = now(); const l = lockTimes(m.date);
  if (!mine) {
    if (t < l.xi) return { sent: true };
    if (t < l.all) return { sent: true, data: { formation: d.formation, slots: d.slots, xi: d.xi } };
  }
  return { sent: true, data: d, points: pred.points, motm: pred.motm, at: pred.at };
}

async function state(me) {
  const [sched, players, squad, tables, news, msgs, settings, rev, invite] = await Promise.all([
    refreshSchedule(), q('select * from barca.players order by id'), kv('squad'), kv('tables'), listNews(), messages(), kv('settings'), kv('rev'), kv('invite')]);
  const cur = current(sched); const nm = nextMatch(sched);
  const last = [...sched].reverse().find(m => m.state === 'post');
  const focus = cur || nm || last;
  let live = focus ? await kv(`m:${focus.id}`) : null;
  const lastFull = last ? await match(last.id).catch(() => null) : null;
  const preds = await q('select * from barca.preds order by at');
  const byId = new Map(sched.map(m => [m.id, m]));
  const duel = { total: {}, wins: {}, month: {}, history: [], jokers: {} };
  for (const p of players) { duel.total[p.id] = 0; duel.wins[p.id] = 0; duel.month[p.id] = 0; duel.jokers[p.id] = []; }
  const mon = d => new Date(d).toLocaleDateString('sv', { timeZone: 'Europe/Sarajevo' }).slice(0, 7);
  const thisMon = mon(now()); const games = new Map();
  for (const p of preds) {
    const m = byId.get(p.match_id); if (!m || duel.total[p.player] === undefined) continue;
    if (p.data.joker) duel.jokers[p.player].push({ match: m.id, month: mon(m.date) });
    if (!p.points) continue;
    duel.total[p.player] += p.points.total; if (mon(m.date) === thisMon) duel.month[p.player] += p.points.total;
    if (!games.has(m.id)) games.set(m.id, { match: m, pts: {}, preds: {} });
    games.get(m.id).pts[p.player] = p.points.total; games.get(m.id).preds[p.player] = { ...p.data, points: p.points, motm: p.motm };
  }
  for (const g of games.values()) { const [a, b] = [g.pts[1] ?? 0, g.pts[2] ?? 0]; if (a !== b && duel.wins[a > b ? 1 : 2] !== undefined) duel.wins[a > b ? 1 : 2]++; }
  duel.history = [...games.values()].sort((a, b) => b.match.date.localeCompare(a.match.date));
  const target = cur && cur.state !== 'post' ? cur : nm;
  if (target) {
    const l = lockTimes(target.date);
    duel.next = { match: target, lockXi: l.xi, lockAll: l.all, preds: {} };
    for (const p of players) duel.next.preds[p.id] = hide(preds.find(x => x.match_id === target.id && x.player === p.id), target, p.id === me.id);
  }
  duel.stake = (await kv('stake')) || null; duel.motm = last ? Object.fromEntries(preds.filter(p => p.match_id === last.id).map(p => [p.player, p.motm])) : {};
  return { now: now(), rev, me: { ...pub(me), prefs: me.prefs }, players: players.map(pub), invite: players.length < 2 ? invite : null, schedule: sched, focus: focus?.id, live, last: lastFull,
    squad: squad || [], tables: tables || {}, news, msgs, duel, rules: { POINTS, QUICK, LINEUP_LOCK_MIN }, email: settings?.email || '', vapid: (await kv('vapid')).publicKey };
}

const routes = {
  'GET manifest': async ({ query }) => {
    const m = { ...manifest };
    if (/^[\w-]{20,60}$/.test(query.k || '')) m.start_url = `/?ulaz=${query.k}`;
    return m;
  },
  'GET hello': async () => { try { return { players: (await one('select count(*)::int as n from barca.players')).n }; } catch (e) { if (e.code === 'NO_DB') return { players: 0, proba: true }; throw e; } },
  // Probni način: javni sportski podaci, bez baze i bez prijave
  'GET proba': async ({ cache }) => {
    const [schedule, squad, liga, ucl, cups] = await Promise.all([espn.schedule(), espn.squad(), espn.table('esp.1').catch(() => []), espn.table('uefa.champions').catch(() => []), espn.cups().catch(() => [])]);
    const l = [...schedule].reverse().find(m => m.state === 'post'); cache(300);
    return { schedule, squad, tables: { liga, ucl, cups }, last: l ? await espn.match(l.id) : null, rules: { POINTS, QUICK, LINEUP_LOCK_MIN } };
  },
  'GET probanews': async ({ cache }) => { const r = await probaNews(); cache(r.full ? 10800 : 900); return r; },
  'GET probamatch': async ({ query, cache }) => { if (!/^\d{5,12}$/.test(query.id || '')) throw bad('Nema te utakmice', 404); const m = await espn.match(query.id); if (![m.home.id, m.away.id].includes(espn.BARCA)) throw bad('Nema te utakmice', 404); cache(m.state === 'post' ? 3600 : 20); return m; },
  'POST probascore': async ({ body }) => { if (!/^\d{5,12}$/.test(body.match || '') || !Array.isArray(body.data)) throw bad('Neispravna prognoza'); const [m, sq] = await Promise.all([espn.match(body.match), espn.squad()]); if (m.state !== 'post') throw bad('Utakmica još nije gotova'); const ids = new Set(sq.map(p => p.id)); return body.data.slice(0, 2).map(d => score(clean({ ...d, xi: d.slots || d.xi }, ids), m)); },
  'POST join': async ({ body, host }) => {
    const n = (await one('select count(*)::int as n from barca.players')).n; const p = profile(body);
    if (n >= 2) throw bad('Ova aplikacija već ima dva igrača', 403);
    if (n === 1 && body.invite !== (await kv('invite'))) throw bad('Treba ti pozivni link', 403);
    const t = token();
    const r = await one('insert into barca.players(id,name,number,kit,token) values($1,$2,$3,$4,$5) returning *', [n + 1, p.name, p.number, JSON.stringify(p.kit), t]);
    if (n === 1) { await sys2('info', { text: `${p.name} ulazi na teren s brojem ${p.number}` }); await setKv('invite', token(12)); await enqueue(1, { title: `${p.name} je ušao u aplikaciju`, body: `Nosi broj ${p.number}`, tag: 'join', url: '/#duel', kind: 'duel' }); await flush(); }
    await bumpRev(); await ensureCron(host).catch(() => {});
    return { key: t, id: r.id };
  },
  'GET state': async ({ me }) => state(me),
  'GET poll': async ({ me, query }) => {
    const after = Number(query.after) || 0;
    const [rev, msgs, reacts, other] = await Promise.all([kv('rev'), messages(after, 60),
      q(`select id,reacts from barca.msgs where id>$1 and id<=$2`, [after - 60, after]), one('select * from barca.players where id<>$1', [me.id])]);
    return { rev, msgs, reacts: Object.fromEntries(reacts.map(r => [r.id, r.reacts])), other: pub(other) };
  },
  'GET match': async ({ query }) => { const s = await refreshSchedule(); if (!s.some(m => m.id === query.id)) throw bad('Nema te utakmice', 404); return match(query.id); },
  'POST msg': async ({ me, body }) => {
    const t = String(body.text || '').trim().slice(0, 1000); const link = body.link; const au = audio(body);
    if (!t && !link && !au) throw bad('Prazna poruka');
    const b = { text: au ? '' : t }; if (au) { const r = await one('insert into barca.audio(player,mime,data,dur) values($1,$2,$3,$4) returning id', [me.id, 'audio/mpeg', au.buf, au.dur]); b.audio = { id: Number(r.id), dur: au.dur, peaks: au.peaks }; } else if (link && /^https?:\/\//.test(link.url || '')) b.link = { url: String(link.url).slice(0, 600), title: String(link.title || '').slice(0, 200), source: String(link.source || '').slice(0, 60) };
    const r = await one(`insert into barca.msgs(player,kind,body) values($1,'text',$2) returning id,player,kind,body,reacts,at`, [me.id, JSON.stringify(b)]);
    await q('update barca.players set seen=$2 where id=$1', [me.id, r.id]);
    const o = await one('select id from barca.players where id<>$1', [me.id]);
    if (o) { await enqueue(o.id, { title: me.name, body: au ? `🎤 Glasovna poruka, ${mmss(au.dur)}` : t || b.link.title || 'Poslao je link', tag: 'chat', url: '/#chat', kind: 'chat', mid: Number(r.id) }); await flush(); }
    return { ...r, id: Number(r.id) };
  },
  'GET audio': async ({ query }) => { const r = await one('select mime,data from barca.audio where id=$1', [Number(query.id) || 0]); if (!r) throw bad('Nema snimka', 404); return { __bin: r.data, type: r.mime }; },
  // Cijeli članak preveden. Prevod se pamti, pa drugi igrač ne troši limit; što server ne stigne, prevede telefon.
  'GET article': async ({ query }) => {
    const n = await one('select id,url,lang,title,title_bs,source,at from barca.news where id=$1', [String(query.id || '')]); if (!n) throw bad('Nema te vijesti', 404);
    const ck = `art:${n.id}`, old = await kv(ck); if (old?.done) return old;
    let a = old; if (!a) { const x = await fetchArticle(n.url); a = { id: n.id, lang: n.lang, cut: x.cut, paras: x.paras.map(p => (p.h ? { h: true, o: p.h } : { o: p })) }; }
    if (n.lang !== 'bs') {
      const email = (await kv('settings'))?.email, end = Date.now() + 20000; let stop = !!(await kv('trPause'));
      const todo = a.paras.filter(p => !p.t); let i = 0;
      await Promise.all([0, 1, 2].map(async () => { while (!stop && i < todo.length && Date.now() < end) { const p = todo[i++];
        try { p.t = (await Promise.all(chunks(p.o).map(c => translate(c, n.lang, email)))).join(' '); } catch (e) { if (e.quota) stop = true; } } }));
    } else a.paras.forEach(p => { p.t = p.o; });
    a.done = a.paras.every(p => p.t); await setKv(ck, a); return a;
  },
  'POST react': async ({ me, body }) => {
    const e = ['🔥', '👏', '😂', '😡', '💙', '❤️'].includes(body.e) ? body.e : null;
    const r = await one(`update barca.msgs set reacts = case when $3::text is null or reacts->>$2::text = $3 then reacts - $2::text else reacts || jsonb_build_object($2::text,$3::text) end where id=$1 returning reacts`, [Number(body.id), String(me.id), e]);
    return r || {};
  },
  'POST seen': async ({ me, body }) => { await q('update barca.players set seen=greatest(seen,$2) where id=$1', [me.id, Number(body.id) || 0]); return {}; },
  'POST pred': async ({ me, body }) => {
    const sched = await refreshSchedule(); const m = sched.find(x => x.id === String(body.match)); if (!m) throw bad('Nema te utakmice', 404);
    const l = lockTimes(m.date), t = now(); if (t >= l.all) throw bad('Prognoza je zaključana');
    const sq = new Set(((await kv('squad')) || []).map(p => p.id));
    let d; try { d = clean(body, sq); } catch (e) { throw bad(e.message); }
    const old = (await one('select data from barca.preds where match_id=$1 and player=$2', [m.id, me.id]))?.data;
    const frozen = t >= l.xi || !!(await one(`select 1 from barca.events where match_id=$1 and key='xi'`, [m.id])); // kad izađe zvanični sastav, tvoj se više ne mijenja
    if (frozen) { delete d.slots; delete d.xi; delete d.formation; if (old?.xi) Object.assign(d, { slots: old.slots, xi: old.xi, formation: old.formation }); }
    if (d.joker) { const mon = x => new Date(x).toLocaleDateString('sv', { timeZone: 'Europe/Sarajevo' }).slice(0, 7);
      const used = (await q(`select match_id from barca.preds where player=$1 and (data->>'joker')::boolean and match_id<>$2`, [me.id, m.id])).map(r => sched.find(x => x.id === r.match_id)).filter(Boolean);
      if (used.some(x => mon(x.date) === mon(m.date))) throw bad('Džoker za ovaj mjesec je već potrošen'); }
    await q(`insert into barca.preds(match_id,player,data) values($1,$2,$3) on conflict(match_id,player) do update set data=excluded.data, at=now()`, [m.id, me.id, JSON.stringify(d)]);
    if (!old) { await sys2('info', { text: `${me.name} je poslao prognozu` }); const o = await one('select id from barca.players where id<>$1', [me.id]);
      if (o) { await enqueue(o.id, { title: `${me.name} je poslao prognozu`, body: 'Sad je red na tebe.', tag: 'pred', url: '/#duel', kind: 'duel' }); await flush(); } }
    await bumpRev(); return { ok: true };
  },
  'POST motm': async ({ me, body }) => {
    const sq = ((await kv('squad')) || []).find(p => p.id === String(body.player)); if (!sq) throw bad('Nepoznat igrač');
    await q(`insert into barca.preds(match_id,player,data,motm) values($1,$2,'{}',$3) on conflict(match_id,player) do update set motm=excluded.motm`, [String(body.match), me.id, sq.id]);
    await bumpRev(); return { ok: true };
  },
  'POST stake': async ({ me, body }) => { const t = String(body.text || '').trim().slice(0, 80); await setKv('stake', t ? { text: t, by: me.id } : null); if (t) await sys2('info', { text: `Ulog mjeseca: ${t}` }); await bumpRev(); return { ok: true }; },
  'POST profile': async ({ me, body }) => { const p = profile(body); await q('update barca.players set name=$2,number=$3,kit=$4 where id=$1', [me.id, p.name, p.number, JSON.stringify(p.kit)]); await bumpRev(); return { ok: true }; },
  'POST prefs': async ({ me, body }) => {
    const p = { ...me.prefs }; for (const k of ['match', 'news', 'spoiler']) if (typeof body[k] === 'boolean') p[k] = body[k];
    if ([0, 30, 60, 120, 180].includes(body.delay)) p.delay = body.delay;
    await q('update barca.players set prefs=$2 where id=$1', [me.id, JSON.stringify(p)]);
    if (typeof body.email === 'string') { const e = body.email.trim(); if (e && !/^[^\s@]+@[^\s@]+\.\w+$/.test(e)) throw bad('E-mail nije ispravan'); await setKv('settings', { email: e }); await q(`delete from barca.kv where key='trPause'`); }
    return { prefs: p };
  },
  'POST sub': async ({ me, body }) => { if (!/^https:\/\//.test(body.sub?.endpoint || '')) throw bad('Pretplata nije ispravna'); await q('insert into barca.subs(endpoint,player,sub) values($1,$2,$3) on conflict(endpoint) do update set player=excluded.player, sub=excluded.sub', [body.sub.endpoint, me.id, JSON.stringify(body.sub)]); return { ok: true }; },
  'POST unsub': async ({ body }) => { await q('delete from barca.subs where endpoint=$1', [String(body.endpoint)]); return { ok: true }; },
  'POST testpush': async ({ me }) => { await enqueue(me.id, { title: 'Barcelona', body: 'Notifikacije rade. Visca Barça!', tag: 'test', url: '/', kind: 'test' }); return { sent: await flush() }; },
  'GET health': async ({ host }) => ({ cron: await ensureCron(host), next: await kv('next'), news: await kv('newsHealth'), tr: await kv('trPause'), subs: (await one('select count(*)::int as n from barca.subs')).n }),
};
const sys2 = (k, b) => q('insert into barca.msgs(player,kind,body) values(null,$1,$2)', [k, JSON.stringify(b)]);

export async function handle({ method, path, query, body, headers, host, later, cache = () => {} }) {
  if (path === 'tick') { if (method !== 'POST' || headers['x-tick'] !== (await kv('tickSecret'))) throw bad('Ne može', 403); return tick(); }
  const r = routes[`${method} ${path}`]; if (!r) throw bad('Nepoznata adresa', 404);
  let me = null;
  if (!['hello', 'join', 'manifest', 'proba', 'probanews', 'probamatch', 'probascore'].includes(path)) {
    const key = headers['x-key'] || (headers.cookie || '').match(/(?:^|;\s*)kljuc=([\w-]+)/)?.[1]; me = key && (await one('select * from barca.players where token=$1', [key]));
    if (!me) throw bad('Nisi prijavljen', 401);
    if (!me.last_seen || Date.now() - new Date(me.last_seen) > 20000) await q('update barca.players set last_seen=now() where id=$1', [me.id]);
  }
  const out = await r({ me, query, body: body || {}, host, cache });
  // Ako budilnik u bazi ne radi, aplikacija sama gura posao dok je neko koristi.
  if (['state', 'poll'].includes(path)) { const n = await kv('next'); if (n && Date.now() > Date.parse(n.at) + (path === 'state' ? 0 : 3000)) later(tick().catch(e => console.error('tick', e.message))); if (path === 'state') later(ensureCron(host).catch(() => {})); }
  return out;
}
