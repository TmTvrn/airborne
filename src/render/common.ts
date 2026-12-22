// Shared render helpers: clock, interpolation, puff sprite cache, dusk grading, small glyphs.
import type { Sprite } from '../assets.js';
import { COLORS, MISSION_SECONDS } from '../config.js';
import { clamp, lerp, smoothstep } from '../collision.js';
import type { Game } from '../game.js';
import type { Kinematic } from '../types.js';

export const TAU = Math.PI * 2;
/** Top of the painted bedrock strip: world FX light stays above this line (HUD lives below). */
export const BEDROCK_Y = 488;

export let clock = 0;
export function advanceClock(dt: number) { clock += dt; }

export const pos = (k: Kinematic, a: number) => ({ x: lerp(k.px, k.x, a), y: lerp(k.py, k.y, a) });

// Pre-rendered radial puff sprites eliminate hundreds of per-frame CanvasGradient allocations.
// Cleared on canvas contextrestored so evicted offscreen canvases are rebuilt automatically.
export const PUFF_SIZE = 64;

export const puffCache = new Map<string, HTMLCanvasElement>();

export function resetRenderCaches() { puffCache.clear(); prewarmed = false; haloGrad = null; }

export function clearColor(c: string) {
  if (c.startsWith('rgba(')) return c.replace(/,\s*[\d.]+\)$/, ',0)');
  if (c.startsWith('rgb(')) return c.replace(/^rgb\(/, 'rgba(').replace(/\)$/, ',0)');
  if (c.startsWith('#') && (c.length === 7 || c.length === 4)) {
    const hex = c.length === 4 ? c[1]! + c[1]! + c[2]! + c[2]! + c[3]! + c[3]! : c.slice(1);
    const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return `rgba(${r},${g},${b},0)`;
  }
  return 'rgba(0,0,0,0)';
}

export const FONT_DISPLAY = '"Impact", "Arial Narrow", "Franklin Gothic Heavy", system-ui, sans-serif';

export function duskFilter(dusk: number, extra = ''): string {
  if (dusk <= 0.05) return extra;
  const warm = `sepia(${(dusk * 0.28).toFixed(2)}) saturate(${(1 + dusk * 0.34).toFixed(2)}) hue-rotate(${(-dusk * 9).toFixed(1)}deg) brightness(${(1 - dusk * 0.08).toFixed(2)})`;
  return extra ? `${extra} ${warm}` : warm;
}

export function getPuff(color: string, fire = false): HTMLCanvasElement {
  const key = fire ? 'fire' : color;
  let c = puffCache.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = PUFF_SIZE; c.height = PUFF_SIZE;
  const pctx = c.getContext('2d');
  if (pctx) {
    const half = PUFF_SIZE / 2;
    const gr = pctx.createRadialGradient(half, half, 0, half, half, half);
    if (fire) {
      gr.addColorStop(0, 'rgba(255,248,208,0.95)');
      gr.addColorStop(0.45, 'rgba(255,176,58,0.82)');
      gr.addColorStop(0.78, 'rgba(232,74,36,0.45)');
      gr.addColorStop(1, 'rgba(200,50,20,0)');
    } else {
      gr.addColorStop(0, color);
      gr.addColorStop(0.58, color);
      gr.addColorStop(1, clearColor(color));
    }
    pctx.fillStyle = gr; pctx.fillRect(0, 0, PUFF_SIZE, PUFF_SIZE);
  }
  puffCache.set(key, c);
  return c;
}

export const reducedMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

export function duskAmount(g: Game) { return smoothstep(0.18, 1, g.elapsed / MISSION_SECONDS); }

export function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
}

