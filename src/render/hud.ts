// Screen-space HUD: slim brass-framed plates bolted onto the painted stone band under the desert
// floor, one-line caption tabs pinned under the top of the frame, and the two end-of-mission documents:
// on victory first a slim RELIEF ARRIVED strip while the strike sweeps the field, then the full gilt
// citation (laurelled teal-enamel cartouche with the earned medals hanging from it) and a gilt
// after-action report sliding up over the console; on defeat an opaque stamped field telegram over an
// ashen grade, with a typed after-action form below.
// The sky stays free of HUD chrome; only captions and the end-of-mission documents sit over it.
import { COLORS, GROUND_Y, H, MISSION_SECONDS, PHASES, RIBBONS, W, WEAPONS } from '../config.js';
import { clamp } from '../collision.js';
import type { Game } from '../game.js';
import type { HeatState, RibbonId, WeaponMode } from '../types.js';
import { clock, reducedMotion } from './common.js';

// ---- typography & palette ------------------------------------------------------------------
// One stack everywhere in the UI. Inter / Inter Display / JetBrains Mono are what the capture
// machine has; the fallbacks keep the same heavy-grotesk + mono pairing on desktop OSes.
export const UI_FONT = '"Inter", "Segoe UI", "Helvetica Neue", Arial, system-ui, sans-serif';
export const UI_DISPLAY = '"Inter Display", "Inter", "Segoe UI", "Helvetica Neue", Arial, system-ui, sans-serif';
export const UI_MONO = '"JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace';
/** Typewriter face for the defeat's paper documents: a heavy mono with a plain (unslashed) zero, falling back
 *  to the classic Courier typewriter, so typed times never read as code. */
export const UI_TYPE = '"Liberation Mono", "Courier New", Cousine, Courier, monospace';
export const font = (weight: number, size: number, family = UI_FONT) => `${weight} ${size}px ${family}`;
/** One numeral style for the HUD: every number (clocks, heat %, debrief stats) uses the heavy display face;
 *  clocks set it per fixed-width slot (see clockDigits). Only the defeat's paper documents are typed in mono. */
export const UI_NUM = UI_DISPLAY;
/** @deprecated clocks now use UI_NUM via clockDigits; kept for compatibility. */
export const UI_LCD = UI_MONO;

export const UI = {
  brassHi: '#EBCB8B', brass: '#C39A56', brassLo: '#7C5B2D',
  plateTop: '#2D2620', plateBot: '#17120E', well: 'rgba(6,4,3,0.55)', screen: '#0B0907',
  ink: '#140D08', stencil: '#2A1B0E', text: COLORS.text, muted: '#BFA98C', dim: 'rgba(231,211,190,0.3)',
  /** Small-caps labels on dark wells: brighter than `muted` so 7.5 px type survives the capture scale. */
  label: '#DCCAAA', lcdLabel: 'rgba(255,214,150,0.82)',
  amber: '#FFC550', bag: '#D9B878', bagLo: '#A9874F', charred: '#4A3A2C', cta: '#FFF7EA',
  /** Crisp dark keyline drawn just outside every floating card, so sprites passing behind read as layered. */
  edge: '#0A0604'
} as const;
/** Smallest type anywhere in the UI (logical px). At the 1.46x capture scale this is about 11 px. */
export const MIN_TEXT = 7.5;

/** The console is a row of slim plates bolted onto the painted grey stone band of the bedrock
 *  strip. Its top sits 52 px under the ground line, so feet, wrecks, rally tags and any world
 *  telegraph hugging the ground (to ~GROUND_Y + 40) stay clear, and the painted sediment band
 *  shows above and between the plates. */
export const CONSOLE_TOP = GROUND_Y + 52;
export const CONSOLE_H = 58;
export const LAYOUT = {
  mission: { x: 30, w: 226 },
  arms: { x: 272, w: 290 },
  position: { x: 578, w: 136 },
  controls: { x: 730, w: 200 }
} as const;
/** In the victory / defeat states the after-action report takes over the whole console row. */
const REPORT = { x: LAYOUT.mission.x, w: LAYOUT.controls.x + LAYOUT.controls.w - LAYOUT.mission.x } as const;

const still = () => reducedMotion?.matches === true;
const blink = (rate: number) => still() ? 1 : 0.5 + 0.5 * Math.sin(clock * rate);
const fmt = (sec: number) => { const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ease = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const TAU = Math.PI * 2;

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

interface TextOpts {
  size: number; color: string; weight?: number; family?: string; align?: CanvasTextAlign;
  spacing?: number; outline?: string; outlineW?: number; maxW?: number;
}
/** Single entry point for HUD text. Outlines always use round joins and a low miter limit so the
 *  dark stroke hugs the glyphs instead of spiking past sharp corners (V, W, N, A). */
export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, o: TextOpts) {
  const sp = o.spacing ?? 0, fam = o.family ?? UI_FONT, wt = o.weight ?? 700;
  let size = o.size;
  ctx.font = font(wt, size, fam);
  ctx.letterSpacing = `${sp}px`;
  if (o.maxW !== undefined) {
    const mw = ctx.measureText(s).width - sp;
    if (mw > o.maxW) { size = Math.max(Math.min(MIN_TEXT, size), size * o.maxW / mw); ctx.font = font(wt, size, fam); }
  }
  const align = o.align ?? 'left';
  ctx.textAlign = align;
  // Canvas letter-spacing trails the last glyph too; re-centre so spaced labels sit true.
  const dx = align === 'center' ? sp / 2 : align === 'right' ? sp : 0;
  if (o.outline) {
    ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    ctx.lineWidth = o.outlineW ?? Math.max(2, size * 0.16);
    ctx.strokeStyle = o.outline; ctx.strokeText(s, x + dx, y);
  }
  ctx.fillStyle = o.color; ctx.fillText(s, x + dx, y);
}
export function measure(ctx: CanvasRenderingContext2D, s: string, size: number, weight = 700, family = UI_FONT, spacing = 0) {
  ctx.font = font(weight, size, family); ctx.letterSpacing = `${spacing}px`;
  return ctx.measureText(s).width - spacing;
}

// ---- painted finish ----------------------------------------------------------------------------
// The HUD sits on hand-painted plates, so its metal and enamel carry the same brushwork: one small
// tileable texture (soft mottling, horizontal brush drag and fine grain, warm light / umber dark) baked
// once, then laid over plate faces and brass frames as a pattern. Console chrome is cached, so there the
// texture costs nothing per frame; floating plates (captions, debrief) add one small pattern fill.
const GRAIN_N = 128;
let grainSrc: HTMLCanvasElement | null | undefined;
function grainTexture(): HTMLCanvasElement | null {
  if (grainSrc !== undefined) return grainSrc;
  grainSrc = null;
  if (typeof document === 'undefined') return null;
  const N = GRAIN_N, c = document.createElement('canvas');
  c.width = N; c.height = N;
  const x = c.getContext('2d');
  if (!x) return null;
  let s = 0x2f6b1d3;
  const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  // Tileable value noise on a gx x gy lattice (smoothstep-interpolated, wrapped at the edges).
  const lattice = (gx: number, gy: number) => {
    const v = Array.from({ length: gx * gy }, rnd);
    return (px: number, py: number) => {
      const fx = px / N * gx, fy = py / N * gy, i = Math.floor(fx), j = Math.floor(fy);
      const tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (a: number, b: number) => v[((b % gy) + gy) % gy * gx + ((a % gx) + gx) % gx]!;
      const top = at(i, j) + (at(i + 1, j) - at(i, j)) * sx, bot = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
      return (top + (bot - top) * sy) * 2 - 1;
    };
  };
  const mottle = lattice(5, 5), drag = lattice(3, 22), fine = lattice(32, 32);
  const img = x.createImageData(N, N), d = img.data;
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const v = clamp(mottle(px, py) * 0.55 + drag(px, py) * 0.5 + fine(px, py) * 0.18 + (rnd() * 2 - 1) * 0.1, -1, 1);
    const o = (py * N + px) * 4;
    // warm ochre light and umber dark: reads as paint, never as grey dust
    if (v >= 0) { d[o] = 232; d[o + 1] = 186; d[o + 2] = 122; } else { d[o] = 14; d[o + 1] = 7; d[o + 2] = 3; }
    d[o + 3] = Math.round(Math.abs(v) * 120);
  }
  x.putImageData(img, 0, 0);
  grainSrc = c;
  return c;
}
let grainPatterns = new WeakMap<CanvasRenderingContext2D, CanvasPattern | null>();
/** Lay the painted texture over the current path (already built by the caller) at `alpha`. `seed`
 *  shifts the tile so neighbouring plates never show the same brushwork. */
export function paintGrain(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha: number, seed = 0) {
  const src = grainTexture();
  if (!src || alpha <= 0) return;
  let pat = grainPatterns.get(ctx);
  if (pat === undefined) { pat = ctx.createPattern(src, 'repeat'); grainPatterns.set(ctx, pat); }
  if (!pat) return;
  ctx.save();
  ctx.clip();
  if (typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix([1, 0, 0, 1, (seed * 37) % GRAIN_N, (seed * 61) % GRAIN_N]));
  ctx.globalAlpha *= alpha; ctx.fillStyle = pat; ctx.fillRect(x, y, w, h);
  ctx.restore();
}
/** Warm worn brass frame: the gradient body, brushed with the painted texture, rubbed bright along the
 *  top lip and darkened (patina) toward the bottom. Fills the rounded rect (x, y, w, h, r). */
function brassFrame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, tint: string = UI.brass, seed = 0) {
  const fr = ctx.createLinearGradient(0, y, 0, y + h);
  if (tint === UI.brass) { fr.addColorStop(0, UI.brassHi); fr.addColorStop(0.4, UI.brass); fr.addColorStop(1, UI.brassLo); }
  else { fr.addColorStop(0, tint); fr.addColorStop(1, tint); }
  ctx.fillStyle = fr; rr(ctx, x, y, w, h, r); ctx.fill();
  rr(ctx, x, y, w, h, r); paintGrain(ctx, x, y, w, h, 0.5, seed);
  // patina pooling at the bottom corners, rubbed-bright lip along the top
  const pat = ctx.createLinearGradient(0, y + h * 0.5, 0, y + h);
  pat.addColorStop(0, 'rgba(60,36,14,0)'); pat.addColorStop(1, 'rgba(60,36,14,0.35)');
  ctx.fillStyle = pat; rr(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,214,0.55)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x + r, y + 0.6); ctx.lineTo(x + w - r, y + 0.6); ctx.stroke();
}
/** Enamel plate face inside a frame: gradient body, painted texture, a soft warm light pooled toward the
 *  upper middle, and an inset bevel (the frame lip's shadow along the top, caught light along the bottom). */
function paintedFace(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, top: string, bot: string, seed = 0, grain = 0.45) {
  const pl = ctx.createLinearGradient(0, y, 0, y + h);
  pl.addColorStop(0, top); pl.addColorStop(1, bot);
  ctx.fillStyle = pl; rr(ctx, x, y, w, h, r); ctx.fill();
  const lit = ctx.createRadialGradient(x + w * 0.42, y - h * 0.2, 4, x + w * 0.42, y - h * 0.2, Math.max(w * 0.75, h * 1.6));
  lit.addColorStop(0, 'rgba(255,214,150,0.12)'); lit.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = lit; rr(ctx, x, y, w, h, r); ctx.fill();
  rr(ctx, x, y, w, h, r); paintGrain(ctx, x, y, w, h, grain, seed + 3);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, Math.max(0, r - 0.5)); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.moveTo(x + r, y + 1.6); ctx.lineTo(x + w - r, y + 1.6); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,226,170,0.13)';
  ctx.beginPath(); ctx.moveTo(x + r, y + h - 1.4); ctx.lineTo(x + w - r, y + h - 1.4); ctx.stroke();
}

function rivet(ctx: CanvasRenderingContext2D, x: number, y: number, r = 2) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(x + 0.4, y + 0.6, r + 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = UI.brass; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.75)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); ctx.fill();
}

/** Tab geometry shared by nameplates and info tabs (riveted over a panel's top edge). */
const TAB = { size: 8, spacing: 0.7, h: 13, lift: 5 } as const;
/** Brass stencil tab riveted over the panel's top edge (it saves a whole text row inside). */
function nameplate(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, tint: string = UI.brass) {
  const w = measure(ctx, label, TAB.size, 800, UI_FONT, TAB.spacing) + 12, h = TAB.h;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 0.5, y + 1.5, w, h, 2); ctx.fill();
  const gr = ctx.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, tint === UI.brass ? UI.brassHi : tint); gr.addColorStop(1, tint === UI.brass ? UI.brass : tint);
  ctx.fillStyle = gr; rr(ctx, x, y, w, h, 2); ctx.fill();
  rr(ctx, x, y, w, h, 2); paintGrain(ctx, x, y, w, h, 0.35, Math.round(x));
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 2, y + 1, w - 4, 1);
  ctx.fillStyle = 'rgba(40,22,8,0.3)'; ctx.fillRect(x + 2, y + h - 1.2, w - 4, 1);
  ctx.textBaseline = 'middle';
  text(ctx, label, x + 6, y + h / 2 + 0.5, { size: TAB.size, weight: 800, spacing: TAB.spacing, color: UI.stencil });
  return w;
}

/** Small dark tab riveted over a panel's top edge, right-aligned: status words and key hints.
 *  `parts` lets one tab carry several colours; `fill` turns it into a solid alert tab. A part whose
 *  text is `TAB_DIVIDER` draws a hairline rule with even padding instead of text, so grouped hints
 *  ("AA GUN · AIR | MORTAR · GROUND") never rely on runs of spaces for their spacing. */
export const TAB_DIVIDER = '|';
const TAB_DIV_W = 13;
export function infoTab(ctx: CanvasRenderingContext2D, rightX: number, panelY: number, parts: ReadonlyArray<readonly [string, string]>, fill: string | null = null) {
  const size = MIN_TEXT, sp = 0.6, h = TAB.h, y = panelY - TAB.lift;
  const widths = parts.map(([s]) => s === TAB_DIVIDER ? TAB_DIV_W + sp : measure(ctx, s, size, 800, UI_FONT, sp) + sp);
  const w = widths.reduce((a, b) => a + b, 0) - sp + 12, x = rightX - w;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 0.5, y + 1.5, w, h, 2); ctx.fill();
  ctx.fillStyle = fill ?? '#1A130E'; rr(ctx, x, y, w, h, 2); ctx.fill();
  ctx.strokeStyle = fill ? 'rgba(255,255,255,0.35)' : 'rgba(235,203,139,0.7)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 1.6); ctx.stroke();
  ctx.textBaseline = 'middle';
  let tx = x + 6;
  parts.forEach(([s, col], i) => {
    if (s === TAB_DIVIDER) { ctx.fillStyle = col; ctx.fillRect(Math.round(tx + TAB_DIV_W / 2), y + 3, 1, h - 6); }
    else text(ctx, s, tx, y + h / 2 + 0.5, { size, weight: 800, spacing: sp, color: fill ? UI.ink : col });
    tx += widths[i]!;
  });
}

/** A slim gunmetal plate in a thin brass frame, casting a contact shadow onto the rock. */
export function consolePanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title = '', alert = 0, tint: string = UI.brass) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,5,3,0.32)'; rr(ctx, x - 1, y + 2, w + 2, h + 3, 7); ctx.fill();
  ctx.fillStyle = 'rgba(8,4,2,0.5)'; rr(ctx, x + 1, y + 2.5, w, h, 6); ctx.fill();
  const seed = Math.round(x * 0.7 + y * 0.3);
  brassFrame(ctx, x, y, w, h, 6, UI.brass, seed);
  paintedFace(ctx, x + 2, y + 2, w - 4, h - 4, 4.5, UI.plateTop, UI.plateBot, seed);
  rivet(ctx, x + w - 5.5, y + 5.5, 1.6); rivet(ctx, x + 5.5, y + h - 5.5, 1.6); rivet(ctx, x + w - 5.5, y + h - 5.5, 1.6);
  if (title) nameplate(ctx, x + 9, y - TAB.lift, title, tint);
  else rivet(ctx, x + 5.5, y + 5.5, 1.6);
  panelAlert(ctx, x, y, w, h, alert);
  ctx.restore();
}

