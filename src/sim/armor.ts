// Tanks: dropped under canopies, crawling to firing positions, ranging the slope and laying their guns on the pit.
import { COLORS, GROUND_Y, PIVOT, TANK_MIN_X, TANK_SLOTS, UNITS } from '../config.js';
import { clamp, lerp, turnToward } from '../collision.js';
import type { Game } from '../game.js';
import type { Tank } from '../types.js';
import { canLaunch, spendThreat } from './attackClock.js';
import { callOut } from './captions.js';
import { damageTank } from './damage.js';
import { enemies, phaseOf, strain, tuning } from './difficulty.js';
import { addParticle, addTrauma, kickDust } from './effects.js';
import { fireTankShell, suppressionAllowed } from './enemyFire.js';
import { shellFlight } from './estimates.js';
import { chooseTankSlot, clearLandingX, hullAhead, isInFiringArea, skidTarget, slotWithJitter, squadAhead } from './tankParking.js';
import { fieldIsQuiet } from './threats.js';

const DEFAULT_CRAWL = 24;
const SKID_SPEED = 75;
/** Minimum spacing between aimed tank shots across the whole field. */
const FIRE_STAGGER = 0.9;
const TRACK_DUST = 'rgba(216,176,122,0.45)';

/** Starts an aimed shot's visible wind-up. `watch` marks one held by the armor watch. */
export function layGun(g: Game, t: Tank, aim: number, watch = false) {
  t.state = 'aiming'; t.aimTotal = aim; t.stateTimer = aim; t.vx = 0; t.watch = watch;
  g.events.push({ type: 'tankLock', x: t.x, y: t.y });
}
/** Comes off its aim without firing. */
export function standDown(t: Tank, minCooldown: number) {
  t.state = 'driving'; t.watch = false; t.shotCooldown = Math.max(t.shotCooldown, minCooldown);
}
/** Wind-up (s) a tank wants now: a strained position gets longer, more readable ones. */
export const aimTime = (g: Game, jitter = 0) => Math.min(UNITS.tankAimTime, tuning(g).aim + (strain(g) - 1) * 0.4 - jitter);

/**
 * Combined fire: a parked, loaded tank lays its gun to land a beat after a gunship salvo or another tank's shell, so
 * both are one attack on the clock and cost at most one sandbag.
 */
export function joinFire(g: Game, strike: number, impactIn: number, fromPhase = 2) {
  if (phaseOf(g) < fromPhase || g.status !== 'active' || g.integrity <= 1) return;
  let best: Tank | undefined, bestAim = 0;
  for (const t of g.tanks) {
    if (!t.alive || t.state !== 'driving' || !isInFiringArea(t) || t.shotCooldown > 2.5 || skidTarget(g, t) !== null) continue;
    const aim = impactIn + 0.35 - shellFlight(t);
    if (aim < 1.3 || aim > 4.2) continue;
    if (!best || t.shotCooldown < best.shotCooldown) { best = t; bestAim = aim; }
  }
  if (!best) return;
  best.strike = strike;
  layGun(g, best, bestAim);
}

/** The set piece opens with every tank on the field rolling up to a firing position nearer the ridge. */
export function armoredPush(g: Game) {
  for (const t of g.tanks) {
    if (!t.alive || t.state !== 'driving') continue;
    creepForward(g, t);
    t.shotCooldown = Math.min(t.shotCooldown, 1.2);
  }
}
function creepForward(g: Game, t: Tank) {
  const next = chooseTankSlot(g, t, true);
  if (next !== undefined) t.slotX = slotWithJitter(t, next);
}

