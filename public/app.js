import { CLUB, esc, ic, jersey, club, hm, day, dayS, same, month, plural, ago, FORM, ROLE, spread, lines, setKits, kitsNow, KNAME, heroStripes, kitOf } from './ui.js';
import * as PB from './proba.js';
import { translate, short } from './tr.js';
import { startRec, MAX_SEC } from './rec.js';
const $ = s => document.querySelector(s); const view = $('#view'), nav = $('#nav'), comp = $('#composer'), sheet = $('#sheet');
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
let key = LS.get('key'), S = null, tab = 'pocetna', sub = null, filter = 'sve', fb = 0, tbl = 'liga', open = null, openM = null, draft = null, reveal = false, skew = 0, offline = false;
// Ključ se pamti i u kolačiću: noviji iPhone ga prenese u instaliranu aplikaciju.
const toSW = m => navigator.serviceWorker?.ready.then(r => r.active?.postMessage(m)).catch(() => {});
const setKey = k => { key = k; LS.set('key', k); if (k !== 'proba') toSW({ key: k }); document.cookie = `kljuc=${k};path=/;max-age=31536000;samesite=lax${location.protocol === 'https:' ? ';secure' : ''}`; };
const dropKey = () => { toSW({ key: null }); key = null; LS.del('key'); LS.del('state'); document.cookie = 'kljuc=;path=/;max-age=0'; };
// Dresovi sezone: telefon ih sam provjerava; nova sezona se pojavi čim je klub predstavi
const useKits = k => { if (k && k.season < kitsNow().season) k = null; setKits(k); const h = heroStripes(); if (h) document.documentElement.style.setProperty('--stripes', h); };
useKits(LS.get('kits'));
async function freshKits() {
  const m = new Date().getMonth(), every = m >= 5 && m <= 8 ? 1 : 7; // ljeti, kad izlaze novi dresovi, svaki dan
  if (Date.now() - (LS.get('kitsAt') || 0) < every * 864e5) return; LS.set('kitsAt', Date.now());
  try { const { kits } = await import('./kitread.js'); const k = await kits(); const old = kitsNow(); if (!k.kits.home) return;
    if (k.missing && k.season === old.season) k.kits = { ...old.kits, ...k.kits }; LS.set('kits', k); useKits(k); if (JSON.stringify(k) !== JSON.stringify(old)) { if (kit) { readKit(); redrawKit(); } render(); } }
  catch { LS.set('kitsAt', Date.now() - (every - 1) * 864e5 - 43200e3); } // nema veze ili limit: ponovo za pola dana
}
const BARCA = '83', now = () => Date.now() + skew;
const TABS = [['pocetna', 'Početna', 'home'], ['utakmica', 'Utakmica', 'match'], ['vijesti', 'Vijesti', 'news'], ['duel', 'Duel', 'duel'], ['chat', 'Chat', 'chat'], ['postavke', 'Postavke', 'gear']];

let proba = false; const isP = () => proba || key === 'proba';
async function api(path, body) {
  if (isP() && path !== 'hello') return PB.call(path, body);
  const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { ...(key && { 'x-key': key }), ...(body && { 'content-type': 'application/json' }) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Server ne odgovara. Pokušaj ponovo.'), { status: r.status, code: d.code });
  return d;
}
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2800); };
const CLUBS = new Set(Object.keys(CLUB)); const P = id => S.players.find(p => p.id === id); const other = () => S.players.find(p => p.id !== S.me.id);
const M = id => S.schedule.find(m => m.id === id);
const opp = m => m.home.id === BARCA ? m.away : m.home;
const isLive = m => m && m.state === 'in';
// Način bez spojlera: rezultat uživo i svježe završene utakmice skriven dok ga ne otkriješ.
const spoil = m => S.me.prefs.spoiler && !reveal && m && (m.state === 'in' || (m.state === 'post' && now() - Date.parse(m.date) < 24 * 36e5));
const sc = m => spoil(m) ? '?:?' : m.home.score === null ? '–' : `${m.home.score}:${m.away.score}`;
const LNAME = t => ({ Atlético: 'Atlético Madrid', Gijón: 'Sporting Gijón', Betis: 'Real Betis', Athletic: 'Athletic Club', Europa: 'CE Europa', Racing: 'Racing Santander' }[t] || t);
const clockTxt = m => m.state === 'post' ? (/PEN/.test(m.status) ? 'Kraj, penali' : 'Kraj') : /HALF/.test(m.status || '') ? 'Poluvrijeme' : m.state === 'in' ? `${String(m.clock).replace(/'/g, '').replace(/\+$/, '')}. minuta` : hm(m.date);
const when = m => `${day(m.date)}${m.tbc ? ', termin nije potvrđen' : ` u ${hm(m.date)}`}`;

// ---------- Početna
function home() {
  const live = S.live && isLive(S.live) ? S.live : null; const nm = S.proba ? S.nextReal : S.duel.next?.match; let hero;
  if (live) hero = `<button class="f1" data-go="utakmica" style="width:100%;text-align:center;color:#fff"><div class="d opp">${esc(live.home.name)} – ${esc(live.away.name)}</div><div class="d num sc">${sc(live)}</div><div class="lab">${clockTxt(live)}</div></button>`;
  else if (nm) {
    const ms = Date.parse(nm.date) - now(); const dd = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5), mm = Math.floor(ms % 36e5 / 6e4); let big, lab;
    if (dd > 0) { big = dd; lab = `${plural(dd, 'dan', 'dana', 'dana')} i ${hh} ${plural(hh, 'sat', 'sata', 'sati')}`; } else if (hh > 0) { big = hh; lab = `${plural(hh, 'sat', 'sata', 'sati')} i ${mm} min`; } else { big = Math.max(0, mm); lab = ms > 0 ? `${plural(mm, 'minuta', 'minute', 'minuta')} do početka` : 'Počinje'; }
    hero = `<div class="d opp">${esc(opp(nm).name)}</div><div class="d num">${big}</div><div class="lab">${lab}</div>`;
  } else hero = '<div class="d opp">Kraj sezone</div><div class="lab" style="padding:60px 0">Čekamo novi raspored.</div>';
  const mine = S.duel.next?.preds[S.me.id]; const l = S.last; const o = other();
  const done = S.schedule.filter(m => m.state === 'post' && m.slug !== 'club.friendly').slice(-5);
  const res = m => { const b = m.home.id === BARCA ? m.home : m.away, x = opp(m); return b.score > x.score ? 'P' : b.score < x.score ? 'I' : 'N'; };
  return `<header class="st hero"><div class="row sp top"><span>Barcelona</span></div>${hero}</header>
  ${S.proba ? `<div class="sec"><button class="box row sp g12" data-go="duel" style="width:100%"><span class="f1"><b>Probni način</b><br><span class="mut sm">Sve što uneseš ostaje na ovom telefonu. U Duelu možeš pustiti probnu utakmicu.</span></span><span class="lnk">Duel</span></button></div>` : ''}
  ${nm && !live ? `<div class="sec row sp"><div class="f1"><h2>${esc(nm.home.name)} – ${esc(nm.away.name)}</h2><div class="mut">${esc(nm.league)}, ${when(nm)}</div></div><div class="row" style="gap:2px">${jersey(club(nm.home.id), { size: 34 })}${jersey(club(nm.away.id), { size: 34 })}</div></div>` : ''}
  ${iOS && !standalone ? '<div class="sec"><button class="btn b" data-act="ios">Dodaj na početni ekran</button></div>' : ''}
  ${!o ? `<div class="sec"><button class="btn" data-act="invite">Pošalji poziv prijatelju</button></div>` : nm && !mine && !S.sim && now() < S.duel.next.lockAll ? `<div class="sec"><button class="btn" data-go="duel">Pošalji prognozu</button></div>` : ''}
  ${o ? `<div class="sec"><button class="hr sc2" data-go="duel" style="width:100%"><span class="row g8">${jersey(S.me.kit, { size: 46, num: S.me.number })}<b class="cut">${esc(S.me.name)}</b></span><span class="d" style="font-size:40px"><span style="color:var(--g)">${S.duel.total[S.me.id]}</span>:${S.duel.total[o.id]}</span><span class="row g8" style="justify-content:flex-end"><b class="cut">${esc(o.name)}</b>${jersey(o.kit, { size: 46, num: o.number })}</span></button></div>` : ''}
  ${l ? `<div class="sec"><button class="hr row sp" data-act="match" data-id="${l.id}" style="width:100%"><span class="f1"><span class="mut sm">Zadnja utakmica</span><br><b style="font-size:17px">${esc(l.home.name)} ${sc(l)} ${esc(l.away.name)}</b></span><span class="row" style="gap:3px" aria-label="Forma">${done.map((m, i) => `<span class="w ${spoil(m) ? 'N' : res(m)}">${spoil(m) ? '?' : res(m)}</span>`).join('')}</span></button></div>` : ''}
  ${S.news.length ? `<div class="sec"><div class="hr row sp"><h2>Najbitnije vijesti</h2><button class="lnk" data-go="vijesti">Sve</button></div>${[...S.news].filter(n => now() - new Date(n.at) < 2 * 864e5).sort((a, b) => b.score - a.score).slice(0, 3).map(newsRow).join('')}</div>` : ''}
  ${S.tables.liga ? `<div class="sec"><div class="row sp"><h2>La Liga</h2><button class="lnk" data-go="utakmica" data-sub="tabela">Cijela tabela</button></div>${S.tables.liga.slice(0, 4).map(trow).join('')}</div>` : ''}<div class="end"></div>`;
}
const trow = r => `<div class="tr ${r.id === BARCA ? 'me' : ''}"><span>${r.rank}</span>${jersey(club(r.id), { size: 22 })}<span class="f1 cut">${esc(LNAME(r.name))}</span><span class="n mut">${r.p}</span><span class="n mut" style="width:40px">${r.gd > 0 ? '+' : ''}${r.gd}</span><span class="n"><b>${r.pts}</b></span></div>`;

