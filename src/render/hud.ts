// Screen-space HUD: slim brass-framed plates bolted onto the painted stone band under the desert
// floor, short top-band captions, and the victory / defeat debrief (top banner + after-action report).
// The sky stays free of HUD chrome; only captions and end-of-mission banners sit over it.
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
export const font = (weight: number, size: number, family = UI_FONT) => `${weight} ${size}px ${family}`;
/** One numeral style per role: the LCD clock wells (mission clock, TIME HELD) keep the mono LCD face over
 *  their ghost 8:88 segments; every other number (heat %, kill tally, debrief stats) uses the display face. */
export const UI_NUM = UI_DISPLAY;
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
 *  `parts` lets one tab carry several colours; `fill` turns it into a solid alert tab. */
export function infoTab(ctx: CanvasRenderingContext2D, rightX: number, panelY: number, parts: ReadonlyArray<readonly [string, string]>, fill: string | null = null) {
  const size = MIN_TEXT, sp = 0.6, h = TAB.h, y = panelY - TAB.lift;
  const widths = parts.map(([s]) => measure(ctx, s, size, 800, UI_FONT, sp) + sp);
  const w = widths.reduce((a, b) => a + b, 0) - sp + 12, x = rightX - w;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 0.5, y + 1.5, w, h, 2); ctx.fill();
  ctx.fillStyle = fill ?? '#1A130E'; rr(ctx, x, y, w, h, 2); ctx.fill();
  ctx.strokeStyle = fill ? 'rgba(255,255,255,0.35)' : 'rgba(235,203,139,0.7)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 1.6); ctx.stroke();
  ctx.textBaseline = 'middle';
  let tx = x + 6;
  parts.forEach(([s, col], i) => { text(ctx, s, tx, y + h / 2 + 0.5, { size, weight: 800, spacing: sp, color: fill ? UI.ink : col }); tx += widths[i]!; });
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
export function resetHudCache() { layers.clear(); grainSrc = undefined; grainPatterns = new WeakMap(); }
export function cachedLayer(ctx: CanvasRenderingContext2D, id: string, key: string, x0: number, y0: number, x1: number, y1: number, paint: (c: CanvasRenderingContext2D) => void) {
  const m = ctx.getTransform();
  if (typeof document === 'undefined' || m.b !== 0 || m.c !== 0) { paint(ctx); return; }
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
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer.canvas, layer.dx, layer.dy); ctx.restore();
}

/** Recessed LCD well used for the clock. */
export function lcd(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = UI.screen; rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.16)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 3.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.035)'; ctx.fillRect(x + 3, y + 3, w - 6, h * 0.38);
}
/** Clock digits on an LCD well: the only place the mono LCD face is used, always over its unlit
 *  8:88 ghost segments so it reads as a deliberate instrument, not a second body font. */
