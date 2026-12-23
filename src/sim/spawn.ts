// Everything entering the battlefield.
import { AIRSPACE, EGRESS, GROUND_Y, INFANTRY_GAP, LIMITS, PHASE_TIME, SKY, UNITS, W } from '../config.js';
import type { Game } from '../game.js';
import type { Helicopter, Jet, Tank, Trooper } from '../types.js';
import { countGunships, gunshipStation, isFlying, laneEntryX } from './airspace.js';
import { showOnce } from './captions.js';
import { enemies, surging, unitCap } from './difficulty.js';
import { JET_WARNING_SECONDS } from './estimates.js';
import { TAU, deg } from './math.js';
import { laneDepth, pickLane } from './groundLanes.js';
import { pickTankLane, tankLaneDepth } from './tankParking.js';

/** Height of a transport's tail fin above its centre as drawn. */
export const TRANSPORT_FIN = 44;

export function liveAircraft(g: Game, kind: 'helicopter' | 'transport' | 'jet') {
  let n = 0;
  for (const a of g.aircraft) if (isFlying(a) && a.kind === kind) n++;
  return n;
}
const CAP_KEY = { helicopter: 'helicopters', transport: 'transports', jet: 'jets' } as const;
export const atCap = (g: Game, kind: 'helicopter' | 'transport' | 'jet') => liveAircraft(g, kind) >= unitCap(g, CAP_KEY[kind]);

// ---- helicopters -----------------------------------------------------------

/**
 * Helicopters fly in echelon: distinct lanes, staggered entry. A gunship pair is a coordinated strike whose ships reach
 * station together and ripple their salvos at once.
 */
export function spawnHeliFormation(g: Game, count: number, drops: number, commando: boolean, lane: 0 | 1 | 2 | undefined, variant: 'troop' | 'gunship') {
  const first = lane ?? Math.min(2, Math.floor(g.rng.next() * 3));
  const strike = variant === 'gunship' && count > 1 ? g.takeId() : undefined;
  let xOff = 0, leader: Helicopter | undefined;
  for (let i = 0; i < count; i++) {
    if (i > 0 && atCap(g, 'helicopter')) break;
    const shipLane = ((first + i % 3) % 3) as 0 | 1 | 2;
    const h = variant === 'gunship'
      ? spawnGunship(g, xOff, i, strike !== undefined ? leader : undefined)
      : spawnTroopShip(g, drops, commando && i === 0, shipLane, xOff, i);
    if (!h) break;
    if (strike !== undefined) { h.strike = strike; leader ??= h; }
    xOff += g.rng.range(96, 122);
  }
}

function newHelicopter(g: Game, x: number, lane: number, speed: number, hp: number): Omit<Helicopter, 'variant' | 'dropXs' | 'commando' | 'stick'> {
  return {
    id: g.takeId(), kind: 'helicopter', hp, maxHp: hp, x, y: lane, px: x, py: lane, vx: -speed, vy: 0, alive: true, speed, lane,
    dropsDone: 0, dropTell: 0, commandoDone: false, state: 'flying', spin: 0, tilt: 0, hitFlash: 0, smokeTimer: 0,
    burn: 0, secondaries: 0, secondaryTimer: 0, hold: 0, dodge: 0
  };
}

/** Station altitude steps so gunships never line up. */
const STATION_STEPS = [0, -15, 13, -7] as const;

function spawnGunship(g: Game, xOff: number, wing: number, pairOf: Helicopter | undefined) {
  const x = W + 60 + xOff, rng = g.rng;
  const onStation = countGunships(g);
  // A wingman flies a stepped echelon below and a little behind its leader, at the same speed.
  const lane = pairOf ? pairOf.lane + AIRSPACE.gunshipPairStep + rng.range(-3, 3) : SKY.gunship + STATION_STEPS[onStation % 4]! + rng.range(-4, 4);
  const speed = pairOf ? pairOf.speed : rng.range(92, 108);
  const entryX = laneEntryX(g, lane, x);
  if (entryX > W + 360 + xOff) return undefined;
  const hp = enemies(g).gunshipHp;
  const station = pairOf ? Math.min(W - 64, pairOf.dropXs[0]! + rng.range(78, 96))
    : gunshipStation(g, lane, rng.range(640, 740) + wing * 50);
  const h: Helicopter = { ...newHelicopter(g, entryX, lane, speed, hp), variant: 'gunship', dropXs: [station], commando: false, stick: 1, salvoLeft: 0 };
  g.aircraft.push(h);
  return h;
}

/**
 * A troop ship, or none when the queue waiting to enter its band already reaches far past the right edge (a commando
 * carrier always comes).
 */
