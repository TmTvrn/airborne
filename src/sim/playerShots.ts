// The player's rounds in flight: AA stream and mortar bombs, what they hit and how they burst.
import { COLORS, W, WEAPONS, groundAt } from '../config.js';
import { clamp, dist2, lerp, sweptHit } from '../collision.js';
import type { Game } from '../game.js';
import type { AAShell, AirMine, Aircraft, EnemyProjectile, MortarShell, Tank, Trooper } from '../types.js';
import { airRadius, isTargetable } from './airspace.js';
import { showOnce } from './captions.js';
import { cutCanopy, cutTankCanopy, damageAircraft, damageTank, killTrooper } from './damage.js';
import { addBurst, explode, flakPuff, hitMarker } from './effects.js';
import { interceptProjectile } from './enemyFire.js';
import { deg, pushTrail } from './math.js';
import { detonateAirMine } from './mines.js';
import { isSuppressive, isTracer, offTheRail } from './projectileKinds.js';
import { isAirborneTank } from './tankParking.js';

// ---- AA ----------------------------------------------------------------------

export function updateAAShells(g: Game, dt: number, collide: boolean) {
  // As in the 1984 original: shots fly straight, and moving the elevation nudges the whole airborne stream.
  const maxStep = deg(WEAPONS.aa.maxNudgeStepDeg), maxNudge = deg(WEAPONS.aa.maxNudgeDeg);
  const step = g.status === 'active' && g.weapon === 'aa' ? clamp(g.aimDelta * WEAPONS.aa.nudgeGain, -maxStep, maxStep) : 0;
  for (const s of g.aaShells) {
    if (!s.alive) continue;
    // Time fuse: a round that can no longer hit anything airbursts as flak a moment later.
    if (collide && !s.fused && s.y < 400 && WEAPONS.aa.life - s.life > 0.26 && willMissEverything(g, s)) { s.fused = true; s.life = Math.min(s.life, g.cosmeticRng.range(0.02, 0.12)); }
    s.px = s.x; s.py = s.y; s.life -= dt;
    if (s.life <= 0) { flakPuff(g, s.x, s.y); s.alive = false; continue; }
    nudge(s, step, maxNudge);
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (collide) resolveAAHit(g, s);
    if (collide && s.alive && !s.prox) proximityBurst(g, s);
    pushTrail(s.trail, s.x, s.y, 7);
    if (s.alive && s.y >= groundAt(s.x)) { s.alive = false; addBurst(g, s.x, groundAt(s.x), 'dust', 5, 70, 'rgba(216,176,122,0.6)'); }
    // A round about to leave the sky airbursts at the edge of the frame instead of vanishing.
    else if (s.alive && collide && (s.x > W - 8 || s.y < 10) && WEAPONS.aa.life - s.life > 0.2) { flakPuff(g, s.x, Math.max(8, s.y), 0.8); s.alive = false; }
    if (s.x < -30 || s.x > W + 30 || s.y < -30) s.alive = false;
  }
}

function nudge(s: AAShell, step: number, maxNudge: number) {
  if (step === 0) { s.turnRate = 0; return; }
  const previous = s.angle;
  const a = clamp(s.angle - step, s.initialAngle - maxNudge, s.initialAngle + maxNudge);
  s.turnRate = Math.abs(a - previous);
  s.angle = a; s.vx = Math.cos(a) * WEAPONS.aa.speed; s.vy = Math.sin(a) * WEAPONS.aa.speed;
}

/** Will a target at (px, py) moving (vx, vy) stay further than r from the round over the next `span` s? */
function passesClear(s: AAShell, span: number, px: number, py: number, vx: number, vy: number, r: number) {
  const rx = px - s.x, ry = py - s.y, wx = s.vx - vx, wy = s.vy - vy;
  const t = clamp((rx * wx + ry * wy) / (wx * wx + wy * wy || 1), 0, span);
  const dx = rx - wx * t, dy = ry - wy * t;
  return dx * dx + dy * dy >= r * r;
}
/** The round's straight path stays well clear (30-60 px margins) of everything it could still hit. */
function willMissEverything(g: Game, s: AAShell) {
  const span = Math.min(s.life, 1.2);
  for (const a of g.aircraft) if (isTargetable(a) && !passesClear(s, span, a.x, a.y, a.vx, a.vy, airRadius(a) + s.radius + 30)) return false;
  for (const t of g.troopers) {
    if (!t.alive) continue;
    if (!passesClear(s, span, t.x, t.y, t.vx, t.vy, 40) || (t.state === 'parachute' && !passesClear(s, span, t.x, t.y - 26, t.vx, t.vy, 48))) return false;
  }
  for (const m of g.mines) if (m.alive && !passesClear(s, span, m.x, m.y, m.vx, m.vy, 50)) return false;
  for (const p of g.enemyProjectiles) if (p.alive && !isTracer(p) && !passesClear(s, span, p.x, p.y, p.vx, p.vy, p.radius + s.radius + 45)) return false;
  for (const t of g.tanks) if (t.alive && (!passesClear(s, span, t.x, t.y, t.vx, t.vy, 50) || !passesClear(s, span, t.x, t.y - 50, t.vx, t.vy, 60))) return false;
  return true;
}

