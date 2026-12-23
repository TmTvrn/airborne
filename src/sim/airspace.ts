// Airframe geometry and collision avoidance: hostile silhouettes overlap by at most a sliver.
import { AIRSPACE, EGRESS, TRANSPORT_SCALE, W } from '../config.js';
import type { Game } from '../game.js';
import type { Aircraft, Helicopter } from '../types.js';

type Box = readonly [halfWidth: number, halfHeight: number];
const WRECK_BOX: Box = [46, 40];
const TANK_CHUTE_BOX: Box = [30, 46];
/** Look-ahead samples (s) for avoidance. */
const HORIZONS = [0, 0.5] as const;

/** Silhouette half extents used for airspace separation. */
export function airBox(a: Aircraft): Box {
  return a.kind === 'transport' ? AIRSPACE.transport : a.kind === 'jet' ? AIRSPACE.jet : a.variant === 'gunship' ? AIRSPACE.gunship : AIRSPACE.heli;
}
/** Hit radius against player fire. */
export const airRadius = (a: Aircraft) => a.kind === 'transport' ? 34 * TRANSPORT_SCALE : a.kind === 'helicopter' ? 22 : 20;
export const isFlying = (a: Aircraft) => a.alive && a.state !== 'dying';
/** Can be hit by player fire: flying, and not a jet still announced off-screen. */
export const isTargetable = (a: Aircraft) => isFlying(a) && !(a.kind === 'jet' && a.state === 'warning');

export function countGunships(g: Game) {
  let n = 0;
  for (const a of g.aircraft) if (isFlying(a) && a.kind === 'helicopter' && a.variant === 'gunship') n++;
  return n;
}

/**
 * Entry x that keeps a new helicopter clear of everything already entering: a full airframe behind anything in its
 * band, half behind the neighbouring bands, and well behind a transport it would pass under.
 */
export function laneEntryX(g: Game, lane: number, x: number) {
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const o of g.aircraft) {
      if (!o.alive || o.kind === 'jet' || o.egress !== undefined) continue;
      const ref = o.kind === 'helicopter' && o.state !== 'dying' ? o.lane : o.y, dy = Math.abs(ref - lane);
      const need = o.kind === 'transport' ? (dy < 58 ? 150 : 0) : dy < 26 ? 112 : dy < 66 ? 62 : 0;
      if (need && o.x > x - need) { x = o.x + need; moved = true; }
    }
    if (!moved) break;
  }
  return x;
}

/** Firing station for a new gunship: `want`, or the nearest x in 600-800 clear of other stations at that altitude. */
export function gunshipStation(g: Game, lane: number, want: number) {
  const taken: number[] = [];
  for (const o of g.aircraft) {
    if (!isFlying(o) || o.kind !== 'helicopter' || o.variant !== 'gunship' || o.egress !== undefined || Math.abs(o.lane - lane) > 44) continue;
    const station = o.dropXs[o.dropsDone]; if (station !== undefined) taken.push(station);
  }
  const clear = (x: number) => taken.every(t => Math.abs(t - x) >= 118);
  if (clear(want)) return want;
  for (let d = 8; d <= 200; d += 8) {
    for (const x of [want - d, want + d]) if (x >= 600 && x <= 800 && clear(x)) return x;
  }
  return want;
}

/** The nearest airframe ahead (left) that a helicopter would run into at its altitude. */
export function laneLeader(g: Game, h: Helicopter, egressing = false) {
  let lead: Aircraft | undefined;
  const [hw, hh] = airBox(h);
  for (const o of g.aircraft) {
    if (o === h || !isFlying(o) || o.kind === 'jet' || (o.egress !== undefined) !== egressing) continue;
    const [ow, oh] = airBox(o);
    if (o.x < h.x && h.x - o.x < hw + ow + 14 && Math.abs(o.y - h.y) < hh + oh + 2 && (!lead || o.x > lead.x)) lead = o;
  }
  return lead;
}

/** A chute, air mine or tank canopy in a climbing helicopter's way up. Over the pit side it climbs on regardless. */
export function chuteOverhead(g: Game, h: Helicopter) {
  if (h.x < 380) return false;
  const [hw, hh] = airBox(h);
  const inWay = (ox: number, oy: number, [ow, oh]: Box) =>
    ox - h.x < hw + ow + 4 && h.x - ox < hw + ow + 4 - h.vx * 0.5 && h.y - oy > -(hh + oh) && h.y - oy < hh + oh + 30;
  for (const t of g.troopers) if (t.alive && t.carrier !== h.id && (t.state === 'parachute' || t.state === 'falling') && inWay(t.x, t.y - 14, AIRSPACE.chute)) return true;
  for (const m of g.mines) if (m.alive && inWay(m.x, m.y - 14, AIRSPACE.mine)) return true;
  for (const t of g.tanks) if (t.alive && t.state === 'descending' && inWay(t.x, t.y - 30, TANK_CHUTE_BOX)) return true;
  return false;
}