function panelAlert(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number, title = '') {
  if (a <= 0.01) return;
  ctx.strokeStyle = `rgba(255,61,110,${Math.min(1, a)})`; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, w - 2, h - 2, 5.5); ctx.stroke();
  if (title) nameplate(ctx, x + 9, y - TAB.lift, title);  // the brass tab stays riveted on top of the alert rim
}

/** Recessed well (weapon chips, sandbag slots, stat chips). */
function well(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, edge = 'rgba(255,236,205,0.13)') {
  ctx.fillStyle = UI.well; rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 3.5); ctx.stroke();
  // pressed into the plate: the upper lip shades the floor, the lower lip catches the light
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.moveTo(x + 4, y + 1.5); ctx.lineTo(x + w - 4, y + 1.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,232,190,0.1)';
  ctx.beginPath(); ctx.moveTo(x + 4, y + h + 0.5); ctx.lineTo(x + w - 4, y + h + 0.5); ctx.stroke();
}

// ---- static-layer cache ----------------------------------------------------------------------
// Gradient-framed chrome is painted once per device scale into an offscreen canvas and blitted
// pixel-exact, so the console adds almost nothing to per-frame raster cost.
interface Layer { key: string; canvas: HTMLCanvasElement; dx: number; dy: number; }
const layers = new Map<string, Layer>();
export function resetHudCache() { layers.clear(); stampSprites.clear(); grainSrc = undefined; grainPatterns = new WeakMap(); }
/** `offsetY` (logical px) slides the baked layer on blit (rounded to whole device pixels), so a plate can
 *  animate in without being re-painted every frame. */
export function cachedLayer(ctx: CanvasRenderingContext2D, id: string, key: string, x0: number, y0: number, x1: number, y1: number, paint: (c: CanvasRenderingContext2D) => void, offsetY = 0) {
  const m = ctx.getTransform();
  if (typeof document === 'undefined' || m.b !== 0 || m.c !== 0) {
    if (offsetY) { ctx.save(); ctx.translate(0, offsetY); paint(ctx); ctx.restore(); } else paint(ctx);
    return;
  }
  const dx = Math.floor(x0 * m.a + m.e), dy = Math.floor(y0 * m.d + m.f);
  const dw = Math.max(1, Math.ceil(x1 * m.a + m.e) - dx), dh = Math.max(1, Math.ceil(y1 * m.d + m.f) - dy);
  const full = `${key}|${m.a}|${m.d}|${m.e}|${m.f}`;
  let layer = layers.get(id);
  if (!layer || layer.key !== full) {
    const canvas = layer?.canvas ?? document.createElement('canvas');
    canvas.width = dw; canvas.height = dh;
    const c = canvas.getContext('2d');
    if (!c) { paint(ctx); return; }
    c.setTransform(m.a, 0, 0, m.d, m.e - dx, m.f - dy);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    paint(c);
    layer = { key: full, canvas, dx, dy };
    layers.set(id, layer);
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer.canvas, layer.dx, layer.dy + Math.round(offsetY * m.d)); ctx.restore();
}

/** Recessed LCD well used for the clock. */
export function lcd(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = UI.screen; rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.16)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 3.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.035)'; ctx.fillRect(x + 3, y + 3, w - 6, h * 0.38);
}
/** Clock numerals in the HUD's poster display face (the same heavy grotesk as every other HUD number, with
 *  a plain zero), set one glyph per fixed-width slot so a ticking clock never shuffles sideways. The colon
 *  is struck as two square dots centred on the digits (a text colon sits at lowercase height). */
interface ClockMetrics { digit: number; colon: number; mid: number; }
const clockMetricCache = new Map<number, ClockMetrics>();
function clockMetrics(ctx: CanvasRenderingContext2D, size: number): ClockMetrics {
  const hit = clockMetricCache.get(size);
  if (hit) return hit;
  ctx.save();
  ctx.font = font(800, size, UI_NUM); ctx.letterSpacing = '0px'; ctx.textBaseline = 'middle';
  let digit = 0;
  for (const d of '0123456789') digit = Math.max(digit, ctx.measureText(d).width);
  const m = ctx.measureText('0');
  // vertical centre of the digit bodies relative to the 'middle' baseline
  const mid = Number.isFinite(m.actualBoundingBoxAscent) ? (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2 : 0;
  ctx.restore();
  const out = { digit: Math.ceil(digit * 10) / 10, colon: Math.round(size * 0.36 * 10) / 10, mid };
  clockMetricCache.set(size, out);
  return out;
}
function clockAdvance(ctx: CanvasRenderingContext2D, ch: string, size: number) {
  const M = clockMetrics(ctx, size);
  return ch === ':' ? M.colon : /\d/.test(ch) ? M.digit : measure(ctx, ch, size, 800, UI_NUM);
}
/** Width of a clock string set by clockDigits. */
export function clockWidth(ctx: CanvasRenderingContext2D, s: string, size: number) {
  let total = 0;
  for (const ch of s) total += clockAdvance(ctx, ch, size);
  return total;
}
export function clockDigits(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', outline?: string) {
  const M = clockMetrics(ctx, size);
  const adv = (ch: string) => clockAdvance(ctx, ch, size);
  const total = clockWidth(ctx, s, size);
  let cx = align === 'center' ? x - total / 2 : align === 'right' || align === 'end' ? x - total : x;
  const dot = Math.max(1.6, size * 0.13), gap = size * 0.19, dy = y + M.mid;
  for (const ch of s) {
    const a = adv(ch);
    if (ch === ':') {
      for (const oy of [-gap, gap]) {
        if (outline) { ctx.fillStyle = outline; ctx.fillRect(cx + a / 2 - dot / 2 - 1.2, dy + oy - dot / 2 - 1.2, dot + 2.4, dot + 2.4); }
        ctx.fillStyle = color; ctx.fillRect(cx + a / 2 - dot / 2, dy + oy - dot / 2, dot, dot);
      }
    } else text(ctx, ch, cx + a / 2, y, { size, weight: 800, family: UI_NUM, color, align: 'center', ...(outline ? { outline, outlineW: Math.max(2, size * 0.12) } : {}) });
    cx += a;
  }
  return total;
}
/** Clock digits on an LCD well (the mission clock, the title's HOLD FOR): the poster clock face. */
export function lcdDigits(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center') {
  clockDigits(ctx, s, x, y, size, color, align);
}

function lamp(ctx: CanvasRenderingContext2D, x: number, y: number, color: string | null) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill();
  if (color) {
    ctx.globalAlpha = 0.35; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x - 0.9, y - 0.9, 1, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = '#3A322B'; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
  }
}

interface Tag { label: string; fg: string; bg?: string; line?: string; }
function tag(ctx: CanvasRenderingContext2D, rightX: number, cy: number, t: Tag) {
  const w = measure(ctx, t.label, MIN_TEXT, 800, UI_FONT, 0.6) + 9, h = 12, x = rightX - w;
  if (t.bg) { ctx.fillStyle = t.bg; rr(ctx, x, cy - h / 2, w, h, 2.5); ctx.fill(); }
  if (t.line) { ctx.strokeStyle = t.line; ctx.lineWidth = 1; rr(ctx, x + 0.5, cy - h / 2 + 0.5, w - 1, h - 1, 2.5); ctx.stroke(); }
  text(ctx, t.label, x + w / 2, cy + 0.5, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: t.fg, align: 'center' });
}

// ---- stat glyphs -----------------------------------------------------------------------------
export type StatIcon = 'air' | 'inf' | 'armor' | 'missile' | 'acc' | 'clock';
/** Tiny flat silhouettes for the after-action report (about 18 x 12 px). */
export function statIcon(ctx: CanvasRenderingContext2D, kind: StatIcon, cx: number, cy: number, color: string, s = 1) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (kind) {
    case 'air': // side-view transport: fuselage, tail fin, swept wing
      ctx.beginPath(); ctx.ellipse(0.5, 0, 8.5, 2.4, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-8.5, -6); ctx.lineTo(-5.8, -6); ctx.lineTo(-3, -1.2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2.5, -0.5); ctx.lineTo(-3.5, 5); ctx.lineTo(-1, 5); ctx.lineTo(5, 0.5); ctx.closePath(); ctx.fill();
      break;
    case 'inf': // helmeted trooper bust
      ctx.beginPath(); ctx.arc(0, -2.2, 4, Math.PI, 0); ctx.fill();
      rr(ctx, -5.6, -2.6, 11.2, 1.6, 0.8); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -0.6, 2.4, 0, Math.PI); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-5.5, 6); ctx.quadraticCurveTo(-5.2, 2, 0, 2); ctx.quadraticCurveTo(5.2, 2, 5.5, 6); ctx.closePath(); ctx.fill();
      break;
    case 'armor': // tank: tracks, hull, turret, barrel
      rr(ctx, -8.5, 1, 15, 4.6, 2.3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7.5, 1.5); ctx.lineTo(-6, -1.6); ctx.lineTo(5, -1.6); ctx.lineTo(6.5, 1.5); ctx.closePath(); ctx.fill();
      rr(ctx, -4.5, -5, 7.5, 4, 1.6); ctx.fill();
      ctx.fillRect(2, -4, 7.5, 1.4);
      break;
    case 'missile': // missile, nose down-left, with a strike-through: stopped
      ctx.save(); ctx.rotate(-0.45);
      rr(ctx, -6.5, -1.4, 12, 2.8, 1.4); ctx.fill();
      ctx.beginPath(); ctx.moveTo(5.3, -1.4); ctx.lineTo(8.5, 0); ctx.lineTo(5.3, 1.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6.5, -1.2); ctx.lineTo(-8.8, -3.8); ctx.lineTo(-4.5, -1.2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6.5, 1.2); ctx.lineTo(-8.8, 3.8); ctx.lineTo(-4.5, 1.2); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, 5.5); ctx.lineTo(6, -5.5); ctx.stroke();
      break;
    case 'acc': // gunsight ring
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, TAU); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(0, -3); ctx.moveTo(0, 3); ctx.lineTo(0, 7);
      ctx.moveTo(-7, 0); ctx.lineTo(-3, 0); ctx.moveTo(3, 0); ctx.lineTo(7, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 1.1, 0, TAU); ctx.fill();
      break;
    case 'clock':
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0.5, 5.2, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(0, -2.6); ctx.moveTo(0, 0.5); ctx.lineTo(2.4, 1.8); ctx.stroke();
      break;
  }
  ctx.restore();
}

// ---- service ribbons ---------------------------------------------------------------------------
/** Woven stripe layout for a ribbon bar, symmetric like a real service ribbon: [edge | pin | field
 *  with a centre pin | pin | edge], built from each ribbon's three colours (edge, field, pin). */
const RIBBON_BANDS: ReadonlyArray<readonly [number, number, 0 | 1 | 2]> = [
  [0, 0.17, 0], [0.17, 0.26, 2], [0.26, 0.45, 1], [0.45, 0.55, 2], [0.55, 0.74, 1], [0.74, 0.83, 2], [0.83, 1, 0]
];
/** A service ribbon on its brass mounting bar: woven stripes, a satin sheen and a small metal clasp at
 *  the centre. Used on the title rack, the victory banner and anywhere a ribbon is awarded. */
export function medalRibbon(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stripes: readonly [string, string, string]) {
  ctx.save();
  // contact shadow + brass mount, 1.5 px proud of the fabric
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x - 1, y, w + 3, h + 3, 2); ctx.fill();
  const mount = ctx.createLinearGradient(0, y - 1.5, 0, y + h + 1.5);
  mount.addColorStop(0, UI.brassHi); mount.addColorStop(0.5, UI.brass); mount.addColorStop(1, UI.brassLo);
  ctx.fillStyle = mount; rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, 2); ctx.fill();
  ctx.fillStyle = UI.edge; ctx.fillRect(x - 0.5, y - 0.5, w + 1, h + 1);
  // fabric
  for (const [a, b, c] of RIBBON_BANDS) {
    const x0 = Math.round((x + w * a) * 2) / 2, x1 = Math.round((x + w * b) * 2) / 2;
    ctx.fillStyle = stripes[c]; ctx.fillRect(x0, y, x1 - x0, h);
  }
  // weave: faint vertical threads, then a satin sheen on the top third and shade along the bottom
  ctx.fillStyle = 'rgba(0,0,0,0.09)';
  for (let tx = x + 1; tx < x + w; tx += 2) ctx.fillRect(tx, y, 0.6, h);
  const sheen = ctx.createLinearGradient(0, y, 0, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.34)'); sheen.addColorStop(0.32, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.62, 'rgba(0,0,0,0)'); sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = sheen; ctx.fillRect(x, y, w, h);
  // metal clasp: a small brass bar across the centre pin, standing just proud of the ribbon
  const cw = Math.max(4, Math.round(w * 0.13)), cx = x + w / 2 - cw / 2, cy = y - 1.5, ch = h + 3;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, cx + 0.6, cy + 0.9, cw, ch, 1.2); ctx.fill();
  const clasp = ctx.createLinearGradient(cx, 0, cx + cw, 0);
  clasp.addColorStop(0, UI.brassLo); clasp.addColorStop(0.35, '#FFF0C8'); clasp.addColorStop(0.7, UI.brass); clasp.addColorStop(1, UI.brassLo);
  ctx.fillStyle = clasp; rr(ctx, cx, cy, cw, ch, 1.2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,18,8,0.75)'; ctx.lineWidth = 0.8; rr(ctx, cx + 0.4, cy + 0.4, cw - 0.8, ch - 0.8, 1); ctx.stroke();
  ctx.fillStyle = 'rgba(60,36,14,0.7)'; ctx.fillRect(cx + 1, y + h / 2 - 0.4, cw - 2, 0.8);
  ctx.restore();
}

/** A small padlock glyph (shackle + body with a keyhole), centred on (cx, cy). */
export function lockGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  ctx.save();
  const bw = 6.4 * s, bh = 4.8 * s, by = cy - bh / 2 + 1.4 * s;
  ctx.strokeStyle = color; ctx.lineWidth = 1.3 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 2 * s, by + 0.2); ctx.lineTo(cx - 2 * s, by - 1.4 * s); ctx.arc(cx, by - 1.4 * s, 2 * s, Math.PI, 0); ctx.lineTo(cx + 2 * s, by + 0.2); ctx.stroke();
  ctx.fillStyle = color; rr(ctx, cx - bw / 2, by, bw, bh, 1 * s); ctx.fill();
  ctx.fillStyle = 'rgba(10,6,4,0.85)';
  ctx.beginPath(); ctx.arc(cx, by + bh * 0.42, 0.75 * s, 0, TAU); ctx.fill();
  ctx.fillRect(cx - 0.35 * s, by + bh * 0.42, 0.7 * s, bh * 0.36);
  ctx.restore();
}

/** A ribbon not yet earned: its outline pressed into the plate (dark upper lip, lit lower lip, the edge
 *  bands' seams) on a faintly lit brass floor, with a padlock stamped where the clasp would sit. Reads as
 *  an empty medal slot waiting for its ribbon, never as a missing asset. */
export function lockedRibbon(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, padlock = true) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x - 1, y - 1, w + 2, h + 2, 2); ctx.fill();
  const floor = ctx.createLinearGradient(0, y, 0, y + h);
  floor.addColorStop(0, 'rgba(235,203,139,0.1)'); floor.addColorStop(1, 'rgba(235,203,139,0.27)');
  ctx.fillStyle = floor; ctx.fillRect(x, y, w, h);
  // seams where the edge bands would meet the field
  for (const a of [0.17, 0.83]) {
    const sx = Math.round((x + w * a) * 2) / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(sx, y + 1, 0.8, h - 1.5);
    ctx.fillStyle = 'rgba(255,232,190,0.16)'; ctx.fillRect(sx + 0.8, y + 1, 0.6, h - 1.5);
  }
  // embossed lips: shadow along the top and left, light along the bottom and right
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.beginPath(); ctx.moveTo(x + 0.5, y + h - 0.5); ctx.lineTo(x + 0.5, y + 0.5); ctx.lineTo(x + w - 0.5, y + 0.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,232,190,0.38)';
  ctx.beginPath(); ctx.moveTo(x + 1, y + h + 0.5); ctx.lineTo(x + w + 0.5, y + h + 0.5); ctx.lineTo(x + w + 0.5, y + 1); ctx.stroke();
  // padlock where the clasp would sit, with a crisp cast shadow
  if (padlock) {
    const s = Math.min(1.15, h / 10.5);
    lockGlyph(ctx, x + w / 2 + 0.6, y + h / 2 + 0.8, s, 'rgba(0,0,0,0.7)');
    lockGlyph(ctx, x + w / 2, y + h / 2, s, 'rgba(232,204,150,0.95)');
  }
  ctx.restore();
}