export function updateTanks(g: Game, dt: number) {
  const tune = tuning(g);
  for (const t of g.tanks) {
    if (!t.alive) continue;
    t.px = t.x; t.py = t.y; t.recoil = Math.max(0, t.recoil - dt * 4); t.hitFlash = Math.max(0, t.hitFlash - dt * 4);
    const floor = GROUND_Y - UNITS.tankH + t.depth;
    if (t.hp < (t.maxHp ?? 2)) smoke(g, t, dt);
    // The barrel tracks the gun pit from the turret mantlet.
    const bx = t.x + UNITS.tankBarrelOffset.x, by = t.y + UNITS.tankBarrelOffset.y;
    t.barrel = turnToward(t.barrel, Math.atan2(PIVOT.y - by, PIVOT.x - bx), dt * 1.5);
    switch (t.state) {
      case 'descending': {
        const target = clearLandingX(g, t);
        t.vx = lerp(t.vx, clamp((target - t.x) * 0.9, -40, 40), Math.min(1, dt * 2.5)); t.x += t.vx * dt; t.y += 88 * dt;
        if (t.y >= floor) land(g, t, false);
        break;
      }
      case 'hardFall':
        t.vy += 480 * dt; t.y += t.vy * dt; t.vx *= 1 - dt; t.x += t.vx * dt;
        if (t.y >= floor) land(g, t, true);
        break;
      case 'driving':
        // A hull re-planned onto the other depth lane eases across in depth as it drives.
        if (t.y !== floor) t.y = Math.abs(t.y - floor) < 0.2 ? floor : lerp(t.y, floor, Math.min(1, dt * 2.2));
        // Position lost: armor rolls in and holds its fire.
        if (!skid(g, t, dt)) { crawl(g, t, dt); if (g.status === 'active') reloadAndFire(g, t, dt); }
        break;
      case 'aiming':
        aim(g, t, dt);
        break;
      case 'recovery':
        t.stateTimer -= dt;
        if (t.stateTimer <= 0) {
          t.state = 'driving'; t.shotCooldown = tune.tankGap * g.rng.range(0.85, 1.2) * strain(g);
          // From HEAVY DROP on, armor creeps toward the ridge between shots.
          if (phaseOf(g) >= 1 && g.rng.next() < 0.55) creepForward(g, t);
        }
        break;
      case 'dead': break;
    }
  }
}

/** Thin smoke while lightly damaged, a heavier plume only near death, so the hull stays readable. */
function smoke(g: Game, t: Tank, dt: number) {
  t.smokeTimer -= dt;
  if (t.smokeTimer > 0) return;
  const heavy = t.hp <= 1, rng = g.cosmeticRng;
  t.smokeTimer = heavy ? 0.08 : 0.16;
  addParticle(g, t.x + 6, t.y - 10, 'smoke', rng.range(-6, 12), rng.range(-45, -25), heavy ? 1.3 : 0.9, 3.5, heavy ? 12 : 8, 'rgba(36,30,28,0.5)');
  if (heavy && rng.next() < 0.5) addParticle(g, t.x + 6, t.y - 10, 'fire', rng.range(-6, 6), rng.range(-40, -20), 0.3, 4, 4, COLORS.fire, true);
}

/** A hull that came down too close to another skids clear before doing anything else. */
function skid(g: Game, t: Tank, dt: number) {
  const target = skidTarget(g, t);
  if (target === null) return false;
  const dir = Math.sign(target - t.x), step = Math.min(Math.abs(target - t.x), SKID_SPEED * dt), rng = g.cosmeticRng;
  t.vx = dir * SKID_SPEED; t.x += dir * step; t.slotX = target;
  if (rng.next() < dt * 14) kickDust(g, t.x - dir * 18, GROUND_Y - 2, -dir * rng.range(20, 60), rng.range(-30, -8), 0.6, 3, 8);
  return true;
}

/** Toward the firing slot, never closing on a hull ahead or rolling in front of a squad's wind-up. */
function crawl(g: Game, t: Tank, dt: number) {
  const d = t.slotX - t.x, speed = (t.crawl ?? DEFAULT_CRAWL) * (g.status === 'lost' ? 1.1 : 1);
  const arriving = Math.abs(d) <= speed * dt;
  const nx = arriving ? t.slotX : t.x + Math.sign(d) * speed * dt;
  if (d !== 0 && g.status === 'active' && squadAhead(g, t, nx)) t.vx = 0;
  else if (d !== 0 && hullAhead(g, t, nx, Math.sign(d))) {
    t.vx = 0; t.blocked = (t.blocked ?? 0) + dt;
    if (t.blocked > 1.2 && g.status !== 'relief') replan(g, t);
  } else if (arriving) { t.x = t.slotX; t.vx = 0; t.blocked = 0; }
  else { t.vx = Math.sign(d) * speed; t.x = nx; t.blocked = 0; }
  const rng = g.cosmeticRng;
  if (t.vx !== 0 && rng.next() < dt * 8) kickDust(g, t.x + 18, GROUND_Y - 2, rng.range(10, 40), rng.range(-20, -5), 0.7, 3, 7, TRACK_DUST);
}
/** Held up too long: the nearest firing position that does not mean driving through that hull. */
function replan(g: Game, t: Tank) {
  t.blocked = 0;
  const slot = chooseTankSlot(g, t);
  const x = slot === undefined ? t.x : slotWithJitter(t, slot);
  t.slotX = hullAhead(g, t, t.x + Math.sign(x - t.x) * 2, Math.sign(x - t.x)) ? t.x : x;
}

