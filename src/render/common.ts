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

/**
 * Soft, noisy smoke puff: a cluster of feathered lobes lit from the upper right (or from a fire
 * below), with a darker core, mottled interior and a ragged edge eaten away by soft noise. No
 * outline: the alpha falls to zero well inside the canvas, so puffs merge into billows.
 */
function bakeSmoke(tone: number, variant: number, fireLit: boolean): HTMLCanvasElement {
  const v = ((Math.floor(variant) % SMOKE_VARIANTS) + SMOKE_VARIANTS) % SMOKE_VARIANTS;
  const key = `smk2:${tone}:${v}:${fireLit ? 1 : 0}`;
  let c = puffCache.get(key);
  if (c) return c;
  const S = SMOKE_SIZE, made = makeCanvas(S, S); c = made.c;
  const x = made.x;
  if (x) {
    const [r, g, b] = TONES[tone]!;
    const lum = r * 0.3 + g * 0.59 + b * 0.11, dark = lum < 110;
    const shK = dark ? 0.56 : lum < 170 ? 0.64 : 0.74;
    const sh = [r * shK, g * shK, b * shK * 0.97] as const;
    const litC = fireLit ? [255, 142, 58] : [255, 238, 212];
    const litK = fireLit ? (dark ? 0.5 : 0.46) : dark ? 0.36 : lum < 170 ? 0.38 : 0.42;
    const lit = [lerp(r, litC[0]!, litK), lerp(g, litC[1]!, litK), lerp(b, litC[2]!, litK)] as const;
    const shape = v % 4, mirror = v >= 4;
    const rnd = rng(311 + shape * 97);
    const cx = S / 2, cy = S / 2 + S * 0.02;
    const lobes: Array<{ x: number; y: number; r: number }> = [];
    const n = 6 + shape;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.9, d = S * (0.1 + rnd() * 0.12);
      lobes.push({ x: cx + Math.cos(a) * d * 1.2, y: cy + Math.sin(a) * d * 0.82, r: S * (0.1 + rnd() * 0.09) });
    }
    for (let i = 0; i < 4; i++) {
      const a = rnd() * TAU, d = S * (0.23 + rnd() * 0.06);
      lobes.push({ x: cx + Math.cos(a) * d * 1.1, y: cy + Math.sin(a) * d * 0.72, r: S * (0.045 + rnd() * 0.035) });
    }
    lobes.push({ x: cx - S * 0.03, y: cy + S * 0.03, r: S * 0.2 });
    lobes.push({ x: cx + S * 0.06, y: cy - S * 0.1, r: S * 0.15 });
    if (mirror) for (const l of lobes) l.x = S - l.x;
    lobes.sort((p, q) => q.y - p.y); // lower lobes first, upper lobes billow over them
    for (const l of lobes) {
      const gr = x.createRadialGradient(l.x + l.r * 0.38, l.y - l.r * 0.42, l.r * 0.04, l.x, l.y, l.r);
      gr.addColorStop(0, rgbStr(lit[0], lit[1], lit[2]));
      gr.addColorStop(0.4, rgbStr(r, g, b));
      gr.addColorStop(0.74, rgbStr(sh[0], sh[1], sh[2], 0.92));
      gr.addColorStop(1, rgbStr(sh[0], sh[1], sh[2], 0));
      x.fillStyle = gr; x.beginPath(); x.arc(l.x, l.y, l.r, 0, TAU); x.fill();
    }
    x.globalCompositeOperation = 'source-atop';
    // Dense dark core low in the puff, and mottling so no two areas read flat.
    const cxo = mirror ? S * 0.56 : S * 0.44;
    const core = x.createRadialGradient(cxo, S * 0.62, 0, cxo, S * 0.62, S * 0.32);
    core.addColorStop(0, rgbStr(sh[0] * 0.72, sh[1] * 0.72, sh[2] * 0.72, 0.6)); core.addColorStop(1, rgbStr(sh[0], sh[1], sh[2], 0));
    x.fillStyle = core; x.fillRect(0, 0, S, S);
    if (fireLit) {
      const ul = x.createRadialGradient(S * 0.5, S * 0.9, 0, S * 0.5, S * 0.9, S * 0.46);
      ul.addColorStop(0, 'rgba(255,128,44,0.6)'); ul.addColorStop(1, 'rgba(255,96,30,0)');
      x.fillStyle = ul; x.fillRect(0, 0, S, S);
    }
    for (let i = 0; i < 8; i++) {
      const a = rnd() * TAU, d = S * rnd() * 0.26, rr = S * (0.05 + rnd() * 0.07);
      const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.8, up = py < cy;
      const m = x.createRadialGradient(px, py, 0, px, py, rr);
      const col = up ? lit : sh;
      m.addColorStop(0, rgbStr(col[0], col[1], col[2], up ? 0.3 : 0.34)); m.addColorStop(1, rgbStr(col[0], col[1], col[2], 0));
      x.fillStyle = m; x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    // Ragged edge: soft noise eats into the rim so silhouettes are wispy, not circular.
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 44; i++) {
      const a = rnd() * TAU, d = S * (0.26 + rnd() * 0.2), rr = S * (0.025 + rnd() * 0.05);
      const px = cx + Math.cos(a) * d * 1.1, py = cy + Math.sin(a) * d * 0.84;
      const m = x.createRadialGradient(px, py, 0, px, py, rr);
      m.addColorStop(0, `rgba(0,0,0,${(0.55 + 0.45 * rnd()).toFixed(2)})`); m.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = m; x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    x.globalCompositeOperation = 'destination-in';
    const fm = x.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5);
    fm.addColorStop(0, '#000'); fm.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = fm; x.fillRect(0, 0, S, S);
    x.globalCompositeOperation = 'source-over';
  }
  puffCache.set(key, c);
  return c;
}
/** Soft smoke puff sprite (opaque core; callers set globalAlpha). variant 0..7 picks the silhouette. */
export function getSmokeSprite(color: string, variant: number): HTMLCanvasElement { return bakeSmoke(toneOf(color), variant, false); }
/** Same puff underlit orange by a fire below it (fireball char, smoke right above flames). */
export function getFireLitSmoke(color: string, variant: number): HTMLCanvasElement { return bakeSmoke(toneOf(color), variant, true); }
/** Per-variant aspect ratio so stamped puffs never repeat exactly. */
export const puffAspect = (variant: number) => 0.86 + 0.34 * hash01(Math.floor(variant) * 3.71 + 0.5);

