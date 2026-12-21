import assert from 'node:assert/strict'; import webpush from 'web-push'; import crypto from 'node:crypto';
import { keepNumbers, rate, parseFcb } from '../lib/news.js'; import { score } from '../lib/game.js';
assert.equal(keepNumbers('Barça 3-0 Real: end to 2026', 'Barça 3:0 Real: kraj 2023. godine'), 'Barça 3:0 Real: kraj 2026. godine');
assert.equal(keepNumbers('Two years', 'Dvije godine'), 'Dvije godine'); assert.equal(keepNumbers('€60m bid', 'ponuda'), '€60m bid');
const O = { official: true }, X = {};
assert.equal(rate({ title: 'Barcelona agree deal to sign Haaland', url: 'x' }, X).topic, 'transferi'); assert.equal(rate({ title: 'Barcelona interested in Haaland transfer', url: 'x' }, X).topic, 'glasine');
assert.equal(rate({ title: 'Third tier of Spotify Camp Nou stadium gets licence', url: 'x' }, O).topic, 'stadion'); assert.equal(rate({ title: 'When and where to watch Barça', url: 'x' }, O), null); assert.equal(rate({ title: 'La renovación de Patri', url: 'x' }, X), null);
// duel: poraz, autogol protivnika nije "prvi strijelac", pogodak "niko"
const m = { home: { id: '86', score: 1 }, away: { id: '83', score: 0 }, events: [{ t: 'goal', team: '86', whoId: '1', sec: 2000, period: 1 }], lineups: { home: null, away: null } };
const r = score({ score: { h: 2, a: 0 }, first: 'none', quick: { prima: true, rani: false, tri: false }, xi: ['9'] }, m); assert.equal(r.total, 2 + 3 + 3);
const v = webpush.generateVAPIDKeys(); const e = crypto.createECDH('prime256v1'); e.generateKeys(); webpush.setVapidDetails('https://example.com', v.publicKey, v.privateKey);
const d = webpush.generateRequestDetails({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: e.getPublicKey('base64url'), auth: crypto.randomBytes(16).toString('base64url') } }, 'test', { TTL: 60 }); assert.equal(d.method, 'POST'); assert.ok(d.headers.Authorization);
console.log('jedinični testovi u redu');
import { parseRss, parseFcb as pf, parseYt, setSquad, SOURCES } from '../lib/news.js';
{ const S = id => SOURCES.find(s => s.id === id); setSquad([{ name: 'Alejandro Balde' }, { name: 'Pedri' }]);
  assert.equal(rate({ title: '🚨 HERE WE GO! Balde to Manchester United, deal done', url: 'x' }, S('romanotv')).score, 9, 'Here we go je najjači');
  assert.equal(rate({ title: 'BARÇA TARGET HAALAND: NEXT MOVE TRUTH', url: 'x' }, S('romanotv')).topic, 'glasine');
  assert.equal(rate({ title: 'Arsenal agree fee for winger', url: 'x' }, S('romanotv')), null, 'bez Barcelone ne ulazi');
  assert.equal(rate({ title: 'POST BARÇA 3-0 REAL SOCIEDAD', url: 'x' }, S('romero')), null, 'Romerove emisije o utakmicama ne idu u transfere');
  assert.equal(rate({ title: 'ACUERDO CERRADO: EL BARÇA FICHA A UN CENTRAL', url: 'x' }, S('romero')).topic, 'transferi');
  assert.equal(rate({ title: 'Chelsea eye Barcelona midfielder', by: 'Mark Brus', url: 'x' }, S('romano')), null, 'Daily Briefing: samo Romanovi tekstovi');
  assert.equal(rate({ title: 'Big update', descr: 'Barcelona want Olise', by: 'the Daily Briefing', url: 'x' }, S('romano')).topic, 'glasine'); setSquad(null); }
assert.deepEqual(parseRss('<item><title>A &amp; B</title><link>https://a.b/c</link><pubDate>Sun, 20 Dec 2026 09:00:00 GMT</pubDate><enclosure url="https://i/x?a=1&amp;b=2"/></item>', {}).map(x => [x.title, x.img]), [['A & B', 'https://i/x?a=1&b=2']]);
assert.equal(pf('<a href="/en/football/first-team/news/1/x" ><div data-img-src="https://i/y"></div><div class="thumbnail__title">Pedri back</div><time>2 hrs ago</time></a>').length, 1);
assert.equal(parseYt('<entry><title>FC BARCELONA 3 vs 0 X</title><link rel="alternate" href="https://y/watch?v=1"/><published>2026-12-19T22:31:49+00:00</published></entry>').length, 1);
console.log('čitači vijesti u redu');
