import assert from 'node:assert/strict';
import { setTime } from './replay.mjs';
import { handle } from '../lib/app.js'; import { q, kv } from '../lib/db.js'; import { tick } from '../lib/tick.js';
const call = (method, path, key, body, query = {}) => handle({ method, path, query, body, headers: { 'x-key': key }, host: 'localhost', later: p => p });
const fails = (p, re) => assert.rejects(p, e => { assert.match(e.message, re); return true; });
const T = async () => { await q(`delete from barca.kv where key='lease'`); return tick(); };
const kit = { a: '#0B3FA0', b: '#A5113D', p: 'stripes' };

setTime('2026-12-19T15:30:00Z'); // 16:30 kod nas, 4,5 h prije
const A = await call('POST', 'join', null, { name: 'Husein', number: 10, kit });
await fails(call('POST', 'join', null, { name: 'Uljez', number: 9, kit }), /pozivni/);
let s = await call('GET', 'state', A.key);
const B = await call('POST', 'join', null, { name: 'Nurija', number: 8, kit: { ...kit, p: 'half' }, invite: s.invite });
await fails(call('POST', 'join', null, { name: 'Treci', number: 9, kit, invite: s.invite }), /dva igrača/);
await fails(call('GET', 'state', 'lažni'), /prijavljen/);
console.log('tick', await T());
const M = '401882762'; const real = ['297362', '231692', '368992', '128714', '323703', '250465', '231828', '354334', '274913', '231050', '268782'];
assert.equal((await q(`select count(*)::int n from barca.outbox`))[0].n >= 0, true);
await fails(call('POST', 'pred', A.key, { match: M, xi: ['231050', '231050'] }), /dva puta/);
await call('POST', 'pred', A.key, { match: M, formation: '4-3-3', xi: real, score: { h: 3, a: 0 }, first: '231050', quick: { prima: false, rani: true, tri: true }, joker: true });
await call('POST', 'pred', B.key, { match: M, formation: '4-4-2', xi: real.slice(0, 9), score: { h: 2, a: 1 }, first: '274913', quick: { prima: true, rani: true, tri: false } });
s = await call('GET', 'state', B.key);
assert.deepEqual(s.duel.next.preds[1], { sent: true }, 'tuđa prognoza mora biti skrivena');
assert.equal(s.duel.next.preds[2].data.score.h, 2);
setTime('2026-12-19T18:50:00Z'); // poslije zaključavanja sastava
await call('POST', 'pred', B.key, { match: M, formation: '4-3-3', xi: real, score: { h: 2, a: 0 }, first: '274913', quick: { prima: true, rani: true, tri: false } });
s = await call('GET', 'state', A.key);
assert.equal(s.duel.next.preds[2].data.xi.length, 9, 'sastav se ne smije mijenjati poslije zaključavanja');
assert.equal(s.duel.next.preds[2].data.score, undefined, 'rezultat još skriven');
for (const at of ['19:05:00', '20:05:00', '20:06:00', '20:10:00', '20:44:30', '20:52:00', '21:20:00', '21:36:00', '22:10:00']) { setTime(`2026-12-19T${at}Z`); console.log(at, JSON.stringify(await T())); }
await fails(call('POST', 'pred', A.key, { match: M, score: { h: 1, a: 0 } }), /zaključana/);
s = await call('GET', 'state', A.key);
for (const m of s.msgs) console.log(' ', m.kind, JSON.stringify(m.body).slice(0, 170));
console.log(JSON.stringify(s.duel.history[0].preds, null, 0)); console.log('ukupno', s.duel.total, 'pobjede', s.duel.wins);
assert.equal(s.msgs.filter(m => m.kind === 'goal').length, 3); assert.equal(s.msgs.filter(m => m.kind === 'red').length, 1); assert.equal(s.msgs.filter(m => m.kind === 'ft').length, 1);
// Husein: 5 + 3 + 9 od 11 + 3 brza = 20, džoker x2 = 40.  Nurija: ishod 2 + sastav + 1 brzo
assert.equal(s.duel.total[1], 40);
const lu = s.msgs.find(m => m.kind === 'lineup'); console.log('postava:', JSON.stringify(lu.body.cmp)); assert.equal(lu.body.cmp.length, 2); assert.equal(lu.body.cmp[0].n, 9);
const ft = s.msgs.find(m => m.kind === 'ft'); console.log('kraj:', ft.body.tips, '|', ft.body.duel, '|', ft.body.lead); assert.match(ft.body.lead, /Husein je bio bliži/);
const msg = await call('POST', 'msg', A.key, { text: 'Visca!' }); await call('POST', 'react', B.key, { id: msg.id, e: '🔥' });
let p = await call('GET', 'poll', A.key, null, { after: String(msg.id) }); assert.equal(p.reacts[msg.id][2], '🔥'); await call('POST', 'react', B.key, { id: msg.id, e: '🔥' });
p = await call('GET', 'poll', A.key, null, { after: String(msg.id) }); assert.deepEqual(p.reacts[msg.id], {});
await call('POST', 'motm', A.key, { match: M, player: '231050' }); await call('POST', 'stake', B.key, { text: 'Gubitnik plaća ćevape' });
await fails(call('POST', 'profile', A.key, { name: 'H', number: 10, kit }), /ime/);
s = await call('GET', 'state', A.key); assert.equal(s.duel.motm[1], '231050'); console.log('next', s.duel.next.match.home.name, s.duel.next.match.away.name, 'reddit', s.duel.stake);
console.log('tabela', s.tables.liga.slice(0, 3).map(r => [r.rank, r.name, r.pts]), 'UCL', s.tables.ucl.findIndex(r => r.id === '83') + 1, 'veličina', JSON.stringify(s).length);
for (let i = 0; i < 4; i++) { await T(); }
s = await call('GET', 'state', A.key); for (const n of s.news) console.log(n.score, n.topic, n.official ? 'Z' : ' ', n.tr ? '' : 'NEPREVEDENO', n.title.slice(0, 100), '|', n.source, n.also.join('+'));
const an = s.news.find(n => !/youtube|\/video\//.test(n.url));
if (an) { const t0 = Date.now(); try { const ar = await call('GET', 'article', A.key, null, { id: an.id }); console.log('članak', an.source, ar.paras.length, 'pasusa, prevedeno', ar.paras.filter(p => p.t).length, 'za', Date.now() - t0, 'ms |', (ar.paras.find(p => p.t)?.t || '').slice(0, 120));
  const t1 = Date.now(); const again = await call('GET', 'article', B.key, null, { id: an.id }); console.log('drugi put iz memorije:', Date.now() - t1, 'ms', again.done); } catch (e) { console.log('članak', an.source, 'odbijen:', e.message); } }
console.log(await call('GET', 'health', A.key)); process.exit(0);
