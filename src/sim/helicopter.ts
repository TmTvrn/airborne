// Troop ships and gunships: run in, attack (paratroop stick, commando or rocket salvo), then climb away.
import { BUNKER, EGRESS, UNITS, W } from '../config.js';
import { clamp, lerp } from '../collision.js';
import type { Game } from '../game.js';
import type { Helicopter } from '../types.js';
import { airBox, bestDodge, chuteOverhead, climbBlocker, dropColumnClear, laneLeader } from './airspace.js';
import { joinFire } from './armor.js';
import { canLaunch, spendThreat } from './attackClock.js';
import { showCaption, showOnce } from './captions.js';
import { fieldCeiling, phaseOf, tuning } from './difficulty.js';
import { spawnGunshipRocket, suppressionAllowed, updateStrafe } from './enemyFire.js';
import { GUNSHIP_TELL, ROCKET_POD, carrierEta, rocketFlight } from './estimates.js';
import { spawnParatrooper } from './spawn.js';
import { fieldCount } from './threats.js';

/** Longest a gunship pair's leader waits for its wingman, a gunship for an impact slot, a carrier for a clear drop. */
const MAX_WAIT_FOR_WINGMAN = 3.5, MAX_WAIT_FOR_SLOT = 7, MAX_WAIT_TO_DROP = 5;
/** Ripple offsets (px) by rockets still to come: the last rocket of every salvo flies straight at the pit. */
const SALVO_SPREAD = [0, -12, 10] as const;

export function updateHelicopter(g: Game, h: Helicopter, dt: number) {
  const active = g.status === 'active';
  if (h.egress === undefined && isDone(g, h)) { h.egress = 0; h.vy = 0; h.state = 'flying'; h.salvoLeft = 0; }
  if (h.egress !== undefined) { climbOut(g, h, dt); return; }
  const dropX = h.dropXs[h.dropsDone];
  let hovering = false;
  updateStrafe(g, h, dt);
  if (active && h.state === 'flying' && dropX !== undefined && h.x <= dropX) {
    if (h.variant === 'gunship') hovering = attackRun(g, h, dt);
    else openDoor(g, h, dropX);
  }
  if (active && h.state === 'flying' && h.commando && !h.commandoDone && h.x <= BUNKER.x + UNITS.commandoDropOffset) {
    hovering = dropCommando(g, h, dt) || hovering;
  }
  if (h.state === 'dropTell') dropTell(g, h, dt);
  else if (hovering || (g.status === 'lost' && h.variant === 'gunship')) {
    // (Position lost: a gunship loiters over the field, nose up.)
    h.vx = lerp(h.vx, 0, Math.min(1, dt * (hovering ? 3 : 1.2))); h.x += h.vx * dt; h.tilt = lerp(h.tilt, hovering ? 0.06 : 0.14, dt * 4);
  } else cruise(g, h, dt);
  // Stay clear of other airframes: altitude first, speed second (cruise).
  const base = baseAltitude(g, h);
  h.dodge = lerp(h.dodge ?? 0, bestDodge(g, h, base), Math.min(1, dt * 3.2));
  h.y = base + h.dodge + Math.sin(g.elapsed * 2.1 + h.id) * 2.5;
  if (h.x < -90) h.alive = false;
}

/** The lane plus a slow weave; troop ships dip to drop. */
function baseAltitude(g: Game, h: Helicopter) {
  const weave = h.variant === 'gunship' ? Math.sin(g.elapsed * 0.7 + h.id) * 4 : Math.sin(g.elapsed * 0.55 + h.id * 1.7) * 7;
  return h.lane + weave + (h.state === 'dropTell' && h.variant === 'troop' ? 8 : 0);
}

/** Never overtakes the airframe ahead at its altitude: matches its speed, dropping back if it is too close. */
function cruise(g: Game, h: Helicopter, dt: number) {
  const lead = laneLeader(g, h);
  const close = lead !== undefined && h.x - lead.x < airBox(h)[0] + airBox(lead)[0] + 6;
  const want = lead ? Math.max(-h.speed, Math.min(0, lead.vx + (close ? 28 : 0))) : -h.speed;
  h.vx = lerp(h.vx, want, Math.min(1, dt * (lead ? 6 : 2))); h.x += h.vx * dt; h.tilt = lerp(h.tilt, -0.08, dt * 3);
}

// ---- attacks -----------------------------------------------------------------

/** Wingmen of a coordinated gunship strike that have not attacked yet. */
function strikeMates(g: Game, h: Helicopter) {
  if (h.strike === undefined) return [];
  return g.aircraft.filter((o): o is Helicopter => o !== h && o.alive && o.kind === 'helicopter' && o.strike === h.strike && o.state === 'flying' && o.egress === undefined && o.dropsDone === 0);
}
const notOnStation = (o: Helicopter) => { const x = o.dropXs[o.dropsDone]; return x === undefined || o.x > x + 3; };

