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

export function resetRenderCaches() { puffCache.clear(); }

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

export const SMOKE_SIZE = 80;
export const SMOKE_VARIANTS = 3;
/** Smoke tones used by explosions, wrecks and the burning pit (feed to getSmokeSprite). */
export const SMOKE = { black: 'rgb(34,30,29)', dark: 'rgb(64,60,60)', grey: 'rgb(118,112,108)', dust: 'rgb(204,166,116)', light: 'rgb(216,210,204)' } as const;

/**
 * Volumetric smoke puff: a lumpy cluster of soft lobes, each lit from the upper right with a
 * darker underside and core, so overlapping puffs read as billowing smoke instead of flat discs.
 * The sprite is opaque at the core; callers set globalAlpha.
 */
export function getSmokeSprite(color: string, variant: number): HTMLCanvasElement {
  const pc = parseColor(color);
  const v = ((variant % SMOKE_VARIANTS) + SMOKE_VARIANTS) % SMOKE_VARIANTS;
  const key = `smk:${pc.key}:${v}`;
  let c = puffCache.get(key);
  if (c) return c;
  const S = SMOKE_SIZE, made = makeCanvas(S, S); c = made.c;
  const x = made.x;
  if (x) {
    const lum = pc.r * 0.3 + pc.g * 0.59 + pc.b * 0.11;
    const darkK = lum < 120 ? 0.7 : 0.78;            // shadow multiplier
    const litK = lum < 90 ? 0.2 : lum < 150 ? 0.32 : 0.42; // lift toward warm white
    const sh = [pc.r * darkK, pc.g * darkK * 0.97, pc.b * darkK * 0.95] as const;
    const lit = [lerp(pc.r, 255, litK), lerp(pc.g, 238, litK), lerp(pc.b, 214, litK)] as const;
    let s = 977 + v * 131 + pc.r * 7 + pc.g * 3 + pc.b;
    const rnd = () => { s += 1; return hash01(s); };
    const lobes: Array<{ x: number; y: number; r: number }> = [];
    const n = 5 + v;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.7;
      const d = S * (0.12 + rnd() * 0.1);
      lobes.push({ x: S / 2 + Math.cos(a) * d * 1.08, y: S / 2 + Math.sin(a) * d * 0.8 + 1, r: S * (0.19 + rnd() * 0.08) });
    }
    lobes.push({ x: S / 2 - S * 0.02, y: S / 2 + S * 0.03, r: S * 0.26 });
    lobes.push({ x: S / 2 + S * 0.05, y: S / 2 - S * 0.09, r: S * 0.2 });
    lobes.sort((p, q) => q.y - p.y); // lower lobes first, upper lobes overlap them
    for (const l of lobes) {
      const gr = x.createRadialGradient(l.x + l.r * 0.32, l.y - l.r * 0.38, l.r * 0.05, l.x, l.y, l.r);
      gr.addColorStop(0, rgbStr(lit[0], lit[1], lit[2]));
      gr.addColorStop(0.45, rgbStr(pc.r, pc.g, pc.b));
      gr.addColorStop(0.78, rgbStr(sh[0], sh[1], sh[2], 0.85));
      gr.addColorStop(1, rgbStr(sh[0], sh[1], sh[2], 0));
      x.fillStyle = gr; x.beginPath(); x.arc(l.x, l.y, l.r, 0, TAU); x.fill();
    }
    // Darker core low in the puff so dense smoke has weight.
    x.globalCompositeOperation = 'source-atop';
    const core = x.createRadialGradient(S * 0.46, S * 0.6, 0, S * 0.46, S * 0.6, S * 0.3);
    core.addColorStop(0, rgbStr(sh[0] * 0.8, sh[1] * 0.8, sh[2] * 0.8, 0.45));
    core.addColorStop(1, rgbStr(sh[0], sh[1], sh[2], 0));
    x.fillStyle = core; x.fillRect(0, 0, S, S);
    x.globalCompositeOperation = 'source-over';
  }
  puffCache.set(key, c);
  return c;
}