export function lcdDigits(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center') {
  const ghost = s.replace(/\d/g, '8');
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * 0.08; text(ctx, ghost, x, y, { size, weight: 800, family: UI_LCD, color, align });
  ctx.globalAlpha = a0;
  text(ctx, s, x, y, { size, weight: 800, family: UI_LCD, color, align });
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
/** Tiny flat silhouettes for the kill tally and the after-action report (about 18 x 12 px). */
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
export function lockedRibbon(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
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
  const s = Math.min(1.15, h / 10.5);
  lockGlyph(ctx, x + w / 2 + 0.6, y + h / 2 + 0.8, s, 'rgba(0,0,0,0.7)');
  lockGlyph(ctx, x + w / 2, y + h / 2, s, 'rgba(232,204,150,0.95)');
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
  const n = 16, gap = 1.5, sw = (w - gap * (n - 1)) / n, v = clamp(heat.value, 0, 1);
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

  const r2 = y + 27;
  heatMeter(ctx, x + 9, r2 - 3, w - 52, 6, heat, warn, color, active);
  const pct = Math.round(clamp(heat.value, 0, 1) * 100);
  const pc = heat.overheated ? COLORS.heatHot : heat.value > 0.86 ? COLORS.heatHot : heat.value > warn ? COLORS.warning : active ? UI.text : UI.muted;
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
  if (g.status === 'lost' || g.integrity <= 0) { status = 'OVERRUN'; sc = COLORS.critical; fill = COLORS.critical; }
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

// ---- kill tally (replaces the controls placard once the opening tutorial is done) -------------
const TALLY: ReadonlyArray<{ icon: StatIcon; label: string; get: (g: Game) => number }> = [
  { icon: 'air', label: 'AIRCRAFT', get: g => g.stats.aircraftDowned },
  { icon: 'inf', label: 'INFANTRY', get: g => g.stats.troopersKilled },
  { icon: 'armor', label: 'ARMOR', get: g => g.stats.tanksDestroyed }
];
const tallyBump = new Map<string, { v: number; at: number }>();
function killsChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  consolePanel(c, x, y, w, h, 'KILLS');
  c.textBaseline = 'middle';
  infoTab(c, x + w - 9, y, [['H', UI.text], [' CONTROLS', UI.label]]);  // the collapsed placard
  const cw = (w - 16 - 8) / 3;
  TALLY.forEach((t, i) => {
    const cx = x + 8 + i * (cw + 4);
    well(c, cx, y + CHIP.y, cw, CHIP.h);
    text(c, t.label, cx + cw / 2, y + CHIP.y + 30.5, { size: MIN_TEXT, weight: 800, spacing: 0.4, color: UI.label, align: 'center', maxW: cw - 6 });
  });
}
function killsModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number) {
  ctx.textBaseline = 'middle';
  const cw = (w - 16 - 8) / 3, now = g.elapsed + g.statusTimer;
  TALLY.forEach((t, i) => {
    const v = t.get(g), cx = x + 8 + i * (cw + 4), mid = cx + cw / 2, cy = y + CHIP.y + 13.5;
    // a short pop when the count ticks up (only while frames render continuously)
    const prev = tallyBump.get(t.label);
    if (!prev || v < prev.v || now < prev.at) tallyBump.set(t.label, { v, at: -9 });
    else if (v > prev.v) tallyBump.set(t.label, { v, at: now });
    const since = now - (tallyBump.get(t.label)?.at ?? -9);
    const pop = still() || since > 0.3 ? 0 : 1 - since / 0.3;
    const num = String(v), fs = num.length > 3 ? 11.5 : num.length > 2 ? 13 : 14.5, is = num.length > 2 ? 0.8 : 0.95;
    const nw = measure(ctx, num, fs, 800, UI_NUM), iw = 18 * is, total = iw + 5 + nw, x0 = mid - total / 2;
    const zero = v === 0;
    statIcon(ctx, t.icon, x0 + iw / 2, cy, pop > 0 ? '#FFF3C4' : zero ? 'rgba(195,154,86,0.6)' : UI.brassHi, is);
    ctx.save(); ctx.translate(x0 + iw + 5 + nw / 2, cy + 0.5); ctx.scale(1 + pop * 0.3, 1 + pop * 0.3);
    text(ctx, num, 0, 0, { size: fs, weight: 800, family: UI_NUM, color: pop > 0 ? '#FFF3C4' : zero ? 'rgba(191,169,140,0.6)' : UI.text, align: 'center' });
    ctx.restore();
  });
}