/** Cosmetic: a round sliding just past an aircraft throws a flak puff beside it and flies on. */
function proximityBurst(g: Game, s: AAShell) {
  for (const a of g.aircraft) {
    if (!isTargetable(a)) continue;
    const rx = s.x - a.x, ry = s.y - a.y, reach = airRadius(a) + s.radius + 22;
    if (rx * rx + ry * ry < reach * reach && rx * s.vx + ry * s.vy > 0) {
      s.prox = true;
      flakPuff(g, s.x + g.cosmeticRng.range(-4, 4), s.y + g.cosmeticRng.range(-4, 4), 0.75);
      return;
    }
  }
}

type AAHit =
  | { kind: 'round'; target: EnemyProjectile } | { kind: 'mine'; target: AirMine } | { kind: 'body' | 'canopy'; target: Trooper }
  | { kind: 'aircraft'; target: Aircraft } | { kind: 'tankCanopy' | 'armor'; target: Tank };
/** Tie-break between hits at the same instant (lower wins). */
const PRIORITY: Record<AAHit['kind'], number> = { round: 1, mine: 1, body: 2, canopy: 3, tankCanopy: 3, aircraft: 4, armor: 5 };

let hitTime = 0, hit: AAHit | undefined;
function consider(t: number | null, kind: AAHit['kind'], target: AAHit['target']) {
  if (t === null || (hit && (t > hitTime || (t === hitTime && PRIORITY[kind] >= PRIORITY[hit.kind])))) return;
  hitTime = t; hit = { kind, target } as AAHit;
}
const sweep = (s: AAShell, e: { px: number; py: number; x: number; y: number }, r: number, lift = 0) =>
  sweptHit(s.px, s.py, s.x, s.y, e.px, e.py - lift, e.x, e.y - lift, r);

/** The earliest thing this tick's flight path touches. */
function firstHit(g: Game, s: AAShell) {
  hit = undefined;
  // Proximity fuse: rounds burst near hostile rounds, so interceptions stay answerable in a busy sky.
  for (const p of g.enemyProjectiles) if (p.alive && !isTracer(p) && !offTheRail(p)) consider(sweep(s, p, s.radius + p.radius + (isSuppressive(p) ? 2 : 15)), 'round', p);
  for (const m of g.mines) if (m.alive) consider(sweep(s, m, 16 + s.radius), 'mine', m);
  for (const t of g.troopers) {
    if (!t.alive) continue;
    consider(sweep(s, t, (t.state === 'parachute' || t.state === 'falling' ? 5 : 6) + s.radius), 'body', t);
    if (t.state === 'parachute' && t.canopy > 0.5) consider(sweep(s, t, 16 + s.radius, 26), 'canopy', t);
  }
  for (const a of g.aircraft) if (isTargetable(a)) consider(sweep(s, a, airRadius(a) + s.radius), 'aircraft', a);
  for (const t of g.tanks) {
    if (!t.alive) continue;
    // Armor shrugs off AA rounds: cut the chute, drop the transport first, or use the mortar.
    if (isAirborneTank(t) && t.canopy) consider(sweep(s, t, 28 + s.radius, 50), 'tankCanopy', t);
    consider(sweep(s, t, (isAirborneTank(t) ? 17 : 20) + s.radius), 'armor', t);
  }
  return hit as AAHit | undefined;
}

function resolveAAHit(g: Game, s: AAShell) {
  const found = firstHit(g, s);
  if (!found) return;
  s.x = s.px + (s.x - s.px) * hitTime; s.y = s.py + (s.y - s.py) * hitTime; s.alive = false;
  if (found.kind !== 'armor') g.stats.shotsHit++; // a ricochet off armor is not a hit
  switch (found.kind) {
    case 'round': {
      const p = found.target;
      interceptProjectile(g, p);
      hitMarker(g, COLORS.friendly); g.events.push({ type: 'impact', x: p.x, y: p.y, strength: 0.6 }); explode(g, p.x, p.y, 0.5, 'air');
      break;
    }
    case 'mine': detonateAirMine(g, found.target); break;
    case 'body': killTrooper(g, found.target, 'shot'); break;
    case 'canopy': cutCanopy(g, found.target); break;
    case 'aircraft': damageAircraft(g, found.target, 1, s.x, s.y); break;
    case 'tankCanopy': cutTankCanopy(g, found.target); break;
    case 'armor':
      g.events.push({ type: 'ricochet', x: s.x, y: s.y }); addBurst(g, s.x, s.y, 'spark', 6, 160, COLORS.fireCore);
      showOnce(g, 'ricochet', 'ARMOR!', 'Bullets bounce off. Use the mortar (SPACE).');
      break;
  }
}