export type GlowKind = 'warm' | 'hot' | 'cyan' | 'red' | 'lav' | 'gold' | 'ember' | 'white';
const GLOW_RGB: Record<GlowKind, readonly [number, number, number]> = {
  warm: [255, 140, 52], hot: [255, 236, 190], cyan: [120, 228, 245], red: [255, 64, 36], lav: [190, 176, 255], gold: [255, 204, 112], ember: [255, 104, 28], white: [255, 255, 255]
};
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
 * Per-frame sprite budget. Headless Chrome defers 2D raster and pays a huge flush once a frame
 * records more than ~250 drawImage calls, so every FX sprite draw spends from a category budget
 * and falls back to cheap vector fills once it is exhausted. Reset by drawBackdrop each frame.
 */
export const fxBudget = { decal: 0, proj: 0, expl: 0, part: 0, pit: 0, glow: 0, none: 0 };
export type BudgetKey = keyof typeof fxBudget;
export function resetFxBudget() { fxBudget.decal = 20; fxBudget.proj = 6; fxBudget.expl = 10; fxBudget.part = 14; fxBudget.pit = 16; fxBudget.glow = 16; }
export function spend(k: BudgetKey) { if (fxBudget[k] > 0) { fxBudget[k]--; return true; } return false; }

const GLOW_RINGS: ReadonlyArray<readonly [number, number]> = [[1, 0.12], [0.42, 0.75]];
/** Additive glow (caller sets 'lighter'). Small glows are three stacked discs; big ones use the sprite while the budget lasts. */
export function drawGlow(ctx: CanvasRenderingContext2D, kind: GlowKind, x: number, y: number, r: number, alpha: number, sy = 1) {
  if (alpha <= 0.004 || r <= 0.5) return;
  if (r >= 30 && spend('glow')) {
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
/**
 * Cheap cel-shaded smoke puff (two union fills: body lobes + lit caps), used when the sprite
 * budget is spent and for small puffs. Lobe layout varies with seed.
 */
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

export function celPuff(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, alpha: number, seed: number) {
  if (alpha <= 0.01 || r <= 0.4) return;
  const cols = celColors(color);
  const a0 = seed * 2.3, ca = Math.cos(a0) * 0.12, sa = Math.sin(a0) * 0.12;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = cols[0];
  ctx.beginPath();
  if (r < 7) { ctx.ellipse(x, y, r * 0.8, r * 0.66, 0, 0, TAU); ctx.fill(); return; }
  ctx.ellipse(x - r * (0.22 - ca), y + r * 0.06, r * 0.62, r * 0.5, 0, 0, TAU);
  ctx.ellipse(x + r * (0.24 + sa), y - r * 0.12, r * 0.56, r * 0.58, 0, 0, TAU);
  ctx.fill();
  {
    ctx.fillStyle = cols[1];
    ctx.beginPath(); ctx.ellipse(x + r * (0.3 + sa), y - r * 0.32, r * 0.32, r * 0.28, 0, 0, TAU); ctx.fill();
  }
}

/** Volumetric smoke sprite while the category budget lasts, otherwise a cel puff. */
export function smokePuff(ctx: CanvasRenderingContext2D, budget: BudgetKey, color: string, variant: number, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.01 || r <= 0.4) return;
  if (spend(budget)) {
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(getSmokeSprite(color, variant), x - r, y - r, r * 2, r * 2);
  } else celPuff(ctx, color, x, y, r * 0.95, alpha, variant * 1.37);
}

/** Soft soot halo from stacked translucent ellipses (no sprite draw). */
export function sootHalo(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha: number) {
  ctx.fillStyle = '#1A100B';
  for (const [f, a] of [[1, 0.16], [0.74, 0.2], [0.48, 0.28]] as const) {
    ctx.globalAlpha = alpha * a;
    ctx.beginPath(); ctx.ellipse(x, y, rx * f, ry * f, 0, 0, TAU); ctx.fill();
  }
}

/**
 * Procedural licking flame cluster rooted at (x, by): a main tongue with two ragged side
 * tongues, filled layer by layer (dark-red rim, red-orange, orange, yellow, white-hot core) so
 * the cluster reads as one fire mass. Flickers with the render clock; seed decorrelates fires.
 */
const FLAME_LAYERS: ReadonlyArray<readonly [number, string, number]> = [
  [1.14, 'rgba(92,20,8,0.75)', 0], [1, '#DC4016', 0], [0.76, '#FF8A1C', 0.04], [0.52, '#FFCF3C', 0.07], [0.27, '#FFF6CE', 0.08]
];
export function drawFlame(ctx: CanvasRenderingContext2D, x: number, by: number, w: number, h: number, seed: number, alpha = 1) {
  if (h < 1 || alpha <= 0.01) return;
  const t = clock * 8.5 + seed * 7.3;
  ctx.globalAlpha = alpha;
  for (const [sc, col, up] of FLAME_LAYERS) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const tk = t + k * 2.17;
      const kx = k === 0 ? x : x + (k === 1 ? -0.34 : 0.36) * w;
      const kw = (k === 0 ? w : w * (k === 1 ? 0.62 : 0.56)) * sc;
      const kh0 = (k === 0 ? h : h * (k === 1 ? 0.64 : 0.52)) * (0.82 + 0.12 * Math.sin(tk * 1.37) + 0.09 * Math.sin(tk * 3.3 + seed));
      const kh = kh0 * (0.3 + 0.7 * sc);
      const lean = ((Math.sin(tk * 0.83) * 0.3 + Math.sin(tk * 2.1 + 1.3) * 0.14) * w + w * 0.12) * (0.4 + 0.6 * sc);
      const b = by - h * up;
      const flick = Math.sin(tk * 2.7) * 0.1;
      ctx.moveTo(kx - kw * 0.5, b);
      ctx.bezierCurveTo(kx - kw * 0.68, b - kh * 0.38, kx - kw * 0.16 + lean * 0.3, b - kh * 0.7, kx + lean, b - kh);
      ctx.bezierCurveTo(kx + kw * 0.08 + lean * 0.5, b - kh * 0.72, kx + kw * 0.3 + lean * 0.3, b - kh * 0.56, kx + kw * 0.26 + lean * 0.3, b - kh * 0.46);
      ctx.quadraticCurveTo(kx + kw * (0.5 + flick) + lean * 0.4, b - kh * (0.6 + flick), kx + kw * 0.5 + lean * 0.2, b - kh * 0.32);
      ctx.quadraticCurveTo(kx + kw * 0.62, b - kh * 0.14, kx + kw * 0.5, b);
      ctx.quadraticCurveTo(kx, b + kw * 0.2, kx - kw * 0.5, b);
    }
    ctx.fill();
  }
}

