// Typography, palette, layout and the text / shape primitives shared by every screen-space element.
import { clamp } from '../../collision.js';
import { COLORS, GROUND_Y } from '../../config.js';
import { clock, reducedMotion } from '../common.js';

// One stack everywhere in the UI. Inter / Inter Display / JetBrains Mono are what the capture
// machine has; the fallbacks keep the same heavy-grotesk + mono pairing on desktop OSes.
export const UI_FONT = '"Inter", "Segoe UI", "Helvetica Neue", Arial, system-ui, sans-serif';

export const UI_DISPLAY = '"Inter Display", "Inter", "Segoe UI", "Helvetica Neue", Arial, system-ui, sans-serif';

/** Typewriter face for the defeat's paper documents: a heavy mono with a plain (unslashed) zero, falling back
 *  to the classic Courier typewriter, so typed times never read as code. */
export const UI_TYPE = '"Liberation Mono", "Courier New", Cousine, Courier, monospace';

export const font = (weight: number, size: number, family = UI_FONT) => `${weight} ${size}px ${family}`;

/** One numeral style for the HUD: every number (clocks, heat %, debrief stats) uses the heavy display face;
 *  clocks set it per fixed-width slot (see clockDigits). Only the defeat's paper documents are typed in mono. */
export const UI_NUM = UI_DISPLAY;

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

/** Victory palette: gilt and teal enamel. */
export const GILT = { hi: '#FFE9A6', mid: '#E6B653', lo: '#9A6A1E', ink: '#3B2508' } as const;

export const ENAMEL = { top: '#124B4C', bot: '#082729' } as const;

/** Defeat palette: aged telegram paper, typewriter ink, red stamp ink. */
export const PAPER = { top: '#EDE2C6', bot: '#D9C7A0', ink: '#2A1E15', soft: 'rgba(42,30,21,0.7)', head: 'rgba(42,30,21,0.86)', rule: 'rgba(78,54,32,0.5)', stamp: '#B5122F' } as const;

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
export const REPORT = { x: LAYOUT.mission.x, w: LAYOUT.controls.x + LAYOUT.controls.w - LAYOUT.mission.x } as const;

export const still = () => reducedMotion?.matches === true;

export const blink = (rate: number) => still() ? 1 : 0.5 + 0.5 * Math.sin(clock * rate);

export const fmt = (sec: number) => { const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export const ease = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);

export const TAU = Math.PI * 2;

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
  if (o.maxW !== undefined) {
    const mw = measure(ctx, s, size, wt, fam, sp);
    if (mw > o.maxW) size = Math.max(Math.min(MIN_TEXT, size), size * o.maxW / mw);
  }
  ctx.font = font(wt, size, fam);
  ctx.letterSpacing = `${sp}px`;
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

/** Text widths, so the console does not re-measure the same strings every frame. */
const widths = new Map<string, number>();
const MAX_WIDTHS = 512;

/** Width of \`s\` set in the given face (without the trailing letter-spacing). */
export function measure(ctx: CanvasRenderingContext2D, s: string, size: number, weight = 700, family = UI_FONT, spacing = 0) {
  const key = `${weight}|${size}|${spacing}|${family}|${s}`;
  let width = widths.get(key);
  if (width === undefined) {
    ctx.font = font(weight, size, family); ctx.letterSpacing = `${spacing}px`;
    width = ctx.measureText(s).width - spacing;
    if (widths.size >= MAX_WIDTHS) widths.clear();
    widths.set(key, width);
  }
  return width;
}

export function resetTextCache() { widths.clear(); }
