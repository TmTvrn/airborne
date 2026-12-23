// Where armor parks: two depth lanes of firing positions, and keeping hulls from driving through each other.
import {
  BANZAI_FORM, GROUND_Y, TANK_CROSS_GAP, TANK_LANE_SLOTS, TANK_LANES, TANK_MIN_X, TANK_SEPARATION, W
} from '../config.js';
import { clamp } from '../collision.js';
import type { Game } from '../game.js';
import type { Tank } from '../types.js';

type Lane = 0 | 1;
export const isAirborneTank = (t: Tank) => t.state === 'descending' || t.state === 'hardFall';
/** A parked or driving hull that may lay its gun: on the field, on the ground. */
export const isInFiringArea = (t: Tank) => t.x <= W - 34 && t.y >= GROUND_Y - 40;

/** Depth of a hull on a lane: the lane's offset plus a stable +-1.5 px per hull. */
export const tankLaneDepth = (lane: Lane, id: number) => TANK_LANES[lane] + ((((id * 37) % 7) / 6) - 0.5) * 3;

/** The lane with more free firing positions on the landing side (ties: the one the last hull did not take). */
export function pickTankLane(g: Game, x: number): Lane {
  const free = (lane: Lane) => TANK_LANE_SLOTS[lane].filter(s => (s < 650) === (x < 650) && g.tanks.every(o => !o.alive || o.lane !== lane || Math.abs(o.slotX - s) >= TANK_SEPARATION)).length;
  const far = free(0), near = free(1);
  if (far !== near) return far > near ? 0 : 1;
  let last: Tank | undefined;
  for (const o of g.tanks) if (o.alive && (!last || o.id > last.id)) last = o;
  if (last) return last.lane === 0 ? 1 : 0;
  return g.rng.next() < 0.5 ? 0 : 1;
}

/** Closest two hulls may sit in x: a full hull on one lane, about half a hull across lanes. */
const tankGap = (a: Tank, b: Tank) => a.lane === b.lane ? TANK_SEPARATION : TANK_CROSS_GAP;

/** Best free firing position on one lane, preferring the nearest at or left of the hull; `anywhere` ignores wrecks and paths. */
function laneSlot(g: Game, t: Tank, lane: Lane, ahead: boolean, anywhere = false): number | undefined {
  const others = g.tanks.filter(o => o !== t && o.alive && !isAirborneTank(o));
  // A slot is held by another hull's firing position and by where that hull is now.
  const unheld = (s: number) => others.every(o => {
    const gap = (o.lane === lane ? TANK_SEPARATION : TANK_CROSS_GAP) + 4;
    return Math.abs(o.slotX - s) >= gap && Math.abs(o.x - s) >= gap;
  });
  const clearOfWrecks = (s: number) => g.decals.every(d => d.kind !== 'wreck' || d.life <= 3 || Math.abs(d.x - s) >= 46);
  // Reachable without driving through a hull on the same lane.
  const reachable = (s: number) => others.every(o => o.lane !== lane || !(s >= t.x ? o.x > t.x && o.x < s + 30 : o.x < t.x && o.x > s - 30));
  const preferred = (pool: number[]) => {
    const left = pool.filter(s => s <= t.x + 10).sort((a, b) => b - a);
    return left[0] ?? (ahead ? undefined : [...pool].sort((a, b) => Math.abs(a - t.x) - Math.abs(b - t.x))[0]);
  };
  let free: number[] = TANK_LANE_SLOTS[lane].filter(unheld);
  if (ahead) free = free.filter(s => s < t.slotX - 20);
  if (anywhere) return preferred(free);
  return preferred(free.filter(s => clearOfWrecks(s) && reachable(s))) ?? preferred(free.filter(reachable));
}

/**
 * A free firing position, moving the hull to the other lane if its own is full. `ahead` asks for one strictly closer to
 * the ridge (armor creeping in) and may find none.
 */
export function chooseTankSlot(g: Game, t: Tank, ahead = false): number | undefined {
  const pick = laneSlot(g, t, t.lane, ahead);
  if (pick !== undefined || ahead) return pick;
  const other: Lane = t.lane === 0 ? 1 : 0, alternative = laneSlot(g, t, other, false);
  if (alternative !== undefined) { t.lane = other; t.depth = tankLaneDepth(other, t.id); return alternative; }
  return laneSlot(g, t, t.lane, false, true) ?? TANK_LANE_SLOTS[t.lane][0];
}

/** A firing position with a small per-tank offset, so parked armor never lines up evenly. */
export const slotWithJitter = (t: Tank, s: number) => Math.max(TANK_MIN_X, s + (((t.id * 37) % 11) - 5) * 0.6);

/** Nearest x for a descending tank that lands clear of every other hull and chute. */
export function clearLandingX(g: Game, t: Tank) {
  const taken: Array<[x: number, gap: number]> = [];
  for (const o of g.tanks) {
    if (o === t || !o.alive) continue;
    const gap = tankGap(t, o) + 6;
    taken.push([o.x, gap]);
    if (!isAirborneTank(o)) taken.push([o.slotX, gap]);
  }
  const clear = (x: number) => taken.every(([v, gap]) => Math.abs(v - x) >= gap);
  if (clear(t.x)) return t.x;
  // Keep drifting the way the chute already drifts.
  const first = Math.abs(t.vx) > 2 ? Math.sign(t.vx) : t.x > 700 ? -1 : 1;
  for (let dx = 6; dx <= 240; dx += 6) {
    for (const side of [first, -first]) {
      const x = clamp(t.x + side * dx, TANK_MIN_X + 8, W - 24);
      if (clear(x)) return x;
    }
  }
  return t.x;
}

/** Where a hull overlapping an older one should skid to; null when it overlaps nothing or there is no room. */
export function skidTarget(g: Game, t: Tank): number | null {
  let overlap = false;
  for (const o of g.tanks) {
    if (o === t || !o.alive || isAirborneTank(o) || o.id > t.id) continue;
    if (Math.abs(t.x - o.x) < tankGap(t, o) - 1) { overlap = true; break; }
  }
  if (!overlap) return null;
  const clear = (x: number) => g.tanks.every(o => o === t || !o.alive || o.state === 'descending' || Math.abs(o.x - x) >= tankGap(t, o));
  for (let dx = 4; dx <= 520; dx += 4) {
    for (const side of [1, -1]) {
      const x = t.x + side * dx;
      if (x >= TANK_MIN_X && x <= W - 24 && clear(x)) return x;
    }
  }
  return null;
}

/** Moving to nx would roll up on a squad still forming its charge. */
export function squadAhead(g: Game, t: Tank, nx: number) {
  for (const o of g.troopers) {
    if (!o.alive || o.chargeGroup === null || (o.state !== 'windup' && !(o.state === 'walking' && o.formX !== undefined))) continue;
    const x = o.formX ?? o.x;
    if (Math.abs(x - nx) < BANZAI_FORM.tankClear + 4 && Math.abs(x - nx) < Math.abs(x - t.x)) return true;
  }
  return false;
}

/** Moving to nx (direction dir) would close up on another hull ahead on the same lane. */
export function hullAhead(g: Game, t: Tank, nx: number, dir: number) {
  for (const o of g.tanks) {
    if (o === t || !o.alive || o.lane !== t.lane || o.state === 'descending' || (o.state === 'hardFall' && o.y < GROUND_Y - 60)) continue;
    const gap = o.x - nx;
    if (Math.abs(gap) < TANK_SEPARATION && Math.sign(gap) === dir) return true;
  }
  return false;
}
