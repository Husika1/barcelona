const V = '1.3.0';
const SHELL = ['/', '/style.css', '/app.js', '/ui.js', '/kits.js', '/kitread.js', '/proba.js', '/tr.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/badge.png',
  ...['barlow-latin-400', 'barlow-latin-ext-400', 'barlow-latin-500', 'barlow-latin-ext-500', 'barlow-latin-600', 'barlow-latin-ext-600', 'barlow-condensed-latin-700', 'barlow-condensed-latin-ext-700'].map(f => `/fonts/${f}-normal.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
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
    await self.registration.showNotification(d.title || 'Barcelona', { body: d.body || '', tag: d.tag, renotify: !!d.tag, icon: '/icons/icon-192.png', badge: '/icons/badge.png', data: { url: d.url || '/' }, vibrate: d.kind === 'match' ? [120, 60, 120, 60, 240] : [120] });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = e.notification.data?.url || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs[0]; if (c) { c.postMessage({ go: url }); return c.focus(); } return self.clients.openWindow(url);
  }));
});