// ---------- Utakmica
let shown = null; // otvorena druga utakmica iz rasporeda
function matchTab() {
  const m = shown || S.live || S.last || null; const base = m || M(S.focus); if (!base) return '<div class="ph">Još nema rasporeda.</div>';
  const pre = base.state === 'pre'; const s = sub || (pre ? 'raspored' : 'tok');
  const tabs = [...(pre ? [] : [['tok', 'Tok']]), ['sastav', 'Sastav'], ...(pre ? [] : [['stat', 'Statistika']]), ['raspored', 'Raspored'], ['kupovi', 'Kupovi'], ['tabela', 'Tabela']];
  const head = `<header class="st hero" style="padding-bottom:18px"><div class="row sp top">${shown ? `<button class="row g8" data-act="back" style="color:#fff">${ic('back')}Nazad</button>` : `<span>${esc(base.league)}</span>`}<span class="plate" style="padding:4px 11px;color:var(--g);font-size:16px">${pre ? dayS(base.date) : clockTxt(base)}</span></div>
    ${spoil(base) ? `<button data-act="reveal" class="d num sc" style="color:#fff;width:100%;text-align:center">?:?</button><div class="lab">Dodirni da otkriješ rezultat</div>` : `<div class="d num sc" style="${pre ? 'font-size:110px' : ''}">${pre ? hm(base.date) : sc(base)}</div>`}
    <div class="row sp" style="font-size:19px;font-weight:600;margin-top:10px"><span>${esc(base.home.name)}</span><span>${esc(base.away.name)}</span></div></header><div class="tabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" aria-selected="${k === s}" class="${k === s ? 'on' : ''}" data-act="sub" data-k="${k}">${t}</button>`).join('')}</div>`;
  let b = '';
  if (s === 'tok') b = spoil(base) ? '<p class="mut" style="padding:24px 0">Tok je skriven dok ne otkriješ rezultat.</p>' : flow(base);
  if (s === 'sastav') b = lineups(base); if (s === 'stat') b = spoil(base) ? '' : stats(base); if (s === 'raspored') b = fixtures(); if (s === 'tabela') b = table(); if (s === 'kupovi') b = cupsTab();
  return head + `<div class="sec" style="padding-top:6px">${b}</div><div class="end"></div>`;
}
const ICON = e => ({ goal: ic('ball', 22), pen: ic('ball', 22), own: ic('ball', 22), red: '<i class="card"></i>', yellow: '<i class="card y"></i>', sub: ic('sub', 22), penmiss: ic('x', 22) }[e.t]);
function flow(m) {
  const ev = m.events.filter(e => ICON(e)).reverse(); if (!ev.length) return '<p class="mut" style="padding:24px 0">Još nema događaja.</p>';
  const T = { goal: e => `Gol, ${e.score}`, pen: e => `Penal, ${e.score}`, own: e => `Autogol, ${e.score}`, red: () => 'Crveni', yellow: () => 'Žuti', sub: () => 'Izmjena', penmiss: () => 'Promašen penal' };
  return ev.map(e => { const g = ['goal', 'pen', 'own'].includes(e.t); const b = e.team === BARCA; return `<div class="ev ${b ? '' : 'opp'}"><span class="d min" style="${g && b ? 'color:var(--g)' : ''}">${esc(e.min)}</span><span class="i">${ICON(e)}</span><span class="f1"><b>${esc(e.who)}</b>${e.t === 'sub' && e.who2 ? `<span class="mut sm"><br>umjesto ${esc(e.who2)}</span>` : g && e.who2 && e.t === 'goal' ? `<span class="mut sm"><br>asistencija ${esc(e.who2)}</span>` : ''}</span><span class="mut sm" style="text-align:right">${T[e.t](e)}${b ? '' : `<br>${esc(opp(m).name)}`}</span></div>`; }).join('');
}
function stats(m) {
  const f = v => parseFloat(String(v).replace(',', '.')) || 0;
  return m.stats.map(([l, a, b, u]) => `<div style="margin-top:13px"><div class="row sp"><b>${esc(String(a).replace('.', ','))}${u}</b><span class="mut">${esc(l)}</span><b>${esc(String(b).replace('.', ','))}${u}</b></div><div class="bar"><i style="flex:${f(a) + .01}"></i><i style="flex:${f(b) + .01}"></i></div></div>`).join('') || '<p class="mut" style="padding:24px 0">Statistika još nije stigla.</p>';
}
function pitch(ps, o = {}) { return `<div class="pitch">${lines}${ps.map(p => `<div class="slot ${p.c || ''}" style="left:${p.x}%;top:${p.y}%">${jersey(p.gk ? { p: 'barca', t: 'gk' } : o.kit || club(BARCA), { size: 42, num: p.num || '' })}<span>${esc(p.short)}${p.out ? ' ↓' : ''}</span></div>`).join('')}</div>`; }
const gk = ps => ps.map(p => ({ ...p, gk: p.pos === 'G' }));
const kitLabel = m => { const k = kitOf(m); return k.p === 'barca' && KNAME[k.t] ? `${KNAME[k.t]} dres` : 'Poseban dres'; };
// Kupovi: put Barcelone i kostur po kolima. Linije se crtaju samo gdje je par stvarno izvučen.
let cup = 'kup', cupX = null, cupS = 0;
function cupsTab() {
  const all = S.tables.cups || []; if (!all.length) return '<p class="mut" style="padding:24px 0">Parovi kupova još nisu stigli.</p>'; const c = all.find(x => x.id === cup) || all[0];
  const tieB = r => r.ties.find(t => t.a.id === BARCA || t.b.id === BARCA); let out = false;
  const path = c.rounds.map((r, i) => { const t = tieB(r); const started = c.rounds.slice(0, i + 1).some(tieB); if (!t) return out || (!started && r.ties.length) || (started && r.ties.length >= r.size) ? '' : `<div class="path"><span style="width:118px" class="mut">${r.name}</span><span class="mut">${c.fixed ? 'Ako prođe polufinale' : 'Čeka se žrijeb'}</span></div>`;
    const o = t.a.id === BARCA ? t.b : t.a, L = t.legs.map(l => ({ ...l, home: (l.leg === 2 ? t.b.id : t.a.id) === BARCA })); if (t.win && t.win !== BARCA) out = true; const l0 = t.legs.at(-1); const done = t.legs.every(l => l.state === 'post');
    const bs = l => t.a.id === BARCA ? `${l.sa}:${l.sb}` : `${l.sb}:${l.sa}`;
    return `<${done ? `button data-act="match" data-id="${l0.id}"` : 'div'} class="path"><span style="width:118px" class="mut">${r.name}</span>${jersey(club(o.id), { size: 26 })}<span class="f1"><b>${esc(LNAME(o.name))}</b><br><span class="mut sm">${t.legs.map(l => `${dayS(l.date)}${l.state === 'pre' && !l.tbc ? ` u ${hm(l.date)}` : ''}`).join(' i ')}</span></span>${done || l0.state === 'in' ? `<span class="d" style="font-size:26px;${t.win === BARCA ? 'color:var(--ok)' : ''}">${t.legs.map(bs).join(' ')}</span>` : ''}</${done ? 'button' : 'div'}>`; }).join('');
  return `<div class="chips" style="padding:14px 0 6px">${all.map(x => `<button class="${x === c ? 'on' : ''}" data-act="cup" data-k="${x.id}">${esc(x.name)}</button>`).join('')}</div><h2 style="margin:10px 0 2px">Put Barcelone</h2>${path}<h2 style="margin:22px 0 10px">Svi parovi</h2>${bracket(c)}${c.fixed ? '' : `<p class="mut sm" style="margin-top:10px">${c.id === 'kup' ? 'U Kupu kralja se svako kolo izvlači posebno, pa se sljedeći protivnik zna tek nakon žrijeba.' : 'Linije se pojave kad se parovi sljedećeg kola znaju.'}</p>`}`;
}
function bracket(c) {
  const W = c.rounds.length === 2 ? 158 : 186, G = 34, H = 70, V = 12, T = 34; let L = -1; c.rounds.forEach((r, i) => { if (r.ties.length) L = i; });
  if (L < 0) return '<p class="mut">Takmičenje još nije počelo. Parovi se pojave čim budu izvučeni.</p>';
  const ord = []; const isB = t => t.a.id === BARCA || t.b.id === BARCA; ord[L] = [...c.rounds[L].ties].sort((a, b) => isB(b) - isB(a));
  for (let i = L - 1; i >= 0; i--) { const left = [...c.rounds[i].ties]; const take = id => { const k = left.findIndex(t => (t.win || '') === id); return k < 0 ? null : left.splice(k, 1)[0]; }; ord[i] = ord[i + 1].flatMap(t => [take(t.a.id), take(t.b.id)]).filter(Boolean); ord[i].push(...left); }
  const first = ord.findIndex(o => o?.length); const y = []; y[first] = ord[first].map((_, i) => i * (H + V));
  for (let i = first + 1; i <= L; i++) { let nxt = 0; y[i] = ord[i].map(t => { const fs = ord[i - 1].map((f, k) => [f, y[i - 1][k]]).filter(([f]) => f.win && (f.win === t.a.id || f.win === t.b.id)).map(f => f[1]); const p = fs.length ? Math.max(nxt, fs.reduce((a, b) => a + b, 0) / fs.length) : nxt; nxt = p + H + V; return p; }); }
  let tall = Math.max(...y[first].map(v => v + H), ...y[L].map(v => v + H)); for (let i = L + 1; i < c.rounds.length; i++) { const k = c.rounds[i].size; y[i] = Array.from({ length: k }, (_, j) => { if (c.fixed && y[i - 1].length === 2) return (y[i - 1][0] + y[i - 1][1]) / 2; return j * (H + V); }); }
  let ln = '', cards = '';
  c.rounds.slice(first).forEach((r, q) => { const i = q + first, x = q * (W + G); cards += `<div class="rh" style="left:${x}px">${r.name}</div>`;
    y[i].forEach((top, j) => { const t = ord[i]?.[j];
      if (t) { const f = (ord[i - 1] || []).map((g, k) => g.win && (g.win === t.a.id || g.win === t.b.id) ? [k, g.win] : null).filter(Boolean); for (const [k, w] of f) { const y0 = y[i - 1][k] + H / 2 + T, y1 = top + T + H / 2 + (w === t.a.id ? -11 : 9), m = x - G / 2; ln += `<path d="M${x - G} ${y0}H${m}V${y1}H${x}" stroke="${w === BARCA ? 'var(--b)' : '#AEB8D0'}" stroke-width="${w === BARCA ? 2.5 : 1.5}" fill="none"/>`; } cards += tie(t, x, top + T, W, H); }
      else { if (c.fixed) for (const p of y[i - 1]) ln += `<path d="M${x - G} ${p + H / 2 + T}H${x - G / 2}V${top + T + H / 2}H${x}" stroke="#AEB8D0" stroke-width="1.500" fill="none" stroke-dasharray="4 3"/>`; cards += `<div class="tie wait" style="left:${x}px;top:${top + T}px;width:${W}px;height:${H}px">${c.fixed ? 'Pobjednici polufinala' : 'Čeka se žrijeb'}</div>`; } }); });
  const w = (c.rounds.length - first) * (W + G) - G;
  return `<div class="brw" data-x="${Math.max(0, (L - first - (L > first ? .55 : 0)) * (W + G))}"><div class="brk" style="width:${w}px;height:${tall + T + 6}px"><svg class="ln" width="${w}" height="${tall + T + 6}">${ln}</svg>${cards}</div></div>`;
}
function tie(t, x, y, w, h) {
  const b = [t.a, t.b].some(q => q.id === BARCA), one = t.legs.length === 1, l = t.legs[0], done = t.legs.every(q => q.state === 'post');
  const pts = k => t.legs.map(q => q.state === 'pre' ? '' : q[k === 'a' ? 'sa' : 'sb']).join(' ') + (t.legs.at(-1).pa !== undefined ? ` (${t.legs.at(-1)[k === 'a' ? 'pa' : 'pb']})` : '');
  const r = (q, k) => `<div class="t ${t.win ? (t.win === q.id ? 'win' : 'lose') : ''}">${q.id === BARCA || CLUBS.has(q.id) ? jersey(club(q.id), { size: 19 }) : '<span style="width:19px"></span>'}<span class="cut">${esc(LNAME(q.name))}</span><span>${pts(k)}</span></div>`;
  return `<div class="tie ${b ? 'barca' : ''}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${r(t.a, 'a')}${r(t.b, 'b')}${done ? '' : `<div class="dt">${dayS(l.date)}${l.state === 'in' ? ', uživo' : l.tbc ? '' : ` u ${hm(l.date)}`}</div>`}</div>`;
}
function lineups(m) {
  const b = m.home?.id === BARCA ? m.lineups?.home : m.lineups?.away, x = m.home?.id === BARCA ? m.lineups?.away : m.lineups?.home;
  if (!b) { const l = S.last; const lb = l && (l.home.id === BARCA ? l.lineups.home : l.lineups.away); return `<p style="padding:14px 0 12px">Zvanični sastav izlazi oko sat prije početka i stiže kao notifikacija.</p>${lb ? `<h2 style="margin:6px 0 10px">Zadnji sastav, ${esc(lb.formation)}</h2>${pitch(gk(spread(lb.xi)), { kit: kitOf(l) })}` : ''}`; }
  return `<div class="row sp" style="padding:12px 0 10px"><h2>Barcelona, ${esc(b.formation)}</h2><span class="mut sm">${esc(kitLabel(m))}</span></div>${pitch(gk(spread(b.xi)), { kit: kitOf(m) })}<h2 style="margin-top:18px">Klupa</h2><p style="margin-top:4px">${b.bench.map(p => `${esc(p.short)}${p.in ? ' ↑' : ''}`).join(', ')}</p>${x ? `<h2 style="margin-top:18px">${esc(opp(m).name)}, ${esc(x.formation)}</h2><p style="margin-top:4px">${x.xi.map(p => esc(p.short)).join(', ')}</p>` : ''}`;
}
function fixtures() {
  const up = S.schedule.filter(m => m.state !== 'post'), past = S.schedule.filter(m => m.state === 'post').reverse();
  const r = m => `<button class="row g12" ${m.state === 'post' ? `data-act="match" data-id="${m.id}"` : 'disabled'} style="width:100%;min-height:60px;border-bottom:1px solid var(--line)"><span style="width:80px" class="sm"><b>${dayS(m.date)}</b><br><span class="mut">${m.state === 'post' ? 'Kraj' : m.tbc ? 'uskoro' : hm(m.date)}</span></span>${jersey(club(opp(m).id), { size: 28 })}<span class="f1"><b>${esc(opp(m).name)}</b><br><span class="mut sm">${esc(m.league)}, ${m.home.id === BARCA ? 'kod kuće' : 'u gostima'}</span></span>${m.state === 'post' ? `<span class="d" style="font-size:26px">${sc(m)}</span>` : ''}</button>`;
  return `<h2 style="margin:12px 0 4px">Slijedi</h2>${up.slice(0, 12).map(r).join('') || '<p class="mut">Nema zakazanih utakmica.</p>'}<h2 style="margin:22px 0 4px">Odigrano</h2>${past.map(r).join('')}`;
}
function table() {
  const t = S.tables[tbl] || []; return `<div class="chips" style="padding:14px 0 8px"><button class="${tbl === 'liga' ? 'on' : ''}" data-act="tbl" data-k="liga">La Liga</button><button class="${tbl === 'ucl' ? 'on' : ''}" data-act="tbl" data-k="ucl">Liga prvaka</button></div><div class="tr mut sm"><span></span><span class="f1"></span><span class="n">Ut</span><span class="n" style="width:40px">GR</span><span class="n">Bod</span></div>${t.map(trow).join('')}`;
}

