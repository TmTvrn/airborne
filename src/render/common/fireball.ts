// Fireball flipbook: FIRE_VARIANTS turbulent balls x FIRE_FRAMES frames. A white-hot core flash
// boils out into a temperature-graded ball, soot creeps in from the rim, and it ends as a rolling
// smoke billow lit from the upper right. Alpha follows density, so the rim is wispy.
import { clamp, smoothstep } from '../../collision.js';
import { puffCache } from './cache.js';
import { FIRE_LUT, flatLobes, lambert, lobeExtent, noise, ns, putCanvas, scratchFor, type Lobes, type NoiseSet } from './noise.js';
import { spend } from './budget.js';

export const FIRE_FRAMES = 13, FIRE_VARIANTS = 4;
const FIRE_S = 128;
const FIRE_LOBES: ReadonlyArray<Lobes> = [
  [[0, 0.02, 1], [-0.38, -0.34, 0.6]],
  [[0, 0.04, 1], [0.42, -0.26, 0.58], [-0.46, 0.14, 0.5]],
  [[-0.1, 0.02, 0.92], [0.44, 0.08, 0.64], [0.06, -0.46, 0.54]],
  [[0, 0.02, 1.02], [-0.36, -0.44, 0.48], [0.38, -0.38, 0.5]]
];
/** Ball radius (fraction of the sprite half-size) at flipbook time t (0..1): a fast swell, then a slow spread. */
export function fireBallR(t: number) { const g = 1 - (1 - Math.min(1, t / 0.55)) ** 2.4; return 0.22 + 0.36 * g + 0.06 * clamp(t, 0, 1); }
/** Per-frame constants of a fireball bake. Everything is laid out in ball units (1 = the main lobe's radius). */
interface BallShape { N: NoiseSet; t: number; Rb: number; heat: number; warp: number; flow: number; rise: number; ox: number; oy: number; reach: number; soft: number; lobes: Float32Array; }
function ballShape(v: number, f: number): BallShape {
  const t = f / (FIRE_FRAMES - 1), lobes = FIRE_LOBES[v]!, ext = lobeExtent(lobes), warp = 0.2 + 0.1 * t;
  return {
    N: noise(), t, Rb: fireBallR(t) / ext,
    // A white-hot flash, a long bright boil, then it chars fast into smoke (embers last in the core).
    heat: 1.15 * (1 - smoothstep(0.3, 0.9, t)) + 1.2 * (1 - smoothstep(0, 0.2, t)) + 0.1 * (1 - t),
    warp, flow: t * 30, rise: 0.1 * t, ox: 17 + v * 29, oy: 41 + v * 37,
    reach: (ext * 1.32 + warp) ** 2, soft: 0.88 - 0.3 * smoothstep(0.5, 1, t), lobes: flatLobes(lobes, 1)
  };
}
/** Distance (in lobe radii) from (u, w) to the nearest lobe centre. */
export function lobeDistance(lobes: Float32Array, u: number, w: number) {
  let d = 9;
  for (let l = 0; l < lobes.length; l += 3) {
    const dx = u - lobes[l]!, dy = w - lobes[l + 1]!, dd = (dx * dx + dy * dy) * lobes[l + 2]!;
    if (dd < d) d = dd;
  }
  return Math.sqrt(d);
}
/** Density, height and temperature of one pixel, written into the scratch fields at i. */
function ballPixel(B: BallShape, pu: number, pw: number, rr: number, i: number, D: Float32Array, H: Float32Array, T: Float32Array) {
  const { N, t, heat, warp, flow, ox, oy, soft } = B;
  const nx = pu * 15 + ox, ny = pw * 15 + oy + flow;
  const qu = pu + (ns(N.a, nx, ny) - 0.5) * 2 * warp, qw = pw + (ns(N.b, nx + 53, ny + 19) - 0.5) * 2 * warp;
  // Billows at two scales, sampled on rotated axes (no grid-aligned lumps).
  const b1 = ns(N.c, (qu * 0.88 + qw * 0.47) * 16 + ox * 1.7, (qw * 0.88 - qu * 0.47) * 16 + oy * 1.3 + flow * 1.4);
  const b2 = ns(N.c, (qu * 0.6 - qw * 0.8) * 34 + 70, (qw * 0.6 + qu * 0.8) * 34 + 20 + flow * 2);
  const d = lobeDistance(B.lobes, qu, qw);
  const e = d - (b1 - 0.5) * 0.5 - (b2 - 0.5) * 0.32;
  let hot = 0, dens = 1 - smoothstep(soft, 1.0, e);
  if (e > soft && e < 1.32) {
    // wispy, torn fringe outside the body (fine noise), so the rim is never a cut-out disc
    const fr = (1 - smoothstep(0.92, 1.32, e)) * smoothstep(0.5, 0.86, ns(N.d, qu * 30 + ox, qw * 30 + oy + flow * 2)) * 0.7;
    if (fr > dens) { dens = fr; hot = heat * 0.16; }
  }
  if (rr > 0.86) dens *= smoothstep(0.995, 0.86, rr);
  if (dens <= 0) return;
  // Height for the lighting: the ball's overall roundness plus its billows.
  const dc = Math.min(1, d);
  D[i] = dens * (1 - t * 0.22 * (1 - b2)); H[i] = dens * (Math.sqrt(1 - dc * dc) * 0.55 + b1 * 0.42 + b2 * 0.22);
  // Temperature: radial falloff x billows x big hot pockets; the top cools into soot first.
  const pocket = ns(N.a, qu * 10 + 90, qw * 10 + 40 + flow * 0.6);
  T[i] = Math.max(hot, heat * Math.max(0, 1.1 - d) * (0.22 + 0.7 * b1 + 0.4 * b2) * (0.4 + 1.2 * pocket) * (1 + 0.32 * clamp(qw, -1, 1)));
}
/** Colours the fields: soot lit from the upper right, with the fire showing through where it is hot. */
function shadeBall(t: number, D: Float32Array, H: Float32Array, T: Float32Array): HTMLCanvasElement {
  const S = FIRE_S, img = new ImageData(S, S), px = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, a = D[i]!;
    if (a < 0.004) continue;
    const lam = lambert(H, S, x, y, 3.2), tq = Math.min(1, T[i]!), em = smoothstep(0.08, 0.26, tq);
    // soot: near-black in the creases, lit tops, a deep ember glow where it still wraps the fire
    const sl = lam * lam * 0.5 + lam * 0.5, glow = smoothstep(0.04, 0.12, tq) * (1 - em) * 0.38;
    let r = (20 + 104 * sl) * (1 - glow) + 158 * glow, gg = (17 + 90 * sl) * (1 - glow) + 40 * glow, b = (16 + 78 * sl) * (1 - glow) + 14 * glow;
    if (em > 0) {
      const li = (tq * 255) | 0, vol = tq > 0.88 ? 1 : 0.68 + 0.5 * lam;
      r += (FIRE_LUT[li * 3]! * vol - r) * em; gg += (FIRE_LUT[li * 3 + 1]! * vol - gg) * em; b += (FIRE_LUT[li * 3 + 2]! * vol - b) * em;
    }
    const o = i * 4;
    px[o] = r; px[o + 1] = gg; px[o + 2] = b; px[o + 3] = 255 * a * (1 - 0.1 * t * (1 - em));
  }
  return putCanvas(S, S, img);
}
function bakeFireFrame(v: number, f: number): HTMLCanvasElement {
  const S = FIRE_S, half = S / 2, n = S * S, { D, H, T } = scratchFor(n), B = ballShape(v, f);
  D.fill(0, 0, n); H.fill(0, 0, n); T.fill(0, 0, n);
  for (let y = 0; y < S; y++) {
    const w = (y + 0.5 - half) / half, pw = (w + B.rise) / B.Rb;
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5 - half) / half, pu = u / B.Rb;
      if (pu * pu + pw * pw > B.reach) continue;
      const rr = Math.sqrt(u * u + w * w);
      if (rr <= 0.995) ballPixel(B, pu, pw, rr, y * S + x, D, H, T);
    }
  }
  return shadeBall(B.t, D, H, T);
}
/** Cache key of a flipbook frame. */
const fireKeys = Array.from({ length: FIRE_VARIANTS * FIRE_FRAMES }, (_, i) => `fbk:${i}`);
/** Fireball flipbook frame (any integer variant, frame 0..FIRE_FRAMES-1). Drawn source-over: opaque where dense. */
export function getFireFrame(variant: number, frame: number): HTMLCanvasElement {
  const v = ((Math.floor(variant) % FIRE_VARIANTS) + FIRE_VARIANTS) % FIRE_VARIANTS;
  const f = clamp(Math.floor(frame), 0, FIRE_FRAMES - 1), key = fireKeys[v * FIRE_FRAMES + f]!;
  let c = puffCache.get(key);
  if (!c) { c = bakeFireFrame(v, f); puffCache.set(key, c); }
  return c;
}
/**
 * Draws flipbook time t (0..1) of a fireball variant centred at (x, y), with sprite half-size s
 * (the ball reaches fireBallR(t) * s), rotated, stretched and mirrored.
 */
