// Shared maths for the baked volumetric flipbooks: seeded value-noise tiles, a height-field light
// and the fire colour ramp. A sprite bake reads a handful of bilinear noise samples per pixel.
import { clamp, lerp } from '../../collision.js';
import { hash01 } from './base.js';
import { makeCanvas } from './cache.js';

export const NT = 128, NTM = NT - 1;
function noiseTile(seed: number, p0: number, oct: number, billow: boolean): Float32Array {
  const out = new Float32Array(NT * NT), c0 = new Int32Array(NT), c1 = new Int32Array(NT), sw = new Float32Array(NT);
  let amp = 1;
  for (let o = 0; o < oct; o++, amp *= 0.5) {
    const P = p0 << o, cell = NT / P, lat = new Float32Array(P * P);
    for (let i = 0; i < lat.length; i++) lat[i] = hash01(seed * 7.31 + o * 57.7 + i * 0.7071);
    // lattice columns and smoothstep weights per pixel column (shared by every row)
    for (let x = 0; x < NT; x++) { const f = x / cell, xi = Math.floor(f), t = f - xi; c0[x] = xi % P; c1[x] = (xi + 1) % P; sw[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < NT; y++) {
      const fy = y / cell, yi = Math.floor(fy), ty = fy - yi, sy = ty * ty * (3 - 2 * ty);
      const r0 = (yi % P) * P, r1 = ((yi + 1) % P) * P, row = y * NT;
      for (let x = 0; x < NT; x++) {
        const a = lat[r0 + c0[x]!]!, b = lat[r0 + c1[x]!]!, c = lat[r1 + c0[x]!]!, d = lat[r1 + c1[x]!]!, sx = sw[x]!;
        const ab = a + (b - a) * sx, v = ab + (c + (d - c) * sx - ab) * sy;
        out[row + x] = out[row + x]! + (billow ? Math.abs(v * 2 - 1) : v) * amp;
      }
    }
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < out.length; i++) { const v = out[i]!; if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = 1 / Math.max(1e-6, hi - lo);
  for (let i = 0; i < out.length; i++) out[i] = (out[i]! - lo) * k;
  return out;
}
export interface NoiseSet { a: Float32Array; b: Float32Array; c: Float32Array; d: Float32Array; }
let noiseSet: NoiseSet | null = null;
/** a, b: smooth fBm (domain warp); c: billowy fBm (cauliflower lumps); d: fine fBm (wisps). */
export function noise(): NoiseSet {
  noiseSet ??= { a: noiseTile(1, 4, 5, false), b: noiseTile(2, 4, 5, false), c: noiseTile(3, 4, 5, true), d: noiseTile(4, 8, 4, false) };
  return noiseSet;
}
/** Bilinear, wrapping sample of a noise tile at tile-pixel coordinates. */
export function ns(t: Float32Array, x: number, y: number): number {
  const xf = Math.floor(x), yf = Math.floor(y), fx = x - xf, fy = y - yf;
  const x0 = xf & NTM, y0 = yf & NTM, x1 = (x0 + 1) & NTM, y1 = (y0 + 1) & NTM, r0 = y0 << 7, r1 = y1 << 7;
  const a = t[r0 + x0]!, b = t[r0 + x1]!, c = t[r1 + x0]!, d = t[r1 + x1]!;
  const ab = a + (b - a) * fx;
  return ab + (c + (d - c) * fx - ab) * fy;
}
/** Key light for baked volumes: from the upper right, toward the viewer (unit vector). */
const LX = 0.492, LY = -0.671, LZ = 0.555;
/**
 * Lambert term of a baked height field at (x, y) (central differences over 2 px). H holds
 * density x billow height; steep, the slope reads as a rounded billow lit from the upper right.
 */
export function lambert(H: Float32Array, S: number, x: number, y: number, k: number): number {
  const xl = x > 1 ? x - 2 : 0, xr = x < S - 2 ? x + 2 : S - 1, yu = y > 1 ? y - 2 : 0, yd = y < S - 2 ? y + 2 : S - 1;
  const gx = (H[y * S + xr]! - H[y * S + xl]!) * k, gy = (H[yd * S + x]! - H[yu * S + x]!) * k;
  const l = (-gx * LX - gy * LY + LZ) / Math.sqrt(gx * gx + gy * gy + 1);
  return l > 0 ? l : 0;
}
/** Black-body-ish fire ramp: soot red -> deep red -> orange -> yellow -> white (256-entry LUT, packed rgb). */
const FIRE_STOPS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 52, 18, 12], [0.1, 110, 26, 12], [0.22, 178, 46, 14], [0.36, 228, 88, 20], [0.5, 252, 136, 34],
  [0.64, 255, 182, 66], [0.78, 255, 222, 132], [0.9, 255, 244, 206], [1, 255, 255, 248]
];
export const FIRE_LUT = (() => {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let j = 1; while (j < FIRE_STOPS.length - 1 && FIRE_STOPS[j]![0] < t) j++;
    const a = FIRE_STOPS[j - 1]!, b = FIRE_STOPS[j]!, f = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    lut[i * 3] = lerp(a[1], b[1], f); lut[i * 3 + 1] = lerp(a[2], b[2], f); lut[i * 3 + 2] = lerp(a[3], b[3], f);
  }
  return lut;
})();
export function putCanvas(w: number, h: number, img: ImageData): HTMLCanvasElement {
  const made = makeCanvas(w, h);
  made.x?.putImageData(img, 0, 0);
  return made.c;
}
/** Lobe layouts: [x, y, r] in units of the ball radius; the distance field is the min over lobes. */
export type Lobes = ReadonlyArray<readonly [number, number, number]>;
export const lobeExtent = (L: Lobes) => L.reduce((m, [x, y, r]) => Math.max(m, Math.hypot(x, y) + r), 0);
/** Lobes flattened for the per-pixel loop: x, y (scaled by k) and 1 / (r k)^2. */
export function flatLobes(L: Lobes, k: number): Float32Array {
  const f = new Float32Array(L.length * 3);
  L.forEach(([x, y, r], i) => { f[i * 3] = x * k; f[i * 3 + 1] = y * k; f[i * 3 + 2] = 1 / (r * k) ** 2; });
  return f;
}
const scratch = { D: new Float32Array(0), H: new Float32Array(0), T: new Float32Array(0) };
export function scratchFor(n: number) {
  if (scratch.D.length < n) { scratch.D = new Float32Array(n); scratch.H = new Float32Array(n); scratch.T = new Float32Array(n); }
  return scratch;
}
