// The position falls: secondaries around the pit, the gun and crew thrown clear, the enemy swarming the knoll.
import { BUNKER, COLORS, MORTAR_ORIGIN, PIVOT, TANK_MIN_X, TANK_SEPARATION, groundAt } from '../config.js';
import type { Game } from '../game.js';
import type { RuinPiece, Tank } from '../types.js';
import { updateAircraft } from './aircraft.js';
import { updateTanks } from './armor.js';
import { updateBlasts } from './blasts.js';
import { addBurst, addParticle, updateEffects } from './effects.js';
import { updateEnemyProjectiles } from './enemyFire.js';
import { isOnGround } from './groundLanes.js';
import { joinOverrun, updateTroopers } from './infantry.js';
import { updateMines } from './mines.js';
import { updateAAShells, updateMortarShells } from './playerShots.js';
import { isAirborneTank } from './tankParking.js';

/** Ruin pieces never come to rest left of this x (the HUD frame would clip them). */
const RUIN_MIN_X = 46;
const RESTART_AFTER = 6;

export function updateDefeat(g: Game, dt: number) {
  g.statusTimer += dt;
  updateAircraft(g, dt); updateTroopers(g, dt); updateTanks(g, dt); updateMines(g, dt);
  updateAAShells(g, dt, false); updateMortarShells(g, dt, false); updateEnemyProjectiles(g, dt);
  updateBlasts(g);
  updatePitFire(g, dt);
  updateRuin(g, dt);
  updateEffects(g, dt);
  g.cleanup();
  if (g.statusTimer > RESTART_AFTER) g.reset();
}

/** Irregular secondaries for ~4 s (never a stamped row of craters, none on the crest where the gunner lands). */
export function queueLossCascade(g: Game) {
  const rng = g.cosmeticRng;
  let at = 0.1;
  for (let i = 0; i < 17; i++) {
    at += rng.range(0.1, 0.38);
    const big = rng.next() < 0.3;
    const x = BUNKER.x + (big ? rng.range(4, 88) : rng.range(-24, 90)), y = groundAt(x) - rng.range(0, 20);
    g.blasts.push({ at, x, y, size: big ? rng.range(1.3, 1.9) : rng.range(0.55, 1.25), kind: big ? 'big' : 'ground', particles: rng.range(0.3, 0.55) });
  }
}

export function beginOverrun(g: Game) {
  throwWreckage(g);
  for (const t of g.troopers) if (t.alive && isOnGround(t) && !t.commando && t.state !== 'stunned') joinOverrun(g, t);
  rollInArmor(g, g.tanks.filter(t => t.alive && !isAirborneTank(t)).sort((a, b) => a.x - b.x));
}

/** The gunner is blown back onto the crest, the loader forward onto the slope: both come down in plain view. */
function throwWreckage(g: Game) {
  const a = g.aimAngle, rng = g.cosmeticRng;
  const piece = (kind: RuinPiece['kind'], x: number, y: number, vx: number, vy: number, angle: number, spin: number, len: number): RuinPiece =>
    ({ id: g.takeId(), kind, x, y, px: x, py: y, vx, vy, alive: true, angle, spin, len, grounded: false, age: 0 });
  g.ruin = [
    piece('barrel', PIVOT.x + Math.cos(a) * 12, PIVOT.y - Math.sin(a) * 12, rng.range(48, 72), -rng.range(335, 360), -a, rng.range(7.5, 9.5), 30),
    piece('tube', MORTAR_ORIGIN.x, MORTAR_ORIGIN.y - 4, rng.range(96, 110), -rng.range(300, 330), -0.9, -rng.range(6, 8), 20),
    piece('crew', PIVOT.x - 6, PIVOT.y - 6, -rng.range(50, 56), -rng.range(252, 266), 0, -rng.range(5, 6.5), 14.5),
    piece('crew', BUNKER.x - 30, BUNKER.y - 8, rng.range(104, 110), -rng.range(276, 284), 0.4, rng.range(4, 5.5), 14)
  ];
}

/** Armor rolls to irregular stand-offs (some hold, some push in) and keeps shelling the ruin. */
function rollInArmor(g: Game, armor: Tank[]) {
  const rng = g.cosmeticRng;
  let previous = -Infinity;
  for (const t of armor) {
    let goal = Math.max(TANK_MIN_X, t.x - (rng.next() < 0.3 ? 0 : rng.range(30, 190)));
    goal = Math.max(goal, previous + rng.range(TANK_SEPARATION + 6, 150));
    t.slotX = Math.min(t.x, goal); previous = t.slotX;
    t.crawl = rng.range(16, 36);
    t.state = 'driving'; t.rangeTimer = rng.range(0.2, 1.4);
  }
}