export function drawAlertDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, fill: string, symbol = '!', scale = 1) {
  const s = 10.5 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#180E0E';
  ctx.beginPath();
  ctx.moveTo(0, -s - 2.2); ctx.lineTo(s + 2.2, 0); ctx.lineTo(0, s + 2.2); ctx.lineTo(-s - 2.2, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-s * 0.65, -s * 0.25); ctx.lineTo(0, -s * 0.85); ctx.lineTo(s * 0.65, -s * 0.25); ctx.stroke();
  ctx.fillStyle = fill === COLORS.warning ? '#1B110A' : '#FFF8EE';
  ctx.font = `900 ${Math.round(13 * scale)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 0, 0.8);
  ctx.restore();
}

export function drawDuskRim(ctx: CanvasRenderingContext2D, dusk: number, x: number, y: number, rx: number, ry: number) {
  if (dusk <= 0.05) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createLinearGradient(x, y - ry, x, y + ry * 0.6);
  gr.addColorStop(0, `rgba(255,168,88,${0.24 * dusk})`);
  gr.addColorStop(0.55, `rgba(255,108,96,${0.1 * dusk})`);
  gr.addColorStop(1, 'rgba(255,108,96,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.ellipse(x, y - ry * 0.2, rx, ry * 0.75, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

const bakeFilterOK = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
/**
 * Sprite pre-baked through a CSS filter into a cached canvas (dusk is quantised to 8 steps), so the
 * per-frame draw never sets ctx.filter: per-draw filters force a full raster flush in Chrome.
 */
export function bakedSprite(s: Sprite, dusk: number, extraFilter = ''): HTMLCanvasElement {
  const q = Math.round(clamp(dusk, 0, 1) * 8) / 8;
  const key = `bake:${s.img.src}:${s.w}:${q}:${extraFilter}`;
  let c = puffCache.get(key);
  if (c) return c;
  const sc = Math.min(2, s.img.naturalWidth / s.w) || 1;
  c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(s.w * sc)); c.height = Math.max(1, Math.ceil(s.h * sc));
  const x = c.getContext('2d');
  if (x) {
    const f = extraFilter === 'flash' ? 'brightness(0) invert(1)' : duskFilter(q, extraFilter);
    if (f && bakeFilterOK) x.filter = f;
    x.imageSmoothingQuality = 'high';
    x.drawImage(s.img, 0, 0, c.width, c.height);
  }
  puffCache.set(key, c);
  return c;
}

export function drawSprite(ctx: CanvasRenderingContext2D, s: Sprite, flash: number, dusk = 0, extraFilter = '') {
  ctx.drawImage(bakedSprite(s, dusk, extraFilter), -s.w / 2, -s.h / 2, s.w, s.h);
  if (flash > 0.02 && bakeFilterOK) {
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * flash * 0.75;
    ctx.drawImage(bakedSprite(s, 0, 'flash'), -s.w / 2, -s.h / 2, s.w, s.h);
    ctx.globalAlpha = a;
  }
}

export function mixHeat(base: string, heat: number) {
  if (heat < 0.55) return base;
  const k = clamp((heat - 0.55) / 0.5, 0, 1), b = parseInt(base.slice(1), 16);
  const r = (b >> 16) & 255, gg = (b >> 8) & 255, bb = b & 255;
  return `rgb(${Math.round(lerp(r, 255, k * 0.85))},${Math.round(lerp(gg, 110, k * 0.7))},${Math.round(lerp(bb, 50, k * 0.8))})`;
}

export function drawRibbonBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stripes: readonly [string, string, string]) {
  const outer = w * 0.3, mid = w - outer * 2;
  ctx.fillStyle = stripes[0]; ctx.fillRect(x, y, outer, h);
  ctx.fillStyle = stripes[1]; ctx.fillRect(x + outer, y, mid, h);
  ctx.fillStyle = stripes[2]; ctx.fillRect(x + outer + mid, y, outer, h);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, y, w, Math.max(1, h * 0.25));
  ctx.strokeStyle = 'rgba(15,10,8,0.65)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

// ---------------------------------------------------------------------------
// Juice toolkit (cached sprites + procedural fire/smoke shared by fx, world and bunker).
// Every sprite lives in puffCache so resetRenderCaches() rebuilds them after a context loss.

/** Deterministic hash of a number to [0,1). */
export function hash01(n: number) { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }
export const fract = (v: number) => v - Math.floor(v);

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, x: c.getContext('2d') };
}

interface ParsedColor { r: number; g: number; b: number; a: number; key: string; }
const colorParse = new Map<string, ParsedColor>();
export function parseColor(col: string): ParsedColor {
  let p = colorParse.get(col);
  if (p) return p;
  let r = 120, g = 110, b = 100, a = 1;
  const m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?/.exec(col);
  if (m) { r = +m[1]!; g = +m[2]!; b = +m[3]!; a = m[4] !== undefined ? +m[4] : 1; }
  else if (col.startsWith('#') && (col.length === 7 || col.length === 4)) {
    const hex = col.length === 4 ? col[1]! + col[1]! + col[2]! + col[2]! + col[3]! + col[3]! : col.slice(1);
    const v = parseInt(hex, 16); if (!Number.isNaN(v)) { r = (v >> 16) & 255; g = (v >> 8) & 255; b = v & 255; }
  }
  // Quantise so arbitrary sim colours share a bounded set of cached sprites.
  const q = (v: number) => Math.round(clamp(v, 0, 255) / 12) * 12;
  r = q(r); g = q(g); b = q(b);
  p = { r, g, b, a: clamp(a, 0, 1), key: `${r},${g},${b}` };
  if (colorParse.size < 512) colorParse.set(col, p);
  return p;
}
const rgbStr = (r: number, g: number, b: number, a = 1) => `rgba(${Math.round(clamp(r, 0, 255))},${Math.round(clamp(g, 0, 255))},${Math.round(clamp(b, 0, 255))},${a})`;


// ---------------------------------------------------------------------------
// Sprite bakes. Every baked canvas lives in puffCache (rebuilt after a context loss), and
// prewarmFx() bakes the whole set on the first frame so no bake ever lands mid-benchmark.

/** Deterministic random stream for sprite bakes. */
function rng(seed: number) { let s = 0; return () => { s += 1; return hash01(seed * 0.618 + s * 1.733); }; }

export const SMOKE_SIZE = 96;
/** Smoke puff silhouettes: 4 shapes x 2 mirrors. */
export const SMOKE_VARIANTS = 8;
/** Smoke tones used by explosions, wrecks and the burning pit (feed to getSmokeSprite). */
export const SMOKE = { black: 'rgb(34,30,29)', dark: 'rgb(64,60,60)', grey: 'rgb(118,112,108)', dust: 'rgb(204,166,116)', light: 'rgb(216,210,204)' } as const;

// Any sim smoke colour snaps to one of these tone families, which bounds the sprite cache and
// lets prewarmFx() bake every puff up front.
const TONES: ReadonlyArray<readonly [number, number, number]> = [
  [30, 26, 24], [50, 43, 38], [74, 64, 56], [102, 90, 78], [130, 122, 114], [176, 150, 118], [212, 176, 128], [226, 200, 160], [222, 216, 208], [244, 245, 250]
];
const toneIdx = new Map<string, number>();
function toneOf(col: string): number {
  let t = toneIdx.get(col);
  if (t !== undefined) return t;
  const p = parseColor(col);
  let best = 0, bd = Infinity;
  for (let i = 0; i < TONES.length; i++) {
    const [r, g, b] = TONES[i]!, d = (r - p.r) ** 2 * 0.8 + (g - p.g) ** 2 + (b - p.b) ** 2 * 0.6;
    if (d < bd) { bd = d; best = i; }
  }
  if (toneIdx.size < 512) toneIdx.set(col, best);
  return best;
}
/** Luminance of the tone family a colour snaps to. */
export function toneLum(col: string) { const [r, g, b] = TONES[toneOf(col)]!; return r * 0.3 + g * 0.59 + b * 0.11; }

// ---- Procedural noise ------------------------------------------------------------------------
// Volumetric flipbooks are computed pixel by pixel (ImageData) from a seeded value-noise fBm.
// The fBm is pre-baked into a few wrapping 128 px tiles, so a sprite bake reads a handful of
// bilinear samples per pixel; domain warping one tile with two others gives the turbulence.
const NT = 128, NTM = NT - 1;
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
interface NoiseSet { a: Float32Array; b: Float32Array; c: Float32Array; d: Float32Array; }
let noiseSet: NoiseSet | null = null;
/** a, b: smooth fBm (domain warp); c: billowy fBm (cauliflower lumps); d: fine fBm (wisps). */
function noise(): NoiseSet {
  noiseSet ??= { a: noiseTile(1, 4, 5, false), b: noiseTile(2, 4, 5, false), c: noiseTile(3, 4, 5, true), d: noiseTile(4, 8, 4, false) };
  return noiseSet;
}
/** Bilinear, wrapping sample of a noise tile at tile-pixel coordinates. */
function ns(t: Float32Array, x: number, y: number): number {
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
function lambert(H: Float32Array, S: number, x: number, y: number, k: number): number {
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
const FIRE_LUT = (() => {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let j = 1; while (j < FIRE_STOPS.length - 1 && FIRE_STOPS[j]![0] < t) j++;
    const a = FIRE_STOPS[j - 1]!, b = FIRE_STOPS[j]!, f = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    lut[i * 3] = lerp(a[1], b[1], f); lut[i * 3 + 1] = lerp(a[2], b[2], f); lut[i * 3 + 2] = lerp(a[3], b[3], f);
  }
  return lut;
})();
function putCanvas(w: number, h: number, img: ImageData): HTMLCanvasElement {
  const made = makeCanvas(w, h);
  made.x?.putImageData(img, 0, 0);
  return made.c;
}
/** Lobe layouts: [x, y, r] in units of the ball radius; the distance field is the min over lobes. */
type Lobes = ReadonlyArray<readonly [number, number, number]>;
const lobeExtent = (L: Lobes) => L.reduce((m, [x, y, r]) => Math.max(m, Math.hypot(x, y) + r), 0);
/** Lobes flattened for the per-pixel loop: x, y (scaled by k) and 1 / (r k)^2. */
function flatLobes(L: Lobes, k: number): Float32Array {
  const f = new Float32Array(L.length * 3);
  L.forEach(([x, y, r], i) => { f[i * 3] = x * k; f[i * 3 + 1] = y * k; f[i * 3 + 2] = 1 / (r * k) ** 2; });
  return f;
}
const scratch = { D: new Float32Array(0), H: new Float32Array(0), T: new Float32Array(0) };
function scratchFor(n: number) {
  if (scratch.D.length < n) { scratch.D = new Float32Array(n); scratch.H = new Float32Array(n); scratch.T = new Float32Array(n); }
  return scratch;
}

// ---- Fireball flipbook -----------------------------------------------------------------------
// FIRE_VARIANTS turbulent balls x FIRE_FRAMES frames, 128 px: frame 0-1 a white-hot core flash, then
// the ball boils out into a turbulent fireball (temperature = radial falloff x fBm, mapped white ->
// yellow -> orange -> deep red), cools from the edges inward as dark soot creeps in, and ends as a
// dark rolling smoke billow lit from the upper right. Alpha follows density, so the rim is wispy.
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
/** Ball radius at the last frame (layout helper: sprite half-size = wanted radius / FIRE_END_R). */
export const FIRE_END_R = fireBallR(1);
function bakeFireFrame(v: number, f: number): HTMLCanvasElement {
  const N = noise(), S = FIRE_S, half = S / 2, n = S * S, { D, H, T } = scratchFor(n);
  const t = f / (FIRE_FRAMES - 1), lobes = FIRE_LOBES[v]!, ext = lobeExtent(lobes);
  // Everything is laid out in ball units (1 = the main lobe's radius), so the lumps keep their
  // count as the ball swells through the frames.
  // Heat: a white-hot flash, a long bright boil, then it chars fast into smoke (embers last in the core).
  const Rb = fireBallR(t) / ext, heat = 1.15 * (1 - smoothstep(0.3, 0.9, t)) + 1.2 * (1 - smoothstep(0, 0.2, t)) + 0.1 * (1 - t), wa = 0.2 + 0.1 * t, flow = t * 30, rise = 0.1 * t;
  const ox = 17 + v * 29, oy = 41 + v * 37, reach = (ext * 1.32 + wa) ** 2, soft = 0.88 - 0.3 * smoothstep(0.5, 1, t);
  const lf = flatLobes(lobes, 1), nl = lf.length;
  D.fill(0, 0, n); H.fill(0, 0, n); T.fill(0, 0, n);
  for (let y = 0; y < S; y++) {
    const w = (y + 0.5 - half) / half, pw = (w + rise) / Rb;
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5 - half) / half, pu = u / Rb;
      if (pu * pu + pw * pw > reach) continue;
      const rr = Math.sqrt(u * u + w * w);
      if (rr > 0.995) continue;
      const nx = pu * 15 + ox, ny = pw * 15 + oy + flow;
      const qu = pu + (ns(N.a, nx, ny) - 0.5) * 2 * wa, qw = pw + (ns(N.b, nx + 53, ny + 19) - 0.5) * 2 * wa;
      // Billows at two scales, sampled on rotated axes (no grid-aligned lumps).
      const B = ns(N.c, (qu * 0.88 + qw * 0.47) * 16 + ox * 1.7, (qw * 0.88 - qu * 0.47) * 16 + oy * 1.3 + flow * 1.4);
      const B2 = ns(N.c, (qu * 0.6 - qw * 0.8) * 34 + 70, (qw * 0.6 + qu * 0.8) * 34 + 20 + flow * 2);
      let d = 9;
      for (let l = 0; l < nl; l += 3) {
        const dx = qu - lf[l]!, dy = qw - lf[l + 1]!, dd = (dx * dx + dy * dy) * lf[l + 2]!;
        if (dd < d) d = dd;
      }
      d = Math.sqrt(d);
      const e = d - (B - 0.5) * 0.5 - (B2 - 0.5) * 0.32, i = y * S + x;
      let hot = 0;
      let dens = 1 - smoothstep(soft, 1.0, e);
      if (e > soft && e < 1.32) {
        // wispy, torn fringe outside the body (fine noise), so the rim is never a cut-out disc
        const fr = (1 - smoothstep(0.92, 1.32, e)) * smoothstep(0.5, 0.86, ns(N.d, qu * 30 + ox, qw * 30 + oy + flow * 2)) * 0.7;
        if (fr > dens) { dens = fr; hot = heat * 0.16; }
      }
      if (rr > 0.86) dens *= smoothstep(0.995, 0.86, rr);
      if (dens <= 0) continue;
      // Height for the lighting: the ball's overall roundness plus its billows.
      const dc = Math.min(1, d);
      D[i] = dens * (1 - t * 0.22 * (1 - B2)); H[i] = dens * (Math.sqrt(1 - dc * dc) * 0.55 + B * 0.42 + B2 * 0.22);
      // Temperature: radial falloff x billows x big hot pockets; the top cools into soot first.
      const pocket = ns(N.a, qu * 10 + 90, qw * 10 + 40 + flow * 0.6);
      T[i] = Math.max(hot, heat * Math.max(0, 1.1 - d) * (0.22 + 0.7 * B + 0.4 * B2) * (0.4 + 1.2 * pocket) * (1 + 0.32 * clamp(qw, -1, 1)));
    }
  }
  const img = new ImageData(S, S), px = img.data;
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
/** Fireball flipbook frame (variant 0..FIRE_VARIANTS-1, frame 0..FIRE_FRAMES-1). Drawn source-over: opaque where dense. */
export function getFireFrame(variant: number, frame: number): HTMLCanvasElement {
  const v = ((Math.floor(variant) % FIRE_VARIANTS) + FIRE_VARIANTS) % FIRE_VARIANTS;
  const f = clamp(Math.floor(frame), 0, FIRE_FRAMES - 1), key = `fbk:${v}:${f}`;
  let c = puffCache.get(key);
  if (!c) { c = bakeFireFrame(v, f); puffCache.set(key, c); }
  return c;
}
/**
 * Draws flipbook time t (0..1) of a fireball variant centred at (x, y), with sprite half-size s
 * (the ball reaches fireBallR(t) * s), rotated, stretched and mirrored. No budget check.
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

// ---- Smoke puff flipbook ---------------------------------------------------------------------
// SMOKE_SHAPES billowing puffs x SMOKE_FRAMES frames: a dense, lumpy cauliflower puff that rolls
// (its internal billows flow), spreads and thins into wisps. The density and lighting fields are
// computed once; each smoke tone (and a fire-lit underside variant) is a cheap colour mapping of
// them, made on first use.
export const SMOKE_FRAMES = 8, SMOKE_SHAPES = 4;
const SMK_S = 96;
const SMK_LOBES: ReadonlyArray<Lobes> = [
  [[0, 0.06, 0.78], [-0.46, 0.14, 0.52], [0.42, 0.1, 0.56], [0.06, -0.42, 0.56]],
  [[-0.12, 0.08, 0.74], [0.36, -0.06, 0.62], [-0.44, -0.26, 0.42], [0.1, 0.4, 0.4]],
  [[0.04, 0, 0.82], [-0.5, 0.18, 0.44], [0.44, 0.22, 0.46], [-0.16, -0.44, 0.48], [0.32, -0.36, 0.36]],
  [[0, 0.04, 0.86], [0.5, -0.12, 0.44], [-0.4, -0.3, 0.46]]
];
interface SmokeField { a: Float32Array; s: Float32Array; u: Float32Array; }
const smokeFields: Array<SmokeField | undefined> = [];
function smokeField(sh: number, f: number): SmokeField {
  const key = sh * SMOKE_FRAMES + f;
  let F = smokeFields[key];
  if (F) return F;
  const N = noise(), S = SMK_S, half = S / 2, n = S * S, { D, H } = scratchFor(n);
  const t = f / (SMOKE_FRAMES - 1), lobes = SMK_LOBES[sh]!, Rv = (0.5 + 0.16 * t) / lobeExtent(lobes);
  const wa = 0.13 + 0.09 * t, flow = t * 22, ox = 23 + sh * 31, oy = 61 + sh * 19, soft = 0.5 - 0.12 * t;
  const lf = flatLobes(lobes, Rv), nl = lf.length;
  const a = new Float32Array(n), s = new Float32Array(n), u = new Float32Array(n);
  for (let y = 0; y < S; y++) {
    const w = (y + 0.5 - half) / half;
    for (let x = 0; x < S; x++) {
      const uu = (x + 0.5 - half) / half, i = y * S + x, rr = Math.sqrt(uu * uu + w * w);
      if (rr > 0.995) { D[i] = 0; H[i] = 0; continue; }
      const nx = uu * 26 + ox, ny = w * 26 + oy + flow;
      const qu = uu + (ns(N.a, nx, ny) - 0.5) * 2 * wa, qw = w + (ns(N.b, nx + 41, ny + 7) - 0.5) * 2 * wa;
      const bn = ns(N.c, qu * 30 + ox, qw * 30 + oy + flow * 1.5);
      let d = 9;
      for (let l = 0; l < nl; l += 3) {
        const dx = qu - lf[l]!, dy = qw - lf[l + 1]!, dd = (dx * dx + dy * dy) * lf[l + 2]!;
        if (dd < d) d = dd;
      }
      d = Math.sqrt(d);
      let dens = 1 - smoothstep(soft, 1.0, d - (bn - 0.5) * 0.55);
      if (dens > 0 && dens < 1) dens = clamp(dens * (1 + (ns(N.d, qu * 56 + ox, qw * 56 + oy + flow * 2) - 0.5) * (1.5 + 0.9 * t) * (1 - dens)), 0, 1);
      if (rr > 0.86) dens *= smoothstep(0.995, 0.86, rr);
      const dc = Math.min(1, d);
      D[i] = dens; H[i] = dens * (Math.sqrt(1 - dc * dc) * 0.6 + bn * 0.55);
      a[i] = dens * (0.8 + 0.2 * bn) * (1 - 0.3 * t);
      u[i] = smoothstep(-0.25, 0.55, w);
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    if (a[i]! < 0.004) continue;
    const lam = lambert(H, S, x, y, 3.0) - ((y + 0.5 - half) / half) * 0.1;
    s[i] = clamp(0.08 + 1.05 * lam, 0, 1);
    u[i] = u[i]! * (1 - 0.75 * s[i]!);
  }
  F = { a, s, u };
  smokeFields[key] = F;
  return F;
}
function bakeSmokeFrame(tone: number, sh: number, f: number, fireLit: boolean): HTMLCanvasElement {
  const F = smokeField(sh, f), S = SMK_S, img = new ImageData(S, S), px = img.data;
  const [r, g, b] = TONES[tone]!, lum = r * 0.3 + g * 0.59 + b * 0.11, dark = lum < 110;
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
export function getSmokeFrame(color: string, shape: number, frame: number, fireLit = false): HTMLCanvasElement {
  return smokeFrameTone(toneOf(color), shape, frame, fireLit);
}
function smokeFrameTone(tone: number, shape: number, frame: number, fireLit: boolean): HTMLCanvasElement {
  const sh = ((Math.floor(shape) % SMOKE_SHAPES) + SMOKE_SHAPES) % SMOKE_SHAPES, f = clamp(Math.floor(frame), 0, SMOKE_FRAMES - 1);
  const key = `smk3:${tone}:${sh}:${f}:${fireLit ? 1 : 0}`;
  let c = puffCache.get(key);
  if (!c) { c = bakeSmokeFrame(tone, sh, f, fireLit); puffCache.set(key, c); }
  return c;
}
/**
 * Draws smoke flipbook time t (0..1) as a puff of radius r at (x, y): rotated (rolling), mirrored,
 * optionally squashed. No budget check (callers spend first).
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
/** Puffs bigger than this (radius, px) never turn at draw time. */
const ROT_MAX_R = 22;
/** Legacy static puff (variant 0..7 picks shape and an early frame). */
function bakeSmoke(tone: number, variant: number, fireLit: boolean): HTMLCanvasElement {
  const v = ((Math.floor(variant) % SMOKE_VARIANTS) + SMOKE_VARIANTS) % SMOKE_VARIANTS;
  return smokeFrameTone(tone, v % SMOKE_SHAPES, 1 + (v >> 2) * 2, fireLit);
}
/** Soft smoke puff sprite (opaque core; callers set globalAlpha). variant 0..7 picks the silhouette. */
export function getSmokeSprite(color: string, variant: number): HTMLCanvasElement { return bakeSmoke(toneOf(color), variant, false); }
/** Same puff underlit orange by a fire below it (fireball char, smoke right above flames). */
export function getFireLitSmoke(color: string, variant: number): HTMLCanvasElement { return bakeSmoke(toneOf(color), variant, true); }
/** Per-variant aspect ratio so stamped puffs never repeat exactly. */
export const puffAspect = (variant: number) => 0.9 + 0.24 * hash01(Math.floor(variant) * 3.71 + 0.5);

// ---- Legacy fireball API (heat stages) on the flipbook ---------------------------------------
export const FIREBALL_VARIANTS = 8;
/** Heat stages (heat 0..3 in steps of 3 / (FIREBALL_STAGES - 1)). */
export const FIREBALL_STAGES = 6;
/** Half-size of a fireball sprite in units of its nominal radius F (the silhouette itself reaches ~F). */
export const FIREBALL_SPAN = 1.16;
/** Flipbook time for a heat (0 white hot .. 3 charred smoke). */
const heatT = (heat: number) => clamp(heat / 3, 0, 1) * 0.94;
/**
 * Fireball sprite for a heat stage: the matching flipbook frame cropped so its ball reaches about
 * 1/FIREBALL_SPAN of the half-size (callers that size sprites by F).
 */
export function getFireball(variant: number, stage: number): HTMLCanvasElement {
  const v = ((Math.floor(variant) % FIREBALL_VARIANTS) + FIREBALL_VARIANTS) % FIREBALL_VARIANTS;
  const st = clamp(Math.round(stage), 0, FIREBALL_STAGES - 1), key = `fb4:${v}:${st}`;
  let c = puffCache.get(key);
  if (c) return c;
  const t = heatT((st / (FIREBALL_STAGES - 1)) * 3), src = getFireFrame(v, t * (FIRE_FRAMES - 0.01));
  const half = Math.min(FIRE_S / 2, fireBallR(t) * FIREBALL_SPAN * 1.18 * (FIRE_S / 2)), made = makeCanvas(96, 96);
  c = made.c;
  if (made.x) {
    made.x.imageSmoothingQuality = 'high';
    if (v >= FIRE_VARIANTS) { made.x.translate(96, 0); made.x.scale(-1, 1); }
    made.x.drawImage(src, FIRE_S / 2 - half, FIRE_S / 2 - half, half * 2, half * 2, 0, 0, 96, 96);
  }
  puffCache.set(key, c);
  return c;
}
/** Heat (0..3) to the nearest stage. */
export const fireStage = (heat: number) => clamp(Math.round((clamp(heat, 0, 3) / 3) * (FIREBALL_STAGES - 1)), 0, FIREBALL_STAGES - 1);
const FB_FALLBACK = [['#A62814', '#FF8C2A', '#FFC04A', '#FFFCE6'], ['#7E1E12', '#F06A20', '#FFA036', '#FFE58E'], ['#4C1E18', '#BE4018', '#E8641E', '#FFB04A'], ['#282020', '#402824', '#5A3024', '#A04E24']] as const;
/**
 * Fireball at (x, y) with radius F. heat runs 0 (white hot) to 3 (charred smoke). Drawn from the
 * volumetric flipbook while the 'fire' budget lasts (unless vectorOnly), else a lobed vector ball.
 */
export function drawFireball(ctx: CanvasRenderingContext2D, x: number, y: number, F: number, heat: number, variant: number, alpha = 1, vectorOnly = false) {
  if (F < 0.5 || alpha <= 0.01) return;
  ctx.globalCompositeOperation = 'source-over';
  if (!vectorOnly && F > 6 && spend('fire')) {
    const t = heatT(heat);
    drawFireFrame(ctx, variant, t, x, y, F / fireBallR(t) * 0.92, alpha, 0, 1, 1, Math.floor(variant) & 4 ? -1 : 1);
    ctx.globalAlpha = 1;
    return;
  }
  fbBatch ??= new FillBatch();
  fireballInto(fbBatch, x, y, F, heat, variant, alpha);
  fbBatch.flush(ctx);
}
let fbBatch: FillBatch | null = null;

// ---- Flame flipbook --------------------------------------------------------------------------
// A licking fire patch (three tongues of different heights in one sprite), noise textured: domain
// warped sideways more the higher it rises, white-yellow at the root, orange body, red tips that
// tear off into wisps. The noise scrolls up one full tile per loop, so the cycle is seamless.
const FLAME_W = 72, FLAME_H = 96, FLAME_FRAMES = 8, FLAME_VARIANTS = 2;
const FLAME_TONGUES: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[0.02, 1, 0.42], [-0.42, 0.72, 0.34], [0.46, 0.6, 0.32], [-0.72, 0.4, 0.24], [0.74, 0.34, 0.22]],
  [[0.12, 0.96, 0.4], [-0.32, 0.8, 0.36], [0.56, 0.5, 0.3], [-0.7, 0.46, 0.26], [0.8, 0.3, 0.2]]
];
function bakeFlameFrame(v: number, f: number): HTMLCanvasElement {
  const N = noise(), W = FLAME_W, Hh = FLAME_H, img = new ImageData(W, Hh), px = img.data;
  const flow = (f / FLAME_FRAMES) * NT, ox = 11 + v * 47, tongues = FLAME_TONGUES[v]!;
  for (let y = 0; y < Hh; y++) {
    const h = 1 - (y + 0.5) / Hh;
    for (let x = 0; x < W; x++) {
      const u = ((x + 0.5) / W) * 2 - 1;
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
      dens *= smoothstep(0.0, 0.07, h);
      if (dens < 0.004) continue;
      const tq = Math.min(0.9, temp * 0.9 + 0.08), li = (tq * 255) | 0, o = (y * W + x) * 4;
      px[o] = FIRE_LUT[li * 3]!; px[o + 1] = FIRE_LUT[li * 3 + 1]!; px[o + 2] = FIRE_LUT[li * 3 + 2]!; px[o + 3] = 255 * dens;
    }
  }
  return putCanvas(W, Hh, img);
}
/** Flame patch flipbook frame (variants alternate every FLAME_FRAMES frames). */
export function getFlameFrame(frame: number): HTMLCanvasElement {
  const n = FLAME_FRAMES * FLAME_VARIANTS, i = ((Math.floor(frame) % n) + n) % n, v = Math.floor(i / FLAME_FRAMES), f = i % FLAME_FRAMES;
  const key = `flame2:${v}:${f}`;
  let c = puffCache.get(key);
  if (!c) { c = bakeFlameFrame(v, f); puffCache.set(key, c); }
  return c;
}
/**
 * Licking fire patch rooted at (x, by), w wide and h tall: one noise-textured flame flipbook sprite
 * (three tongues) cycling its flicker frames, mirrored per fire, over a compact warm halo. Falls
 * back to layered vector tongues once the 'flame' budget is spent. seed decorrelates fires.
 */
export function drawFlame(ctx: CanvasRenderingContext2D, x: number, by: number, w: number, h: number, seed: number, alpha = 1) {
  if (h < 1 || alpha <= 0.01) return;
  const t = clock * 8.5 + seed * 7.3;
  const hr = Math.max(w, h) * 0.52;
  softHalo(ctx, x, by - h * 0.32, hr, hr, alpha);
  const kh = h * (0.9 + 0.08 * Math.sin(t * 1.37) + 0.06 * Math.sin(t * 3.3 + seed));
  if (spend('flame')) {
    const v = hash01(seed * 3.3) < 0.5 ? 0 : 1, fr = Math.floor(clock * 13 + seed * 5.3) % FLAME_FRAMES + v * FLAME_FRAMES;
    const dw = w * 1.7, dh = kh * 1.12;
    ctx.globalAlpha = Math.min(1, alpha);
    if (hash01(seed * 5.7) < 0.5) ctx.drawImage(getFlameFrame(fr), x - dw / 2, by - dh * 0.97, dw, dh);
    else { ctx.save(); ctx.translate(x, by); ctx.scale(-1, 1); ctx.drawImage(getFlameFrame(fr), -dw / 2, -dh * 0.97, dw, dh); ctx.restore(); }
    ctx.globalAlpha = 1;
    return;
  }
  // Vector fallback: nested curved tongues (red, orange, yellow, white core), batched, no outline.
  for (let k = 0; k < 3; k++) {
    const tk = t + k * 2.17;
    const kx = k === 2 ? x : x + (k === 0 ? -0.34 : 0.36) * w;
    const kw = k === 2 ? w : w * (k === 0 ? 0.62 : 0.56);
    const kk = (k === 2 ? h : h * (k === 0 ? 0.64 : 0.52)) * (0.86 + 0.1 * Math.sin(tk * 1.37) + 0.07 * Math.sin(tk * 3.3 + seed));
    const lean = (Math.sin(tk * 0.83) * 0.3 + Math.sin(tk * 2.1 + 1.3) * 0.14) * kw + kw * 0.1;
    for (const [sc, col] of FLAME_VEC) {
      const ww = kw * sc, hh = kk * (0.35 + 0.65 * sc), ln = lean * sc, p = oneBatch.path(col, alpha);
      p.moveTo(kx - ww * 0.5, by);
      p.bezierCurveTo(kx - ww * 0.7, by - hh * 0.4, kx - ww * 0.1 + ln * 0.3, by - hh * 0.72, kx + ln, by - hh);
      p.bezierCurveTo(kx + ww * 0.2 + ln * 0.5, by - hh * 0.66, kx + ww * 0.62, by - hh * 0.4, kx + ww * 0.5, by);
      p.quadraticCurveTo(kx, by + ww * 0.16, kx - ww * 0.5, by);
      p.closePath();
    }
  }
  oneBatch.flush(ctx);
  ctx.globalAlpha = 1;
}
let haloGrad: CanvasGradient | null = null;
/** Soft warm additive halo (one cached unit gradient, scaled: no banded disc edge, no sprite draw). */
export function softHalo(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha: number) {
  if (alpha <= 0.01 || rx < 1 || ry < 1) return;
  if (!haloGrad) {
    haloGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    haloGrad.addColorStop(0, 'rgba(255,140,52,0.42)'); haloGrad.addColorStop(0.3, 'rgba(255,140,52,0.18)'); haloGrad.addColorStop(0.65, 'rgba(255,140,52,0.05)'); haloGrad.addColorStop(1, 'rgba(255,140,52,0)');
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, alpha);
  ctx.translate(x, y); ctx.scale(rx, ry); ctx.fillStyle = haloGrad;
  ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
  ctx.restore();
}
const FLAME_VEC: ReadonlyArray<readonly [number, string]> = [[1, '#E2481A'], [0.72, '#FF9424'], [0.44, '#FFD650'], [0.22, '#FFF6D2']];

// ---- Fire light --------------------------------------------------------------------------------
/**
 * Warm fire-light sprite (draw additive): a broad, smooth falloff (no hot disc), for the ~150 px
 * light a fireball or a burning hulk throws on the sand and on the units around it.
 */
export function getFireLight(): HTMLCanvasElement {
  const key = 'light:fire';
  let c = puffCache.get(key);
  if (c) return c;
  const S = 128, made = makeCanvas(S, S); c = made.c;
  if (made.x) {
    const gr = made.x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,178,92,1)'); gr.addColorStop(0.2, 'rgba(255,150,66,0.74)'); gr.addColorStop(0.45, 'rgba(255,124,48,0.36)');
    gr.addColorStop(0.72, 'rgba(255,104,40,0.11)'); gr.addColorStop(1, 'rgba(255,96,36,0)');
    made.x.fillStyle = gr; made.x.fillRect(0, 0, S, S);
  }
  puffCache.set(key, c);
  return c;
}

// ---- Ground light pools ----------------------------------------------------------------------
/**
 * Warm additive light pool on the ground plane (elliptical, hot core): fire lighting the sand.
 * Caller sets 'lighter'. Sprite while the 'pool' budget lasts, else three stacked ellipses.
 */
export function drawLightPool(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, alpha: number, sy = 0.24) {
  if (alpha <= 0.01 || rx < 2) return;
  // Always the soft sprite: stacked hard-edged ellipses read as pale discs on the sand.
  spend('pool');
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(getGlow('warm'), x - rx, y - rx * sy, rx * 2, rx * 2 * sy);
  // Hot core: a second, smaller soft sprite (no hard-edged ellipse).
  ctx.globalAlpha = Math.min(1, alpha * 0.45);
  ctx.drawImage(getGlow('hot'), x - rx * 0.4, y - rx * 0.4 * sy, rx * 0.8, rx * 0.8 * sy);
}
/** Soft warm light pool on the ground (sprite only, caller sets 'lighter'): for the many small pools of a frame. */
export function poolSprite(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, alpha: number, sy = 0.24) {
  if (alpha <= 0.02 || rx < 2) return;
  ctx.globalAlpha = Math.min(1, alpha * 0.6);
  ctx.drawImage(getGlow('warm'), x - rx, y - rx * sy, rx * 2, rx * 2 * sy);
}
const POOL_RINGS: ReadonlyArray<readonly [number, number]> = [[0.95, 0.12], [0.64, 0.2], [0.34, 0.32]];
/** Light pool as batched additive bands (no sprite): use for the many small pools of a busy frame. */
export function poolInto(b: FillBatch, x: number, y: number, rx: number, alpha: number, sy = 0.24) {
  if (alpha <= 0.02 || rx < 2) return;
  for (const [f, a] of POOL_RINGS) b.ellipse('rgb(255,140,52)', alpha * a, x, y, rx * f, rx * f * sy, 'lighter');
}

// ---- Main-canvas sprite draws -----------------------------------------------------------------
// Note (measured, Round 2): compositing a per-frame offscreen canvas forces Chrome to sync the
// GPU pipeline (4-6 ms in busy headless frames, ~30 ms behind the cached title layer), so all FX
// sprites go straight onto the main canvas under the fxBudget, with soft vector fallbacks.

/**
 * Soft smoke sprite on the main canvas (no budget check: callers spend first). The variant picks
 * silhouette, aspect and a small tilt; tilt rotates the puff (e.g. to aim a fire-lit underside at
 * a burst).
 */
export function smokeSprite(ctx: CanvasRenderingContext2D, color: string, variant: number, x: number, y: number, r: number, alpha: number, fireLit = false, tilt = 0) {
  if (alpha <= 0.008 || r < 0.5) return;
  const asp = puffAspect(variant), img = fireLit ? getFireLitSmoke(color, variant) : getSmokeSprite(color, variant);
  ctx.globalAlpha = Math.min(1, alpha);
  if (Math.abs(tilt) < 0.06) { ctx.drawImage(img, x - r * asp, y - r / asp, r * 2 * asp, (r * 2) / asp); return; }
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  ctx.drawImage(img, -r * asp, -r / asp, r * 2 * asp, (r * 2) / asp);
  ctx.restore();
}

// ---- Union-fill batcher ----------------------------------------------------------------------
// Chrome's 2D recorder flushes once a frame records too many draw ops (each drawImage weighs about
// five fills), but a fill's path size is free. So FX geometry is accumulated into one Path2D per
// style/opacity/composite key and drawn with a single fill or stroke per key, in insertion order.
interface VBatch { path: Path2D; style: string; alpha: number; op: GlobalCompositeOperation; lw: number; }
export class FillBatch {
  // op -> line width -> style -> paths by alpha level (nested maps: no per-call key strings).
  private groups = new Map<GlobalCompositeOperation, Map<number, Map<string, Array<VBatch | undefined>>>>();
  private order: VBatch[] = [];
  /** Path for (style, alpha quantised to eighths, composite op, line width: 0 = fill). */
  path(style: string, alpha: number, op: GlobalCompositeOperation = 'source-over', lw = 0): Path2D {
    const lvl = alpha >= 1 ? 8 : alpha <= 0 ? 0 : Math.round(alpha * 8);
    let byLw = this.groups.get(op);
    if (!byLw) { byLw = new Map(); this.groups.set(op, byLw); }
    let byStyle = byLw.get(lw);
    if (!byStyle) { byStyle = new Map(); byLw.set(lw, byStyle); }
    let grp = byStyle.get(style);
    if (!grp) { grp = new Array<VBatch | undefined>(9); byStyle.set(style, grp); }
    let b = grp[lvl];
    if (!b) { b = { path: new Path2D(), style, alpha: lvl / 8, op, lw }; grp[lvl] = b; this.order.push(b); }
    return b.path;
  }
  ellipse(style: string, alpha: number, x: number, y: number, rx: number, ry: number, op: GlobalCompositeOperation = 'source-over') {
    if (alpha < 0.05 || rx < 0.2 || ry < 0.2) return;
    const p = this.path(style, alpha, op);
    p.moveTo(x + rx, y); p.ellipse(x, y, rx, ry, 0, 0, TAU);
  }
  circle(style: string, alpha: number, x: number, y: number, r: number, op: GlobalCompositeOperation = 'source-over') {
    if (alpha < 0.05 || r < 0.2) return;
    const p = this.path(style, alpha, op);
    p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU);
  }
  get size() { return this.order.length; }
  flush(ctx: CanvasRenderingContext2D) {
    // Context state setters parse their values (colour strings especially), so only set what changes.
    let op: GlobalCompositeOperation | '' = '', al = -1, fs = '', ss = '', lw = -1;
    for (const b of this.order) {
      if (b.alpha <= 0) continue;
      if (b.op !== op) { ctx.globalCompositeOperation = op = b.op; }
      if (b.alpha !== al) { ctx.globalAlpha = al = b.alpha; }
      if (b.lw) {
        if (b.style !== ss) { ctx.strokeStyle = ss = b.style; }
        if (b.lw !== lw) { ctx.lineWidth = lw = b.lw; }
        ctx.stroke(b.path);
      } else {
        if (b.style !== fs) { ctx.fillStyle = fs = b.style; }
        ctx.fill(b.path);
      }
    }
    for (const byLw of this.groups.values()) for (const byStyle of byLw.values()) for (const grp of byStyle.values()) grp.fill(undefined);
    this.order.length = 0;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
}
const GLOW_BANDS: ReadonlyArray<readonly [number, number]> = [[1, 0.07], [0.64, 0.16], [0.36, 0.45]];
/** Additive glow as three soft bands queued into a batch (no sprite, no per-glow fill). */
export function glowInto(b: FillBatch, kind: GlowKind, x: number, y: number, r: number, alpha: number, sy = 1) {
  if (alpha <= 0.02 || r < 0.5) return;
  const col = GLOW_CSS[kind];
  for (const [f, a] of GLOW_BANDS) { if (sy === 1) b.circle(col, alpha * a, x, y, r * f, 'lighter'); else b.ellipse(col, alpha * a, x, y, r * f, r * f * sy, 'lighter'); }
}

// Lobe layouts for vector smoke (unit offsets/radii): a lumpy cauliflower cluster, varied by seed.
const PUFF_LOBES: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[-0.34, 0.12, 0.5], [0.22, 0.08, 0.56], [-0.02, -0.3, 0.46], [0.46, -0.18, 0.32]],
  [[-0.4, 0.02, 0.42], [0.08, 0.14, 0.58], [0.3, -0.26, 0.44], [-0.18, -0.32, 0.34]],
  [[-0.26, -0.06, 0.52], [0.3, 0.1, 0.48], [0.14, -0.34, 0.38], [-0.5, 0.2, 0.3]],
  [[0.02, 0.06, 0.6], [-0.42, -0.1, 0.36], [0.4, -0.06, 0.4], [-0.06, -0.38, 0.34]]
];
/**
 * Soft cel-shaded vector smoke puff queued into a batch: a lumpy cluster of lobes with a faint
 * halo, a darker underside and lit caps on top (or a fire glow underneath), no outline. Puffs
 * sharing a batch merge into one billow.
 */
export function puffInto(b: FillBatch, color: string, x: number, y: number, r: number, alpha: number, seed: number, fireLit = false, density = 1, soft = false) {
  if (alpha <= 0.05 || r < 0.6) return;
  if (soft && r >= 6) { softPuffInto(b, color, x, y, r, alpha, seed, fireLit, density); return; }
  // Opacity snaps to sixths so a busy frame's puffs share a handful of union fills per tone.
  // (density > 1 thickens the lobes: blast smoke that must read black, not as a tinted haze.)
  const t = toneOf(color), tc = toneColors(t), al = Math.max(1 / 6, Math.min(1, Math.round(alpha * 6) / 6)), dense = (t < 4 ? 1.22 : 1) * density;
  if (r < 6) { b.circle(tc.body, al * 0.55, x, y, r * 0.9); return; }
  const lay = PUFF_LOBES[Math.floor(hash01(seed * 0.37) * 4)]!, flip = hash01(seed * 1.91) < 0.5 ? -1 : 1;
  const sq = 0.86 + 0.2 * hash01(seed * 2.7);
  // LOD: faint or small puffs (most of a busy frame) keep their lumpy silhouette with two lobes and
  // a heart, but skip the lit caps and the shadow pass.
  const lod = al < 0.26 || r < 9, n = lod ? 2 : r >= 12 ? 4 : 3;
  // Lumpy outer body, a denser heart, one soft shadow underneath and light on the top lobes.
  // Dark smoke is denser, so black plumes keep their weight under the golden relief grade.
  const outer = b.path(tc.body, Math.min(1, al * 0.5 * dense)), lit = lod ? null : b.path(fireLit ? tc.fire : tc.lit, al * (fireLit ? 0.55 : 0.34));
  for (let i = 0; i < n; i++) {
    const [ox, oy, rr] = lay[i]!, lx = x + ox * r * flip, ly = y + oy * r * sq, lr = rr * r * (lod ? 1.18 : 1.06);
    outer.moveTo(lx + lr, ly); outer.arc(lx, ly, lr, 0, TAU);
    if (lit && !fireLit && oy < -0.1) { const cx = lx + lr * 0.28, cy = ly - lr * 0.36, cr = lr * 0.38; lit.moveTo(cx + cr, cy); lit.arc(cx, cy, cr, 0, TAU); }
  }
  b.circle(tc.body, Math.min(1, al * 0.42 * density), x, y + r * 0.04, r * 0.5);
  if (lod) return;
  if (fireLit) b.ellipse(tc.fire, al * 0.55, x, y + r * 0.34, r * 0.56, r * 0.28);
  else b.ellipse(tc.core, al * 0.26, x - r * 0.06 * flip, y + r * 0.3, r * 0.62, r * 0.32);
}
/**
 * Vector stand-in for a volumetric smoke sprite (the puffs a frame's sprite budget cannot pay for):
 * two nested, offset lumpy lobe clusters (a faint wide skirt, a denser lumpy body pulled toward the
 * lit top) with a darker underside crescent, and no centred heart disc, so a crowd of them reads as
 * soft billows rather than stacked translucent discs.
 */
function softPuffInto(b: FillBatch, color: string, x: number, y: number, r: number, alpha: number, seed: number, fireLit: boolean, density: number) {
  const t = toneOf(color), tc = toneColors(t), al = Math.max(1 / 6, Math.min(1, Math.round(alpha * 6) / 6)), dense = (t < 4 ? 1.2 : 1) * density;
  const lay = PUFF_LOBES[Math.floor(hash01(seed * 0.37) * 4)]!, flip = hash01(seed * 1.91) < 0.5 ? -1 : 1, sq = 0.84 + 0.2 * hash01(seed * 2.7);
  const skirt = b.path(tc.body, Math.min(1, al * 0.3 * dense)), body = b.path(tc.body, Math.min(1, al * 0.42 * dense));
  const top = b.path(fireLit ? tc.fire : tc.lit, al * (fireLit ? 0.4 : 0.22)), under = b.path(tc.core, Math.min(1, al * 0.3 * dense));
  for (let i = 0; i < 4; i++) {
    const [ox, oy, rr] = lay[i]!, lx = x + ox * r * flip, ly = y + oy * r * sq;
    let lr = rr * r * 1.12; skirt.moveTo(lx + lr, ly); skirt.arc(lx, ly, lr, 0, TAU);
    // the body lobes are smaller and pulled up and inward: the lumps, not a disc
    const bx = lerp(lx, x, 0.25), by = lerp(ly, y, 0.25) - r * 0.06; lr = rr * r * 0.72;
    body.moveTo(bx + lr, by); body.arc(bx, by, lr, 0, TAU);
    if (oy < -0.1) { const cx = bx + lr * 0.25, cy = by - lr * 0.4, cr = lr * 0.42; top.moveTo(cx + cr, cy); top.arc(cx, cy, cr, 0, TAU); }
  }
  under.moveTo(x + r * 0.6, y + r * 0.3); under.ellipse(x - r * 0.05 * flip, y + r * 0.3, r * 0.6, r * 0.24, 0, 0, Math.PI);
}
/**
 * Vector fireball queued into a batch (same palette as the sprites), with internal structure:
 * sooty smoke lobes wrapping the upper rim (more as it cools), 3-4 fire layers whose lobes are
 * pulled toward an off-centre hot spot (deep-red rim, orange body, yellow heart, white core while
 * hot), and dark soot creases inside a cooling ball. The lobe layout is rotated per variant, so
 * a carpet of blasts never stamps the same disc twice.
 */
export function fireballInto(b: FillBatch, x: number, y: number, F: number, heat: number, variant: number, alpha = 1, maxLayers = 4) {
  if (F < 0.5 || alpha <= 0.05) return;
  const h = clamp(heat, 0, 3), i = Math.floor(h), f = h - i;
  // Charred: the ball has burnt out into a fire-lit billow of black smoke (no dark bullseye).
  if (h > 2.4) { puffInto(b, 'rgb(50,43,38)', x, y, F * 1.05, Math.min(1, alpha) * 0.92, variant * 1.7, h < 2.8); return; }
  const cols = FB_FALLBACK[f > 0.5 && i < 3 ? i + 1 : i]!;
  const al = Math.min(1, alpha), lay = PUFF_LOBES[Math.floor(hash01(variant * 0.53) * 4)]!, flip = hash01(variant * 1.3) < 0.5 ? -1 : 1;
  const ro = (hash01(variant * 4.1) - 0.5) * 1.1, rc = Math.cos(ro), rs = Math.sin(ro);
  const sq = 0.84 + 0.24 * hash01(variant * 5.3); // per-ball squash: some tall, some wide
  const lobe = (ox: number, oy: number): [number, number] => { const u = ox * flip, v = oy; return [x + (u * rc - v * rs) * F, y + (u * rs + v * rc) * F * sq]; };
  // Smoke wrap: charcoal lobes rolling over the top rim (the fire boils out of them).
  if (F >= 9 && maxLayers > 2) {
    const n = h > 1.2 ? 3 : 2, sm = b.path(h > 1.6 ? 'rgb(40,33,30)' : 'rgb(66,44,32)', al * (0.5 + 0.3 * Math.min(1, h / 2)));
    for (let j = 0; j < n; j++) {
      const ang = -Math.PI / 2 + (j - (n - 1) / 2) * 1.05 + (hash01(variant * 3.3 + j) - 0.5) * 0.5;
      const d = 0.6 + 0.12 * hash01(variant * 7.1 + j), lr = F * (0.34 + 0.14 * hash01(variant * 9.7 + j)) * (0.85 + 0.25 * Math.min(1, h / 2));
      const [lx, ly] = lobe(Math.cos(ang) * d * 1.05, Math.sin(ang) * d);
      sm.moveTo(lx + lr, ly); sm.arc(lx, ly, lr, 0, TAU);
    }
  }
  // Hot spot sits high and off-centre; inner layers are pulled toward it, so the heat gradient
  // runs across the ball (no per-lobe bullseye rings).
  const hx = x + F * 0.18 * flip * (hash01(variant * 2.9) - 0.3), hy = y - F * 0.22;
  const layers = Math.min(maxLayers, F < 14 ? 2 : h > 2.2 ? 3 : 4);
  for (let L = 0; L < layers; L++) {
    const p = b.path(cols[L]!, al * (L ? 1 : 0.92)), sc = [1.12, 0.84, 0.6, 0.34][L]!, pull = [0, 0.35, 0.6, 0.85][L]!;
    const nl = L >= 2 ? 2 : L === 0 ? 4 : 3;
    for (let j = 0; j < nl; j++) {
      const [ox, oy, rr] = lay[(j + L) % 4]!, lr = rr * F * sc * (L >= 2 ? 1.25 : 1) * (0.9 + 0.2 * hash01(variant * 1.7 + j + L * 5));
      const [bx, by] = lobe(ox, oy);
      const lx = lerp(bx, hx, pull), ly = lerp(by, hy, pull);
      p.moveTo(lx + lr, ly); p.arc(lx, ly, lr, 0, TAU);
    }
  }
  // Soot creases inside a cooling ball break up the flat body.
  if (h > 1.1 && F >= 12 && maxLayers > 2) {
    const cr = b.path('rgb(70,26,14)', al * 0.42 * Math.min(1, (h - 1.1) * 1.5));
    for (let j = 0; j < 2; j++) {
      const [cx, cy] = lobe((hash01(variant * 6.1 + j) - 0.5) * 0.9, 0.15 + 0.25 * hash01(variant * 8.3 + j));
      const r = F * (0.16 + 0.08 * hash01(variant * 2.2 + j));
      cr.moveTo(cx + r, cy); cr.ellipse(cx, cy, r, r * 0.6, ro, 0, TAU);
    }
  }
}

export interface ToneColors { body: string; core: string; lit: string; fire: string; }
const toneColorCache: ToneColors[] = [];
/** Fill colours for vector smoke in a tone family: body, dark core, sky-lit cap, fire-lit cap. */
export function toneColors(t: number): ToneColors {
  let c = toneColorCache[t];
  if (c) return c;
  const [r, g, b] = TONES[t]!, lum = r * 0.3 + g * 0.59 + b * 0.11, dark = lum < 110;
  const k = dark ? 0.62 : 0.74, lk = dark ? 0.3 : lum < 170 ? 0.3 : 0.36;
  c = {
    body: rgbStr(r, g, b), core: rgbStr(r * k, g * k, b * k),
    lit: rgbStr(lerp(r, 255, lk), lerp(g, 238, lk), lerp(b, 212, lk)), fire: rgbStr(lerp(r, 255, 0.5), lerp(g, 132, 0.5), lerp(b, 52, 0.5))
  };
  toneColorCache[t] = c;
  return c;
}

// ---- Glow sprites, FX budget -----------------------------------------------------------------
export type GlowKind = 'warm' | 'hot' | 'cyan' | 'red' | 'lav' | 'gold' | 'ember' | 'white';
const GLOW_RGB: Record<GlowKind, readonly [number, number, number]> = {
  warm: [255, 140, 52], hot: [255, 236, 190], cyan: [120, 228, 245], red: [255, 64, 36], lav: [190, 176, 255], gold: [255, 204, 112], ember: [255, 104, 28], white: [255, 255, 255]
};
const GLOW_CSS = Object.fromEntries(Object.entries(GLOW_RGB).map(([k, [r, g, b]]) => [k, `rgb(${r},${g},${b})`])) as Record<GlowKind, string>;
/** Soft additive glow sprite (draw with globalCompositeOperation = 'lighter'). */
export function getGlow(kind: GlowKind): HTMLCanvasElement {
  const key = `glow:${kind}`;
  let c = puffCache.get(key);
  if (c) return c;
  const S = 64, made = makeCanvas(S, S); c = made.c;
  if (made.x) {
    const [r, g, b] = GLOW_RGB[kind];
    const gr = made.x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, rgbStr(r, g, b, 1)); gr.addColorStop(0.18, rgbStr(r, g, b, 0.72));
    gr.addColorStop(0.45, rgbStr(r, g, b, 0.26)); gr.addColorStop(0.72, rgbStr(r, g, b, 0.08)); gr.addColorStop(1, rgbStr(r, g, b, 0));
    made.x.fillStyle = gr; made.x.fillRect(0, 0, S, S);
  }
  puffCache.set(key, c);
  return c;
}
/**
 * Blast flash starburst (draw additive, rotated per blast): a white-hot soft core inside a warm
 * halo with six thin tapering rays. Everything fades to zero well inside the canvas, so a drawn
 * flash never shows an edge; the bright core is ~40% of the drawn size.
 */
export function getFlash(): HTMLCanvasElement {
  const key = 'flash:star';
  let c = puffCache.get(key);
  if (c) return c;
  const S = 64, made = makeCanvas(S, S); c = made.c;
  const x = made.x;
  if (x) {
    const h = S / 2;
    // Rays first (under the core), each a thin wedge filled with a centre-out fade.
    const rays = x.createRadialGradient(h, h, 0, h, h, h * 0.96);
    rays.addColorStop(0, 'rgba(255,250,232,0.9)'); rays.addColorStop(0.45, 'rgba(255,222,160,0.42)'); rays.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = rays;
    x.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + (i % 2 ? 0.18 : 0), len = h * (i % 2 ? 0.7 : 0.96), w = i % 2 ? 1.6 : 2.4;
      const ca = Math.cos(a), sa = Math.sin(a);
      x.moveTo(h - sa * w, h + ca * w); x.lineTo(h + ca * len, h + sa * len); x.lineTo(h + sa * w, h - ca * w); x.closePath();
    }
    x.fill();
    const core = x.createRadialGradient(h, h, 0, h, h, h * 0.62);
    core.addColorStop(0, 'rgba(255,255,255,1)'); core.addColorStop(0.22, 'rgba(255,253,240,0.95)'); core.addColorStop(0.5, 'rgba(255,226,160,0.42)');
    core.addColorStop(0.78, 'rgba(255,170,80,0.12)'); core.addColorStop(1, 'rgba(255,150,60,0)');
    x.fillStyle = core; x.fillRect(0, 0, S, S);
  }
  puffCache.set(key, c);
  return c;
}

/**
 * Per-frame sprite budget. Headless Chrome defers 2D raster and pays a huge flush once a frame
 * records more than ~180 image draws, so every FX sprite draw on the main canvas spends from a
 * category budget and falls back to cheap vector fills once it is exhausted. Reset by
 * drawBackdrop each frame.
 */
export const fxBudget = { decal: 0, proj: 0, expl: 0, part: 0, pit: 0, glow: 0, fire: 0, flame: 0, pool: 0, none: 0 };
export type BudgetKey = keyof typeof fxBudget;
/** Frame-wide cap on FX sprite draws across all categories (units, plates and HUD come on top). */
let fxTotal = 0;
let prewarmed = false;
export function resetFxBudget(ctx?: CanvasRenderingContext2D) {
  fxBudget.decal = 20; fxBudget.proj = 6; fxBudget.expl = 10; fxBudget.part = 12; fxBudget.pit = 5; fxBudget.glow = 6;
  // Fireball sprites get room for a whole carpet strike: the flat vector stand-in reads as clip art.
  fxBudget.fire = 28; fxBudget.flame = 8; fxBudget.pool = 2;
  fxTotal = 84;
  if (!prewarmed) { prewarmed = true; prewarmFx(ctx); }
}
/** Rebalances the frame budget once the position is lost: the burning ruin is the hero of the frame. */
export function ruinFxBudget() {
  fxBudget.flame = 10; fxBudget.pit = 6; fxBudget.part = 4; fxBudget.decal = 5; fxBudget.glow = 2; fxBudget.fire = 9; fxBudget.expl = 3; fxBudget.pool = 1;
  fxTotal = 40;
}
/** Grants a category (and the frame total) extra sprites (n > 0: the frame has headroom) or takes some back (n < 0: a crowded frame). */
export function extendFxBudget(k: BudgetKey, n: number) { const d = Math.max(-fxBudget[k], Math.round(n)); fxBudget[k] += d; fxTotal = Math.max(0, fxTotal + d); }
export function spend(k: BudgetKey) { if (fxBudget[k] > 0 && fxTotal > 0) { fxBudget[k]--; fxTotal--; return true; } return false; }

/**
 * Bakes every FX sprite up front (first frame / after a context restore) and, given the main
 * context, touches each one with an invisible draw so its upload is paid here, not mid-battle.
 */
export function prewarmFx(ctx?: CanvasRenderingContext2D) {
  if (typeof document === 'undefined') return;
  const t0 = performance.now(), before = new Set(puffCache.keys()), lap = (k: keyof typeof fxBakeStats, t: number) => { fxBakeStats[k] = performance.now() - t; return performance.now(); };
  let t = t0;
  noise(); t = lap('noise', t);
  for (let v = 0; v < FIRE_VARIANTS; v++) for (let f = 0; f < FIRE_FRAMES; f++) getFireFrame(v, f);
  t = lap('fire', t);
  for (let f = 0; f < FLAME_FRAMES * FLAME_VARIANTS; f++) getFlameFrame(f);
  t = lap('flame', t);
  for (let sh = 0; sh < SMOKE_SHAPES; sh++) for (let f = 0; f < SMOKE_FRAMES; f++) smokeField(sh, f);
  t = lap('smokeField', t);
  // Smoke: every shape and frame for the tones blasts, wrecks and the pit use; the rest on first use.
  for (const tn of PREWARM_TONES) for (let sh = 0; sh < SMOKE_SHAPES; sh++) for (let f = 0; f < SMOKE_FRAMES; f++) { smokeFrameTone(tn, sh, f, false); if (tn < 4) smokeFrameTone(tn, sh, f, true); }
  t = lap('smokeTone', t);
  for (let v = 0; v < FIREBALL_VARIANTS; v++) for (let s = 0; s < FIREBALL_STAGES; s++) getFireball(v, s);
  for (const k of Object.keys(GLOW_RGB) as GlowKind[]) getGlow(k);
  getFlash(); getSoot('soot'); getSoot('burn'); getFireLight();
  for (let v = 0; v < COL_VARIANTS; v++) getColumnSprite(SMOKE.black, SMOKE.dark, v);
  t = lap('misc', t);
  fxBakeMs = performance.now() - t0;
  if (ctx) {
    ctx.save(); ctx.globalAlpha = 0.004; ctx.globalCompositeOperation = 'source-over';
    for (const [k, c] of puffCache) if (!before.has(k)) ctx.drawImage(c, 0, 0, 2, 2);
    ctx.restore();
  }
  fxBakeStats.upload = performance.now() - t;
}
/** Breakdown of the last prewarm (ms). */
export const fxBakeStats = { noise: 0, fire: 0, flame: 0, smokeField: 0, smokeTone: 0, misc: 0, upload: 0 };
/** Smoke tone families baked up front (black blast smoke .. grey, sand dust, pale gun smoke). */
const PREWARM_TONES = [0, 1, 2, 3, 4, 6, 8] as const;
/** Time the last prewarmFx() took (ms): the volumetric flipbook bake. */
export let fxBakeMs = 0;

const GLOW_RINGS: ReadonlyArray<readonly [number, number]> = [[1, 0.12], [0.42, 0.75]];
/** Additive glow (caller sets 'lighter'). Big ones use the sprite while the budget lasts, else soft bands; small ones are two discs. */
export function drawGlow(ctx: CanvasRenderingContext2D, kind: GlowKind, x: number, y: number, r: number, alpha: number, sy = 1) {
  if (alpha <= 0.004 || r <= 0.5) return;
  if (r >= 30) {
    // Big glows are always the soft sprite (a handful per frame): banded discs show hard edges.
    spend('glow');
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(getGlow(kind), x - r, y - r * sy, r * 2, r * 2 * sy);
    return;
  }
  const [cr, cg, cb] = GLOW_RGB[kind];
  ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
  for (const [f, a] of GLOW_RINGS) {
    ctx.globalAlpha = Math.min(1, alpha * a);
    ctx.beginPath(); ctx.ellipse(x, y, r * f, r * f * sy, 0, 0, TAU); ctx.fill();
  }
}

const celCols = new Map<string, readonly [string, string]>();
/** Body + lit-cap fill colours for a cel smoke tone (cached). */
export function celColors(color: string): readonly [string, string] {
  const pc = parseColor(color);
  let cols = celCols.get(pc.key);
  if (!cols) {
    const lum = pc.r * 0.3 + pc.g * 0.59 + pc.b * 0.11, k = lum < 90 ? 0.2 : lum < 150 ? 0.24 : 0.14;
    cols = [rgbStr(pc.r * 0.92, pc.g * 0.92, pc.b * 0.92), rgbStr(lerp(pc.r, 255, k), lerp(pc.g, 238, k), lerp(pc.b, 214, k))];
    celCols.set(pc.key, cols);
  }
  return cols;
}

const oneBatch = new FillBatch();
/** Cheap soft puff (vector, no outline): a lumpy cel-shaded cluster drawn immediately. */
export function celPuff(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, alpha: number, seed: number) {
  if (alpha <= 0.01 || r <= 0.4) return;
  puffInto(oneBatch, color, x, y, r, alpha, seed, false, 1, true);
  oneBatch.flush(ctx);
}

/** Soft smoke sprite while the category budget lasts, otherwise a cheap soft puff. */
export function smokePuff(ctx: CanvasRenderingContext2D, budget: BudgetKey, color: string, variant: number, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.01 || r <= 0.4) return;
  if (spend(budget)) smokeSprite(ctx, color, variant, x, y, r, alpha);
  else celPuff(ctx, color, x, y, r * 0.95, alpha, variant * 1.37);
}

/**
 * Soft soot stain sprite: 'soot' is a brown-black burn, 'burn' a warm scorched brown. Radial,
 * densest in the middle and feathered to nothing at the rim, so marks blend into the sand.
 */
export function getSoot(tone: 'soot' | 'burn'): HTMLCanvasElement {
  const key = `soot:${tone}`;
  let c = puffCache.get(key);
  if (c) return c;
  const S = 64, made = makeCanvas(S, S); c = made.c;
  if (made.x) {
    const gr = made.x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    if (tone === 'soot') {
      gr.addColorStop(0, 'rgba(30,19,12,0.9)'); gr.addColorStop(0.35, 'rgba(38,25,16,0.66)'); gr.addColorStop(0.7, 'rgba(56,37,24,0.24)'); gr.addColorStop(1, 'rgba(70,46,30,0)');
    } else {
      gr.addColorStop(0, 'rgba(72,44,26,0.75)'); gr.addColorStop(0.45, 'rgba(96,62,38,0.42)'); gr.addColorStop(0.8, 'rgba(120,82,52,0.12)'); gr.addColorStop(1, 'rgba(130,90,58,0)');
    }
    made.x.fillStyle = gr; made.x.fillRect(0, 0, S, S);
  }
  puffCache.set(key, c);
  return c;
}
/** Soft soot stain (one feathered sprite: no hard-edged rings). */
export function sootStain(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha: number, tone: 'soot' | 'burn' = 'soot') {
  if (alpha <= 0.01 || rx < 0.5 || ry < 0.3) return;
  const a = ctx.globalAlpha;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(getSoot(tone), x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = a;
}
/** Soft soot halo (a feathered sprite stain; kept for callers of the old stacked-ellipse halo). */
export function sootHalo(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha: number) {
  sootStain(ctx, x, y, rx, ry, alpha * 0.62, 'soot');
}

export interface SmokeColumnOpts {
  height: number; width: number; count: number; color: string; topColor?: string; alpha: number; speed?: number; drift?: number; fireLit?: boolean;
  /** Always the cached plume body with a few young puffs over it (never the full set of rolling puffs). */
  cheap?: boolean;
  /** Out of sprites, draw nothing rather than vector stand-ins (short-lived plumes). */
  optional?: boolean;
}
/**
 * Cached smoke plume (the cheap column, one sprite): volumetric flipbook puffs composited from a
 * narrow, dense, dark root to a wide, wispy, lighter crown, each rotated, mirrored and further along
 * its flipbook the higher it sits. Drawn skewed downwind at draw time.
 */
const COL_W = 96, COL_H = 288, COL_VARIANTS = 6;
export function getColumnSprite(color: string, topColor: string, variant: number): HTMLCanvasElement {
  const v = ((Math.floor(variant) % COL_VARIANTS) + COL_VARIANTS) % COL_VARIANTS;
  const t0 = toneOf(color), t1 = toneOf(topColor);
  const key = `col2:${t0}:${t1}:${v}`;
  let c = puffCache.get(key);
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
  puffCache.set(key, c);
  return c;
}

const colBatch = new FillBatch();
/**
 * Rising, rolling smoke column. Volumetric flipbook puffs are born small, dense and dark at the
 * source (underlit by fire when `fireLit`), then swell, roll (each turns as it climbs), drift
 * downwind and play on through their flipbook into thin wisps, mirrored and varied per puff, and
 * overlapping enough to read as one billowing plume. When the `budget` cannot pay for every puff
 * the column is one cached plume sprite with a couple of rising puffs over it.
 */
export function drawSmokeColumn(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, o: SmokeColumnOpts, budget: BudgetKey = 'decal') {
  if (o.alpha <= 0.01) return;
  const speed = o.speed ?? 0.28, drift = o.drift ?? 0.35, top = o.topColor ?? o.color;
  const n = clamp(Math.round(o.height / (o.width * 1.6)), 4, 6);
  const full = !o.cheap && budget !== 'none' && fxBudget[budget] >= n && fxTotal >= n;
  if (!full && o.optional && (budget === 'none' || fxBudget[budget] < 3 || fxTotal < 3)) return;
  const body = !full && spend(budget);
  if (body) {
    // Cheap column: the cached plume, skewed downwind with a slow sway.
    const hv = hash01(seed * 3.71 + 0.3), wk = 0.8 + 0.22 * hash01(seed * 5.27 + 0.9), hk = 0.84 + 0.18 * hash01(seed * 8.13 + 0.5);
    const w = o.width * 4.8 * wk, h = o.height * 1.1 * hk, sway = Math.sin(clock * 0.9 + seed * 5) * 0.05;
    const lean = drift * (0.38 + 0.4 * hash01(seed * 2.39 + 0.1));
    ctx.save();
    ctx.translate(x, y + h * (16 / COL_H));
    ctx.transform(1, 0, -(lean + sway), 1, 0, 0);
    if (hv < 0.5) ctx.scale(-1, 1);
    ctx.globalAlpha = Math.min(1, o.alpha);
    ctx.drawImage(getColumnSprite(o.color, top, Math.floor(seed * 7 + hv * 11)), -w / 2, -h, w, h);
    ctx.restore();
  }
  const base = fract(clock * speed + seed * 0.137), dir = hash01(seed * 1.7) < 0.5 ? -1 : 1;
  const j0 = (Math.ceil((1 - base) * n) - 1 + n) % n; // index with the oldest (highest) puff: drawn first
  for (let m = 0; m < n; m++) {
    const j = (j0 - m + n) % n, t = fract(base + j / n);
    if (body && t > 0.4) continue; // over the cached plume only the young low puffs carry the motion
    const hj = hash01(seed * 7 + j * 3.3), hk = hash01(seed * 3 + j * 5.9), rise = t * o.height;
    const sway = (Math.sin(t * 4.6 + seed * 3 + j * 1.7) * 0.24 + (hj - 0.5) * 0.6) * o.width * (0.3 + t * 1.1);
    const px = x + drift * rise * (0.25 + t * 0.45) + sway, py = y - rise;
    const r = o.width * (1.7 + t * 2.2) * (0.84 + 0.32 * hk);
    const a = o.alpha * smoothstep(0, 0.09, t) * (1 - smoothstep(0.55, 1, t)) * (full ? 1 : 0.8);
    if (a <= 0.03) continue;
    const col = hk < 0.62 ? o.color : top, lit = !!o.fireLit && t < 0.25;
    if (spend(budget)) drawSmokeFrame(ctx, col, j + Math.floor(seed * 13), 0.04 + t * 0.62, px, py, r, a, (hj - 0.5) * 2.6 + t * 1.5 * dir, lit, j & 1 ? -1 : 1);
    // (Out of sprites: a column with a cached body skips the puff; a bare one keeps a faint vector puff.)
    else if (!body && !o.optional) puffInto(colBatch, col, px, py, r * 0.85, a * 0.6, seed * 3 + j, lit, 1, true);
  }
  colBatch.flush(ctx);
  ctx.globalAlpha = 1;
  if (o.fireLit) softHalo(ctx, x, y - o.width * 0.6, o.width * 2.2, o.width * 2.6, 0.7 * o.alpha);
}

const darkCache = new Map<string, string>();
/** Darkened variant of a smoke colour (cached), e.g. to turn warm-grey blast smoke into black smoke. */
export function darkenColor(col: string, k: number): string {
  const key = col + '|' + k;
  let d = darkCache.get(key);
  if (d) return d;
  const p = parseColor(col);
  d = `rgba(${Math.round(p.r * k)},${Math.round(p.g * k)},${Math.round(p.b * k)},${p.a})`;
  if (darkCache.size < 256) darkCache.set(key, d);
  return d;
}