// ---- Fireballs -----------------------------------------------------------------------------
// One opaque, lumpy fireball per sprite: the union of the lobes is filled with a single radial heat
// ramp centred on an off-centre hot spot (white-hot core -> yellow -> orange -> deep red edge),
// inside a crisp dark-red rim, with billow crescents (shadowed lobe undersides, lit lobe tops) for
// volume and a sooty crown that grows as it cools. Fully opaque inside the silhouette, so a
// fireball occludes whatever is behind it (no ghosting), and no per-lobe bullseyes.
export const FIREBALL_VARIANTS = 8;
/** Heat stages baked per variant (heat 0..3 in steps of 3 / (FIREBALL_STAGES - 1)). */
export const FIREBALL_STAGES = 6;
/** Half-size of a fireball sprite in units of its nominal radius F (the silhouette itself reaches ~F). */
export const FIREBALL_SPAN = 1.16;
const FB_S = 128;
const RAMP_AT = [0, 0.13, 0.28, 0.46, 0.64, 0.82, 1] as const;
/** Key heat ramps (heat 0, 1, 2, 3) sharing RAMP_AT offsets, so intermediate stages lerp cleanly. */
const RAMP_KEYS: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[255, 255, 255], [255, 252, 230], [255, 234, 148], [255, 192, 74], [255, 140, 42], [228, 82, 28], [166, 40, 20]],
  [[255, 246, 210], [255, 229, 142], [255, 196, 88], [255, 160, 54], [240, 106, 32], [194, 60, 24], [126, 30, 18]],
  [[255, 222, 132], [255, 192, 90], [255, 156, 58], [240, 114, 36], [206, 74, 26], [150, 46, 22], [96, 32, 22]],
  [[184, 94, 40], [160, 78, 36], [126, 62, 34], [90, 48, 36], [64, 40, 36], [50, 36, 34], [40, 32, 32]]
];
const RIM_KEYS: ReadonlyArray<readonly [number, number, number]> = [[138, 26, 14], [110, 26, 16], [62, 26, 20], [30, 24, 22]];
function rampAt(h: number, i: number): readonly [number, number, number] {
  const k = clamp(h, 0, 3), j = Math.min(2, Math.floor(k)), f = k - j, a = RAMP_KEYS[j]![i]!, b = RAMP_KEYS[j + 1]![i]!;
  return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
}
function rimAt(h: number): readonly [number, number, number] {
  const k = clamp(h, 0, 3), j = Math.min(2, Math.floor(k)), f = k - j, a = RIM_KEYS[j]!, b = RIM_KEYS[j + 1]!;
  return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
}
/** Lobe layout of a fireball variant (F units, centre 0,0), stable per variant. */
const fbLayouts: Array<Array<{ x: number; y: number; r: number }>> = [];
function fireLobes(v: number) {
  let L = fbLayouts[v];
  if (L) return L;
  const rnd = rng(911 + v * 67);
  // A big core, a ring of overlapping billows, a few small knobs for a ragged rim, and one or two
  // billows boiling out of the top (sometimes off to one side).
  L = [{ x: (rnd() - 0.5) * 0.12, y: 0.04, r: 0.56 + rnd() * 0.06 }];
  const n = 5 + (v % 3), spin = rnd() * TAU, sq = 0.84 + 0.14 * rnd();
  for (let i = 0; i < n; i++) {
    const a = spin + (i / n) * TAU + (rnd() - 0.5) * 0.6, d = 0.32 + rnd() * 0.14;
    L.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * sq, r: Math.min(0.96 - d, 0.34 + rnd() * 0.14) });
  }
  for (let i = 0; i < 4; i++) {
    const a = rnd() * TAU, d = 0.72 + rnd() * 0.1;
    L.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * sq, r: Math.min(0.97 - d, 0.13 + rnd() * 0.07) });
  }
  const tops = 1 + (v % 2), side = rnd() < 0.5 ? -1 : 1;
  for (let i = 0; i < tops; i++) {
    const a = -Math.PI / 2 + side * (0.2 + 0.6 * i) + (rnd() - 0.5) * 0.3, d = 0.5 + rnd() * 0.12;
    L.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: Math.min(0.98 - d, 0.3 + rnd() * 0.08) });
  }
  fbLayouts[v] = L;
  return L;
}
/** Fireball sprite: variant 0..7 picks the silhouette, stage 0..FIREBALL_STAGES-1 the heat (0 white hot .. last charred). */
export function getFireball(variant: number, stage: number): HTMLCanvasElement {
  const v = ((Math.floor(variant) % FIREBALL_VARIANTS) + FIREBALL_VARIANTS) % FIREBALL_VARIANTS;
  const st = clamp(Math.round(stage), 0, FIREBALL_STAGES - 1);
  const key = `fb3:${v}:${st}`;
  let c = puffCache.get(key);
  if (c) return c;
  const S = FB_S, made = makeCanvas(S, S); c = made.c;
  const x = made.x;
  if (x) {
    const h = (st / (FIREBALL_STAGES - 1)) * 3, U = S / (2 * FIREBALL_SPAN), C = S / 2;
    const rnd = rng(523 + v * 37 + st * 3);
    const lobes = fireLobes(v);
    const P = (u: number) => C + u * U;
    const union = (grow: number) => { x.beginPath(); for (const l of lobes) { const r = Math.max(0.5, l.r * U + grow); x.moveTo(P(l.x) + r, P(l.y)); x.arc(P(l.x), P(l.y), r, 0, TAU); } };
    // As it cools the ball sinks into its own smoke: a soft sooty fringe grows round the silhouette
    // (fire wrapped in smoke, never a hard cut-out), drawn first so the fire sits inside it.
    const fringe = smoothstep(1.1, 2.6, h);
    if (fringe > 0.02) {
      for (const l of lobes) {
        const r = l.r * U * (1 + 0.24 * fringe), lx = P(l.x), ly = P(l.y) - l.r * U * 0.08 * fringe;
        const m = x.createRadialGradient(lx, ly, r * 0.55, lx, ly, r);
        m.addColorStop(0, `rgba(46,36,32,${(0.9 * fringe).toFixed(2)})`); m.addColorStop(0.7, `rgba(50,40,36,${(0.6 * fringe).toFixed(2)})`); m.addColorStop(1, 'rgba(54,44,40,0)');
        x.fillStyle = m; x.beginPath(); x.arc(lx, ly, r, 0, TAU); x.fill();
      }
    }
    // Crisp dark-red rim (thinner as the ball cools into smoke), then the body inset inside it, filled with one heat ramp.
    const rim = rimAt(h);
    x.fillStyle = rgbStr(rim[0], rim[1], rim[2]); union(0); x.fill();
    const hx = P((hash01(v * 7.7) - 0.5) * 0.28), hy = P(-0.16 - 0.08 * hash01(v * 3.1));
    const gr = x.createRadialGradient(hx, hy, 0, hx, hy, U * 1.12);
    for (let i = 0; i < RAMP_AT.length; i++) { const col = rampAt(h, i); gr.addColorStop(RAMP_AT[i]!, rgbStr(col[0], col[1], col[2])); }
    x.fillStyle = gr; union(-U * (0.05 - 0.02 * fringe)); x.fill();
    x.globalCompositeOperation = 'source-atop';
    // Billow volume: a soft shadow under each lower billow and soft light on the upper ones, so the
    // ball reads as boiling puffs of fire rather than a flat disc (no hard crescents, no bullseyes).
    const sh = h < 1.6 ? `${Math.round(170 - h * 40)},${Math.round(44 - h * 10)},14` : '60,26,18', shA = h < 1.6 ? 0.24 + h * 0.04 : 0.32;
    const litA = Math.max(0, 0.5 - h * 0.2);
    for (let i = 1; i < lobes.length; i++) {
      const l = lobes[i]!, r = l.r * U, lx = P(l.x), ly = P(l.y);
      if (l.y > -0.2 && r > U * 0.2) {
        const m = x.createRadialGradient(lx, ly + r * 0.62, 0, lx, ly + r * 0.62, r * 0.75);
        m.addColorStop(0, `rgba(${sh},${shA.toFixed(2)})`); m.addColorStop(1, `rgba(${sh},0)`);
        x.fillStyle = m; x.fillRect(lx - r, ly - r * 0.2, r * 2, r * 1.6);
      }
      if (litA > 0.03 && l.y < 0.1 && r > U * 0.2) {
        const px = lx - r * 0.18, py = ly - r * 0.38, m = x.createRadialGradient(px, py, 0, px, py, r * 0.55);
        m.addColorStop(0, `rgba(255,252,232,${litA.toFixed(2)})`); m.addColorStop(1, 'rgba(255,248,220,0)');
        x.fillStyle = m; x.fillRect(px - r * 0.6, py - r * 0.6, r * 1.2, r * 1.2);
      }
    }
    // Hot knots near the core while young; glowing embers deep in the smoke once charred.
    for (let i = 0; i < 3; i++) {
      const px = hx + (rnd() - 0.5) * U * 0.6, py = hy + (rnd() - 0.4) * U * 0.5, r = U * (0.1 + rnd() * 0.08);
      const m = x.createRadialGradient(px, py, 0, px, py, r);
      const core = h < 1.2 ? '255,255,240' : h < 2.4 ? '255,214,120' : '255,126,40', a = h < 1.2 ? 0.8 : h < 2.4 ? 0.55 : 0.5;
      m.addColorStop(0, `rgba(${core},${a})`); m.addColorStop(1, `rgba(${core},0)`);
      x.fillStyle = m; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    x.globalCompositeOperation = 'source-over';
    // Sooty crown rolling over the upper rim as the ball cools: soft fire-lit smoke billows (the
    // shared smoke puffs) that reach past the fire silhouette.
    const soot = smoothstep(0.7, 2.3, h);
    if (soot > 0.02) {
      const n = 2 + Math.round(soot);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.7 + (rnd() - 0.5) * 0.3, d = 0.6 + rnd() * 0.1;
        const r = U * (0.22 + 0.12 * soot + rnd() * 0.05), px = C + Math.cos(a) * d * U * 1.05, py = C + Math.sin(a) * d * U * 0.94;
        x.globalAlpha = Math.min(1, soot * 1.1);
        x.drawImage(bakeSmoke(1, v + i * 3, h < 2.6), px - r * 1.25, py - r * 1.2, r * 2.5, r * 2.4);
      }
      x.globalAlpha = 1;
    }
  }
  puffCache.set(key, c);
  return c;
}
/** Heat (0..3) to the nearest baked fireball stage. */
export const fireStage = (heat: number) => clamp(Math.round((clamp(heat, 0, 3) / 3) * (FIREBALL_STAGES - 1)), 0, FIREBALL_STAGES - 1);
const FB_FALLBACK = [['#A62814', '#FF8C2A', '#FFC04A', '#FFFCE6'], ['#7E1E12', '#F06A20', '#FFA036', '#FFE58E'], ['#4C1E18', '#BE4018', '#E8641E', '#FFB04A'], ['#282020', '#402824', '#5A3024', '#A04E24']] as const;
/**
 * Fireball at (x, y) with radius F. heat runs 0 (white hot) to 3 (charred smoke). Drawn from the
 * cached opaque gradient sprites while the 'fire' budget lasts (unless vectorOnly), else as a lobed
 * vector ball with the same palette.
 */
