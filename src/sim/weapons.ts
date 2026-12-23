// The gun pit: aiming, heat, hot-swapping and firing the AA gun and mortar.
import { COLORS, LIMITS, MORTAR_ORIGIN, PIVOT, WEAPONS, groundAt } from '../config.js';
import { clamp, lerp, turnToward } from '../collision.js';
import type { Game } from '../game.js';
import type { HeatState, InputState, Vec } from '../types.js';
import { showOnce } from './captions.js';
import { addParticle, addTrauma } from './effects.js';
import { TAU, deg } from './math.js';

const MAX_HEAT = 1.08;
const HOT_SPARK = '#FFF5CC';

export function updateAim(g: Game, input: InputState, dt: number) {
  if (!g.initialMouse) g.initialMouse = { ...input.mouse };
  else if (Math.abs(input.mouse.x - g.initialMouse.x) + Math.abs(input.mouse.y - g.initialMouse.y) > 6) g.hintAimed = true;
  const previous = g.aimAngle;
  const dx = input.mouse.x - PIVOT.x, dy = PIVOT.y - input.mouse.y;
  const raw = dx < 0 && dy < 0 ? deg(WEAPONS.aa.maxDeg) : Math.atan2(dy, dx);
  const target = clamp(raw, deg(WEAPONS.aa.minDeg), deg(WEAPONS.aa.maxDeg));
  g.aimAngle = turnToward(g.aimAngle, target, deg(WEAPONS.aa.turretDegPerSec) * dt);
  g.aimDelta = g.status === 'active' && g.weapon === 'aa' ? g.aimAngle - previous : 0;
  g.mortarTargetX = clamp(input.mouse.x, WEAPONS.mortar.minX, WEAPONS.mortar.maxX);
}

function coolTimers(h: HeatState, dt: number) {
  h.cooldown = Math.max(0, h.cooldown - dt); h.lock = Math.max(0, h.lock - dt);
}
function tryResume(g: Game, h: HeatState, resumeHeat: number) {
  if (h.overheated && h.lock <= 0 && h.value <= resumeHeat) { h.overheated = false; g.events.push({ type: 'vented', x: PIVOT.x, y: PIVOT.y }); }
}
export function updateHeat(g: Game, input: InputState, dt: number) {
  const aa = g.aaHeat, mortar = g.mortarHeat;
  coolTimers(aa, dt); coolTimers(mortar, dt);
  const aaCool = input.fireHeld && g.weapon === 'aa' ? WEAPONS.aa.coolHeld : WEAPONS.aa.coolIdle;
  // The stowed weapon cools faster: rewards juggling.
  aa.value = Math.max(0, aa.value - aaCool * (g.weapon === 'mortar' ? WEAPONS.stowedCoolMult : 1) * dt);
  mortar.value = Math.max(0, mortar.value - WEAPONS.mortar.cool * (g.weapon === 'aa' ? WEAPONS.stowedCoolMult : 1) * dt);
  tryResume(g, aa, WEAPONS.aa.resumeHeat);
  tryResume(g, mortar, WEAPONS.mortar.resumeHeat);
  const active = g.weapon === 'aa' ? aa : mortar, rng = g.cosmeticRng;
  if (active.overheated && rng.next() < dt * 14) addParticle(g, PIVOT.x + 10, PIVOT.y - 10, 'smoke', rng.range(-15, 15), rng.range(-60, -30), 0.9, 4, 10, 'rgba(235,235,235,0.6)');
}

export function toggleWeapon(g: Game) {
  if (g.status !== 'active') return;
  const aa = g.weapon === 'aa';
  const out = aa ? g.aaHeat : g.mortarHeat;
  if (!out.overheated && out.value >= (aa ? WEAPONS.aa.warn : WEAPONS.mortar.warn)) {
    out.value = Math.max(0, out.value - WEAPONS.hotSwapVent);
    g.hotSwapVents++;
    g.ventFlash = 1;
    g.events.push({ type: 'hotSwapVent', x: PIVOT.x, y: PIVOT.y });
    const x = aa ? PIVOT.x + 12 : MORTAR_ORIGIN.x + 8, y = aa ? PIVOT.y - 6 : MORTAR_ORIGIN.y - 6;
    const rng = g.cosmeticRng;
    for (let i = 0; i < 8; i++) addParticle(g, x, y, 'smoke', rng.range(-35, 35), rng.range(-85, -35), rng.range(0.4, 0.75), 3.5, 11, 'rgba(245,250,255,0.65)');
  }
  g.weapon = aa ? 'mortar' : 'aa'; g.hintSwitched = true;
}

export function muzzlePos(g: Game): Vec {
  const a = g.aimAngle, r = WEAPONS.aa.muzzle - g.aaRecoil * 5;
  return { x: PIVOT.x + Math.cos(a) * r, y: PIVOT.y - Math.sin(a) * r };
}

/** Launch velocity and flight time that drop a mortar round on the ground at x = tx. */
export function mortarSolution(tx: number) {
  const x0 = MORTAR_ORIGIN.x, y0 = MORTAR_ORIGIN.y, gy = groundAt(tx);
  const k = clamp((tx - WEAPONS.mortar.minX) / (WEAPONS.mortar.maxX - WEAPONS.mortar.minX), 0, 1);
  const t = lerp(WEAPONS.mortar.minT, WEAPONS.mortar.maxT, k);
  const vx = (tx - x0) / t, vy = (gy - y0 - 0.5 * WEAPONS.mortar.gravity * t * t) / t;
  return { x0, y0, vx, vy, t };
}