/** A citation forfeited this run: the slot's ribbon scorched to a dark char, struck through in red. */
function forfeitRibbon(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 1, y - 1, w + 2, h + 2, 2); ctx.fill();
  ctx.fillStyle = '#2E241D'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,120,80,0.12)';
  for (const a of [0.17, 0.45, 0.55, 0.83]) ctx.fillRect(Math.round((x + w * a) * 2) / 2, y + 1, 0.8, h - 2);
  ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 2, y + h - 1.5); ctx.lineTo(x + w - 2, y + 1.5); ctx.stroke();
  ctx.restore();
}

// ---- console modules -------------------------------------------------------------------------
function phaseProgress(g: Game, i: number) {
  const s = PHASES[i]!.start, e = PHASES[i + 1]?.start ?? MISSION_SECONDS;
  return clamp((g.elapsed - s) / (e - s), 0, 1);
}

const PIPS = { gap: 3, h: 6, skew: 2.5 } as const;
const MIS = { lcdX: 8, lcdY: 12, lcdW: 84, lcdH: 38, colX: 101, pipY: 40 } as const;
function pipPath(ctx: CanvasRenderingContext2D, bx: number, py: number, fx0: number, fx1: number) {
  const { skew, h } = PIPS;
  ctx.beginPath();
  ctx.moveTo(bx + fx0 + skew, py); ctx.lineTo(bx + fx1 + skew, py); ctx.lineTo(bx + fx1, py + h); ctx.lineTo(bx + fx0, py + h); ctx.closePath();
}
function pipGeometry(x: number, w: number) {
  const n = PHASES.length, px = x + MIS.colX, segW = (x + w - 9 - px - PIPS.skew - PIPS.gap * (n - 1)) / n;
  return { n, px, segW };
}
function missionChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
  consolePanel(c, x, y, w, h, title);
  lcd(c, x + MIS.lcdX, y + MIS.lcdY, MIS.lcdW, MIS.lcdH);
  const { n, px, segW } = pipGeometry(x, w), py = y + MIS.pipY;
  for (let i = 0; i < n; i++) {
    const bx = px + i * (segW + PIPS.gap);
    c.fillStyle = 'rgba(0,0,0,0.5)'; pipPath(c, bx, py, 0, segW); c.fill();
    c.strokeStyle = 'rgba(255,230,190,0.16)'; c.lineWidth = 1; pipPath(c, bx, py, 0, segW); c.stroke();
  }
}
function missionModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  const lost = g.status === 'lost', relief = g.status === 'relief', won = relief && g.reliefPhase >= 2;
  const remain = Math.max(0, Math.ceil(MISSION_SECONDS - g.elapsed));
  const finalPush = g.status === 'active' && remain <= 30;
  if (lost) panelAlert(ctx, x, y, w, h, 0.55, 'MISSION');
  ctx.textBaseline = 'middle';
  const sx = x + MIS.lcdX, sy = y + MIS.lcdY, sw = MIS.lcdW, sh = MIS.lcdH;
  let digits = fmt(remain), col: string = UI.amber;
  if (relief) { digits = fmt(MISSION_SECONDS); col = COLORS.relief; }
  else if (lost) { digits = fmt(g.heldFor); col = COLORS.critical; }
  else if (finalPush) col = blink(7) > 0.5 ? COLORS.relief : UI.text;
  lcdDigits(ctx, digits, sx + sw / 2, sy + sh / 2 + 5, 23, col);
  text(ctx, relief || lost ? 'TIME HELD' : 'T-MINUS', sx + 6, sy + 7, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: UI.lcdLabel });

  const rx = x + MIS.colX, rw = x + w - 9 - rx;
  let l1: string, l2: string, l3: string, c2: string = UI.text, c3: string = UI.label;
  if (relief) {
    l1 = 'STATUS'; l2 = won ? 'MISSION COMPLETE' : 'RELIEF INBOUND'; c2 = won ? COLORS.relief : UI.amber;
    l3 = won ? 'ALL CLEAR' : 'STRIKE WING'; c3 = won ? COLORS.relief : UI.label;
  } else if (lost) {
    l1 = 'STATUS'; l2 = 'POSITION LOST'; c2 = COLORS.critical; l3 = `${fmt(Math.ceil(MISSION_SECONDS - g.heldFor))} SHORT`; c3 = '#FF8FA8';
  } else {
    const idx = Math.max(0, g.phaseIndex), next = PHASES[idx + 1];
    l1 = `PHASE ${idx + 1}/${PHASES.length}`; l2 = PHASES[idx]!.name;
    l3 = next ? `NEXT ${fmt(next.start - g.elapsed)}` : 'FINAL STAND';
    if (!next) c3 = finalPush ? COLORS.relief : UI.amber;
  }
  const l1w = measure(ctx, l1, 8, 800, UI_FONT, 0.6);
  text(ctx, l1, rx, y + 16, { size: 8, weight: 800, spacing: 0.6, color: UI.label });
  text(ctx, l3, x + w - 9, y + 16, { size: 8, weight: 800, spacing: 0.6, color: c3, align: 'right', maxW: rw - l1w - 6 });
  text(ctx, l2, rx, y + 29.5, { size: 13, weight: 800, spacing: 0.3, color: c2, maxW: rw, family: UI_DISPLAY });

  // Phase pips: skewed armour segments, one per phase (wells are in the cached chrome).
  const { n, px, segW } = pipGeometry(x, w), py = y + MIS.pipY, skew = PIPS.skew;
  const cur = Math.max(0, g.phaseIndex);
  for (let i = 0; i < n; i++) {
    const k = relief ? 1 : phaseProgress(g, i), bx = px + i * (segW + PIPS.gap);
    let fill: string = UI.brass;
    if (relief) fill = COLORS.relief;
    else if (lost && i === cur) fill = COLORS.critical;
    else if (i === cur) fill = UI.amber;
    else if (lost) fill = 'rgba(195,154,86,0.55)';
    if (k > 0) { ctx.fillStyle = fill; pipPath(ctx, bx, py, 0, Math.max(skew, segW * k)); ctx.fill(); }
    if (i === cur && !relief && !lost && k > 0 && k < 1) {
      ctx.fillStyle = `rgba(255,250,230,${0.55 + 0.45 * blink(8)})`; ctx.fillRect(bx + segW * k + skew * 0.5 - 1, py - 1, 2, PIPS.h + 2);
    }
  }
}

function heatMeter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, heat: HeatState, warn: number, color: string, active: boolean) {
  const n = 12, gap = 1.5, sw = (w - gap * (n - 1)) / n, v = clamp(heat.value, 0, 1);
  const flash = heat.overheated ? blink(16) : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 2, y - 2, w + 4, h + 4, 2.5); ctx.fill();
  for (let i = 0; i < n; i++) {
    const t0 = i / n, f = clamp((v - t0) * n, 0, 1), bx = x + i * (sw + gap);
    ctx.fillStyle = 'rgba(255,236,205,0.09)'; ctx.fillRect(bx, y, sw, h);
    if (f <= 0) continue;
    let c = t0 >= 0.86 ? COLORS.heatHot : t0 >= warn ? COLORS.warning : color;
    if (heat.overheated) c = flash > 0.5 ? '#FFFFFF' : COLORS.heatHot;
    ctx.globalAlpha = active || heat.overheated ? 1 : 0.6;
    ctx.fillStyle = c; ctx.fillRect(bx, y, sw * f, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(bx, y, sw * f, 1.5);
    ctx.globalAlpha = 1;
  }
  // warn threshold notch
  const wx = x + w * warn;
  ctx.fillStyle = UI.brassHi;
  ctx.beginPath(); ctx.moveTo(wx - 2.5, y - 4.5); ctx.lineTo(wx + 2.5, y - 4.5); ctx.lineTo(wx, y - 1.5); ctx.closePath(); ctx.fill();
}

const CHIP = { y: 12, h: 38 } as const;
function weaponChip(ctx: CanvasRenderingContext2D, g: Game, which: WeaponMode, x: number, y: number, w: number, h: number) {
  const playing = g.status === 'active';
  const selected = g.weapon === which, active = selected && playing;
  const heat = which === 'aa' ? g.aaHeat : g.mortarHeat;
  const warn = which === 'aa' ? WEAPONS.aa.warn : WEAPONS.mortar.warn;
  const color = which === 'aa' ? COLORS.friendly : COLORS.mortar;
  const vent = !selected ? g.ventFlash : 0;
  if (active) {
    ctx.globalAlpha = 0.1; ctx.fillStyle = color; rr(ctx, x, y, w, h, 4); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = heat.overheated ? COLORS.heatHot : color; ctx.lineWidth = 1.5; rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 3.5); ctx.stroke();
  }
  if (vent > 0.02) {
    ctx.fillStyle = `rgba(235,248,255,${vent * 0.2})`; rr(ctx, x, y, w, h, 4); ctx.fill();
    ctx.strokeStyle = `rgba(235,248,255,${vent})`; ctx.lineWidth = 1.5; rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 3.5); ctx.stroke();
  }
  const r1 = y + 11;
  lamp(ctx, x + 10, r1, active ? (heat.overheated ? COLORS.heatHot : color) : null);
  text(ctx, which === 'aa' ? 'AA GUN' : 'MORTAR', x + 19, r1 + 0.5, { size: 11.5, weight: 800, spacing: 0.6, color: active ? UI.text : UI.label, family: UI_DISPLAY });

  let t: Tag;
  if (g.status === 'relief') t = { label: 'SAFE', fg: COLORS.relief, line: 'rgba(125,240,200,0.6)' };
  else if (g.status === 'lost') t = { label: 'OFFLINE', fg: COLORS.critical, line: 'rgba(255,61,110,0.6)' };
  else if (heat.overheated) t = blink(16) > 0.5 ? { label: 'VENTING', fg: '#FFFFFF', bg: COLORS.heatHot } : { label: 'VENTING', fg: COLORS.heatHot, bg: 'rgba(255,79,56,0.18)', line: COLORS.heatHot };
  else if (vent > 0.08) t = { label: 'VENTED', fg: UI.ink, bg: `rgba(235,248,255,${0.5 + vent * 0.5})` };
  else if (active) t = heat.value > warn ? { label: 'HOT', fg: UI.ink, bg: COLORS.warning } : { label: 'ARMED', fg: UI.ink, bg: color };
  else t = heat.value > 0.03 ? { label: 'COOLING', fg: UI.label, line: 'rgba(220,202,170,0.55)' } : { label: 'READY', fg: UI.label, line: 'rgba(220,202,170,0.4)' };
  tag(ctx, x + w - 6, r1, t);

  // Row 2 reads "HEAT [meter] 37%": the small-caps row label names the gauge and its number.
  const r2 = y + 27;
  const pct = Math.round(clamp(heat.value, 0, 1) * 100);
  const pc = heat.overheated ? COLORS.heatHot : heat.value > 0.86 ? COLORS.heatHot : heat.value > warn ? COLORS.warning : active ? UI.text : UI.muted;
  text(ctx, 'HEAT', x + 9, r2 + 0.5, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: active ? UI.label : UI.muted });
  const mx = x + 9 + measure(ctx, 'HEAT', MIN_TEXT, 800, UI_FONT, 0.6) + 6, pctW = measure(ctx, '100%', 10.5, 800, UI_NUM);
  heatMeter(ctx, mx, r2 - 3, x + w - 7 - pctW - 6 - mx, 6, heat, warn, color, active);
  text(ctx, `${pct}%`, x + w - 7, r2 + 0.5, { size: 10.5, weight: 800, family: UI_NUM, color: pc, align: 'right' });
}

function armsChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  consolePanel(c, x, y, w, h, 'ARMAMENT');
  c.textBaseline = 'middle';
  infoTab(c, x + w - 9, y, [['SPACE', UI.text], [' · SWAP', UI.label]]);
  const cw = (w - 22) / 2;
  for (const cx of [x + 8, x + 14 + cw]) well(c, cx, y + CHIP.y, cw, CHIP.h);
}
function armsModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number) {
  ctx.textBaseline = 'middle';
  const cw = (w - 22) / 2;
  weaponChip(ctx, g, 'aa', x + 8, y + CHIP.y, cw, CHIP.h);
  weaponChip(ctx, g, 'mortar', x + 14 + cw, y + CHIP.y, cw, CHIP.h);
}

function sandbag(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, rot = 0) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); if (rot) ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, -w / 2, -h / 2 + 1, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fill; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,245,220,0.28)'; rr(ctx, -w / 2 + 1.5, -h / 2 + 0.8, w - 3, h * 0.34, h * 0.2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.55)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(0, -h / 2 + 1); ctx.lineTo(0, h / 2 - 1); ctx.stroke();
  ctx.restore();
}

function positionModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  const crit = g.integrity === 1 && g.status === 'active';
  const hitFlash = clamp(g.damageVignette, 0, 1);
  panelAlert(ctx, x, y, w, h, crit ? 0.4 + 0.6 * blink(6) : hitFlash * 0.9, 'POSITION');
  ctx.textBaseline = 'middle';
  let status = 'INTACT', sc: string = COLORS.relief, fill: string | null = null;
  if (g.status === 'relief') status = g.integrity >= 3 ? 'INTACT' : 'HELD';
  else if (g.status === 'lost' || g.integrity <= 0) { status = 'OVERRUN'; sc = COLORS.critical; fill = COLORS.critical; }
  else if (g.integrity === 1) { status = 'CRITICAL'; sc = COLORS.critical; fill = blink(6) > 0.5 ? COLORS.critical : null; }
  else if (g.integrity === 2) { status = 'DAMAGED'; sc = COLORS.warning; }
  infoTab(ctx, x + w - 9, y, [[status, sc]], fill);

  const slots = 3, gap = 5, sw = (w - 16 - gap * (slots - 1)) / slots, sh = CHIP.h, sy = y + CHIP.y;
  for (let i = 0; i < slots; i++) {
    const sx = x + 8 + i * (sw + gap), up = i < g.integrity;
    ctx.fillStyle = up ? UI.well : 'rgba(70,10,22,0.55)'; rr(ctx, sx, sy, sw, sh, 4); ctx.fill();
    ctx.strokeStyle = up ? (crit ? `rgba(255,61,110,${0.35 + 0.5 * blink(6)})` : 'rgba(255,236,205,0.13)') : 'rgba(255,61,110,0.55)';
    ctx.lineWidth = 1; rr(ctx, sx + 0.5, sy + 0.5, sw - 1, sh - 1, 3.5); ctx.stroke();
    const bw = 10, bh = 7, cx = sx + sw / 2, base = sy + sh - 9;
    if (up) {
      // three-row sandbag emplacement
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, base + bh / 2 + 1.5, 16, 2.5, 0, 0, TAU); ctx.fill();
      for (let c = 0; c < 3; c++) sandbag(ctx, cx - 1.5 * bw - 1 + c * (bw + 1), base - bh / 2, bw, bh, c === 1 ? UI.bag : '#D0AE6E');
      for (let c = 0; c < 2; c++) sandbag(ctx, cx - bw - 0.5 + c * (bw + 1), base - bh * 1.5 - 0.5, bw, bh, UI.bag);
      sandbag(ctx, cx - bw / 2, base - bh * 2.5 - 1, bw, bh, '#E3C487');
    } else {
      // blown emplacement: scorched crater, charred bags slumped and scattered, a red strike-through
      text(ctx, 'LOST', cx, sy + 8, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: COLORS.critical, align: 'center' });
      ctx.fillStyle = 'rgba(12,4,3,0.75)'; ctx.beginPath(); ctx.ellipse(cx, base + 2, sw * 0.42, 4, 0, 0, TAU); ctx.fill();
      sandbag(ctx, cx - 14, base - 2, bw, bh - 1.5, UI.charred, -0.28);
      sandbag(ctx, cx - 3, base, bw, bh - 2, '#5B4734', 0.1);
      sandbag(ctx, cx + 5, base - 4, bw - 1.5, bh - 2, UI.charred, 0.7);
      ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx + 7, sy + 15); ctx.lineTo(sx + sw - 7, sy + sh - 6); ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
}