export interface SmokeColumnOpts { height: number; width: number; count: number; color: string; topColor?: string; alpha: number; speed?: number; drift?: number; }
/**
 * Rising, billowing smoke column made of volumetric puffs. Puffs are born small at the source,
 * swell and thin out as they rise and drift downwind. Animated by the render clock.
 */
export function drawSmokeColumn(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, o: SmokeColumnOpts, budget: BudgetKey = 'decal') {
  if (o.alpha <= 0.01) return;
  const speed = o.speed ?? 0.28, drift = o.drift ?? 0.35;
  // Few, big, overlapping puffs (each puff is a sprite draw, see fxBudget).
  const n = Math.max(3, Math.min(o.count, Math.ceil(o.height / (o.width * 1.9))));
  const base = fract(clock * speed + seed * 0.137);
  const j0 = (Math.ceil((1 - base) * n) - 1 + n) % n; // index with the oldest (highest) puff
  const si = Math.floor(seed * 13);
  for (let m = 0; m < n; m++) {
    const j = (j0 - m + n) % n;
    const t = fract(base + j / n);
    const rise = t * o.height;
    const hj = hash01(seed * 7 + j * 3.3);
    const sway = (Math.sin(t * 4.6 + seed * 3 + j * 1.7) * 0.22 + (hj - 0.5) * 0.7) * o.width * (0.35 + t * 1.1);
    const px = x + drift * rise * 0.45 + sway;
    const py = y - rise;
    const r = o.width * (1.15 + t * 1.7) * (0.85 + 0.3 * hash01(seed + j * 7.1));
    const a = o.alpha * smoothstep(0, 0.08, t) * (1 - smoothstep(0.45, 1, t));
    if (a <= 0.01) continue;
    smokePuff(ctx, budget, o.topColor && t > 0.5 ? o.topColor : o.color, si + j, px, py, r, a);
  }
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
