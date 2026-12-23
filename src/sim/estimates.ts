// Time-to-impact estimates for everything that can hurt the pit.
import { BUNKER, KNOLL_FOOT_X, PIVOT, SKY, UNITS, W, groundAt } from '../config.js';
import type { Game } from '../game.js';
import type { BanzaiGroup, EnemyProjectile, Helicopter, Jet, Tank, Trooper } from '../types.js';
import { enemies } from './difficulty.js';

export const ROCKET_SPEED = 212;
export const TANK_SHELL_SPEED = 210;
/**
 * An aimed gunship rocket drops off its rail nose-low (`angle` rad below its line to the pit) at `speed0` of full speed,
 * then boosts over `boost` s and curves onto the pit at up to `turn` rad/s, so a salvo is visibly in flight below the
 * gunner's line of fire. `lag`: the extra seconds that adds to its flight.
 */
export const ROCKET_DROP = { angle: 0.36, speed0: 0.55, boost: 0.4, turn: 1.1, lag: 0.16 } as const;
/** Gunship salvo wind-up (nose down, pods lit) before the first rocket. */
export const GUNSHIP_TELL = 1.4;
/** Rocket pod offset from a gunship's centre. */
export const ROCKET_POD = { x: -24, y: 10 } as const;
/** A jet starts its lock here; the lock takes JET_LOCK_SECONDS at JET_SPEED. */
export const JET_LOCK_X = PIVOT.x + 680;
export const JET_LOCK_SECONDS = 0.38;
export const JET_SPEED = 480;
export const JET_WARNING_SECONDS = 1.25;
export const JET_ENTRY_X = W + 80;
/** A charging soldier reaches the sandbags here. */
export const SANDBAG_EDGE_X = BUNKER.x + 52;
const COMMANDO_SINK_SPEED = 42;

export function tankMuzzle(t: Tank) {
  const bx = t.x + UNITS.tankBarrelOffset.x, by = t.y + UNITS.tankBarrelOffset.y;
  return { x: bx + Math.cos(t.barrel) * UNITS.tankBarrelLen, y: by + Math.sin(t.barrel) * UNITS.tankBarrelLen };
}
export function shellFlight(t: Tank) {
  const m = tankMuzzle(t);
  return Math.max(0.25, Math.hypot(BUNKER.x + 6 - m.x, BUNKER.y - 4 - m.y) / TANK_SHELL_SPEED);
}
export const rocketFlight = (x: number, y: number) => Math.hypot(BUNKER.x - x, BUNKER.y - y) / ROCKET_SPEED + ROCKET_DROP.lag;
export const missileFlight = (g: Game, x: number, y: number) => Math.hypot(BUNKER.x - x, BUNKER.y - y) / enemies(g).missileSpeed + 0.3;
/** Wind-up left plus rocket flight for a gunship in its 'dropTell'. */
export const salvoEta = (h: Helicopter) => h.dropTell + rocketFlight(h.x + ROCKET_POD.x, h.y + ROCKET_POD.y);

/** Run-in from the lock point: lock, then missile flight from where the lock completes. */
function lockAndFly(g: Game, altitude: number) {
  return missileFlight(g, JET_LOCK_X - JET_LOCK_SECONDS * JET_SPEED - 20, altitude + 20);
}
/** Spawn-to-impact estimate for an armed jet that has not appeared yet. */
export function jetSpawnLead(g: Game) {
  return JET_WARNING_SECONDS + (JET_ENTRY_X - JET_LOCK_X) / JET_SPEED + JET_LOCK_SECONDS + lockAndFly(g, SKY.jet[1]);
}
export function jetEta(g: Game, j: Jet) {
  if (j.state === 'warning') return j.warning + (JET_ENTRY_X - JET_LOCK_X) / JET_SPEED + JET_LOCK_SECONDS + lockAndFly(g, j.altitude);
  if (!j.lockStarted) return Math.max(0, j.x - JET_LOCK_X) / JET_SPEED + JET_LOCK_SECONDS + lockAndFly(g, j.altitude);
  return Math.max(0, j.lock) + missileFlight(g, j.x - j.lock * JET_SPEED - 20, j.y + 8);
}

/** A non-suppressive enemy round already in flight. */
export function roundEta(g: Game, p: EnemyProjectile) {
  if (p.kind === 'tankShell') return Math.max(0, (BUNKER.x + 6 - p.x) / Math.min(-1, p.vx));
  return Math.hypot(BUNKER.x - p.x, BUNKER.y - p.y) / (p.kind === 'missile' ? enemies(g).missileSpeed : ROCKET_SPEED);
}

/** Commando still aboard: from the carrier's position to the satchel going off. */
export function carrierEta(x: number, y: number, speed: number) {
  const dropX = BUNKER.x + UNITS.commandoDropOffset;
  return Math.max(0, x - dropX) / Math.max(40, speed) + 0.3 + Math.max(0, groundAt(dropX) - UNITS.trooperH - y - 18) / COMMANDO_SINK_SPEED + UNITS.commandoLedgeTime;
}
/** Seconds until a commando still in the air touches down. */
export const commandoFallTime = (t: Trooper) => Math.max(0, groundAt(t.x) - UNITS.trooperH - t.y) / COMMANDO_SINK_SPEED;

export const mineEta = (x: number, y: number, vy: number) => Math.max(0, groundAt(x) - 10 - y) / Math.max(1, vy);

/** Seconds for a charging trooper at x to reach the sandbags. */
export function runTime(g: Game, x: number) {
  const e = enemies(g);
  return Math.max(0, x - KNOLL_FOOT_X) / e.chargeSpeed + Math.max(0, Math.min(x, KNOLL_FOOT_X) - SANDBAG_EDGE_X) / e.climbSpeed;
}
export function fastestRun(g: Game, members: readonly Trooper[]) {
  let run = Infinity;
  for (const t of members) run = Math.min(run, runTime(g, t.x));
  return run;
}
/** Run time of one squad member, including any stun still to shake off. */
export const chargeEta = (g: Game, t: Trooper) => runTime(g, t.x) + (t.state === 'stunned' ? Math.max(0, t.stateTimer) : 0);

export function findTrooper(g: Game, id: number) {
  for (const t of g.troopers) if (t.id === id && t.alive) return t;
  return undefined;
}
/** The squad member who will arrive first. */
export function frontRunner(g: Game, group: BanzaiGroup) {
  let lead: Trooper | undefined, best = Infinity;
  for (const id of group.members) {
    const t = findTrooper(g, id);
    if (!t) continue;
    const eta = chargeEta(g, t);
    if (eta < best) { best = eta; lead = t; }
  }
  return lead;
}
