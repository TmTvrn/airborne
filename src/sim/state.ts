// Bookkeeping the simulation keeps between ticks that renderers never read.
import type { Impact } from './attackClock.js';

export interface ClockState {
  /** No new attack launches before this mission time. */
  threatReadyAt: number;
  /** After a hit, no new attack may be timed to land before this mission time. */
  mercyUntil: number;
  tankFireReadyAt: number;
  banzaiReadyAt: number;
  /** Mission time since which the position has been ahead of par (-1 while at or behind par). */
  aheadSince: number;
  /** Mission time of the last sandbag lost (-1 before the first). */
  lastHitAt: number;
  /** Carrier whose own impact reservation is ignored while it checks whether it may drop its commando. */
  checkingCarrier: number;
}
export const newClock = (): ClockState => ({ threatReadyAt: 0, mercyUntil: 0, tankFireReadyAt: 0, banzaiReadyAt: 0, aheadSince: -1, lastHitAt: -1, checkingCarrier: -1 });

export interface DirectorState {
  /** Countdown to the next reinforcement wave. */
  reinforceTimer: number;
  /** Countdown to the next squad marching in from the right edge. */
  squadTimer: number;
  /** Seconds no telegraphed wind-up has been on screen. */
  darkFor: number;
  /** The set piece's armored push has rolled. */
  armorPushed: boolean;
}
export const newDirector = (): DirectorState => ({ reinforceTimer: 0, squadTimer: 0, darkFor: 0, armorPushed: false });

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
  idleTick: number; idle: boolean;
  /** Live smoke/dust and fire particles, for their budgets. */
  puffs: number; fires: number;
  impacts: Impact[];
  impactCount: number;
}
export const newScratch = (): SimScratch => ({ tick: 0, strafeTick: -1, strafeOk: false, idleTick: -1, idle: false, puffs: 0, fires: 0, impacts: [], impactCount: 0 });
