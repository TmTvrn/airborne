// Bookkeeping the simulation keeps between ticks that renderers never read.
import type { Impact } from './attackClock.js';

export interface ClockState {
  /** After a hit, no new attack may be timed to land before this mission time. */
  mercyUntil: number;
}
export const newClock = (): ClockState => ({ mercyUntil: 0 });

export interface DirectorState {
  /** Seconds the field has had nothing to engage. */
  clearFor: number;
  /** Filler waves sent, to rotate through them. */
  fillers: number;
  /** The set piece's armored push has rolled. */
  armorPushed: boolean;
}
export const newDirector = (): DirectorState => ({ clearFor: 0, fillers: 0, armorPushed: false });

export interface Bomb { at: number; jet: number; x: number; t: number; gy: number; size: number; blast: 'ground' | 'big' | 'air'; tank: number; }
/** The relief finale's second-wave plan; all times are statusTimer. */
export interface FinaleState {
  /** When the second strike wave launched (-1 before). */
  waveTwoAt: number;
  /** When the bomb line has crossed the field: the last of the enemy goes up then. */
  sweepEnd: number;
  /** Hulls the bomb line blows up and chutes it sets alight. */
  targets: Array<{ id: number; at: number }>;
  /** Screen-flash beats, in order. */
  flashes: number[];
  /** Second-wave bomb releases still to come, in order. */
  bombs: Bomb[];
}
export const newFinale = (): FinaleState => ({ waveTwoAt: -1, sweepEnd: Infinity, targets: [], flashes: [], bombs: [] });

/** Per-tick memos and scratch buffers. */
export interface SimScratch {
  tick: number;
  strafeTick: number; strafeOk: boolean;
  /** Live smoke/dust and fire particles, for their budgets. */
  puffs: number; fires: number;
  impacts: Impact[];
  impactCount: number;
}
export const newScratch = (): SimScratch => ({ tick: 0, strafeTick: -1, strafeOk: false, puffs: 0, fires: 0, impacts: [], impactCount: 0 });
