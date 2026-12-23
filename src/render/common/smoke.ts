// Smoke puff flipbook: billowing cauliflower puffs that roll, spread and thin into wisps. The density
// and lighting fields are computed once; each smoke tone (and a fire-lit underside variant) is a cheap
// colour mapping of them, made on first use.
import { clamp, lerp, smoothstep } from '../../collision.js';
import { hash01 } from './base.js';
import { onCacheReset } from './cache.js';
import { toneOf, toneRgb, luminance } from './color.js';
import { flatLobes, lambert, lobeExtent, noise, ns, putCanvas, scratchFor, type Lobes } from './noise.js';
import { lobeDistance } from './fireball.js';
import { spend, type BudgetKey } from './budget.js';

/** Puffs bigger than this (radius, px) never turn at draw time. */
const ROT_MAX_R = 22;
export const SMOKE_FRAMES = 8, SMOKE_SHAPES = 4;
const SMK_S = 96;
const SMK_LOBES: ReadonlyArray<Lobes> = [
  [[0, 0.06, 0.78], [-0.46, 0.14, 0.52], [0.42, 0.1, 0.56], [0.06, -0.42, 0.56]],
  [[-0.12, 0.08, 0.74], [0.36, -0.06, 0.62], [-0.44, -0.26, 0.42], [0.1, 0.4, 0.4]],
  [[0.04, 0, 0.82], [-0.5, 0.18, 0.44], [0.44, 0.22, 0.46], [-0.16, -0.44, 0.48], [0.32, -0.36, 0.36]],
  [[0, 0.04, 0.86], [0.5, -0.12, 0.44], [-0.4, -0.3, 0.46]]
];
interface SmokeField { a: Float32Array; s: Float32Array; u: Float32Array; }
/** Baked frames by packed (tone, shape, frame, lit) index: looked up hundreds of times a frame. */
const frames: Array<HTMLCanvasElement | undefined> = [];
onCacheReset(() => { frames.length = 0; });
const smokeFields: Array<SmokeField | undefined> = [];
function smokeField(sh: number, f: number): SmokeField {
  const key = sh * SMOKE_FRAMES + f;
  let F = smokeFields[key];
  if (F) return F;
  const N = noise(), S = SMK_S, half = S / 2, n = S * S, { D, H } = scratchFor(n);
  const t = f / (SMOKE_FRAMES - 1), lobes = SMK_LOBES[sh]!, Rv = (0.5 + 0.16 * t) / lobeExtent(lobes);
  const wa = 0.13 + 0.09 * t, flow = t * 22, ox = 23 + sh * 31, oy = 61 + sh * 19, soft = 0.5 - 0.12 * t;
  const lf = flatLobes(lobes, Rv);
  const a = new Float32Array(n), s = new Float32Array(n), u = new Float32Array(n);
  for (let y = 0; y < S; y++) {
    const w = (y + 0.5 - half) / half;
    for (let x = 0; x < S; x++) {
      const uu = (x + 0.5 - half) / half, i = y * S + x, rr = Math.sqrt(uu * uu + w * w);
      if (rr > 0.995) { D[i] = 0; H[i] = 0; continue; }
      const nx = uu * 26 + ox, ny = w * 26 + oy + flow;
      const qu = uu + (ns(N.a, nx, ny) - 0.5) * 2 * wa, qw = w + (ns(N.b, nx + 41, ny + 7) - 0.5) * 2 * wa;
      const bn = ns(N.c, qu * 30 + ox, qw * 30 + oy + flow * 1.5);
      const d = lobeDistance(lf, qu, qw);
      let dens = 1 - smoothstep(soft, 1.0, d - (bn - 0.5) * 0.55);
      if (dens > 0 && dens < 1) dens = clamp(dens * (1 + (ns(N.d, qu * 56 + ox, qw * 56 + oy + flow * 2) - 0.5) * (1.5 + 0.9 * t) * (1 - dens)), 0, 1);
      if (rr > 0.86) dens *= smoothstep(0.995, 0.86, rr);
      const dc = Math.min(1, d);
      D[i] = dens; H[i] = dens * (Math.sqrt(1 - dc * dc) * 0.6 + bn * 0.55);
      a[i] = dens * (0.8 + 0.2 * bn) * (1 - 0.3 * t);
      u[i] = smoothstep(-0.25, 0.55, w);
    }
  }
  lightSmokeField(a, s, u, H);
  F = { a, s, u };
  smokeFields[key] = F;
  return F;
}
function lightSmokeField(a: Float32Array, s: Float32Array, u: Float32Array, H: Float32Array) {
  const S = SMK_S, half = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    if (a[i]! < 0.004) continue;
    const lam = lambert(H, S, x, y, 3.0) - ((y + 0.5 - half) / half) * 0.1;
    s[i] = clamp(0.08 + 1.05 * lam, 0, 1);
    u[i] = u[i]! * (1 - 0.75 * s[i]!);
  }
}
function bakeSmokeFrame(tone: number, sh: number, f: number, fireLit: boolean): HTMLCanvasElement {
  const F = smokeField(sh, f), S = SMK_S, img = new ImageData(S, S), px = img.data;
  const [r, g, b] = toneRgb(tone), lum = luminance(r, g, b), dark = lum < 110;
  const lk = dark ? 0.36 : lum < 170 ? 0.4 : 0.44, shk = dark ? 0.42 : 0.5;
  const s0 = [r * shk, g * shk * 0.98, b * shk * 1.04], l0 = [lerp(r, 255, lk), lerp(g, 240, lk), lerp(b, 220, lk)];
  for (let i = 0; i < S * S; i++) {
    const al = F.a[i]!;
    if (al < 0.004) continue;
    const s = F.s[i]!;
    let cr: number, cg: number, cb: number;
    if (s < 0.5) { const k = s * 2; cr = s0[0]! + (r - s0[0]!) * k; cg = s0[1]! + (g - s0[1]!) * k; cb = s0[2]! + (b - s0[2]!) * k; }
    else { const k = (s - 0.5) * 2; cr = r + (l0[0]! - r) * k; cg = g + (l0[1]! - g) * k; cb = b + (l0[2]! - b) * k; }
    if (fireLit) { const k = F.u[i]! * 0.72; cr += (255 - cr) * k; cg += (124 - cg) * k; cb += (44 - cb) * k; }
    const o = i * 4;
    px[o] = cr; px[o + 1] = cg; px[o + 2] = cb; px[o + 3] = 255 * al;
  }
  return putCanvas(S, S, img);
}
/** Smoke flipbook frame for a tone family (any colour; snapped), shape 0..3, frame 0..7, optionally underlit by fire. */
function getSmokeFrame(color: string, shape: number, frame: number, fireLit = false): HTMLCanvasElement {
  return smokeFrameTone(toneOf(color), shape, frame, fireLit);
}
export function smokeFrameTone(tone: number, shape: number, frame: number, fireLit: boolean): HTMLCanvasElement {
  const sh = ((Math.floor(shape) % SMOKE_SHAPES) + SMOKE_SHAPES) % SMOKE_SHAPES, f = clamp(Math.floor(frame), 0, SMOKE_FRAMES - 1);
  const key = ((tone * SMOKE_SHAPES + sh) * SMOKE_FRAMES + f) * 2 + (fireLit ? 1 : 0);
  return frames[key] ??= bakeSmokeFrame(tone, sh, f, fireLit);
}
/**
 * Draws smoke flipbook time t (0..1) as a puff of radius r at (x, y): rotated (rolling), mirrored,
 * optionally squashed.
 */
