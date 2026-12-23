// The hostile aircraft layer: draw order, per-airframe variation and falling wrecks.
import { smoothstep } from '../../collision.js';
import type { Game } from '../../game.js';
import type { Aircraft } from '../../types.js';
import { clock, pos } from '../common.js';
import { TRANSPORT_SCALE, airHalf, idHash } from './airGeometry.js';
import { drawAirframeFire } from './airframeFire.js';
import { drawDamagePips } from './damagePips.js';
import { unitStyle } from './drawUnit.js';
import { scanGunFire } from './gunFire.js';
import { drawHeli } from './helicopter.js';
import { frame } from './frameFlags.js';
import { drawJet } from './jet.js';
import { drawMinesOnTop } from './mines.js';
import { still } from './palette.js';
import { cursorShown } from './telegraph/warnings.js';
import { drawTransport } from './transport.js';
import { clipToGround, drawPlough, wreckContact } from './wreckGround.js';

function dyingRotation(c: Aircraft) {
  // Nose-down (negative) roll that steepens as the airframe falls.
  if (c.kind === 'helicopter') return -(0.3 + Math.min(0.7, c.spin * 0.085)) + Math.sin(c.spin * 1.7) * 0.2;
  return -Math.min(c.kind === 'jet' ? 0.95 : 0.75, 0.14 + c.spin * 0.3);
}

/** Stable draw depth inside the aircraft layer: wrecks behind everything, then transports, troop helis, gunships, jets. */
function airDepth(c: Aircraft) {
  const rank = c.kind === 'transport' ? 0 : c.kind === 'helicopter' ? (c.variant === 'gunship' ? 2 : 1) : 3;
  return (c.state === 'dying' ? 0 : 10) + rank;
}
const airOrder: Aircraft[] = [];

/** True if `c` overlaps an airframe drawn before it (index < i) in this frame's draw order. */
function overlapsBelow(i: number, a: number) {
  const c = airOrder[i]!, p = pos(c, a), [hw, hh] = airHalf(c);
  for (let j = 0; j < i; j++) {
    const o = airOrder[j]!;
    if (o.state === 'dying') continue;
    const q = pos(o, a), [ow, oh] = airHalf(o);
    if (Math.abs(p.x - q.x) < hw + ow - 6 && Math.abs(p.y - q.y) < hh + oh - 4) return true;
  }
  return false;
}

/** A slow bank wobble of its own, so a flight never moves as one. */
function wobble(c: Aircraft, hash: number) {
  if (c.state === 'dying' || still()) return 0;
  const amplitude = c.kind === 'jet' ? 0.012 : c.kind === 'transport' ? 0.018 : 0.03;
  return Math.sin(clock * (0.8 + ((hash >> 4) & 3) * 0.17) + (hash & 63) * 0.1) * amplitude;
}

function drawAirframe(ctx: CanvasRenderingContext2D, g: Game, c: Aircraft, a: number, dusk: number) {
  const p = pos(c, a);
  const dying = c.state === 'dying';
  // per-instance variation from the id (+-4% size, a paint tint), so ships of one type never read as clones
  const hash = idHash(c.id), scale = 1 + ((hash & 15) / 15 - 0.5) * 0.08;
  const rot = (dying ? dyingRotation(c) : c.tilt) + wobble(c, hash);
  unitStyle.tint = (hash >> 7) % 3;
  // a shot-down airframe turns into its wreck within ~0.2 s (the live hostile rim is gone)
  unitStyle.wreck = dying ? smoothstep(0, 0.2, c.burn ?? 1) : 0;
  // a falling wreck never draws below the ground: it ploughs in (clipped at the surface) with a dirt and fire spray
  const contact = dying ? wreckContact(c, p.x, p.y, rot, scale) : null;
  if (contact) { ctx.save(); clipToGround(ctx, p.x, contact.span); }
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(rot); ctx.scale(scale, scale);
  if (c.kind === 'helicopter') drawHeli(ctx, c, g, dusk);
  else if (c.kind === 'transport') { ctx.scale(TRANSPORT_SCALE, TRANSPORT_SCALE); drawTransport(ctx, c, dusk); }
  else drawJet(ctx, c, dusk);
  unitStyle.shadow = 0; unitStyle.tint = 0; unitStyle.wreck = 0;
  ctx.restore();
  if (dying) drawAirframeFire(ctx, c, p.x, p.y, rot);
  if (contact) { ctx.restore(); if (contact.depth > 0) drawPlough(ctx, contact.x, contact.depth, c.id); }
}

export function drawAircraft(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  frame.demo = !cursorShown(g);
  scanGunFire(g);
  airOrder.length = 0;
  for (const c of g.aircraft) if (c.alive && !(c.kind === 'jet' && c.state === 'warning')) airOrder.push(c);
  airOrder.sort((p, q) => airDepth(p) - airDepth(q) || p.id - q.id);
  for (let i = 0; i < airOrder.length; i++) {
    const c = airOrder[i]!;
    // an airframe passing over another one casts a slight drop shadow on it
    if (c.state !== 'dying' && i > 0 && overlapsBelow(i, a)) unitStyle.shadow = 0.38;
    drawAirframe(ctx, g, c, a, dusk);
  }
  // Air mines draw over every airframe (a mine's chute never reads as part of a helicopter behind it).
  drawMinesOnTop(ctx, g, a);
  if (!frame.demo && g.status === 'active') drawDamagePips(ctx, g, airOrder, a);
}
