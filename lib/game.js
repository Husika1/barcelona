// Pravila duela. Čiste funkcije, bez baze, da se mogu testirati.
import { BARCA } from './espn.js';
export const POINTS = { exact: 5, outcome: 2, first: 3, player: 1, allXi: 3, quick: 1 };
export const QUICK = [
  { id: 'prima', text: 'Barcelona prima gol' },
  { id: 'rani', text: 'Gol do 30. minute' },
  { id: 'tri', text: 'Tri ili više golova ukupno' },
];
export const LINEUP_LOCK_MIN = 75; // sastav se zaključava prije nego što zvanični izađe
export const lockTimes = iso => { const k = new Date(iso).getTime(); return { xi: k - LINEUP_LOCK_MIN * 60000, all: k }; };

const sign = n => Math.sign(n);
export function score(p, m) {
  const out = { rows: [], total: 0 };
  const add = (label, pts, max) => { out.rows.push({ label, pts, max }); out.total += pts; };
  const goals = m.events.filter(e => ['goal', 'pen', 'own'].includes(e.t));
  if (p.score) {
    const ex = p.score.h === m.home.score && p.score.a === m.away.score;
    const oc = sign(p.score.h - p.score.a) === sign(m.home.score - m.away.score);
    add(ex ? 'Tačan rezultat' : oc ? 'Pogođen ishod' : 'Rezultat', ex ? POINTS.exact : oc ? POINTS.outcome : 0, POINTS.exact);
  }
  if (p.first) {
    const f = goals.find(g => g.team === BARCA && g.t !== 'own');
    const barcaGoals = m.home.id === BARCA ? m.home.score : m.away.score;
    const hit = p.first === 'none' ? barcaGoals === 0 : f?.whoId === p.first;
    add('Prvi strijelac', hit ? POINTS.first : 0, POINTS.first);
  }
  const line = m.home.id === BARCA ? m.lineups.home : m.lineups.away;
  if (p.xi?.length && line) {
    const real = new Set(line.xi.map(x => x.id));
    const n = p.xi.filter(id => real.has(id)).length;
    out.hits = p.xi.filter(id => real.has(id));
    add(`Sastav ${n} od 11`, n * POINTS.player + (n === 11 ? POINTS.allXi : 0), 11 + POINTS.allXi);
  }
  if (p.quick) {
    const opp = m.home.id === BARCA ? m.away.score : m.home.score;
    const truth = { prima: opp > 0, rani: goals.some(g => g.period === 1 && g.sec <= 1800), tri: m.home.score + m.away.score >= 3 };
    const ans = QUICK.filter(x => typeof p.quick[x.id] === 'boolean');
    const n = ans.filter(x => p.quick[x.id] === truth[x.id]).length;
    if (ans.length) add(`Brza pitanja ${n} od ${ans.length}`, n * POINTS.quick, QUICK.length);
  }
  if (p.joker) { out.joker = true; out.total *= 2; }
  return out;
}
export function clean(d, squadIds) {
  const r = {};
  if (Array.isArray(d.xi)) {
    const xi = d.xi.map(x => (x && squadIds.has(String(x)) ? String(x) : null)).slice(0, 11);
    if (new Set(xi.filter(Boolean)).size !== xi.filter(Boolean).length) throw new Error('Isti igrač je dva puta u sastavu');
    r.slots = xi; r.xi = xi.filter(Boolean);
    r.formation = ['4-3-3', '4-2-3-1', '4-4-2', '3-4-3', '3-5-2'].includes(d.formation) ? d.formation : '4-3-3';
  }
  const n = x => Math.max(0, Math.min(15, Math.trunc(Number(x)) || 0));
  if (d.score) r.score = { h: n(d.score.h), a: n(d.score.a) };
  if (d.first) r.first = d.first === 'none' || squadIds.has(String(d.first)) ? String(d.first) : null;
  r.quick = {};
  for (const x of QUICK) if (typeof d.quick?.[x.id] === 'boolean') r.quick[x.id] = d.quick[x.id];
  r.joker = !!d.joker;
  return r;
}
