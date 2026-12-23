// Transports: drop tanks over clear ground, lay air mines, then run out to the left.
import { EGRESS, PHASE_TIME, TANK_CROSS_GAP, TANK_SEPARATION, TRANSPORT_SCALE } from '../config.js';
import { clamp, lerp } from '../collision.js';
import type { Game } from '../game.js';
import type { Aircraft, Transport } from '../types.js';
import { airBox, isFlying, mineColumnClear } from './airspace.js';
import { releaseAirMine } from './mines.js';
import { TRANSPORT_FIN, spawnDroppedTank } from './spawn.js';
import { isAirborneTank } from './tankParking.js';

/** Lowest cruise altitude that keeps the tail fin in frame. */
const CRUISE_CEILING = EGRESS.transportFinTop + TRANSPORT_FIN;

export function updateTransport(g: Game, t: Transport, dt: number) {
  const active = g.status === 'active';
  if (active && t.state === 'flying' && !t.cargoReleased && t.x <= t.releaseX) openRamp(g, t);
  if (active) layMine(g, t);
  if (t.state === 'dropTell') {
    if (active) dropTank(g, t, dt);
    else t.state = 'flying';
  } else if (t.egress !== undefined) { runOut(g, t, t.egress, dt); return; }
  else followTraffic(g, t, dt);
  t.x += t.vx * dt;
  // Sinks a little while the ramp is open, then climbs back to cruise.
  const cruise = (t.alt ?? t.y) + (t.state === 'dropTell' ? 10 : 0) + Math.sin(g.elapsed * 0.45 + t.id) * 4;
  t.y = lerp(t.y, cruise, Math.min(1, dt * 1.6));
  t.tilt = lerp(t.tilt, 0, Math.min(1, dt * 2));
  if (t.x < -160) t.alive = false;
  // Cargo and mines away (or the position lost), it leaves before the left third of the sky.
  if (t.state === 'flying' && t.egress === undefined && (g.status === 'lost' || (active && t.cargoReleased && ((t.mines ?? 0) === 0 || t.x < 470) && t.x < EGRESS.transportX))) {
    t.egress = 0; t.vy = 0;
  }
}

/** Armor is never dropped onto armor: the ramp only opens over clear ground, a little further on if need be. */
function openRamp(g: Game, t: Transport) {
  const dropX = t.x + 20 * TRANSPORT_SCALE;
  const clear = g.tanks.every(o => {
    if (!o.alive) return true;
    // A chute in the air needs a full hull of room; landed armor a little over half.
    const air = isAirborneTank(o), gap = air ? TANK_SEPARATION + 12 : TANK_CROSS_GAP + 22;
    return Math.abs(o.x - dropX) >= gap && (air || Math.abs(o.slotX - dropX) >= gap);
  });
  if (clear) { t.state = 'dropTell'; t.tell = 0.7; g.events.push({ type: 'transportDrop', x: t.x, y: t.y }); }
  else if (t.x > 520) t.releaseX = t.x - 14;
  else t.cargoReleased = true; // no clear ground left: the armor stays aboard
}
function dropTank(g: Game, t: Transport, dt: number) {
  t.vx = lerp(t.vx, -55, Math.min(1, dt * 4)); t.tell -= dt;
  if (t.tell > 0) return;
  spawnDroppedTank(g, t.x + 20 * TRANSPORT_SCALE, t.y + 26 * TRANSPORT_SCALE);
  t.cargoDropped = (t.cargoDropped ?? 0) + 1; t.state = 'flying';
  if (t.cargoDropped >= (t.cargo ?? 1)) t.cargoReleased = true;
  else t.releaseX = t.x - g.rng.range(110, 150);
}
/** After the armor, air mines go out of the rear ramp one by one over mid-field (AIR ALARM on). */
function layMine(g: Game, t: Transport) {
  if (g.elapsed < PHASE_TIME.airAlarm || t.state !== 'flying' || t.egress !== undefined || !t.cargoReleased || (t.mines ?? 0) <= 0) return;
  const x = t.x + 40 * TRANSPORT_SCALE;
  if (t.x > Math.min(t.releaseX - 70, 700) || !mineColumnClear(g, x, t.y)) return;
  t.mines = (t.mines ?? 1) - 1; t.mineReleased = true;
  releaseAirMine(g, x, t.y + 22 * TRANSPORT_SCALE);
  if (t.mines > 0) t.releaseX = t.x - g.rng.range(140, 200) + 70;
}

