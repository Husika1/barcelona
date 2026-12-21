// Jedan otkucaj: osvježi raspored, prati utakmicu, dovuci vijesti, pošalji notifikacije.
import { q, one, kv, setKv, kvAge } from './db.js';
import * as espn from './espn.js';
import { refreshNews, translatePending, newsToPush } from './news.js';
import { enqueue, enqueueAll, flush } from './push.js';
import { score, lockTimes } from './game.js';
const MIN = 60000;
const now = () => Date.now() + (globalThis.__clockOffset || 0);
export { now };

export async function bumpRev() { await q(`insert into barca.kv(key,val) values('rev','1') on conflict(key) do update set val=to_jsonb((barca.kv.val::text)::bigint+1), at=now()`); }
export async function sys(kind, body) {
  return one(`insert into barca.msgs(player,kind,body) values(null,$1,$2) returning id`, [kind, JSON.stringify(body)]);
}
export async function refreshSchedule(force) {
  const cur = await kv('schedule');
  if (cur && !force && (await kvAge('schedule')) < 6 * 3600) return cur;
  try {
    const [m, sq, t1, t2, cp] = await Promise.allSettled([espn.schedule(), espn.squad(), espn.table('esp.1'), espn.table('uefa.champions'), espn.cups()]);
    if (m.status !== 'fulfilled') throw m.reason;
    if (sq.status === 'fulfilled' && sq.value.length) await setKv('squad', sq.value);
    const tb = (await kv('tables')) || {};
    if (t1.status === 'fulfilled' && t1.value.length) tb.liga = t1.value;
    if (t2.status === 'fulfilled' && t2.value.length) tb.ucl = t2.value;
    if (cp.status === 'fulfilled' && cp.value.length) tb.cups = cp.value;
    await setKv('tables', tb);
    await setKv('schedule', m.value); await bumpRev();
    return m.value;
  } catch (e) { if (cur) return cur; throw e; }
}
// Utakmica koja traje ili je na redu; nakon kraja ostaje "trenutna" još 3 sata.
export function current(sched, t = now()) {
  return sched.find(m => { const k = Date.parse(m.date); return t > k - 80 * MIN && t < k + 200 * MIN; }) || null;
}
export const nextMatch = (sched, t = now()) => sched.find(m => m.state !== 'post' && Date.parse(m.date) > t - 200 * MIN) || null;

const firstTime = async (mid, key) => (await q('insert into barca.events(match_id,key) values($1,$2) on conflict do nothing returning key', [mid, key])).length > 0;

