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