const sameBandAsTransport = (t: Transport, o: Aircraft) => Math.abs((o.kind === 'transport' ? o.alt ?? o.y : o.y) - (t.alt ?? t.y)) < 80;

/** Never closes on a slower transport ahead at its altitude, nor runs over a helicopter climbing away under it. */
function followTraffic(g: Game, t: Transport, dt: number) {
  let lead: Aircraft | undefined, gap = 0;
  const [tw, th] = airBox(t);
  for (const o of g.aircraft) {
    if (o === t || !isFlying(o) || o.kind === 'jet' || o.x >= t.x || (o.kind === 'transport' && o.egress !== undefined)) continue;
    const [ow, oh] = airBox(o);
    const need = o.kind === 'transport' ? 250 : tw + ow + 10;
    const near = o.kind === 'transport' ? sameBandAsTransport(t, o) : Math.abs(o.y - t.y) < th + oh + 2;
    if (near && t.x - o.x < need && (!lead || o.x > lead.x)) { lead = o; gap = o.kind === 'transport' ? 215 : tw + ow + 4; }
  }
  const want = lead ? Math.max(-t.speed, Math.min(0, lead.vx + (t.x - lead.x < gap ? 16 : 0))) : -t.speed;
  t.vx = lerp(t.vx, want, Math.min(1, dt * (lead ? 3 : 1.5)));
}

/** Job done: full throttle out to the left, level, far above the pit, never up into the caption strip. */
function runOut(g: Game, t: Transport, since: number, dt: number) {
  const e = since + dt; t.egress = e;
  // One already cruising in the caption strip (the attract demo) climbs away off the top instead.
  if ((t.alt ?? t.y) < CRUISE_CEILING - 1) {
    t.vy = lerp(t.vy, -EGRESS.transportClimb * clamp(e / 1.2, 0.2, 1), Math.min(1, dt * 2));
    t.vx = lerp(t.vx, -EGRESS.transportSpeed, Math.min(1, dt * 1.5));
    t.x += t.vx * dt; t.y += t.vy * dt; t.alt = t.y; t.tilt = lerp(t.tilt, 0.07, Math.min(1, dt * 2));
    if (t.y < EGRESS.gone - 12 || t.x < -160) t.alive = false;
    return;
  }
  // Eases off behind a transport ahead, or a helicopter climbing through its altitude.
  let lead: Aircraft | undefined, need = 0;
  const [tw, th] = airBox(t);
  for (const o of g.aircraft) {
    if (o === t || !o.alive || o.kind === 'jet' || o.state === 'dying' || o.x >= t.x) continue;
    const [ow, oh] = airBox(o), gap = o.kind === 'transport' ? 230 : tw + ow + 16;
    const near = o.kind === 'transport' ? sameBandAsTransport(t, o) : Math.abs(o.y - t.y) < th + oh - 4;
    if (near && t.x - o.x < gap + 30 && (!lead || o.x > lead.x)) { lead = o; need = gap; }
  }
  const cruise = g.status === 'lost' ? 165 + (t.id % 3) * 15 : EGRESS.transportSpeed;
  const want = lead && t.x - lead.x < need ? Math.min(cruise, Math.max(0, -lead.vx)) : cruise;
  t.vx = lerp(t.vx, -want, Math.min(1, dt * clamp(e / 1.5, 0.4, 1.2)));
  t.vy = 0; t.x += t.vx * dt;
  const alt = Math.max(t.alt ?? t.y, CRUISE_CEILING);
  t.y = lerp(t.y, alt + Math.sin(g.elapsed * 0.45 + t.id) * 3, Math.min(1, dt * 1.6));
  t.tilt = lerp(t.tilt, -0.03, Math.min(1, dt * 2));
  if (t.x < -170) t.alive = false;
}
