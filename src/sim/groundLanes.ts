// Where soldiers stand: depth lanes, the rally grid beside the cactus and queueing without walking through each other.
import { GROUND_LANES, RALLY_COL_GAP, RALLY_COLS, RALLY_LANE_DX, RALLY_X } from '../config.js';
import type { Game } from '../game.js';
import type { Trooper, TrooperState } from '../types.js';
import { unitCap } from './difficulty.js';

export const isOnGround = (t: Trooper) => t.state !== 'falling' && t.state !== 'parachute' && t.state !== 'hardFall' && t.state !== 'dead';

/** Depth offset for a lane plus a stable +-1.5 px jitter per soldier. */
export const laneDepth = (lane: number, id: number) => (GROUND_LANES[lane] ?? 0) + ((((id * 7919) % 13) / 12) - 0.5) * 3;

/** Least crowded ground lane around x (ties broken by the gameplay rng). */
export function pickLane(g: Game, x: number) {
  const crowd = [0, 0, 0];
  for (const o of g.troopers) if (o.alive && isOnGround(o) && Math.abs(o.x - x) < 70) crowd[o.lane]!++;
  const min = Math.min(crowd[0]!, crowd[1]!, crowd[2]!);
  const options = [0, 1, 2].filter(i => crowd[i] === min);
  return options[Math.min(options.length - 1, Math.floor(g.rng.next() * options.length))]!;
}

// The rally crowd is a grid of columns by three lanes, each lane staggered in x so the crowd stays countable.
export const slotLane = (slot: number) => slot % 3;
export const slotX = (slot: number) => RALLY_X + Math.floor(slot / 3) * RALLY_COL_GAP + RALLY_LANE_DX[slot % 3]!;

const isStandingAtRally = (o: Trooper) => o.alive && (o.state === 'rallied' || o.state === 'windup');

/** Nearest free rally slot whose lane is clear between the soldier and the slot. */
export function freeSlot(g: Game, t: Trooper) {
  const used = new Set<number>();
  for (const o of g.troopers) if (o.alive && o !== t && o.slot >= 0) used.add(o.slot);
  // The grid grows a column when more infantry are allowed.
  const slots = Math.max(RALLY_COLS * 3, unitCap(g, 'infantry'));
  let fallback = -1, fallbackDistance = Infinity;
  for (let s = 0; s < slots; s++) {
    if (used.has(s)) continue;
    const x = slotX(s), lane = slotLane(s);
    const distance = Math.abs(x - t.x) + (lane === t.lane ? 0 : 6);
    if (distance < fallbackDistance) { fallback = s; fallbackDistance = distance; }
    const lo = Math.min(x, t.x) + 4, hi = Math.max(x, t.x) - 4;
    let clear = true;
    for (const o of g.troopers) {
      if (o === t || o.lane !== lane || !isStandingAtRally(o)) continue;
      if (o.x > lo && o.x < hi) { clear = false; break; }
    }
    if (clear) return s;
  }
  return fallback >= 0 ? fallback : slots - 1;
}

export const WALKERS: ReadonlySet<TrooperState> = new Set(['walking']);
export const CHARGERS: ReadonlySet<TrooperState> = new Set(['charging', 'climbing']);

/** `nx`, held back to keep `spacing` px behind the nearest soldier ahead in the same lane. */
export function queuedX(g: Game, t: Trooper, nx: number, dir: number, spacing: number, states: ReadonlySet<TrooperState>) {
  let out = nx;
  for (const o of g.troopers) {
    if (o === t || !o.alive || o.lane !== t.lane || !states.has(o.state)) continue;
    // Only queue behind soldiers heading the same way (two walkers meeting head-on just pass).
    if (o.state === 'walking' && o.slot >= 0 && Math.sign(slotX(o.slot) - o.x) !== dir) continue;
    if ((o.x - t.x) * dir <= 0) continue;
    const limit = o.x - dir * spacing;
    if (dir < 0 ? out < limit : out > limit) out = dir < 0 ? Math.min(t.x, limit) : Math.max(t.x, limit);
  }
  return out;
}
