// Soldiers: falling, landing, rallying, charging, crawling in with satchels and overrunning a lost position.
import { BUNKER, INFANTRY_GAP, KNOLL_FOOT_X, UNITS, groundAt } from '../config.js';
import { lerp } from '../collision.js';
import type { Game } from '../game.js';
import type { Trooper } from '../types.js';
import { queueBunkerDamage } from './bunker.js';
import { callOut } from './captions.js';
import { cutCanopy, killTrooper } from './damage.js';
import { enemies } from './difficulty.js';
import { explode, kickDust } from './effects.js';
import { SANDBAG_EDGE_X } from './estimates.js';
import { CHARGERS, WALKERS, freeSlot, isOnGround, laneDepth, queuedX, slotLane, slotX } from './groundLanes.js';

/** Relief: infantry at or right of this x is the enemy's staging area, left for the second strike wave. */
export const STAGING_X = 690;
/** Where the crewman thrown onto the slope comes to rest (the overrun leaves him a gap). */
const CREW_REST_X = 332;
/** A commando landing left of this crawls in with his satchel. */
const LEDGE_X = KNOLL_FOOT_X - 120;
const OVERRUN_RUSH_SPEED = 230, OVERRUN_CLIMB_SPEED = 165, SATCHEL_CRAWL_SPEED = 12;
const DOUBLE_TIME = 1.9;
/** A falling body this close (px, sideways) to a canopy tears through it: wider than the gap within a stick. */
const DOMINO_REACH = 24;

const standOnGround = (t: Trooper) => { t.y = groundAt(t.x) - UNITS.trooperH; };
const startLedge = (t: Trooper) => { t.state = 'ledge'; t.stateTimer = UNITS.commandoLedgeTime; };

export function updateTroopers(g: Game, dt: number) {
  for (const t of g.troopers) {
    if (!t.alive) continue;
    t.px = t.x; t.py = t.y; t.phase += dt;
    const floor = groundAt(t.x) - UNITS.trooperH;
    // Depth eases onto the soldier's lane (a lane change reads as a sidestep).
    if (isOnGround(t)) t.depth = lerp(t.depth, laneDepth(t.lane, t.id), Math.min(1, dt * 3));
    const lost = g.status === 'lost';
    switch (t.state) {
      case 'falling':
        t.stateTimer -= dt; t.vy += 260 * dt; t.x += t.vx * dt; t.y += t.vy * dt;
        if (t.stateTimer <= 0) { t.state = 'parachute'; t.canopy = 0.01; }
        break;
      case 'parachute': drift(g, t, floor, dt); break;
      case 'hardFall': plummet(g, t, floor, dt); break;
      case 'stunned':
        t.stateTimer -= dt;
        if (t.stateTimer <= 0) recover(g, t);
        break;
      case 'walking': walk(g, t, dt); break;
      case 'rallied': t.vx = 0; if (lost) joinOverrun(g, t); break;
      case 'windup': t.vx = 0; if (lost && t.goalX === undefined) joinOverrun(g, t); break;
      case 'charging': rush(g, t, dt); break;
      case 'climbing': climb(g, t, dt); break;
      case 'ledge': crawlWithSatchel(g, t, dt); break;
      case 'dead': break;
    }
  }
}

function drift(g: Game, t: Trooper, floor: number, dt: number) {
  t.canopy = Math.min(1, t.canopy + dt * 5.5);
  t.vy = lerp(t.vy, t.commando ? 40 : 46, dt * 4); t.vx = lerp(t.vx, t.drift, dt * 1.2);
  t.swing = Math.sin(t.phase * 2.4) * 0.22 * t.canopy;
  t.x += t.vx * dt; t.y += t.vy * dt;
  if (t.y >= floor) land(g, t, false);
}
/** A cut chute: the falling body takes out any chute it passes through. */
function plummet(g: Game, t: Trooper, floor: number, dt: number) {
  t.vy += 520 * dt; t.y += t.vy * dt; t.x += t.vx * dt; t.swing += dt * 9;
  for (const o of g.troopers) {
    if (o !== t && o.alive && o.state === 'parachute' && o.canopy > 0.35 && Math.abs(o.x - t.x) < DOMINO_REACH && Math.abs((o.y - 22) - t.y) < 22) {
      cutCanopy(g, o);
      if (g.status === 'active') g.didDominoOrCrush = true;
      callOut(g, 'DOMINO CUT!', 'A falling body cut the chute below.');
    }
  }
  if (t.y >= floor) land(g, t, true);
}

