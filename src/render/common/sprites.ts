// Soft radial sprites (glows, puffs, flashes, fire light, soot) and the dusk-graded art cache.
// Gradients are painted once into cached canvases so the frame loop never creates them.
import type { Sprite } from '../../assets.js';
import { clamp } from '../../collision.js';
import { TAU, duskFilter } from './base.js';
import { cachedCanvas, onCacheReset, puffCache, makeCanvas } from './cache.js';
import { GLOW_RGB, rgbStr, type GlowKind } from './color.js';

const PUFF_SIZE = 64;
function clearColor(c: string) {
  if (c.startsWith('rgba(')) return c.replace(/,\s*[\d.]+\)$/, ',0)');
  if (c.startsWith('rgb(')) return c.replace(/^rgb\(/, 'rgba(').replace(/\)$/, ',0)');
  if (c.startsWith('#') && (c.length === 7 || c.length === 4)) {
    const hex = c.length === 4 ? c[1]! + c[1]! + c[2]! + c[2]! + c[3]! + c[3]! : c.slice(1);
    const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return `rgba(${r},${g},${b},0)`;
  }
  return 'rgba(0,0,0,0)';
}

export function getPuff(color: string, fire = false): HTMLCanvasElement {
  return cachedCanvas(fire ? 'fire' : color, PUFF_SIZE, PUFF_SIZE, pctx => {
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
  });
}

let graded = new WeakMap<Sprite, Array<HTMLCanvasElement | undefined>>();
onCacheReset(() => { graded = new WeakMap(); });
const bakeFilterOK = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
/**
 * Sprite pre-baked through the dusk filter into a cached canvas (dusk is quantised to 8 steps), so the
 * per-frame draw never sets ctx.filter: per-draw filters force a full raster flush in Chrome.
 */
export function bakedSprite(s: Sprite, dusk: number): HTMLCanvasElement {
  const q = Math.round(clamp(dusk, 0, 1) * 8) / 8;
  let steps = graded.get(s);
  if (!steps) { steps = []; graded.set(s, steps); }
  let c = steps[q * 8];
  if (c) return c;
  const sc = Math.min(2, s.img.naturalWidth / s.w) || 1;
  const made = makeCanvas(Math.max(1, Math.ceil(s.w * sc)), Math.max(1, Math.ceil(s.h * sc)));
  c = made.c;
  if (made.x) {
    const f = duskFilter(q);
    if (f && bakeFilterOK) made.x.filter = f;
    made.x.imageSmoothingQuality = 'high';
    made.x.drawImage(s.img, 0, 0, c.width, c.height);
  }
  steps[q * 8] = c;
  return c;
}

function radialSprite(key: string, size: number, stops: ReadonlyArray<readonly [number, string]>): HTMLCanvasElement {
  return cachedCanvas(key, size, size, x => {
    const h = size / 2, gr = x.createRadialGradient(h, h, 0, h, h, h);
    for (const [at, col] of stops) gr.addColorStop(at, col);
    x.fillStyle = gr; x.fillRect(0, 0, size, size);
  });
}

// Keys and stop lists are built once per kind: these are looked up many times a frame.
const glowSprites = new Map<GlowKind, HTMLCanvasElement>();
onCacheReset(() => glowSprites.clear());
/** Soft additive glow sprite (draw with globalCompositeOperation = 'lighter'). */
export function getGlow(kind: GlowKind): HTMLCanvasElement {
  let c = glowSprites.get(kind);
  if (c) return c;
  const [r, g, b] = GLOW_RGB[kind];
  c = radialSprite(`glow:${kind}`, 64, [[0, rgbStr(r, g, b, 1)], [0.18, rgbStr(r, g, b, 0.72)], [0.45, rgbStr(r, g, b, 0.26)], [0.72, rgbStr(r, g, b, 0.08)], [1, rgbStr(r, g, b, 0)]]);
  glowSprites.set(kind, c);
  return c;
}
/** Additive glow sprite centred at (x, y); the caller sets 'lighter'. */
export function drawGlow(ctx: CanvasRenderingContext2D, kind: GlowKind, x: number, y: number, r: number, alpha: number, sy = 1) {
  if (alpha <= 0.004 || r <= 0.5) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(getGlow(kind), x - r, y - r * sy, r * 2, r * 2 * sy);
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

const FIRE_LIGHT_STOPS: ReadonlyArray<readonly [number, string]> = [
  [0, 'rgba(255,178,92,1)'], [0.2, 'rgba(255,150,66,0.74)'], [0.45, 'rgba(255,124,48,0.36)'], [0.72, 'rgba(255,104,40,0.11)'], [1, 'rgba(255,96,36,0)']
];
/** Broad, smooth additive light (no hot disc) that a fireball throws on the sand and the units around it. */
export function getFireLight(): HTMLCanvasElement { return radialSprite('light:fire', 128, FIRE_LIGHT_STOPS); }

let haloGrad: CanvasGradient | null = null;
onCacheReset(() => { haloGrad = null; });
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

/** Warm additive light pool on the ground plane with a hot core (the caller sets 'lighter'). */
export function drawLightPool(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, alpha: number, sy = 0.24) {
  if (alpha <= 0.01 || rx < 2) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(getGlow('warm'), x - rx, y - rx * sy, rx * 2, rx * 2 * sy);
  ctx.globalAlpha = Math.min(1, alpha * 0.45);
  ctx.drawImage(getGlow('hot'), x - rx * 0.4, y - rx * 0.4 * sy, rx * 0.8, rx * 0.8 * sy);
}
/** Soft warm light pool on the ground (sprite only, caller sets 'lighter'): for the many small pools of a frame. */
export function poolSprite(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, alpha: number, sy = 0.24) {
  if (alpha <= 0.02 || rx < 2) return;
  ctx.globalAlpha = Math.min(1, alpha * 0.6);
  ctx.drawImage(getGlow('warm'), x - rx, y - rx * sy, rx * 2, rx * 2 * sy);
}

/** 'soot' is a brown-black burn, 'burn' a warm scorched brown; dense in the middle, feathered at the rim. */
const SOOT_STOPS: Record<'soot' | 'burn', ReadonlyArray<readonly [number, string]>> = {
  soot: [[0, 'rgba(30,19,12,0.9)'], [0.35, 'rgba(38,25,16,0.66)'], [0.7, 'rgba(56,37,24,0.24)'], [1, 'rgba(70,46,30,0)']],
  burn: [[0, 'rgba(72,44,26,0.75)'], [0.45, 'rgba(96,62,38,0.42)'], [0.8, 'rgba(120,82,52,0.12)'], [1, 'rgba(130,90,58,0)']]
};
/** Soft soot stain (one feathered sprite: no hard-edged rings). */
export function sootStain(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha: number, tone: 'soot' | 'burn' = 'soot') {
  if (alpha <= 0.01 || rx < 0.5 || ry < 0.3) return;
  const a = ctx.globalAlpha;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(radialSprite(`soot:${tone}`, 64, SOOT_STOPS[tone]), x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = a;
}
/** Soft soot halo (a feathered sprite stain; kept for callers of the old stacked-ellipse halo). */
/** A lighter soot stain, for halos round craters and the ruin. */
export function sootHalo(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha: number) {
  sootStain(ctx, x, y, rx, ry, alpha * 0.62, 'soot');
}