// ---- after-action report (victory / defeat) ----------------------------------------------------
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
function reportChrome(c: CanvasRenderingContext2D, won: boolean, y: number, h: number) {
  const accent = won ? COLORS.relief : COLORS.critical;
  consolePanel(c, REPORT.x, y, REPORT.w, h, 'AFTER-ACTION REPORT', 0, accent);
  c.textBaseline = 'middle';
  infoTab(c, REPORT.x + REPORT.w - 9, y, [[won ? 'MISSION COMPLETE \u00b7 RIDGE HELD' : 'MISSION FAILED \u00b7 RIDGE OVERRUN', accent]]);
  const cw = reportChipW();
  // Six identical recessed cells; TIME HELD differs only in its accent-coloured clock numerals.
  REPORT_STATS.forEach((s, i) => {
    const cx = REPORT.x + 8 + i * (cw + 6);
    well(c, cx, y + CHIP.y, cw, CHIP.h);
    c.fillStyle = accent; c.globalAlpha = 0.75; rr(c, cx + 10, y + CHIP.y + 3, cw - 20, 1.5, 0.75); c.fill(); c.globalAlpha = 1;
    text(c, s.label, cx + cw / 2, y + CHIP.y + 11, { size: 8, weight: 800, spacing: 0.6, color: UI.label, align: 'center', maxW: cw - 10 });
  });
}
function reportModule(ctx: CanvasRenderingContext2D, g: Game, won: boolean, y: number) {
  ctx.textBaseline = 'middle';
  // The tally counts up as the verdict lands.
  const t = won ? g.statusTimer - g.reliefBannerAt : g.statusTimer;
  const k = still() ? 1 : ease((t - 0.1) / 0.6);
  const cw = reportChipW(), accent = won ? COLORS.relief : COLORS.critical;
  REPORT_STATS.forEach((s, i) => {
    const cx = REPORT.x + 8 + i * (cw + 6), mid = cx + cw / 2, cy = y + CHIP.y + 25.5;
    const none = s.none?.(g) ?? false, v = s.value(g) * k;
    const num = none ? '\u2014' : (s.format ?? (q => String(Math.round(q))))(v);
    // zero tallies sit back in brass so the real numbers pop
    const zero = none || Math.round(s.value(g)) === 0;
    const col = s.lcd ? accent : zero ? 'rgba(191,169,140,0.55)' : UI.text;
    // LCD chips keep the clock face; every count uses the display numerals (3-4 digits fit with room).
    const size = s.lcd ? 19 : num.length > 4 ? 18 : 21, fam = s.lcd ? UI_LCD : UI_NUM;
    const nw = measure(ctx, num, size, 800, fam), total = 18 + 7 + nw, x0 = mid - total / 2;
    statIcon(ctx, s.icon, x0 + 9, cy, s.lcd ? accent : zero ? 'rgba(195,154,86,0.6)' : UI.brassHi, 1.08);
    if (s.lcd) lcdDigits(ctx, num, x0 + 25, cy + 1, size, col, 'left');
    else text(ctx, num, x0 + 25, cy + 1.5, { size, weight: 800, family: fam, color: col });
  });
}

// ---- public layers (called by src/render.ts) --------------------------------------------------
type HudMode = 'play' | 'relief' | 'won' | 'lost';
function hudMode(g: Game): HudMode {
  if (g.status === 'lost') return 'lost';
  if (g.status === 'relief') return g.reliefPhase >= 2 ? 'won' : 'relief';
  return 'play';
}

/** Console row: mission clock, armament, position and (via drawFooter) the right slot. Once the
 *  mission is decided the whole row becomes the after-action report. */
export function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.save();
  ctx.textBaseline = 'middle';
  const y = CONSOLE_TOP, h = CONSOLE_H, mode = hudMode(g), ended = mode === 'won' || mode === 'lost';
  const M = LAYOUT.mission, A = LAYOUT.arms, P = LAYOUT.position;
  cachedLayer(ctx, 'console', mode, 0, y - 8, W, H, c => {
    if (ended) { reportChrome(c, mode === 'won', y, h); return; }
    missionChrome(c, M.x, y, M.w, h, mode === 'play' ? 'RELIEF ETA' : 'MISSION');
    armsChrome(c, A.x, y, A.w, h); consolePanel(c, P.x, y, P.w, h, 'POSITION');
  });
  if (ended) reportModule(ctx, g, mode === 'won', y);
  else { missionModule(ctx, g, M.x, y, M.w, h); armsModule(ctx, g, A.x, y, A.w); positionModule(ctx, g, P.x, y, P.w, h); }
  ctx.restore();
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

/** Right console slot: the controls placard while the opening tutorial runs, then a compact live
 *  kill tally. The victory / defeat report covers this slot, so nothing is drawn there at the end. */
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
    cachedLayer(ctx, 'footer', 'kills', x - 2, y - 6, x + w + 3, y + h + 6, c => killsChrome(c, x, y, w, h));
    killsModule(ctx, g, x, y, w);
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
/** Plate opacity while something flies behind it (about 85%, the glass the aircraft is seen through). */
const COVER_FADE = 0.16;

