// Frame compositor: draws every layer in order. Layers live in src/render/*.ts.
import type { Game } from './game.js';
import { advanceClock, reducedMotion, duskAmount } from './render/common.js';
import { drawBackdrop, drawDecals, drawCactus, drawShadows, drawGrade, drawPlateGrade } from './render/world.js';
import { drawRallyMarker, drawAircraft, drawFriendlies, drawTanks, drawTroopers, drawMines, drawWarnings } from './render/units.js';
import { drawProjectiles, drawExplosions, drawParticles } from './render/fx.js';
import { drawBunker, drawAimAids, drawCursor } from './render/bunker.js';
import { drawHud, drawCaption, drawFooter, drawStatus, drawStatusUnderlay } from './render/hud.js';

export function render(ctx: CanvasRenderingContext2D, g: Game, alpha: number, scaleX: number, scaleY: number, dt: number, showCursor = true, showHud = true) {
  advanceClock(dt);
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const dusk = duskAmount(g);
  const amp = reducedMotion?.matches ? 0 : g.shake * g.shake;
  const sx = amp > 0.001 ? (Math.sin(g.shakePhase) * 0.65 + Math.sin(g.shakePhase * 1.73 + 1.1) * 0.35) * amp * 6 : 0;
  const sy = amp > 0.001 ? (Math.cos(g.shakePhase * 1.29 + 0.7) * 0.65 + Math.sin(g.shakePhase * 2.11) * 0.35) * amp * 4.5 : 0;
  ctx.save(); ctx.translate(sx, sy);
  drawBackdrop(ctx, dusk);
  drawDecals(ctx, g);
  drawCactus(ctx, g, dusk);
  // Grade the painted world before any unit is drawn, so sprites keep their contrast.
  drawPlateGrade(ctx, g, dusk);
  drawStatusUnderlay(ctx, g);
  drawShadows(ctx, g, alpha);
  drawRallyMarker(ctx, g);
  // Infantry first so armour always reads in front of a crowd.
  drawTroopers(ctx, g, alpha, dusk);
  drawTanks(ctx, g, alpha, dusk);
  drawMines(ctx, g, alpha);
  drawAircraft(ctx, g, alpha, dusk);
  drawFriendlies(ctx, g, alpha, dusk);
  drawProjectiles(ctx, g, alpha);
  drawExplosions(ctx, g);
  drawParticles(ctx, g, alpha, false);
  drawBunker(ctx, g, dusk);
  drawParticles(ctx, g, alpha, true);
  // Aim guides belong to a player at the gun: not to the title demo or the pause screen.
  if (showCursor) drawAimAids(ctx, g);
  drawWarnings(ctx, g);
  ctx.restore();
  drawGrade(ctx, g, dusk);
  if (showHud) drawHud(ctx, g);
  drawCaption(ctx, g);
  if (showHud) drawFooter(ctx, g);
  drawStatus(ctx, g);
  if (showCursor) drawCursor(ctx, g);
}

export { resetRenderCaches, drawRibbonBar } from './render/common.js';
