import { PHASES } from '../config.js';
import type { Game } from '../game.js';

/**
 * Skips the schedule up to `targetSec` (attract demo and QA). Unless `suppressBanner` is set, the
 * phase index stays one behind so the phase banner still plays on the next tick.
 */
export function jumpToMissionTime(game: Game, targetSec: number, suppressBanner: boolean) {
  game.spawnProtection = 0;
  game.elapsed = targetSec;
  game.heldFor = targetSec;
  let phase = 0;
  for (let i = 0; i < PHASES.length; i++) if (targetSec >= PHASES[i]!.start) phase = i;
  game.phaseIndex = suppressBanner ? phase : Math.max(0, phase - 1);
  for (const spawn of game.schedule) spawn.done = spawn.due < targetSec;
}
