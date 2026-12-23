// Air mines: released by transports, drifting down on a drogue; armed ones steer onto the gun pit.
import { AIRSPACE, BUNKER, COLORS, PHASE_TIME, UNITS, groundAt } from '../config.js';
import { clamp, dist2, lerp } from '../collision.js';
import type { Game } from '../game.js';
import type { AirMine } from '../types.js';
import { airBox, isTargetable } from './airspace.js';
import { canLaunch } from './attackClock.js';
import { queueBunkerDamage } from './bunker.js';
import { callOut, showOnce } from './captions.js';
import { damageAircraft, damageTank, killTrooper } from './damage.js';
import { explode, hitMarker } from './effects.js';
import { interceptProjectile } from './enemyFire.js';
import { offTheRail, isTracer } from './projectileKinds.js';

/** Mission time from which a mine may steer onto the pit. */
const FIRST_ARMED_MINE = PHASE_TIME.airAlarm + 30;

export function releaseAirMine(g: Game, x: number, y: number) {
  const rng = g.rng;
  const vy = rng.range(27, 32);
  const fall = (landX: number) => (groundAt(landX) - 10 - y) / vy;
  // Armed mines come down on the front lip of the pit, so interceptions burst over the slope, not the sandbags.
  const armedX = BUNKER.x + rng.range(52, 96);
  // The first mines drift harmlessly (they teach the drop line and the chain blast).
  const armed = x > armedX + 160 && g.elapsed >= FIRST_ARMED_MINE && canLaunch(g, fall(armedX));
  const landX = armed ? armedX : Math.min(x - 30, rng.range(345, 480));
  const vx = Math.min(-12, (landX - x) / fall(landX));
  g.mines.push({ id: g.takeId(), kind: 'airMine', x, y, px: x, py: y, vx, vy, alive: true, pulse: 0, armed, landX, drift: 0 });
  g.events.push({ type: 'airMineDrop', x, y });
  showOnce(g, 'airMine', 'AIR MINE!', 'Shoot it near enemies for a chain blast.', 2.4);
}

/** Steers onto the landing point, swinging clear of any airframe below so the chute never sits on a rotor. */
function steerMine(g: Game, m: AirMine, landX: number, dt: number) {
  const fall = Math.max(0.4, (groundAt(m.x) - 10 - m.y) / Math.max(1, m.vy));
  let push = 0;
  if (fall > 2) {
    for (const a of g.aircraft) {
      if (!a.alive || a.state === 'dying' || a.kind === 'jet') continue;
      const [aw, ah] = airBox(a), dx = m.x - (a.x + a.vx * 0.4), dy = (m.y - 14) - a.y;
      const reachX = aw + AIRSPACE.mine[0] + AIRSPACE.mineClear, reachY = ah + AIRSPACE.mine[1] + AIRSPACE.mineClear;
      if (Math.abs(dx) < reachX && Math.abs(dy) < reachY) push += (dx >= 0 ? 1 : -1) * (1 - Math.abs(dx) / reachX + 0.35) * 70;
    }
  }
  m.drift = lerp(m.drift ?? 0, clamp(push, -70, 70), Math.min(1, dt * 3));
  m.vx = clamp((landX - m.x) / fall, -60, 60) + m.drift;
}

export function updateMines(g: Game, dt: number) {
  for (const m of g.mines) {
    if (!m.alive) continue;
    m.px = m.x; m.py = m.y; m.pulse += dt;
    if (m.landX !== undefined && g.status !== 'lost') steerMine(g, m, m.landX, dt);
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (m.y >= groundAt(m.x) - 10) {
      m.alive = false;
      if (g.status === 'active' && m.armed && m.x < 260) queueBunkerDamage(g, 'missile');
      explode(g, m.x, groundAt(m.x), m.armed ? 1.4 : 0.9, 'ground');
      g.events.push({ type: 'impact', x: m.x, y: groundAt(m.x), strength: 1.4 });
    } else if (m.x < -40) m.alive = false;
  }
}

/** Shot down: everything within the blast radius takes it, including other mines. */
export function detonateAirMine(g: Game, m: AirMine) {
  if (!m.alive) return;
  m.alive = false;
  hitMarker(g, COLORS.critical);
  g.hitStop = Math.max(g.hitStop, 0.025);
  explode(g, m.x, m.y, 1.9, 'big');
  g.events.push({ type: 'impact', x: m.x, y: m.y, strength: 1.8 });
  const r2 = UNITS.airMineRadius ** 2;
  const inBlast = (e: { x: number; y: number }) => dist2(m.x, m.y, e.x, e.y) <= r2;
  let hits = 0;
  for (const t of g.troopers) if (t.alive && inBlast(t)) { killTrooper(g, t, 'blast'); hits++; }
  for (const p of g.enemyProjectiles) {
    if (p.alive && !isTracer(p) && !offTheRail(p) && inBlast(p)) { interceptProjectile(g, p); explode(g, p.x, p.y, 0.4, 'air'); hits++; }
  }
  for (const a of g.aircraft) if (isTargetable(a) && inBlast(a)) { damageAircraft(g, a, 2); hits++; }
  for (const t of g.tanks) if (t.alive && inBlast(t)) { damageTank(g, t, 1); hits++; }
  for (const o of g.mines) if (o !== m && o.alive && inBlast(o)) { detonateAirMine(g, o); hits++; }
  if (hits >= 2) callOut(g, 'CHAIN BLAST!', 'The air mine took its neighbours with it.', 1.4);
}
