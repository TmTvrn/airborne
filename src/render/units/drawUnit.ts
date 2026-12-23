// Blits one unit from its baked layers: dusk, haze, wreck, drop shadow and hit flash; and splits a wreck in two.
import { clamp } from '../../collision.js';
import { TAU, puffCache } from '../common.js';
import { frame } from './frameFlags.js';
import { still } from './palette.js';
import { PAD, SS, type Src, layerCanvas, unitLayer } from './spriteLayers.js';
import { type BaseUnit, type UnitName, baseUnit, wreckName, BASE_UNITS } from './unitNames.js';
import { wreckSrc } from './wreckArt.js';

/**
 * Hit sparks: a ring of short bright streaks bursting out around a struck unit for the whole
 * flash, so a still frame catches the hit. Vector strokes only (no sprite draws).
 */
function hitSparks(ctx: CanvasRenderingContext2D, rx: number, ry: number, flash: number, seed: number, upper = false) {
  const k = clamp(flash, 0, 1), grow = 1 - k;
  const n = 6, prev = ctx.lineCap;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    // a unit standing on the ground only throws sparks up and sideways (never down into the dirt)
    const a = upper ? Math.PI * (1.04 + 0.92 * (i + 0.37 * ((seed * 7 + i * 3) % 5) / 2) / n) : (i + 0.37 * ((seed * 7 + i * 3) % 5)) / n * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    const r0 = 0.86 + grow * 0.3, len = 0.14 + 0.1 * ((i * 5 + seed) % 3) / 2;
    ctx.moveTo(c * rx * r0, s * ry * r0); ctx.lineTo(c * rx * (r0 + len), s * ry * (r0 + len * 0.8));
  }
  ctx.strokeStyle = 'rgba(255,128,40,0.9)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#FFFBE6'; ctx.lineWidth = 1; ctx.stroke();
  ctx.lineCap = prev;
}

/** Per-unit styling for the next drawUnit call, set by the layer that owns the unit and reset after it. */
export const unitStyle = {
  /** Opacity of a drop shadow cast onto the airframe below. */
  shadow: 0,
  /** Paint variation (TINT_FILTER index). */
  tint: 0,
  /** 0 live .. 1 burnt-out: a shot-down airframe sheds the live hostile rim within ~0.2 s of the kill. */
  wreck: 0,
  /** Local y of the ground under a landed hull: its hit flash and sparks never go below it. */
  ground: Infinity
};
/** Lays a cached layer over the unit at `alpha` (of the incoming `base` alpha). */
function blitOver(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement | null, x0: number, y0: number, base: number, alpha: number) {
  if (!c || alpha <= 0.01) return;
  ctx.globalAlpha = base * clamp(alpha, 0, 1); ctx.drawImage(c, x0, y0, c.width / SS, c.height / SS);
}

/** Draws a cached unit centred at the origin: outlined base, dusk variant, far-lane haze, wreck and hit flash. */
export function drawUnit(ctx: CanvasRenderingContext2D, name: UnitName, s: Src, flash: number, dusk: number, haze = 0) {
  const lost = frame.lost, tint = unitStyle.tint;
  const base0 = unitLayer(name, s, lost ? 'lost' : 'base', tint);
  if (!base0) return;
  const x0 = -(s.w / 2 + PAD), y0 = -(s.h / 2 + PAD), cw = base0.width / SS, ch = base0.height / SS;
  const base = ctx.globalAlpha;
  if (unitStyle.shadow > 0) {
    // slight drop shadow onto the airframe below (an overlap reads as intentional layering)
    const sh = unitLayer(name, s, 'shadow');
    if (sh) { ctx.globalAlpha = base * unitStyle.shadow; ctx.drawImage(sh, x0 + 2.5, y0 + 4, cw, ch); ctx.globalAlpha = base; }
    unitStyle.shadow = 0;
  }
  const wk = clamp(unitStyle.wreck, 0, 1);
  if (wk < 0.999) {
    // At full dusk the dusk layer covers the base completely: draw only it.
    if (dusk < 0.97) ctx.drawImage(base0, x0, y0, cw, ch);
    if (dusk > 0.05) blitOver(ctx, unitLayer(name, s, lost ? 'lostDusk' : 'dusk', tint), x0, y0, base, dusk >= 0.97 ? 1 : dusk);
    if (haze > 0.01) blitOver(ctx, unitLayer(name, s, dusk > 0.5 ? 'hazeDusk' : 'haze'), x0, y0, base, haze);
  }
  if (wk > 0.001) {
    // the wreck: torn silhouette, dim ember rim, burnt body
    const bn = baseUnit(name), ws = wreckSrc(bn, s);
    const wl = ws ? unitLayer(wreckName(bn), ws, 'wreck') : null;
    if (wl) { ctx.globalAlpha = base * wk; ctx.drawImage(wl, x0, y0, cw, ch); }
  }
  if (flash > 0.02) {
    // Hit flash: held for its whole (short) life so a still frame catches it. An additive white
    // brightens the body (interior detail survives), a white outline ring hugs the ink
    // outline (the silhouette stays crisp) and a ring of sparks bursts out around the hull.
    // A landed hull's flash stops at the ground line and its sparks fly up and sideways only.
    const clipped = unitStyle.ground < s.h / 2 + PAD;
    if (clipped) { ctx.save(); ctx.beginPath(); ctx.rect(x0 - 60, y0 - 60, cw + 120, unitStyle.ground - y0 + 60); ctx.clip(); }
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    // Kept low: a full-strength additive tint drives big airframes to flat white and erases their line art.
    blitOver(ctx, unitLayer(name, s, 'tint'), x0, y0, base, still() ? 0.3 : 0.4);
    ctx.globalCompositeOperation = prev;
    blitOver(ctx, unitLayer(name, s, 'ring'), x0, y0, base, 0.6);
    ctx.globalAlpha = base;
    if (!still()) hitSparks(ctx, Math.min(50, s.w * 0.56), Math.min(30, s.h * 0.7), flash, Math.round(s.w), unitStyle.ground < Infinity);
    if (clipped) ctx.restore();
  }
  ctx.globalAlpha = base;
}

