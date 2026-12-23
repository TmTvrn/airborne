// How hard the mission is right now: phase, director tuning, live caps and adaptive pressure.
import { DIRECTOR, HOLD_CAPS, LIMITS, MISSION_SECONDS, PHASE_ENEMIES, PHASES, PRESSURE, SETPIECE, SURGE } from '../config.js';
import { clamp, lerp } from '../collision.js';
import type { Game } from '../game.js';

export function phaseAt(t: number) {
  let idx = 0;
  for (let i = 0; i < PHASES.length; i++) if (t >= PHASES[i]!.start) idx = i;
  return idx;
}
/** Current phase from the clock (g.phaseIndex lags a frame after a time jump). */
export const phaseOf = (g: Game) => phaseAt(g.elapsed);
export const enemies = (g: Game) => PHASE_ENEMIES[phaseOf(g)]!;
/** The final crescendo is on. */
export const surging = (g: Game) => g.status === 'active' && g.elapsed >= SURGE.start;
export const inSetPiece = (g: Game) => g.status === 'active' && g.elapsed >= SETPIECE.start && g.elapsed < SETPIECE.end;
export const tuning = (g: Game) => DIRECTOR[surging(g) ? DIRECTOR.length - 1 : phaseOf(g)]!;

/** Live cap for a class of unit: LIMITS, raised during the set piece, HOLD THE LINE and the crescendo. */
export function unitCap(g: Game, kind: 'helicopters' | 'transports' | 'jets' | 'infantry' | 'tracers') {
  if (surging(g)) return SURGE[kind];
  if (inSetPiece(g)) return SETPIECE[kind];
  return g.status === 'active' && phaseOf(g) >= 4 ? HOLD_CAPS[kind] : LIMITS[kind];
}

/** 0..1 progress through the current phase. */
function phaseRamp(g: Game) {
  const p = phaseOf(g), start = PHASES[p]!.start, end = PHASES[p + 1]?.start ?? MISSION_SECONDS;
  return clamp((g.elapsed - start) / (end - start), 0, 1);
}
/** On-screen hostile ceiling. */
export function fieldCeiling(g: Game) {
  if (inSetPiece(g)) return SETPIECE.cap;
  const t = tuning(g); return Math.round(lerp(t.cap, t.capEnd, phaseRamp(g)));
}
/** Live hostiles the director tops the field up to. */
export function fieldFloor(g: Game) {
  if (inSetPiece(g)) return SETPIECE.floor;
  const t = tuning(g); return Math.round(lerp(t.floor, t.floorEnd, phaseRamp(g)));
}

export const parIntegrity = (g: Game) => g.elapsed < PRESSURE.par[0] ? 3 : g.elapsed < PRESSURE.par[1] ? 2 : 1;
/** Sandbags behind par (negative: ahead). */
export const deficit = (g: Game) => parIntegrity(g) - g.integrity;
/** 0..1: how far the ahead-of-par push has hardened. */
export const aheadRamp = (g: Game) => g.clock.aheadSince < 0 ? 0 : clamp((g.elapsed - g.clock.aheadSince) / PRESSURE.ramp, 0, 1);

/** Multiplier on attack spacing and reloads: below 1 pushes harder, above 1 eases off. */
export function strain(g: Game) {
  const d = deficit(g), P = PRESSURE;
  const even = g.elapsed >= P.par[0] ? P.evenLate : P.even;
  let k = d <= -2 ? P.ahead2 : d === -1 ? P.ahead1 : d === 0 ? even : d === 1 ? P.behind1 : P.behind2;
  if (d < 0) k *= 1 - aheadRamp(g) * (1 - P.rampFloor);
  // Shortly after a hit the position gets room to recover, whatever the par says.
  if (g.clock.lastHitAt >= 0 && g.elapsed - g.clock.lastHitAt < P.recover) k = Math.max(k, P.recoverStrain);
  return g.integrity <= 1 ? Math.max(k, P.lastStand) : k;
}

export function maxAttacks(g: Game) {
  const d = deficit(g), base = tuning(g).maxAttacks;
  return Math.max(1, d >= 2 ? 1 : d === 1 ? base - 1 : g.integrity <= 1 ? 1 : d <= -1 ? base + 1 : base);
}