function spawnTroopShip(g: Game, drops: number, commando: boolean, laneIdx: 0 | 1 | 2, xOff: number, wing: number) {
  const x = W + 60 + xOff, rng = g.rng, stats = enemies(g);
  const lane = SKY.heli[laneIdx] + rng.range(-5, 5);
  const speed = rng.range(stats.heliSpeed[0], stats.heliSpeed[1]);
  // Each ship of a formation opens its door a little further on, so the echelon never bunches into a column.
  const dropXs: number[] = [];
  const first = rng.range(872, 930) - wing * 34;
  for (let i = 0; i < drops; i++) dropXs.push(first - i * rng.range(96, 124));
  const stick = stickSize(g);
  const entryX = laneEntryX(g, lane, x);
  if (!commando && entryX > W + 300 + xOff) return undefined;
  const h: Helicopter = { ...newHelicopter(g, entryX, lane, speed, 1), variant: 'troop', dropXs, commando, stick: commando ? 1 : stick };
  g.aircraft.push(h);
  return h;
}
/** Paratroopers per drop point: the opening single, then more pairs as the mission goes, full sticks in the crescendo. */
function stickSize(g: Game) {
  if (surging(g)) return 3;
  const chance = enemies(g).doubleStickChance;
  if (chance === null) return 2;
  if (g.elapsed < 6) return 1;
  return g.rng.next() < chance ? 2 : 1;
}

// ---- transports and jets ---------------------------------------------------

const TRANSPORT_SPACING = 250;

export function spawnTransport(g: Game, cargo = 1, mines?: number) {
  const rng = g.rng, [highAlt, lowAlt] = SKY.transport;
  let x = W + 130, y: number = rng.pick(SKY.transport) + rng.range(-7, 7);
  // Never stack two: a second one enters a full airframe behind, on the other altitude.
  for (const o of g.aircraft) {
    if (isFlying(o) && o.kind === 'transport' && o.x > x - TRANSPORT_SPACING) {
      x = o.x + TRANSPORT_SPACING; y = (o.alt ?? o.y) < (highAlt + lowAlt) / 2 ? lowAlt + rng.range(-2, 8) : highAlt + rng.range(-8, 2);
    }
  }
  y = Math.max(y, EGRESS.transportFinTop + TRANSPORT_FIN);
  const hp = enemies(g).transportHp, speed = rng.range(92, 102);
  g.aircraft.push({
    id: g.takeId(), kind: 'transport', hp, maxHp: hp, x, y, px: x, py: y, vx: -speed, vy: 0, alive: true, speed, releaseX: rng.range(850, 920),
    tell: 0, cargoReleased: false, mineReleased: false, state: 'flying', spin: 0, tilt: 0, hitFlash: 0, smokeTimer: 0,
    burn: 0, secondaries: 0, secondaryTimer: 0, cargo, cargoDropped: 0, alt: y, mines: mines ?? enemies(g).transportMines
  });
  showOnce(g, 'transport', 'HEAVY TRANSPORT', 'Down it before the tank drops.', 2.4);
}

export function spawnJetFlight(g: Game, count = 1, wingDelay = 0.32) {
  const rng = g.rng, lead = Math.min(2, Math.floor(rng.next() * 3));
  // From AIR ALARM a pair is a coordinated strike: both fire, one attack on the clock.
  const twin = count > 1 && g.elapsed >= PHASE_TIME.airAlarm - 2, strike = twin ? g.takeId() : undefined;
  // With a transport in the sky the pair streaks across the top band, clear over its fin.
  const high = g.aircraft.some(a => isFlying(a) && a.kind === 'transport' && a.egress === undefined && a.x < W + 320 && (a.alt ?? a.y) < 165);
  for (let i = 0; i < count; i++) {
    if (i > 0 && atCap(g, 'jet')) break;
    const altitude = high ? SKY.jet[0] - 2 + rng.range(-2, 2) + (i === 0 ? 0 : 5)
      : SKY.jet[i === 0 ? lead : (lead + 2) % 3]! + rng.range(-4, 4) + (i === 0 ? 0 : 6);
    const jet = spawnJet(g, altitude, i * wingDelay, i === 0 || twin);
    if (strike !== undefined) jet.strike = strike;
  }
}
function spawnJet(g: Game, altitude: number, delay: number, armed: boolean) {
  const j: Jet = {
    id: g.takeId(), kind: 'jet', hp: 2, maxHp: 2, x: W + 140, y: altitude, px: W + 140, py: altitude, vx: -480, vy: 0, alive: true, altitude,
    state: 'warning', warning: JET_WARNING_SECONDS + delay, lock: 0, lockStarted: false, fired: !armed, spin: 0, tilt: 0, hitFlash: 0, smokeTimer: 0,
    burn: 0, secondaries: 0, secondaryTimer: 0, dive: 0
  };
  g.aircraft.push(j); g.events.push({ type: 'jetWarning', x: W - 20, y: altitude });
  showOnce(g, 'jet', 'JET INBOUND', 'Shoot the jet or its missile.');
  return j;
}

// ---- infantry and armor ----------------------------------------------------

type TrooperInit = Pick<Trooper, 'state' | 'lane' | 'vx' | 'vy' | 'stateTimer' | 'drift' | 'phase' | 'speedMult'> & Partial<Trooper>;

