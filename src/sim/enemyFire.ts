// Hostile rounds: launching, flying and impacting, plus the suppressive fire that rakes the slope.
import { BUNKER, BUNKER_RADIUS, COLORS, LIMITS, PHASE_TIME, W, groundAt } from '../config.js';
import { clamp, dist2, lerp, norm, sweptHit, turnToward } from '../collision.js';
import type { Game } from '../game.js';
import type { EnemyProjectile, GunshipRocket, Helicopter, Tank } from '../types.js';
import { predictImpacts } from './attackClock.js';
import { queueBunkerDamage } from './bunker.js';
import { enemies, tuning, unitCap } from './difficulty.js';
import { addParticle, explode, flashAt } from './effects.js';
import { ROCKET_DROP, ROCKET_SPEED, TANK_SHELL_SPEED, tankMuzzle } from './estimates.js';
import { deg, pushTrail } from './math.js';
import { isSuppressive, isTracer } from './projectileKinds.js';

const TANK_SHELL_GRAVITY = 70;
const RANGING_SHELL_SPEED = 168;
const TRACER_SPEED = 720;
const MISSILE_LAUNCH_SPEED = 220;
const GUN_SMOKE = 'rgba(70,60,55,0.5)';

// ---- when suppressive fire is allowed ---------------------------------------

/**
 * Machine guns may open up. Early on they hold during a charge or satchel crawl and just before an aimed impact, so the
 * answerable threat reads first; later only the last instant before a hit is kept clear. Memoised per tick.
 */
function strafeWindow(g: Game) {
  const s = g.scratch;
  if (s.strafeTick === s.tick) return s.strafeOk;
  s.strafeTick = s.tick;
  const tune = tuning(g), count = predictImpacts(g);
  let open = !tune.assaultHold || (!g.banzai.some(b => b.committed && !b.resolved) && !g.troopers.some(t => t.alive && t.commando && t.state === 'ledge'));
  for (let i = 0; open && i < count; i++) if (s.impacts[i]!.at - g.elapsed < tune.strafeClear) open = false;
  s.strafeOk = open;
  return open;
}

/** Heavy suppressive rounds (ranging shells, slope rockets) may be fired now. */
export function suppressionAllowed(g: Game) {
  const tune = tuning(g), count = predictImpacts(g);
  if (tune.assaultHold) for (let i = 0; i < count; i++) if (g.scratch.impacts[i]!.ground) return false;
  let inFlight = 0;
  for (const p of g.enemyProjectiles) if (p.alive && isSuppressive(p) && !isTracer(p)) inFlight++;
  return inFlight < (count ? tune.suppressBusy : tune.suppress);
}

// ---- launching ---------------------------------------------------------------

/** Room under LIMITS.enemyProjectiles for another shell, missile or rocket. */
function roomForHeavyRound(g: Game) {
  let n = 0;
  for (const p of g.enemyProjectiles) if (p.alive && !isTracer(p)) n++;
  return n < LIMITS.enemyProjectiles;
}

/** A lobbed shell that lands on (tx, ty); ranging shots arc higher and slower. */
function spawnTankShell(g: Game, x: number, y: number, tx: number, ty: number, ranging: boolean) {
  if (!roomForHeavyRound(g)) return undefined;
  const T = Math.max(0.25, Math.hypot(tx - x, ty - y) / (ranging ? RANGING_SHELL_SPEED : TANK_SHELL_SPEED));
  const vx = (tx - x) / T, vy = (ty - y - 0.5 * TANK_SHELL_GRAVITY * T * T) / T;
  const shell: EnemyProjectile = { id: g.takeId(), kind: 'tankShell', x, y, px: x, py: y, vx, vy, alive: true, radius: 6, angle: Math.atan2(vy, vx), trail: [], ranging };
  g.enemyProjectiles.push(shell);
  return shell;
}

