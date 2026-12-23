// Rising smoke columns: one cached plume sprite carries the mass, with young rolling puffs at its root.
import { clamp, smoothstep } from '../../collision.js';
import { clock, fract, hash01 } from './base.js';
import { makeCanvas, onCacheReset } from './cache.js';
import { toneOf } from './color.js';
import { drawSmokeFrame, smokeFrameTone, SMOKE_FRAMES } from './smoke.js';
import { softHalo } from './sprites.js';
import { spend, type BudgetKey } from './budget.js';

export interface SmokeColumnOpts {
  height: number; width: number; count: number; color: string; topColor?: string; alpha: number; speed?: number; drift?: number; fireLit?: boolean;
  /** Ignored: every column is the cached plume with young puffs over it. */
  cheap?: boolean;
  /** Marks a short-lived plume. */
  optional?: boolean;
}
/** Deterministic random stream for the plume bake. */
function rng(seed: number) { let s = 0; return () => { s += 1; return hash01(seed * 0.618 + s * 1.733); }; }
/** Only puffs younger than this fraction of the climb are drawn over the plume. */
const YOUNG = 0.4;
const COL_W = 96, COL_H = 288;
export const COL_VARIANTS = 6;
/** Baked plumes by packed (tone, top tone, variant). */
const plumes = new Map<number, HTMLCanvasElement>();
onCacheReset(() => plumes.clear());
/**
 * Cached plume: puffs composited from a narrow, dense, dark root to a wide, wispy, lighter crown,
 * each rotated, mirrored and further along its flipbook the higher it sits.
 */
export function getColumnSprite(color: string, topColor: string, variant: number): HTMLCanvasElement {
  const v = ((Math.floor(variant) % COL_VARIANTS) + COL_VARIANTS) % COL_VARIANTS;
  const t0 = toneOf(color), t1 = toneOf(topColor);
  const key = (t0 * 16 + t1) * COL_VARIANTS + v;
  let c = plumes.get(key);
  if (c) return c;
  const made = makeCanvas(COL_W, COL_H); c = made.c;
  const x = made.x;
  if (x) {
    const rnd = rng(401 + v * 53), n = 12 + (v % 3);
    const snake = 3 + 7 * hash01(v * 7.9 + 0.1), fan = 22 + 10 * hash01(v * 2.3 + 0.7);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), r = Math.min(42, 19 + t * fan + (rnd() - 0.5) * 5);
      const px = COL_W / 2 + (rnd() - 0.5) * (6 + 14 * t) + Math.sin(t * (4 + v * 0.7) + v) * snake * t;
      const py = COL_H - 16 - t * (COL_H - 16 - r * 0.9 - 4);
      const s = r * 1.32, img = smokeFrameTone(t > 0.5 + rnd() * 0.15 ? t1 : t0, i + v, Math.min(SMOKE_FRAMES - 1, t * 3.5 + rnd()), false);
      x.save(); x.translate(px, py); x.rotate((rnd() - 0.5) * 3); if (rnd() < 0.5) x.scale(-1, 1);
      x.globalAlpha = (0.95 - 0.3 * t) * (t > 0.75 ? 1 - (t - 0.75) / 0.25 * 0.6 : 1);
      x.drawImage(img, -s, -s, s * 2, s * 2);
      x.restore();
    }
  }
  plumes.set(key, c);
  return c;
}

/** The cached plume, skewed downwind with a slow sway. */
function drawPlumeBody(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, o: SmokeColumnOpts) {
  const drift = o.drift ?? 0.35;
  const hv = hash01(seed * 3.71 + 0.3), wk = 0.8 + 0.22 * hash01(seed * 5.27 + 0.9), hk = 0.84 + 0.18 * hash01(seed * 8.13 + 0.5);
  const w = o.width * 4.8 * wk, h = o.height * 1.1 * hk, sway = Math.sin(clock * 0.9 + seed * 5) * 0.05;
  const lean = drift * (0.38 + 0.4 * hash01(seed * 2.39 + 0.1));
  ctx.save();
  ctx.translate(x, y + h * (16 / COL_H));
  ctx.transform(1, 0, -(lean + sway), 1, 0, 0);
  if (hv < 0.5) ctx.scale(-1, 1);
  ctx.globalAlpha = Math.min(1, o.alpha);
  ctx.drawImage(getColumnSprite(o.color, o.topColor ?? o.color, Math.floor(seed * 7 + hv * 11)), -w / 2, -h, w, h);
  ctx.restore();
}

/**
 * Rising smoke column: the cached plume carries the mass (continuous at any height), and young puffs
 * born dense and dark at the source (underlit by fire when `fireLit`) roll up into it.
 */
export function drawSmokeColumn(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, o: SmokeColumnOpts, budget: BudgetKey = 'decal') {
  if (o.alpha <= 0.01) return;
  const speed = o.speed ?? 0.28, drift = o.drift ?? 0.35, top = o.topColor ?? o.color;
  const n = clamp(Math.round(o.height / (o.width * 1.6)), 4, 6);
  if (spend(budget)) drawPlumeBody(ctx, x, y, seed, o);
  const base = fract(clock * speed + seed * 0.137), dir = hash01(seed * 1.7) < 0.5 ? -1 : 1;
  const j0 = (Math.ceil((1 - base) * n) - 1 + n) % n; // index with the oldest (highest) puff: drawn first
  for (let m = 0; m < n; m++) {
    const j = (j0 - m + n) % n, t = fract(base + j / n);
    if (t > YOUNG) continue;
    const hj = hash01(seed * 7 + j * 3.3), hk = hash01(seed * 3 + j * 5.9), rise = t * o.height;
    const sway = (Math.sin(t * 4.6 + seed * 3 + j * 1.7) * 0.24 + (hj - 0.5) * 0.6) * o.width * (0.3 + t * 1.1);
    const px = x + drift * rise * (0.25 + t * 0.45) + sway, py = y - rise;
    const r = o.width * (1.7 + t * 2.2) * (0.84 + 0.32 * hk);
    const a = o.alpha * smoothstep(0, 0.09, t) * (1 - smoothstep(0.55, 1, t)) * 0.8;
    if (a <= 0.03) continue;
    const col = hk < 0.62 ? o.color : top, lit = !!o.fireLit && t < 0.25;
    if (spend(budget)) drawSmokeFrame(ctx, col, j + Math.floor(seed * 13), 0.04 + t * 0.62, px, py, r, a, (hj - 0.5) * 2.6 + t * 1.5 * dir, lit, j & 1 ? -1 : 1);
  }
  ctx.globalAlpha = 1;
  if (o.fireLit) softHalo(ctx, x, y - o.width * 0.6, o.width * 2.2, o.width * 2.6, 0.7 * o.alpha);
}