// ---- mortar ------------------------------------------------------------------

export function updateMortarShells(g: Game, dt: number, collide: boolean) {
  for (const m of g.mortarShells) {
    if (!m.alive) continue;
    m.px = m.x; m.py = m.y; m.vy += WEAPONS.mortar.gravity * dt; m.x += m.vx * dt; m.y += m.vy * dt;
    pushTrail(m.trail, m.x, m.y, 12);
    if (!m.whistled && m.vy > 120) { m.whistled = true; g.events.push({ type: 'mortarWhistle', x: m.x, y: m.y }); }
    const direct = collide && directHit(g, m);
    if (direct || m.y >= groundAt(m.x)) {
      const effective = detonateMortar(g, m.x, Math.min(m.y, groundAt(m.x)), !direct);
      if ((direct || effective) && collide) g.stats.shotsHit++;
      m.alive = false;
    }
  }
}

/** Stops the bomb at its first contact point with `e`, if it touches it this tick. */
function strikes(m: MortarShell, e: { px: number; py: number; x: number; y: number }, r: number) {
  const t = sweptHit(m.px, m.py, m.x, m.y, e.px, e.py, e.x, e.y, r + m.radius);
  if (t === null) return false;
  m.x = lerp(m.px, m.x, t); m.y = lerp(m.py, m.y, t);
  return true;
}
/** A mid-air hit on an aircraft, mine, hostile round or falling tank. */
function directHit(g: Game, m: MortarShell) {
  for (const a of g.aircraft) if (isTargetable(a) && strikes(m, a, airRadius(a))) { damageAircraft(g, a, 2); return true; }
  for (const mine of g.mines) if (mine.alive && strikes(m, mine, 16)) { detonateAirMine(g, mine); return true; }
  for (const p of g.enemyProjectiles) {
    if (p.alive && !isTracer(p) && strikes(m, p, 10)) { interceptProjectile(g, p); hitMarker(g, COLORS.friendly); return true; }
  }
  for (const t of g.tanks) if (t.alive && isAirborneTank(t) && strikes(m, t, 22)) { damageTank(g, t, 2); return true; }
  return false;
}

/** Mortar burst. Returns true when it killed, stunned, damaged or intercepted anything. */
function detonateMortar(g: Game, x: number, y: number, onGround: boolean) {
  explode(g, x, y, 1, onGround ? 'ground' : 'air');
  g.events.push({ type: 'impact', x, y, strength: 1.2 });
  let effective = blastInfantry(g, x, y);
  effective = blastArmor(g, x, y) || effective;
  for (const m of g.mines) if (m.alive && dist2(x, y, m.x, m.y) <= 46 ** 2) { detonateAirMine(g, m); effective = true; }
  for (const p of g.enemyProjectiles) {
    if (!p.alive || isTracer(p) || dist2(x, y, p.x, p.y) > 46 ** 2) continue;
    interceptProjectile(g, p); effective = true;
    hitMarker(g, COLORS.friendly); explode(g, p.x, p.y, 0.4, 'air'); g.events.push({ type: 'impact', x: p.x, y: p.y, strength: 0.5 });
  }
  return effective;
}
function blastInfantry(g: Game, x: number, y: number) {
  let effective = false;
  for (const t of g.troopers) {
    if (!t.alive) continue;
    const d = Math.sqrt(dist2(x, y, t.x, t.y));
    if (d <= WEAPONS.mortar.lethalInner || (d <= WEAPONS.mortar.lethalOuter && t.state !== 'parachute')) { killTrooper(g, t, 'blast'); effective = true; }
    else if (d <= WEAPONS.mortar.stunOuter && (t.state === 'charging' || t.state === 'climbing' || t.state === 'walking' || t.state === 'rallied' || t.state === 'windup')) {
      t.stateTimer = t.state === 'charging' || t.state === 'climbing' ? 1.2 : 0.9; t.state = 'stunned'; t.vx = 0; effective = true;
    }
  }
  return effective;
}
function spoilAim(t: Tank) { t.state = 'recovery'; t.stateTimer = 1.2; t.watch = false; delete t.strike; }
function blastArmor(g: Game, x: number, y: number) {
  let effective = false;
  for (const t of g.tanks) {
    if (!t.alive || isAirborneTank(t)) continue;
    const d2 = dist2(x, y, t.x, t.y);
    if (d2 <= WEAPONS.mortar.tankRadius ** 2) {
      damageTank(g, t, 1); effective = true;
      if (t.alive && t.state === 'aiming') spoilAim(t);
    } else if (d2 <= WEAPONS.mortar.stunOuter ** 2 && t.state === 'aiming') {
      spoilAim(t); t.hitFlash = 0.5; effective = true;
      showOnce(g, 'aimSpoiled', 'AIM SPOILED', 'A near miss throws off the tank\'s shot.', 1.4);
    }
  }
  return effective;
}
