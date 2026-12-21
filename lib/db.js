// Baza: Supabase Postgres. Sve tabele su u odvojenoj šemi "barca",
// pa se ne vide kroz Supabase javni API.
import pg from 'pg';
import crypto from 'node:crypto';
import webpush from 'web-push';

let pool, ready;
const token = (n = 24) => crypto.randomBytes(n).toString('base64url');

function getPool() {
  if (pool) return pool;
  const raw = process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING;
  if (!raw) throw Object.assign(new Error('Baza nije povezana'), { code: 'NO_DB' });
  const u = new URL(raw);
  const local = ['localhost', '127.0.0.1'].includes(u.hostname);
  u.search = '';
  pool = new pg.Pool({
    connectionString: u.toString(), max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000,
    ssl: local ? false : { rejectUnauthorized: false },
  });
  pool.on('error', () => {});
  return pool;
}
export async function q(text, params) {
  await init();
  return (await getPool().query(text, params)).rows;
}
export const one = async (t, p) => (await q(t, p))[0];
export async function kv(key) { return (await one('select val from barca.kv where key=$1', [key]))?.val; }
export async function setKv(key, val) {
  await q(`insert into barca.kv(key,val,at) values($1,$2,now())
    on conflict(key) do update set val=excluded.val, at=now()`, [key, JSON.stringify(val)]);
}
export async function kvAge(key) { // sekunde od zadnjeg upisa
  const r = await one('select extract(epoch from now()-at)::float as s from barca.kv where key=$1', [key]);
  return r ? r.s : Infinity;
}

const SCHEMA = `
create schema if not exists barca;
create table if not exists barca.kv(key text primary key, val jsonb, at timestamptz not null default now());
create table if not exists barca.players(
  id int primary key check (id in (1,2)), name text not null, number int not null, kit jsonb not null,
  token text unique not null, prefs jsonb not null default '{}', seen bigint not null default 0,
  last_seen timestamptz, created timestamptz not null default now());
create table if not exists barca.subs(endpoint text primary key, player int not null, sub jsonb not null);
create table if not exists barca.msgs(
  id bigserial primary key, player int, kind text not null, body jsonb not null,
  reacts jsonb not null default '{}', rev bigint not null default 0, at timestamptz not null default now());
create table if not exists barca.preds(
  match_id text not null, player int not null, data jsonb not null, motm text,
  at timestamptz not null default now(), points jsonb, primary key(match_id, player));
create table if not exists barca.news(
  id text primary key, source text not null, official boolean not null default false, topic text not null,
  score int not null, title text not null, descr text, title_bs text, descr_bs text, url text not null, img text,
  also jsonb not null default '[]', keys jsonb not null default '[]', lang text not null default 'en',
  at timestamptz not null, created timestamptz not null default now(), pushed boolean not null default false);
create index if not exists news_at on barca.news(at desc);
alter table barca.news add column if not exists by text;
create table if not exists barca.events(match_id text not null, key text not null, at timestamptz default now(), primary key(match_id,key));
create table if not exists barca.audio(id bigserial primary key, player int not null, mime text not null, data bytea not null, dur real, at timestamptz not null default now());
create table if not exists barca.outbox(id bigserial primary key, player int not null, payload jsonb not null, send_at timestamptz not null);
`;

export function init() {
  if (!ready) ready = doInit().catch(e => { ready = null; throw e; });
  return ready;
}
async function doInit() {
  const p = getPool();
  const has = await p.query(`select to_regclass('barca.kv') as t`);
  if (has.rows[0].t) {
    const v = await p.query(`select val from barca.kv where key='schema'`);
    if (v.rows[0]?.val === 3) return; // 2: glasovne poruke, 3: autor vijesti
  }
  const c = await p.connect();
  try {
    await c.query('begin');
    await c.query('select pg_advisory_xact_lock(1899)');
    await c.query(SCHEMA);
    const put = (k, v) => c.query('insert into barca.kv(key,val) values($1,$2) on conflict(key) do nothing', [k, JSON.stringify(v)]);
    await put('vapid', webpush.generateVAPIDKeys());
    await put('tickSecret', token());
    await put('invite', token(12));
    await put('next', { at: new Date(0).toISOString() });
    await c.query(`insert into barca.kv(key,val) values('schema','3') on conflict(key) do update set val='3'`);
    await c.query('commit');
  } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}

async function isOpen(host) {
  try { const r = await fetch(`https://${host}/api/hello`, { redirect: 'manual', signal: AbortSignal.timeout(6000) }); return r.status === 200 && 'players' in (await r.json()); } catch { return false; }
}
// Budilnik u bazi: zove /api/tick kad je vrijeme, pa notifikacije stižu i kad je aplikacija zatvorena.
export async function ensureCron(host) {
  if (!host || /localhost|127\.0\.0\.1/.test(host)) return 'local';
  const cur = await kv('cron');
  if (cur?.host === host && cur.ok) return 'ok';
  if (cur?.ok && (await isOpen(cur.host))) return 'ok';
  if (cur && !cur.ok && cur.host === host && (await kvAge('cron')) < 600) return cur.err;
  if (!(await isOpen(host))) { await setKv('cron', { ok: false, host, err: 'adresa traži prijavu na Vercel' }); return 'adresa traži prijavu na Vercel'; }
  const secret = await kv('tickSecret');
  const cmd = `select net.http_post(url:='https://${host}/api/tick', headers:=jsonb_build_object('content-type','application/json','x-tick','${secret}'), body:='{}'::jsonb, timeout_milliseconds:=25000) from barca.kv where key='next' and (val->>'at')::timestamptz <= now()`;
  try {
    await q('create extension if not exists pg_net');
    await q('create extension if not exists pg_cron');
    try { await q(`select cron.schedule('barca-tick','30 seconds',$1)`, [cmd]); }
    catch { await q(`select cron.schedule('barca-tick','* * * * *',$1)`, [cmd]); }
    await q(`select cron.schedule('barca-clean','17 4 * * *',$1)`, [`delete from cron.job_run_details where end_time < now() - interval '2 days'`]);
    await setKv('cron', { ok: true, host });
    return 'ok';
  } catch (e) {
    await setKv('cron', { ok: false, host, err: String(e.message).slice(0, 200) });
    return String(e.message);
  }
}
export { token };