/** Caption plate: compact (ends at y 48, its short shadow by y 54) so it stays above the jet lanes, which
 *  start below y 62. */
export const CAPTION_PLATE = { y: 8, h: 40, hNoSub: 28 } as const;
function drawCaptionPlate(ctx: CanvasRenderingContext2D, g: Game, caption: string, sub: string, open: number) {
  const phaseIdx = PHASES.findIndex(p => p.name === caption);
  let accent: string = COLORS.friendly, titleCol: string = UI.text;
  if (CRITICAL_CAPS.has(caption)) { accent = COLORS.critical; titleCol = '#FF7A99'; }
  else if (THREAT_CAPS.has(caption) || phaseIdx >= 0) { accent = COLORS.warning; titleCol = COLORS.warning; }
  else if (RELIEF_CAPS.has(caption)) { accent = COLORS.relief; titleCol = COLORS.relief; }

  ctx.save();
  ctx.textBaseline = 'middle';
  const kicker = phaseIdx >= 0 ? `PHASE ${phaseIdx + 1}` : '';
  const tSize = 18, sSize = 11, subMax = 460;
  const kw = kicker ? measure(ctx, kicker, 8, 800, UI_FONT, 0.8) + 12 : 0;
  const tw = measure(ctx, caption, tSize, 900, UI_DISPLAY, 1.2) + (kicker ? kw + 8 : 0);
  const sw = sub ? Math.min(subMax, measure(ctx, sub, sSize, 600)) : 0;
  const pw = Math.round(Math.max(tw, sw) + 44), ph = sub ? CAPTION_PLATE.h : CAPTION_PLATE.hNoSub;
  const px = Math.round(W / 2 - pw / 2), py = CAPTION_PLATE.y;
  ctx.globalAlpha = 1 - COVER_FADE * airspaceCover(g, px - 2, py - 2, px + pw + 2, py + ph + 2);
  // Plate shadow and keyline wipe open with the plate itself.
  const half = (pw / 2 + 4) * open;
  ctx.beginPath(); ctx.rect(W / 2 - half, 0, half * 2, py + ph + 8); ctx.clip();
  // The whole plate (chrome and type) is baked once per caption; the wipe clips the cached blit.
  cachedLayer(ctx, 'caption', `${caption}|${sub}`, px - 8, 0, px + pw + 8, py + ph + 8, c => {
    c.textBaseline = 'middle';
    floatingCard(c, px, py, pw, ph, 6, 0.45);
    // thin worn-brass bezel around a painted enamel face
    brassFrame(c, px, py, pw, ph, 6, UI.brass, pw);
    paintedFace(c, px + 1.5, py + 1.5, pw - 3, ph - 3, 5, '#211812', '#140E0A', pw);
    // accent rails on both ends
    c.fillStyle = accent;
    rr(c, px + 7, py + 7, 3, ph - 14, 1.5); c.fill();
    rr(c, px + pw - 10, py + 7, 3, ph - 14, 1.5); c.fill();
    let tx = W / 2 - tw / 2;
    const ty = py + (sub ? 14 : ph / 2);
    if (kicker) {
      c.fillStyle = accent; rr(c, tx, ty - 6.5, kw, 13, 2.5); c.fill();
      text(c, kicker, tx + kw / 2, ty + 0.5, { size: 8, weight: 800, spacing: 0.8, color: UI.ink, align: 'center' });
      tx += kw + 8;
    }
    text(c, caption, tx, ty + 0.5, { size: tSize, weight: 900, family: UI_DISPLAY, spacing: 1.2, color: titleCol, outline: 'rgba(8,4,2,0.9)', outlineW: 3 });
    if (sub) text(c, sub, W / 2, py + 29.5, { size: sSize, weight: 600, color: '#F6EBDA', align: 'center', maxW: subMax });
  });
  if (open < 1) {
    // bright accent edges ride the wipe so a mid-wipe frame reads as motion, not a glitch
    ctx.fillStyle = accent;
    ctx.fillRect(W / 2 - half, py - 1, 2, ph + 2); ctx.fillRect(W / 2 + half - 2, py - 1, 2, ph + 2);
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

/** Top-anchored debrief plate, sized to its content. A soft stacked shadow, a crisp dark keyline and
 *  a brass edge keep it reading as a deliberate layer even where live aircraft pass behind it. */
function debriefPlate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, accent: string) {
  floatingCard(ctx, x, y, w, h, 10, 0.5);
  brassFrame(ctx, x, y, w, h, 10, UI.brass, 7);
  paintedFace(ctx, x + 2, y + 2, w - 4, h - 4, 8.5, '#251B15', '#130D0A', 7);
  // accent rail along the top lip (the verdict tab is riveted over it)
  ctx.fillStyle = accent; rr(ctx, x + 28, y + 2, w - 56, 2.5, 1.25); ctx.fill();
  rivet(ctx, x + 9, y + 9); rivet(ctx, x + w - 9, y + 9); rivet(ctx, x + 9, y + h - 9); rivet(ctx, x + w - 9, y + h - 9);
}

/** Verdict tab riveted over the banner's top edge (MISSION COMPLETE / MISSION FAILED). */
function verdictTab(ctx: CanvasRenderingContext2D, cx: number, y: number, label: string, fill: string) {
  const size = 8.5, sp = 1.4, w = Math.round(measure(ctx, label, size, 800, UI_FONT, sp) + 26), h = 15, x = Math.round(cx - w / 2);
  ctx.fillStyle = UI.edge; rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, 4); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x + 1, y + 2.5, w, h, 3); ctx.fill();
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x + 3, y + 1, w - 6, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + 3, y + h - 2, w - 6, 1);
  text(ctx, label, cx, y + h / 2 + 0.5, { size, weight: 800, spacing: sp, color: UI.ink, align: 'center' });
}