// ---------- Vijesti
const TOP = { transferi: 'Transferi', stadion: 'Stadion', povrede: 'Povrede', klub: 'Klub', utakmice: 'Utakmice', glasine: 'Glasina' };
const srcLine = n => `<span class="src ${n.official ? '' : 'o'}">${n.official ? ic('ok', 17) + 'Zvanično, ' : n.topic === 'glasine' ? 'Glasina, ' : ''}${esc(n.source)}${n.by ? `, ${esc(n.by)}` : ''}${n.also.length ? ` i još ${n.also.length}` : ''}, ${ago(n.at, now())}${n.tr ? '' : ', prevod stiže'}</span>`;
const newsRow = n => `<button class="news" data-act="news" data-id="${n.id}"><h2>${esc(n.title)}</h2>${srcLine(n)}</button>`;
const PAGES = [['FC Barcelona Balkan fans', 'https://www.facebook.com/barcabalkan/'], ['Barça Nova', 'https://www.facebook.com/fcbnova2/']];
function newsTab() {
  if (filter === 'glasine') filter = 'transferi';
  const F = [['sve', 'Sve'], ['transferi', 'Transferi'], ['zvanicno', 'Zvanično'], ['stadion', 'Stadion'], ['povrede', 'Povrede'], ['stranice', 'Stranice']];
  const L = S.news.filter(n => filter === 'sve' ? (n.topic !== 'glasine' || n.score >= 5) && now() - new Date(n.at) < 7 * 864e5 : filter === 'zvanicno' ? n.official : filter === 'transferi' ? n.topic === 'transferi' || n.topic === 'glasine' : n.topic === filter);
  const lead = filter === 'sve' ? L.filter(n => now() - new Date(n.at) < 36 * 36e5).sort((a, b) => b.score - a.score)[0] : null;
  let last = '';
  const body = filter === 'stranice' ? pages() : `${lead ? `<button class="st lead" data-act="news" data-id="${lead.id}" style="width:100%"><span class="plate"><h2 style="font-size:20px">${esc(lead.title)}</h2>${srcLine(lead)}</span></button>` : ''}${L.filter(n => n !== lead).map(n => { const d = same(n.at, now()) ? 'Danas' : same(n.at, now() - 864e5) ? 'Jučer' : day(n.at); const h = d !== last ? `<h3 class="mut" style="margin-top:18px;font-weight:500">${d[0].toUpperCase() + d.slice(1)}</h3>` : ''; last = d; return h + newsRow(n); }).join('') || (lead ? '' : `<p class="mut" style="padding:24px 0">${S.newsLoading ? 'Učitavam i prevodim vijesti…' : 'Ovdje trenutno nema ničega bitnog.'}</p>`)}`;
  return `<div class="sec" style="padding-top:calc(20px + var(--st))"><h1>Vijesti</h1></div><div class="chips">${F.map(([k, t]) => `<button class="${k === filter ? 'on' : ''}" data-act="filter" data-k="${k}">${t}</button>`).join('')}</div><div style="padding:0 20px">${body}</div><div class="end"></div>`;
}
function pages() {
  const [n, u] = PAGES[fb]; const w = Math.min(500, Math.max(180, Math.round(view.clientWidth - 40)));
  return `<div class="yn" style="margin-bottom:12px">${PAGES.map((p, i) => `<button class="f1 ${i === fb ? 'on' : ''}" style="padding:0 8px" data-act="fb" data-k="${i}">${i ? 'Barça Nova' : 'Balkan fans'}</button>`).join('')}</div><iframe title="${esc(n)} na Facebooku" loading="lazy" src="https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(u)}&tabs=timeline&width=${w}&height=620&small_header=true&hide_cover=true&adapt_container_width=true"></iframe><a class="btn s" style="margin-top:12px;color:inherit;text-decoration:none" href="${u}" target="_blank" rel="noopener">Otvori na Facebooku</a><p class="mut sm" style="margin-top:12px">${iOS ? 'Objavu šalješ u chat tako što na Facebooku ili Instagramu kopiraš link i zalijepiš ga u poruku.' : 'Objavu šalješ u chat iz Facebooka ili Instagrama: Podijeli, pa izaberi Barcelona.'}</p>`;
}

// ---------- Duel
const sq = id => S.squad.find(p => p.id === id);
const nameOf = id => id === 'none' ? 'Niko' : sq(id)?.short || '?';
function startDraft() {
  const n = S.duel.next; if (!n) return; const saved = n.preds[S.me.id]?.data; const local = LS.get('draft');
  draft = local?.match === n.match.id ? local : { match: n.match.id, formation: saved?.formation || '4-3-3', slots: saved?.slots ? [...saved.slots] : Array(11).fill(null), score: saved?.score ? { ...saved.score } : { h: 1, a: 1 }, scoreSet: !!saved?.score, first: saved?.first || null, quick: { ...saved?.quick }, joker: !!saved?.joker };
  while (draft.slots.length < 11) draft.slots.push(null);
}
const keep = () => { LS.set('draft', draft); render(); };
function duelTab() {
  const o = other(), n = S.duel.next, D = S.duel;
  const top = `<div class="sec" style="padding-top:calc(18px + var(--st))"><div class="sc2"><div>${jersey(S.me.kit, { size: 112, num: S.me.number, name: S.me.name }).replace('class="jersey"', 'class="jersey" style="margin:auto"')}</div><div><div class="d"><span style="color:var(--g)">${D.total[S.me.id]}</span>:${o ? D.total[o.id] : 0}</div><div class="mut sm" style="margin-top:8px">${month(now())} ${D.month[S.me.id]}:${o ? D.month[o.id] : 0}</div></div><div>${o ? jersey(o.kit, { size: 112, num: o.number, name: o.name }).replace('class="jersey"', 'class="jersey" style="margin:auto"') : `<button class="btn s" data-act="invite">Pozovi prijatelja</button>`}</div></div>
    <button class="box row sp" data-act="stake" style="width:100%;margin-top:14px;min-height:48px;padding:8px 14px"><span class="f1">${D.stake ? `<span class="mut sm">Ulog mjeseca</span><br><b>${esc(D.stake.text)}</b>` : 'Dogovorite ulog mjeseca'}</span><span class="lnk">${D.stake ? 'Promijeni' : 'Dodaj'}</span></button></div>`;
  return top + simBox() + (n ? predict(n, o) : '<p class="sec mut">Nema zakazane utakmice.</p>') + motmBox() + played(o) + `<div class="sec"><button class="lnk" data-act="rules">Kako se boduje</button></div><div class="end"></div>`;
}
function simBox() {
  if (!S.proba || !S.last?.lineups?.home) return ''; const s = S.sim, x = opp(S.last).name;
  if (!s) return `<div class="sec"><div class="box"><b>Probna utakmica</b><p style="margin:2px 0 10px">Pogađaj ${esc(S.last.home.name)} – ${esc(S.last.away.name)} kao da još nije odigrana, pa je pusti uživo za jednu minutu.</p><button class="btn b" data-act="sim">Isprobaj</button></div></div>`;
  if (s.live) return `<div class="sec"><div class="st" style="border-radius:8px;padding:14px;display:flex;align-items:center;justify-content:space-between"><span class="plate" style="padding:6px 12px;font-weight:600">${clockTxt(S.live)}</span><span class="d" style="font-size:44px">${sc(S.live)}</span><button class="plate" style="padding:8px 12px;font-weight:600" data-go="chat">U chat</button></div></div>`;
  return `<div class="sec"><div class="box"><b>Probna utakmica</b><p style="margin:2px 0 10px">${s.ready ? 'Prognoza je poslana. Sad pusti utakmicu i prati golove na Početnoj i u Chatu.' : 'Sastavi ekipu, pogodi rezultat i pošalji prognozu ispod.'}</p>${s.ready ? '<button class="btn" data-act="simplay">Pusti utakmicu</button>' : ''}<button class="lnk" data-act="simstop" style="margin-top:6px">Prekini probu</button></div></div>`;
}
function predict(n, o) {
  const m = n.match, t = now(), mine = n.preds[S.me.id], his = o && n.preds[o.id]; const lockX = t >= n.lockXi, lockA = t >= n.lockAll;
  if (!draft || draft.match !== m.id) startDraft();
  const d = lockA ? { ...draft, ...(mine?.data || {}) } : draft; const F = FORM[d.formation] || FORM['4-3-3']; const cnt = d.slots?.filter(Boolean).length || 0;
  const left = ms => { const h = Math.floor(ms / 36e5); return h >= 48 ? `${Math.floor(h / 24)} dana` : h >= 1 ? `${h} h i ${Math.floor(ms % 36e5 / 6e4)} min` : `${Math.max(1, Math.floor(ms / 6e4))} min`; };
  const hisLine = !o ? '' : `<div class="row g8 sm" style="margin-top:12px;color:var(--mut)">${his ? ic('ok', 18) : ic('lock', 18)}<span class="f1">${his ? (his.data ? `${esc(o.name)} je poslao prognozu.` : `${esc(o.name)} je poslao prognozu. Vidiš je kad se zaključa.`) : `${esc(o.name)} još nije poslao prognozu.`}</span>${his?.data ? '<button class="lnk" data-act="his">Pogledaj</button>' : ''}</div>`;
  const jm = D => new Date(D).toISOString().slice(0, 7); const usedJ = (S.duel.jokers[S.me.id] || []).some(j => j.match !== m.id && j.month === jm(m.date));
  return `<div class="sec"><div class="hr"><h2 style="font-size:20px">${esc(m.home.name)} – ${esc(m.away.name)}</h2><div class="mut">${when(m)}</div>${hisLine}</div></div>
  <div class="sec row sp"><h2>Sastav Barcelone</h2><span class="mut sm">${lockX ? 'zaključan' : `${cnt} od 11`}</span></div>
  ${lockX ? '' : `<div class="chips" style="padding:10px 20px">${Object.keys(FORM).map(f => `<button class="${f === d.formation ? 'on' : ''}" data-act="form" data-k="${f}">${f}</button>`).join('')}</div>`}
  <div style="padding:${lockX ? '10px' : '0'} 20px 0"><div class="pitch">${lines}${F.map(([r, x, y], i) => { const p = sq(d.slots?.[i]); const kt = r === 'Golman' ? { p: 'barca', t: 'gk' } : S.sim ? kitOf(S.last) : club(BARCA); return `<button class="slot" ${lockX ? 'disabled' : `data-act="slot" data-i="${i}"`} style="left:${x}%;top:${y}%" aria-label="${r}${p ? ': ' + esc(p.name) : ', prazno'}">${p ? `${jersey(kt, { size: 42, num: p.num || '' })}<span>${esc(p.short)}</span>` : `<span class="e">${lockX ? '' : ic('plus', 20)}</span><span class="r">${r}</span>`}</button>`; }).join('')}</div>
  ${lockX ? '' : `<div class="row sp" style="margin-top:8px"><button class="lnk" data-act="last">Stavi zadnji sastav</button><button class="lnk" data-act="clear" style="color:var(--mut)">Isprazni</button></div>`}</div>
  <div class="sec"><h2>Rezultat</h2><div class="row sp" style="margin-top:8px">${['h', 'a'].map((k, i) => { const tm = i ? m.away : m.home; return `<div><div style="text-align:center;font-weight:600;margin-bottom:4px">${esc(tm.name)}</div><div class="step"><button data-act="st" data-k="${k}" data-v="-1" ${lockA ? 'disabled' : ''} aria-label="Manje golova, ${esc(tm.name)}">${ic('minus')}</button><span class="d ${tm.id === BARCA ? 'me' : ''}">${d.score?.[k] ?? 0}</span><button data-act="st" data-k="${k}" data-v="1" ${lockA ? 'disabled' : ''} aria-label="Više golova, ${esc(tm.name)}">${ic('plus')}</button></div></div>`; }).join('')}</div></div>
  <div class="sec"><button class="set" data-act="first" ${lockA ? 'disabled' : ''}><b>Prvi strijelac Barcelone</b><span class="lnk">${d.first ? esc(nameOf(d.first)) : 'Izaberi'}</span></button>
  ${S.rules.QUICK.map(x => `<div class="set"><b class="f1">${esc(x.text)}</b><span class="yn">${[[true, 'Da'], [false, 'Ne']].map(([v, l]) => `<button class="${d.quick?.[x.id] === v ? 'on' : ''}" data-act="quick" data-k="${x.id}" data-v="${v}" ${lockA ? 'disabled' : ''} aria-pressed="${d.quick?.[x.id] === v}">${l}</button>`).join('')}</span></div>`).join('')}
  <div class="set"><span class="f1"><b>Džoker</b><br><span class="mut sm">${usedJ ? 'Za ovaj mjesec je potrošen' : 'Dupli bodovi, jednom mjesečno'}</span></span><button class="sw" role="switch" aria-label="Džoker" aria-checked="${!!d.joker}" data-act="joker" ${lockA || usedJ ? 'disabled' : ''}></button></div></div>
  <div class="sec">${lockA ? `<div class="box row g8">${ic('lock', 20)}Prognoze su zaključane.</div>` : `<button class="btn" data-act="savepred">${mine?.data ? 'Sačuvaj izmjene' : 'Pošalji prognozu'}</button><p class="mut sm" style="text-align:center;margin-top:8px">${lockX ? `Ostatak se zaključava za ${left(n.lockAll - t)}.` : `Sastav se zaključava za ${left(n.lockXi - t)}, ostalo na početku utakmice.`}</p>`}</div>`;
}
function motmBox() {
  const l = S.last, o = other(); if (!l || now() - Date.parse(l.date) > 5 * 864e5) return ''; const mine = S.duel.motm[S.me.id], his = o && S.duel.motm[o.id];
  return `<div class="sec"><div class="hr"><h2>Igrač utakmice: ${esc(opp(l).name)}</h2><div class="row sp" style="margin-top:6px"><span>${mine ? `Tvoj izbor: <b>${esc(nameOf(mine))}</b>` : 'Ko je bio najbolji?'}${his ? `<br><span class="mut">${mine ? `${esc(o.name)}: ${esc(nameOf(his))}` : `${esc(o.name)} je već glasao`}</span>` : ''}</span><button class="lnk" data-act="motm">${mine ? 'Promijeni' : 'Izaberi'}</button></div></div></div>`;
}
function played(o) {
  if (!S.duel.history.length) return ''; const row = g => { const a = g.pts[S.me.id] ?? 0, b = o ? g.pts[o.id] ?? 0 : 0; const on = open === g.match.id;
    const col = p => { const x = p && g.preds[p.id]; return `<div class="f1"><b>${esc(p?.name || '')}</b>${x?.points?.rows?.map(r => `<div class="row sp sm" style="margin-top:3px"><span class="mut">${esc(r.label)}</span><b>${r.pts}</b></div>`).join('') || '<div class="mut sm">Bez prognoze</div>'}${x?.points?.joker ? '<div class="sm" style="margin-top:3px;color:var(--g);font-weight:600">Džoker, duplo</div>' : ''}${x?.score ? `<div class="mut sm" style="margin-top:3px">Tip ${x.score.h}:${x.score.a}</div>` : ''}</div>`; };
    return `<div style="border-bottom:1px solid var(--line)"><button class="row sp" style="width:100%;min-height:56px" data-act="hist" data-id="${g.match.id}" aria-expanded="${on}"><span class="f1"><b>${esc(g.match.home.name)} ${sc(g.match)} ${esc(g.match.away.name)}</b><br><span class="mut sm">${dayS(g.match.date)}</span></span><span class="d" style="font-size:30px"><span style="${a > b ? 'color:var(--g)' : ''}">${a}</span>:${b}</span></button>${on ? `<div class="row" style="gap:22px;align-items:flex-start;padding:2px 0 14px">${col(P(S.me.id))}${o ? col(o) : ''}</div>` : ''}</div>`; };
  return `<div class="sec"><div class="hr row sp"><h2>Odigrani dueli</h2><span class="mut sm">pobjede ${S.duel.wins[S.me.id]}:${o ? S.duel.wins[o.id] : 0}</span></div>${S.duel.history.slice(0, 30).map(row).join('')}</div>`;
}

