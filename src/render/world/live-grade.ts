// Per-frame world light under the units: fire light and blast flash.
import { clamp, smoothstep } from '../../collision.js';
import { BUNKER, H, W } from '../../config.js';
import type { Game } from '../../game.js';
import { BEDROCK_Y, clock, getGlow, reducedMotion, spend } from '../common.js';
import { blitOverlay } from './frame-grade.js';
import { paintStaticGrade, plateNow, reliefOf } from './plate.js';
import { WRECK_LIFE } from './wrecks.js';

// True while the live grade is replayed inside a clip (drawPlateClip / regradePlateRect): the replay
// redraws the same fire-light sprites without spending the frame's sprite budget again.
let fireReplay = false;

function fireGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.004) return;
  // Always the soft sprite: big banded discs would show hard edges on the sky.
  if (!fireReplay) spend('glow');
  ctx.globalAlpha = Math.min(1, alpha); ctx.drawImage(getGlow('warm'), x - r, y - r, r * 2, r * 2);
}

/**
 * Warm additive fire light on the painted world: explosions, burning hulks and a burning pit light
 * the scene behind the units (ground pools: drawGroundLight). Kept compact (raster cost is area):
 * the three newest blasts and the burning hulks, each a ~2.5x-radius glow.
 */
function drawFireLight(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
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
    fireGlow(ctx, e.x, e.y - e.radius * (relief ? 0.8 : 0.3), relief ? Math.min(120, e.radius * 1.7) : Math.min(124, e.radius * 2.25), a * 1.12);
  }
  let hulks = 0;
  for (let i = g.decals.length - 1; i >= 0 && hulks < 3; i--) {
    const d = g.decals[i]!;
    if (d.kind !== 'wreck') continue;
    const age = WRECK_LIFE - d.life, burn = 1 - smoothstep(6, 26, age);
    if (burn <= 0.02) continue;
    hulks++;
    const fl = 0.8 + 0.2 * Math.sin(clock * 13 + d.seed * 3) * Math.sin(clock * 5.3 + d.seed);
    fireGlow(ctx, d.x, d.y - 18, 46 + d.r * 0.8, gain * 0.8 * burn * fl);
  }
  // The pit burns on its last sandbag (or once lost); in the relief it is down to embers.
  const pit = g.status === 'lost' ? 0.6 : g.status === 'active' && g.integrity <= 1 ? 0.55 : 0;
  if (pit > 0) {
    const fl = 0.82 + 0.18 * Math.sin(clock * 11) * Math.sin(clock * 4.1 + 1);
    fireGlow(ctx, BUNKER.x + 4, BUNKER.y - 18, 96 * (0.6 + 0.4 * pit), (0.16 + 0.26 * dusk) * pit * fl);
  }
  ctx.restore();
}

/**
 * Colour grade for the painted world only (plate, decals, cactus): called by the compositor right
 * after those layers and BEFORE any unit, so dusk, relief, fire light and alarm tints never wash
 * out hostile outlines and rims. The static part (dusk mute, sky multiply, relief wash, vignette)
 * is baked into the plate blit; this adds the live part (fire light, last-sandbag pulse, flash).
 */
export function drawPlateGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  fireReplay = false;
  if (plateNow.a) applyLiveGrade(ctx, g, dusk);
  else applyPlateGrade(ctx, g, dusk);
  // Golden-hour sun bloom (baked), under the units: over them it washed tanks and soldiers to pale pink.
  const relief = reliefOf(g);
  if (relief > 0) blitOverlay(ctx, 'bloom', relief, 'lighter');
  gradeG = g; gradeDusk = dusk;
}

let gradeG: Game | null = null, gradeDusk = 0;

/**
 * The front sandbags of the pit, redrawn over the gun bases and crew: the same baked, graded
 * plate pixels inside `clip`, plus this frame's live world light (fire light, alarm pulse, flash).
 * Returns false when no baked plate is available (caller falls back to its own patch).
 */
export function drawPlateClip(ctx: CanvasRenderingContext2D, clip: Path2D): boolean {
  const a = plateNow.a;
  if (!a) return false;
  ctx.save();
  ctx.clip(clip);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.drawImage(a, plateNow.ox, plateNow.oy);
  if (plateNow.b) { ctx.globalAlpha = plateNow.bF; ctx.drawImage(plateNow.b, plateNow.ox, plateNow.oy); }
  ctx.restore();
  if (gradeG) { fireReplay = true; applyLiveGrade(ctx, gradeG, gradeDusk); fireReplay = false; }
  ctx.restore();
  return true;
}

/** As regradePlateRect, inside an arbitrary clip path. */
export function regradePlateClip(ctx: CanvasRenderingContext2D, clip: Path2D) {
  if (!gradeG) return;
  ctx.save();
  ctx.clip(clip);
  fireReplay = true;
  if (plateNow.a) applyLiveGrade(ctx, gradeG, gradeDusk);
  else applyPlateGrade(ctx, gradeG, gradeDusk);
  fireReplay = false;
  ctx.restore();
}

/** Live (per-frame) world light: fire light, last-sandbag alarm pulse, blast flash. */
function applyLiveGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  drawFireLight(ctx, g, dusk);
  // (The last-sandbag alarm is the red edge band over the frame: drawGrade.)
  // Blast flash lights the world behind the units: they silhouette against it.
  const fl = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (fl > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl * 0.3; ctx.fillStyle = g.flashColor; ctx.fillRect(-16, -16, W + 32, H + 32);
    ctx.restore();
  }
}

/** Fallback (no baked plate: skewed transform or no plate art): the whole grade live. */
function applyPlateGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const relief = reliefOf(g);
  paintStaticGrade(ctx, dusk, relief);
  drawFireLight(ctx, g, dusk);
  if (g.integrity === 1 && g.status === 'active') {
    const k = 0.5 + 0.5 * Math.sin(clock * 5);
    const r = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.9);
    r.addColorStop(0, 'rgba(255,40,70,0)'); r.addColorStop(1, `rgba(255,40,70,${0.14 + 0.1 * k})`); ctx.fillStyle = r; ctx.fillRect(-16, -16, W + 32, H + 32);
  }
  const fl = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (fl > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl * 0.3; ctx.fillStyle = g.flashColor; ctx.fillRect(-16, -16, W + 32, H + 32); ctx.restore(); }
}