/** A gunship at its station: opens fire when its wingman and the attack clock allow. Returns true while hovering. */
function attackRun(g: Game, h: Helicopter, dt: number) {
  const mates = strikeMates(g, h);
  const late = mates.filter(notOnStation);
  if (late.length && (h.hold ?? 0) < MAX_WAIT_FOR_WINGMAN) { h.hold = (h.hold ?? 0) + dt; return true; }
  const group = [h, ...mates.filter(o => !late.includes(o))];
  let flight = 0;
  for (const o of group) flight = Math.max(flight, rocketFlight(o.x + ROCKET_POD.x, o.y + ROCKET_POD.y));
  // (An early strike held its slot on the way in.)
  if (canLaunch(g, GUNSHIP_TELL + flight, { reserved: phaseOf(g) <= 1 })) { openFire(g, h, group, flight); return false; }
  if ((h.hold ?? 0) >= MAX_WAIT_FOR_SLOT) { h.dropsDone++; return false; } // no clear window: break off
  h.hold = (h.hold ?? 0) + dt;
  // While it waits it rakes the knoll foot, never reaching the pit.
  h.suppress = (h.suppress ?? 0.8) - dt;
  if (h.suppress <= 0 && suppressionAllowed(g)) {
    h.suppress = g.rng.range(1.6, 2.6);
    spawnGunshipRocket(g, h.x + ROCKET_POD.x, h.y + ROCKET_POD.y, 0, g.rng.range(340, 470));
  }
  return true;
}
function openFire(g: Game, leader: Helicopter, group: Helicopter[], flight: number) {
  const perShip = tuning(g).salvo;
  // On the last sandbag a pair ripples one rocket fewer per ship.
  const salvo = group.length > 1 && g.integrity <= 1 ? Math.max(1, perShip - 1) : perShip;
  group.forEach((o, i) => {
    o.state = 'dropTell'; o.dropTell = GUNSHIP_TELL + i * 0.14; o.salvoLeft = salvo; o.hold = 0;
    g.events.push({ type: 'tankLock', x: o.x, y: o.y });
  });
  spendThreat(g, group.length > 1 ? 1.4 : 1);
  joinFire(g, leader.strike ?? leader.id, GUNSHIP_TELL + flight);
  showOnce(g, 'gunship', 'GUNSHIP INBOUND', 'AA fire flinches its salvo.');
}

/** A troop ship at a drop point: opens its door, or keeps the stick aboard. */
function openDoor(g: Game, h: Helicopter, dropX: number) {
  if (!h.commando && fieldCount(g) >= fieldCeiling(g)) h.dropsDone++;
  else if (!h.commando && !dropColumnClear(g, h)) {
    if (h.x < dropX - 90) h.dropsDone++; // never found clear air below
  } else { h.state = 'dropTell'; h.dropTell = 0.4; }
}

/** The carrier holds over the drop zone until the satchel's impact slot is clear. Returns true while hovering. */
function dropCommando(g: Game, h: Helicopter, dt: number) {
  const lead = carrierEta(h.x, h.y, 1);
  g.clock.checkingCarrier = h.id;
  const clear = canLaunch(g, lead, { groundAssault: true });
  g.clock.checkingCarrier = -1;
  if (clear) {
    h.commandoDone = true; spawnParatrooper(g, h.x, h.y + 18, true);
    g.events.push({ type: 'commandoWarning', x: h.x, y: h.y }); showCaption(g, 'COMMANDO DROP', 'Shoot him before he plants the charge!', 1.8);
  } else if ((h.hold ?? 0) > MAX_WAIT_TO_DROP) h.commandoDone = true; // the drop is called off
  else { h.hold = (h.hold ?? 0) + dt; return true; }
  return false;
}