// ---------- Chat
function bubble(m) {
  const me = m.player === S.me.id, r = Object.values(m.reacts || {}); const b = m.body;
  if (b.audio) return `<div class="msg ${me ? 'me' : ''} ${r.length ? 'rx' : ''}">${voice(m)}</div>`;
  return `<div class="msg ${me ? 'me' : ''} ${r.length ? 'rx' : ''}"><button class="bub" data-act="react" data-id="${m.id}">${b.text ? linkify(esc(b.text)) : ''}${b.link ? `<a class="lc" href="${esc(b.link.url)}" target="_blank" rel="noopener"><b>${esc(b.link.title || b.link.url)}</b><br><span class="mut sm">${esc(b.link.source || new URL(b.link.url).hostname.replace('www.', ''))}</span></a>` : ''}${r.length ? `<span class="re">${r.map(esc).join('')}</span>` : ''}</button></div>`;
}
// ---------- Glasovne poruke
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const AU = { el: null, id: null, urls: new Map(), load: new Map() };
function voice(m) {
  const a = m.body.audio, on = AU.id === m.id && AU.el, pk = a.peaks?.length ? a.peaks : Array(32).fill(3), f = on ? (AU.el.currentTime / (AU.el.duration || a.dur)) : 0;
  const t = on && AU.el.currentTime > 0 ? AU.el.currentTime : a.dur;
  return `<div class="bub au" data-act="react" data-id="${m.id}"><button class="pl" data-act="play" data-id="${m.id}" aria-label="${on && !AU.el.paused ? 'Pauza' : 'Pusti glasovnu poruku'}">${ic(on && !AU.el.paused ? 'pause' : 'play', 22)}</button><span class="wf" aria-hidden="true">${pk.map((p, i) => `<i class="${i / pk.length < f ? 'on' : ''}" style="height:${4 + p * 2.4}px"></i>`).join('')}</span><span class="du">${mmss(t)}</span>${Object.values(m.reacts || {}).length ? `<span class="re">${Object.values(m.reacts).map(esc).join('')}</span>` : ''}</div>`;
}
const paintVoice = () => { const m = S?.msgs.find(x => x.id === AU.cur); if (!m) return; const el = view.querySelector(`.au[data-id="${m.id}"]`); if (el) el.outerHTML = voice(m); };
async function audioUrl(m) { // snimak se preuzme unaprijed, pa dodir odmah pušta (iPhone to traži)
  if (m.body.audio.src) return m.body.audio.src; if (AU.urls.has(m.id)) return AU.urls.get(m.id);
  if (!AU.load.has(m.id)) AU.load.set(m.id, fetch(`/api/audio?id=${m.body.audio.id}`, { headers: { 'x-key': key } }).then(r => { if (!r.ok) throw new Error(); return r.blob(); }).then(b => { const u = URL.createObjectURL(b); AU.urls.set(m.id, u); return u; }).finally(() => AU.load.delete(m.id)));
  return AU.load.get(m.id);
}
const prefetchVoice = () => S?.msgs.filter(m => m.body?.audio && !m.body.audio.src).slice(-12).forEach(m => audioUrl(m).catch(() => {}));
function playVoice(t) {
  const id = +t.dataset.id, m = S.msgs.find(x => x.id === id); if (!m) return;
  const a = AU.el ||= new Audio(); a.preload = 'auto';
  if (AU.cur === id && AU.id === id) { if (a.paused) a.play().catch(() => {}); else a.pause(); return paintVoice(); }
  const prev = AU.cur; a.pause(); AU.cur = id; AU.id = id; const pm = prev && S.msgs.find(x => x.id === prev), pel = pm && view.querySelector(`.au[data-id="${prev}"]`); if (pel) pel.outerHTML = voice(pm);
  a.ontimeupdate = paintVoice; a.onpause = a.onplay = paintVoice; a.onended = () => { AU.id = null; paintVoice(); AU.cur = null; };
  const ready = AU.urls.get(id) || m.body.audio.src;
  if (ready) { a.src = ready; a.play().catch(() => toast('Snimak se ne može pustiti.')); return paintVoice(); }
  a.src = SILENT; a.play().catch(() => {}); // otključa zvuk dok traje dodir, pa pusti kad stigne
  t.classList.add('wait'); audioUrl(m).then(u => { if (AU.cur !== id) return; a.src = u; return a.play(); }).catch(() => { toast('Snimak se nije preuzeo. Provjeri internet.'); AU.id = AU.cur = null; }).finally(paintVoice);
}
const SILENT = (() => { const n = 800, b = new DataView(new ArrayBuffer(44 + n)); const w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); })();
let rec = null;
function recBar() {
  const lv = rec?.r ? rec.r.level : 0;
  return `<div class="rec">${rec.busy ? '<span class="f1 mut">Šaljem glasovnu poruku</span>' : `<button type="button" class="ri" data-r="x" aria-label="Obriši snimak">${ic('trash')}</button><span class="dot"></span><span class="rt">${mmss(rec.r?.sec || 0)}</span><span class="lv f1" aria-hidden="true">${[0.5, 0.8, 1, 0.7, 0.9, 0.6, 1, 0.75].map(k => `<i style="height:${6 + Math.round(lv * k * 22)}px"></i>`).join('')}</span><span class="mut sm">do ${MAX_SEC / 60} min</span>`}<button type="button" class="go" data-r="send" aria-label="Pošalji glasovnu poruku" ${rec.busy ? 'disabled' : ''}>${ic('send')}</button></div>`;
}
function recShow() { const f = comp.querySelector('form'), box = comp.querySelector('.recbox'); f.hidden = !!rec; box.hidden = !rec; if (rec) box.innerHTML = recBar(); }
async function recStart() {
  if (rec) return; rec = { r: null }; recShow();
  try { rec.r = await startRec(); } catch (e) { rec = null; recShow(); return toast(e.message || 'Snimanje nije uspjelo.'); }
  if (!rec) { /* otkazano dok je čekalo dozvolu */ return; }
  navigator.vibrate?.(30); rec.t = setInterval(() => { if (!rec?.r) return; if (rec.r.sec >= MAX_SEC) return recSend(); const b = comp.querySelector('.recbox'); if (b && !rec.busy) b.innerHTML = recBar(); }, 150);
}
function recCancel() { if (!rec) return; clearInterval(rec.t); rec.r?.cancel(); rec = null; recShow(); }
async function recSend() {
  if (!rec?.r || rec.busy) return; clearInterval(rec.t); rec.busy = true; recShow();
  try { const v = rec.out ||= await rec.r.stop(); if (v.dur < 0.6) { rec = null; recShow(); return toast('Drži duže, snimak je prekratak.'); }
    const ok = await send({ audio: v.b64, dur: v.dur, peaks: v.peaks }); if (ok) { const m = S.msgs.at(-1); if (m?.body.audio) AU.urls.set(m.id, URL.createObjectURL(v.blob)); rec = null; } else rec.busy = false; }
  catch (e) { rec.busy = false; toast('Snimak nije uspio.'); }
  recShow();
}
const linkify = h => h.replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener" style="color:inherit">$2</a>');
function card(m) {
  const b = m.body; const hid = S.me.prefs.spoiler && !reveal && now() - new Date(m.at) < 24 * 36e5 && ['goal', 'red', 'ft'].includes(m.kind);
  if (hid) return `<button class="info" data-act="reveal" style="display:block;width:calc(100% - 20px);color:var(--b)">Događaj s utakmice je skriven. Otkrij</button>`;
  if (m.kind === 'goal') return `<div class="goal ${b.ours ? 'st' : 'opp'}" style="color:#fff"><span class="plate">${ic('ball', 20)}${esc(b.who)}, ${esc(b.min)}</span><span class="d">${esc(b.score)}</span></div>`;
  if (m.kind === 'red') return `<div class="info row g8" style="justify-content:center"><i class="card"></i>Crveni karton, ${esc(b.who)}, ${esc(b.min)}</div>`;
  if (m.kind === 'lineup') return `<div class="box" style="margin:14px 0 8px"><b>${esc(b.text)}</b><br>${esc((b.names || []).join(', '))}${(b.cmp || []).map(c => `<div class="cmp"><b>${esc(c.name)} je pogodio ${c.n} od 11</b>${c.miss.length ? `<br><span class="mut sm">Promašio: ${esc(c.miss.join(', '))}</span>` : '<br><span class="sm" style="color:var(--ok)">Svih jedanaest!</span>'}</div>`).join('')}</div>`;
  if (m.kind === 'ft') return `<button class="box" data-go="duel" style="display:block;width:100%;margin:14px 0 8px;text-align:center"><b style="font-size:17px">Kraj: ${esc(b.vs)} ${esc(b.score)}</b>${b.tips ? `<br><span class="mut sm">Prognoze: ${esc(b.tips)}</span>` : ''}${b.duel ? `<br>Duel: ${esc(b.duel)}` : ''}${b.lead ? `<br><b>${esc(b.lead)}</b>` : ''}</button>`;
  return `<div class="info">${esc(b.text)}</div>`;
}
function chatHead() {
  const o = other(), l = S.live && isLive(S.live) ? S.live : null;
  return `<header class="row sp" style="padding:calc(12px + var(--st)) 20px 12px;border-bottom:1px solid var(--line);position:sticky;top:0;background:#fff;z-index:3"><span class="row g12">${o ? jersey(o.kit, { size: 46, num: o.number }) : ''}<span><span class="d" style="font-size:32px;display:block">${o ? esc(o.name) : 'Chat'}</span><span class="sm" style="color:${o?.online ? 'var(--ok)' : 'var(--mut)'};font-weight:500" id="pres">${o ? (S.proba ? 'probni igrač' : o.online ? 'u aplikaciji' : 'nije u aplikaciji') : 'Čeka se prijatelj'}</span></span></span>${l ? `<button data-go="utakmica" style="text-align:right"><span class="d" style="font-size:32px;display:block">${sc(l)}</span><span class="mut sm">${clockTxt(l)}</span></button>` : ''}</header>`;
}
function msgsHtml() {
  let last = 0; const o = other(); const ms = S.msgs; const mine = [...ms].reverse().find(m => m.player === S.me.id);
  return ms.map(m => { const gap = new Date(m.at) - last > 45 * 6e4; last = new Date(m.at); return (gap ? `<div class="tm">${same(m.at, Date.now()) ? 'Danas' : day(m.at)} u ${hm(m.at)}</div>` : '') + (m.kind === 'text' ? bubble(m) : card(m)) + (m === mine && o && o.seen >= m.id ? '<div class="who">Viđeno</div>' : ''); }).join('') || `<div class="ph"><p class="mut">${o ? 'Napiši prvu poruku. Golovi i sastavi će stizati ovdje sami.' : 'Kad prijatelj uđe preko poziva, ovdje pišete jedan drugom.'}</p></div>`;
}
function chatTab() { return `${chatHead()}<div id="msgs" style="padding:4px 16px 14px">${msgsHtml()}</div>`; }
const down = () => { view.scrollTop = view.scrollHeight; };
function mountComposer() {
  const on = tab === 'chat' && S; comp.hidden = !on; if (!on) recCancel(); if (!on || comp.firstChild) return;
  comp.innerHTML = `<form><textarea rows="1" placeholder="Napiši poruku" aria-label="Poruka" maxlength="1000"></textarea><button class="go" aria-label="Pošalji"></button></form><div class="recbox" hidden></div>`;
  const f = comp.querySelector('form'), a = f.querySelector('textarea'), g = f.querySelector('.go'), box = comp.querySelector('.recbox'); a.value = LS.get('txt') || '';
  const btn = () => { const t = !!a.value.trim(); if (g.dataset.m === String(t)) return; g.dataset.m = t; g.innerHTML = ic(t ? 'send' : 'mic'); g.setAttribute('aria-label', t ? 'Pošalji' : 'Snimi glasovnu poruku'); };
  box.onclick = e => { const r = e.target.closest('[data-r]')?.dataset.r; if (r === 'x') recCancel(); if (r === 'send') recSend(); };
  a.oninput = () => { LS.set('txt', a.value); btn(); a.style.height = '48px'; a.style.height = Math.min(120, a.scrollHeight + 2) + 'px'; }; btn(); a.onfocus = () => setTimeout(down, 250);
  a.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); f.requestSubmit(); } };
  f.onsubmit = async e => { e.preventDefault(); const t = a.value.trim(); if (!t) return recStart(); a.value = ''; a.oninput(); if (!(await send({ text: t }))) { a.value = t; a.oninput(); } a.focus(); };
}
async function send(b) { try { const m = await api('msg', b); if (!S.msgs.some(x => x.id === m.id)) S.msgs.push(m); if (tab === 'chat') { $('#msgs').innerHTML = msgsHtml(); down(); } return true; } catch (e) { toast(e.message); return false; } }
const lastId = () => S.msgs.at(-1)?.id || 0; const mySeen = () => Math.max(S.me.seen, LS.get('seen') || 0);
const unread = () => S.msgs.filter(m => m.id > mySeen() && m.player !== S.me.id).length;
function markSeen() { if (document.visibilityState === 'visible') navigator.serviceWorker?.ready.then(r => r.getNotifications({ tag: 'chat' })).then(ns => ns.forEach(n => n.close())).catch(() => {}); const id = lastId(); if (id > mySeen() && document.visibilityState === 'visible') { LS.set('seen', id); S.me.seen = id; api('seen', { id }).catch(() => {}); } }