export function spawnMissile(g: Game, x: number, y: number, salvo?: number) {
  if (!roomForHeavyRound(g)) return;
  const n = norm(BUNKER.x - x, BUNKER.y - y), a = Math.atan2(n.y, n.x) - 0.22;
  const weave = g.elapsed >= PHASE_TIME.holdLine ? 0.27 : 0;
  g.enemyProjectiles.push({
    id: g.takeId(), kind: 'missile', x, y, px: x, py: y, vx: Math.cos(a) * MISSILE_LAUNCH_SPEED, vy: Math.sin(a) * MISSILE_LAUNCH_SPEED, alive: true,
    radius: 8, angle: a, weave, trail: [], age: 0, ...(salvo !== undefined ? { salvo } : {})
  });
}

/** An aimed rocket at the pit (offset by `offsetY`), or a suppressive one into the slope at `slopeX`. */
export function spawnGunshipRocket(g: Game, x: number, y: number, offsetY: number, slopeX?: number, salvo?: number) {
  if (!roomForHeavyRound(g)) return;
  const aimed = slopeX === undefined;
  const tx = slopeX ?? BUNKER.x, ty = slopeX !== undefined ? groundAt(slopeX) : BUNKER.y + offsetY;
  const n = norm(tx - x, ty - y);
  // An aimed rocket drops off the rail nose-low; a slope rocket flies straight.
  const a = Math.atan2(n.y, n.x) + (aimed ? Math.sign(n.x || -1) * ROCKET_DROP.angle : 0), sp = ROCKET_SPEED * (aimed ? ROCKET_DROP.speed0 : 1);
  const r: GunshipRocket = { id: g.takeId(), kind: 'rocket', x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, alive: true, radius: 8, angle: a, trail: [], ranging: !aimed };
  if (aimed) r.boost = 0;
  if (salvo !== undefined) r.salvo = salvo;
  g.enemyProjectiles.push(r);
  // Launch flash and exhaust at the pod, so the salvo reads in a still frame.
  addParticle(g, x, y, 'fire', n.x * 60, n.y * 60, 0.12, 6, 12, COLORS.fireCore, true);
  const rng = g.cosmeticRng;
  for (let i = 0; i < 3; i++) addParticle(g, x, y, 'smoke', -n.x * 30 + rng.range(-15, 15), -n.y * 30 + rng.range(-15, 15), 0.6, 3, 10, GUN_SMOKE);
}

/** One machine-gun round from (x, y) to a point on the ground (never the pit). */
function spawnTracer(g: Game, x: number, y: number, tx: number, ty: number) {
  let n = 0;
  for (const p of g.enemyProjectiles) if (p.alive && isTracer(p)) n++;
  if (n >= Math.min(unitCap(g, 'tracers'), tuning(g).tracers)) return;
  const d = norm(tx - x, ty - y), sp = TRACER_SPEED * g.cosmeticRng.range(0.92, 1.08);
  g.enemyProjectiles.push({
    id: g.takeId(), kind: 'rocket', x, y, px: x, py: y, vx: d.x * sp, vy: d.y * sp, alive: true, radius: 2.5, angle: Math.atan2(d.y, d.x), trail: [],
    ranging: true, tracer: true
  });
}

/** Fires a tank's main gun: at the pit, or (with `targetX`) a harmless ranging shot onto the slope. */
export function fireTankShell(g: Game, t: Tank, targetX?: number) {
  const m = tankMuzzle(t);
  if (targetX === undefined) {
    const shell = spawnTankShell(g, m.x, m.y, BUNKER.x + 6, BUNKER.y - 4, false);
    if (shell?.kind === 'tankShell' && t.strike !== undefined) shell.salvo = t.strike;
  } else spawnTankShell(g, m.x, m.y, targetX, groundAt(targetX), true);
  t.recoil = 1;
  g.events.push({ type: 'tankFire', x: t.x, y: t.y }); flashAt(g, 0.15);
  const rng = g.cosmeticRng, cos = Math.cos(t.barrel), sin = Math.sin(t.barrel);
  for (let i = 0; i < 6; i++) addParticle(g, m.x, m.y, 'smoke', cos * 60 + rng.range(-20, 20), sin * 60 + rng.range(-20, 20), 0.8, 3, 12, GUN_SMOKE);
  for (let i = 0; i < 4; i++) addParticle(g, m.x, m.y, 'fire', cos * rng.range(60, 140), sin * rng.range(60, 140), 0.12, 5, 10, i ? '#FFB347' : COLORS.fireCore, true);
}

