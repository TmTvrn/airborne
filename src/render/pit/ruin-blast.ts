// The magazine blast and the secondary explosions of a lost position.
import { clamp, lerp, smoothstep } from '../../collision.js';
import { BUNKER } from '../../config.js';
import { FillBatch, SMOKE, drawFireFrame, drawFireball, drawGlow, drawLightPool, drawSmokeFrame, fireBallR, getFlash, hash01, puffInto, reducedMotion, spend } from '../common.js';
import { RUIN_WAVES } from './ruin.js';

/** Stretched volumetric flipbook fireball for the hero beat (the pit's own sprites: never a flat vector ball). */
function heroBall(ctx: CanvasRenderingContext2D, x: number, y: number, F: number, heat: number, v: number, a: number, sx: number, sy: number) {
  if (a <= 0.02) return;
  spend('fire');
  const t = clamp(heat / 3, 0, 1) * 0.94;
  ctx.globalCompositeOperation = 'source-over';
  drawFireFrame(ctx, v, t, x, y, (F / fireBallR(t)) * 0.92, a, 0, sx, sy, v & 1 ? -1 : 1);
  ctx.globalAlpha = 1;
}

const heroBatch = new FillBatch();

const HERO = { x: BUNKER.x + 4, y: BUNKER.y - 8 } as const;

/**
 * The final beat of a lost position: the magazine goes up in one hero-sized blast (a white flash
 * and a hot ground flare in the first instant), and its fireball climbs out of the pit into a
 * mushroom: a cap of flattened fireballs cooling and wrapped in soot, over a ragged stem of dark
 * billows, drifting downwind. Deterministic in statusTimer; it still towers over the ruin seconds later.
 */
export function drawHeroBeat(ctx: CanvasRenderingContext2D, t: number) {
  if (t > 5.4) return;
  const fade = 1 - smoothstep(3.9, 5.4, t), grow = smoothstep(0, 0.35, t), rise = 1 - Math.exp(-t * 0.95);
  const F = 20 + 14 * grow + 3.5 * Math.min(t, 3), capX = HERO.x - 4 * Math.min(t, 3), capY = HERO.y - 24 - 150 * rise;
  const heat = clamp(0.05 + t * 0.78, 0, 2.8);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (t < 1.8) drawLightPool(ctx, HERO.x, HERO.y + 14, 200, (1 - t / 1.8) * 0.85, 0.3);
  ctx.restore();
  // stem: a ragged column of dark billows from the pit up into the cap, fire-lit low down
  const sk = smoothstep(0.1, 0.5, t) * fade;
  if (sk > 0.03) {
    for (let j = 0; j < 7; j++) {
      const tt = (j + 0.5) / 7, wob = Math.sin(j * 2.1 + t * 1.3) * 7 * tt + (hash01(j * 3.3) - 0.5) * 12;
      const px = lerp(HERO.x, capX, tt) + wob, py = lerp(HERO.y - 4, capY + F * 0.55, tt);
      const r = (17 - 7 * tt) * (0.8 + 0.4 * hash01(j * 5.1)) * (0.55 + 0.45 * grow);
      // Rolling flipbook billows (the odd ones a vector puff under them, to keep the draw count down).
      if (j % 2 === 0 && spend('pit')) drawSmokeFrame(ctx, SMOKE.black, j + 1, 0.15 + 0.4 * tt + 0.1 * t, px, py, r * 1.15, 0.94 * sk, (hash01(j * 2.7) - 0.5) * 2 + t * 0.6, tt < 0.4, j & 2 ? -1 : 1);
      else puffInto(heroBatch, SMOKE.black, px, py, r, 0.8 * sk, j * 1.7 + 3, tt < 0.4, 1, true);
    }
    heroBatch.flush(ctx);
    ctx.globalAlpha = 1;
  }
  // the cap: two flanking lobes and a wide crown ball, cooling from white-hot into soot-wrapped orange
  heroBall(ctx, capX - F * 0.95, capY + F * 0.2, F * 0.72, heat + 0.3, 3, fade, 1.25, 0.86);
  heroBall(ctx, capX + F * 0.95, capY + F * 0.16, F * 0.7, heat + 0.4, 6, fade, 1.25, 0.86);
  heroBall(ctx, capX, capY - F * 0.1, F, heat, 1, fade, 1.4, 0.88);
  // roll-under: dark billows curling under the cap's rim, lit from the fire above
  if (sk > 0.03) {
    for (let j = 0; j < 4; j++) {
      const u = (j / 3 - 0.5) * 2;
      const px = capX + u * F * 1.4, py = capY + F * (0.62 + 0.1 * Math.abs(u)), r = F * (0.34 - 0.06 * Math.abs(u));
      if ((j === 1 || j === 2) && spend('pit')) drawSmokeFrame(ctx, SMOKE.black, j + 5, 0.3 + 0.15 * t, px, py, r * 1.2, 0.9 * sk, 0, true, j === 1 ? -1 : 1);
      else puffInto(heroBatch, SMOKE.black, px, py, r, 0.6 * sk, j * 2.9 + 1, false, 1, true);
    }
    heroBatch.flush(ctx);
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (t < 1.5) drawGlow(ctx, 'warm', capX, capY, F * 1.5, 0.5 * (1 - t / 1.5) * fade);
  if (t < 0.24) {
    // white flash: a soft starburst far bigger than any other blast of the run
    const f = (1 - t / 0.24) * (reducedMotion?.matches ? 0.4 : 1), r = 120 + 60 * t;
    ctx.globalAlpha = f; ctx.translate(HERO.x, HERO.y - 20); ctx.rotate(0.3);
    ctx.drawImage(getFlash(), -r, -r, r * 2, r * 2);
  }
  ctx.restore();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

/** Stacked secondary blasts in the pit (ammo cooking off): fireballs rising and charring, newest brightest. */
export function drawRuinBlasts(ctx: CanvasRenderingContext2D, t: number) {
  for (let w = 1; w < RUIN_WAVES.length; w++) {
    const age = t - RUIN_WAVES[w]!;
    if (age < 0 || age > 1.1) continue;
    const k = age / 1.1, size = w === 0 ? 1.35 : 1 - w * 0.08;
    const x = BUNKER.x + (hash01(w * 5.5) - 0.5) * 60, y = BUNKER.y - 10;
    const F = 34 * size * (0.55 + 0.6 * smoothstep(0, 0.35, k));
    const cy = y - F * (0.4 + 1.6 * k);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'warm', x, cy, F * 2, (1 - k) * 0.45);
    if (k < 0.16) drawGlow(ctx, 'hot', x, cy, F * 1.5, (1 - k / 0.16) * (reducedMotion?.matches ? 0.35 : 0.8));
    ctx.globalCompositeOperation = 'source-over';
    drawFireball(ctx, x, cy, F, k * 3.2, w * 3 + 1, 1 - smoothstep(0.75, 1, k));
    if (k > 0.3) drawFireball(ctx, x + F * 0.8, cy + F * 0.2, F * 0.5, k * 3.2 + 0.4, w * 3 + 2, (1 - smoothstep(0.7, 1, k)) * smoothstep(0.3, 0.45, k));
  }
}
