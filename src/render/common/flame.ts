// Flame flipbook: a licking fire patch (several tongues in one sprite), noise textured: warped
// sideways more the higher it rises, white-yellow at the root, red tips that tear off into wisps.
// The noise scrolls up one full tile per loop, so the cycle is seamless.
import { smoothstep } from '../../collision.js';
import { clock, hash01 } from './base.js';
import { puffCache } from './cache.js';
import { FIRE_LUT, NT, noise, ns, putCanvas, type NoiseSet } from './noise.js';
import { softHalo } from './sprites.js';
import { spend } from './budget.js';

const FLAME_W = 72, FLAME_H = 96, FLAME_FRAMES = 8, FLAME_VARIANTS = 2;
export const FLAME_LOOP = FLAME_FRAMES * FLAME_VARIANTS;
const FLAME_TONGUES: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[0.02, 1, 0.42], [-0.42, 0.72, 0.34], [0.46, 0.6, 0.32], [-0.72, 0.4, 0.24], [0.74, 0.34, 0.22]],
  [[0.12, 0.96, 0.4], [-0.32, 0.8, 0.36], [0.56, 0.5, 0.3], [-0.7, 0.46, 0.26], [0.8, 0.3, 0.2]]
];
/** Temperature of the pixel last shaded by flamePixel (returned alongside its density without allocating). */
let pixelTemp = 0;
/** Density of the flame at (u across -1..1, h up 0..1). */
function flamePixel(N: NoiseSet, tongues: (typeof FLAME_TONGUES)[number], u: number, h: number, ox: number, flow: number): number {
  const sw = (ns(N.a, u * 12 + ox, h * 30 - flow) - 0.5) * 2;
  const bn = ns(N.c, u * 22 + ox, h * 44 - flow * 2);
  // a merged burning bed along the root, the tongues licking up out of it
  const bed = h < 0.2 ? (1 - smoothstep(0.08, 0.2 + (bn - 0.5) * 0.12, h)) * (1 - smoothstep(0.78, 1, Math.abs(u))) : 0;
  let dens = bed, temp = bed * (0.62 + 0.3 * bn);
  for (const [cu, th, tw] of tongues) {
    const hh = (h - 0.04) / th;
    if (hh < -0.12 || hh > 1.35 || Math.abs(u - cu) > tw + 0.5) continue;
    const width = tw * Math.min(1, (hh + 0.3) * 2.2) * Math.max(0.02, 1 - hh) ** 0.7;
    const du = Math.abs((u - cu - sw * (0.04 + 0.34 * Math.max(0, hh)) * th) / Math.max(0.025, width));
    const e = du + (bn - 0.5) * 0.8 + Math.max(0, hh - 0.5) * 0.6;
    const dt = 1 - smoothstep(0.66, 1.0, e);
    if (dt <= 0) continue;
    if (dt > dens) dens = dt;
    const tt = dt * Math.max(0, 1 - du) ** 0.5 * Math.max(0, 1 - hh) ** 0.7 * (0.6 + 0.6 * bn) * 1.5;
    if (tt > temp) temp = tt;
  }
  pixelTemp = temp;
  return dens * smoothstep(0.0, 0.07, h);
}
function bakeFlameFrame(v: number, f: number): HTMLCanvasElement {
  const N = noise(), W = FLAME_W, Hh = FLAME_H, img = new ImageData(W, Hh), px = img.data;
  const flow = (f / FLAME_FRAMES) * NT, ox = 11 + v * 47, tongues = FLAME_TONGUES[v]!;
  for (let y = 0; y < Hh; y++) {
    const h = 1 - (y + 0.5) / Hh;
    for (let x = 0; x < W; x++) {
      const u = ((x + 0.5) / W) * 2 - 1;
      const dens = flamePixel(N, tongues, u, h, ox, flow);
      if (dens < 0.004) continue;
      const tq = Math.min(0.9, pixelTemp * 0.9 + 0.08), li = (tq * 255) | 0, o = (y * W + x) * 4;
      px[o] = FIRE_LUT[li * 3]!; px[o + 1] = FIRE_LUT[li * 3 + 1]!; px[o + 2] = FIRE_LUT[li * 3 + 2]!; px[o + 3] = 255 * dens;
    }
  }
  return putCanvas(W, Hh, img);
}
/** Flame patch flipbook frame (variants alternate every FLAME_FRAMES frames). */
const flameKeys = Array.from({ length: FLAME_LOOP }, (_, i) => `flame:${i}`);
/** Flame patch flipbook frame (variants alternate every FLAME_FRAMES frames). */
export function getFlameFrame(frame: number): HTMLCanvasElement {
  const i = ((Math.floor(frame) % FLAME_LOOP) + FLAME_LOOP) % FLAME_LOOP, key = flameKeys[i]!;
  let c = puffCache.get(key);
  if (!c) { c = bakeFlameFrame(Math.floor(i / FLAME_FRAMES), i % FLAME_FRAMES); puffCache.set(key, c); }
  return c;
}
/** Licking fire patch rooted at (x, by), w wide and h tall, over a compact warm halo. seed decorrelates fires. */
export function drawFlame(ctx: CanvasRenderingContext2D, x: number, by: number, w: number, h: number, seed: number, alpha = 1) {
  if (h < 1 || alpha <= 0.01) return;
  const t = clock * 8.5 + seed * 7.3;
  const hr = Math.max(w, h) * 0.52;
  softHalo(ctx, x, by - h * 0.32, hr, hr, alpha);
  if (!spend('flame')) return;
  const kh = h * (0.9 + 0.08 * Math.sin(t * 1.37) + 0.06 * Math.sin(t * 3.3 + seed));
  const v = hash01(seed * 3.3) < 0.5 ? 0 : 1, fr = Math.floor(clock * 13 + seed * 5.3) % FLAME_FRAMES + v * FLAME_FRAMES;
  const dw = w * 1.7, dh = kh * 1.12;
  ctx.globalAlpha = Math.min(1, alpha);
  if (hash01(seed * 5.7) < 0.5) ctx.drawImage(getFlameFrame(fr), x - dw / 2, by - dh * 0.97, dw, dh);
  else { ctx.save(); ctx.translate(x, by); ctx.scale(-1, 1); ctx.drawImage(getFlameFrame(fr), -dw / 2, -dh * 0.97, dw, dh); ctx.restore(); }
  ctx.globalAlpha = 1;
}
