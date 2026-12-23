import { COUNTDOWN, PHASE_TIME, PHASES, WEAPONS } from '../config.js';
import type { Game } from '../game.js';
import { phaseOf } from './difficulty.js';
import { telegraphing } from './threats.js';

/** Captions that teach a mechanic. They never cover the screen while a telegraphed attack is in play. */
const TUTORIALS: ReadonlySet<string> = new Set(['heat', 'transport', 'cut', 'ricochet', 'rally', 'hotswap', 'cargo']);
const isCountdown = (key: string) => key.startsWith('cd');

export function showCaption(g: Game, caption: string, sub = '', time = 2.2) {
  g.caption = caption; g.captionSub = sub; g.captionTimer = time; g.captionTutorial = false; g.captionMajor = false;
}
export function clearCaption(g: Game) { g.caption = ''; g.captionSub = ''; g.captionTimer = 0; g.captionTutorial = false; }
/** A caption that carries the mission (phase, set piece, a hit on the pit): kill call-outs never cut it short. */
export function announce(g: Game, caption: string, sub = '', time = 2.2) { showCaption(g, caption, sub, time); g.captionMajor = true; }
/** A kill call-out (DOMINO CUT, CRUSHED ...), dropped while a mission caption is still up. */
export function callOut(g: Game, caption: string, sub = '', time = 1.2) {
  if (g.captionMajor && g.captionTimer > 0.5) return;
  showCaption(g, caption, sub, time);
}
export function showOnce(g: Game, key: string, caption: string, sub = '', time = 2.2) {
  if (g.captionsShown.has(key)) return;
  const tutorial = TUTORIALS.has(key);
  // Tutorials wait for a quiet moment (not marked shown, so they still get their turn).
  if (tutorial && telegraphing(g, true)) return;
  g.captionsShown.add(key);
  // Teaching captions belong to the first phases; later they would only cover the sky.
  if (g.elapsed >= PHASE_TIME.combinedArms && !isCountdown(key)) return;
  showCaption(g, caption, sub, time);
  g.captionTutorial = tutorial; g.captionMajor = isCountdown(key);
}

export function updatePhaseCaption(g: Game) {
  const idx = phaseOf(g);
  if (idx !== g.phaseIndex || (idx === 0 && !g.captionsShown.has('phase0'))) {
    g.phaseIndex = idx;
    if (idx === 0) g.captionsShown.add('phase0');
    if (g.elapsed > 0.5 || idx === 0) announce(g, PHASES[idx]!.name, PHASES[idx]!.subtitle, 2.6);
  }
  const countdown = COUNTDOWN.find(c => g.elapsed >= c.at);
  if (countdown) showOnce(g, countdown.key, countdown.title, countdown.sub);
}

/** Tutorials triggered by what is happening on the field. */
export function updateTutorials(g: Game) {
  if (g.elapsed > 8 && g.troopers.some(t => t.state === 'rallied')) {
    const count = g.banzaiSize() === 4 ? 'Four' : 'Three';
    showOnce(g, 'rally', 'TROOPS GATHERING', `${count} at the cactus will charge.`, 2.4);
  }
  if (g.tanks.some(t => t.state === 'aiming')) showOnce(g, 'tankAim', 'TANK AIMING', 'A mortar hit spoils its shot.', 2);
  const aa = g.weapon === 'aa', heat = aa ? g.aaHeat : g.mortarHeat;
  if (!heat.overheated && heat.value >= (aa ? WEAPONS.aa.warn : WEAPONS.mortar.warn)) showOnce(g, 'hotswap', 'HOT SWAP', 'SPACE vents heat as you swap.');
}

/** A tutorial never sits over a live wind-up: the telegraph is the message. */
export function hideTutorialUnderThreat(g: Game) {
  if (g.captionTutorial && g.captionTimer > 0 && telegraphing(g, true)) clearCaption(g);
}