function land(g: Game, t: Trooper, hard: boolean) {
  standOnGround(t); t.vy = 0; t.vx = 0; t.canopy = 0;
  if (hard && groundAt(t.x) - t.fallStartY > UNITS.lethalFall) { splat(g, t); return; }
  if (hard) { t.state = 'stunned'; t.stateTimer = 1.3; }
  else if (t.commando && t.x < LEDGE_X) startLedge(t);
  else t.state = 'walking';
  const rng = g.cosmeticRng;
  for (let i = 0; i < 4; i++) kickDust(g, t.x, t.y + 8, rng.range(-40, 40), rng.range(-25, -5), 0.45);
}
/** A fatal fall crushes soldiers underneath and stuns the squad around them. */
function splat(g: Game, t: Trooper) {
  killTrooper(g, t, 'splat'); g.events.push({ type: 'splat', x: t.x, y: t.y });
  let crushed = false;
  for (const o of g.troopers) {
    if (o === t || !o.alive || o.state === 'parachute' || o.state === 'falling' || o.state === 'hardFall') continue;
    const dx = Math.abs(o.x - t.x);
    // Only the soldier's own and neighbouring depth lanes are flattened.
    if (dx < UNITS.crushRadius && Math.abs(o.depth - t.depth) < 9) { killTrooper(g, o, 'crush'); crushed = true; }
    else if (dx < UNITS.crushStunRadius && (o.state === 'windup' || o.state === 'rallied')) { o.state = 'stunned'; o.stateTimer = 0.9; o.vx = 0; }
  }
  if (crushed) { g.events.push({ type: 'crush', x: t.x, y: t.y }); callOut(g, 'CRUSHED!', 'A falling body flattened the men below.'); }
}

/** Shaken off a stun: back to whatever he was doing. */
function recover(g: Game, t: Trooper) {
  if (g.status === 'lost' && !t.commando) joinOverrun(g, t);
  else if (t.commando && t.x < LEDGE_X) startLedge(t);
  else {
    const group = t.chargeGroup !== null ? g.banzai.find(b => b.id === t.chargeGroup && !b.resolved) : undefined;
    t.state = group?.committed ? (t.x <= KNOLL_FOOT_X ? 'climbing' : 'charging') : group ? 'windup' : 'walking';
  }
}

function walk(g: Game, t: Trooper, dt: number) {
  if (g.status === 'lost') { joinOverrun(g, t); return; }
  if (g.status === 'relief' && (t.goalX !== undefined || t.x >= STAGING_X)) { holdStaging(g, t, dt); return; }
  // A soldier whose squad is forming a charge steps out to his jump-off spot instead of a rally slot.
  if (t.formX === undefined && t.slot < 0) { t.slot = freeSlot(g, t); t.lane = slotLane(t.slot); }
  const goal = t.formX ?? slotX(t.slot), dir = Math.sign(goal - t.x), speed = enemies(g).walkSpeed * (t.march ? DOUBLE_TIME : 1);
  if (Math.abs(goal - t.x) <= speed * dt) {
    t.x = goal; t.vx = 0; t.march = false;
    t.state = t.chargeGroup !== null && g.banzai.some(b => b.id === t.chargeGroup && !b.resolved && !b.committed) ? 'windup' : 'rallied';
    if (t.officer) g.events.push({ type: 'officerWhistle', x: t.x, y: t.y });
  } else {
    const nx = queuedX(g, t, t.x + dir * speed * dt, dir, INFANTRY_GAP.walk, WALKERS);
    t.vx = (nx - t.x) / dt; t.x = nx;
  }
  standOnGround(t);
}
/** Relief: the enemy reserve holds the staging area (and doubles in to it). */
function holdStaging(g: Game, t: Trooper, dt: number) {
  const goal = t.goalX ?? t.x, speed = enemies(g).walkSpeed * DOUBLE_TIME;
  if (Math.abs(goal - t.x) <= speed * dt) { t.x = goal; t.vx = 0; t.march = false; t.state = 'rallied'; }
  else { t.vx = Math.sign(goal - t.x) * speed; t.x += t.vx * dt; }
  standOnGround(t);
}