const canShoot = (h: HeatState, inFlight: number, limit: number) => h.cooldown <= 0 && !h.overheated && inFlight < limit;

function addHeat(h: HeatState, heatPerShot: number, interval: number) {
  h.cooldown = interval; h.value = Math.min(MAX_HEAT, h.value + heatPerShot);
}
/** Returns true when the last shot just overheated the weapon. */
function overheatIfFull(g: Game, h: HeatState, lockMin: number) {
  if (h.value < 1) return false;
  h.overheated = true; g.everOverheated = true; h.lock = lockMin;
  g.events.push({ type: 'overheat', x: PIVOT.x, y: PIVOT.y });
  return true;
}

export function tryFire(g: Game): boolean {
  if (g.status !== 'active' || (g.switchAnim > 0.05 && g.switchAnim < 0.95)) return false;
  return g.weapon === 'aa' ? fireAA(g) : fireMortar(g);
}

function fireAA(g: Game): boolean {
  const h = g.aaHeat;
  if (!canShoot(h, g.aaShells.length, LIMITS.aaShells)) return false;
  const a = g.aimAngle, m = muzzlePos(g), rng = g.cosmeticRng;
  const vx = Math.cos(a) * WEAPONS.aa.speed, vy = -Math.sin(a) * WEAPONS.aa.speed;
  g.aaShells.push({ id: g.takeId(), kind: 'aa', x: m.x, y: m.y, px: m.x, py: m.y, vx, vy, alive: true, life: WEAPONS.aa.life, angle: -a, initialAngle: -a, turnRate: 0, radius: WEAPONS.aa.radius, trail: [{ x: m.x, y: m.y }] });
  addHeat(h, WEAPONS.aa.heatPerShot, WEAPONS.aa.interval);
  g.aaRecoil = 1; g.muzzleFlash = 0.09; g.stats.shotsFired++;
  g.events.push({ type: 'aaShot', x: m.x, y: m.y, strength: h.value }); g.hintFired = true;
  for (let i = 0; i < 2; i++) {
    addParticle(
      g, PIVOT.x - 4 + rng.range(-2, 2), PIVOT.y + 1 + i * 2, 'brass',
      rng.range(-85, -32), rng.range(-145, -80), rng.range(0.85, 1.2),
      rng.range(1.7, 2.2), 0, i === 0 ? '#F2CC66' : '#DFB248'
    );
  }
  addParticle(g, m.x, m.y, 'spark', Math.cos(a) * rng.range(160, 260) + rng.range(-40, 40), -Math.sin(a) * rng.range(160, 260) + rng.range(-40, 40), 0.12, 1.6, 0, HOT_SPARK, true);
  if (overheatIfFull(g, h, WEAPONS.aa.lockMin)) { addTrauma(g, 0.18); showOnce(g, 'heat', 'GUN OVERHEATED', 'Ease off, or swap to the mortar.', 2); }
  return true;
}

function fireMortar(g: Game): boolean {
  const h = g.mortarHeat;
  if (!canShoot(h, g.mortarShells.length, LIMITS.mortarShells)) return false;
  const s = mortarSolution(g.mortarTargetX);
  g.mortarShells.push({ id: g.takeId(), kind: 'mortar', x: s.x0, y: s.y0, px: s.x0, py: s.y0, vx: s.vx, vy: s.vy, alive: true, radius: WEAPONS.mortar.radius, whistled: false, trail: [] });
  addHeat(h, WEAPONS.mortar.heatPerShot, WEAPONS.mortar.interval);
  g.mortarRecoil = 1; addTrauma(g, 0.22); g.stats.shotsFired++;
  g.events.push({ type: 'mortarShot', x: s.x0, y: s.y0 }); g.hintFired = true;
  mortarBlast(g, Math.atan2(s.vy, s.vx));
  overheatIfFull(g, h, WEAPONS.mortar.lockMin);
  return true;
}

/** Flash, smoke ring and sparks at the mortar tube's mouth. */
function mortarBlast(g: Game, angle: number) {
  const cos = Math.cos(angle), sin = Math.sin(angle), rng = g.cosmeticRng;
  const x = MORTAR_ORIGIN.x + cos * 22, y = MORTAR_ORIGIN.y + sin * 22;
  addParticle(g, x, y, 'fire', cos * 30, sin * 30, 0.16, 8, 18, COLORS.fireCore, true);
  for (let i = 0; i < 10; i++) {
    const ring = (i / 10) * TAU + rng.range(-0.15, 0.15);
    const perp = Math.cos(ring), radial = Math.sin(ring);
    const vx = cos * (36 + radial * 18) - sin * (perp * 55);
    const vy = sin * (36 + radial * 18) + cos * (perp * 55);
    const dust = i % 3 === 0;
    addParticle(g, x, y, dust ? 'dust' : 'smoke', vx, vy, rng.range(0.45, 0.95), rng.range(3.5, 5.5), 14, dust ? 'rgba(224,190,145,0.6)' : 'rgba(235,228,242,0.62)');
  }
  for (let i = 0; i < 4; i++) {
    addParticle(g, x, y, 'spark', cos * rng.range(90, 180) + rng.range(-35, 35), sin * rng.range(90, 180) + rng.range(-35, 35), rng.range(0.18, 0.32), 1.6, 0, HOT_SPARK, true);
  }
}
