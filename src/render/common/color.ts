// Colour parsing and the smoke tone families every smoke and dust colour snaps to.
import { clamp, lerp } from '../../collision.js';

export function mixHeat(base: string, heat: number) {
  if (heat < 0.55) return base;
  const k = clamp((heat - 0.55) / 0.5, 0, 1), b = parseInt(base.slice(1), 16);
  const r = (b >> 16) & 255, gg = (b >> 8) & 255, bb = b & 255;
  return `rgb(${Math.round(lerp(r, 255, k * 0.85))},${Math.round(lerp(gg, 110, k * 0.7))},${Math.round(lerp(bb, 50, k * 0.8))})`;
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
export const rgbStr = (r: number, g: number, b: number, a = 1) => `rgba(${Math.round(clamp(r, 0, 255))},${Math.round(clamp(g, 0, 255))},${Math.round(clamp(b, 0, 255))},${a})`;

/** Smoke tones used by explosions, wrecks and the burning pit. */
export const SMOKE = { black: 'rgb(34,30,29)', dark: 'rgb(64,60,60)', grey: 'rgb(118,112,108)', dust: 'rgb(204,166,116)', light: 'rgb(216,210,204)' } as const;

// Any sim smoke colour snaps to one of these tone families, which bounds the sprite cache.
const TONES: ReadonlyArray<readonly [number, number, number]> = [
  [30, 26, 24], [50, 43, 38], [74, 64, 56], [102, 90, 78], [130, 122, 114], [176, 150, 118], [212, 176, 128], [226, 200, 160], [222, 216, 208], [244, 245, 250]
];
const toneIdx = new Map<string, number>();
export function toneOf(col: string): number {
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
/** RGB of a tone family. */
export const toneRgb = (tone: number) => TONES[tone]!;
export const luminance = (r: number, g: number, b: number) => r * 0.3 + g * 0.59 + b * 0.11;
/** Luminance of the tone family a colour snaps to. */
export function toneLum(col: string) { const [r, g, b] = TONES[toneOf(col)]!; return luminance(r, g, b); }

interface ToneColors { body: string; core: string; lit: string; fire: string; }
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

export type GlowKind = 'warm' | 'hot' | 'cyan' | 'red' | 'lav' | 'gold' | 'ember' | 'white';
export const GLOW_RGB: Record<GlowKind, readonly [number, number, number]> = {
  warm: [255, 140, 52], hot: [255, 236, 190], cyan: [120, 228, 245], red: [255, 64, 36], lav: [190, 176, 255], gold: [255, 204, 112], ember: [255, 104, 28], white: [255, 255, 255]
};
export const GLOW_CSS = Object.fromEntries(Object.entries(GLOW_RGB).map(([k, [r, g, b]]) => [k, `rgb(${r},${g},${b})`])) as Record<GlowKind, string>;

const darkened = new Map<number, Map<string, string>>();
/** Darkened variant of a colour (cached), e.g. to turn warm-grey blast smoke into black smoke. */
export function darkenColor(col: string, k: number): string {
  let byColor = darkened.get(k);
  if (!byColor) { byColor = new Map(); darkened.set(k, byColor); }
  let d = byColor.get(col);
  if (d) return d;
  const p = parseColor(col);
  d = `rgba(${Math.round(p.r * k)},${Math.round(p.g * k)},${Math.round(p.b * k)},${p.a})`;
  if (byColor.size < 256) byColor.set(col, d);
  return d;
}