export function drawFireball(ctx: CanvasRenderingContext2D, x: number, y: number, F: number, heat: number, variant: number, alpha = 1, vectorOnly = false) {
  if (F < 0.5 || alpha <= 0.01) return;
  ctx.globalCompositeOperation = 'source-over';
  if (!vectorOnly && F > 6 && spend('fire')) {
    const s = F * FIREBALL_SPAN;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(getFireball(variant, fireStage(heat)), x - s, y - s, s * 2, s * 2);
    return;
  }
  fbBatch ??= new FillBatch();
  fireballInto(fbBatch, x, y, F, heat, variant, alpha);
  fbBatch.flush(ctx);
}
let fbBatch: FillBatch | null = null;

// ---- Flames ----------------------------------------------------------------------------------
const FLAME_W = 40, FLAME_H = 96, FLAME_FRAMES = 8;
/** One curved, gradient-filled flame tongue (white-yellow base, orange body, red tip), soft edged. */
export function getFlameFrame(frame: number): HTMLCanvasElement {
  const f = ((Math.floor(frame) % FLAME_FRAMES) + FLAME_FRAMES) % FLAME_FRAMES;
  const key = `flame:${f}`;
  let c = puffCache.get(key);
  if (c) return c;
  const tmp = makeCanvas(FLAME_W, FLAME_H), out = makeCanvas(FLAME_W, FLAME_H);
  c = out.c;
  const x = tmp.x;
  if (x && out.x) {
    const ph = (f / FLAME_FRAMES) * TAU;
    const lean = Math.sin(ph) * 5, wob = Math.cos(ph * 2) * 2.6, curl = Math.sin(ph + 1.3) * 3;
    const W = FLAME_W, H = FLAME_H, b = H - 12;
    const tongue = (s: number, tx: number) => {
      // Scaled about the base centre so the inner core shares the outer tongue's base.
      const X = (v: number) => W / 2 + (v - W / 2) * s + tx, Y = (v: number) => b - (b - v) * s;
      x.beginPath();
      x.moveTo(X(6), Y(b - 2));
      x.bezierCurveTo(X(-1), Y(b - 30), X(10 + wob), Y(46), X(13 + lean * 0.6), Y(32));
      x.bezierCurveTo(X(15 + lean), Y(20), X(17 + lean * 1.3 + curl), Y(11), X(21 + lean * 1.7 + curl), Y(2));
      x.bezierCurveTo(X(26 + lean + curl * 0.5), Y(16), X(30 - wob), Y(30), X(28 + lean * 0.5), Y(44));
      x.bezierCurveTo(X(39), Y(58), X(41), Y(b - 18), X(34), Y(b - 2));
      x.quadraticCurveTo(X(20), Y(b + 6), X(6), Y(b - 2));
      x.closePath();
    };
    const gr = x.createLinearGradient(0, b, 0, 0);
    gr.addColorStop(0, '#FFEFA8'); gr.addColorStop(0.16, '#FFCB38'); gr.addColorStop(0.38, '#FF8C1E');
    gr.addColorStop(0.62, '#EE4C16'); gr.addColorStop(0.84, '#A82210'); gr.addColorStop(1, 'rgba(110,18,8,0)');
    // A small side lick on alternate frames breaks the symmetry.
    x.fillStyle = gr;
    tongue(1, 0); x.fill();
    if (f % 2 === 0) { tongue(0.5, (f % 4 === 0 ? -1 : 1) * 9); x.fill(); }
    const core = x.createLinearGradient(0, b, 0, H * 0.3);
    core.addColorStop(0, 'rgba(255,252,226,1)'); core.addColorStop(0.45, 'rgba(255,232,130,0.95)'); core.addColorStop(1, 'rgba(255,200,70,0)');
    x.fillStyle = core; tongue(0.56, lean * 0.2); x.fill();
    // Feather the root so flames rise out of the ground instead of sitting on a flat cut.
    x.globalCompositeOperation = 'destination-in';
    const fe = x.createLinearGradient(0, H, 0, b - 8);
    fe.addColorStop(0, 'rgba(0,0,0,0)'); fe.addColorStop(1, '#000');
    x.fillStyle = fe; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
    if (bakeFilterOK) out.x.filter = 'blur(0.8px)';
    out.x.drawImage(tmp.c, 0, 0);
  }
  puffCache.set(key, c);
  return c;
}

