import webpush from 'web-push';
import { q, kv } from './db.js';
// payload: {title, body, tag, url, kind}
export async function enqueue(player, payload, delaySec = 0) {
  await q(`insert into barca.outbox(player,payload,send_at) values($1,$2,now()+make_interval(secs=>$3))`, [player, JSON.stringify(payload), delaySec]);
}
// Golovi poštuju odgodu koju je igrač izabrao, da ne pokvare TV prijenos.
export async function enqueueAll(payload, { except, match } = {}) {
  for (const p of await q('select id,prefs from barca.players')) {
    if (p.id === except) continue;
    const pr = p.prefs || {};
    if (match && pr.match === false) continue;
    if (payload.kind === 'news' && pr.news === false) continue;
    await enqueue(p.id, payload, match ? Number(pr.delay) || 0 : 0);
  }
}
export async function flush() {
  const rows = await q(`delete from barca.outbox where id in (select id from barca.outbox where send_at<=now() order by id limit 40 for update skip locked) returning player,payload`);
  if (!rows.length) return 0;
  const v = await kv('vapid');
  webpush.setVapidDetails(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || 'example.com'}`, v.publicKey, v.privateKey);
  const subs = await q('select endpoint,player,sub from barca.subs');
  await Promise.allSettled(rows.flatMap(r => subs.filter(s => s.player === r.player).map(async s => {
    try { await webpush.sendNotification(s.sub, JSON.stringify(r.payload), { TTL: 3600, urgency: 'high', timeout: 8000 }); }
    catch (e) { if ([404, 410].includes(e.statusCode)) await q('delete from barca.subs where endpoint=$1', [s.endpoint]); }
  })));
  return rows.length;
}
