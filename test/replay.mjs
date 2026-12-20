// Pušta pravu utakmicu Barcelona – Real Sociedad (19.12.2026.) kao da traje uživo.
import fs from 'node:fs';
const full = JSON.parse(fs.readFileSync(new URL('./data/sum.json', import.meta.url)));
const KO = Date.parse('2026-12-19T20:04:41Z'), END = Math.max(...full.keyEvents.filter(k => k.wallclock).map(k => Date.parse(k.wallclock)));
export const setTime = iso => { globalThis.__clockOffset = Date.parse(iso) - Date.now(); };
if (process.env.AT) setTime(process.env.AT);
const t = () => Date.now() + globalThis.__clockOffset;
globalThis.__fetchJson = async url => {
  const n = t(); const state = n < KO ? 'pre' : n > END ? 'post' : 'in';
  if (url.includes('/summary?event=401882762')) {
    const d = structuredClone(full); const c = d.header.competitions[0];
    d.keyEvents = full.keyEvents.filter(k => k.wallclock && Date.parse(k.wallclock) <= n);
    const g = id => d.keyEvents.filter(k => k.scoringPlay && k.team.id === id).length;
    for (const x of c.competitors) x.score = state === 'pre' ? undefined : String(g(x.id));
    const last = d.keyEvents.at(-1); const ht = d.keyEvents.some(k => k.type.type === 'halftime') && !d.keyEvents.some(k => k.type.type === 'start-2nd-half');
    c.status = { displayClock: ht ? 'HT' : last?.clock?.displayValue || "1'", period: d.keyEvents.some(k => k.type.type === 'start-2nd-half') ? 2 : 1, type: { state, name: state === 'post' ? 'STATUS_FULL_TIME' : ht ? 'STATUS_HALFTIME' : state === 'in' ? 'STATUS_IN_PROGRESS' : 'STATUS_SCHEDULED' } };
    if (n < Date.parse('2026-12-19T19:00:00Z')) d.rosters = d.rosters.map(r => ({ homeAway: r.homeAway, team: r.team }));
    if (state === 'pre') d.boxscore.teams = [];
    return d;
  }
  if (/teams\/83\/schedule/.test(url)) {
    const r = await (await fetch(url)).json();
    for (const e of r.events || []) if (e.id === '401882762') { const c = e.competitions[0]; c.status.type.state = state; if (state === 'pre') for (const x of c.competitors) delete x.score; }
    return r;
  }
  return null;
};
