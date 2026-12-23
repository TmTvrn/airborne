// Clock numerals on fixed-width slots, so a ticking clock never shuffles sideways.
import { UI_NUM, font, measure, text } from './theme.js';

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