interface Debrief {
  kicker: string; kickerFill: string; title: string; titleSize: number; titleColor: string; titleOutline: string;
  sub: string; accent: string; cta: string; progress: number; ribbons: ReadonlyArray<(typeof RIBBONS)[number]>;
  alpha: number; rightAlpha: number; drop: number; slam: number;
}
/** Slim single-row banner pinned to the top edge: verdict | earned ribbons | CTA. It ends at y 64 so
 *  the relief strike wing (second wave leads at y 96, the victory pair at y 84) never touches it; the
 *  numbers live in the after-action report on the console below. */
export const BANNER = { y: 8, h: 56 } as const;
function debriefBanner(ctx: CanvasRenderingContext2D, g: Game, o: Debrief) {
  const padX = 26, gap = 20, ph = BANNER.h, py = BANNER.y - o.drop, cy = py + ph / 2;
  const kickW = measure(ctx, o.kicker, 8.5, 800, UI_FONT, 1.4) + 26;
  const titleW = measure(ctx, o.title, o.titleSize, 900, UI_DISPLAY, 1.2), subW = measure(ctx, o.sub, 12, 600);
  const leftW = Math.max(kickW, titleW, subW);
  const n = o.ribbons.length, rbW = n <= 2 ? 76 : n === 3 ? 62 : 56, rbH = 12, rbGap = n >= 3 ? 16 : 14, ribbonsW = n ? n * rbW + (n - 1) * rbGap : 0;
  const ctaH = 30, ctaW = Math.max(196, measure(ctx, o.cta, 11.5, 800, UI_FONT, 1.6) + 64);
  const pw = Math.round(padX * 2 + leftW + (n ? gap * 2 + ribbonsW : 0) + gap * 2 + ctaW), px = Math.round(W / 2 - pw / 2);
  // A relief jet or enemy airframe passing behind the banner shows through it.
  o = { ...o, alpha: o.alpha * (1 - COVER_FADE * airspaceCover(g, px - 2, py - 2, px + pw + 2, py + ph + 2)) };
  ctx.globalAlpha = o.alpha;
  // the painted plate body is baked (re-baked only while it drops in)
  cachedLayer(ctx, 'debrief', `${px}|${py.toFixed(2)}|${pw}|${o.accent}`, px - 8, py - 8, px + pw + 8, py + ph + 10, c => debriefPlate(c, px, py, pw, ph, o.accent));
  const lx = px + padX + leftW / 2;
  verdictTab(ctx, lx, py - 6, o.kicker, o.kickerFill);
  ctx.save(); ctx.translate(lx, py + 25); ctx.scale(o.slam, o.slam);
  text(ctx, o.title, 0, 0, { size: o.titleSize, weight: 900, family: UI_DISPLAY, spacing: 1.2, color: o.titleColor, outline: o.titleOutline, outlineW: 4, align: 'center' });
  ctx.restore();
  text(ctx, o.sub, lx, py + 45.5, { size: 12, weight: 600, color: UI.text, align: 'center' });
  let dx = px + padX + leftW + gap;
  const divider = (x: number) => { ctx.fillStyle = 'rgba(235,203,139,0.3)'; ctx.fillRect(x, py + 10, 1, ph - 20); };
  divider(dx);
  if (n) {
    // Ribbon slots are engraved into the plate from the start; each ribbon is stamped into its slot
    // as the second strike lands (never an empty half-plate mid-animation).
    const k = clamp(o.rightAlpha, 0, 1);
    let rx = dx + gap;
    for (const r of o.ribbons) {
      const by = cy - 13;
      if (k < 1) {
        ctx.globalAlpha = o.alpha;
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(rx, by, rbW, rbH);
        ctx.strokeStyle = 'rgba(235,203,139,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(rx + 0.5, by + 0.5, rbW - 1, rbH - 1);
      }
      if (k > 0.01) {
        const sc = 1 + 0.2 * (1 - k);
        ctx.save(); ctx.globalAlpha = o.alpha * k;
        ctx.translate(rx + rbW / 2, by + rbH / 2); ctx.scale(sc, sc); ctx.translate(-rbW / 2, -rbH / 2);
        medalRibbon(ctx, 0, 0, rbW, rbH, r.stripes);
        ctx.restore();
        ctx.globalAlpha = o.alpha * k;
        text(ctx, r.label, rx + rbW / 2, cy + 9, { size: 8.5, weight: 800, spacing: 0.5, color: UI.brassHi, align: 'center', maxW: rbW + rbGap - 9 });
      }
      rx += rbW + rbGap;
    }
    ctx.globalAlpha = o.alpha;
    dx += gap + ribbonsW + gap;
    divider(dx);
  }
  drawCtaPill(ctx, o.cta, dx + gap + ctaW / 2, cy + 0.5, o.accent, o.alpha, o.progress, ctaW, ctaH);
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
  const t = g.statusTimer - g.reliefBannerAt;
  const k1 = still() ? 1 : ease(t / 0.35);           // verdict drops in with the second strike
  const k2 = still() ? 1 : ease((t - 0.45) / 0.3);   // ribbons are stamped in once the bombs are falling
  ctx.save();
  ctx.textBaseline = 'middle';
  // A light warm edge vignette only: the finale stays fully visible.
  const v = ctx.createRadialGradient(W / 2, 250, 300, W / 2, 250, 660);
  v.addColorStop(0, 'rgba(20,12,6,0)'); v.addColorStop(1, `rgba(20,12,6,${0.18 * k1})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, CONSOLE_TOP - 10);
  debriefBanner(ctx, g, {
    kicker: 'MISSION COMPLETE', kickerFill: COLORS.relief, title: 'RELIEF ARRIVED', titleSize: 29, titleColor: COLORS.relief,
    titleOutline: 'rgba(6,24,20,0.9)', sub: commendation(g.earnedRibbons), accent: COLORS.relief, cta: 'CLICK TO PLAY AGAIN',
    progress: g.canRestart() ? 1 : clamp(t / 1.4, 0, 0.97), ribbons: RIBBONS.filter(r => g.earnedRibbons.includes(r.id)),
    alpha: k1, rightAlpha: k2, drop: (1 - k1) * 26, slam: 1
  });
  ctx.restore();
}

/** One line on who took the ridge, read off the field as it falls: the armor, the charge, the infantry or
 *  the gunships the player can see in the frame. Fixed for the rest of the defeat once read. */
let story = { heldFor: -1, text: '' };
export function overrunStory(g: Game): string {
  if (story.heldFor === g.heldFor && story.text) return story.text;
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
  const text = by.length ? `Overrun by ${by.join(' and ')}, ${left} short of relief.` : `The ridge fell ${left} short of relief.`;
  story = { heldFor: g.heldFor, text };
  return text;
}

function drawDefeat(ctx: CanvasRenderingContext2D, g: Game) {
  const t = g.statusTimer;
  const k = still() ? 1 : ease(t / 0.6);
  ctx.save();
  ctx.textBaseline = 'middle';
  // The red grade itself lives in drawStatusUnderlay (terrain only); over the units there is just a
  // light edge vignette, so the attackers stay crisp against the burning ridge.
  const v = ctx.createRadialGradient(W / 2, 260, 260, W / 2, 270, 620);
  v.addColorStop(0, 'rgba(70,0,14,0)'); v.addColorStop(1, `rgba(70,0,14,${0.26 * k})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, CONSOLE_TOP - 10);
  debriefBanner(ctx, g, {
    kicker: 'MISSION FAILED', kickerFill: COLORS.critical, title: 'POSITION LOST', titleSize: 30, titleColor: COLORS.critical,
    titleOutline: 'rgba(30,2,8,0.92)', sub: overrunStory(g), accent: COLORS.critical,
    cta: 'CLICK TO TRY AGAIN', progress: g.canRestart() ? 1 : clamp(t / 1.2, 0, 0.97), ribbons: [],
    alpha: k, rightAlpha: k, drop: 0, slam: still() ? 1 : 1 + 0.22 * (1 - ease(t / 0.3))
  });
  ctx.restore();
}