/**
 * Licking fire cluster rooted at (x, by): a main tongue with two side tongues, each a curved
 * gradient flame sprite cycling through flicker frames, over a soft warm glow. Falls back to
 * layered vector tongues once the 'flame' budget is spent. seed decorrelates fires.
 */
export function drawFlame(ctx: CanvasRenderingContext2D, x: number, by: number, w: number, h: number, seed: number, alpha = 1) {
  if (h < 1 || alpha <= 0.01) return;
  const t = clock * 8.5 + seed * 7.3;
  // Compact warm halo (raster cost is area: a tight halo reads as heat; the ground pools light the sand).
  const hr = Math.max(w, h) * 0.52;
  softHalo(ctx, x, by - h * 0.32, hr, hr, alpha);
  let vec = false;
  for (let k = 0; k < 3; k++) {
    const tk = t + k * 2.17;
    const kx = k === 2 ? x : x + (k === 0 ? -0.34 : 0.36) * w;
    const kw = k === 2 ? w : w * (k === 0 ? 0.62 : 0.56);
    const kh = (k === 2 ? h : h * (k === 0 ? 0.64 : 0.52)) * (0.86 + 0.1 * Math.sin(tk * 1.37) + 0.07 * Math.sin(tk * 3.3 + seed));
    if (spend('flame')) {
      const fr = Math.floor(clock * 12 + seed * 5.3 + k * 2.6);
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(getFlameFrame(fr), kx - kw * 0.62, by - kh, kw * 1.24, kh * 1.14);
      continue;
    }
    // Vector fallback: nested curved tongues (red, orange, yellow, white core), batched, no outline.
    vec = true;
    const lean = (Math.sin(tk * 0.83) * 0.3 + Math.sin(tk * 2.1 + 1.3) * 0.14) * kw + kw * 0.1;
    for (const [sc, col] of FLAME_VEC) {
      const ww = kw * sc, hh = kh * (0.35 + 0.65 * sc), ln = lean * sc, p = oneBatch.path(col, alpha);
      p.moveTo(kx - ww * 0.5, by);
      p.bezierCurveTo(kx - ww * 0.7, by - hh * 0.4, kx - ww * 0.1 + ln * 0.3, by - hh * 0.72, kx + ln, by - hh);
      p.bezierCurveTo(kx + ww * 0.2 + ln * 0.5, by - hh * 0.66, kx + ww * 0.62, by - hh * 0.4, kx + ww * 0.5, by);
      p.quadraticCurveTo(kx, by + ww * 0.16, kx - ww * 0.5, by);
      p.closePath();
    }
  }
  if (vec) oneBatch.flush(ctx);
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
export function puffInto(b: FillBatch, color: string, x: number, y: number, r: number, alpha: number, seed: number, fireLit = false, density = 1) {
  if (alpha <= 0.05 || r < 0.6) return;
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
  fxBudget.decal = 4; fxBudget.proj = 6; fxBudget.expl = 6; fxBudget.part = 8; fxBudget.pit = 5; fxBudget.glow = 5;
  fxBudget.fire = 11; fxBudget.flame = 6; fxBudget.pool = 2;
  fxTotal = 36;
  if (!prewarmed) { prewarmed = true; prewarmFx(ctx); }
}
/** Rebalances the frame budget once the position is lost: the burning ruin is the hero of the frame. */
export function ruinFxBudget() {
  fxBudget.flame = 10; fxBudget.pit = 4; fxBudget.part = 4; fxBudget.decal = 2; fxBudget.glow = 3; fxBudget.fire = 6; fxBudget.expl = 2; fxBudget.pool = 1;
  fxTotal = 32;
}
export function spend(k: BudgetKey) { if (fxBudget[k] > 0 && fxTotal > 0) { fxBudget[k]--; fxTotal--; return true; } return false; }

/**
 * Bakes every FX sprite up front (first frame / after a context restore) and, given the main
 * context, touches each one with an invisible draw so its upload is paid here, not mid-battle.
 */
export function prewarmFx(ctx?: CanvasRenderingContext2D) {
  if (typeof document === 'undefined') return;
  const before = new Set(puffCache.keys());
  for (let t = 0; t < TONES.length; t++) for (let v = 0; v < SMOKE_VARIANTS; v++) { bakeSmoke(t, v, false); if (t < 5) bakeSmoke(t, v, true); }
  for (let v = 0; v < FIREBALL_VARIANTS; v++) for (let s = 0; s < FIREBALL_STAGES; s++) getFireball(v, s);
  for (let f = 0; f < FLAME_FRAMES; f++) getFlameFrame(f);
  for (let v = 0; v < COL_VARIANTS; v++) { getColumnSprite(SMOKE.black, SMOKE.dark, v); getColumnSprite(SMOKE.dark, SMOKE.grey, v); }
  for (const k of Object.keys(GLOW_RGB) as GlowKind[]) getGlow(k);
  getFlash(); getSoot('soot'); getSoot('burn');
  if (ctx) {
    ctx.save(); ctx.globalAlpha = 0.004; ctx.globalCompositeOperation = 'source-over';
    for (const [k, c] of puffCache) if (!before.has(k)) ctx.drawImage(c, 0, 0, 2, 2);
    ctx.restore();
  }
}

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
  puffInto(oneBatch, color, x, y, r, alpha, seed);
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

export interface SmokeColumnOpts { height: number; width: number; count: number; color: string; topColor?: string; alpha: number; speed?: number; drift?: number; fireLit?: boolean; }
/**
 * Rising, billowing smoke column. Puffs are born small and dense at the source, then swell,
 * spread, drift downwind and thin out as they rise, with mixed puff sizes and small satellite
 * puffs so the column tapers and breaks up instead of stacking identical discs. Big puffs spend
 * `budget` sprites; the rest are soft vector puffs.
 */
/**
 * Cached billowing smoke column (one sprite per plume): soft noisy puffs stacked from a narrow,
 * dense, dark root to a wide, thinning, lighter crown. Drawn skewed downwind at draw time.
 */
const COL_W = 96, COL_H = 288, COL_VARIANTS = 6;
export function getColumnSprite(color: string, topColor: string, variant: number): HTMLCanvasElement {
  const v = ((Math.floor(variant) % COL_VARIANTS) + COL_VARIANTS) % COL_VARIANTS;
  const t0 = toneOf(color), t1 = toneOf(topColor);
  const key = `col:${t0}:${t1}:${v}`;
  let c = puffCache.get(key);
  if (c) return c;
  const made = makeCanvas(COL_W, COL_H); c = made.c;
  const x = made.x;
  if (x) {
    // Each variant has its own profile: where it bulges, how far it snakes, whether it breaks into
    // a gap and re-forms, how fast it fans out; so two plumes side by side never read as copies.
    const rnd = rng(401 + v * 53), n = 13 + (v % 3) * 2;
    const bulgeAt = 0.25 + 0.5 * hash01(v * 3.3 + 0.4), bulge = 0.25 + 0.45 * hash01(v * 5.1 + 0.2), snake = 3 + 7 * hash01(v * 7.9 + 0.1);
    const fan = 22 + 14 * hash01(v * 2.3 + 0.7), gapAt = v % 2 ? 0.5 + 0.2 * hash01(v * 9.1) : -1;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      if (gapAt > 0 && Math.abs(t - gapAt) < 0.05) continue;
      const r = Math.min(37, (9 + t * fan + (rnd() - 0.5) * 6) * (1 + bulge * Math.exp(-((t - bulgeAt) ** 2) / 0.02)));
      const px = COL_W / 2 + (rnd() - 0.5) * (6 + 16 * t) + Math.sin(t * (4 + v * 0.7) + v) * snake * t;
      const py = COL_H - 16 - t * (COL_H - 16 - r * 0.9 - 4);
      const al = (0.95 - 0.35 * t) * (t > 0.72 ? 1 - (t - 0.72) / 0.28 * 0.65 : 1);
      const img = bakeSmoke(t > 0.5 + rnd() * 0.15 ? t1 : t0, i + v * 3, false);
      const asp = puffAspect(i + v * 3);
      x.globalAlpha = al;
      x.drawImage(img, px - r * asp * 1.15, py - r / asp * 1.15, r * 2.3 * asp, r * 2.3 / asp);
      if (i % 3 === 1) { // ragged side puff
        const sr = r * 0.55, sx = px + (rnd() < 0.5 ? -1 : 1) * r * 0.8;
        x.globalAlpha = al * 0.8;
        x.drawImage(bakeSmoke(t > 0.55 ? t1 : t0, i + 5, false), sx - sr * 1.1, py - sr * 1.2, sr * 2.2, sr * 2.2);
      }
    }
    x.globalAlpha = 1;
  }
  puffCache.set(key, c);
  return c;
}