/** What blocks a climbing-out helicopter's path up: an airframe just above, or a jet about to streak through. */
export function climbBlocker(g: Game, a: Aircraft): Aircraft | undefined {
  const [hw, hh] = airBox(a);
  for (const o of g.aircraft) {
    if (o === a || !isFlying(o)) continue;
    const [ow, oh] = airBox(o);
    if (o.kind === 'jet') {
      if (g.status !== 'active') continue;
      // Only while still below the jet's band: once in it, the quickest way clear is up and through.
      const jx = o.state === 'warning' ? W + 80 : o.x, ahead = jx - a.x;
      if (ahead > -ow - hw && ahead < 600 && a.y - hh > o.y + oh - 2 && a.y - hh - o.y < 70 + oh) return o;
      continue;
    }
    if (Math.abs(o.x - a.x) < hw + ow + 8 && o.y < a.y && a.y - o.y < hh + oh + 26) {
      // A transport running out from behind only blocks if it would arrive before the ship has climbed clear.
      if (o.kind === 'transport' && o.egress !== undefined && o.x > a.x) {
        const reach = (o.x - a.x - (hw + ow)) / Math.max(1, a.vx - o.vx), clear = (a.y + hh - (o.y - oh)) / EGRESS.heliClimb;
        if (reach > clear + 0.25) continue;
      }
      return o;
    }
  }
  return undefined;
}

/** Penalty for flying a helicopter at altitude y through a falling canopy, now and shortly after. */
function chuteCost(h: Helicopter, y: number, ox: number, oy: number, ovx: number, ovy: number, [ow, oh]: Box) {
  const [hw, hh] = airBox(h);
  let cost = 0;
  for (const T of HORIZONS) {
    const ix = hw + ow + 4 - Math.abs(h.x + h.vx * T - (ox + ovx * T));
    const iy = hh + oh + 2 - Math.abs(y - (oy + ovy * T));
    if (ix > 0 && iy > 0) cost += ix * iy * 1.5;
  }
  return cost;
}

const isHolding = (o: Aircraft) => o.kind === 'helicopter' && (o.state === 'dropTell' || Math.abs(o.vx) < 30);

/** Overlap penalty at altitude y against airframes this helicopter must yield to, and against canopies. */
function altitudeCost(g: Game, h: Helicopter, y: number) {
  const [hw, hh] = airBox(h);
  let cost = 0;
  for (const o of g.aircraft) {
    if (o === h || !o.alive || o.kind === 'jet') continue;
    const wreck = o.state === 'dying';
    // Newer airframes yield to older ones; transports, wrecks and gunships holding station never yield.
    if (!wreck && o.kind === 'helicopter' && o.id > h.id && !(isHolding(o) && !isHolding(h))) continue;
    const [ow, oh] = wreck ? WRECK_BOX : airBox(o);
    for (const T of HORIZONS) {
      const ix = hw + ow + 6 - Math.abs(h.x + h.vx * T - (o.x + o.vx * T));
      const iy = hh + oh + 3 - Math.abs(y - (o.y + (wreck ? o.vy * T : 0)));
      // An airframe weighs far more than a canopy: never dodge a chute into a hull.
      if (ix > 0 && iy > 0) cost += ix * iy * (wreck ? 8 : 4);
    }
  }
  for (const t of g.troopers) {
    if (!t.alive || t.carrier === h.id || (t.state !== 'parachute' && t.state !== 'falling')) continue;
    cost += 0.5 * chuteCost(h, y, t.x, t.y - 14, t.vx, t.vy, AIRSPACE.chute);
  }
  for (const m of g.mines) if (m.alive) cost += 0.6 * chuteCost(h, y, m.x, m.y - 14, m.vx, m.vy, AIRSPACE.mine);
  for (const t of g.tanks) if (t.alive && t.state === 'descending') cost += 0.6 * chuteCost(h, y, t.x, t.y - 30, t.vx, 88, TANK_CHUTE_BOX);
  return cost;
}

/** The altitude offset (from AIRSPACE.steps) that keeps a helicopter clearest, preferring its lane and current offset. */
export function bestDodge(g: Game, h: Helicopter, base: number) {
  const current = h.dodge ?? 0, steps = AIRSPACE.steps;
  const floor = h.variant === 'gunship' ? AIRSPACE.gunshipFloor : AIRSPACE.heliBand[1];
  let best = current, bestCost = Infinity;
  for (let k = -1; k < steps.length; k++) {
    const offset = k < 0 ? current : steps[k]!;
    const y = base + offset;
    if (k >= 0 && (y < AIRSPACE.heliBand[0] || y > floor)) continue;
    const cost = Math.abs(offset) * 0.9 + Math.abs(offset - current) * 0.6 + altitudeCost(g, h, y);
    if (cost < bestCost - 1e-6) { bestCost = cost; best = offset; }
  }
  return best;
}

/** A troop ship only opens its door with no airframe in the column below. */
export function dropColumnClear(g: Game, h: Helicopter) {
  for (const o of g.aircraft) {
    if (o === h || !isFlying(o) || o.kind === 'jet') continue;
    const [ow] = airBox(o), dy = o.y - h.y;
    if (dy > 12 && dy < 170 && Math.abs(o.x + o.vx * 0.6 - h.x) < ow + 22) return false;
  }
  return true;
}

/** No helicopter below a mine released at (x, y), now or over the next second. */
export function mineColumnClear(g: Game, x: number, y: number) {
  for (const a of g.aircraft) {
    if (!isFlying(a) || a.kind !== 'helicopter') continue;
    const dy = a.y - y;
    if (dy > 0 && dy < 230 && Math.min(Math.abs(a.x - x), Math.abs(a.x + a.vx - x)) < airBox(a)[0] + AIRSPACE.mine[0] + 10) return false;
  }
  return true;
}