// ---- citations (replace the controls placard once the opening tutorial is done) ---------------
// The right slot does not run a body count during play (that reads as a shooting gallery; the full
// tally waits for the after-action report). It tracks the four service ribbons this run is still in
// line for instead: woven in as they qualify, padlocked while open, scorched once forfeited.
interface CitationState { p: number; lost: boolean; }
/** Live standing of one ribbon, mirroring Game.awardRibbons: p is progress (1 = qualifying now). */
export function citationState(g: Game, id: RibbonId): CitationState {
  switch (id) {
    case 'ironRidge': return { p: g.integrity >= 3 ? 1 : 0, lost: g.integrity < 3 };
    case 'domino': return { p: g.didDominoOrCrush ? 1 : 0, lost: false };
    case 'coldSteel': return { p: g.everOverheated ? 0 : clamp(g.hotSwapVents / 3, 0, 1), lost: g.everOverheated };
    case 'interceptor': return { p: (g.downedLoadedTransport ? 0.5 : 0) + (g.interceptedMissile ? 0.5 : 0), lost: false };
  }
}
/** How a citation shows on the console. Nothing is EARNED until the mission is won (Game.earnedRibbons);
 *  during play a citation the run currently qualifies for is only ON TRACK (provisional), never earned. */
type CiteMark = 'earned' | 'track' | 'partial' | 'open' | 'lost';
interface CiteView { mark: CiteMark; p: number; status: string; }
/** Steps behind each partly met citation (Game.awardRibbons): three hot-swap vents; a transport and a missile. */
const CITE_STEPS: Readonly<Partial<Record<RibbonId, number>>> = { coldSteel: 3, interceptor: 2 };
export function citationView(g: Game, id: RibbonId): CiteView {
  if (g.earnedRibbons.includes(id)) return { mark: 'earned', p: 1, status: 'EARNED' };
  const s = citationState(g, id);
  const decided = g.status === 'lost' || (g.status === 'relief' && g.reliefPhase >= 2);
  if (s.lost) return { mark: 'lost', p: 0, status: 'LOST' };
  if (decided) return { mark: 'open', p: 0, status: 'MISSED' };
  if (s.p >= 1) return { mark: 'track', p: 1, status: 'ON TRACK' };
  if (s.p > 0) { const n = CITE_STEPS[id] ?? 2; return { mark: 'partial', p: s.p, status: `${Math.round(s.p * n)} OF ${n}` }; }
  return { mark: 'open', p: 0, status: 'OPEN' };
}
/** A provisional ribbon: an empty slot with its stripes ghosted in (dimmed, up to `p` of its width) and a
 *  dashed outline, so it reads as pencilled in, not yet pinned. */
function provisionalRibbon(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stripes: readonly [string, string, string], p: number, line: string) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 1, y - 1, w + 2, h + 2, 2); ctx.fill();
  ctx.fillStyle = 'rgba(235,203,139,0.08)'; ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w * clamp(p, 0, 1), h); ctx.clip();
  ctx.globalAlpha *= 0.42;
  for (const [a, b, c] of RIBBON_BANDS) {
    const x0 = Math.round((x + w * a) * 2) / 2, x1 = Math.round((x + w * b) * 2) / 2;
    ctx.fillStyle = stripes[c]; ctx.fillRect(x0, y, x1 - x0, h);
  }
  ctx.restore();
  ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.setLineDash([2.5, 1.5]);
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  ctx.restore();
}
/** Earned: a small enamel check badge pinned on the ribbon's corner. */
function checkBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r = 4.4) {
  ctx.fillStyle = UI.edge; ctx.beginPath(); ctx.arc(cx, cy, r + 1.2, 0, TAU); ctx.fill();
  ctx.fillStyle = COLORS.relief; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = UI.ink; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy + 0.1); ctx.lineTo(cx - r * 0.12, cy + r * 0.42); ctx.lineTo(cx + r * 0.52, cy - r * 0.4); ctx.stroke();
  ctx.lineCap = 'butt';
}
const CITE = { rbW: 21, rbH: 10, pad: 6, gap: 8 } as const;
function citationsChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  consolePanel(c, x, y, w, h, 'CITATIONS');
  c.textBaseline = 'middle';
  infoTab(c, x + w - 9, y, [['H', UI.text], [' CONTROLS', UI.label]]);  // the collapsed placard
  const wx = x + 8, wy = y + 11, ww = w - 16, wh = h - 18;
  well(c, wx, wy, ww, wh);
  c.fillStyle = 'rgba(255,236,205,0.08)';
  c.fillRect(wx + ww / 2 - 0.5, wy + 5, 1, wh - 10);
}
/** Each slot: the ribbon (pinned, pencilled in, padlocked or scorched), its name and its standing word. */
function citationsModule(c: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  c.textBaseline = 'middle';
  const wx = x + 8, wy = y + 11, ww = w - 16, wh = h - 18;
  const { rbW, rbH, pad, gap } = CITE, cw = (ww - pad * 2 - gap) / 2;
  RIBBONS.forEach((r, i) => {
    const v = citationView(g, r.id), col = i % 2, row = Math.floor(i / 2);
    const cx = wx + pad + col * (cw + gap), cy = wy + wh * (row === 0 ? 0.255 : 0.745), by = cy - rbH / 2;
    if (v.mark === 'lost') forfeitRibbon(c, cx, by, rbW, rbH);
    else if (v.mark === 'earned') { medalRibbon(c, cx, by, rbW, rbH, r.stripes); checkBadge(c, cx + rbW - 3, by + 0.5, 4); }
    else if (v.mark === 'open') lockedRibbon(c, cx, by, rbW, rbH, true);
    else provisionalRibbon(c, cx, by, rbW, rbH, r.stripes, v.p, v.mark === 'track' ? 'rgba(125,240,200,0.85)' : 'rgba(220,202,170,0.6)');
    const lx = cx + rbW + 7, maxW = cw - rbW - 7, ny = cy - 4.2, sy = cy + 5.2;
    const nameCol = v.mark === 'earned' ? UI.text : v.mark === 'lost' ? 'rgba(255,143,168,0.6)' : v.mark === 'open' ? UI.muted : UI.label;
    text(c, r.label, lx, ny, { size: 8, weight: 800, spacing: 0.3, color: nameCol, maxW });
    if (v.mark === 'lost') {
      const lw = Math.min(maxW, measure(c, r.label, 8, 800, UI_FONT, 0.3));
      c.fillStyle = 'rgba(255,61,110,0.85)'; c.fillRect(lx - 1, ny - 0.4, lw + 2, 1.2);
    }
    const stCol = v.mark === 'earned' ? GILT.hi : v.mark === 'track' ? COLORS.relief : v.mark === 'lost' ? '#FF7A99' : v.mark === 'partial' ? UI.amber : 'rgba(191,169,140,0.85)';
    text(c, v.status, lx, sy, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: stCol, maxW });
  });
}

// ---- after-action report (victory / defeat) ----------------------------------------------------
// One set of six stats, two documents. On a win the console row becomes a UNIT CITATION: gilt brass on
// teal enamel, gold plaques. On a loss it becomes a typed AFTER-ACTION REPORT: a scorched paper form
// clipped into the brass frame, typewriter entries, red stamp ink.
interface ReportStat {
  icon: StatIcon; label: string; value: (g: Game) => number; format?: (v: number) => string; none?: (g: Game) => boolean; lcd?: boolean;
}
const REPORT_STATS: ReadonlyArray<ReportStat> = [
  { icon: 'clock', label: 'TIME HELD', lcd: true, value: g => g.status === 'relief' ? MISSION_SECONDS : g.heldFor, format: fmt },
  { icon: 'air', label: 'AIRCRAFT DOWNED', value: g => g.stats.aircraftDowned },
  { icon: 'inf', label: 'INFANTRY', value: g => g.stats.troopersKilled },
  { icon: 'armor', label: 'ARMOR', value: g => g.stats.tanksDestroyed },
  { icon: 'missile', label: 'MISSILES STOPPED', value: g => g.stats.missilesIntercepted },
  {
    icon: 'acc', label: 'ACCURACY', format: v => `${Math.round(v)}%`, none: g => g.stats.shotsFired <= 0,
    value: g => g.stats.shotsFired > 0 ? 100 * clamp(g.stats.shotsHit / g.stats.shotsFired, 0, 1) : 0
  }
];
const reportChipW = () => (REPORT.w - 16 - 6 * (REPORT_STATS.length - 1)) / REPORT_STATS.length;

/** Victory palette: gilt and teal enamel. */
const GILT = { hi: '#FFE9A6', mid: '#E6B653', lo: '#9A6A1E', ink: '#3B2508' } as const;
const ENAMEL = { top: '#124B4C', bot: '#082729' } as const;
/** Defeat palette: aged telegram paper, typewriter ink, red stamp ink. */
const PAPER = { top: '#EDE2C6', bot: '#D9C7A0', ink: '#2A1E15', soft: 'rgba(42,30,21,0.7)', head: 'rgba(42,30,21,0.86)', rule: 'rgba(78,54,32,0.5)', stamp: '#B5122F' } as const;

function reportShadow(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.fillStyle = 'rgba(10,5,3,0.32)'; rr(c, x - 1, y + 2, w + 2, h + 3, 7); c.fill();
  c.fillStyle = 'rgba(8,4,2,0.5)'; rr(c, x + 1, y + 2.5, w, h, 6); c.fill();
}
function citationReportChrome(c: CanvasRenderingContext2D, y: number, h: number) {
  const { x, w } = REPORT;
  reportShadow(c, x, y, w, h);
  brassFrame(c, x, y, w, h, 6, UI.brass, 41);
  paintedFace(c, x + 2, y + 2, w - 4, h - 4, 4.5, ENAMEL.top, ENAMEL.bot, 41, 0.26);
  c.strokeStyle = 'rgba(255,226,150,0.22)'; c.lineWidth = 1; rr(c, x + 4.5, y + 4.5, w - 9, h - 9, 3.5); c.stroke();
  rivet(c, x + 5.5, y + h - 5.5, 1.6); rivet(c, x + w - 5.5, y + 5.5, 1.6); rivet(c, x + w - 5.5, y + h - 5.5, 1.6);
  nameplate(c, x + 9, y - TAB.lift, 'AFTER-ACTION REPORT');
  c.textBaseline = 'middle';
  infoTab(c, x + w - 9, y, [['RIDGE HELD', COLORS.relief], [' · RELIEVED AT 6:00', UI.label]]);
  const cw = reportChipW();
  REPORT_STATS.forEach((s, i) => {
    const cx = x + 8 + i * (cw + 6);
    well(c, cx, y + CHIP.y, cw, CHIP.h, 'rgba(235,203,139,0.34)');
    // an engraved gilt rule with a centre lozenge, like a presentation plaque
    c.fillStyle = GILT.mid; c.globalAlpha = 0.8; c.fillRect(cx + 12, y + CHIP.y + 3.5, cw - 24, 1); c.globalAlpha = 1;
    const mx = cx + cw / 2, my = y + CHIP.y + 4;
    c.fillStyle = GILT.hi; c.beginPath(); c.moveTo(mx - 3.5, my); c.lineTo(mx, my - 2); c.lineTo(mx + 3.5, my); c.lineTo(mx, my + 2); c.closePath(); c.fill();
    text(c, s.label, mx, y + CHIP.y + 12, { size: 8, weight: 800, spacing: 0.6, color: GILT.hi, align: 'center', maxW: cw - 10 });
  });
}

/** Paper face: aged cream stock with the painted grain as fibre, scorched toward its edges. Fills the
 *  current path (built by the caller); (x, y, w, h) is its bounding box. */
function paperFace(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, burn = 1, stock: readonly [string, string] = [PAPER.top, PAPER.bot]) {
  const pg = c.createLinearGradient(0, y, 0, y + h);
  pg.addColorStop(0, stock[0]); pg.addColorStop(1, stock[1]);
  c.save();
  c.clip();
  c.fillStyle = pg; c.fillRect(x, y, w, h);
  c.beginPath(); c.rect(x, y, w, h); paintGrain(c, x, y, w, h, 0.34, seed);
  // edge scorch: four short falloffs (top / bottom / left / right), deepest at the corners
  const e = 11 * burn, col = (a: number) => `rgba(96,52,18,${a})`;
  const strip = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
    const gr = c.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, col(0.5 * burn)); gr.addColorStop(0.45, col(0.14 * burn)); gr.addColorStop(1, col(0));
    c.fillStyle = gr; c.fillRect(rx, ry, rw, rh);
  };
  strip(0, y, 0, y + e, x, y, w, e); strip(0, y + h, 0, y + h - e * 1.3, x, y + h - e * 1.3, w, e * 1.3);
  strip(x, 0, x + e * 1.6, 0, x, y, e * 1.6, h); strip(x + w, 0, x + w - e * 1.6, 0, x + w - e * 1.6, y, e * 1.6, h);
  c.restore();
}
function formReportChrome(c: CanvasRenderingContext2D, y: number, h: number) {
  const { x, w } = REPORT;
  reportShadow(c, x, y, w, h);
  brassFrame(c, x, y, w, h, 6, UI.brass, 23);
  // older, smokier stock than the telegram, so the report sits back and the stamped slip stays the hero
  rr(c, x + 2.5, y + 2.5, w - 5, h - 5, 4); paperFace(c, x + 2.5, y + 2.5, w - 5, h - 5, 23, 1.1, ['#DCCCA6', '#C3AC80']);
  // the frame lip shades the sheet along its top
  c.fillStyle = 'rgba(40,22,8,0.28)'; c.fillRect(x + 6, y + 2.5, w - 12, 1.5);
  rivet(c, x + 5.5, y + h - 5.5, 1.6); rivet(c, x + w - 5.5, y + h - 5.5, 1.6);
  nameplate(c, x + 9, y - TAB.lift, 'AFTER-ACTION REPORT');
  c.textBaseline = 'middle';
  // printed form number beside the tab
  text(c, 'FORM 7-B · RIDGE 412', x + 146, y + 7, { size: 8, weight: 800, family: UI_TYPE, spacing: 0.5, color: PAPER.head });
  const cw = reportChipW();
  REPORT_STATS.forEach((s, i) => {
    const cx = x + 8 + i * (cw + 6), cy = y + CHIP.y + 1;
    // printed field box: a ruled frame, a shaded caption strip and a dotted entry line
    c.strokeStyle = PAPER.rule; c.lineWidth = 1; c.strokeRect(cx + 0.5, cy + 0.5, cw - 1, CHIP.h - 2);
    c.fillStyle = 'rgba(78,54,32,0.12)'; c.fillRect(cx + 1, cy + 1, cw - 2, 10);
    c.fillStyle = PAPER.rule; c.fillRect(cx + 1, cy + 11, cw - 2, 0.8);
    text(c, `${i + 1}. ${s.label}`, cx + 5, cy + 6.5, { size: MIN_TEXT, weight: 800, family: UI_TYPE, spacing: 0.2, color: PAPER.head, maxW: cw - 10 });
    c.fillStyle = 'rgba(78,54,32,0.42)';
    for (let dx = cx + 8; dx < cx + cw - 8; dx += 3) c.fillRect(dx, cy + CHIP.h - 7, 1.4, 0.8);
  });
}
function reportModule(ctx: CanvasRenderingContext2D, g: Game, won: boolean, y: number) {
  ctx.textBaseline = 'middle';
  // The tally counts up as the verdict lands.
  const t = won ? victoryTime(g) - VICTORY.tally + 0.1 : g.statusTimer;
  const k = still() ? 1 : ease((t - 0.1) / 0.6);
  const cw = reportChipW();
  REPORT_STATS.forEach((s, i) => {
    const cx = REPORT.x + 8 + i * (cw + 6), mid = cx + cw / 2;
    const none = s.none?.(g) ?? false, v = s.value(g) * k;
    const num = none ? '—' : (s.format ?? (q => String(Math.round(q))))(v);
    const zero = none || Math.round(s.value(g)) === 0;
    if (won) {
      // gilt plaque: cream numerals (TIME HELD on its teal clock face), gold glyphs
      const cy = y + CHIP.y + 26;
      const col = s.lcd ? COLORS.relief : zero ? 'rgba(191,169,140,0.55)' : UI.cta;
      const size = s.lcd ? 20 : num.length > 4 ? 18 : 21;
      const nw = s.lcd ? clockWidth(ctx, num, size) : measure(ctx, num, size, 800, UI_NUM), total = 18 + 7 + nw, x0 = mid - total / 2;
      statIcon(ctx, s.icon, x0 + 9, cy, s.lcd ? COLORS.relief : zero ? 'rgba(195,154,86,0.6)' : GILT.mid, 1.08);
      if (s.lcd) clockDigits(ctx, num, x0 + 25, cy + 1.5, size, col, 'left', 'rgba(4,14,12,0.6)');
      else text(ctx, num, x0 + 25, cy + 1.5, { size, weight: 800, family: UI_NUM, color: col, outline: 'rgba(4,14,12,0.6)', outlineW: 2.5 });
    } else {
      // typewriter entry on the dotted line: ink numerals, the time held in red
      const cy = y + CHIP.y + 25.5;
      const size = num.length > 4 ? 17 : 19, col = s.lcd ? PAPER.stamp : zero ? 'rgba(42,30,21,0.45)' : PAPER.ink;
      const nw = measure(ctx, num, size, 800, UI_TYPE), total = 18 + 6 + nw, x0 = mid - total / 2;
      statIcon(ctx, s.icon, x0 + 9, cy, s.lcd ? PAPER.stamp : 'rgba(42,30,21,0.62)', 1.02);
      text(ctx, num, x0 + 24, cy + 1, { size, weight: 800, family: UI_TYPE, color: col });
    }
  });
  if (!won) {
    // the clerk's stamp, struck once the tally has landed
    const ks = still() ? 1 : clamp((t - 0.55) / 0.18, 0, 1);
    if (ks > 0) inkStamp(ctx, 'OVERRUN', REPORT.x + REPORT.w - 52, y + 8, 7.5, -0.05, PAPER.stamp, ks, 1 + 0.6 * (1 - ks));
  }
}

