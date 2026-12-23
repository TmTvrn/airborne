// Beats of the victory ceremony.
import type { Game } from '../../game.js';
import { ease, still } from './theme.js';

/** Victory beats, in seconds after the banner (reliefPhase 2). The strike gets the stage first: only a slim
 *  strip says RELIEF ARRIVED (with the restart pill) while the second wave's napalm line and the cook-offs
 *  sweep the field and the console stays as it was. Once the field has swept, the full citation drops in,
 *  its medals are pinned one by one, and the after-action report slides up over the console. */
export const VICTORY = { strip: 0.3, ceremony: 1.7, banner: 0.4, medals: 2.05, medalDur: 0.55, report: 1.8, reportDur: 0.45, tally: 2.15 } as const;

/** Seconds since the victory banner (reliefPhase 2), or -1 before it. */
export function victoryTime(g: Game) { return g.status === 'relief' && g.reliefPhase >= 2 ? g.statusTimer - g.reliefBannerAt : -1; }

/** 0..1: how far the after-action report has slid up over the console. */
export function reportSlide(g: Game) {
  const t = victoryTime(g);
  if (t < 0) return 0;
  return still() ? 1 : ease((t - VICTORY.report) / VICTORY.reportDur);
}