/** Tumbling wreckage: ballistic, bouncing, burning, then resting flat on the slope. */
function updateRuin(g: Game, dt: number) {
  for (const r of g.ruin) {
    r.px = r.x; r.py = r.y; r.age += dt;
    if (r.grounded) continue;
    r.vy += 385 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.angle += r.spin * dt;
    if (r.x < RUIN_MIN_X) { r.x = RUIN_MIN_X; r.vx = Math.abs(r.vx) * 0.4; }
    trailSmoke(g, r, dt);
    const gy = groundAt(r.x) - (r.kind === 'crew' ? 3 : 2);
    if (r.y >= gy && r.vy > 0) touchDown(g, r, gy);
  }
}
function trailSmoke(g: Game, r: RuinPiece, dt: number) {
  const rng = g.cosmeticRng;
  if (rng.next() >= dt * (r.kind === 'crew' ? 14 : 30)) return;
  addParticle(g, r.x, r.y, 'smoke', rng.range(-12, 12), rng.range(-30, -8), rng.range(0.6, 1.0), rng.range(3, 5), 9, 'rgba(34,28,26,0.6)');
  if (r.kind !== 'crew') addParticle(g, r.x, r.y, 'fire', rng.range(-15, 15), rng.range(-20, 5), rng.range(0.14, 0.24), rng.range(3, 5), 4, rng.next() < 0.4 ? COLORS.fireCore : COLORS.fire, true);
}
function touchDown(g: Game, r: RuinPiece, gy: number) {
  r.y = gy;
  if (r.vy < 90) {
    r.grounded = true; r.vx = 0; r.vy = 0; r.spin = 0;
    const slope = Math.atan2(groundAt(r.x + 4) - groundAt(r.x - 4), 8);
    r.angle = slope + (Math.cos(r.angle) < 0 ? Math.PI : 0);
    return;
  }
  r.vy = -r.vy * 0.32; r.vx *= 0.55; r.spin *= -0.5;
  addBurst(g, r.x, gy, 'dust', 4, 60, 'rgba(216,176,122,0.55)');
  if (r.kind === 'barrel') addBurst(g, r.x, gy - 2, 'spark', 5, 150, COLORS.fireCore);
}

/** Persistent pit fire, embers, ammo cooking off and a black column leaning with the wind. */
function updatePitFire(g: Game, dt: number) {
  const rng = g.cosmeticRng;
  if (rng.next() < dt * 44) {
    addParticle(g, BUNKER.x + rng.range(-30, 30), BUNKER.y - 4 + rng.range(-4, 4), 'fire', rng.range(-18, 18), rng.range(-110, -50), rng.range(0.35, 0.7),
      rng.range(6, 12), 6, rng.next() < 0.35 ? COLORS.fireCore : COLORS.fire, true);
  }
  if (rng.next() < dt * 20) {
    addParticle(g, BUNKER.x + rng.range(-26, 26), BUNKER.y - 6, 'spark', rng.range(-60, 60), rng.range(-220, -90), rng.range(0.5, 1.0),
      rng.range(1.4, 2.2), 0, rng.next() < 0.5 ? '#FFF5CC' : '#FFB84D', true);
  }
  if (g.statusTimer < 3 && rng.next() < dt * 7) {
    const a = rng.range(Math.PI * 1.1, Math.PI * 1.9), sp = rng.range(260, 420);
    addParticle(g, BUNKER.x + rng.range(-10, 10), BUNKER.y - 8, 'spark', Math.cos(a) * sp, Math.sin(a) * sp, rng.range(0.35, 0.6), 2.2, 0, '#FFE08A', true);
  }
  if (rng.next() < dt * 20) {
    addParticle(g, BUNKER.x + 14 + rng.range(-16, 16), BUNKER.y - 22, 'smoke', rng.range(10, 34), rng.range(-125, -80), rng.range(1.6, 2.3),
      rng.range(5, 8), 11, rng.next() < 0.6 ? 'rgba(30,25,23,0.6)' : 'rgba(56,46,40,0.52)');
  }
}
