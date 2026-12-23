// The hostile aircraft layer: draw order, per-airframe variation, falling wrecks and damage pips.
import { assets } from '../../assets.js';
import { smoothstep } from '../../collision.js';
import { W, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import type { Aircraft } from '../../types.js';
import { clock, getPuff, pos } from '../common.js';
import { TRANSPORT_SCALE, airHalf, idHash } from './airGeometry.js';
import { GUNSHIP_H } from './airframeArt.js';
import { unitStyle } from './drawUnit.js';
import { drawHeli, heliGeo } from './helicopter.js';
import { HUD_TOP, frame } from './hud.js';
import { drawJet } from './jet.js';
import { drawMinesNow } from './mines.js';
import { AMBER, TEL, still } from './palette.js';
import { cursorShown } from './telegraph/warnings.js';
import { drawTransport } from './transport.js';
import { clipToGround, drawPlough, wreckContact } from './wreckGround.js';

function dyingRotation(c: Aircraft) {
  // Nose-down (negative) roll that steepens as the airframe falls.
  if (c.kind === 'helicopter') return -(0.3 + Math.min(0.7, c.spin * 0.085)) + Math.sin(c.spin * 1.7) * 0.2;
  return -Math.min(c.kind === 'jet' ? 0.95 : 0.75, 0.14 + c.spin * 0.3);
}

/** Flames that cling to a falling airframe, streaming up and back (world space). */
function drawAirframeFire(ctx: CanvasRenderingContext2D, c: Aircraft, x: number, y: number, rot: number) {
  const pts: ReadonlyArray<readonly [number, number]> = c.kind === 'helicopter' ? [[heliGeo(c.variant === 'gunship').brk - 3, -1], [-4, -12]]
    : c.kind === 'jet' ? [[42, 3], [8, 2]] : [[-39, -5], [-32, 14], [35, -2]];
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const fire = getPuff('', true), smoke = getPuff('rgba(26,20,18,0.85)');
  ctx.save();
  pts.forEach(([lx, ly], i) => {
    const wx = x + cs * lx - sn * ly, wy = y + sn * lx + cs * ly;
    ctx.globalCompositeOperation = 'source-over';
    for (let k = 3; k >= 1; k--) {
      const s = 12 + k * 6;
      ctx.globalAlpha = 0.5 - k * 0.08;
      ctx.drawImage(smoke, wx + k * 9 - s / 2, wy - k * 13 - s / 2, s, s);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const fl = still() ? 0.8 : 0.7 + 0.3 * Math.sin(clock * (26 + k * 7) + i * 2.3 + c.id);
      const s = (17 - k * 3) * fl * (i === 0 ? 1.15 : 0.9);
      ctx.globalAlpha = 0.95 - k * 0.17;
      ctx.drawImage(fire, wx + k * 4.5 - s / 2, wy - k * 6.5 - s / 2, s, s);
    }
  });
  ctx.restore();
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

/** Compact damage pips (no word) on a small dark bar, tucked just above a damaged heavy airframe. */
function pipBar(ctx: CanvasRenderingContext2D, x: number, y: number, hp: number, maxHp: number) {
  const pw = 5, ph = 4, gap = 1.6;
  const w = maxHp * pw + (maxHp - 1) * gap + 5, h = ph + 4, x0 = x - w / 2, y0 = y - h / 2;
  ctx.fillStyle = 'rgba(18,9,7,0.9)';
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.6)'; ctx.lineWidth = 1; ctx.stroke();
  for (let i = 0; i < maxHp; i++) {
    ctx.fillStyle = i < hp ? (hp <= 1 ? TEL : AMBER) : 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0 + 2.5 + i * (pw + gap), y0 + 2, pw, ph);
  }
}

/**
 * Muzzle flash per helicopter this frame (strafing gunships and door gunners): a strength (1 while a
 * round has just left the gun, softer while the burst's last rounds are still close) and the firing
 * angle. Derived from the tracers in flight, so the flash always sits where the dashes come from.
 */
export const gunFlash = new Map<number, { k: number; ang: number }>();
/** Sim muzzle of a helicopter's strafing gun (matches Game.updateStrafe). */
export const gunMuzzle = (h: Aircraft & { kind: 'helicopter' }): [number, number] => h.variant === 'gunship' ? [-24, 9] : [-4, 12];
function scanGunFire(g: Game) {
  gunFlash.clear();
  for (const c of g.aircraft) {
    if (c.kind !== 'helicopter' || !c.alive || c.state === 'dying') continue;
    // mid-burst (and still allowed to fire, as in Game.updateStrafe): the gun hammers even between two rounds
    const gun = c.variant === 'gunship';
    if ((c.burstLeft ?? 0) > 0 && g.status === 'active' && c.x <= W - 24 && c.x >= (gun ? 300 : 430) && !(gun && c.state === 'dropTell')) {
      const [mx, my] = gunMuzzle(c), tx = c.burstX ?? 380;
      gunFlash.set(c.id, { k: 1, ang: Math.atan2(groundAt(tx) - (c.y + my), tx - (c.x + mx)) });
    }
  }
  for (const p of g.enemyProjectiles) {
    if (!p.alive || !g.isTracer(p)) continue;
    const sp = Math.hypot(p.vx, p.vy) || 1;
    for (const c of g.aircraft) {
      if (c.kind !== 'helicopter' || !c.alive || c.state === 'dying') continue;
      const [lx, ly] = gunMuzzle(c), dx = p.x - (c.x + lx), dy = p.y - (c.y + ly);
      const d = Math.hypot(dx, dy);
      if (d > 170 || dx * p.vx + dy * p.vy < 0 || Math.abs(dx * p.vy - dy * p.vx) / sp > 16) continue;
      const k = d < 70 ? 1 : 0.5, cur = gunFlash.get(c.id);
      if (!cur || k > cur.k) gunFlash.set(c.id, { k, ang: Math.atan2(p.vy, p.vx) });
    }
  }
}

