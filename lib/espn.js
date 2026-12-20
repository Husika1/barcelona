// Utakmice, sastavi, tabele i igrači (ESPN, bez ključa).
const BASE = 'https://site.api.espn.com/apis';
export const BARCA = '83';
export const LEAGUES = {
  'esp.1': 'La Liga', 'esp.copa_del_rey': 'Kup kralja', 'uefa.champions': 'Liga prvaka',
  'esp.super_cup': 'Superkup Španije', 'uefa.super_cup': 'Superkup Evrope', 'fifa.cwc': 'Svjetsko klupsko prvenstvo',
  'club.friendly': 'Prijateljska', 'esp.joan_gamper': 'Trofej Joan Gamper',
};
export async function getJson(url, ms = 9000) {
  if (globalThis.__fetchJson) { const r = await globalThis.__fetchJson(url); if (r) return r; }
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'user-agent': 'barcelona-app/1.0' } });
  if (!r.ok) throw new Error(`ESPN ${r.status}`);
  return r.json();
}
const side = (c, ha) => {
  const x = c.competitors.find(t => t.homeAway === ha);
  const s = x.score?.displayValue ?? x.score;
  return { id: String(x.team?.id ?? x.id), name: x.team.shortDisplayName || x.team.displayName, abbr: x.team.abbreviation,
    score: s === undefined || s === '' ? null : Number(s), pens: x.shootoutScore ?? null };
};
const leagueName = (slug, n) => LEAGUES[slug] || n || '';

export async function schedule() {
  const u = `${BASE}/site/v2/sports/soccer/all/teams/${BARCA}/schedule`;
  const [a, b] = await Promise.all([getJson(u), getJson(u + '?fixture=true')]);
  const seen = new Map();
  for (const e of [...(a.events || []), ...(b.events || [])]) {
    const c = e.competitions[0];
    seen.set(e.id, { id: e.id, slug: e.league?.slug, league: leagueName(e.league?.slug, e.league?.name), date: e.date,
      tbc: e.timeValid === false, state: c.status?.type?.state || 'pre', note: c.status?.type?.name,
      home: side(c, 'home'), away: side(c, 'away'), venue: c.venue?.fullName || '' });
  }
  return [...seen.values()].sort((x, y) => x.date.localeCompare(y.date));
}

const POS = { G: 'G', D: 'D', M: 'M', F: 'F' };
export async function squad() {
  const d = await getJson(`${BASE}/site/v2/sports/soccer/esp.1/teams/${BARCA}/roster`);
  return (d.athletes || []).map(a => ({ id: String(a.id), num: a.jersey ? Number(a.jersey) : null, name: a.displayName,
    short: shortName(a.displayName, a.lastName), pos: POS[a.position?.abbreviation] || 'M' }))
    .sort((x, y) => 'GDMF'.indexOf(x.pos) - 'GDMF'.indexOf(y.pos) || (x.num ?? 99) - (y.num ?? 99));
}
// Dva Garcíje u ekipi: prezime s inicijalom samo kad treba.
const DOUBLE = new Set(['García', 'Martín', 'Rodríguez']);
export function shortName(full, last) {
  if (!last || last === full) return full;
  return DOUBLE.has(last) ? `${full[0]}. ${last}` : last;
}

export async function table(slug) {
  const d = await getJson(`${BASE}/v2/sports/soccer/${slug}/standings`);
  const st = d.children?.[0]?.standings?.entries || [];
  const g = (e, n) => Number(e.stats.find(s => s.name === n)?.value ?? 0);
  return st.map(e => ({ id: String(e.team.id), name: e.team.shortDisplayName || e.team.displayName,
    p: g(e, 'gamesPlayed'), w: g(e, 'wins'), d: g(e, 'ties'), l: g(e, 'losses'), gd: g(e, 'pointDifferential'), pts: g(e, 'points'), rank: g(e, 'rank') }))
    .sort((a, b) => (a.rank && b.rank ? a.rank - b.rank : b.pts - a.pts || b.gd - a.gd)).map((r, i) => ({ ...r, rank: i + 1 }));
}