// ---------- Prozori
const show = h => { sheet.innerHTML = `<div role="dialog" aria-modal="true">${h}</div>`; sheet.hidden = false; }; const close = () => { sheet.hidden = true; sheet.innerHTML = ''; pick = null; };
let pick = null;
function players(title, cb, o = {}) {
  pick = cb; const G = [['G', 'Golmani'], ['D', 'Odbrana'], ['M', 'Vezni red'], ['F', 'Napad']]; const ord = o.pos ? [...G.filter(g => g[0] === o.pos), ...G.filter(g => g[0] !== o.pos)] : G;
  show(`<div class="row sp"><h2 style="font-size:21px">${title}</h2><button class="icon" data-act="close" aria-label="Zatvori">${ic('x')}</button></div>${o.extra || ''}${ord.map(([k, t]) => `<h3 class="mut" style="margin-top:16px;font-weight:500">${t}</h3>${S.squad.filter(p => p.pos === k).map(p => `<button class="pl" data-act="pick" data-id="${p.id}">${jersey(p.pos === 'G' ? { p: 'barca', t: 'gk' } : club(BARCA), { size: 32, num: p.num || '' })}<span class="f1">${esc(p.name)}</span>${o.used?.includes(p.id) ? '<span class="mut sm">u sastavu</span>' : ''}</button>`).join('')}`).join('')}`);
}
const ua = navigator.userAgent, iOS = /iPhone|iPad/.test(ua), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
async function pushState() { if (!('serviceWorker' in navigator) || !('PushManager' in window)) return iOS && !standalone ? 'install' : 'no'; if (Notification.permission === 'denied') return 'denied'; const r = await navigator.serviceWorker.getRegistration(); return (await r?.pushManager.getSubscription()) ? 'on' : 'off'; }
async function enablePush() {
  if ((await Notification.requestPermission()) !== 'granted') { toast('Notifikacije su blokirane u postavkama telefona.'); return false; }
  const r = await navigator.serviceWorker.ready; const b = atob(S.vapid.replace(/-/g, '+').replace(/_/g, '/')); const k = Uint8Array.from(b, c => c.charCodeAt(0));
  let s = await r.pushManager.getSubscription(); if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
  await api('sub', { sub: s.toJSON() }); return true;
}
let PS = null; // stanje notifikacija na ovom telefonu
async function readPush() { const v = await pushState(); if (v !== PS) { PS = v; if (tab === 'postavke') render(); } }
function settingsTab() {
  const p = S.me.prefs; const sw = (k, on, l, d) => `<div class="set"><span class="f1"><b>${l}</b>${d ? `<br><span class="mut sm">${d}</span>` : ''}</span><button class="sw" role="switch" aria-label="${l}" aria-checked="${on}" data-act="pref" data-k="${k}"></button></div>`;
  return `<div class="sec" style="padding-top:calc(20px + var(--st))"><h1>Postavke</h1>
  <button class="set" data-act="editkit" style="margin-top:10px"><span class="row g12">${jersey(S.me.kit, { size: 50, num: S.me.number })}<b>${esc(S.me.name)}, broj ${S.me.number}</b></span><span class="lnk">Promijeni dres</span></button>
  <h2 style="margin:24px 0 2px">Ažuriranje</h2>
  ${NV ? `<div class="box" style="margin:10px 0"><b>Nova verzija ${esc(NV.version)}</b>${(NV.notes || []).map(n => `<p style="margin-top:4px">${esc(n)}</p>`).join('')}<button class="btn" style="margin-top:12px" data-act="doupdate">Ažuriraj sada</button></div>` : ''}
  <div class="set"><span class="f1"><b>Ažuriraj automatski</b><br><span class="mut sm">Nova verzija se preuzme sama kad otvoriš aplikaciju</span></span><button class="sw" role="switch" aria-label="Ažuriraj automatski" aria-checked="${autoUpd()}" data-act="auto"></button></div>
  <button class="set" data-act="update"><span><b>Verzija ${window.APP_VERSION}</b></span><span class="lnk">Provjeri ažuriranje</span></button>
  <h2 style="margin:24px 0 2px">Notifikacije</h2>
  ${S.proba ? '<p class="box" style="margin:12px 0">Notifikacije, pravi chat i poziv za Nuriju rade kad povežemo bazu.</p>' : PS === 'on' ? `<button class="set" data-act="testpush"><b>Uključene na ovom telefonu</b><span class="lnk">Isprobaj</span></button>` : PS === 'off' ? `<button class="btn" data-act="push" style="margin:12px 0">Uključi notifikacije</button>` : PS ? `<p class="box" style="margin:12px 0">${PS === 'install' ? 'Na iPhoneu prvo dodaj aplikaciju na početni ekran: Podijeli, pa Dodaj na početni ekran.' : PS === 'denied' ? 'Notifikacije su blokirane. Dozvoli ih u postavkama telefona za ovu aplikaciju.' : 'Ovaj preglednik ne podržava notifikacije.'}</p>` : ''}
  ${sw('match', p.match !== false, 'Golovi, sastav i kartoni')}${sw('news', p.news !== false, 'Najbitnije vijesti', 'Najviše četiri dnevno')}
  <div class="set"><span class="f1"><b>Odgodi golove</b><br><span class="mut sm">Da ne stignu prije TV prijenosa</span></span><select class="inp" style="width:auto;height:44px;font-size:16px" data-chg="delay" aria-label="Odgoda">${[[0, 'Odmah'], [30, '30 s'], [60, '1 min'], [120, '2 min'], [180, '3 min']].map(([v, l]) => `<option value="${v}" ${v === (p.delay || 0) ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  <h2 style="margin:24px 0 2px">Ostalo</h2>
  ${sw('spoiler', !!p.spoiler, 'Sakrij rezultate', 'Kad utakmicu gledaš kasnije')}
  ${S.invite ? '<button class="set" data-act="invite"><b>Poziv za prijatelja</b><span class="lnk">Pošalji</span></button>' : ''}
  ${S.proba ? '<button class="set" data-act="wipe"><span class="f1"><b>Obriši probne podatke</b><br><span class="mut sm">Dres, poruke i prognoze na ovom telefonu</span></span><span class="lnk">Obriši</span></button>' : `<div class="set"><span class="f1"><b>E-mail za prevod</b><br><span class="mut sm">Nije obavezno. Povećava dnevni limit besplatnog prevoda.</span></span><button class="lnk" data-act="email">${S.email ? 'Promijeni' : 'Dodaj'}</button></div>
  <button class="set" data-act="mykey"><span class="f1"><b>Moj link za drugi telefon</b><br><span class="mut sm">Ne šalji ga nikome, s njim se ulazi kao ti</span></span><span class="lnk">Kopiraj</span></button>`}</div><div class="end"></div>`;
}
function newsSheet(n) {
  show(`<div class="row sp"><span class="mut">${TOP[n.topic] || ''}</span><button class="icon" data-act="close" aria-label="Zatvori">${ic('x')}</button></div><h2 style="font-size:24px;margin-top:4px">${esc(n.title)}</h2>${srcLine(n)}${n.descr ? `<p style="margin-top:12px;font-size:17px">${esc(n.descr)}</p>` : ''}${n.also.length ? `<p class="mut sm" style="margin-top:10px">Objavili su i: ${n.also.map(esc).join(', ')}</p>` : ''}${isP() || /youtube\.com|youtu\.be|\/video\//.test(n.url) ? '' : `<button class="btn" style="margin-top:18px" data-act="paper" data-id="${esc(n.id)}">Prevedi cijeli članak</button>`}<a class="btn b" style="margin-top:10px;text-decoration:none" href="${esc(n.url)}" target="_blank" rel="noopener">${/youtube\.com|youtu\.be/.test(n.url) ? 'Pogledaj video na YouTubeu' : 'Pročitaj na izvoru'}</a><button class="btn s" style="margin-top:10px" data-act="tochat" data-id="${n.id}">Pošalji u chat</button>`);
}
// ---------- Cijeli članak, preveden, na bijelom papiru
const LANG = { en: 'engleskog', es: 'španskog', ca: 'katalonskog', fr: 'francuskog', it: 'italijanskog', de: 'njemačkog' };
let pp = null;
function paperHtml() {
  const { n, a, err, orig } = pp, src = `${esc(n.source)}, ${day(n.at)} u ${hm(n.at)}`;
  const body = err ? `<p class="pp-err">${esc(err)}</p>` : !a ? `<p class="mut" style="margin-top:22px">Prevodim članak…</p>${'<span class="pp-sk"></span>'.repeat(7)}`
    : a.paras.map(p => { const t = orig ? p.o : p.t || p.l; const tag = p.h ? 'h2' : 'p'; return t ? `<${tag}>${esc(t)}</${tag}>` : `<${tag} class="pp-wait">${esc(p.o)}</${tag}>`; }).join('') + (a.cut ? '<p class="mut sm">Članak je duži. Ostatak pročitaj na izvoru.</p>' : '');
  const lang = LANG[n.lang] || 'stranog jezika';
  return `<div class="pp-bar"><button class="icon" data-act="ppclose" aria-label="Zatvori">${ic('back')}</button><span class="f1"></span>${a && !err ? `<button class="lnk" data-act="pporig">${orig ? 'Prikaži prevod' : 'Prikaži original'}</button>` : ''}</div>
  <article class="pp"><span class="pp-tag">${orig ? `Original, s ${lang}` : `Prevedeno s ${lang} na bosanski`}</span><h1>${esc(n.title)}</h1><p class="pp-src">${src}</p>${body}
  <p class="pp-note">${orig ? '' : 'Mašinski prevod. Imena i brojevi su ostavljeni kao u originalu. '}<a href="${esc(n.url)}" target="_blank" rel="noopener">Otvori original na izvoru</a></p></article>`;
}
function paperShow() { let el = $('#paper'); if (!pp) { el?.remove(); return; } if (!el) { el = document.createElement('div'); el.id = 'paper'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Preveden članak'); document.body.append(el); } const y = el.scrollTop; el.innerHTML = paperHtml(); el.scrollTop = y; }
async function paperOpen(id) {
  const n = S.news.find(x => x.id === id); if (!n) return; close(); pp = { n, a: null }; history.pushState({ pp: 1 }, '', location.hash); paperShow();
  try { const a = await api(`article?id=${encodeURIComponent(id)}`); if (pp?.n !== n) return; pp.a = a; paperShow();
    for (const p of a.paras) { if (p.t || pp?.n !== n) continue; try { p.l = (await Promise.all(chunksBs(p.o).map(c => translate(c, a.lang, S.email)))).join(' '); paperShow(); } catch (e) { if (e.quota) { toast('Dnevni limit prevoda je potrošen. Ostatak je u originalu.'); break; } } } }
  catch (e) { if (pp?.n === n) { pp.err = e.message; paperShow(); } }
}
const chunksBs = p => p.length <= 450 ? [p] : (p.match(/[^.!?]+[.!?]+["”»)]*\s*|[^.!?]+$/g) || [p]).reduce((o, x) => { if (o.length && (o.at(-1) + x).length <= 450) o[o.length - 1] += x; else o.push(x); return o; }, []).map(s => s.trim()).filter(Boolean);
function paperClose() { if (!pp) return; pp = null; paperShow(); }
addEventListener('popstate', () => { if (pp) paperClose(); });
const ask = (t, v, ph, btn, cb, type = 'text') => { pick = cb; show(`<form data-form="ask"><h2 style="font-size:21px">${t}</h2><input class="inp" name="v" type="${type}" value="${esc(v || '')}" placeholder="${esc(ph)}" maxlength="120" style="margin-top:14px" autocomplete="off"><button class="btn" style="margin-top:12px">${btn}</button></form>`); sheet.querySelector('input').focus(); };
async function invite() {
  const u = `${location.origin}/#poziv=${S.invite}`; const d = { title: 'Barcelona', text: `${S.me.name} te zove u aplikaciju Barcelona. Izaberi svoj dres:`, url: u };
  try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(u); toast('Link je kopiran.'); } } catch (e) { if (e.name !== 'AbortError') show(`<h2>Poziv za prijatelja</h2><p style="margin-top:10px;overflow-wrap:anywhere;user-select:all">${esc(u)}</p>`); }
}

// ---------- Dres (prvi ulazak i izmjena)
const COL = ['#0B3FA0', '#A5113D', '#F5BC1B', '#14204A', '#ffffff', '#111111', '#157A45', '#2FB3C4', '#E8641B', '#7A3DB8', '#EE7FA8', '#8B94AF'];
let kit = null;
function kitForm(edit) {
  const k = kit.kit; const pv = jersey(k, { size: 232, num: kit.number || '', name: kit.name }).replace('class="jersey"', 'class="jersey" id="pv" style="margin:0 auto"');
  return `<div class="${edit ? '' : 'sec'}" style="${edit ? '' : 'padding-top:calc(26px + var(--st));padding-bottom:28px'}"><h1 style="text-align:center">${edit ? 'Tvoj dres' : 'Izaberi svoj dres'}</h1>${!edit && kit.invite ? '<p class="mut" style="text-align:center;margin-top:8px">Pozvan si u duel. Samo vas dvojica imate pristup.</p>' : ''}<div id="pvw" style="margin:14px 0 10px">${pv}</div>
  <form data-form="kit"><div class="row g12"><div class="f1"><label for="kn">Ime</label><input id="kn" class="inp" name="name" maxlength="14" value="${esc(kit.name)}" autocomplete="off"></div><div style="width:96px"><label for="kb">Broj</label><input id="kb" class="inp" name="number" inputmode="numeric" maxlength="2" value="${esc(kit.number)}" autocomplete="off"></div></div>
  <label style="margin-top:16px">Barcelona ${esc(kitsNow().season.replace('–', '/'))}</label><div class="kitrow">${Object.keys(KNAME).filter(t => kitsNow().kits[t]).map(t => `<button type="button" class="${k.p === 'barca' && k.t === t ? 'on' : ''}" data-act="team" data-k="${t}" aria-pressed="${k.p === 'barca' && k.t === t}">${jersey({ p: 'barca', t }, { size: 58 })}${KNAME[t]}</button>`).join('')}</div><label style="margin-top:18px">Ili svoj kroj</label><div class="pat">${[['stripes', 'Pruge'], ['half', 'Pola-pola'], ['plain', 'Jednobojan'], ['sash', 'Lenta'], ['hoops', 'Vodoravne pruge']].map(([p, l]) => `<button type="button" class="${k.p === p ? 'on' : ''}" data-act="pat" data-k="${p}" aria-label="${l}" aria-pressed="${k.p === p}">${jersey({ a: k.a || '#0B3FA0', b: k.b || '#A5113D', p }, { size: 40 })}</button>`).join('')}</div>
  ${k.p === 'barca' ? '' : [['a', 'Prva boja'], ['b', 'Druga boja']].filter(c => c[0] === 'a' || k.p !== 'plain').map(([c, l]) => `<label style="margin-top:16px">${l}</label><div class="sws">${COL.map(x => `<button type="button" style="background:${x}" class="${k[c] === x ? 'on' : ''}" data-act="col" data-c="${c}" data-k="${x}" aria-label="Boja ${x}" aria-pressed="${k[c] === x}"></button>`).join('')}</div>`).join('')}
  <button class="btn" style="margin-top:22px">${edit ? 'Sačuvaj dres' : 'Obuci dres'}</button></form>${edit ? '' : '<button class="lnk" data-act="haskey" style="display:flex;margin:16px auto 0">Već imam dres na drugom telefonu</button>'}</div>`;
}
const redrawKit = () => { if (kit.edit) { const s = sheet.firstChild?.scrollTop || 0; show(kitForm(true)); sheet.firstChild.scrollTop = s; } else { const s = view.scrollTop; view.innerHTML = kitForm(); view.scrollTop = s; } };
const readKit = () => { const f = document.querySelector('[data-form=kit]'); if (f) { kit.name = f.name.value; kit.number = f.number.value.replace(/\D/g, ''); } };

// ---------- Crtanje i petlja
function render(force) {
  if (!S) return; nav.hidden = false;
  nav.innerHTML = TABS.map(([k, t, i]) => { const u = k === 'chat' ? unread() : k === 'duel' && S.duel.next && !S.duel.next.preds[S.me.id] && Date.parse(S.duel.next.match.date) - now() < 2 * 864e5 && now() < S.duel.next.lockAll ? '!' : k === 'postavke' && NV ? '1' : 0; return `<button class="${k === tab ? 'on' : ''}" data-go="${k}" ${k === tab ? 'aria-current="page"' : ''}>${ic(i)}<span>${t}</span>${u && k !== tab ? `<span class="dot">${u}</span>` : ''}</button>`; }).join('');
  mountComposer();
  if (tab === 'vijesti' && filter === 'stranice' && !force && view.querySelector('iframe')) return;
  const y = view.scrollTop, bottom = view.scrollHeight - view.clientHeight - y < 80;
  view.innerHTML = { pocetna: home, utakmica: matchTab, vijesti: newsTab, duel: duelTab, chat: chatTab, postavke: settingsTab }[tab]();
  if (tab === 'chat') { markSeen(); prefetchVoice(); if (force || bottom) down(); else view.scrollTop = y; } else view.scrollTop = force ? 0 : y;
  const bw = view.querySelector('.brw'); if (bw && cupX !== cup) { bw.scrollLeft = +bw.dataset.x; cupX = cup; } else if (bw) bw.scrollLeft = cupS; if (bw) bw.onscroll = () => { cupS = bw.scrollLeft; }; if (!bw) cupX = null;
  document.querySelector('meta[name=theme-color]').content = ['pocetna', 'utakmica'].includes(tab) ? '#0B3FA0' : '#ffffff';
}
function go(t, o = {}) { tab = t; if (t === 'postavke') readPush(); if (o.sub) sub = o.sub; else if (t !== 'utakmica') { sub = null; shown = null; } history.replaceState(null, '', '#' + t); render(true); if (t === 'chat') poll(); }
// Što server nije stigao prevesti, prevede telefon i zapamti.
const TR = LS.get('tr') || {}; let trBusy = false;
const applyTr = s => { for (const n of s.news) if (!n.tr && TR[n.id]) { n.title = TR[n.id][0]; n.descr = TR[n.id][1]; n.tr = true; } };
async function translateHere() {
  if (trBusy || (LS.get('trStop') || 0) > Date.now()) return; const todo = S.news.filter(n => !n.tr).slice(0, 12); if (!todo.length) return; trBusy = true;
  try { for (const n of todo) { const t = await translate(short(n.title, 200), n.lang, S.email); TR[n.id] = [t, '']; applyTr(S); if (n.descr0) { TR[n.id][1] = n.descr = await translate(short(n.descr0, 230), n.lang, S.email); } } } catch (e) { if (e.quota) LS.set('trStop', Date.now() + 36e5); }
  trBusy = false; const keep = Object.entries(TR).slice(-120); LS.set('tr', Object.fromEntries(keep)); if (['pocetna', 'vijesti'].includes(tab)) render();
}
async function load() {
  try { const s = await api('state'); skew = s.now - Date.now(); if (Math.abs(skew) < 5000) skew = 0; S = s; applyTr(S); offline = false; LS.set('state', { ...s, msgs: s.msgs.slice(-40) }); render(); translateHere(); }
  catch (e) { if (e.status === 401) { dropKey(); S = null; return start(); } if (!S) fail(e); else if (!offline) { offline = true; toast('Nema veze. Prikazujem zadnje podatke.'); } }
}
function fail(e) { view.innerHTML = `<div class="ph"><div>${jersey(club(BARCA), { size: 120 }).replace('class="jersey"', 'class="jersey" style="margin:0 auto 18px"')}<h2>${e.code === 'NO_DB' ? 'Baza još nije povezana' : 'Server ne odgovara'}</h2><p class="mut" style="margin:8px 0 18px">${e.code === 'NO_DB' ? 'U Vercelu otvori projekat, zatim Storage, dodaj Supabase i poveži ga s ovim projektom. Onda pokreni Redeploy.' : esc(e.message)}</p><button class="btn" data-act="reload">Pokušaj ponovo</button></div></div>`; }
let pt, polling = false;
async function poll() {
  clearTimeout(pt); if (!key || !S || document.visibilityState !== 'visible') return;
  if (!polling) { polling = true;
    try { const a = lastId(); const r = await api(`poll?after=${a}`); offline = false; let ch = false;
      for (const m of r.msgs) if (!S.msgs.some(x => x.id === m.id)) { S.msgs.push(m); ch = true; }
      for (const m of S.msgs) if (r.reacts[m.id] && JSON.stringify(r.reacts[m.id]) !== JSON.stringify(m.reacts)) { m.reacts = r.reacts[m.id]; ch = true; }
      const o = other(); if (r.other && o && (o.online !== r.other.online || o.seen !== r.other.seen)) { Object.assign(o, r.other); ch = true; }
      if (r.rev !== S.rev) await load(); else if (ch) render();
    } catch {} polling = false; }
  pt = setTimeout(poll, tab === 'chat' ? 3500 : S.live && isLive(S.live) ? 12000 : 25000);
}
setInterval(() => { if (S && tab === 'pocetna' && document.visibilityState === 'visible') render(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (S && tab === 'chat') markSeen(); poll(); checkVersion(); } });

const act = {
  close, invite, ios: () => iosGuide(), reload: () => start(), reveal: () => { reveal = true; render(); },
  match: async t => { try { shown = S.last?.id === t.dataset.id ? S.last : await api('match?id=' + t.dataset.id); sub = 'tok'; tab = 'utakmica'; render(true); } catch (e) { toast(e.message); } },
  back: () => { shown = null; sub = 'raspored'; render(true); }, sub: t => { sub = t.dataset.k; render(); }, tbl: t => { tbl = t.dataset.k; render(); }, cup: t => { cup = t.dataset.k; render(); },
  filter: t => { filter = t.dataset.k; const x = view.querySelector('.chips')?.scrollLeft; render(true); view.querySelector('.chips').scrollLeft = x; }, fb: t => { fb = +t.dataset.k; render(true); },
  paper: t => paperOpen(t.dataset.id), ppclose: () => history.back(), pporig: () => { pp.orig = !pp.orig; paperShow(); },
  news: t => newsSheet(S.news.find(n => n.id === t.dataset.id)), tochat: async t => { const n = S.news.find(x => x.id === t.dataset.id); close(); if (await send({ text: '', link: { url: n.url, title: n.title, source: n.source } })) toast('Poslano u chat.'); },
  form: t => { draft.formation = t.dataset.k; keep(); }, clear: () => { draft.slots = Array(11).fill(null); keep(); },
  sim: () => { PB.simStart(); draft = null; LS.del('draft'); load(); }, simstop: () => { PB.simStop(); draft = null; LS.del('draft'); load(); }, simplay: () => { PB.simPlay(); tab = 'chat'; render(true); },
  last: () => { if (S.sim) return toast('U probi bi to bio tačan odgovor. Sastavi sam.'); const l = S.last, b = l && (l.home.id === BARCA ? l.lineups.home : l.lineups.away); if (!b) return toast('Zadnji sastav nije dostupan.'); if (FORM[b.formation]) draft.formation = b.formation;
    const ids = new Set(S.squad.map(p => p.id)); const left = spread(b.xi).filter(p => ids.has(p.id)); const F = FORM[draft.formation]; draft.slots = Array(11).fill(null);
    const pairs = F.flatMap(([, x, y], i) => left.map(p => [Math.hypot(p.x - x, (p.y - y) * 1.6), i, p.id])).sort((a, b) => a[0] - b[0]); const used = new Set(); for (const [, i, id] of pairs) if (!draft.slots[i] && !used.has(id)) { draft.slots[i] = id; used.add(id); } keep(); },
  slot: t => { const i = +t.dataset.i, r = FORM[draft.formation][i][0]; players(r, id => { const j = draft.slots.indexOf(id); if (j >= 0) draft.slots[j] = draft.slots[i]; draft.slots[i] = id; keep(); }, { pos: ROLE[r] || 'M', used: draft.slots, extra: draft.slots[i] ? '<button class="lnk" data-act="pick" data-id="" style="margin-top:6px">Isprazni mjesto</button>' : '' }); },
  pick: t => { const cb = pick, id = t.dataset.id || null; close(); cb?.(id); },
  st: t => { const k = t.dataset.k; draft.score[k] = Math.max(0, Math.min(15, draft.score[k] + +t.dataset.v)); draft.scoreSet = true; keep(); },
  first: () => players('Prvi strijelac', id => { draft.first = id; keep(); }, { pos: 'F', extra: '<button class="pl" data-act="pick" data-id="none" style="margin-top:8px">Niko, Barcelona ne daje gol</button>' }),
  quick: t => { draft.quick[t.dataset.k] = t.dataset.v === 'true'; keep(); }, joker: () => { draft.joker = !draft.joker; keep(); },
  savepred: async t => { t.disabled = true; try { await api('pred', { ...draft, xi: draft.slots }); LS.del('draft'); draft = null; toast('Prognoza je poslana.'); await load(); } catch (e) { toast(e.message); t.disabled = false; } },
  his: () => { const o = other(), d = S.duel.next.preds[o.id].data; const F = FORM[d.formation] || FORM['4-3-3']; show(`<div class="row sp"><h2 style="font-size:21px">${esc(o.name)}</h2><button class="icon" data-act="close" aria-label="Zatvori">${ic('x')}</button></div>${d.score ? `<div class="d" style="font-size:60px;text-align:center;margin:8px 0 12px">${d.score.h}:${d.score.a}</div>` : ''}${d.first ? `<p style="text-align:center;margin-bottom:12px">Prvi strijelac <b>${esc(nameOf(d.first))}</b></p>` : ''}${d.slots ? pitch(d.slots.map((id, i) => id && { x: F[i][1], y: F[i][2], num: sq(id)?.num, gk: i === 0, short: nameOf(id) }).filter(Boolean)) : '<p class="mut">Nije poslao sastav.</p>'}${d.quick ? S.rules.QUICK.filter(q => q.id in d.quick).map(q => `<div class="set"><span>${esc(q.text)}</span><b>${d.quick[q.id] ? 'Da' : 'Ne'}</b></div>`).join('') : ''}`); },
  motm: () => players('Igrač utakmice', async id => { if (!id) return; try { await api('motm', { match: S.last.id, player: id }); await load(); } catch (e) { toast(e.message); } }),
  hist: t => { open = open === t.dataset.id ? null : t.dataset.id; render(); },
  stake: () => ask('Ulog mjeseca', S.duel.stake?.text, 'Ko izgubi, plaća ćevape', 'Sačuvaj ulog', async v => { try { await api('stake', { text: v }); await load(); } catch (e) { toast(e.message); } }),
  rules: () => { const R = S.rules.POINTS; show(`<div class="row sp"><h2 style="font-size:21px">Kako se boduje</h2><button class="icon" data-act="close" aria-label="Zatvori">${ic('x')}</button></div>${[['Tačan rezultat', R.exact], ['Pogođen samo ishod', R.outcome], ['Prvi strijelac Barcelone', R.first], ['Svaki pogođen igrač u sastavu', R.player], ['Svih 11 pogođeno, dodatno', R.allXi], ['Svako brzo pitanje', R.quick]].map(([a, b]) => `<div class="set"><span>${a}</span><b>${b}</b></div>`).join('')}<p style="margin-top:14px">Džoker duplira sve bodove, jednom mjesečno. Sastav se zaključava ${S.rules.LINEUP_LOCK_MIN} minuta prije početka, prije nego što izađe zvanični. Ostalo se zaključava na početku.</p><p class="mut sm" style="margin-top:8px">Računa se konačan rezultat s produžecima, bez penala.</p>`); },
  play: t => playVoice(t),
  react: t => { if (getSelection().toString()) return; const id = +t.dataset.id, m = S.msgs.find(x => x.id === id); pick = async e => { const k = String(S.me.id); if (m.reacts[k] === e) delete m.reacts[k]; else m.reacts[k] = e; render(); api('react', { id, e }).catch(x => toast(x.message)); }; show(`<div class="row sp" style="font-size:32px">${['🔥', '👏', '😂', '😡', '💙', '❤️'].map(e => `<button data-act="pick" data-id="${e}" style="width:48px;height:52px;text-align:center" aria-label="Reakcija ${e}">${e}</button>`).join('')}</div><button class="btn s" style="margin-top:12px" data-act="copy" data-id="${id}">Kopiraj poruku</button>`); },
  copy: t => { const b = S.msgs.find(x => x.id === +t.dataset.id).body; navigator.clipboard?.writeText(b.text || b.link?.url || ''); close(); toast('Kopirano.'); },
  push: async t => { t.disabled = true; try { if (await enablePush()) toast('Notifikacije su uključene.'); } catch (e) { toast(`Nije uspjelo: ${e.message}`); } close(); PS = null; readPush(); t.disabled = false; }, testpush: async () => { try { await api('testpush', {}); toast('Poslano. Treba stići za par sekundi.'); } catch (e) { toast(e.message); } },
  pref: async t => { const v = t.getAttribute('aria-checked') !== 'true'; t.setAttribute('aria-checked', v); try { S.me.prefs = (await api('prefs', { [t.dataset.k]: v })).prefs; if (t.dataset.k === 'spoiler') reveal = false; render(); } catch (e) { toast(e.message); } },
  email: () => ask('E-mail za prevod', S.email, 'ime@primjer.com', 'Sačuvaj', async v => { try { await api('prefs', { email: v }); S.email = v; render(); toast('Sačuvano.'); } catch (e) { toast(e.message); } }, 'email'),
  mykey: async () => { try { await navigator.clipboard.writeText(`${location.origin}/#kljuc=${key}`); toast('Link je kopiran.'); } catch { toast('Kopiranje nije uspjelo.'); } },
  update: async () => { const r = await checkVersion(); if (r === null) toast('Nema veze. Pokušaj ponovo.'); else if (!r) { render(); toast('Imaš najnoviju verziju.'); } },
  doupdate: t => { t.disabled = true; t.textContent = 'Ažuriram'; doUpdate(); }, auto: t => { const v = t.getAttribute('aria-checked') !== 'true'; LS.set('auto', v); t.setAttribute('aria-checked', v); if (v) checkVersion(); },
  wipe: () => show('<h2 style="font-size:21px">Obrisati probne podatke?</h2><p style="margin-top:8px">Dres, poruke i prognoze iz probe će nestati. To se ne može vratiti.</p><button class="btn" style="margin-top:16px" data-act="dowipe">Obriši</button><button class="btn s" style="margin-top:10px" data-act="close">Odustani</button>'), dowipe: () => { PB.reset(); dropKey(); LS.del('draft'); LS.del('seen'); location.reload(); },
  editkit: () => { kit = { edit: true, name: S.me.name, number: String(S.me.number), kit: { ...S.me.kit } }; redrawKit(); }, team: t => { readKit(); kit.kit = { p: 'barca', t: t.dataset.k }; redrawKit(); }, pat: t => { readKit(); kit.kit = { a: kit.kit.a || '#0B3FA0', b: kit.kit.b || '#A5113D', p: t.dataset.k }; redrawKit(); }, col: t => { readKit(); kit.kit[t.dataset.c] = t.dataset.k; redrawKit(); },
  haskey: () => ask('Zalijepi svoj link', '', 'Iz Postavki na starom telefonu', 'Uđi', v => { const k = v.match(/kljuc=([\w-]+)/)?.[1]; if (!k) return toast('To nije ispravan link.'); setKey(k); start(); }),
};
document.addEventListener('click', e => {
  if (e.target === sheet) return close(); if (e.target.closest('a')) return;
  const g = e.target.closest('[data-go]'); if (g && !g.disabled) { close(); return go(g.dataset.go, { sub: g.dataset.sub }); }
  const t = e.target.closest('[data-act]'); if (t && !t.disabled) { e.preventDefault(); act[t.dataset.act]?.(t); }
});
document.addEventListener('change', async e => { if (e.target.dataset.chg === 'delay') { try { S.me.prefs = (await api('prefs', { delay: +e.target.value })).prefs; toast('Sačuvano.'); } catch (x) { toast(x.message); } } });
document.addEventListener('input', e => { if (e.target.closest('[data-form=kit]') && kit) { readKit(); $('#pvw').innerHTML = jersey(kit.kit, { size: 232, num: kit.number, name: kit.name }).replace('class="jersey"', 'class="jersey" style="margin:0 auto"'); } });
document.addEventListener('submit', async e => {
  const f = e.target.dataset.form; if (!f) return; e.preventDefault();
  if (f === 'ask') { const cb = pick, v = e.target.v.value.trim(); close(); cb?.(v); }
  if (f === 'kit') { readKit(); const b = e.submitter || {}; b.disabled = true; const p = { name: kit.name.trim(), number: +kit.number, kit: kit.kit };
    try { if (kit.edit) { await api('profile', p); close(); kit = null; toast('Novi dres je na tebi.'); await load(); }
      else { const r = await api('join', { ...p, invite: kit.invite }); setKey(r.key); kit = null; history.replaceState(null, '', '/'); if (iOS && !standalone && !isP()) { LS.set('novi', 1); return location.reload(); } tab = 'pocetna'; await load(); poll(); welcome(); } }
    catch (x) { toast(x.message); b.disabled = false; } }
});
function iosGuide(first) {
  const st = (n, t) => `<div class="set" style="justify-content:flex-start"><span class="d" style="font-size:34px;width:26px;color:var(--g)">${n}</span><span class="f1">${t}</span></div>`;
  show(`<h2 style="font-size:24px">${first ? `${esc(S.me.name)}, još jedan korak` : 'Dodaj na početni ekran'}</h2><p style="margin:6px 0 8px">Na iPhoneu notifikacije rade samo kad je aplikacija na početnom ekranu.</p>${st(1, 'Dodirni <b>Podijeli</b> (kvadrat sa strelicom prema gore).')}${st(2, 'Izaberi <b>Dodaj na početni ekran</b> (Add to Home Screen), pa <b>Dodaj</b>.')}${st(3, 'Otvori <b>Barcelonu</b> s početnog ekrana. Dres te čeka tamo.')}${st(4, 'U Postavkama dodirni <b>Uključi notifikacije</b>.')}<p class="mut sm" style="margin-top:12px">Ako nemaš tu opciju, otvori link u Safariju. Iz Vibera i WhatsAppa često ne radi.</p><button class="btn s" style="margin-top:14px" data-act="close">U redu</button>`);
}
async function welcome() { const ps = await pushState(); show(`<h2 style="font-size:24px">Dobro došao, ${esc(S.me.name)}</h2><p style="margin-top:8px">${S.invite ? 'Pošalji link prijatelju da i on izabere dres. Link važi samo za jednog igrača.' : S.proba ? 'Ovo je probni način. Klikaj slobodno, ništa ne možeš pokvariti. Nurija je zasad probni igrač.' : 'Duel može početi. Pošalji prognozu prije sljedeće utakmice.'}</p>${S.invite ? '<button class="btn" style="margin-top:16px" data-act="invite">Pošalji poziv</button>' : ''}${ps === 'off' && !S.proba ? '<button class="btn b" style="margin-top:10px" data-act="push">Uključi notifikacije</button>' : ''}<button class="btn s" style="margin-top:10px" data-act="close">Nastavi</button>`); }

let NV = null; // nova verzija, kad postoji
const autoUpd = () => LS.get('auto') !== false;
async function doUpdate() {
  LS.set('upd', { v: NV?.version, t: Date.now() });
  try {
    const r = await navigator.serviceWorker?.getRegistration(); await Promise.race([r?.update(), new Promise(x => setTimeout(x, 5000))]);
    const w = r?.installing || r?.waiting; // sačekaj da se nova verzija preuzme, pa tek onda osvježi
    if (w && w.state !== 'activated') await new Promise(x => { w.addEventListener('statechange', () => w.state === 'activated' && x()); setTimeout(x, 10000); });
    for (const k of await caches.keys()) if (k !== NV?.version && k !== 'kljuc') await caches.delete(k);
  } catch {}
  location.reload();
}
// Automatski samo kad ništa ne prekidamo: nema otvorenog prozora ni započete poruke.
async function checkVersion() {
  try {
    const v = await (await fetch('/version.json?t=' + Date.now(), { cache: 'no-store' })).json();
    if (!v.version || v.version === window.APP_VERSION) { NV = null; return false; }
    NV = v; const last = LS.get('upd'); const tried = last?.v === v.version && Date.now() - last.t < 10 * 60000;
    if (autoUpd() && !tried && sheet.hidden && !comp.querySelector('textarea')?.value) { await doUpdate(); return true; }
    render(); return true;
  } catch { return null; }
}
function whatsNew() {
  const prev = LS.get('ver'); LS.set('ver', window.APP_VERSION); if (!S || !prev || prev === window.APP_VERSION || !sheet.hidden) return;
  fetch('/version.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(v => { if (v.version === window.APP_VERSION && sheet.hidden) show(`<h2 style="font-size:24px">Ažurirano na ${esc(v.version)}</h2>${(v.notes || []).map(n => `<p style="margin-top:8px">${esc(n)}</p>`).join('')}<button class="btn" style="margin-top:16px" data-act="close">U redu</button>`); }).catch(() => {});
}
setInterval(() => { if (document.visibilityState === 'visible') checkVersion(); }, 10 * 60000);
async function start() {
  const h = location.hash, inv = h.match(/poziv=([\w-]+)/)?.[1], q = new URLSearchParams(location.search), k = h.match(/kljuc=([\w-]+)/)?.[1] || q.get('ulaz') || (!key && document.cookie.match(/(?:^|; )kljuc=([\w-]+)/)?.[1]);
  const shared = q.get('du') || q.get('dx') || q.get('dt');
  if (k) { setKey(k); if (!TABS.some(x => '#' + x[0] === h)) history.replaceState(null, '', '/'); } else if (key) setKey(key);
  const t = TABS.find(x => '#' + x[0] === h)?.[0]; if (t) tab = t;
  let pre = null; // dres iz probe ide u pravu aplikaciju kad se baza poveže
  if (key === 'proba') { const r = await api('hello').catch(() => null); if (r && !r.proba) { pre = PB.profileOf(); PB.reset(); dropKey(); LS.del('draft'); LS.del('seen'); } else proba = true; }
  if (key) {
    const c = !isP() && LS.get('state'); if (c && !S) { S = c; render(true); } await load(); if (!S) return; render(true); poll(); if (LS.get('novi')) { LS.del('novi'); iosGuide(true); }
    if (shared) { history.replaceState(null, '', '/'); const all = `${q.get('du') || ''} ${q.get('dx') || ''}`; const url = all.match(/https?:\/\/\S+/)?.[0]; const title = (q.get('dt') || (q.get('dx') || '').replace(/https?:\/\/\S+/, '')).trim().slice(0, 180); tab = 'chat'; render(true);
      const host = url ? new URL(url).hostname.replace(/^(www|m)\./, '') : ''; ask(url ? 'Pošalji link u chat' : 'Pošalji u chat', title, 'Dodaj komentar', 'Pošalji', v => send(url ? { text: '', link: { url, title: v || host, source: host } } : { text: v })); }
    return;
  }
  nav.hidden = true; comp.hidden = true;
  try { const r = await api('hello'); proba = !!r.proba; if (r.players === 1 && !inv || r.players >= 2) { view.innerHTML = `<div class="ph"><div>${jersey(club(BARCA), { size: 130 }).replace('class="jersey"', 'class="jersey" style="margin:0 auto 18px"')}<h2>Ovo je privatna aplikacija</h2><p class="mut" style="margin:8px 0 18px">${r.players >= 2 ? 'Oba dresa su već zauzeta.' : 'Za ulazak ti treba pozivni link od prijatelja.'}</p><button class="btn s" data-act="haskey">Već imam dres na drugom telefonu</button></div></div>`; return; }
    kit = { invite: inv, name: inv ? 'Nurija' : 'Husein', number: inv ? '8' : '10', kit: { p: 'barca', t: inv ? 'third' : 'home' }, ...(pre && { name: pre.name, number: String(pre.number), kit: { ...pre.kit } }) }; redrawKit(); if (pre) toast('Baza je povezana. Potvrdi dres za pravu igru.'); }
  catch (e) { fail(e); }
}
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('/sw.js').catch(() => {}); navigator.serviceWorker.addEventListener('message', e => { if (e.data.go) { const t = e.data.go.split('#')[1]; if (t && S) go(t); if (e.data.write) setTimeout(() => comp.querySelector('textarea')?.focus(), 300); } poll(); }); }
PB.bind(async () => { if (!S || !isP()) return; S = await PB.call('state'); applyTr(S); translateHere(); render(tab === 'chat' && sheet.hidden); });
// iPhone tastatura prekrije dno ekrana, pa visinu pratimo sami.
if (iOS && window.visualViewport) visualViewport.addEventListener('resize', () => { const up = innerHeight - visualViewport.height > 80; document.body.style.height = up ? visualViewport.height + 'px' : ''; nav.style.display = up ? 'none' : ''; scrollTo(0, 0); if (up && tab === 'chat') down(); });
start().then(async () => { if (tab === 'postavke') readPush(); whatsNew(); await checkVersion(); freshKits(); });