/** Door guns and gunship strafing: short tracer bursts that walk up the slope toward the pit, never onto it. */
export function updateStrafe(g: Game, h: Helicopter, dt: number) {
  const gunship = h.variant === 'gunship';
  if (g.status !== 'active' || h.x > W - 24 || h.x < (gunship ? 300 : 430) || (gunship && h.state === 'dropTell')) return;
  const tune = tuning(g), rng = g.cosmeticRng;
  h.strafe = (h.strafe ?? rng.range(0.4, 1.4)) - dt;
  if (h.strafe > 0) return;
  if ((h.burstLeft ?? 0) <= 0) {
    if (!strafeWindow(g)) { h.strafe = 0.3; return; }
    h.burstLeft = gunship ? tune.strafe : tune.doorBurst - (rng.next() < 0.35 ? 1 : 0);
    h.burstX = gunship ? rng.range(330, 445) : rng.range(300, 470);
  }
  const mx = h.x - (gunship ? 24 : 4), my = h.y + (gunship ? 9 : 12);
  const tx = Math.max(236, (h.burstX ?? 380) + rng.range(-5, 5));
  spawnTracer(g, mx, my, tx, groundAt(tx) + rng.range(-1, 3));
  h.burstX = Math.max(236, (h.burstX ?? 380) - rng.range(9, 17));
  h.burstLeft = (h.burstLeft ?? 1) - 1;
  h.strafe = h.burstLeft > 0 ? (gunship ? 0.045 : 0.08) : (gunship ? tune.strafeGap : tune.doorGun) * rng.range(0.75, 1.3);
  addParticle(g, mx, my, 'spark', -rng.range(120, 200), rng.range(30, 90), 0.08, 1.9, 0, '#FFE6A0', true);
}

// ---- flight and impact -------------------------------------------------------

function steerMissile(g: Game, p: EnemyProjectile & { kind: 'missile' }, dt: number) {
  p.age = (p.age ?? 0) + dt;
  let desired = Math.atan2(BUNKER.y - p.y, BUNKER.x - p.x);
  if (p.weave > 0 && dist2(p.x, p.y, BUNKER.x, BUNKER.y) > 180 ** 2) desired += Math.sin(g.elapsed * 9 + p.id) * p.weave;
  p.angle = turnToward(p.angle, desired, deg(42) * dt);
  const sp = enemies(g).missileSpeed; p.vx = Math.cos(p.angle) * sp; p.vy = Math.sin(p.angle) * sp;
  const rng = g.cosmeticRng;
  if (rng.next() < 0.8) addParticle(g, p.x - Math.cos(p.angle) * 10, p.y - Math.sin(p.angle) * 10, 'smoke', rng.range(-8, 8), rng.range(-12, 4), 0.9, 2.5, 9, p.weave > 0 ? 'rgba(245,165,215,0.55)' : 'rgba(225,220,215,0.5)');
}
function steerRocket(g: Game, p: GunshipRocket, dt: number) {
  if (p.boost !== undefined && p.boost < ROCKET_DROP.boost + 0.6) {
    // Off the rail nose-low, then the motor lights and it curves onto the pit.
    p.boost += dt;
    const desired = Math.atan2(BUNKER.y - p.y, BUNKER.x - p.x);
    p.angle = turnToward(Math.atan2(p.vy, p.vx), desired, ROCKET_DROP.turn * dt);
    const sp = ROCKET_SPEED * lerp(ROCKET_DROP.speed0, 1, clamp(p.boost / ROCKET_DROP.boost, 0, 1));
    p.vx = Math.cos(p.angle) * sp; p.vy = Math.sin(p.angle) * sp;
  } else p.angle = Math.atan2(p.vy, p.vx);
  const rng = g.cosmeticRng;
  if (!p.tracer && rng.next() < 0.75) addParticle(g, p.x - Math.cos(p.angle) * 8, p.y - Math.sin(p.angle) * 8, 'smoke', rng.range(-8, 8), rng.range(-10, 4), 0.65, 2.2, 7, 'rgba(255,155,85,0.5)');
}

