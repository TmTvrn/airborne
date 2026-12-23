// A falling wreck meeting the ground: contact test, clipping and the plough spray.
import { clamp, smoothstep } from '../../collision.js';
import { KNOLL_FOOT_X, groundAt } from '../../config.js';
import type { Aircraft } from '../../types.js';
import { clock, fract, getPuff } from '../common.js';
import { airHalf } from './airGeometry.js';
import { still } from './palette.js';

/** Top of the painted bedrock strip: below it (y >= 486) nothing but the plate is ever drawn. */
export const DIRT_Y = 486;
/** Lowest y a unit may reach at x: the knoll surface (a few px into it on the slope) or the top of the bedrock strip. */
const floorAt = (x: number) => Math.min(DIRT_Y, groundAt(x) + 8);
interface Contact { x: number; depth: number; span: number; }
const contactHit: Contact = { x: 0, depth: 0, span: 0 };
/**
 * A falling wreck near the ground: the world x of its lowest corner and how far that corner already sits
 * below the floor (negative while it is still clear), or null while the whole airframe is well above it.
 */
export function wreckContact(c: Aircraft, x: number, y: number, rot: number, sc: number): Contact | null {
  const [hw0, hh0] = airHalf(c);
  let hw = hw0 * sc * 1.06, hh = hh0 * sc * 1.1;
  // a helicopter's tail boom breaks off and drops below the fuselage (see drawBrokenHeli)
  if (c.kind === 'helicopter') { const t = c.spin / 9; hh += Math.min(140, smoothstep(0, 0.3, t) * (3 + t * t * 36) + 16); hw += 24; }
  if (c.kind === 'transport') { const t = c.burn ?? 0; hh += Math.min(120, smoothstep(0, 0.35, t) * (2 + t * t * 26)); hw += 16; }
  const cs = Math.cos(rot), sn = Math.sin(rot);
  let my = -Infinity, mx = x;
  for (let i = 0; i < 4; i++) {
    // the four corners of the box
    const lx = i === 1 || i === 2 ? hw : -hw, ly = i < 2 ? -hh : hh, wy = y + sn * lx + cs * ly;
    if (wy > my) { my = wy; mx = x + cs * lx - sn * ly; }
  }
  const fy = floorAt(mx);
  if (my < fy - 4) return null;
  contactHit.x = mx; contactHit.depth = my - fy; contactHit.span = hw + hh + 30;
  return contactHit;
}
/** Clips everything drawn next to above the ground (flat ground: one rectangle; over the knoll: its profile). */
export function clipToGround(ctx: CanvasRenderingContext2D, x: number, span: number) {
  ctx.beginPath();
  const x0 = x - span, x1 = x + span;
  if (x0 >= KNOLL_FOOT_X) ctx.rect(x0, -400, x1 - x0, DIRT_Y + 400);
  else {
    ctx.moveTo(x0, -400);
    for (let xx = x0; xx < x1; xx += 12) ctx.lineTo(xx, floorAt(xx));
    ctx.lineTo(x1, floorAt(x1)); ctx.lineTo(x1, -400); ctx.closePath();
  }
  ctx.clip();
}
/** Where a falling wreck digs into the ground: dirt thrown up and fire licking out along the cut. */
export function drawPlough(ctx: CanvasRenderingContext2D, x: number, depth: number, seed: number) {
  const k = clamp(depth / 22, 0.35, 1), y = floorAt(x);
  const f = still() ? 0.8 : 0.75 + 0.25 * Math.sin(clock * 29 + seed);
  ctx.save();
  ctx.globalAlpha = 0.9;
  const dust = getPuff('rgba(150,108,66,0.9)');
  ctx.drawImage(dust, x - 26 * k, y - 22 * k, 52 * k, 30 * k);
  ctx.drawImage(dust, x - 4 - 14 * k, y - 34 * k, 28 * k, 26 * k);
  ctx.globalCompositeOperation = 'lighter';
  const fire = getPuff('', true);
  ctx.globalAlpha = 0.95; ctx.drawImage(fire, x - 15 * k * f, y - 22 * k * f, 30 * k * f, 26 * k * f);
  ctx.globalAlpha = 0.75; ctx.drawImage(fire, x + 6 - 9 * k, y - 14 * k, 18 * k, 14 * k);
  ctx.globalCompositeOperation = 'source-over';
  // clods kicked up off the cut
  ctx.globalAlpha = 1; ctx.fillStyle = '#4A3424';
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI * (0.18 + 0.2 * i) - (still() ? 0 : fract(clock * 1.3 + i * 0.27) * 0.1), d = (8 + i * 6) * k;
    ctx.fillRect(x + Math.cos(a) * d - 1.2, y + Math.sin(a) * d - 1.2, 2.4, 2.4);
  }
  ctx.restore();
}