// ---- public layers (called by src/render.ts) --------------------------------------------------
type HudMode = 'play' | 'relief' | 'won' | 'lost';
/** Victory beats, in seconds after the banner (reliefPhase 2). The strike gets the stage first: only a slim
 *  strip says RELIEF ARRIVED (with the restart pill) while the second wave's napalm line and the cook-offs
 *  sweep the field and the console stays as it was. Once the field has swept, the full citation drops in,
 *  its medals are pinned one by one, and the after-action report slides up over the console. */
const VICTORY = { strip: 0.3, ceremony: 1.7, banner: 0.4, medals: 2.05, medalDur: 0.55, report: 1.8, reportDur: 0.45, tally: 2.15 } as const;
/** Seconds since the victory banner (reliefPhase 2), or -1 before it. */
export function victoryTime(g: Game) { return g.status === 'relief' && g.reliefPhase >= 2 ? g.statusTimer - g.reliefBannerAt : -1; }
/** 0..1: how far the after-action report has slid up over the console. */
function reportSlide(g: Game) {
  const t = victoryTime(g);
  if (t < 0) return 0;
  return still() ? 1 : ease((t - VICTORY.report) / VICTORY.reportDur);
}
function hudMode(g: Game): HudMode {
  if (g.status === 'lost') return 'lost';
  if (g.status === 'relief') return reportSlide(g) >= 1 ? 'won' : 'relief';
  return 'play';
}

/** Console row: mission clock, armament, position and (via drawFooter) the right slot. Once the
 *  mission is decided the whole row becomes the after-action report (on a win it slides up over the
 *  console from drawStatus, and is drawn here once it has landed). */
export function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.save();
  ctx.textBaseline = 'middle';
  const y = CONSOLE_TOP, h = CONSOLE_H, mode = hudMode(g);
  const M = LAYOUT.mission, A = LAYOUT.arms, P = LAYOUT.position;
  if (mode === 'won') citationReport(ctx, g, 0);
  else if (mode === 'lost') {
    cachedLayer(ctx, 'console', mode, 0, y - 8, W, H, c => formReportChrome(c, y, h));
    reportModule(ctx, g, false, y);
  } else {
    cachedLayer(ctx, 'console', mode, 0, y - 8, W, H, c => {
      missionChrome(c, M.x, y, M.w, h, mode === 'play' ? 'RELIEF ETA' : 'MISSION');
      armsChrome(c, A.x, y, A.w, h); consolePanel(c, P.x, y, P.w, h, 'POSITION');
    });
    missionModule(ctx, g, M.x, y, M.w, h); armsModule(ctx, g, A.x, y, A.w); positionModule(ctx, g, P.x, y, P.w, h);
  }
  ctx.restore();
}
/** The victory after-action report (gilt on teal enamel), `dy` px below its seat on the console row. */
function citationReport(ctx: CanvasRenderingContext2D, g: Game, dy: number) {
  const y = CONSOLE_TOP, h = CONSOLE_H;
  cachedLayer(ctx, 'report', 'won', 0, y - 8, W, H, c => citationReportChrome(c, y, h), dy);
  reportModule(ctx, g, true, y + dy);
}

/** The controls placard is up only while it teaches: the opening of a mission until every input
 *  has been tried (at least 8 s, at most 25 s), or for 10 s after H. */
export function tutorialActive(g: Game) {
  if (g.status !== 'active') return false;
  if (g.hintReplay && g.hintElapsed < 10) return true;
  const all = g.hintAimed && g.hintFired && g.hintSwitched;
  return g.elapsed < 25 && (g.hintElapsed < 8 || !all);
}

interface KeyRow { keys: string[]; action: string; done: boolean | null; }
/** One keycap row: caps, then the action. `done` false pulses amber (not tried yet), true ticks teal. */
export function keyRow(ctx: CanvasRenderingContext2D, x: number, cy: number, r: KeyRow, rightX: number, size = MIN_TEXT) {
  const pulse = blink(5), hot = r.done === false, done = r.done === true, capH = size + 5;
  let kx = x;
  for (const k of r.keys) {
    const kw = Math.max(capH + 1, measure(ctx, k, size, 800, UI_FONT, 0.4) + 8);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, kx, cy - capH / 2 + 1.2, kw, capH, 2.5); ctx.fill();
    ctx.fillStyle = hot ? `rgba(255,197,80,${0.22 + 0.25 * pulse})` : 'rgba(255,240,215,0.1)'; rr(ctx, kx, cy - capH / 2, kw, capH, 2.5); ctx.fill();
    ctx.strokeStyle = hot ? COLORS.warning : done ? 'rgba(125,240,200,0.7)' : 'rgba(255,240,215,0.32)'; ctx.lineWidth = 1;
    rr(ctx, kx + 0.5, cy - capH / 2 + 0.5, kw - 1, capH - 1, 2.2); ctx.stroke();
    text(ctx, k, kx + kw / 2, cy + 0.5, { size, weight: 800, spacing: 0.4, color: hot ? '#FFE6B0' : UI.text, align: 'center' });
    kx += kw + 3;
  }
  text(ctx, r.action, kx + 3, cy + 0.5, { size: size + 1, weight: 800, spacing: 0.5, color: hot ? COLORS.warning : done ? COLORS.relief : UI.label, maxW: rightX - (kx + 3) - (done ? 12 : 0) });
  if (done) {
    ctx.strokeStyle = COLORS.relief; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(rightX - 9, cy); ctx.lineTo(rightX - 6, cy + 3); ctx.lineTo(rightX - 1, cy - 3); ctx.stroke();
    ctx.lineCap = 'butt';
  }
}
export const CONTROL_ROWS: ReadonlyArray<{ keys: string[]; action: string; coach?: 'aimed' | 'fired' | 'switched' }> = [
  { keys: ['MOUSE'], action: 'AIM', coach: 'aimed' },
  { keys: ['CLICK'], action: 'FIRE · HOLD', coach: 'fired' },
  { keys: ['SPACE', 'R-CLICK'], action: 'SWAP', coach: 'switched' },
  { keys: ['M', 'H'], action: 'MUTE · HELP' }
];

/** Controls placard for the right console slot: the three core actions, with mute / help on the
 *  tab line. `coach` lights the actions a new player has not tried yet (amber) and ticks the rest. */
export function controlsModule(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, coach: { aimed: boolean; fired: boolean; switched: boolean } | null, chrome = true) {
  ctx.save();
  if (chrome) consolePanel(ctx, x, y, w, h, coach ? 'TRAINING' : 'CONTROLS', 0, coach ? UI.amber : UI.brass);
  ctx.textBaseline = 'middle';
  infoTab(ctx, x + w - 9, y, [['M', UI.text], [' MUTE · ', UI.label], ['H', UI.text], [' HELP', UI.label]]);
  let ry = y + 17.5;
  for (const r of CONTROL_ROWS.slice(0, 3)) {
    keyRow(ctx, x + 10, ry, { keys: r.keys, action: r.action, done: coach && r.coach ? coach[r.coach] : null }, x + w - 10);
    ry += 14;
  }
  ctx.restore();
}

/** Right console slot: the controls placard while the opening tutorial runs, then the live citations
 *  panel. The victory / defeat report covers this slot, so nothing is drawn there at the end. */
export function drawFooter(ctx: CanvasRenderingContext2D, g: Game) {
  const mode = hudMode(g);
  if (mode === 'won' || mode === 'lost') return;
  const { x, w } = LAYOUT.controls, y = CONSOLE_TOP, h = CONSOLE_H;
  ctx.save();
  ctx.textBaseline = 'middle';
  if (tutorialActive(g)) {
    cachedLayer(ctx, 'footer', 'training', x - 2, y - 6, x + w + 3, y + h + 6, c => consolePanel(c, x, y, w, h, 'TRAINING', 0, UI.amber));
    controlsModule(ctx, x, y, w, h, { aimed: g.hintAimed, fired: g.hintFired, switched: g.hintSwitched }, false);
  } else {
    // The standing only changes a few times a mission, so the whole panel is baked per state.
    const key = RIBBONS.map(r => { const v = citationView(g, r.id); return `${v.mark}${v.status}`; }).join(',');
    cachedLayer(ctx, 'footer', `cite|${key}`, x - 2, y - 6, x + w + 3, y + h + 6, c => { citationsChrome(c, x, y, w, h); citationsModule(c, g, x, y, w, h); });
  }
  ctx.restore();
}

// ---- captions: slim top band, out of the main airspace ---------------------------------------
const CRITICAL_CAPS = new Set(['MISSILE HIT', 'TANK SHELL HIT', 'OVERRUN!', 'SATCHEL CHARGE!']);
const THREAT_CAPS = new Set([
  'JET INBOUND', 'GUNSHIP INBOUND', 'COMMANDO DROP', 'BANZAI CHARGE!', 'HEAVY TRANSPORT', 'TROOPS GATHERING', 'GUN OVERHEATED', 'ARMOR!',
  'AIR MINE!', 'TANK AIMING'
]);
const RELIEF_CAPS = new Set(['RELIEF INBOUND', '30 SECONDS', '10 SECONDS']);
/** Explanatory sublines for short event callouts, used whenever the sim says one without a subline,
 *  so every caption plate reads as headline + what it means for the player. */
const CAPTION_SUBS: Readonly<Record<string, string>> = {
  'HARD LANDING': 'The fall cracked its hull. Mortar it now.',
  'CRASH LANDING': 'It fell onto another tank and broke up.',
  'DOMINO CUT!': 'A falling trooper cut the chute below him.',
  'CRUSHED!': 'A falling body flattened the men below.',
  'CHAIN BLAST!': 'The mine took everything near it down.',
  'AIM SPOILED': "A near miss threw off the tank's shot.",
  'OFFICER DOWN': 'His squad is stunned. Hit them now!'
};
let capText = '', capSub = '', capSeenAt = 0, capGoneAt = -1, capPrevSim = -1;

/** Caption open / close: a fast centre-out clip-wipe on an always-opaque plate. The plate is fully
 *  open for the caption's whole life; the 0.1 s close wipe runs only AFTER the sim clears it, and only
 *  while frames are rendered continuously. A captured frame therefore shows the whole caption or none
 *  (stepped QA frames never catch a wipe), and live play still gets a clean slide-shut. */
const CAP_WIPE = 0.1;
export function drawCaption(ctx: CanvasRenderingContext2D, g: Game) {
  const simT = g.elapsed + g.statusTimer;
  const cont = capPrevSim >= 0 && simT >= capPrevSim && simT - capPrevSim < CAP_WIPE;
  const advanced = cont && simT > capPrevSim;
  let open = 1;
  if (g.caption) {
    // A fresh caption wipes open only if we are watching it happen; otherwise it is already settled.
    // The same caption said again (or re-said while closing) simply stays / snaps open.
    if (g.caption !== capText || simT < capPrevSim) capSeenAt = advanced ? simT : simT - 1;
    else if (capGoneAt >= 0) capSeenAt = simT - 1;
    capText = g.caption; capSub = g.captionSub || (CAPTION_SUBS[g.caption] ?? ''); capGoneAt = -1;
    open = ease((simT - capSeenAt) / CAP_WIPE);
  } else if (capText) {
    if (capGoneAt < 0) capGoneAt = advanced ? capPrevSim : simT - 1;
    open = 1 - (simT - capGoneAt) / CAP_WIPE;
    if (open <= 0 || still()) { capText = ''; capSub = ''; capGoneAt = -1; }
  }
  capPrevSim = simT;
  // Never over the end-of-mission banners.
  if (!capText || g.status === 'lost' || (g.status === 'relief' && g.reliefPhase >= 2)) return;
  if (still()) open = 1;
  if (open <= 0.02) return;
  drawCaptionPlate(ctx, g, capText, capSub, clamp(open, 0, 1));
}

/** Rough on-screen half extents (sprite plus rotor / exhaust) of everything that flies, around its (x, y). */
function airHalf(kind: string): readonly [number, number] {
  return kind === 'transport' ? [106, 53] : kind === 'jet' ? [56, 18] : [52, 26];
}
/** How deeply anything airborne (enemy aircraft, relief jets, air mines) sits inside a screen rect: 0 when
 *  clear, 1 once it is well inside. Plates over the sky turn slightly translucent by this amount, so an
 *  airframe passing behind one reads as a deliberate layer and is never simply hidden. */
export function airspaceCover(g: Game, x0: number, y0: number, x1: number, y1: number): number {
  let k = 0;
  const test = (x: number, y: number, hw: number, hh: number) => {
    const dx = Math.min(x + hw - x0, x1 - (x - hw)), dy = Math.min(y + hh - y0, y1 - (y - hh));
    if (dx > 0 && dy > 0) k = Math.max(k, clamp(Math.min(dx, dy) / 10, 0, 1));
  };
  for (const a of g.aircraft) {
    if (!a.alive || (a.kind === 'jet' && a.state === 'warning')) continue;
    const [hw, hh] = airHalf(a.kind);
    test(a.x, a.y, hw, hh);
  }
  for (const f of g.friendlies) if (f.alive) test(f.x, f.y, 52, 18);
  for (const m of g.mines) if (m.alive) test(m.x, m.y, 14, 22);
  return k;
}
/** Caption plate: ONE line (kicker, headline, a ruled break, then what it means), pinned flush to the top
 *  edge of the frame like a tab hanging from the bezel. It ends at y 30 (its tight shadow by y 34), well
 *  above the lanes anything flies in (aircraft stay below y 62), so nothing ever passes behind it. */
