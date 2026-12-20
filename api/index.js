import { waitUntil } from '@vercel/functions';
import { handle } from '../lib/app.js';
export const config = { maxDuration: 30 };
export default async function (req, res) {
  const u = new URL(req.url, 'http://x');
  const path = u.pathname.replace(/^\/api\/?/, '').replace(/^index\/?/, '') || String(req.query?.path || '');
  res.setHeader('cache-control', 'no-store');
  try {
    let body = req.body; if (typeof body === 'string' && body) body = JSON.parse(body);
    const out = await handle({ method: req.method, path, query: Object.fromEntries(u.searchParams), body, headers: req.headers,
      host: req.headers['x-forwarded-host'] || req.headers.host, later: p => waitUntil(p),
      cache: s => res.setHeader('cache-control', `public, max-age=0, s-maxage=${s}, stale-while-revalidate=86400`) });
    if (out?.__bin) { res.setHeader('content-type', out.type); res.setHeader('cache-control', 'private, max-age=31536000, immutable'); return res.status(200).send(Buffer.from(out.__bin)); }
    res.status(200).json(out);
  } catch (e) {
    const s = e.status || (e.code === 'NO_DB' ? 503 : 500);
    if (s === 500) console.error(e);
    res.status(s).json({ error: s === 500 ? 'Greška na serveru' : e.message, code: e.code === 'NO_DB' ? 'NO_DB' : undefined });
  }
}