function reloadAndFire(g: Game, t: Tank, dt: number) {
  const tune = tuning(g);
  // With nothing telegraphed on the field, armor reloads faster.
  t.shotCooldown -= dt * (fieldIsQuiet(g) ? tune.idleReload : 1);
  // (Rolled every tick, not only on firing, so the gameplay rng sequence depends on it.)
  const windup = aimTime(g, g.rng.range(0, 0.12));
  if (t.shotCooldown <= 0 && g.elapsed >= g.clock.tankFireReadyAt && canLaunch(g, windup + shellFlight(t))) {
    layGun(g, t, windup);
    spendThreat(g, 0.6); g.clock.tankFireReadyAt = g.elapsed + FIRE_STAGGER;
    // From HEAVY DROP on, a second loaded hull joins: a two-gun battery, one strike on the clock.
    if (phaseOf(g) >= 1 && g.integrity >= 2) { const strike = g.takeId(); t.strike = strike; joinFire(g, strike, windup + shellFlight(t), 1); }
    return;
  }
  rangingShot(g, t, dt);
}
/** Between real attacks, harmless shots walk onto the knoll foot, always well short of the pit. */
function rangingShot(g: Game, t: Tank, dt: number) {
  t.rangeTimer = (t.rangeTimer ?? g.rng.range(1.5, 3)) - dt;
  if (t.rangeTimer > 0) return;
  const gap = tuning(g).rangeGap;
  t.rangeTimer = g.rng.range(gap[0], gap[1]);
  if (t.x > 470 && suppressionAllowed(g)) fireTankShell(g, t, g.rng.range(335, Math.min(480, t.x - 70)));
}

function aim(g: Game, t: Tank, dt: number) {
  if (g.status !== 'active') { t.state = 'driving'; t.watch = false; delete t.strike; return; }
  t.stateTimer -= dt;
  if (t.stateTimer > 0) return;
  fireTankShell(g, t);
  t.state = 'recovery'; t.watch = false; delete t.strike; t.stateTimer = enemies(g).tankRecovery;
}

function land(g: Game, t: Tank, hard: boolean) {
  t.x = Math.max(TANK_MIN_X, t.x);
  // A hull that falls straight onto another is wrecked on impact (and dents the one underneath).
  if (hard && g.status === 'active') {
    const under = g.tanks.find(o => o !== t && o.alive && o.state !== 'descending' && o.state !== 'hardFall' && Math.abs(o.x - t.x) < 30);
    if (under) { damageTank(g, under, 1); damageTank(g, t, 99); callOut(g, 'CRASH LANDING', 'The falling tank wrecked the one below.'); return; }
  }
  t.y = GROUND_Y - UNITS.tankH + t.depth; t.vy = 0; t.vx = 0; t.canopy = false; t.state = 'driving';
  const slot = chooseTankSlot(g, t) ?? TANK_SLOTS[0];
  // (The slot choice may have moved the hull to the other lane; y eases across while it drives.)
  t.slotX = slotWithJitter(t, slot);
  if (g.status === 'lost') t.slotX = Math.max(TANK_MIN_X, t.x - g.cosmeticRng.range(60, 160));
  else if (g.status === 'relief') t.slotX = t.x;
  const rng = g.cosmeticRng;
  for (let i = 0; i < 12; i++) kickDust(g, t.x + rng.range(-20, 20), GROUND_Y - 2, rng.range(-60, 60), rng.range(-50, -10), 0.8, 3, 10, 'rgba(216,176,122,0.55)');
  addTrauma(g, 0.22);
  if (hard && GROUND_Y - t.fallStartY > UNITS.tankCrashFall) { damageTank(g, t, 1); t.shotCooldown = 2.4; callOut(g, 'HARD LANDING', 'Chute cut: the tank lands damaged.'); }
  else t.shotCooldown = hard ? 1.8 : 1.2;
}
