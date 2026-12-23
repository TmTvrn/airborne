// Jet, missile, rocket and gunship telegraphs.
import { clamp } from '../../../collision.js';
import { PIVOT, W } from '../../../config.js';
import type { Aircraft, EnemyProjectile, Jet } from '../../../types.js';
import { clock } from '../../common.js';
import { JET_HALF } from '../airGeometry.js';
import { GUN_GEO } from '../helicopter.js';
import { TEL, blink, pulse, still } from '../palette.js';
import { edgeSource, jetSource } from './inbound.js';
import { scratch } from './layout.js';
import { yieldingPath } from './lineGaps.js';
import { chevronRing, jetBrackets, missileRing } from './marks.js';
import { inPit, inStandoff, standoffEdge } from './pitGeometry.js';
import { type ThreatView, lineA, ranked, telA, telW } from './ranking.js';
import { candy, chevronPath, countdownRing, etaFill, inked, lineArrow } from './shapes.js';

/**
 * Jet on its attack run (seeking, then locked). Class marker at every rank: lock brackets around
 * the airframe, closing in as the lock completes. The next two hits also draw the straight lock
 * line from its nose to the pit (the candy stripe; the second one softer), thicker and faster once
 * the lock starts. A seek line waits until the whole jet is in frame: while it is still crossing the
 * edge only its inbound lane runs on ahead of it. Whenever the line's source (the nose) is within
 * 30 px of the edge, an edge marker (chevron + jet glyph) stands in for it; while the nose is still
 * off screen, the inbound edge chip (drawInboundEdge) already does.
 */
export function drawJetThreat(ctx: CanvasRenderingContext2D, j: Jet, v: ThreatView) {
  const s = v.s, nose = j.x - JET_HALF;
  if (nose > W - 8) return;
  const a = telA(s);
  const lock = j.lockStarted, k = lock ? 1 - clamp(j.lock / 0.38, 0, 1) : 0;
  const hot = lock && k > 0.45 && blink(12, 0.5);
  ctx.save();
  ctx.globalAlpha = Math.max(a, 0.9);
  // the countdown on the brackets: the seek run toward the lock point, then the lock itself (to missile release)
  const lockX = PIVOT.x + 680, f = lock ? 0.5 + 0.5 * k : 0.5 * (1 - clamp((j.x - lockX) / 260, 0, 1));
  jetBrackets(ctx, j.x - 2, j.y + 1, k, s >= 0.5 ? 2.6 : 2, hot, f);
  const [sx] = jetSource(j);
  if (nose + 12 > W - 30) edgeSource(ctx, j.y, 'jet', hot, Math.max(a, 0.9));
  if (v.hasLine) {
    ctx.globalAlpha = lineA(s);
    yieldingPath(ctx, v.pts, v.rank); candy(ctx, telW(s, lock ? 3.4 : 3), lock ? 280 : 170, hot, lock ? 8 : 11);
    lineArrow(ctx, v.pts, lock ? 13 : 11, hot);
  } else if (a > 0.03) {
    // still crossing the edge: no seek line yet, its inbound lane runs on ahead of the nose
    const lx = Math.min(sx - 14, nose - 6), ly = j.y + 2;
    ctx.globalAlpha = lineA(s);
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx - 170, ly);
    candy(ctx, telW(s, 2.6), -150, false, 12);
    const slide = still() ? 0 : (clock * 46) % 15;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) chevronPath(ctx, lx - 16 - i * 15 - slide, ly, 10, Math.PI);
    inked(ctx, TEL, 3);
  }
  ctx.restore();
}

/** True if a sooner missile flies close by (it takes the full lock ring). */
function nearerMissileBeside(pr: EnemyProjectile, eta: number) {
  for (const o of ranked) if (o.kind === 'missile' && o.id !== pr.id && o.eta < eta && Math.hypot(o.x - pr.x, o.y - pr.y) < 52) return true;
  return false;
}

/**
 * Missile or rocket in flight. Class marker at every rank: a missile wears a big spinning lock ring,
 * a rocket a small chevron ring plus a short lead along its path. The next two hits also draw the
 * long line to the pit (the candy stripe; the second one softer).
 */
export function drawIncoming(ctx: CanvasRenderingContext2D, pr: EnemyProjectile, v: ThreatView) {
  // inside the pit bracket the round is a blink from impact: the flashing bracket answers it
  if (inPit(pr.x, pr.y)) return;
  const s = v.s, a = telA(s), missile = pr.kind === 'missile';
  const [ex, ey] = standoffEdge(pr.x, pr.y);
  const d = Math.hypot(ex - pr.x, ey - pr.y) || 1;
  const hot = v.eta < 1.2 && blink(12, 0.5);
  ctx.save();
  if (v.hasLine) {
    ctx.globalAlpha = lineA(s);
    yieldingPath(ctx, v.pts, v.rank); candy(ctx, telW(s, missile ? 3.2 : 2.6), 240, hot, 9);
    lineArrow(ctx, v.pts, missile ? 12 : 10, hot);
  }
  ctx.globalAlpha = Math.max(a, 0.9);
  // Two missiles flying together get one full lock ring (on the nearer one), not a knot of two.
  const crowded = missile && nearerMissileBeside(pr, v.eta);
  if (crowded) chevronRing(ctx, pr.x, pr.y, 13, 5, 1.8, pr.id, hot);
  else if (missile) missileRing(ctx, pr.x, pr.y, (s >= 0.5 ? 27 : 23) + pulse(12, pr.id) * 3, s >= 0.5 ? 2.6 : 2.2, pr.id, hot, etaFill(v));
  else {
    if (!(v.hasLine && a > 0.5) && !inStandoff(pr.x, pr.y)) {
      // short lead: where the rocket is heading
      const sp = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / sp, uy = pr.vy / sp, l = Math.min(74, d);
      if (l > 34) { scratch.length = 0; scratch.push(pr.x + ux * 22, pr.y + uy * 22, pr.x + ux * l, pr.y + uy * l); yieldingPath(ctx, scratch, 99); candy(ctx, 1.8, 120); }
    }
    chevronRing(ctx, pr.x, pr.y, 17, 6.5, s >= 0.5 ? 2.4 : 2.1, pr.id, hot);
  }
  ctx.restore();
}

/** Gunship rocket wind-up: a chevron ring on its pods (rocket class) and, for the next two hits, the lock line to the pit. */
export function drawGunshipLock(ctx: CanvasRenderingContext2D, h: Aircraft, v: ThreatView) {
  const s = v.s, a = telA(s), hot = blink(9, 0.5);
  const px = h.x + GUN_GEO.pod[0], py = h.y + GUN_GEO.pod[1];
  ctx.save();
  if (px - 8 > W - 30) edgeSource(ctx, py + 2, 'gunship', hot, Math.max(a, 0.9));
  if (v.hasLine) {
    ctx.globalAlpha = lineA(s);
    yieldingPath(ctx, v.pts, v.rank); candy(ctx, telW(s, 3), 160, hot, 8);
    lineArrow(ctx, v.pts, 11, hot);
  }
  ctx.globalAlpha = Math.max(a, 0.9);
  chevronRing(ctx, px - 3, py, 13, 5.5, s >= 0.5 ? 2.2 : 1.9, h.id, hot && s >= 0.5);
  // its salvo countdown rides the pods
  if (s >= 0.5) countdownRing(ctx, px - 3, py, 20, 2, etaFill(v), hot);
  ctx.restore();
}