export const CAPTION_PLATE = { y: 0, h: 30, hNoSub: 30 } as const;
const CAP = { title: 17, sub: 11, kicker: 8, padX: 22, rule: 13, subMax: 330 } as const;
function drawCaptionPlate(ctx: CanvasRenderingContext2D, _g: Game, caption: string, sub: string, open: number) {
  const phaseIdx = PHASES.findIndex(p => p.name === caption);
  let accent: string = COLORS.friendly, titleCol: string = UI.text;
  if (CRITICAL_CAPS.has(caption)) { accent = COLORS.critical; titleCol = '#FF7A99'; }
  else if (THREAT_CAPS.has(caption) || phaseIdx >= 0) { accent = COLORS.warning; titleCol = COLORS.warning; }
  else if (RELIEF_CAPS.has(caption)) { accent = COLORS.relief; titleCol = COLORS.relief; }

  ctx.save();
  ctx.textBaseline = 'middle';
  const kicker = phaseIdx >= 0 ? `PHASE ${phaseIdx + 1}` : '';
  const kw = kicker ? measure(ctx, kicker, CAP.kicker, 800, UI_FONT, 0.8) + 12 : 0;
  const titleW = measure(ctx, caption, CAP.title, 900, UI_DISPLAY, 1);
  const subW = sub ? Math.min(CAP.subMax, measure(ctx, sub, CAP.sub, 600)) : 0;
  const contentW = (kicker ? kw + 8 : 0) + titleW + (sub ? CAP.rule * 2 + subW : 0);
  const pw = Math.round(contentW + CAP.padX * 2), ph = CAPTION_PLATE.h;
  const px = Math.round(W / 2 - pw / 2), py = CAPTION_PLATE.y, top = py - 10;
  // Plate shadow and keyline wipe open with the plate itself.
  const half = (pw / 2 + 4) * open;
  ctx.beginPath(); ctx.rect(W / 2 - half, 0, half * 2, py + ph + 8); ctx.clip();
  // The whole plate (chrome and type) is baked once per caption; the wipe clips the cached blit.
  cachedLayer(ctx, 'caption', `${caption}|${sub}`, px - 8, 0, px + pw + 8, py + ph + 8, c => {
    c.textBaseline = 'middle';
    // the plate runs up under the bezel: only its bottom corners show
    floatingCard(c, px, top, pw, ph - top, 7, 0.4);
    brassFrame(c, px, top, pw, ph - top, 7, UI.brass, pw);
    paintedFace(c, px + 1.5, top, pw - 3, ph - top - 1.5, 5.5, '#211812', '#140E0A', pw);
    // accent rails on both ends
    c.fillStyle = accent;
    rr(c, px + 7, py + 7, 3, ph - 14, 1.5); c.fill();
    rr(c, px + pw - 10, py + 7, 3, ph - 14, 1.5); c.fill();
    const cy = py + ph / 2;
    let tx = px + CAP.padX;
    if (kicker) {
      c.fillStyle = accent; rr(c, tx, cy - 6.5, kw, 13, 2.5); c.fill();
      text(c, kicker, tx + kw / 2, cy + 0.5, { size: CAP.kicker, weight: 800, spacing: 0.8, color: UI.ink, align: 'center' });
      tx += kw + 8;
    }
    text(c, caption, tx, cy + 0.5, { size: CAP.title, weight: 900, family: UI_DISPLAY, spacing: 1, color: titleCol, outline: 'rgba(8,4,2,0.9)', outlineW: 3 });
    if (sub) {
      tx += titleW + CAP.rule;
      // a riveted brass rule between the headline and what it means
      c.fillStyle = 'rgba(235,203,139,0.38)'; c.fillRect(Math.round(tx) - 0.5, cy - 7, 1, 14);
      c.fillStyle = accent; c.beginPath(); c.moveTo(tx, cy - 3); c.lineTo(tx + 2.6, cy); c.lineTo(tx, cy + 3); c.lineTo(tx - 2.6, cy); c.closePath(); c.fill();
      text(c, sub, tx + CAP.rule, cy + 0.5, { size: CAP.sub, weight: 600, color: '#F6EBDA', maxW: CAP.subMax });
    }
  });
  if (open < 1) {
    // bright accent edges ride the wipe so a mid-wipe frame reads as motion, not a glitch
    ctx.fillStyle = accent;
    ctx.fillRect(W / 2 - half, 0, 2, ph + 1); ctx.fillRect(W / 2 + half - 2, 0, 2, ph + 1);
  }
  ctx.restore();
}

/** Soft stacked drop shadow (no shadowBlur) plus a crisp dark keyline just outside the card's edge.
 *  Live aircraft always pass near cards; this makes every overlap read as a deliberate layer. */
export function floatingCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, depth = 1) {
  // depth < 1 keeps the shadow tight under plates pinned to the top edge, so it never spills into the jet lanes
  for (let i = 4; i >= 1; i--) {
    ctx.fillStyle = 'rgba(6,3,2,0.1)'; rr(ctx, x - i * 1.2, y + 1 + i * 1.1 * depth, w + i * 2.4, h + i * 1.6 * depth, r + i * 1.2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(4,2,1,0.45)'; rr(ctx, x, y + 3 * depth, w, h, r); ctx.fill();
  ctx.fillStyle = UI.edge; rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, r + 1.5); ctx.fill();
}

// ---- end-of-mission plates -------------------------------------------------------------------
/** Shared call-to-action pill (title, pause, victory and defeat all use it). While `progress`
 *  is below 1 the button is still arming: its fill sweeps across and the label is dimmed. */
export function drawCtaPill(ctx: CanvasRenderingContext2D, label: string, cx: number, cy: number, accent: string, alpha: number, progress = 1, minW = 210, ph = 32) {
  ctx.save();
  ctx.globalAlpha = alpha; ctx.textBaseline = 'middle';
  const fs = ph >= 32 ? 12.5 : 11.5;
  const tw = measure(ctx, label, fs, 800, UI_FONT, 1.6);
  const pw = Math.max(minW, tw + 64), x = cx - pw / 2, y = cy - ph / 2;
  const ready = progress >= 1;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 1, y + 3, pw, ph, ph / 2); ctx.fill();
  ctx.fillStyle = '#1B130E'; rr(ctx, x, y, pw, ph, ph / 2); ctx.fill();
  ctx.save(); rr(ctx, x, y, pw, ph, ph / 2); ctx.clip();
  if (ready) { ctx.globalAlpha = alpha * (0.16 + 0.1 * blink(3.5)); ctx.fillStyle = accent; ctx.fillRect(x, y, pw, ph); }
  ctx.globalAlpha = alpha; ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x, y, pw, ph * 0.45);
  ctx.restore();
  ctx.strokeStyle = ready ? accent : 'rgba(255,247,234,0.3)'; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, pw - 2, ph - 2, ph / 2 - 1); ctx.stroke();
  if (!ready) {
    // arming: a charge bar fills along the pill's lower lip until the click is live
    const bx = x + ph / 2, bw = pw - ph;
    ctx.fillStyle = 'rgba(255,247,234,0.12)'; rr(ctx, bx, y + ph - 6.5, bw, 2.5, 1.25); ctx.fill();
    ctx.fillStyle = accent; rr(ctx, bx, y + ph - 6.5, Math.max(2.5, bw * clamp(progress, 0, 1)), 2.5, 1.25); ctx.fill();
  }
  const chev = ready ? accent : 'rgba(255,247,234,0.3)';
  ctx.fillStyle = chev;
  for (const side of [-1, 1] as const) {
    const ex = side < 0 ? x + 17 : x + pw - 17;
    ctx.beginPath(); ctx.moveTo(ex - side * 3, cy - 4.5); ctx.lineTo(ex + side * 2, cy); ctx.lineTo(ex - side * 3, cy + 4.5); ctx.closePath(); ctx.fill();
  }
  text(ctx, label, cx, cy + (ready ? 0.5 : -0.5), { size: fs, weight: 800, spacing: 1.6, color: ready ? UI.cta : 'rgba(255,247,234,0.72)', align: 'center' });
  ctx.restore();
}

/** Both verdicts are opaque documents at the top edge. Victory opens on a slim strip (y 0-34) and later
 *  rolls down the full citation (y 8-64, its medals hanging to about y 74); the defeat telegram is pinned
 *  flush under the frame with its torn edge at about y 64. The relief strike wing (second wave leads at
 *  y 96, the victory pair at y 84) and the defeat's transports pass below. The numbers live in the report. */
export const BANNER = { y: 8, h: 56 } as const;

/** Tiny seeded generator for torn edges and ink distress (stable per seed, frame to frame). */
function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

// ---- victory: a gilt unit citation -------------------------------------------------------------
/** One laurel branch: a stem bowing out by `bow` from its base (x0, y0) to its tip (x1, y1), with pointed
 *  leaves splayed alternately off both sides toward the tip, shrinking as they climb. Gold on a dark keyline. */
function laurelBranch(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, bow: number, n = 6) {
  const mx = (x0 + x1) / 2 + bow, my = (y0 + y1) / 2;
  const P = (t: number) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1] as const;
  const A = (t: number) => Math.atan2(2 * (1 - t) * (my - y0) + 2 * t * (y1 - my), 2 * (1 - t) * (mx - x0) + 2 * t * (x1 - mx));
  const leaves: Array<[number, number, number, number, number]> = [];
  for (let i = 0; i < n * 2; i++) {
    const side = i % 2 ? 1 : -1, t = 0.06 + 0.8 * i / (n * 2 - 1), [px, py] = P(t);
    leaves.push([px, py, 8.2 - t * 3.2, 2.7 - t * 0.9, A(t) + side * 0.78]);
  }
  const [tx, ty] = P(1);
  leaves.push([tx, ty, 5.6, 2, A(1)]);
  const leaf = (bx: number, by: number, len: number, wid: number, a: number, inset = 0) => {
    const ca = Math.cos(a), sa = Math.sin(a), l = len - inset * 1.6, w = wid - inset;
    const ex = bx + ca * l, ey = by + sa * l, cx = bx + ca * l * 0.45, cy = by + sa * l * 0.45;
    ctx.beginPath(); ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(cx - sa * w * 1.6, cy + ca * w * 1.6, ex, ey);
    ctx.quadraticCurveTo(cx + sa * w * 1.6, cy - ca * w * 1.6, bx, by);
  };
  const stem = () => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // keyline pass, then the gilt leaves, then a lit inner blade on each
  ctx.strokeStyle = GILT.ink; ctx.lineWidth = 2.6; stem(); ctx.stroke();
  ctx.lineWidth = 1.6;
  for (const l of leaves) { leaf(...l); ctx.stroke(); }
  ctx.strokeStyle = GILT.lo; ctx.lineWidth = 1.1; stem(); ctx.stroke();
  ctx.fillStyle = GILT.mid;
  for (const l of leaves) { leaf(...l); ctx.fill(); }
  ctx.fillStyle = GILT.hi;
  for (const [bx, by, len, wid, a] of leaves) { leaf(bx - Math.sin(a) * 0.5, by + Math.cos(a) * -0.5, len, wid, a, 1.1); ctx.fill(); }
}

/** Display type struck in gold: a dark keyline, a bronze bevel under-layer and a bright gilt face. */
function giltText(ctx: CanvasRenderingContext2D, s: string, cx: number, cy: number, size: number, spacing: number) {
  ctx.save();
  ctx.font = font(900, size, UI_DISPLAY); ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  const x = cx + spacing / 2;
  ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#140A02'; ctx.strokeText(s, x, cy + 1.8);
  ctx.fillStyle = '#7A4C10'; ctx.fillText(s, x, cy + 1.8);
  ctx.lineWidth = size * 0.11; ctx.strokeText(s, x, cy);
  const gr = ctx.createLinearGradient(0, cy - size * 0.42, 0, cy + size * 0.38);
  gr.addColorStop(0, '#FFF8DA'); gr.addColorStop(0.42, '#FFE28E'); gr.addColorStop(0.55, '#EDB94F'); gr.addColorStop(1, '#C98B2A');
  ctx.fillStyle = gr; ctx.fillText(s, x, cy);
  ctx.restore();
}

/** A ceremonial scroll ribbon (band with swallow-tail ends folded behind), riveted over a plate's top edge. */
function scrollRibbon(ctx: CanvasRenderingContext2D, cx: number, cy: number, label: string, fill: string, shade: string) {
  const size = 8.5, sp = 1.4, w = Math.round(measure(ctx, label, size, 800, UI_FONT, sp) + 28), h = 15, x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
  for (const side of [-1, 1] as const) {
    const ex = side < 0 ? x : x + w, ty = y + 4;
    ctx.fillStyle = UI.edge;
    ctx.beginPath(); ctx.moveTo(ex - side * 5, ty - 1.5); ctx.lineTo(ex + side * 15.5, ty - 1.5); ctx.lineTo(ex + side * 10.5, ty + h / 2); ctx.lineTo(ex + side * 15.5, ty + h + 1.5); ctx.lineTo(ex - side * 5, ty + h + 1.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade;
    ctx.beginPath(); ctx.moveTo(ex - side * 4, ty); ctx.lineTo(ex + side * 13, ty); ctx.lineTo(ex + side * 8.5, ty + h / 2); ctx.lineTo(ex + side * 13, ty + h); ctx.lineTo(ex - side * 4, ty + h); ctx.closePath(); ctx.fill();
    // the fold where the band turns under
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.moveTo(ex, y + h); ctx.lineTo(ex - side * 4, ty + h); ctx.lineTo(ex - side * 4, y + h); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = UI.edge; rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, 2.5); ctx.fill();
  const gr = ctx.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#C8FFEC'); gr.addColorStop(0.35, fill); gr.addColorStop(1, shade);
  ctx.fillStyle = gr; rr(ctx, x, y, w, h, 1.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 3, y + 1, w - 6, 1);
  text(ctx, label, cx, y + h / 2 + 0.5, { size, weight: 800, spacing: sp, color: UI.ink, align: 'center' });
}

/** A medal on its ribbon drape, pinned by a gilt bar at `top` and hanging below it: the drape carries
 *  the ribbon's woven stripes, the medal is a struck gold star on a beaded disc. */
const MEDAL = { dw: 16, dh: 19, r: 8.5 } as const;
function medalPendant(ctx: CanvasRenderingContext2D, cx: number, top: number, stripes: readonly [string, string, string]) {
  const { dw, dh, r } = MEDAL, x = cx - dw / 2;
  // drape: stripes across its width, tapering a touch toward the ring
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.moveTo(x + 1, top + 1); ctx.lineTo(x + dw + 1, top + 1); ctx.lineTo(x + dw - 1, top + dh + 1.5); ctx.lineTo(x + 3, top + dh + 1.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + dw, top); ctx.lineTo(x + dw - 2, top + dh); ctx.lineTo(x + 2, top + dh); ctx.closePath(); ctx.clip();
  for (const [a, b, c] of RIBBON_BANDS) { ctx.fillStyle = stripes[c]; ctx.fillRect(x + dw * a, top, dw * (b - a) + 0.3, dh); }
  const sheen = ctx.createLinearGradient(x, 0, x + dw, 0);
  sheen.addColorStop(0, 'rgba(0,0,0,0.3)'); sheen.addColorStop(0.35, 'rgba(255,255,255,0.18)'); sheen.addColorStop(0.6, 'rgba(255,255,255,0.04)'); sheen.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = sheen; ctx.fillRect(x, top, dw, dh);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, top + dh - 3, dw, 3);
  ctx.restore();
  // pin bar across the top of the drape
  ctx.fillStyle = UI.edge; rr(ctx, x - 2.5, top - 2.5, dw + 5, 5, 1.5); ctx.fill();
  const bar = ctx.createLinearGradient(0, top - 2, 0, top + 2);
  bar.addColorStop(0, GILT.hi); bar.addColorStop(1, GILT.lo);
  ctx.fillStyle = bar; rr(ctx, x - 1.8, top - 1.8, dw + 3.6, 3.6, 1.2); ctx.fill();
  // suspension ring
  const ry = top + dh + 1.6;
  ctx.strokeStyle = UI.edge; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx, ry, 2, 0, TAU); ctx.stroke();
  ctx.strokeStyle = GILT.mid; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, ry, 2, 0, TAU); ctx.stroke();
  // medal: beaded rim, gilt disc, struck star
  const my = ry + 2 + r;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(cx + 0.8, my + 1.4, r + 1, 0, TAU); ctx.fill();
  ctx.fillStyle = UI.edge; ctx.beginPath(); ctx.arc(cx, my, r + 1.1, 0, TAU); ctx.fill();
  const disc = ctx.createRadialGradient(cx - r * 0.4, my - r * 0.45, 0.5, cx, my, r);
  disc.addColorStop(0, '#FFF4CC'); disc.addColorStop(0.45, GILT.mid); disc.addColorStop(1, GILT.lo);
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(cx, my, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,8,0.75)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(cx, my, r - 1.9, 0, TAU); ctx.stroke();
  const star = (R: number, oy: number) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? R * 0.45 : R; ctx.lineTo(cx + Math.cos(a) * rad, my + oy + Math.sin(a) * rad); }
    ctx.closePath();
  };
  ctx.fillStyle = 'rgba(70,40,8,0.8)'; star(r - 2.4, 0.7); ctx.fill();
  ctx.fillStyle = '#FFF1C2'; star(r - 2.4, 0); ctx.fill();
  ctx.fillStyle = stripes[2]; ctx.beginPath(); ctx.arc(cx, my, 1.3, 0, TAU); ctx.fill();
}