/** Charging or climbing toward the ridge, queued behind the soldier ahead. The overrun comes on in open order. */
function advance(g: Game, t: Trooper, velocity: number, dt: number) {
  const spacing = g.status === 'lost' ? INFANTRY_GAP.overrun : INFANTRY_GAP.charge;
  const nx = queuedX(g, t, t.x + velocity * t.speedMult * dt, -1, spacing, CHARGERS);
  t.vx = (nx - t.x) / dt; t.x = nx; standOnGround(t);
}
function footDust(g: Game, t: Trooper, chance: number, rise: number, fall: number) {
  const rng = g.cosmeticRng;
  if (rng.next() < chance) kickDust(g, t.x + 4, t.y + 8, rng.range(10, 40), rng.range(rise, fall));
}
function rush(g: Game, t: Trooper, dt: number) {
  if (g.status === 'relief') { t.vx = 0; return; } // the charge breaks under the strike wing
  const lost = g.status === 'lost';
  if (lost && t.goalX === undefined) joinOverrun(g, t);
  advance(g, t, lost ? -OVERRUN_RUSH_SPEED : -enemies(g).chargeSpeed, dt);
  footDust(g, t, dt * 10, -20, -5);
  if (t.x <= KNOLL_FOOT_X) t.state = 'climbing';
}
function climb(g: Game, t: Trooper, dt: number) {
  if (g.status === 'relief') { t.vx = 0; return; }
  const lost = g.status === 'lost';
  if (lost && t.goalX === undefined) joinOverrun(g, t);
  advance(g, t, -(lost ? OVERRUN_CLIMB_SPEED : enemies(g).climbSpeed), dt);
  if (lost) {
    // Overrun: they crest the knoll and take the sandbags, rifles raised.
    footDust(g, t, dt * 8, -24, -6);
    if (t.x <= (t.goalX ?? BUNKER.x)) { t.x = t.goalX ?? BUNKER.x; t.vx = 0; t.state = 'windup'; standOnGround(t); }
  } else if (t.x <= SANDBAG_EDGE_X) {
    if (g.status === 'active') queueBunkerDamage(g, 'banzai');
    detonate(g, t);
  }
}
/** Crawls in setting the satchel, slowly enough to stay inside the mortar's splash. */
function crawlWithSatchel(g: Game, t: Trooper, dt: number) {
  if (g.status === 'relief') { t.vx = 0; return; } // no satchel goes off in the held pit
  t.stateTimer -= dt; t.vx = Math.sign(BUNKER.x - t.x) * SATCHEL_CRAWL_SPEED; t.x += t.vx * dt; standOnGround(t);
  if (t.stateTimer <= 0) {
    if (g.status === 'active') queueBunkerDamage(g, 'commando');
    detonate(g, t);
  }
}
function detonate(g: Game, t: Trooper) { killTrooper(g, t, 'blast', true); explode(g, t.x, t.y, 0.8, 'ground'); }

/**
 * Position lost: this soldier rushes the knoll. The first man up in each depth lane takes the sandbag lip; the rest
 * spread down the slope, lanes staggered, so the crowd never masses into one blob.
 */
export function joinOverrun(g: Game, t: Trooper) {
  if (t.goalX === undefined) {
    let ahead = 0;
    for (const o of g.troopers) if (o !== t && o.alive && o.goalX !== undefined && o.lane === t.lane) ahead++;
    let x = BUNKER.x + 84 + ahead * 50 + t.lane * 17 + ((t.id * 0.6180339) % 1) * 5;
    if (Math.abs(x - CREW_REST_X) < 16) x = CREW_REST_X + 16 + (x - CREW_REST_X + 16) * 0.4;
    t.goalX = x;
  }
  t.slot = -1;
  if (t.x <= t.goalX + 1) { t.state = 'windup'; t.vx = 0; return; }
  t.state = t.x <= KNOLL_FOOT_X ? 'climbing' : 'charging';
}
