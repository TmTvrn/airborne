// How hard the mission is right now: phase tempo, live caps and the pit's condition.
import { PHASE_ENEMIES, PHASES, PRESSURE_BY_SANDBAGS, tempoAt, type UnitCaps } from '../config.js';
import type { Game } from '../game.js';

export function phaseAt(t: number) {
  let idx = 0;
  for (let i = 0; i < PHASES.length; i++) if (t >= PHASES[i]!.start) idx = i;
  return idx;
}
/** Current phase from the clock (g.phaseIndex lags a frame after a time jump). */
export const phaseOf = (g: Game) => phaseAt(g.elapsed);
export const enemies = (g: Game) => PHASE_ENEMIES[phaseOf(g)]!;
export const tuning = (g: Game) => tempoAt(phaseOf(g), g.elapsed);

/** Live cap for a class of unit. */
export const unitCap = (g: Game, kind: keyof UnitCaps) => tuning(g).caps[kind];

/** Multiplier on attack spacing and reloads: above 1 eases off. */
export const strain = (g: Game) => PRESSURE_BY_SANDBAGS[g.integrity >= 3 ? 3 : g.integrity === 2 ? 2 : 1];

/** On the last sandbag one fewer attack comes at once. */
export const maxAttacks = (g: Game) => g.integrity <= 1 ? 1 : tuning(g).maxAttacks;