export function drawAircraft(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  frame.demo = !cursorShown(g);
  scanGunFire(g);
  airOrder.length = 0;
  for (const c of g.aircraft) if (c.alive && !(c.kind === 'jet' && c.state === 'warning')) airOrder.push(c);
  airOrder.sort((p, q) => airDepth(p) - airDepth(q) || p.id - q.id);
  for (let i = 0; i < airOrder.length; i++) {
    const c = airOrder[i]!;
    const p = pos(c, a);
    const dying = c.state === 'dying';
    // per-instance variation from the id: +-4% size, a paint tint and a slow bank wobble of its own,
    // so two C-130s or a flight of helicopters never read as clones
    const hv = idHash(c.id), sc = 1 + ((hv & 15) / 15 - 0.5) * 0.08;
    const wob = dying || still() ? 0 : Math.sin(clock * (0.8 + ((hv >> 4) & 3) * 0.17) + (hv & 63) * 0.1) * (c.kind === 'jet' ? 0.012 : c.kind === 'transport' ? 0.018 : 0.03);
    const rot = (dying ? dyingRotation(c) : c.tilt) + wob;
    // an airframe passing over another one casts a slight drop shadow on it
    if (!dying && i > 0 && overlapsBelow(i, a)) unitStyle.shadow = 0.38;
    unitStyle.tint = (hv >> 7) % 3;
    // a shot-down airframe turns into its wreck within ~0.2 s (the live hostile rim is gone)
    unitStyle.wreck = dying ? smoothstep(0, 0.2, c.burn ?? 1) : 0;
    // a falling wreck never draws below the ground: it ploughs in (clipped at the surface) with a dirt and fire spray
    const contact = dying ? wreckContact(c, p.x, p.y, rot, sc) : null;
    if (contact) { ctx.save(); clipToGround(ctx, p.x, contact.span); }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(rot); ctx.scale(sc, sc);
    if (c.kind === 'helicopter') drawHeli(ctx, c, g, dusk);
    else if (c.kind === 'transport') { ctx.scale(TRANSPORT_SCALE, TRANSPORT_SCALE); drawTransport(ctx, c, dusk); }
    else drawJet(ctx, c, dusk);
    unitStyle.shadow = 0; unitStyle.tint = 0; unitStyle.wreck = 0;
    ctx.restore();
    if (dying) drawAirframeFire(ctx, c, p.x, p.y, rot);
    if (contact) { ctx.restore(); if (contact.depth > 0) drawPlough(ctx, contact.x, contact.depth, c.id); }
  }
  // Air mines draw over every airframe (a mine's chute never reads as part of a helicopter behind it).
  drawMinesNow(ctx, g, a);
  // Damage pips on ONE airframe at a time: the damaged heavy airframe under the player's crosshair (or
  // just hit), else the most damaged one. Drawn over every airframe so a passing heli never hides them,
  // only while it is on screen (no orphan bar at an edge), never in the caption strip, never in the demo.
  if (frame.demo || g.status !== 'active') return;
  const m = g.lastInput.mouse;
  let best: Aircraft | null = null, bestKey = Infinity, bx = 0, by = 0;
  for (const c of airOrder) {
    if (c.state === 'dying' || c.hp >= c.maxHp || c.maxHp < 2 || !(c.kind === 'transport' || (c.kind === 'helicopter' && c.variant === 'gunship'))) continue;
    const p = pos(c, a);
    if (p.x < 30 || p.x > W - 30) continue;
    // transport: over the forward fuselage, below the tall fin; gunship: just above the rotor
    const s = assets.sprites.transport;
    const [dx, dy] = c.kind === 'transport' ? [-0.2 * (s?.w ?? 168) * TRANSPORT_SCALE, -0.3 * (s?.h ?? 74) * TRANSPORT_SCALE] : [-4, -GUNSHIP_H * 0.5 - 8];
    if (p.y + dy - 4 < HUD_TOP) continue;
    const [hw, hh] = airHalf(c);
    const aimed = c.hitFlash > 0.02 || (Math.abs(m.x - p.x) < hw + 24 && Math.abs(m.y - p.y) < hh + 24);
    // targeted airframes first (nearest the crosshair), then the most damaged
    const key = aimed ? Math.hypot(m.x - p.x, m.y - p.y) - 1e4 : (c.hp / c.maxHp) * 100 + c.hp;
    if (key < bestKey) { bestKey = key; best = c; bx = p.x + dx; by = p.y + dy; }
  }
  if (best) pipBar(ctx, bx, by, best.hp, best.maxHp);
}
