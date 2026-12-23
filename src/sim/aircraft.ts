// Per-tick aircraft update: battle damage, the fall of shot-down airframes and dispatch by type.
import { COLORS, W, groundAt } from '../config.js';
import type { Game } from '../game.js';
import type { Aircraft } from '../types.js';
import { breakUp, damageTank, killTrooper } from './damage.js';
import { addChunk, addDebris, addDecal, addParticle, explode } from './effects.js';
import { updateHelicopter } from './helicopter.js';
import { updateJet } from './jet.js';
import { updateTransport } from './transport.js';

export function updateAircraft(g: Game, dt: number) {
  for (const a of g.aircraft) {
    if (!a.alive) continue;
    // The hit flash lasts 0.25 s.
    a.px = a.x; a.py = a.y; a.hitFlash = Math.max(0, a.hitFlash - dt * 4);
    if (a.state === 'dying') { fall(g, a, dt); continue; }
    if (a.hp < a.maxHp) damageSmoke(g, a, dt);
    if (a.kind === 'helicopter') updateHelicopter(g, a, dt);
    else if (a.kind === 'transport') updateTransport(g, a, dt);
    else updateJet(g, a, dt);
  }
}

function damageSmoke(g: Game, a: Aircraft, dt: number) {
  a.smokeTimer -= dt;
  if (a.smokeTimer > 0) return;
  a.smokeTimer = 0.06;
  const x = a.x + (a.kind === 'transport' ? -18 : 10), rng = g.cosmeticRng;
  addParticle(g, x, a.y - 4, 'smoke', rng.range(10, 40), rng.range(-30, -10), 1.0, 4, 12, 'rgba(52,44,40,0.55)');
  if (a.hp <= a.maxHp / 2 && rng.next() < 0.6) addParticle(g, x, a.y - 2, 'fire', rng.range(10, 30), rng.range(-20, 0), 0.22, 4, 4, COLORS.fire, true);
}

/** Jets and transports fall nose-down, helicopters spiral; all burn, break apart and crash. */
function fall(g: Game, a: Aircraft, dt: number) {
  const burn = (a.burn ?? 0) + dt; a.burn = burn;
  // Once the relief arrives, anything still falling blows apart in the air.
  if (g.status === 'relief' && burn > 0.25 + (a.id % 4) * 0.08) { breakUp(g, a, a.kind === 'transport' ? 1.6 : a.kind === 'jet' ? 1.3 : 1.0); return; }
  if (a.kind === 'helicopter') {
    a.vy += 230 * dt; a.vx = a.vx * (1 - 0.5 * dt) + Math.sin(burn * 9 + a.id) * 140 * dt; a.spin += 9 * dt;
  } else if (a.kind === 'jet') {
    a.vy += 340 * dt; a.vx *= 1 - 0.25 * dt; a.spin += 3.2 * dt;
  } else {
    a.vy += 150 * dt; a.vx *= 1 - 0.35 * dt; a.spin += 1.9 * dt;
  }
  a.x += a.vx * dt; a.y += a.vy * dt;
  burnTrail(g, a, dt);
  secondaryBlasts(g, a, dt);
  const gy = groundAt(a.x) - (a.kind === 'transport' ? 6 : 2);
  if (a.y >= gy || a.x < -150 || a.x > W + 200) {
    a.alive = false;
    if (a.y >= gy) crash(g, a, gy);
  }
}

function burnTrail(g: Game, a: Aircraft, dt: number) {
  a.smokeTimer -= dt;
  if (a.smokeTimer > 0) return;
  a.smokeTimer = 0.04;
  const rng = g.cosmeticRng, transport = a.kind === 'transport';
  for (let e = 0; e < (transport ? 2 : 1); e++) {
    const x = a.x + (transport ? (e === 0 ? -26 : 22) : rng.range(-6, 6)), y = a.y + rng.range(-4, 4);
    addParticle(g, x, y, 'fire', rng.range(-30, 30) - a.vx * 0.15, rng.range(-50, -10) - a.vy * 0.15, rng.range(0.28, 0.45), rng.range(6, 9), 10, rng.next() < 0.35 ? COLORS.fireCore : COLORS.fire, true);
    addParticle(g, x, y, 'smoke', rng.range(-20, 20) - a.vx * 0.1, rng.range(-45, -15), rng.range(0.9, 1.3), rng.range(6, 9), 13, rng.next() < 0.5 ? 'rgba(34,28,26,0.62)' : 'rgba(58,48,42,0.55)');
    if (rng.next() < 0.3) addParticle(g, x, y, 'spark', rng.range(-120, 120), rng.range(-160, 20), rng.range(0.25, 0.5), 1.6, 0, rng.next() < 0.5 ? '#FFF5CC' : '#FFB84D', true);
  }
}

function secondaryBlasts(g: Game, a: Aircraft, dt: number) {
  if ((a.secondaries ?? 0) <= 0) return;
  a.secondaryTimer = (a.secondaryTimer ?? 0) - dt;
  if (a.secondaryTimer > 0) return;
  const rng = g.cosmeticRng, transport = a.kind === 'transport';
  a.secondaries = (a.secondaries ?? 1) - 1; a.secondaryTimer = rng.range(0.22, 0.4);
  const span = transport ? 50 : 18;
  explode(g, a.x + rng.range(-span, span), a.y + rng.range(-10, 10), transport ? 1.0 : 0.7, 'air', 0.6);
  g.events.push({ type: 'impact', x: a.x, y: a.y, strength: 0.8 });
  for (let i = 0; i < 3; i++) addDebris(g, a.x, a.y, rng.range(-150, 150), rng.range(-200, -40), rng.range(0.9, 1.5), rng.range(2.5, 4), i % 2 ? '#2E2620' : '#4A3C30', 'shard');
  addChunk(g, a.x, a.y, a.vx * 0.3 + rng.range(-130, 130), rng.range(-200, -60), rng.range(5, 6.5), 'panel');
}

/** A crash leaves a scorched crater and crushes whatever is underneath. */
function crash(g: Game, a: Aircraft, gy: number) {
  const big = a.kind === 'transport' ? 2.2 : a.kind === 'jet' ? 1.6 : 1.3;
  explode(g, a.x, gy, big, 'big');
  g.events.push({ type: 'impact', x: a.x, y: gy, strength: big });
  addDecal(g, a.x, groundAt(a.x), a.kind === 'transport' ? 34 : 24, 'scorch');
  for (const t of g.troopers) if (t.alive && Math.abs(t.x - a.x) < 34 + big * 8 && t.y > gy - 60) killTrooper(g, t, 'crush');
  for (const t of g.tanks) if (t.alive && Math.abs(t.x - a.x) < 36 && t.state !== 'descending') damageTank(g, t, 1);
}
