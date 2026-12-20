const V = '1.5.0';
const SHELL = ['/', '/style.css', '/app.js', '/ui.js', '/kits.js', '/kitread.js', '/rec.js', '/vendor/lame.min.js', '/proba.js', '/tr.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/badge.png',
  ...['barlow-latin-400', 'barlow-latin-ext-400', 'barlow-latin-500', 'barlow-latin-ext-500', 'barlow-latin-600', 'barlow-latin-ext-600', 'barlow-condensed-latin-700', 'barlow-condensed-latin-ext-700'].map(f => `/fonts/${f}-normal.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
const KEEP = 'kljuc'; // ključ igrača, da odgovor iz obavještenja ode bez otvaranja aplikacije
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== KEEP).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => {
  const d = e.data || {};
  if ('key' in d) e.waitUntil(caches.open(KEEP).then(c => d.key ? c.put('/k', new Response(d.key)) : c.delete('/k')));
  if (d.clearChat) e.waitUntil(self.registration.getNotifications({ tag: 'chat' }).then(ns => ns.forEach(n => n.close())));
});
const myKey = async () => (await (await caches.open(KEEP)).match('/k'))?.text();
async function post(path, body) {
  const k = await myKey(); const r = await fetch('/api/' + path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', ...(k && { 'x-key': k }) }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Nema veze');
}
const refresh = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach(c => c.postMessage({ push: 'chat' }));
// Poruke se nižu u jedno obavještenje (zadnjih 5). Na Androidu "Odgovori" otvara polje za pisanje u samom obavještenju.
async function showChat(d) {
  const old = (await self.registration.getNotifications({ tag: 'chat' }))[0];
  const lines = [...(old?.data?.lines || []), d.body || ''].slice(-5);
  await self.registration.showNotification(d.title || 'Barcelona', { body: lines.join('\n'), tag: 'chat', renotify: true, icon: '/icons/icon-192.png', badge: '/icons/badge.png', vibrate: [120],
    data: { url: '/#chat', lines, mid: d.mid, from: d.title },
    actions: [{ action: 'reply', type: 'text', title: 'Odgovori', placeholder: `Poruka za ${d.title || 'prijatelja'}` }, ...(d.mid ? [{ action: 'fire', title: '🔥' }] : [])] });
}
async function onAction(action, reply, data = {}) {
  const txt = String(reply || '').trim();
  try {
    if (action === 'reply' && txt) { await post('msg', { text: txt }); await refresh(); return true; }
    if (action === 'fire' && data.mid) { await post('react', { id: data.mid, e: '🔥' }); await refresh(); return true; }
  } catch (e) {
    await self.registration.showNotification('Nije poslano', { body: txt ? `„${txt.slice(0, 120)}“ nije otišlo. Dodirni da otvoriš chat.` : 'Dodirni da otvoriš chat.', tag: 'chat-err', icon: '/icons/icon-192.png', badge: '/icons/badge.png', data: { url: '/#chat' } });
    return true;
  }
  return false; // nema teksta (telefon ne podržava pisanje u obavještenju): otvori chat
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/version.json') return;
  if (e.request.mode === 'navigate') return e.respondWith(caches.match('/').then(r => r || fetch(e.request)));
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
self.addEventListener('push', e => {
  const d = e.data?.json() || {};
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cs.forEach(c => c.postMessage({ push: d.kind }));
    if (d.kind === 'chat' && cs.some(c => c.visibilityState === 'visible')) return;
    if (d.kind === 'chat') return showChat(d);
    await self.registration.showNotification(d.title || 'Barcelona', { body: d.body || '', tag: d.tag, renotify: !!d.tag, icon: '/icons/icon-192.png', badge: '/icons/badge.png', data: { url: d.url || '/' }, vibrate: d.kind === 'match' ? [120, 60, 120, 60, 240] : [120] });
  })());
});
self.addEventListener('notificationclick', e => {
  const n = e.notification; n.close(); const url = n.data?.url || '/';
  e.waitUntil((async () => {
    if (e.action && (await onAction(e.action, e.reply, n.data))) return;
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = cs[0]; if (c) { c.postMessage({ go: url, write: e.action === 'reply' }); return c.focus(); } return self.clients.openWindow(url);
  })());
});
