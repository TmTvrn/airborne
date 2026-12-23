// Telegraph drawing primitives: chevrons, brackets, the candy stripe, arrowheads and countdown rings.
import { clamp } from '../../../collision.js';
import type { ThreatKind } from '../../../game.js';
import { TAU, clock } from '../../common.js';
import { TEL, TEL_HOT, TEL_UNDER, still } from '../palette.js';

/** Adds an open chevron centred at (x,y) pointing along angle `ang` to the current path. */
export function chevronPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, ang: number) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const bx = x - c * size * 0.5, by = y - s * size * 0.5;
  ctx.moveTo(bx - s * size * 0.8, by + c * size * 0.8); ctx.lineTo(x + c * size * 0.5, y + s * size * 0.5); ctx.lineTo(bx + s * size * 0.8, by - c * size * 0.8);
}
/** Starts a path holding one open chevron (stroke it with `inked`). */
export function chevron(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, ang: number) {
  ctx.beginPath(); chevronPath(ctx, x, y, size, ang);
}

/** Four L-shaped corner brackets around (x,y), rotated by `rot` (adds to the current path). */
export function brackets(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, arm: number) {
  const c = Math.cos(rot), s = Math.sin(rot);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const sx = i === 1 || i === 2 ? 1 : -1, sy = i < 2 ? -1 : 1;
    // the corner, then a point one arm-length back along each edge
    const px = sx * rx, py = sy * ry, ax = py - sy * arm, bx = px - sx * arm;
    ctx.moveTo(x + px * c - ax * s, y + px * s + ax * c);
    ctx.lineTo(x + px * c - py * s, y + px * s + py * c);
    ctx.lineTo(x + bx * c - py * s, y + bx * s + py * c);
  }
}

/** Stroke the current path twice: dark underlay, then colour. */
export function inked(ctx: CanvasRenderingContext2D, col: string, width: number, under = 3) {
  ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = width + under; ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke();
}

export const NO_DASH: number[] = [];
const candyDashes = new Map<number, number[]>();
function candyDash(seg: number) {
  let d = candyDashes.get(seg);
  if (!d) candyDashes.set(seg, d = [seg, seg * 0.72]);
  return d;
}

/**
 * THE telegraph stroke (one style for every threat aimed at the pit): a candy stripe. A solid
 * dark underlay, a white-hot line and saturated red segments marching along it toward the target,
 * so it holds at full contrast over a bright day sky, a magenta dusk sky, smoke and fireballs.
 * `flash` inverts it (red line, white segments) for the last instant before impact.
 */
export function candy(ctx: CanvasRenderingContext2D, width: number, speed = 90, flash = false, seg = 9) {
  const cap = ctx.lineCap;
  ctx.setLineDash(NO_DASH);
  ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = width + 2.4; ctx.stroke();
  ctx.strokeStyle = flash ? TEL : TEL_HOT; ctx.lineWidth = width; ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.setLineDash(candyDash(seg)); ctx.lineDashOffset = still() ? 0 : -clock * speed;
  ctx.strokeStyle = flash ? TEL_HOT : TEL; ctx.lineWidth = Math.max(1.3, width * 0.74); ctx.stroke();
  ctx.setLineDash(NO_DASH); ctx.lineDashOffset = 0;
  ctx.lineCap = cap;
}

/** Arrowhead at the end of a telegraph line (pointing along its last segment, toward the pit). */
export function lineArrow(ctx: CanvasRenderingContext2D, p: ArrayLike<number>, size: number, hot: boolean) {
  const n = p.length;
  if (n < 4) return;
  const x = p[n - 2]!, y = p[n - 1]!;
  // heading from a point a few px back along the line (robust to very short last segments)
  let bx = p[n - 4]!, by = p[n - 3]!;
  for (let i = n - 4; i >= 0 && Math.hypot(x - bx, y - by) < 6; i -= 2) { bx = p[i]!; by = p[i + 1]!; }
  const ang = Math.atan2(y - by, x - bx);
  ctx.beginPath();
  const c = Math.cos(ang), s = Math.sin(ang);
  ctx.moveTo(x + c * size * 0.55, y + s * size * 0.55);
  ctx.lineTo(x - c * size * 0.6 - s * size * 0.62, y - s * size * 0.6 + c * size * 0.62);
  ctx.lineTo(x - c * size * 0.3, y - s * size * 0.3);
  ctx.lineTo(x - c * size * 0.6 + s * size * 0.62, y - s * size * 0.6 - c * size * 0.62);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.fillStyle = hot ? TEL_HOT : TEL; ctx.fill();
}
/**
 * Countdown ring on the threat itself (time to impact or to firing): a dark track, a faint full ring and a
 * signal-red arc filling clockwise from 12 o'clock with `f` (0..1), white-hot tip at its leading end.
 */
export function countdownRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, w: number, f: number, hot: boolean) {
  const q = clamp(f, 0, 1), a0 = -Math.PI / 2, a1 = a0 + TAU * q;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = w + 3.2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,96,64,0.3)'; ctx.lineWidth = w; ctx.stroke();
  if (q > 0.01) {
    ctx.beginPath(); ctx.arc(x, y, r, a0, a1);
    ctx.strokeStyle = hot ? TEL_HOT : TEL; ctx.lineWidth = w; ctx.stroke();
    ctx.fillStyle = hot ? TEL : TEL_HOT;
    ctx.beginPath(); ctx.arc(x + Math.cos(a1) * r, y + Math.sin(a1) * r, w * 0.62, 0, TAU); ctx.fill();
  }
}
/**
 * Seconds of warning each threat class's countdown spans (a countdown reads full at impact). Absolute per
 * class, so a still frame shows the true time left however long the threat has been on screen.
 */
const ETA_SPAN: Record<ThreatKind, number> = { jet: 4.8, missile: 3.6, rocket: 2.6, shell: 3, tank: 4, gunship: 3.2, banzai: 7, commando: 6, mine: 5 };
export const etaFill = (v: { eta: number; kind: ThreatKind }) => 1 - clamp(v.eta / ETA_SPAN[v.kind], 0, 1);
