// Fire lights the terrain: a warm additive pool on the sand under every live blast, burning wreck,
// fresh crater, napalm fire and low burning aircraft (stronger at dusk).
import { smoothstep } from '../../collision.js';
import { W, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import { BEDROCK_Y, clock, drawLightPool, duskAmount, poolSprite, type FillBatch } from '../common.js';
import { markAge } from './ground-marks.js';
import { WRECK_LIFE } from './wrecks.js';

/** Most pools drawn in a frame, strongest sources first. */
const POOL_MAX = 7;
/** Fire particles near the ground, binned into 40 px stretches. */
const lightBins = new Float32Array(24);
let pools = 0;

function pool(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, alpha: number, sy: number, hot = false) {
  if (pools >= POOL_MAX || alpha <= 0.02) return;
  pools++;
  if (hot) drawLightPool(ctx, x, y, rx, alpha, sy); else poolSprite(ctx, x, y, rx, alpha, sy);
}

function lightBlasts(ctx: CanvasRenderingContext2D, g: Game, gain: number) {
  let n = 0;
  for (let i = g.explosions.length - 1; i >= 0 && n < 6; i--) {
    const e = g.explosions[i]!;
    if (e.life <= 0 || e.kind === 'flak') continue;
    const gy = groundAt(e.x), h = gy - e.y;
    if (h > 180) continue;
    n++;
    const k = Math.min(1, Math.max(0, 1 - e.life / e.maxLife));
    const a = (1 - k) ** 1.1 * gain * (e.kind === 'big' ? 1.1 : 1) * (1 - h / 180);
    pool(ctx, e.x, gy + 1, e.radius * (2.3 + 1.2 * k), a, 0.22, n <= 2 && a > 0.25);
  }
}

function lightHulksAndCrashes(ctx: CanvasRenderingContext2D, g: Game, gain: number) {
  let hulks = 0;
  for (let i = g.decals.length - 1; i >= 0 && hulks < 4; i--) {
    const d = g.decals[i]!;
    if (d.kind !== 'wreck') continue;
    const burn = 1 - smoothstep(6, 26, WRECK_LIFE - d.life);
    if (burn <= 0.02) continue;
    hulks++;
    const flicker = 0.82 + 0.18 * Math.sin(clock * 13 + d.seed * 3) * Math.sin(clock * 5.3 + d.seed);
    pool(ctx, d.x, d.y + 1, 56 + d.r * 1.3, burn * gain * 0.85 * flicker, 0.24, hulks <= 1);
  }
  for (const c of g.aircraft) {
    if (c.state !== 'dying') continue;
    const gy = groundAt(c.x), h = gy - c.y;
    if (h < 160 && h > -10) pool(ctx, c.x, gy + 1, 50 + (160 - h) * 0.3, gain * 0.6 * (1 - h / 160), 0.22);
  }
}

function lightGroundFires(ctx: CanvasRenderingContext2D, g: Game, gain: number) {
  lightBins.fill(0);
  for (const p of g.particles) {
    if (!p.alive || p.kind !== 'fire' || p.x < 0 || p.x >= W) continue;
    if (groundAt(p.x) - p.y < 40) lightBins[Math.floor(p.x / 40)]! += p.size * 0.05;
  }
  for (let i = 0; i < lightBins.length; i++) {
    const v = Math.min(1, lightBins[i]!);
    if (v > 0.12) { const x = i * 40 + 20; pool(ctx, x, groundAt(x) + 1, 46 + 30 * v, v * gain * 0.7, 0.24); }
  }
  // Fresh craters keep burning for a few seconds.
  let craters = 0;
  for (let i = g.decals.length - 1; i >= 0 && craters < 5; i--) {
    const d = g.decals[i]!;
    if (d.kind === 'wreck') continue;
    const ember = 1 - smoothstep(1.5, 7, markAge(g, d));
    if (ember > 0.05 && ++craters) pool(ctx, d.x, d.y + 1, d.r * 2.6, ember * gain * 0.34 * (0.8 + 0.2 * Math.sin(clock * 9 + d.seed)), 0.24);
  }
}

/** Kept above the bedrock strip. \`embers\` are the queued crater flecks, drawn on top. */
export function drawGroundLight(ctx: CanvasRenderingContext2D, g: Game, embers: FillBatch) {
  const gain = 0.62 + 0.5 * duskAmount(g);
  ctx.save();
  ctx.beginPath(); ctx.rect(-20, 0, W + 40, BEDROCK_Y); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  pools = 0;
  lightBlasts(ctx, g, gain);
  lightHulksAndCrashes(ctx, g, gain);
  lightGroundFires(ctx, g, gain);
  embers.flush(ctx);
  ctx.restore();
}