/** The wind-up, then the drop: a rippled salvo from a gunship, a stick from a troop ship. */
function dropTell(g: Game, h: Helicopter, dt: number) {
  if (g.status !== 'active') { h.state = 'flying'; h.salvoLeft = 0; return; }
  h.vx = lerp(h.vx, 0, Math.min(1, dt * 8)); h.dropTell -= dt; h.x += h.vx * dt; h.tilt = lerp(h.tilt, h.variant === 'gunship' ? 0.2 : 0.12, dt * 6);
  if (h.dropTell > 0) return;
  if (h.variant === 'gunship') fireSalvoRound(g, h);
  else dropStick(g, h);
}
/** The rockets of a salvo share its id, so they are one attack; each must still be shot down. */
function fireSalvoRound(g: Game, h: Helicopter) {
  const left = Math.max(1, Math.round(h.salvoLeft ?? 1));
  spawnGunshipRocket(g, h.x + ROCKET_POD.x, h.y + ROCKET_POD.y, SALVO_SPREAD[(left - 1) % 3]!, undefined, h.strike ?? h.id);
  g.events.push({ type: 'missileRelease', x: h.x, y: h.y });
  h.salvoLeft = Math.max(0, (h.salvoLeft ?? 1) - 1);
  // Late salvos ripple faster, except on the last sandbag.
  if (h.salvoLeft > 0) h.dropTell = phaseOf(g) >= 3 && g.integrity >= 2 ? 0.12 : 0.24;
  else { h.dropsDone++; h.state = 'flying'; }
}
function dropStick(g: Game, h: Helicopter) {
  const officer = h.dropXs.length === 3 && h.dropsDone === h.dropXs.length - 1;
  const stick = h.commando ? 1 : Math.max(1, Math.min(h.stick ?? 1, fieldCeiling(g) - fieldCount(g)));
  for (let i = 0; i < stick; i++) spawnParatrooper(g, h.x + i * 12, h.y + 18, false, officer && i === 0, i * 0.22, h.id);
  h.dropsDone++; h.state = 'flying';
}

// ---- egress ------------------------------------------------------------------

/** Job done: sticks dropped, commando out, salvo fired or broken off; or the position is lost. */
function isDone(g: Game, h: Helicopter) {
  if (h.state === 'dying') return false;
  if (g.status === 'lost') return h.variant !== 'gunship' || !loiters(g, h);
  if (g.status !== 'active' || h.state !== 'flying') return false;
  if (h.commando) return h.commandoDone && h.x < BUNKER.x + UNITS.commandoDropOffset + 60;
  if (h.dropsDone < h.dropXs.length) return false;
  return h.x < (h.variant === 'gunship' ? EGRESS.gunshipX : EGRESS.heliX);
}
const overField = (x: number) => x >= 150 && x <= 820;
/** Position lost: the two gunships nearest the ridge loiter over the overrun. */
function loiters(g: Game, h: Helicopter) {
  let nearer = 0;
  for (const o of g.aircraft) {
    if (o !== h && o.alive && o.kind === 'helicopter' && o.variant === 'gunship' && o.state !== 'dying' && overField(o.x) && o.x < h.x) nearer++;
  }
  return overField(h.x) && nearer < 2;
}

/** Position lost: the ship breaks away below the debrief banner, on to the left or back to the right. */
function breakAway(h: Helicopter, dt: number) {
  const e = (h.egress ?? 0) + dt; h.egress = e;
  h.breakLeft ??= h.x < 420;
  const speed = (150 + (h.id % 4) * 22) * clamp(e / 0.7, 0.3, 1) * (h.breakLeft ? -1 : 1);
  h.vx = lerp(h.vx, speed, Math.min(1, dt * 2.6));
  const floor = 132 + (h.id % 3) * 14;
  h.vy = lerp(h.vy, h.y < floor ? 45 : 0, Math.min(1, dt * 2));
  h.x += h.vx * dt; h.y += h.vy * dt;
  h.tilt = lerp(h.tilt, h.breakLeft ? -0.16 : 0.16 + (h.id % 3) * 0.04, Math.min(1, dt * 3));
  if (h.x > W + 100 || h.x < -100) h.alive = false;
}

/** Nose down, up and away off the top of the frame, without climbing into anything. */
function climbOut(g: Game, h: Helicopter, dt: number) {
  if (g.status === 'lost') { breakAway(h, dt); return; }
  const e = (h.egress ?? 0) + dt; h.egress = e;
  const above = climbBlocker(g, h);
  // Under a chute or mine it dips and slips past; under another ship it holds level (or climbs gently behind one that is
  // itself climbing away).
  const climb = chuteOverhead(g, h) ? -26 : EGRESS.heliClimb * clamp(e / 0.6, 0.3, 1) * (!above ? 1 : above.egress !== undefined && above.vy < -20 ? 0.3 : 0);
  h.vy = lerp(h.vy, -climb, Math.min(1, dt * 3.5));
  let speed = Math.max(EGRESS.heliSpeed, h.speed);
  // Drop back behind a blocker ahead; pull ahead of a transport running out behind.
  if (above && above.x < h.x) speed *= 0.55;
  else if (above && above.kind === 'transport') speed *= 1.45;
  const lead = laneLeader(g, h, true);
  if (lead) speed = Math.min(speed, Math.max(0, -lead.vx) * (h.x - lead.x < airBox(h)[0] + airBox(lead)[0] ? 0.8 : 1));
  h.vx = lerp(h.vx, -speed, Math.min(1, dt * 2.5));
  h.x += h.vx * dt; h.y += h.vy * dt;
  h.tilt = lerp(h.tilt, -0.15, Math.min(1, dt * 3));
  if (h.y < EGRESS.gone || h.x < -90) h.alive = false;
}
