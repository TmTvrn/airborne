// The banzai charge's ground danger strip.
import { clamp, smoothstep } from '../../../collision.js';
import { KNOLL_FOOT_X, UNITS, groundAt } from '../../../config.js';
import type { Game } from '../../../game.js';
import type { Trooper } from '../../../types.js';
import { clock } from '../../common.js';
import { TEL, TEL_HOT, TEL_UNDER, blink, still } from '../palette.js';
import { isOnGround, tankScale } from '../tanks.js';
import { PIT_BOX, inStandoff } from './pitGeometry.js';
import { lineArrow } from './shapes.js';

/*
 * A glowing red chevron band painted on the sand along the charge lane (it follows the knoll slope),
 * from just ahead of the lead soldier toward the pit. While the squad winds up it is short and
 * amber-red; once committed it runs all the way up to the sandbags, red, with white-hot chevrons racing
 * to its tip. Hulls standing nearer than the strip occlude it (it lies on the ground behind them), so it
 * reads as part of the world, not a sign floating over it.
 */
const ARROW_MIN_X = KNOLL_FOOT_X + 8;
/** Strip length by squad size: one trooper gets a short lead, two a longer one, a full squad runs to the pit. */
const STRIP_LEN = [80, 150, 260] as const;
/** On the near strip of sand, just in front of the middle lane (below the sky line of every hull). */
const yAt = (x: number) => groundAt(x) + 4;
/** x ranges hidden behind nearer hulls (flat pairs). */
const occluded: number[] = [];
const hidden = (x: number) => { for (let i = 0; i < occluded.length; i += 2) if (x > occluded[i]! && x < occluded[i + 1]!) return true; return false; };
const arrowSpine: number[] = [];

/** Armour standing nearer than the strip hides it: those stretches are simply left out (no clip mask). */
function findOccluders(g: Game, x1: number, x0: number) {
  occluded.length = 0;
  for (const t of g.tanks) {
    if (!isOnGround(t) || t.x + 36 < x1 || t.x - 36 > x0 || t.y + UNITS.tankH < yAt(t.x) + 1.5) continue;
    occluded.push(t.x - 34 * tankScale(t), t.x + 34 * tankScale(t));
  }
}

/** Gradient lengths are quantised so each is built once (the end fades are soft enough not to show it). */
const GLOW_STEP = 8;
const glows = new Map<number, CanvasGradient>();
/** The soft red glow along a strip `len` long, from x = 0, fading out at both ends (no hard capsule edge). */
function glowGradient(ctx: CanvasRenderingContext2D, len: number) {
  const q = Math.max(1, Math.round(len / GLOW_STEP)) * GLOW_STEP;
  let gr = glows.get(q);
  if (!gr) {
    const fadeIn = Math.min(40, q * 0.3);
    gr = ctx.createLinearGradient(0, 0, q, 0);
    gr.addColorStop(0, 'rgba(255,58,26,0)'); gr.addColorStop(clamp(14 / q, 0, 0.4), 'rgba(255,58,26,0.6)');
    gr.addColorStop(clamp(1 - fadeIn / q, 0.5, 1), 'rgba(255,58,26,0.6)'); gr.addColorStop(1, 'rgba(255,58,26,0)');
    glows.set(q, gr);
  }
  return gr;
}

function strokeGlow(ctx: CanvasRenderingContext2D, x1: number, x0: number, sz: number, alpha: number, committed: boolean) {
  ctx.save();
  // (drawn from the strip's head at x = 0, so one gradient serves every position)
  ctx.translate(x1, 0);
  ctx.beginPath();
  let down = false;
  for (let x = x0; ; x -= 4) {
    const xx = Math.max(x, x1);
    if (hidden(xx)) down = false;
    else if (down) ctx.lineTo(xx - x1, yAt(xx)); else { ctx.moveTo(xx - x1, yAt(xx)); down = true; }
    if (xx <= x1) break;
  }
  ctx.globalAlpha = alpha * (committed ? 0.34 : 0.24);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = glowGradient(ctx, x0 - x1); ctx.lineWidth = 10 * sz; ctx.stroke();
  ctx.globalAlpha = alpha * (committed ? 0.3 : 0.22); ctx.lineWidth = 4 * sz; ctx.stroke();
  ctx.restore();
}