interface VictoryLayout {
  px: number; py: number; pw: number; ph: number; lx: number; titleW: number; title: string; sub: string;
  medals: ReadonlyArray<{ x: number; r: (typeof RIBBONS)[number] }>; medalTop: number; ctaX: number; ctaW: number; dividers: number[];
}
const VIC = { padX: 22, gap: 20, title: 29, sub: 11.5, laurel: 25, medalGap: 14 } as const;
function victoryLayout(ctx: CanvasRenderingContext2D, g: Game, drop: number): VictoryLayout {
  const title = 'RELIEF ARRIVED', sub = commendation(g.earnedRibbons);
  const titleW = measure(ctx, title, VIC.title, 900, UI_DISPLAY, 1.2);
  const leftW = Math.max(titleW + VIC.laurel * 2, measure(ctx, sub, VIC.sub, 600)) + 8;
  const earned = RIBBONS.filter(r => g.earnedRibbons.includes(r.id));
  const itemW = earned.map(r => Math.max(MEDAL.dw + 12, measure(ctx, r.label, 7.5, 800, UI_FONT, 0.5)));
  const medalsW = itemW.reduce((a, b) => a + b, 0) + Math.max(0, earned.length - 1) * VIC.medalGap;
  const ctaW = Math.max(196, measure(ctx, 'CLICK TO PLAY AGAIN', 11.5, 800, UI_FONT, 1.6) + 64);
  const pw = Math.round(VIC.padX * 2 + leftW + (earned.length ? VIC.gap * 2 + medalsW : 0) + VIC.gap * 2 + ctaW);
  const px = Math.round(W / 2 - pw / 2), py = BANNER.y - drop, ph = BANNER.h;
  const lx = px + VIC.padX + leftW / 2;
  let dx = px + VIC.padX + leftW + VIC.gap;
  const dividers = [dx], medals: Array<{ x: number; r: (typeof RIBBONS)[number] }> = [];
  if (earned.length) {
    let mx = dx + VIC.gap;
    earned.forEach((r, i) => { medals.push({ x: mx + itemW[i]! / 2, r }); mx += itemW[i]! + VIC.medalGap; });
    dx += VIC.gap + medalsW + VIC.gap;
    dividers.push(dx);
  }
  return { px, py, pw, ph, lx, titleW, title, sub, medals, medalTop: py + 22, ctaX: dx + VIC.gap + ctaW / 2, ctaW, dividers };
}
/** The cartouche itself (baked): gilt frame, teal enamel field, laurel-framed title, citation, the
 *  engraved medal captions and the scroll ribbon over the top edge. */
function victoryPlate(c: CanvasRenderingContext2D, L: VictoryLayout) {
  const { px, py, pw, ph, lx, titleW } = L;
  floatingCard(c, px, py, pw, ph, 10, 0.5);
  brassFrame(c, px, py, pw, ph, 10, UI.brass, 7);
  paintedFace(c, px + 2.5, py + 2.5, pw - 5, ph - 5, 8, ENAMEL.top, ENAMEL.bot, 7, 0.26);
  // inner gilt bead: the plate reads as an engraved presentation cartouche
  c.strokeStyle = 'rgba(255,226,150,0.42)'; c.lineWidth = 1; rr(c, px + 5.5, py + 5.5, pw - 11, ph - 11, 6); c.stroke();
  rivet(c, px + 10, py + 10); rivet(c, px + pw - 10, py + 10); rivet(c, px + 10, py + ph - 10); rivet(c, px + pw - 10, py + ph - 10);
  c.textBaseline = 'middle';
  // a laurel wreath framing the verdict: two branches rising from under the title's ends, curling in
  const half = titleW / 2 + 12;
  laurelBranch(c, lx - half + 2, py + 37, lx - half + 5, py + 8, -14);
  laurelBranch(c, lx + half - 2, py + 37, lx + half - 5, py + 8, 14);
  giltText(c, L.title, lx, py + 24, VIC.title, 1.2);
  text(c, L.sub, lx, py + 46, { size: VIC.sub, weight: 600, color: '#F4ECD8', align: 'center' });
  for (const d of L.dividers) {
    c.fillStyle = 'rgba(255,226,150,0.32)'; c.fillRect(d, py + 11, 1, ph - 22);
    c.fillStyle = GILT.hi; c.beginPath(); c.moveTo(d + 0.5, py + ph / 2 - 3); c.lineTo(d + 3, py + ph / 2); c.lineTo(d + 0.5, py + ph / 2 + 3); c.lineTo(d - 2, py + ph / 2); c.closePath(); c.fill();
  }
  for (const m of L.medals) text(c, m.r.label, m.x, py + 13, { size: 7.5, weight: 800, spacing: 0.5, color: GILT.hi, align: 'center' });
  // the medal group carries the same brass CITATIONS nameplate as the console panel and the title rack
  if (L.medals.length) {
    const first = L.medals[0]!.x, last = L.medals[L.medals.length - 1]!.x;
    const tw = measure(c, 'CITATIONS', TAB.size, 800, UI_FONT, TAB.spacing) + 12;
    nameplate(c, Math.round((first + last) / 2 - tw / 2), py - TAB.lift - 1, 'CITATIONS');
  }
  scrollRibbon(c, lx, py, 'MISSION COMPLETE', COLORS.relief, '#2E9C7C');
}
function victoryBanner(ctx: CanvasRenderingContext2D, g: Game, alpha: number, medalsIn: number, drop: number, progress: number) {
  const L = victoryLayout(ctx, g, drop);
  // Opaque: a relief jet passing the cartouche goes cleanly behind it (no ghosting through the enamel).
  const a = alpha;
  ctx.globalAlpha = a;
  // Baked once at its seat; the roll-down only slides the blit.
  const S = drop ? victoryLayout(ctx, g, 0) : L;
  cachedLayer(ctx, 'debrief', `win|${S.px}|${S.pw}|${S.sub}|${S.medals.map(m => m.r.id).join(',')}`, S.px - 26, S.py - 12, S.px + S.pw + 26, S.py + S.ph + 10, c => victoryPlate(c, S), -drop);
  // Medals are pinned one after another as the second strike lands, each dropping onto its pin.
  L.medals.forEach((m, i) => {
    const k = still() ? 1 : ease(clamp(medalsIn * L.medals.length - i, 0, 1));
    if (k <= 0.01) return;
    ctx.save(); ctx.globalAlpha = a * Math.min(1, k * 1.6);
    ctx.translate(0, -9 * (1 - k));
    medalPendant(ctx, m.x, L.medalTop, m.r.stripes);
    ctx.restore();
  });
  ctx.globalAlpha = a;
  drawCtaPill(ctx, 'CLICK TO PLAY AGAIN', L.ctaX, L.py + L.ph / 2 + 0.5, COLORS.relief, a, progress, L.ctaW, 30);
  ctx.globalAlpha = 1;
}

/** The opening victory beat: the same gilt-on-teal cartouche cut down to one line and pinned under the
 *  bezel (y 0-34), laurelled RELIEF ARRIVED and the restart pill, so the strike owns the frame. */
const STRIP = { h: 34, title: 21, padX: 16, gap: 18, laurel: 24, ctaH: 24 } as const;
interface StripLayout { px: number; pw: number; ph: number; lx: number; titleW: number; ctaX: number; ctaW: number; divX: number; }
function stripLayout(ctx: CanvasRenderingContext2D): StripLayout {
  const titleW = measure(ctx, 'RELIEF ARRIVED', STRIP.title, 900, UI_DISPLAY, 1);
  const leftW = titleW + STRIP.laurel * 2;
  const ctaW = Math.max(176, measure(ctx, 'CLICK TO PLAY AGAIN', 11.5, 800, UI_FONT, 1.6) + 56);
  const pw = Math.round(STRIP.padX * 2 + leftW + STRIP.gap * 2 + ctaW);
  const px = Math.round(W / 2 - pw / 2), lx = px + STRIP.padX + leftW / 2, divX = Math.round(px + STRIP.padX + leftW + STRIP.gap);
  return { px, pw, ph: STRIP.h, lx, titleW, ctaX: divX + STRIP.gap + ctaW / 2, ctaW, divX };
}
function stripPlate(c: CanvasRenderingContext2D, L: StripLayout) {
  const top = -10, { px, pw, ph } = L, cy = ph / 2;
  floatingCard(c, px, top, pw, ph - top, 9, 0.4);
  brassFrame(c, px, top, pw, ph - top, 9, UI.brass, 5);
  paintedFace(c, px + 2.5, top, pw - 5, ph - top - 2.5, 7, ENAMEL.top, ENAMEL.bot, 5, 0.26);
  c.strokeStyle = 'rgba(255,226,150,0.42)'; c.lineWidth = 1; rr(c, px + 5.5, top, pw - 11, ph - top - 5.5, 5); c.stroke();
  rivet(c, px + 10, ph - 10, 1.8); rivet(c, px + pw - 10, ph - 10, 1.8);
  c.textBaseline = 'middle';
  const half = L.titleW / 2 + 13;
  laurelBranch(c, L.lx - half + 1, cy + 11, L.lx - half + 4, cy - 10, -9, 5);
  laurelBranch(c, L.lx + half - 1, cy + 11, L.lx + half - 4, cy - 10, 9, 5);
  giltText(c, 'RELIEF ARRIVED', L.lx, cy + 0.5, STRIP.title, 1);
  const d = L.divX;
  c.fillStyle = 'rgba(255,226,150,0.32)'; c.fillRect(d, 8, 1, ph - 16);
  c.fillStyle = GILT.hi; c.beginPath(); c.moveTo(d + 0.5, cy - 3); c.lineTo(d + 3, cy); c.lineTo(d + 0.5, cy + 3); c.lineTo(d - 2, cy); c.closePath(); c.fill();
}
function victoryStrip(ctx: CanvasRenderingContext2D, alpha: number, drop: number, progress: number) {
  const L = stripLayout(ctx);
  ctx.globalAlpha = alpha;
  cachedLayer(ctx, 'strip', `${L.px}|${L.pw}`, L.px - 12, 0, L.px + L.pw + 12, L.ph + 10, c => stripPlate(c, L), -drop);
  drawCtaPill(ctx, 'CLICK TO PLAY AGAIN', L.ctaX, L.ph / 2 + 0.5 - drop, COLORS.relief, alpha, progress, L.ctaW, STRIP.ctaH);
  ctx.globalAlpha = 1;
}

// ---- defeat: a field telegram, stamped -----------------------------------------------------------
/** Rubber-stamp impression baked once per device scale: a double-ruled box and heavy caps in stamp
 *  ink, knocked back unevenly (grain, speckle and a lighter edge) so it reads as ink pressed on paper. */
const stampSprites = new Map<string, { canvas: HTMLCanvasElement; w: number; h: number }>();
/** Logical size of a stamp impression (box plus a 3 px margin for the stroke). */
function stampSize(ctx: CanvasRenderingContext2D, label: string, size: number) {
  return { w: measure(ctx, label, size, 900, UI_DISPLAY, size * 0.06) + size * 1.3 + 6, h: size * 1.7 + 6 };
}
function stampSprite(label: string, size: number, color: string, scale: number) {
  const key = `${label}|${size}|${color}|${scale.toFixed(3)}`;
  const hit = stampSprites.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d');
  if (!x) return null;
  const sp = size * 0.06, m = 3, { w, h } = stampSize(x, label, size), bw = w - m * 2, bh = h - m * 2;
  canvas.width = Math.ceil(w * scale); canvas.height = Math.ceil(h * scale);
  x.scale(scale, scale);
  x.strokeStyle = color; x.lineJoin = 'round';
  x.lineWidth = size * 0.12; rr(x, m + size * 0.06, m + size * 0.06, bw - size * 0.12, bh - size * 0.12, size * 0.16); x.stroke();
  x.lineWidth = size * 0.045; rr(x, m + size * 0.24, m + size * 0.24, bw - size * 0.48, bh - size * 0.48, size * 0.08); x.stroke();
  x.textBaseline = 'middle';
  text(x, label, w / 2, h / 2 + size * 0.05, { size, weight: 900, family: UI_DISPLAY, spacing: sp, color, align: 'center' });
  // distress: uneven pressure, paper grain and dry speckle knock the ink back
  x.globalCompositeOperation = 'destination-out';
  const press = x.createLinearGradient(0, 0, w, h);
  press.addColorStop(0, 'rgba(0,0,0,0)'); press.addColorStop(0.55, 'rgba(0,0,0,0.04)'); press.addColorStop(1, 'rgba(0,0,0,0.2)');
  x.fillStyle = press; x.fillRect(0, 0, w, h);
  const src = grainTexture();
  const pat = src ? x.createPattern(src, 'repeat') : null;
  if (pat) {
    if (typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix([1.4, 0, 0, 0.9, size * 3.1, size * 1.7]));
    x.globalAlpha = 0.55; x.fillStyle = pat; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
  }
  const rnd = seeded(label.length * 31 + Math.round(size));
  x.fillStyle = '#000';
  for (let i = 0; i < Math.round(w * h / 45); i++) { x.beginPath(); x.arc(rnd() * w, rnd() * h, 0.25 + rnd() * rnd() * 1.0, 0, TAU); x.fill(); }
  const out = { canvas, w, h };
  stampSprites.set(key, out);
  return out;
}
/** Strike a stamp centred on (cx, cy): rotated by `angle`, multiplied into the paper like real ink. */
function inkStamp(ctx: CanvasRenderingContext2D, label: string, cx: number, cy: number, size: number, angle: number, color: string, alpha: number, scale = 1) {
  const m = ctx.getTransform(), sprite = stampSprite(label, size, color, Math.max(1, Math.hypot(m.a, m.b)));
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(angle); ctx.scale(scale, scale);
  ctx.globalAlpha *= alpha; ctx.globalCompositeOperation = 'multiply';
  if (sprite) ctx.drawImage(sprite.canvas, -sprite.w / 2, -sprite.h / 2, sprite.w, sprite.h);
  else text(ctx, label, 0, 0, { size, weight: 900, family: UI_DISPLAY, color, align: 'center' });
  ctx.restore();
}

/** Paper slip outline: straight top and sides, a torn bottom edge (stable per seed). */
function tornSlip(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, dx = 0, dy = 0) {
  const rnd = seeded(seed);
  ctx.beginPath();
  ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + w + dx, y + dy); ctx.lineTo(x + w + dx, y + h + dy);
  for (let px = x + w; px > x + 3;) {
    px -= 3 + rnd() * 6;
    ctx.lineTo(Math.max(x, px) + dx, y + h + dy + (rnd() - 0.35) * 4.2);
  }
  ctx.lineTo(x + dx, y + h + dy); ctx.closePath();
}

