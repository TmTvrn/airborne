// Frame compositor: draws every layer in order. Layers live in src/render/*.ts.
import type { Game } from './game.js';
import { advanceClock, reducedMotion, duskAmount, resetFxBudget, resetRenderCaches as resetSpriteCaches } from './render/common.js';
import { drawBackdrop, resetPlateCache } from './render/world/plate.js';
import { drawDecals } from './render/world/decals.js';
import { drawCactus, drawShadows } from './render/world/scenery.js';
import { drawPlateGrade } from './render/world/live-grade.js';
import { drawStatusUnderlay } from './render/world/defeat-grade.js';
import { drawGrade, resetOverlayCache } from './render/world/frame-grade.js';
import { resetMarkCache } from './render/world/ground-marks.js';
import { drawRallyMarker, drawAircraft, drawFriendlies, drawTanks, drawTroopers, drawMines, drawWarnings } from './render/units.js';
import { drawProjectiles, drawExplosions, drawParticles } from './render/fx.js';
import { drawGunPit } from './render/pit/gun-pit.js';
import { drawAimAids } from './render/pit/mortar-preview.js';
import { drawCursor } from './render/pit/crosshair.js';
import { drawHud, drawFooter, drawStatus } from './render/hud.js';
import { drawCaption } from './render/hud/caption.js';

export function render(ctx: CanvasRenderingContext2D, g: Game, alpha: number, scaleX: number, scaleY: number, dt: number, showCursor = true, showHud = true) {
  advanceClock(dt);
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const dusk = duskAmount(g);
  const amp = reducedMotion?.matches ? 0 : g.shake * g.shake;
  const sx = amp > 0.001 ? (Math.sin(g.shakePhase) * 0.65 + Math.sin(g.shakePhase * 1.73 + 1.1) * 0.35) * amp * 6 : 0;
  const sy = amp > 0.001 ? (Math.cos(g.shakePhase * 1.29 + 0.7) * 0.65 + Math.sin(g.shakePhase * 2.11) * 0.35) * amp * 4.5 : 0;
  ctx.save(); ctx.translate(sx, sy);
  resetFxBudget(ctx); // refill the FX sprite budget for this frame
  drawBackdrop(ctx, g, dusk);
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
  drawGunPit(ctx, g, dusk);
  drawParticles(ctx, g, alpha, true);
  // Aim guides belong to a player at the gun: not to the title demo or the pause screen.
  if (showCursor) drawAimAids(ctx, g);
  drawWarnings(ctx, g);
  ctx.restore();
  drawGrade(ctx, g);
  if (showHud) drawHud(ctx, g);
  drawCaption(ctx, g);
  if (showHud) drawFooter(ctx, g);
  drawStatus(ctx, g);
  if (showCursor) drawCursor(ctx, g);
}

/** Drops every offscreen canvas of the scene (after a canvas context loss). */
export function resetRenderCaches() {
  resetSpriteCaches();
  resetPlateCache();
  resetOverlayCache();
  resetMarkCache();
}