/** Dust spurt and a skipping spark; the small budget reserve keeps them visible in a smoke-filled frame. */
function tracerImpact(g: Game, x: number, y: number, vx: number) {
  const rng = g.cosmeticRng;
  addParticle(g, x, y - 1, 'dust', rng.range(-24, 24), rng.range(-95, -45), rng.range(0.4, 0.6), rng.range(2.2, 3), 10, 'rgba(222,186,136,0.7)', false, 12);
  if (rng.next() < 0.5) addParticle(g, x, y - 1, 'dust', rng.range(-40, 10), rng.range(-50, -20), 0.5, 2, 8, 'rgba(204,166,118,0.55)');
  addParticle(g, x, y - 2, 'spark', vx * 0.35 + rng.range(-40, 40), rng.range(-170, -80), rng.range(0.12, 0.22), 1.6, 0, rng.next() < 0.5 ? '#FFE6A0' : '#FFB84D', true);
}

const outOfBounds = (p: EnemyProjectile) => p.x < -40 || p.x > W + 40 || p.y < -60;

function resolveImpact(g: Game, p: EnemyProjectile) {
  if (isTracer(p)) {
    if (p.y >= groundAt(p.x)) { p.alive = false; tracerImpact(g, p.x, groundAt(p.x), p.vx); }
    else if (outOfBounds(p)) p.alive = false;
    return;
  }
  const suppressive = isSuppressive(p);
  if (g.status !== 'lost' && !suppressive && sweptHit(p.px, p.py, p.x, p.y, BUNKER.x, BUNKER.y, BUNKER.x, BUNKER.y, BUNKER_RADIUS - 8 + p.radius) !== null) {
    p.alive = false; queueBunkerDamage(g, p.kind === 'tankShell' ? 'tank' : 'missile'); explode(g, p.x, p.y, 1.1, 'ground');
  } else if (p.y >= groundAt(p.x)) {
    const gy = groundAt(p.x);
    // Suppressive rounds burst small and varied, never a stamped row of identical craters.
    const size = suppressive ? g.cosmeticRng.range(0.38, 0.72) : g.status === 'lost' ? g.cosmeticRng.range(0.7, 1.2) : 0.6;
    p.alive = false; explode(g, p.x, gy, size, 'ground', suppressive ? 0.7 : 1); g.events.push({ type: 'impact', x: p.x, y: gy, strength: size + 0.1 });
  } else if (outOfBounds(p)) p.alive = false;
}

export function updateEnemyProjectiles(g: Game, dt: number) {
  for (const p of g.enemyProjectiles) {
    if (!p.alive) continue;
    p.px = p.x; p.py = p.y;
    if (p.kind === 'missile') steerMissile(g, p, dt);
    else if (p.kind === 'rocket') steerRocket(g, p, dt);
    else { p.vy += TANK_SHELL_GRAVITY * dt; p.angle = Math.atan2(p.vy, p.vx); }
    p.x += p.vx * dt; p.y += p.vy * dt;
    pushTrail(p.trail, p.x, p.y, isTracer(p) ? 4 : 8);
    resolveImpact(g, p);
  }
}

/** A hostile round destroyed by the player's fire. */
export function interceptProjectile(g: Game, p: EnemyProjectile) {
  if (!p.alive) return;
  p.alive = false;
  if (g.status !== 'active') return;
  if (p.kind === 'missile' || p.kind === 'rocket') g.interceptedMissile = true;
  if (!isSuppressive(p)) g.stats.missilesIntercepted++;
}
