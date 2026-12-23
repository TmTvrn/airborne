// Per-frame world light under the units: fire light and the blast flash.
import { smoothstep, clamp } from '../../collision.js';
import { BUNKER, H, W } from '../../config.js';
import type { Game } from '../../game.js';
import { BEDROCK_Y, clock, getGlow, reducedMotion, spend } from '../common.js';
import { blitOverlay } from './frame-grade.js';
import { blitPlate, reliefOf } from './plate.js';
import { WRECK_LIFE } from './wrecks.js';

/** A soft glow sprite. \`billed\` is false when a clipped patch replays light already paid for this frame. */
function fireGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number, billed: boolean) {
  if (alpha <= 0.004) return;
  // Always the soft sprite: big banded discs would show hard edges on the sky.
  if (billed) spend('glow');
  ctx.globalAlpha = Math.min(1, alpha); ctx.drawImage(getGlow('warm'), x - r, y - r, r * 2, r * 2);
}

/**
 * Warm additive fire light on the painted world: explosions, burning hulks and a burning pit light
 * the scene behind the units (ground pools: drawGroundLight). Kept compact (raster cost is area):
 * the three newest blasts and the burning hulks, each a ~2.5x-radius glow.
 */
function drawFireLight(ctx: CanvasRenderingContext2D, g: Game, dusk: number, billed: boolean) {
  const gain = (0.16 + 0.28 * dusk) * (g.status === 'relief' ? 0.85 : 1);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, BEDROCK_Y); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingQuality = 'medium';
  // Budget the summed light so a carpet of blasts warms the scene without blowing it out. (The blast
  // layer throws each young fireball's light over the units; this is the sky and the far field lit
  // behind them.) In the relief strike every bomb that lands flashes a wide warm light across the
  // field and the sky above it, so the light walks with the carpet: the finale's sky lighting change.
  const relief = g.status === 'relief';
  let budget = relief ? 1.5 : 1.1, lights = 0;
  for (let i = g.explosions.length - 1; i >= 0; i--) {
    const e = g.explosions[i]!;
    if (e.kind === 'flak' || e.life <= 0 || budget <= 0 || lights >= 1) continue;
    const k = clamp(1 - e.life / e.maxLife, 0, 1);
    if (relief && (e.kind !== 'big' || k > 0.6)) continue;
    lights++;
    const a = Math.min(budget, (1 - k) ** 1.2 * gain * (e.kind === 'big' ? 1.25 : e.kind === 'air' ? 0.8 : 1) * (relief ? 1.15 : 1));
    budget -= a;
    fireGlow(ctx, e.x, e.y - e.radius * (relief ? 0.8 : 0.3), relief ? Math.min(120, e.radius * 1.7) : Math.min(124, e.radius * 2.25), a * 1.12, billed);
  }
  let hulks = 0;
  for (let i = g.decals.length - 1; i >= 0 && hulks < 3; i--) {
    const d = g.decals[i]!;
    if (d.kind !== 'wreck') continue;
    const age = WRECK_LIFE - d.life, burn = 1 - smoothstep(6, 26, age);
    if (burn <= 0.02) continue;
    hulks++;
    const fl = 0.8 + 0.2 * Math.sin(clock * 13 + d.seed * 3) * Math.sin(clock * 5.3 + d.seed);
    fireGlow(ctx, d.x, d.y - 18, 46 + d.r * 0.8, gain * 0.8 * burn * fl, billed);
  }
  // The pit burns on its last sandbag (or once lost); in the relief it is down to embers.
  const pit = g.status === 'lost' ? 0.6 : g.status === 'active' && g.integrity <= 1 ? 0.55 : 0;
  if (pit > 0) {
    const fl = 0.82 + 0.18 * Math.sin(clock * 11) * Math.sin(clock * 4.1 + 1);
    fireGlow(ctx, BUNKER.x + 4, BUNKER.y - 18, 96 * (0.6 + 0.4 * pit), (0.16 + 0.26 * dusk) * pit * fl, billed);
  }
  ctx.restore();
}

function applyLiveGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number, billed: boolean) {
  drawFireLight(ctx, g, dusk, billed);
  // The blast flash lights the world behind the units, so they silhouette against it.
  const flash = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (flash > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = flash * 0.3; ctx.fillStyle = g.flashColor; ctx.fillRect(-16, -16, W + 32, H + 32);
    ctx.restore();
  }
}

/**
 * Live light on the painted world only: called right after the world layers and before any unit, so
 * fire light and flashes never wash out hostile outlines and rims.
 */
export function drawPlateGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  applyLiveGrade(ctx, g, dusk, true);
  // Golden-hour sun bloom, under the units: over them it washed tanks and soldiers to pale pink.
  const relief = reliefOf(g);
  if (relief > 0) blitOverlay(ctx, 'bloom', relief, 'lighter');
}

/** Redraws the graded, lit plate inside \`clip\` (the front sandbags, over the gun bases and crew). */
export function drawPlateClip(ctx: CanvasRenderingContext2D, clip: Path2D, g: Game, dusk: number) {
  ctx.save();
  ctx.clip(clip);
  blitPlate(ctx);
  applyLiveGrade(ctx, g, dusk, false);
  ctx.restore();
}