const kind = k => {
  const t = k.type?.type || '';
  if (k.scoringPlay && !k.shootout) return /own/.test(t) ? 'own' : /penalty/.test(t) ? 'pen' : 'goal';
  if (/red-card|second-yellow|yellow-red/.test(t)) return 'red';
  if (/yellow-card/.test(t)) return 'yellow';
  if (/substitution/.test(t)) return 'sub';
  if (/penalty---missed|penalty---saved|penalty-missed/.test(t)) return 'penmiss';
  if (t === 'kickoff') return 'ko';
  if (t === 'halftime') return 'ht';
  if (/start-2nd-half/.test(t)) return 'h2';
  return null;
};
const STATS = [['possessionPct', 'Posjed', '%'], ['expectedGoals', 'xG'], ['totalShots', 'Šutevi'], ['shotsOnTarget', 'Šutevi u okvir'], ['wonCorners', 'Korneri'],
  ['accuratePasses', 'Tačna dodavanja'], ['foulsCommitted', 'Faulovi'], ['offsides', 'Ofsajdi'], ['saves', 'Odbrane'], ['yellowCards', 'Žuti kartoni']];

export async function match(id) {
  const d = await getJson(`${BASE}/site/v2/sports/soccer/all/summary?event=${encodeURIComponent(id)}`);
  return parseMatch(d, id);
}
export function parseMatch(d, id) {
  const c = d.header.competitions[0];
  const home = side(c, 'home'), away = side(c, 'away');
  const st = c.status?.type || {};
  let h = 0, a = 0;
  const events = [];
  for (const k of d.keyEvents || []) {
    const t = kind(k); if (!t) continue;
    const e = { key: k.id, t, min: k.clock?.displayValue || '', sec: k.clock?.value ?? 0, team: k.team ? String(k.team.id) : null,
      who: k.participants?.[0]?.athlete?.displayName || '', whoId: String(k.participants?.[0]?.athlete?.id || ''),
      who2: k.participants?.[1]?.athlete?.displayName || '', wall: k.wallclock || null, period: k.period?.number || 0 };
    if (['goal', 'pen', 'own'].includes(t)) {
      if (e.team === home.id) h++; else a++;
      e.score = `${h}:${a}`;
    }
    events.push(e);
  }
  const line = ha => {
    const r = (d.rosters || []).find(x => x.homeAway === ha);
    const xi = (r?.roster || []).filter(p => p.starter);
    if (xi.length < 11) return null;
    const m = p => ({ id: String(p.athlete.id), num: Number(p.jersey) || null, name: p.athlete.displayName,
      short: shortName(p.athlete.displayName, p.athlete.lastName), pos: p.position?.abbreviation || '', out: !!p.subbedOut, in: !!p.subbedIn });
    return { formation: r.formation || '', xi: xi.map(m), bench: r.roster.filter(p => !p.starter).map(m) };
  };
  const bs = ha => { const t = d.boxscore?.teams?.find(t => String(t.team.id) === (ha === 'home' ? home.id : away.id)); return n => t?.statistics?.find(s => s.name === n)?.displayValue; };
  const H = bs('home'), A = bs('away');
  const stats = STATS.map(([n, l, u = '']) => [l, H(n), A(n), u]).filter(s => s[1] !== undefined && s[2] !== undefined && s[1] !== null);
  return { id: String(id), date: c.date, slug: d.header.league?.slug, league: leagueName(d.header.league?.slug, d.header.league?.name),
    state: st.state || 'pre', status: st.name || '', clock: c.status?.displayClock || st.shortDetail || '', period: c.status?.period || 0,
    venue: d.gameInfo?.venue?.fullName || '', home, away, events, lineups: { home: line('home'), away: line('away') }, stats };
}