/**
 * Status tint for the world only, drawn by the compositor right after drawPlateGrade and BEFORE any
 * unit (inside the shake transform, hence the overscan). On defeat the painted ridge, sky and bedrock
 * take a deep red grade while tanks, infantry, fire and the HUD keep their full contrast on top.
 */
export function drawStatusUnderlay(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'lost') return;
  const k = still() ? 1 : ease(g.statusTimer / 0.6);
  if (k <= 0.01) return;
  ctx.save();
  const o = 24, gy = GROUND_Y + 8;
  // Multiply keeps the painted light and shadow; the tint fades out across the bedrock band so there
  // is no hard seam above the console.
  const g1 = Math.round(255 - 112 * k), b1 = Math.round(255 - 116 * k), tint = `rgb(255,${g1},${b1})`;
  ctx.globalCompositeOperation = 'multiply';
  // Sky and ridge: the setting sun is held out of the grade (identity at the disc, full tint by its halo)
  // so it stays a bright, readable disc burning through the red dusk.
  const sky = ctx.createRadialGradient(SUN.x, SUN.y, SUN.r, SUN.x, SUN.y, SUN.r * 3.2);
  sky.addColorStop(0, `rgb(255,${Math.round(255 - 18 * k)},${Math.round(255 - 60 * k)})`);
  sky.addColorStop(0.35, `rgb(255,${Math.round(255 - 70 * k)},${Math.round(255 - 90 * k)})`);
  sky.addColorStop(1, tint);
  ctx.fillStyle = sky; ctx.fillRect(-o, -o, W + o * 2, gy + o);
  const grade = ctx.createLinearGradient(0, gy, 0, CONSOLE_TOP);
  grade.addColorStop(0, tint); grade.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = grade; ctx.fillRect(-o, gy, W + o * 2, CONSOLE_TOP - gy);
  ctx.globalCompositeOperation = 'source-over';
  // Darken the terrain toward the edges: the figures in the middle ground pop forward.
  const v = ctx.createRadialGradient(W / 2, 300, 200, W / 2, 300, 640);
  v.addColorStop(0, 'rgba(40,0,8,0)'); v.addColorStop(1, `rgba(40,0,8,${0.42 * k})`);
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
