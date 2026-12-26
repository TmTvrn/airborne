// Everything ever counted, over all evenings. Pure: a tally and an evening go in, a new tally comes out.
//
// tally { runs, wins, losses, time, score, eaten, ..., verbs: { acid, ... }, blame: { who: hits }, met, sent, ate: { kind: how many }, bestChain, bestReturn }
import { KIND } from '../core/config.js';
import { VERBS } from './streak.js';

const RUNS = ['runs', 'wins', 'losses', 'score', 'untouched', 'whiskers', 'fasts'];
/** Added up from `world.stats`. */
const SUMS = ['time', 'eaten', 'splat', 'hits', 'sniped', 'intercepts', 'returned', 'swatted', 'nets', 'borrowed', 'sneezed', 'stripped', 'flipped', 'critic', 'heavies', 'filled', 'dried', 'partsGone'];
const TOPS = ['bestChain', 'bestReturn', 'courses'];

/** Per kind: came along · was sent home, however · went up the nose. */
const GUESTS = ['met', 'sent', 'ate'];
export const noGuests = () => Object.fromEntries(GUESTS.map((k) => [k, {}]));

const number = (x) => (Number.isFinite(x) && x > 0 ? x : 0);
const object = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
export function mendTally(raw) {
  const from = object(raw), verbs = object(from.verbs);
  return {
    ...Object.fromEntries([...RUNS, ...SUMS, ...TOPS].map((k) => [k, number(from[k])])),
    verbs: Object.fromEntries(VERBS.map((v) => [v, number(verbs[v])])),
    ...Object.fromEntries(GUESTS.map((k) => [k, Object.fromEntries(Object.entries(object(from[k])).filter(([kind, n]) => KIND[kind] && number(n)))])),
    blame: Object.fromEntries(Object.entries(object(from.blame)).filter(([, n]) => number(n)).slice(0, 40)),
  };
}
/**
 * evening { stats, since, blame, guests, state: 'won' | 'lost' | 'left', score, health, courses, feast }
 * guests: { met, sent, ate }, counted by kind while they come and go
 * since: the numbers the evening began with. A checkpoint hands out old ones again, and they must not count twice.
 */
export function count(tally, { stats, since = {}, blame = {}, guests = {}, state = 'left', score = 0, health = 0, courses = 0, feast = false }) {
  const next = structuredClone(tally), more = (k) => Math.max(0, number(stats[k]) - number(since[k]));
  next.runs++; next.score += number(score);
  if (state === 'won') {
    next.wins++;
    if (!stats.hits) next.untouched++;
    if (health === 1) next.whiskers++;
    if (!stats.eaten) next.fasts++;
  }
  if (state === 'lost' && !feast) next.losses++;
  for (const k of SUMS) next[k] += more(k);
  for (const v of VERBS) next.verbs[v] += Math.max(0, number(stats.verbs?.[v]) - number(since.verbs?.[v]));
  next.bestChain = Math.max(next.bestChain, number(stats.bestChain)); next.bestReturn = Math.max(next.bestReturn, number(stats.bestReturn));
  if (feast) next.courses = Math.max(next.courses, courses);
  for (const [who, n] of Object.entries(blame)) next.blame[who] = (next.blame[who] ?? 0) + n;
  for (const k of GUESTS) for (const [kind, n] of Object.entries(guests[k] ?? {})) next[k][kind] = (next[k][kind] ?? 0) + n;
  return next;
}
const most = (list) => Object.entries(list).sort((a, b) => b[1] - a[1])[0];
export const nemesis = (tally) => most(tally.blame)?.[0] ?? null;
export const favorite = (tally) => { const top = most(tally.verbs); return top?.[1] ? top[0] : null; };