const BREAK_TEETH = [[2, -0.5], [-2.4, -0.28], [2.2, -0.08], [-1.8, 0.12], [2.6, 0.3], [-1, 0.5]] as const;
/** Jagged break line at x = bx from top to bottom (adds to the current path). */
function breakEdge(ctx: CanvasRenderingContext2D, bx: number, top: number, bot: number, down: boolean) {
  const teeth = BREAK_TEETH;
  const span = bot - top;
  if (down) { ctx.lineTo(bx + 2, top); for (const [dx, f] of teeth) ctx.lineTo(bx + dx, top + span * (f + 0.5)); ctx.lineTo(bx - 1, bot); }
  else { ctx.lineTo(bx - 1, bot); for (let i = teeth.length - 1; i >= 0; i--) { const [dx, f] = teeth[i]!; ctx.lineTo(bx + dx, top + span * (f + 0.5)); } ctx.lineTo(bx + 2, top); }
}

/** One piece of an airframe broken at local x = bx (the tail side, x > bx, or the front), added to the current path. */
function piecePath(ctx: CanvasRenderingContext2D, s: Src, bx: number, tail: boolean) {
  const hw = s.w / 2 + PAD + 3, top = -s.h / 2 - PAD - 3, bot = s.h / 2 + PAD + 3;
  ctx.beginPath(); ctx.moveTo(tail ? hw + 2 : -hw, top); breakEdge(ctx, bx, top, bot, true); ctx.lineTo(tail ? hw + 2 : -hw, bot); ctx.closePath();
}
const pieceKeys = (end: string) => Object.fromEntries(BASE_UNITS.map(n => [n, `unit:w:${n}:${end}`])) as Record<BaseUnit, string>;
const FRONT_KEYS = pieceKeys('front'), TAIL_KEYS = pieceKeys('tail');
/** The burnt-out wreck of a unit cut into its front or tail piece, baked once (no clip mask at draw time). */
function wreckPiece(name: BaseUnit, s: Src, bx: number, tail: boolean): HTMLCanvasElement | null {
  const key = (tail ? TAIL_KEYS : FRONT_KEYS)[name];
  const hit = puffCache.get(key);
  if (hit) return hit;
  const ws = wreckSrc(name, s), whole = ws ? unitLayer(wreckName(name), ws, 'wreck') : null;
  if (!whole) return null;
  const [c, x] = layerCanvas(s);
  if (x) {
    x.setTransform(SS, 0, 0, SS, (s.w / 2 + PAD) * SS, (s.h / 2 + PAD) * SS);
    piecePath(x, s, bx, tail); x.clip();
    x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(whole, 0, 0);
  }
  puffCache.set(key, c);
  return c;
}
/**
 * A shot-down airframe in two pieces split at local x = bx: the tail piece offset by (dx, dy) and turned by `rot`
 * about the break, then the front piece. Once it has fully turned into its wreck (and its kill flash is over)
 * each piece is one baked image; only the first ~0.25 s after the kill clips the live sprite at draw time.
 */
export function drawSplit(ctx: CanvasRenderingContext2D, name: BaseUnit, src: Src, bx: number, dx: number, dy: number, rot: number, flash: number, dusk: number) {
  const baked = unitStyle.wreck >= 0.999 && flash < 0.02;
  const x0 = -(src.w / 2 + PAD), y0 = -(src.h / 2 + PAD);
  for (let piece = 0; piece < 2; piece++) {
    const tail = piece === 0;
    ctx.save();
    if (tail) { ctx.translate(bx + dx, dy); ctx.rotate(rot); ctx.translate(-bx, 0); }
    const c = baked ? wreckPiece(name, src, bx, tail) : null;
    if (c) ctx.drawImage(c, x0, y0, c.width / SS, c.height / SS);
    else { piecePath(ctx, src, bx, tail); ctx.clip(); drawUnit(ctx, name, src, tail ? 0 : flash, dusk); }
    ctx.restore();
  }
}