function addTrooper(g: Game, id: number, x: number, y: number, init: TrooperInit) {
  const t: Trooper = {
    id, kind: 'trooper', x, y, px: x, py: y, alive: true, canopy: 0, fallStartY: y, chargeGroup: null, slot: -1,
    depth: laneDepth(init.lane, id), swing: 0, commando: false, officer: false, ...init
  };
  g.troopers.push(t);
  return t;
}

export function liveTroopers(g: Game) {
  let n = 0;
  for (const t of g.troopers) if (t.alive) n++;
  return n;
}

export function spawnParatrooper(g: Game, x: number, y: number, commando: boolean, officer = false, fallDelay = 0, carrier?: number) {
  if (!commando && liveTroopers(g) >= unitCap(g, 'infantry')) return;
  const rng = g.rng;
  // A commando steers onto the knoll's right slope so his crawl ends inside mortar reach; a stick spreads out.
  const drift = commando ? rng.range(-3, 1.5) : rng.range(-8, 4);
  const id = g.takeId(), lane = pickLane(g, x);
  addTrooper(g, id, x, y, {
    lane, state: 'falling', stateTimer: 0.3 + fallDelay, drift, commando, officer,
    vx: commando ? rng.range(-8, -2) : rng.range(-20, -6), vy: 60, phase: rng.range(0, TAU), speedMult: rng.range(0.90, 1.12),
    ...(carrier !== undefined ? { carrier } : {})
  });
}

const squadSpacing = (g: Game) => g.rng.range(INFANTRY_GAP.squad[0], INFANTRY_GAP.squad[1]);

/** A squad that landed beyond the right edge doubles in to the cactus. */
export function spawnSquad(g: Game, size: number) {
  const firstLane = Math.floor(g.rng.next() * 3);
  const squad: Trooper[] = [];
  for (let i = 0; i < size; i++) {
    if (liveTroopers(g) >= unitCap(g, 'infantry')) break;
    const x = W - 4 + i * squadSpacing(g), id = g.takeId();
    squad.push(addTrooper(g, id, x, GROUND_Y - UNITS.trooperH, {
      lane: (firstLane + i) % 3, state: 'walking', stateTimer: 0, drift: 0, vx: 0, vy: 0,
      phase: g.rng.range(0, TAU), speedMult: g.rng.range(0.9, 1.12), march: true
    }));
  }
  return squad;
}

/** The relief finale's reserve soldier, doubling in to `goalX` behind the armor. */
export function spawnReserveTrooper(g: Game, i: number, goalX: (jitter: number) => number) {
  const x = W + 14 + i * squadSpacing(g), id = g.takeId();
  const phase = g.rng.range(0, TAU);
  addTrooper(g, id, x, GROUND_Y - UNITS.trooperH, {
    lane: i % 3, state: 'walking', stateTimer: 0, drift: 0, vx: 0, vy: 0, phase, speedMult: 1, march: true, goalX: goalX(g.rng.range(-4, 4))
  });
}

type TankInit = Pick<Tank, 'lane' | 'state' | 'vx' | 'vy' | 'canopy' | 'hp' | 'shotCooldown' | 'barrel' | 'crawl' | 'fallStartY'>;
function newTank(id: number, x: number, y: number, init: TankInit): Tank {
  return {
    id, kind: 'tank', x, y, px: x, py: y, alive: true, maxHp: init.hp, stateTimer: 0, slotX: x, recoil: 0, hitFlash: 0, smokeTimer: 0,
    aimTotal: UNITS.tankAimTime, depth: tankLaneDepth(init.lane, id), ...init
  };
}

/** A tank dropped from a transport under a canopy. */
export function spawnDroppedTank(g: Game, x: number, y: number) {
  let live = 0;
  for (const t of g.tanks) if (t.alive) live++;
  if (live >= LIMITS.tanks) return;
  const hp = enemies(g).tankHp, lane = pickTankLane(g, x), id = g.takeId();
  g.tanks.push(newTank(id, x, y, {
    lane, state: 'descending', canopy: true, vx: -20, vy: 50, hp, shotCooldown: 1.4, barrel: deg(160), crawl: g.rng.range(19, 29), fallStartY: y
  }));
}

/** Relief reserve armor rolling in from beyond the edge, already on the ground. */
export function spawnReserveTank(g: Game, index: number) {
  const x = W + 14 + index * 70, id = g.takeId(), lane: 0 | 1 = index % 2 === 0 ? 0 : 1;
  const tank = newTank(id, x, 0, {
    lane, state: 'driving', canopy: false, vx: -60, vy: 0, hp: 4, shotCooldown: 99, barrel: deg(172), crawl: g.rng.range(76, 86), fallStartY: GROUND_Y
  });
  tank.y = GROUND_Y - UNITS.tankH + tank.depth; tank.py = tank.y;
  g.tanks.push(tank);
}
