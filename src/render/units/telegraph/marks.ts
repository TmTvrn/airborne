// Class telegraph shapes worn by a threat itself.
// Every lethal round and wind-up wears its own shape at every rank (rank only scales it):
// jet = lock brackets, missile = spinning lock ring, rocket = chevron ring, shell = arc + impact cross,
// mine = drop line + ground ring, banzai = ground strip, tank = muzzle ring + laser sight,
// commando = "!" diamond on the carrier, fuse ring on the ledge.
import { lerp } from '../../../collision.js';
import { W } from '../../../config.js';
import { TAU, clock } from '../../common.js';
import { JET_HALF } from '../airGeometry.js';
import { TEL, TEL_HOT, TEL_UNDER, still } from '../palette.js';
import { brackets, chevronPath, countdownRing, inked } from './shapes.js';

/**
 * Jet: four lock brackets around the airframe, closing in and their arms lengthening (k 0..1) as the lock
 * completes, with the lock countdown ring riding the nose-side top bracket (fills as the missile release nears).
 */
export function jetBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, w: number, hot: boolean, f: number) {
  ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
  const rx = lerp(JET_HALF + 13, JET_HALF + 4, k), ry = lerp(22, 16, k);
  brackets(ctx, x, y, rx, ry, 0, lerp(9, 13, k));
  inked(ctx, hot ? TEL_HOT : TEL, w, 3.4);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  countdownRing(ctx, x - rx - 1, y - ry - 1, 6.2, 2.2, f, hot);
}

/** Missile: a big spinning lock ring (four red arcs on a dark ring, white-hot ticks pointing in) around its time-to-impact countdown. */
export function missileRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, w: number, phase: number, hot: boolean, f: number) {
  const rot = still() ? 0.4 : clock * 3.4 + phase;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = w + 3.4; ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 4; i++) { const a0 = rot + i * TAU / 4 + 0.26; ctx.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r); ctx.arc(x, y, r, a0, a0 + TAU / 4 - 0.52); }
  ctx.strokeStyle = hot ? TEL_HOT : TEL; ctx.lineWidth = w; ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 4; i++) { const a = rot + i * TAU / 4, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(x + c * (r + 4.5), y + s * (r + 4.5)); ctx.lineTo(x + c * (r - 6), y + s * (r - 6)); }
  inked(ctx, hot ? TEL : TEL_HOT, 2.2, 2.8);
  // time-to-impact countdown inside the reticle
  countdownRing(ctx, x, y, r - 9.5, 2.6, f, hot);
}

/** Rocket: a small ring of three chevrons pointing in at the round, turning slowly. */
export function chevronRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, size: number, w: number, phase: number, hot = false) {
  const rot = still() ? 0 : clock * 2.6 + phase;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { const a = rot + i * TAU / 3; chevronPath(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, size, a + Math.PI); }
  inked(ctx, hot ? TEL_HOT : TEL, w, 3);
}

/** Tank shell: an impact cross where the round comes down (white-hot in its last instant). */
export function impactCross(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, hot: boolean) {
  if (x < -10 || x > W + 10) return;
  ctx.beginPath();
  ctx.moveTo(x - size, y - size * 0.62); ctx.lineTo(x + size, y + size * 0.62);
  ctx.moveTo(x + size, y - size * 0.62); ctx.lineTo(x - size, y + size * 0.62);
  inked(ctx, hot ? TEL_HOT : TEL, 2.6, 3.4);
  ctx.fillStyle = hot ? TEL : TEL_HOT; ctx.beginPath(); ctx.arc(x, y, 1.7, 0, TAU); ctx.fill();
}