export function drawFireFrame(ctx: CanvasRenderingContext2D, variant: number, t: number, x: number, y: number, s: number, alpha: number, rot = 0, sx = 1, sy = 1, flip = 1) {
  if (alpha <= 0.01 || s < 1) return;
  const img = getFireFrame(variant, clamp(t, 0, 1) * (FIRE_FRAMES - 0.01));
  ctx.globalAlpha = Math.min(1, alpha);
  if (rot === 0 && sx === 1 && sy === 1 && flip > 0) { ctx.drawImage(img, x - s, y - s, s * 2, s * 2); return; }
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(flip < 0 ? -sx : sx, sy);
  ctx.drawImage(img, -s, -s, s * 2, s * 2);
  ctx.restore();
}

/** Flipbook time for a heat (0 white hot .. 3 charred smoke). */
const heatTime = (heat: number) => clamp(heat / 3, 0, 1) * 0.94;
/**
 * Fireball at (x, y) with radius F. heat runs 0 (white hot) to 3 (charred smoke); variant bit 2
 * mirrors it.
 */
export function drawFireball(ctx: CanvasRenderingContext2D, x: number, y: number, F: number, heat: number, variant: number, alpha = 1) {
  if (F < 0.5 || alpha <= 0.01 || !spend('fire')) return;
  const t = heatTime(heat);
  ctx.globalCompositeOperation = 'source-over';
  drawFireFrame(ctx, variant, t, x, y, F / fireBallR(t) * 0.92, alpha, 0, 1, 1, Math.floor(variant) & 4 ? -1 : 1);
  ctx.globalAlpha = 1;
}
