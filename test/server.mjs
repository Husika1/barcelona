// Lokalni server za testiranje. OFFSET=sekunde pomjera sat, REPLAY=1 pušta snimljenu utakmicu.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { handle } from '../lib/app.js';
const pub = process.env.PUB || new URL('../public/', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
if (process.env.HOOK) await import(process.env.HOOK);
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    let b = ''; for await (const c of req) b += c;
    try { const out = await handle({ method: req.method, path: u.pathname.slice(5), query: Object.fromEntries(u.searchParams), body: b ? JSON.parse(b) : null, headers: req.headers, host: 'localhost', later: p => p }); if (out?.__bin) { res.writeHead(200, { 'content-type': out.type, 'cache-control': 'private, max-age=31536000, immutable' }); return res.end(Buffer.from(out.__bin)); } res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out)); }
    catch (e) { if (!e.status) console.error(e); res.writeHead(e.status || 500, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: e.message })); }
    return;
  }
  let f = path.join(pub, path.normalize(u.pathname)); if (u.pathname === '/') f += 'index.html';
  if (!f.startsWith(pub) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 8790, () => console.log('spremno'));