const colBatch = new FillBatch();
export function drawSmokeColumn(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, o: SmokeColumnOpts, budget: BudgetKey = 'decal') {
  if (o.alpha <= 0.01) return;
  const speed = o.speed ?? 0.28, drift = o.drift ?? 0.35;
  const top = o.topColor ?? o.color;
  // 1. The plume body: one cached column sprite, skewed downwind with a slow sway.
  const body = spend(budget);
  if (body) {
    // Per-plume variation: profile variant, mirror, girth, height and lean all come from the seed.
    const hv = hash01(seed * 3.71 + 0.3), wk = 0.8 + 0.22 * hash01(seed * 5.27 + 0.9), hk = 0.84 + 0.18 * hash01(seed * 8.13 + 0.5);
    const w = o.width * 4.4 * wk, h = o.height * 1.12 * hk, sway = Math.sin(clock * 0.9 + seed * 5) * 0.05;
    const lean = drift * (0.38 + 0.4 * hash01(seed * 2.39 + 0.1));
    ctx.save();
    ctx.translate(x, y + h * (16 / COL_H));
    ctx.transform(1, 0, -(lean + sway), 1, 0, 0);
    if (hv < 0.5) ctx.scale(-1, 1);
    ctx.globalAlpha = Math.min(1, o.alpha);
    ctx.drawImage(getColumnSprite(o.color, top, Math.floor(seed * 7 + hv * 11)), -w / 2, -h, w, h);
    ctx.restore();
    if (o.fireLit) softHalo(ctx, x, y - o.width * 0.6, o.width * 2.2, o.width * 2.6, 0.75 * o.alpha);
  }
  // 2. Rising puffs: carry the motion over the body (light), or are the whole plume without one.
  const n = Math.max(5, Math.min(o.count + 4, Math.ceil(o.height / (o.width * 0.95))));
  const base = fract(clock * speed + seed * 0.137);
  const j0 = (Math.ceil((1 - base) * n) - 1 + n) % n; // index with the oldest (highest) puff
  for (let m = 0; m < n; m++) {
    const j = (j0 - m + n) % n;
    const t = fract(base + j / n);
    if (body && (t > 0.62 || (j & 1))) continue; // over a body sprite, a few faint puffs carry the motion
    const rise = t * o.height;
    const hj = hash01(seed * 7 + j * 3.3), hk = hash01(seed * 3 + j * 5.9);
    const sway = (Math.sin(t * 4.6 + seed * 3 + j * 1.7) * 0.22 + (hj - 0.5) * 0.8) * o.width * (0.3 + t * 1.2);
    const px = x + drift * rise * (0.25 + t * 0.4) + sway;
    const py = y - rise;
    const sizeMix = j % 3 === 0 ? 1.25 : j % 3 === 1 ? 0.75 : 1;
    const r = o.width * (1.05 + t * 1.9) * sizeMix * (0.8 + 0.4 * hash01(seed + j * 7.1)) * (body ? 0.7 : 1);
    const a = o.alpha * smoothstep(0, 0.07, t) * (1 - smoothstep(body ? 0.25 : 0.38, body ? 0.7 : 1, t)) * (1 - 0.2 * t) * (body ? 0.32 : 1);
    if (a <= 0.03) continue;
    const col = t > 0.45 + hk * 0.2 ? top : o.color;
    puffInto(colBatch, col, px, py, r * 0.95, a, seed * 3 + j, !!o.fireLit && t < 0.2);
  }
  colBatch.flush(ctx);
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
