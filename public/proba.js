// Probni način: radi bez baze. Sve što uneseš ostaje na ovom telefonu.
const NUR = { name: 'Nurija', number: 8, kit: { p: 'barca', t: 'third' } };
const BARCA = '83', GOAL = ['goal', 'pen', 'own'];
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let st = migrate(get('proba', null)), data = get('pdata', null), live = null, timer = null, onChange = () => {}, rev = 1;
function migrate(s) { if (s?.me?.kit?.p === 'stripes' && s.me.kit.a === '#0B3FA0' && s.me.kit.b === '#A5113D') s.me.kit = { p: 'barca', t: 'home' }; return s; }
export const bind = f => { onChange = f; };
export const profileOf = () => st?.me || null;
export const reset = () => { clearInterval(timer); live = null; st = null; try { localStorage.removeItem('proba'); } catch {} };
const save = () => { rev++; put('proba', st); };
const fetchJson = async (u, body) => { const r = await fetch(u, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Server ne odgovara. Pokušaj ponovo.'); return r.json(); };
const say = (player, kind, body) => { const m = { id: (st.msgs.at(-1)?.id || 0) + 1, player, kind, body, reacts: {}, at: new Date().toISOString() }; st.msgs.push(m); st.msgs = st.msgs.slice(-200); save(); return m; };
const err = m => Object.assign(new Error(m), { status: 400 });
const mon = d => new Date(d).toISOString().slice(0, 7);

let last = 0, busy = false;
async function pull() {
  if (busy || (data && Date.now() - last < 5 * 60000)) return; busy = true;
  try { const a = await fetchJson('/api/proba'); data = { ...a, news: data?.news || [], newsAt: data?.newsAt }; last = Date.now(); put('pdata', data);
    fetchJson('/api/probanews').then(n => { if (n.news.length) { data.news = n.news; data.newsAt = Date.now(); put('pdata', data); rev++; onChange(); } }).catch(() => {}); } finally { busy = false; }
}
async function refresh() {
  if (!data) await pull(); else if (Date.now() - last > 5 * 60000) pull().then(() => { rev++; onChange(); }).catch(() => {}); // sačuvano se vidi odmah, novo stiže u pozadini
  for (const id of Object.keys(st.preds)) { // prava utakmica je završena: izračunaj bodove
    const m = data.schedule.find(x => x.id === id), p = st.preds[id]; if (m?.state === 'post' && !p.points && st.sim?.id !== id) try { p.points = (await fetchJson('/api/probascore', { match: id, data: [p.data] }))[0]; save(); } catch {}
  }
}
function build() {
  const now = Date.now(), me = { id: 1, ...st.me, online: true, seen: st.seen || 0 }, nur = { id: 2, ...NUR, online: !!live, seen: st.msgs.at(-1)?.id || 0 };
  const nextReal = data.schedule.find(m => m.state !== 'post' && Date.parse(m.date) > now - 200 * 60000) || null;
  const sim = st.sim && data.last?.id === st.sim.id ? st.sim : null;
  const t = sim ? { ...data.schedule.find(m => m.id === sim.id), state: 'pre', date: sim.date, tbc: false } : nextReal;
  const duel = { total: { 1: 0, 2: 0 }, month: { 1: 0, 2: 0 }, wins: { 1: 0, 2: 0 }, jokers: { 1: [], 2: [] }, history: [], stake: st.stake, motm: { 1: st.motm?.[data.last?.id], 2: undefined }, next: null };
  for (const [id, p] of Object.entries(st.preds)) {
    const m = data.schedule.find(x => x.id === id); if (!m) continue; if (p.data.joker && sim?.id !== id) duel.jokers[1].push({ match: id, month: mon(m.date) });
    if (!p.points || sim?.id === id) continue; const b = p.nur?.points?.total || 0, a = p.points.total;
    duel.total[1] += a; duel.total[2] += b; if (mon(m.date) === mon(now)) { duel.month[1] += a; duel.month[2] += b; } if (a !== b) duel.wins[a > b ? 1 : 2]++;
    duel.history.push({ match: m, pts: { 1: a, 2: b }, preds: { 1: { ...p.data, points: p.points }, ...(p.nur && { 2: { ...p.nur.data, points: p.nur.points } }) } });
  }
  duel.history.sort((a, b) => b.match.date.localeCompare(a.match.date));
  if (t) { const k = Date.parse(t.date), mine = st.preds[t.id]; const lockXi = sim ? k : k - 75 * 60000; const open = now >= k;
    duel.next = { match: t, lockXi, lockAll: k, preds: { 1: mine ? { sent: true, data: mine.data } : null, 2: sim ? { sent: true, ...(open && { data: sim.nur }) } : null } }; }
  return { now, rev, proba: true, sim: sim && { ...sim, ready: !!st.preds[sim.id] && !live, live: !!live }, nextReal, me, players: [me, nur], invite: null, schedule: data.schedule, focus: live?.id || nextReal?.id || data.last?.id, live, last: data.last, squad: data.squad, tables: data.tables, news: data.news, newsLoading: !data.newsAt, msgs: st.msgs, duel, rules: data.rules, email: '', vapid: '' };
}
// Protivnikova probna prognoza: zadnji sastav uz tri zamjene i malo drugačiji rezultat
function demoPred(m) {
  const l = m.home.id === BARCA ? m.lineups.home : m.lineups.away; const ids = new Set(data.squad.map(p => p.id)); const xi = l.xi.map(p => p.id); const bench = l.bench.map(p => p.id).filter(x => ids.has(x));
  [3, 7, 9].forEach((i, j) => { if (bench[j]) xi[i] = bench[j]; }); const home = m.home.id === BARCA; const sc = m.events.filter(e => GOAL.includes(e.t) && e.team === BARCA);
  return { formation: '4-3-3', slots: xi, xi, score: home ? { h: 2, a: 1 } : { h: 1, a: 2 }, first: sc.at(-1)?.whoId || null, quick: { prima: true, rani: true, tri: true }, joker: false };
}
export function simStart() { const m = data.last; st.sim = { id: m.id, date: new Date(Date.now() + 2 * 36e5).toISOString(), nur: demoPred(m) }; delete st.preds[m.id]; save(); }
export function simStop() { clearInterval(timer); live = null; if (st.sim) delete st.preds[st.sim.id]; st.sim = null; save(); }
export function simPlay() { // 90 minuta za oko 50 sekundi
  const full = data.last; let min = 0; const done = new Set(); st.sim.date = new Date().toISOString(); save();
  const vs = `${full.home.name} – ${full.away.name}`, xi = full.home.id === BARCA ? full.lineups.home : full.lineups.away;
  say(null, 'lineup', { text: `Zvaničan sastav, ${xi.formation}`, names: xi.xi.map(p => p.short) }); say(null, 'info', { text: 'Probna utakmica je počela' });
  const step = async () => {
    min += 2; const ht = min >= 46 && min < 50, h2 = min >= 50; const at = h2 ? min - 4 : Math.min(min, 45);
    const ev = full.events.filter(e => (e.period === 1 || !h2 ? e.period === 1 : true) && e.sec / 60 <= at); const g = ev.filter(e => GOAL.includes(e.t)); const s = (g.at(-1)?.score || '0:0').split(':').map(Number);
    if (at > 94) { clearInterval(timer); live = null; const p = st.preds[full.id], nur = st.sim.nur; let a, b;
      try { [a, b] = await fetchJson('/api/probascore', { match: full.id, data: [p.data, nur] }); } catch { say(null, 'info', { text: 'Bodovi nisu izračunati jer nema veze.' }); simStop(); return onChange(); }
      p.points = a; p.nur = { data: nur, points: b }; st.sim = null; save(); say(null, 'ft', { vs, score: `${full.home.score}:${full.away.score}`, duel: `${st.me.name} ${a.total}, Nurija ${b.total}` }); return onChange(); }
    live = { ...full, state: 'in', status: ht ? 'STATUS_HALFTIME' : 'STATUS_IN_PROGRESS', clock: `${at}'`, period: h2 ? 2 : 1, home: { ...full.home, score: s[0] }, away: { ...full.away, score: s[1] }, events: ev, stats: [] };
    for (const e of ev) { if (done.has(e.key)) continue; done.add(e.key); const ours = e.team === BARCA, how = e.t === 'own' ? ' (autogol)' : e.t === 'pen' ? ' (penal)' : ''; if (GOAL.includes(e.t)) say(null, 'goal', { ours, who: e.who + how, min: e.min, score: e.score, vs }); if (e.t === 'red') say(null, 'red', { ours, who: e.who, min: e.min }); }
    rev++; onChange();
  };
  clearInterval(timer); timer = setInterval(step, 1000); step();
}
export async function call(path, b) {
  const [p, qs] = path.split('?'), q = new URLSearchParams(qs);
  switch (p) {
    case 'join': { const me = check(b); st = { me: { ...me, prefs: {} }, msgs: [], preds: {}, motm: {}, stake: null, seen: 0, sim: null }; say(2, 'text', { text: 'Ovo je probna poruka. Pravi Nurija stiže kad povežemo bazu.' }); return { key: 'proba', id: 1 }; }
    case 'state': await refresh(); if (st.sim && !live && Date.now() >= Date.parse(st.sim.date)) simStop(); return build();
    case 'poll': return { rev, msgs: st.msgs.filter(m => m.id > +q.get('after')), reacts: {}, other: null };
    case 'match': return fetchJson('/api/probamatch?id=' + q.get('id'));
    case 'msg': return say(1, 'text', b.audio ? { text: '', audio: { id: 0, dur: b.dur, peaks: b.peaks, src: 'data:audio/mpeg;base64,' + b.audio } } : b.link ? { text: b.text || '', link: b.link } : { text: b.text });
    case 'react': { const m = st.msgs.find(x => x.id === +b.id); if (m) { if (m.reacts[1] === b.e || !b.e) delete m.reacts[1]; else m.reacts[1] = b.e; save(); } return m?.reacts || {}; }
    case 'seen': st.seen = Math.max(st.seen || 0, b.id); put('proba', st); return {};
    case 'pred': { const xi = (b.xi || []).filter(Boolean); if (new Set(xi).size !== xi.length) throw err('Isti igrač je dva puta u sastavu'); const { match, formation, score, first, quick, joker, slots } = b; st.preds[match] = { data: { formation, score, first, quick, joker, slots, xi } }; save(); return { ok: true }; }
    case 'motm': st.motm[b.match] = b.player; save(); return { ok: true };
    case 'stake': st.stake = b.text ? { text: b.text, by: 1 } : null; save(); return { ok: true };
    case 'profile': Object.assign(st.me, check(b)); save(); return { ok: true };
    case 'prefs': for (const k of ['match', 'news', 'spoiler', 'delay']) if (k in b) st.me.prefs[k] = b[k]; save(); return { prefs: st.me.prefs };
  }
  throw err('Ovo radi kad povežemo bazu.');
}
function check(b) { const name = String(b.name || '').trim().slice(0, 14), number = Math.trunc(+b.number); if (name.length < 2) throw err('Upiši ime'); if (!(number >= 1 && number <= 99)) throw err('Broj je od 1 do 99'); return { name, number, kit: b.kit }; }
