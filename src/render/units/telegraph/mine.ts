// Armed air-mine drop line, landing ring and blast radius.
import { UNITS } from '../../../config.js';
import type { AirMine } from '../../../types.js';
import { TAU, clock, fract } from '../../common.js';
import { TEL, blink, pulse, still } from '../palette.js';
import { queueTag } from './labels.js';
import { mineLanding, scratch } from './layout.js';
import { yieldingPath } from './lineGaps.js';
import { PIT_CX, PIT_CY, PIT_RX, PIT_RY, inStandoff, trimToStandoff } from './pitGeometry.js';
import { type ThreatView, labelAlpha, lineA, telA, telW } from './ranking.js';
import { candy, lineArrow } from './shapes.js';

/** An armed mine shows its blast radius only in its last moments before impact. */
export const MINE_RING_ETA = 1.25;

/** A circle of radius `r` about the mine as a path, broken where it would cross the pit. */
function ringClearOfPit(ctx: CanvasRenderingContext2D, m: AirMine, r: number) {
  ctx.beginPath();
  let down = false;
  for (let i = 0; i <= 72; i++) {
    const t = i / 72 * TAU, x = m.x + Math.cos(t) * r, y = m.y + Math.sin(t) * r;
    if (((x - PIT_CX) / (PIT_RX + 10)) ** 2 + ((y - PIT_CY) / (PIT_RY + 10)) ** 2 <= 1) { down = false; continue; }
    if (down) ctx.lineTo(x, y); else { ctx.moveTo(x, y); down = true; }
  }
}

/**
 * Armed mine drifting onto the pit, marked from the moment it drops (mine class): a vertical drop
 * line to a pulsing ground ring where it will land, and (only in its last second) its blast radius.
 * Even at rank 2+ the drop line and ring stay (thinner): a mine is never unmarked.
 */
export function drawMineThreat(ctx: CanvasRenderingContext2D, m: AirMine, v: ThreatView, ring: number) {
  const s = v.s, a = telA(s), top = s >= 0.5;
  ctx.save();
  if (ring > 0.02) {
    // blast radius in its last moments, broken where it would cross the pit (never drawn over the gun or crew)
    const R = UNITS.airMineRadius, q = still() ? 0.35 : fract(clock * 1.4 + m.id * 0.31);
    ctx.globalAlpha = 0.95 * ring;
    ringClearOfPit(ctx, m, R); candy(ctx, 2.4, -24, blink(8, 0.5), 14);
    ctx.strokeStyle = `rgba(255,120,90,${0.6 * (1 - q)})`; ctx.lineWidth = 2;
    ringClearOfPit(ctx, m, R * (1 - q * 0.8)); ctx.stroke();
  }
  const [lx, ly] = mineLanding(m);
  const pk = pulse(8, m.id);
  ctx.globalAlpha = Math.max(a, 0.85);
  const x0 = m.x + m.vx * 0.25, y0 = m.y + 24, y1 = ly - 8;
  if (y1 - y0 > 12 && !inStandoff(x0, y0)) {
    // the drop line stays at every rank (a mine is never unmarked), breaking where a higher-ranked line crosses
    // it, and stopping short of the pit with an arrowhead
    let P: number[] = v.pts;
    if (!v.hasLine) { scratch.length = 0; scratch.push(x0, y0, lx, y1); trimToStandoff(scratch); P = scratch; }
    if (P.length >= 4) {
      ctx.globalAlpha = Math.max(lineA(s), 0.8);
      yieldingPath(ctx, P, v.hasLine ? v.rank : 99); candy(ctx, top ? telW(s, 2.8) : 1.9, 70, false, 9);
      if (inStandoff(lx, ly - 8)) lineArrow(ctx, P, top ? 11 : 8, false);
    }
    ctx.globalAlpha = Math.max(a, 0.85);
  }
  // pulsing landing ring on the ground where it will come down (a mine bound for the pit: the pit alert marks it)
  if (!inStandoff(lx, ly - 2)) {
    ctx.beginPath(); ctx.ellipse(lx, ly - 2, (top ? 17 : 13) + pk * 4, (top ? 5.6 : 4.4) + pk * 1.2, 0, 0, TAU);
    candy(ctx, top ? 2.4 : 1.9, 40, top && blink(6, 0.5), 6);
  }
  // label beside the mine (clear of the drop line, which runs down from it)
  if (a > 0.03) queueTag(ctx, m.x + 52, m.y - 2, 'AIR MINE', TEL, labelAlpha(s), 9);
  ctx.restore();
}