interface DefeatLayout {
  px: number; py: number; pw: number; ph: number; stampX: number; stampY: number; textX: number; lines: string[];
  header: string; headerR: string; ctaX: number; ctaW: number; divX: number;
}
const TEL = { padX: 18, gap: 18, stamp: 22, line: 10, ph: 60 } as const;
function defeatLayout(ctx: CanvasRenderingContext2D, g: Game, drop: number): DefeatLayout {
  const st = overrunParts(g);
  const lines = st.by ? [`OVERRUN BY ${st.by.toUpperCase()}.`, `${st.left} SHORT OF RELIEF. STOP.`] : ['THE RIDGE HAS FALLEN.', `${st.left} SHORT OF RELIEF. STOP.`];
  const lineW = Math.max(...lines.map(l => measure(ctx, l, TEL.line, 700, UI_TYPE, 0.2)));
  const stampW = stampSize(ctx, 'POSITION LOST', TEL.stamp).w - 4;
  const ctaW = Math.max(196, measure(ctx, 'CLICK TO TRY AGAIN', 11.5, 800, UI_FONT, 1.6) + 64);
  const pw = Math.round(TEL.padX * 2 + stampW + 14 + lineW + TEL.gap * 2 + ctaW), ph = TEL.ph;
  const px = Math.round(W / 2 - pw / 2), py = -drop;
  const stampX = px + TEL.padX + stampW / 2, textX = px + TEL.padX + stampW + 14, divX = textX + lineW + TEL.gap;
  return {
    px, py, pw, ph, stampX, stampY: py + 38, textX, lines, ctaX: divX + TEL.gap + ctaW / 2, ctaW, divX,
    header: 'FIELD TELEGRAM · FLASH PRIORITY', headerR: `RIDGE 412 · HELD ${fmt(g.heldFor)}`
  };
}
/** The telegram slip (baked): aged opaque paper pinned flush under the top of the frame (nothing can show
 *  above or through it), a torn lower edge, the printed header and rules, and the typed message. The stamp
 *  is struck per frame on top. */
function telegramPlate(c: CanvasRenderingContext2D, L: DefeatLayout) {
  const { px, pw, ph } = L, seed = 412, top = L.py - 12, sh = ph + 12;
  // soft cast shadow following the torn edge, then a crisp contact line
  for (let i = 4; i >= 1; i--) { c.fillStyle = 'rgba(8,2,2,0.11)'; tornSlip(c, px - i, top, pw + i * 2, sh + i * 1.2, seed, 0, 1 + i); c.fill(); }
  c.fillStyle = 'rgba(8,2,2,0.5)'; tornSlip(c, px, top, pw, sh, seed, 0.6, 1.6); c.fill();
  tornSlip(c, px, top, pw, sh, seed); paperFace(c, px, top, pw, sh + 4, seed);
  // the torn fibres catch a little light, and a scorch line runs along the tear
  c.strokeStyle = 'rgba(92,48,16,0.55)'; c.lineWidth = 1.2; tornSlip(c, px, top, pw, sh, seed); c.stroke();
  const py = L.py;
  c.textBaseline = 'middle';
  const hx0 = px + TEL.padX, hx1 = L.divX - 4;
  text(c, L.header, hx0, py + 9.5, { size: 8.5, weight: 800, family: UI_TYPE, spacing: 0.6, color: PAPER.head, maxW: (hx1 - hx0) * 0.56 });
  text(c, L.headerR, hx1, py + 9.5, { size: 8.5, weight: 800, family: UI_TYPE, spacing: 0.6, color: PAPER.head, align: 'right' });
  c.fillStyle = PAPER.rule; c.fillRect(hx0, py + 15.5, hx1 - hx0, 1); c.fillRect(hx0, py + 18, hx1 - hx0, 0.6);
  L.lines.forEach((l, i) => text(c, l, L.textX, py + 31.5 + i * 13.5, { size: TEL.line, weight: 700, family: UI_TYPE, spacing: 0.2, color: PAPER.ink }));
  // the CTA sits in its own field, ruled off like the reply slot of the form
  c.fillStyle = PAPER.rule; c.fillRect(L.divX, py + 8, 1, ph - 14);
  text(c, 'REPLY', L.ctaX, py + 9.5, { size: 8, weight: 800, family: UI_TYPE, spacing: 1.4, color: PAPER.head, align: 'center' });
}
function defeatTelegram(ctx: CanvasRenderingContext2D, g: Game, alpha: number, drop: number, stampK: number, progress: number) {
  const L = defeatLayout(ctx, g, drop);
  // Opaque paper: anything flying past goes cleanly behind the slip and its shadow.
  const a = alpha;
  ctx.globalAlpha = a;
  // Baked once at its seat; the drop only slides the blit.
  const S = drop ? defeatLayout(ctx, g, 0) : L;
  cachedLayer(ctx, 'debrief', `lost|${S.px}|${S.pw}|${S.lines.join('/')}|${S.headerR}`, S.px - 8, 0, S.px + S.pw + 8, S.py + S.ph + 12, c => telegramPlate(c, S), -drop);
  if (stampK > 0.01) inkStamp(ctx, 'POSITION LOST', L.stampX, L.stampY, TEL.stamp, -0.05, PAPER.stamp, a * Math.min(1, stampK * 1.4), 1 + 0.75 * (1 - stampK));
  ctx.globalAlpha = a;
  drawCtaPill(ctx, 'CLICK TO TRY AGAIN', L.ctaX, L.py + 37, COLORS.critical, a, progress, L.ctaW, 30);
  ctx.globalAlpha = 1;
}

export function drawStatus(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status === 'relief' && g.reliefPhase >= 2) drawVictory(ctx, g);
  else if (g.status === 'lost') drawDefeat(ctx, g);
}

/** What each ribbon commends, for the victory citation line. */
const CITATION: Readonly<Record<RibbonId, string>> = {
  ironRidge: 'an unbroken line', domino: 'chain kills', coldSteel: 'a cool barrel', interceptor: 'sharp intercepts'
};
/** One short citation tied to the ribbons this run earned (falls back to the plain verdict). */
export function commendation(earned: ReadonlyArray<RibbonId>): string {
  const p = RIBBONS.filter(r => earned.includes(r.id)).map(r => CITATION[r.id]);
  if (p.length === 0) return 'You held the ridge for six minutes.';
  if (p.length === RIBBONS.length) return 'Full rack: every citation earned.';
  return `Cited for ${p.length === 1 ? p[0] : `${p.slice(0, -1).join(', ')} and ${p[p.length - 1]}`}.`;
}

function drawVictory(ctx: CanvasRenderingContext2D, g: Game) {
  const t = victoryTime(g);
  const ks = still() ? 1 : ease(t / VICTORY.strip);                               // the slim strip drops in with the banner beat
  const kb = still() ? 1 : ease((t - VICTORY.ceremony) / VICTORY.banner);         // the full citation, once the field has swept
  const km = still() ? 1 : clamp((t - VICTORY.medals) / VICTORY.medalDur, 0, 1);  // then its medals are pinned one by one
  const kr = reportSlide(g);                                                      // and the report slides up over the console
  const progress = g.canRestart() ? 1 : clamp(t / 1.4, 0, 0.97);
  ctx.save();
  ctx.textBaseline = 'middle';
  // A light warm edge vignette only, once the ceremony starts: the strike stays fully visible.
  if (kb > 0.01) {
    const v = ctx.createRadialGradient(W / 2, 250, 300, W / 2, 250, 660);
    v.addColorStop(0, 'rgba(20,12,6,0)'); v.addColorStop(1, `rgba(20,12,6,${0.18 * kb})`);
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, CONSOLE_TOP - 10);
  }
  // The full citation is opaque and wider than the strip: it rolls down over it from above the frame.
  if (kb < 1) victoryStrip(ctx, ks, (1 - ks) * 22, progress);
  if (kb > 0) victoryBanner(ctx, g, 1, km, (1 - kb) * (BANNER.y + BANNER.h + 14), progress);
  if (kr > 0 && kr < 1) citationReport(ctx, g, (1 - kr) * (H - CONSOLE_TOP + 16));
  ctx.restore();
}

/** Who took the ridge, read off the field as it falls (the armor, the charge, the infantry or the
 *  gunships the player can see in the frame), and how far short of relief. Fixed once read. */
let story = { heldFor: -1, by: '', left: '' };
export function overrunParts(g: Game): { by: string; left: string } {
  if (story.heldFor === g.heldFor && story.left) return story;
  const left = fmt(Math.max(0, Math.ceil(MISSION_SECONDS - g.heldFor)));
  const tanks = g.tanks.some(t => t.alive);
  const charge = g.banzai.some(b => !b.resolved && b.committed);
  const infantry = g.troopers.filter(t => t.alive && !t.commando && (t.state === 'walking' || t.state === 'rallied' || t.state === 'windup' || t.state === 'charging' || t.state === 'climbing')).length;
  const gunships = g.aircraft.some(a => a.alive && a.kind === 'helicopter' && a.variant === 'gunship' && a.state !== 'dying');
  const by: string[] = [];
  if (tanks) by.push('armor');
  if (charge) by.push('a banzai charge');
  else if (infantry >= 2) by.push('infantry');
  if (by.length < 2 && gunships) by.push('gunships');
  story = { heldFor: g.heldFor, by: by.join(' and '), left };
  return story;
}
/** The same story as one sentence. */
export function overrunStory(g: Game): string {
  const s = overrunParts(g);
  return s.by ? `Overrun by ${s.by}, ${s.left} short of relief.` : `The ridge fell ${s.left} short of relief.`;
}

/** Ash settling over the lost ridge: sparse soot flakes drifting slowly down through the frame (a held,
 *  slowed beat after the fall), a few pale cinders among them and the odd dying ember. Deterministic per
 *  flake, axis-aligned quads only (no per-flake state changes beyond colour). */
function ashfall(ctx: CanvasRenderingContext2D, k: number) {
  const n = 40, span = CONSOLE_TOP - 4, t = still() ? 0 : clock;
  for (let i = 0; i < n; i++) {
    const r1 = (i * 0.6180339887) % 1, r2 = (i * 0.7548776662 + 0.31) % 1, r3 = (i * 0.5698402910 + 0.77) % 1;
    const y = (r1 * span + t * (6 + r2 * 8)) % span;
    const x = ((r3 * (W + 40) + Math.sin(t * 0.5 + i * 1.7) * 9 - t * (3 + r1 * 4)) % (W + 40) + (W + 40)) % (W + 40) - 20;
    const kind = i % 10 === 0 ? 2 : i % 3 === 0 ? 1 : 0, fade = Math.min(1, y / 50, (span - y) / 50);
    const s = kind === 2 ? 1.3 : 1.4 + r2 * 1.8, tilt = Math.sin(t * (0.7 + r1) + i * 2.3) * 0.8;
    ctx.globalAlpha = k * fade * (kind === 2 ? 0.9 : kind === 1 ? 0.45 : 0.7);
    ctx.fillStyle = kind === 2 ? '#FFB066' : kind === 1 ? '#BCAFA8' : '#2A1A1C';
    // a tumbling flake: a thin quad whose depth flips as it turns
    ctx.beginPath();
    ctx.moveTo(x - s, y - tilt * s * 0.5); ctx.lineTo(x + s * 0.3, y - s * 0.55); ctx.lineTo(x + s, y + tilt * s * 0.5); ctx.lineTo(x - s * 0.2, y + s * 0.5);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDefeat(ctx: CanvasRenderingContext2D, g: Game) {
  const t = g.statusTimer;
  const k = still() ? 1 : ease(t / 0.6);
  const ks = still() ? 1 : clamp((t - 0.35) / 0.22, 0, 1);  // the stamp comes down once the slip has landed
  ctx.save();
  ctx.textBaseline = 'middle';
  // The grade itself lives in drawStatusUnderlay (terrain only). Over the units: a heavier, colder edge
  // vignette that holds the frame still, and ash settling through it.
  const v = ctx.createRadialGradient(W / 2, 290, 240, W / 2, 300, 640);
  v.addColorStop(0, 'rgba(24,4,8,0)'); v.addColorStop(1, `rgba(24,4,8,${0.42 * k})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, CONSOLE_TOP - 10);
  ashfall(ctx, k);
  defeatTelegram(ctx, g, k, (1 - k) * 30, ease(ks), g.canRestart() ? 1 : clamp(t / 1.2, 0, 0.97));
  ctx.restore();
}

/**
 * Status tint for the world only, drawn by the compositor right after drawPlateGrade and BEFORE any
 * unit (inside the shake transform, hence the overscan). On defeat the painted ridge, sky and bedrock
 * take a dark plum-ash grade while tanks, infantry, fire and the HUD keep their full contrast on top.
 */
export function drawStatusUnderlay(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'lost') return;
  const k = still() ? 1 : ease(g.statusTimer / 0.6);
  if (k <= 0.01) return;
  ctx.save();
  const o = 24, gy = GROUND_Y + 8;
  // Multiply keeps the painted light and shadow; the tint fades out across the bedrock band so there
  // is no hard seam above the console.
  const r1 = Math.round(255 - 32 * k), g1 = Math.round(255 - 96 * k), b1 = Math.round(255 - 84 * k), tint = `rgb(${r1},${g1},${b1})`;
  ctx.globalCompositeOperation = 'multiply';
  // Sky and ridge: a cool ash-rose multiply (not a red one: red-on-red would swallow the hostile rims). The
  // setting sun is held out of the grade (identity at the disc, full tint by its halo) so it stays a bright,
  // readable disc burning through the pall.
  const sky = ctx.createRadialGradient(SUN.x, SUN.y, SUN.r, SUN.x, SUN.y, SUN.r * 3.2);
  sky.addColorStop(0, `rgb(255,${Math.round(255 - 18 * k)},${Math.round(255 - 60 * k)})`);
  sky.addColorStop(0.35, `rgb(255,${Math.round(255 - 70 * k)},${Math.round(255 - 90 * k)})`);
  sky.addColorStop(1, tint);
  ctx.fillStyle = sky; ctx.fillRect(-o, -o, W + o * 2, gy + o);
  const grade = ctx.createLinearGradient(0, gy, 0, CONSOLE_TOP);
  grade.addColorStop(0, tint); grade.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = grade; ctx.fillRect(-o, gy, W + o * 2, CONSOLE_TOP - gy);
  ctx.globalCompositeOperation = 'source-over';
  // An ashen wash, heaviest toward the edges: it drains the dusk's colour so the grade reads as a still,
  // sombre plum-ash pall rather than a vivid red (hostile red rims and dark gunships must still separate
  // from it), and the figures in the middle ground pop forward. (One
  // plain alpha fill: a 'saturation' blend pass looked similar but cost ~4 fps under software raster.)
  const v = ctx.createRadialGradient(W / 2, 300, 120, W / 2, 300, 640);
  v.addColorStop(0, `rgba(66,52,60,${0.3 * k})`); v.addColorStop(0.55, `rgba(50,36,44,${0.4 * k})`); v.addColorStop(1, `rgba(28,12,20,${0.6 * k})`);
  ctx.fillStyle = v; ctx.fillRect(-o, -o, W + o * 2, H + o * 2);
  // Give the disc back the light the edge vignette took (a soft screen glow, no hard rim).
  const sun = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, SUN.r * 2.2);
  sun.addColorStop(0, `rgba(255,206,130,${0.4 * k})`); sun.addColorStop(0.45, `rgba(255,160,96,${0.2 * k})`); sun.addColorStop(1, 'rgba(255,130,80,0)');
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = sun; ctx.fillRect(SUN.x - SUN.r * 2.2, SUN.y - SUN.r * 2.2, SUN.r * 4.4, SUN.r * 4.4);
  ctx.restore();
}
/** The setting sun disc on the dusk plate (matches world.ts), which the defeat grade keeps readable. */
const SUN = { x: 872, y: 336, r: 28 } as const;
