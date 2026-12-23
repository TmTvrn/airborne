// Smoke and dust particles.
import { groundAt } from '../../config.js';
import { clamp, lerp, smoothstep } from '../../collision.js';
import type { Game } from '../../game.js';
import type { Particle } from '../../types.js';
import { FillBatch, darkenColor, drawSmokeFrame, parseColor, puffInto, spend } from '../common.js';

/** Puffs smaller than this are drawn as vector dots. */
const SPRITE_MIN_R = 3;
const SMOKE_PALE = 'rgb(150,142,136)';
const dots = new FillBatch();

interface SmokeDraw { x: number; y: number; r: number; alpha: number; col: string; fireLit: boolean; age: number; }
const sd: SmokeDraw = { x: 0, y: 0, r: 0, alpha: 0, col: '', fireLit: false, age: 0 };
/**
 * Shared smoke/dust maths: position, radius, fade and tone. Blast smoke waits for the fireball,
 * starts fire-lit and black, and lightens as it ages; smoke hugging the ground stays thin and
 * only thickens once it has risen clear of the ground band where threats walk.
 */
function smokeParams(p: Particle, a: number): SmokeDraw | null {
  const k = clamp(p.life / p.maxLife, 0, 1);
  const age = (1 - k) * p.maxLife;
  const born = p.size - p.grow * age;
  const blast = born > 4.5 && p.kind === 'smoke';
  const alphaIn = blast ? smoothstep(0.08, 0.4, age) : p.kind === 'dust' && born > 3.5 ? smoothstep(0.18, 0.5, age) : Math.min(1, age * 14 + 0.3);
  const big = p.size > 14;
  const pc = parseColor(p.color);
  const lum = pc.r * 0.3 + pc.g * 0.59 + pc.b * 0.11;
  const wisp = born <= 3.4 && lum > 150;
  sd.x = lerp(p.px, p.x, a); sd.y = lerp(p.py, p.y, a);
  const h = groundAt(sd.x) - sd.y;
  const low = p.kind === 'dust' ? 0.42 + 0.58 * smoothstep(6, 70, h) : 0.32 + 0.68 * smoothstep(10, 90, h);
  sd.alpha = clamp(pc.a * (big ? 1.4 : 1.22) * (p.kind === 'dust' ? 0.8 : 1), 0, 1) * Math.min(1, k * 1.7) * alphaIn * low * (wisp ? 0.62 : 1);
  if (sd.alpha < 0.03) return null;
  sd.r = Math.max(0.8, p.size) * (big ? 1.5 : 1.4) * (wisp ? 1.25 : 1);
  sd.col = blast && lum < 140 ? (k < 0.38 ? darkenColor(p.color, 0.85) : darkenColor(p.color, 0.5)) : p.color;
  sd.fireLit = blast && age < 0.55;
  sd.age = age;
  return sd;
}

/** Draws the smoke and dust of one layer: flipbook puffs in particle order, then the batched specks. */
export function drawSmokeParticles(ctx: CanvasRenderingContext2D, g: Game, a: number, inLayer: (p: Particle) => boolean) {
  const relief = g.status === 'relief';
  for (const p of g.particles) {
    if (p.alive && p.life > 0 && (p.kind === 'smoke' || p.kind === 'dust') && inLayer(p)) drawSmoke(ctx, p, a, relief);
  }
  dots.flush(ctx);
  ctx.globalAlpha = 1;
}
function drawSmoke(ctx: CanvasRenderingContext2D, p: Particle, a: number, relief: boolean) {
  const q = smokeParams(p, a);
  if (!q) return;
  // Victory: the pit's damage smoke thins to a pale smoulder (the position is not burning).
  if (relief && q.x < 240 && q.y > 250 && q.y < 420) { q.alpha *= 0.4; q.col = SMOKE_PALE; q.fireLit = false; }
  if (q.alpha < 0.07) return;
  const y = q.y - q.r * 0.06, seed = p.spin + 8;
  if (q.r < SPRITE_MIN_R) { puffInto(dots, q.col, q.x, y, q.r, q.alpha, seed * 7.21, q.fireLit); return; }
  if (!spend('part')) return;
  // A puff rolls (turns slowly) and plays from a dense billow into wisps over its life.
  const t = clamp(1 - p.life / p.maxLife, 0, 1) * 0.85 + 0.08;
  drawSmokeFrame(ctx, q.col, Math.floor(seed * 5.3), t, q.x, y, q.r, q.alpha, q.r < 14 ? p.angle * 0.12 : 0, q.fireLit, p.spin > 0 ? 1 : -1);
}