export async function trackMatch(sm) {
  const prev = await kv(`m:${sm.id}`);
  const m = await espn.match(sm.id);
  await setKv(`m:${sm.id}`, m);
  const t = now();
  const barcaHome = m.home.id === espn.BARCA;
  const vs = `${m.home.name} – ${m.away.name}`;
  const fresh = e => !e.wall || t - Date.parse(e.wall) < 12 * MIN;
  const say = async (key, ok, kind, body, push) => { if (!(await firstTime(m.id, key)) || !ok) return; if (typeof body === 'function') [body, push] = await body(); await sys(kind, { match: m.id, ...body }); if (push) await enqueueAll({ tag: `m${m.id}-${key}`, url: '/#utakmica', kind: 'match', ...push }, { match: true }); };

  const line = barcaHome ? m.lineups.home : m.lineups.away;
  // Zvanična postava: odmah se uporedi s postavama koje ste poslali
  if (line) await say('xi', m.state === 'pre' || t - Date.parse(m.date) < 20 * MIN, 'lineup', async () => {
    const cmp = compareXi(line, await q('select p.name, d.data from barca.players p left join barca.preds d on d.player=p.id and d.match_id=$1 order by p.id', [m.id])), names = line.xi.map(p => p.short).join(', ');
    return [{ text: `Zvaničan sastav, ${line.formation}`, names: line.xi.map(p => p.short), cmp }, { title: 'Izašao je sastav', body: cmp.length ? `${cmp.map(c => `${c.name} ${c.n}/11`).join(', ')}. ${names}` : names }];
  });
  for (const e of m.events) {
    const ours = e.team === espn.BARCA;
    if (['goal', 'pen', 'own'].includes(e.t)) {
      const how = e.t === 'own' ? ' (autogol)' : e.t === 'pen' ? ' (penal)' : '';
      await say(`e${e.key}`, fresh(e), 'goal', { ours, who: e.who + how, min: e.min, score: e.score, vs }, { title: `${ours ? 'GOL za Barcelonu!' : `Gol, ${barcaHome ? m.away.name : m.home.name}`} ${e.score}`, body: `${e.who}${how}, ${e.min} ${vs}` });
    } else if (e.t === 'red') await say(`e${e.key}`, fresh(e), 'red', { ours, who: e.who, min: e.min }, { title: 'Crveni karton', body: `${e.who}, ${e.min} ${vs}` });
    else if (e.t === 'ko') await say('ko', fresh(e), 'info', { text: 'Utakmica je počela' }, { title: 'Počelo je!', body: vs });
    else if (e.t === 'ht') await say('ht', fresh(e), 'info', { text: `Poluvrijeme, ${m.home.score}:${m.away.score}` });
  }
  if (prev && m.state === 'in' && (m.home.score < prev.home.score || m.away.score < prev.away.score))
    await say(`var${m.home.score}-${m.away.score}-${m.clock}`, true, 'info', { text: `Gol je poništen, ostaje ${m.home.score}:${m.away.score}` }, { title: 'Gol poništen', body: `${vs} ${m.home.score}:${m.away.score}` });
  if (m.state === 'post' && m.home.score !== null && (await firstTime(m.id, 'ft'))) {
    await settle(m);
    if (t - Date.parse(m.date) < 5 * 60 * MIN) {
      const ps = await q('select p.name, d.points, d.data from barca.players p left join barca.preds d on d.player=p.id and d.match_id=$1 order by p.id', [m.id]);
      const { duel, lead, tips } = ftSummary(ps);
      await sys('ft', { match: m.id, vs, score: `${m.home.score}:${m.away.score}`, duel, lead, tips });
      await enqueueAll({ title: `Kraj: ${vs} ${m.home.score}:${m.away.score}`, body: duel ? `Duel: ${duel}.${lead ? ` ${lead}.` : ''}` : 'Pogledaj statistiku', tag: `m${m.id}-ft`, url: '/#duel', kind: 'match' }, { match: true });
    }
    await refreshSchedule(true);
  }
  if (!prev || prev.state !== m.state || prev.clock !== m.clock || prev.events.length !== m.events.length || !!prev.lineups.home !== !!m.lineups.home) await bumpRev();
  return m;
}
export function compareXi(line, rows) {
  const real = new Set(line.xi.map(p => p.id));
  return rows.filter(r => r.data?.xi?.length).map(r => { const hit = new Set(r.data.xi.filter(id => real.has(id))); return { name: r.name, n: hit.size, miss: line.xi.filter(p => !hit.has(p.id)).map(p => p.short) }; });
}
export function ftSummary(ps) {
  const w = ps.filter(p => p.points), duel = w.map(p => `${p.name} ${p.points.total}`).join(', ');
  const lead = w.length === 2 ? (w[0].points.total === w[1].points.total ? 'Neriješeno' : `${(w[0].points.total > w[1].points.total ? w[0] : w[1]).name} je bio bliži`) : '';
  const tips = ps.filter(p => p.data?.score).map(p => `${p.name} ${p.data.score.h}:${p.data.score.a}`).join(', ');
  return { duel, lead, tips };
}
export async function settle(m) {
  for (const p of await q('select * from barca.preds where match_id=$1', [m.id]))
    await q('update barca.preds set points=$3 where match_id=$1 and player=$2', [m.id, p.player, JSON.stringify(score(p.data, m))]);
  await bumpRev();
}
async function remind(nm) {
  if (!nm || nm.tbc) return;
  const left = Date.parse(nm.date) - now();
  if (left < 0 || left > 5 * 60 * MIN) return;
  for (const p of await q('select p.id from barca.players p left join barca.preds d on d.player=p.id and d.match_id=$1 where d.player is null', [nm.id]))
    if (await firstTime(nm.id, `remind${p.id}`)) await enqueue(p.id, { title: 'Nisi poslao prognozu', body: `${nm.home.name} – ${nm.away.name}. Sastav se zaključava 75 minuta prije početka.`, tag: 'remind', url: '/#duel', kind: 'duel' });
}

export async function tick() {
  // zakup: dva otkucaja nikad ne rade isti posao istovremeno
  const got = await q(`insert into barca.kv(key,val) values('lease','1') on conflict(key) do update set at=now() where barca.kv.at < now() - interval '20 seconds' returning key`);
  if (!got.length) return { busy: true };
  const log = {}; let next = 15 * MIN;
  try {
    const sched = await refreshSchedule();
    const cur = current(sched);
    if (cur && cur.state !== 'post') {
      try {
        const m = await trackMatch(cur); log.match = `${m.state} ${m.clock}`;
        next = m.state === 'in' ? 0 : m.state === 'post' ? 5 * MIN : Math.min(60000, 60000);
      } catch (e) { log.match = e.message; next = 30000; }
    }
    const nm = nextMatch(sched);
    if (nm) { await remind(nm); const toWin = Date.parse(nm.date) - 80 * MIN - now(); if (toWin > 0) next = Math.min(next, toWin); }
    const live = log.match?.startsWith('in');
    if ((await kvAge('newsHealth')) > (live ? 15 : 5) * 60) { try { log.news = await refreshNews(); } catch (e) { log.news = e.message; } }
    if (log.news > 0 && live) await bumpRev(); // nove vijesti se vide i tokom utakmice
    if (!live) { log.tr = await translatePending(6).catch(e => e.message); if (log.tr > 0 || log.news > 0) await bumpRev(); if (log.tr === 6) next = Math.min(next, 30000); }
    const n = await newsToPush();
    if (n) { await q('update barca.news set pushed=true where id=$1', [n.id]); await enqueueAll({ title: n.title, body: n.source, tag: `n${n.id}`, url: '/#vijesti', kind: 'news' }); }
    log.sent = await flush();
    const pend = await one(`select extract(epoch from min(send_at)-now())*1000 as ms from barca.outbox`);
    if (pend?.ms !== null && pend?.ms !== undefined) next = Math.min(next, Math.max(0, Number(pend.ms)));
  } finally {
    await setKv('next', { at: new Date(Date.now() + next).toISOString() });
    await q(`update barca.kv set at=now()-interval '1 hour' where key='lease'`);
  }
  return { ...log, next };
}