/** One flat chevron on the ground at (x, y) pointing along (c, sn): squashed, so it lies on the sand. */
function groundChevron(ctx: CanvasRenderingContext2D, x: number, y: number, c: number, sn: number, sz: number) {
  const L = 4.4 * sz, H = 4 * sz, T = 3 * sz;
  ctx.beginPath();
  ctx.moveTo(x + c * L, y + sn * L);
  ctx.lineTo(x - c * L - sn * H, y - sn * L + c * H);
  ctx.lineTo(x - c * (L - T) - sn * H, y - sn * (L - T) + c * H);
  ctx.lineTo(x + c * (L - T * 1.1), y + sn * (L - T * 1.1));
  ctx.lineTo(x - c * (L - T) + sn * H, y - sn * (L - T) - c * H);
  ctx.lineTo(x - c * L + sn * H, y - sn * L - c * H);
  ctx.closePath();
}

/** Inked chevrons (they hold on day sand and dusk ground) marching toward the pit. */
function marchingChevrons(ctx: CanvasRenderingContext2D, x1: number, x0: number, sz: number, alpha: number, committed: boolean, hot: boolean) {
  const gap = 24 * (0.7 + 0.3 * sz), speed = committed ? 66 : 26, shift = still() ? 0 : (clock * speed) % gap;
  const color = committed ? TEL : '#FF6A2A';
  const span = x0 - x1;
  ctx.lineJoin = 'miter';
  for (let x = x0 - 8 - shift; x > x1 + 4; x -= gap) {
    if (hidden(x - 4) || hidden(x + 4)) continue;
    const y = yAt(x), ang = Math.atan2(yAt(x - 4) - yAt(x + 4), -8);
    const tip = (x - x1) / span;                   // 0 at the head of the strip, 1 at the squad
    ctx.globalAlpha = alpha * (0.5 + 0.5 * smoothstep(1, 0.55, tip)) * smoothstep(0, 0.07, tip) * smoothstep(1, 0.9, tip);
    groundChevron(ctx, x, y, Math.cos(ang), Math.sin(ang), sz);
    ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = hot && tip < 0.3 ? TEL_HOT : color; ctx.fill();
  }
}

/** The strip for a squad of `n` whose lead soldier is `lead`. */
export function groundStrip(ctx: CanvasRenderingContext2D, g: Game, lead: Trooper, committed: boolean, alpha0: number, n: number) {
  // it stops ~40 px short of the pit (where the lane enters the stand-off ellipse)
  let xEnd: number = PIT_BOX.x1;
  while (xEnd < lead.x && inStandoff(xEnd, yAt(xEnd))) xEnd += 4;
  const x0 = lead.x - 13;
  const reach = committed ? (n >= 3 ? Infinity : STRIP_LEN[Math.max(0, n - 1)]!) : Math.min(175, STRIP_LEN[Math.max(0, Math.min(2, n - 1))]!);
  const x1 = Math.max(xEnd, committed ? x0 - reach : Math.max(ARROW_MIN_X - 60, x0 - reach));
  if (x0 - x1 < 30) return;
  // sized to the threat: a lone trooper's strip is short, thin and softer; a full squad's is the bold band
  const sz = clamp(0.26 + 0.25 * n, 0.5, 1), alpha = alpha0 * clamp(0.45 + 0.2 * n, 0.62, 1);
  findOccluders(g, x1, x0);
  ctx.save();
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  strokeGlow(ctx, x1, x0, sz, alpha, committed);
  const hot = committed && blink(9, 0.5);
  marchingChevrons(ctx, x1, x0, sz, alpha, committed, hot);
  if (committed) {
    // notched arrowhead where the strip stops short of the pit (flat on the ground: never a standing sign)
    ctx.globalAlpha = alpha;
    arrowSpine.length = 0; arrowSpine.push(x1 + 10, yAt(x1 + 10), x1, yAt(x1));
    lineArrow(ctx, arrowSpine, 13 * sz, hot);
  }
  ctx.restore();
}