export function drawSmokeFrame(ctx: CanvasRenderingContext2D, color: string, shape: number, t: number, x: number, y: number, r: number, alpha: number, rot = 0, fireLit = false, flip = 1, sy = 1) {
  if (alpha <= 0.008 || r < 0.5) return;
  const img = getSmokeFrame(color, shape, clamp(t, 0, 1) * (SMOKE_FRAMES - 0.01), fireLit);
  const s = r * 1.32; // the puff body fills ~3/4 of its sprite
  // (A rotated blit rasters about twice as slow as an axis-aligned stretch: big puffs roll through
  // their flipbook frames and mirror instead of turning.)
  if (r > ROT_MAX_R) rot = 0;
  ctx.globalAlpha = Math.min(1, alpha);
  if (Math.abs(rot) < 0.04 && flip > 0 && sy === 1) { ctx.drawImage(img, x - s, y - s, s * 2, s * 2); return; }
  ctx.save(); ctx.translate(x, y); if (Math.abs(rot) >= 0.04) ctx.rotate(rot); ctx.scale(flip < 0 ? -1 : 1, sy);
  ctx.drawImage(img, -s, -s, s * 2, s * 2);
  ctx.restore();
}

/** Per-variant aspect ratio so stamped puffs never repeat exactly. */
const puffAspect = (variant: number) => 0.9 + 0.24 * hash01(Math.floor(variant) * 3.71 + 0.5);
/** A still smoke puff (opaque core): variant 0..7 picks silhouette, frame and aspect. */
export function smokePuff(ctx: CanvasRenderingContext2D, budget: BudgetKey, color: string, variant: number, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.01 || r <= 0.4 || !spend(budget)) return;
  const v = ((Math.floor(variant) % 8) + 8) % 8, asp = puffAspect(variant);
  const img = smokeFrameTone(toneOf(color), v % SMOKE_SHAPES, 1 + (v >> 2) * 2, false);
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(img, x - r * asp, y - r / asp, r * 2 * asp, (r * 2) / asp);
}
