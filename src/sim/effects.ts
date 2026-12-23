// Particles, explosions, ground scars and screen feedback. All randomness here comes from the cosmetic rng.
import { BUNKER, COLORS, GROUND_Y, LIMITS, groundAt } from '../config.js';
import { clamp } from '../collision.js';
import type { Game } from '../game.js';
import type { Decal, DebrisChunk, Explosion, Particle } from '../types.js';
import { TAU } from './math.js';

/** A settled ground scar's `life` while it is held on the field (renderers read it as an old, opaque mark). */
const SCAR_SETTLED = 8;
const DUST_COLOR = 'rgba(216,176,122,0.5)';
/** Falling speed below which a fragment, casing or body stops bouncing and comes to rest. */
const REST_SPEED = 70;
/** Only blasts at least this big flash the whole screen: routine kills stay local. */
const SCREEN_FLASH_SIZE = 1.2;

/** Screen shake: the biggest recent jolt, pushed a little further by whatever lands on top of it. */
export function addTrauma(g: Game, amount: number) { g.shake = clamp(Math.max(g.shake, amount) + Math.min(g.shake, amount) * 0.35, 0, 1); }
export function hitMarker(g: Game, color: string) { g.hitMarker = 0.11; g.hitMarkerColor = color; }
export function flashAt(g: Game, k: number) { if (k > g.flash) { g.flash = k; g.flashColor = COLORS.fireCore; } }

/** `reserve`: extra headroom on the particle and puff budgets for a must-show particle. */
export function addParticle(g: Game, x: number, y: number, kind: Particle['kind'], vx: number, vy: number, life: number, size: number, grow: number, color: string, additive = false, reserve = 0): Particle | undefined {
  if (g.particles.length >= LIMITS.particles + reserve) return undefined;
  const s = g.scratch;
  if (kind === 'smoke' || kind === 'dust') { if (s.puffs >= LIMITS.puffs + reserve) return undefined; s.puffs++; }
  else if (kind === 'fire') { if (s.fires >= LIMITS.fireParticles) return undefined; s.fires++; }
  const gravity = kind === 'debris' || kind === 'brass' ? 520 : kind === 'spark' ? 260 : kind === 'smoke' ? -14 : kind === 'rag' ? 30 : kind === 'fire' ? -40 : kind === 'dust' ? 40 : 0;
  const drag = kind === 'smoke' || kind === 'dust' ? 1.6 : kind === 'fire' ? 3 : kind === 'rag' ? 0.8 : 0.4;
  const p: Particle = { id: 0, x, y, px: x, py: y, vx, vy, alive: true, life, maxLife: life, size, grow, color, gravity, drag, kind, spin: g.cosmeticRng.range(-8, 8), angle: g.cosmeticRng.range(0, TAU), additive };
  g.particles.push(p);
  return p;
}
export function addBurst(g: Game, x: number, y: number, kind: Particle['kind'], count: number, speed: number, color: string) {
  const rng = g.cosmeticRng;
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU), s = rng.range(speed * 0.3, speed);
    const p = addParticle(g, x, y, kind, Math.cos(a) * s, Math.sin(a) * s, rng.range(0.25, 0.6), rng.range(1.5, 3), kind === 'dust' ? 5 : 0, color, kind === 'spark');
    if (p && kind === 'debris') p.chunk = 'shard';
  }
}
/** A puff of sand kicked up by feet or treads. */
export function kickDust(g: Game, x: number, y: number, vx: number, vy: number, life = 0.5, size = 2, grow = 5, color = DUST_COLOR) {
  addParticle(g, x, y, 'dust', vx, vy, life, size, grow, color);
}
export function addDebris(g: Game, x: number, y: number, vx: number, vy: number, life: number, size: number, color: string, chunk: DebrisChunk) {
  const p = addParticle(g, x, y, 'debris', vx, vy, life, size, 0, color);
  if (p) p.chunk = chunk;
  return p;
}
/** A big piece shed by a downed aircraft: tumbling fast and burning as it falls. */
export function addChunk(g: Game, x: number, y: number, vx: number, vy: number, size: number, chunk: DebrisChunk = 'panel') {
  const rng = g.cosmeticRng;
  const p = addDebris(g, x, y, vx, vy, rng.range(1.9, 2.6), size, rng.next() < 0.6 ? '#2B2420' : '#4E4038', chunk);
  if (p) { p.spin = (rng.next() < 0.5 ? -1 : 1) * rng.range(chunk === 'blade' ? 11 : 7, chunk === 'blade' ? 16 : 12); p.burning = true; }
}

/** Multi-stage explosion. `particles` scales the particle budget (scripted carpets use less per blast). */
export function explode(g: Game, x: number, y: number, size: number, kind: Explosion['kind'], particles = 1) {
  g.explosions.push({ x, y, life: 0.42 + size * 0.12, maxLife: 0.42 + size * 0.12, radius: 30 + size * 26, kind });
  addTrauma(g, Math.min(0.45, 0.10 + size * 0.14));
  if (size >= SCREEN_FLASH_SIZE) flashAt(g, Math.min(0.5, 0.12 + size * 0.1));
  const grounded = kind === 'ground' || kind === 'big';
  if (grounded && size >= 0.5 && y >= groundAt(x) - 18 && (x > 236 || g.status === 'lost')) groundMark(g, x, size);
  const n = Math.max(3, Math.round((6 + size * 7) * particles));
  fireball(g, x, y, size, n, grounded);
  smokeAndSparks(g, x, y, size, n, grounded);
  if (grounded) geyser(g, x, y, size, particles);
}
function fireball(g: Game, x: number, y: number, size: number, n: number, grounded: boolean) {
  const rng = g.cosmeticRng;
  const coreCount = Math.max(2, Math.round(n * 0.35));
  for (let i = 0; i < coreCount; i++) {
    const a = grounded ? rng.range(Math.PI * 1.05, Math.PI * 1.95) : rng.range(0, TAU);
    const sp = rng.range(24, 95) * (0.7 + size * 0.35);
    addParticle(g, x + rng.range(-4, 4), y + rng.range(-4, 2), 'fire', Math.cos(a) * sp, Math.sin(a) * sp, rng.range(0.14, 0.32), rng.range(5, 9) * (0.7 + size * 0.3), 14, COLORS.fireCore, true);
  }
  const fireCount = Math.round(n * 0.7);
  for (let i = 0; i < fireCount; i++) {
    const a = grounded ? rng.range(Math.PI * 1.05, Math.PI * 1.95) : rng.range(0, TAU);
    const sp = rng.range(45, 160) * (0.7 + size * 0.4);
    addParticle(g, x, y, 'fire', Math.cos(a) * sp, Math.sin(a) * sp, rng.range(0.22, 0.52), rng.range(4.5, 9) * (0.7 + size * 0.3), 12, i % 3 === 0 ? COLORS.fireCore : COLORS.fire, true);
  }
}
function smokeAndSparks(g: Game, x: number, y: number, size: number, n: number, grounded: boolean) {
  const rng = g.cosmeticRng;
  const smokeCount = Math.round(n * 0.6);
  for (let i = 0; i < smokeCount; i++) {
    const a = rng.range(Math.PI * 1.08, Math.PI * 1.92), sp = rng.range(22, 84) * (0.6 + size * 0.3);
    const color = i % 2 === 0 ? 'rgba(92,78,66,0.62)' : 'rgba(116,100,86,0.52)';
    addParticle(g, x + rng.range(-10, 10), y + rng.range(-6, 4), 'smoke', Math.cos(a) * sp, Math.sin(a) * sp - 22, rng.range(1.0, 2.1) * (grounded ? 0.8 + size * 0.2 : 0.6), rng.range(7, 13) * (0.7 + size * 0.3), grounded ? 17 : 9, color);
  }
  const sparkCount = Math.round(n * 0.9);
  for (let i = 0; i < sparkCount; i++) {
    const a = grounded ? rng.range(Math.PI * 1.02, Math.PI * 1.98) : rng.range(0, TAU);
    const sp = rng.range(140, 350) * (0.65 + size * 0.3);
    addParticle(g, x, y, 'spark', Math.cos(a) * sp, Math.sin(a) * sp, rng.range(0.22, 0.62), rng.range(1.5, 2.2), 0, i % 2 === 0 ? '#FFF5CC' : '#FFB84D', true);
  }
  // A few small, short-lived fragments: a sky full of fast specks would read as incoming fire.
  const debrisCount = grounded ? Math.round(n * 0.4) : Math.max(2, Math.round(n * 0.2));
  for (let i = 0; i < debrisCount; i++) {
    const a = grounded ? rng.range(Math.PI * 1.12, Math.PI * 1.88) : rng.range(0, TAU);
    const sp = rng.range(60, 190) * (0.75 + size * 0.25);
    addDebris(g, x, y, Math.cos(a) * sp, Math.sin(a) * sp, rng.range(0.5, 1.05), rng.range(1.6, 3), i % 2 === 0 ? '#6A4A32' : '#4A382B', 'shard');
  }
}
/** Tall sand-and-fire geyser for ground impacts. */
function geyser(g: Game, x: number, y: number, size: number, particles: number) {
  const rng = g.cosmeticRng;
  const dustCount = Math.round((5 + size * 4) * particles);
  for (let i = 0; i < dustCount; i++) {
    addParticle(
      g, x + rng.range(-10, 10), y, 'dust',
      rng.range(-46, 46) * (0.7 + size * 0.25), rng.range(-300, -110) * (0.75 + size * 0.28),
      rng.range(0.65, 1.35), rng.range(4, 9) * (0.75 + size * 0.2), 10,
      i % 2 === 0 ? 'rgba(222,184,132,0.72)' : 'rgba(204,162,110,0.62)'
    );
  }
  const fireCount = Math.round((3 + size * 2.5) * Math.max(0.5, particles));
  for (let i = 0; i < fireCount; i++) {
    addParticle(
      g, x + rng.range(-7, 7), y - 2, 'fire',
      rng.range(-30, 30), rng.range(-240, -105) * (0.75 + size * 0.25),
      rng.range(0.24, 0.48), rng.range(5, 9.5) * (0.7 + size * 0.25), 10,
      i % 2 === 0 ? COLORS.fireCore : COLORS.fire, true
    );
  }
  const clods = Math.round((3 + size * 2) * particles);
  for (let i = 0; i < clods; i++) {
    addParticle(
      g, x + rng.range(-8, 8), y, 'debris',
      rng.range(-38, 38) * (0.7 + size * 0.2), rng.range(-340, -175) * (0.75 + size * 0.25),
      rng.range(0.7, 1.35), rng.range(1.8, 3.4), 0,
      i % 2 === 0 ? '#C89E68' : '#A67C4B'
    );
  }
}
/** Cosmetic flak airburst: a puff and two sparks, with no screen flash or shake. */
export function flakPuff(g: Game, x: number, y: number, size = 1) {
  const life = 0.62 + 0.18 * size, rng = g.cosmeticRng;
  g.explosions.push({ x, y, life, maxLife: life, radius: 10 + 9 * size, kind: 'flak' });
  for (let i = 0; i < 2; i++) {
    const a = rng.range(0, TAU), sp = rng.range(90, 190);
    addParticle(g, x, y, 'spark', Math.cos(a) * sp, Math.sin(a) * sp, rng.range(0.1, 0.2), 1.5, 0, i ? '#FFD27A' : '#FFF5CC', true);
  }
}

function groundMark(g: Game, x: number, size: number) {
  const gy = groundAt(x);
  addDecal(g, x, gy, 9 + size * 7, 'crater');
  if (size >= 0.9) addDecal(g, x + g.cosmeticRng.range(-4, 4), gy, 14 + size * 9, 'scorch');
}
const isFreshScar = (d: Decal) => d.kind !== 'wreck' && d.life > 6;
export function addDecal(g: Game, x: number, y: number, r: number, kind: Decal['kind']) {
  if (kind !== 'wreck') {
    // Repeated hits on one spot deepen the existing mark instead of stacking new ones.
    const near = g.decals.find(d => d.kind === kind && Math.abs(d.x - x) < r * 0.55 && Math.abs(d.y - y) < 10);
    if (near) { near.r = Math.min(Math.max(near.r, r) + 1.5, r * 1.4); near.life = Math.max(near.life, 30); return; }
  }
  const d: Decal = { x, y, r, life: kind === 'wreck' ? 45 : 30, kind, seed: g.cosmeticRng.next() * 1000 };
  if (kind !== 'wreck') d.hold = g.cosmeticRng.range(150, 210);
  g.decals.push(d);
  // Past the cap the oldest settled scar fades out (never a pop); a hard cap backs it up.
  let scars = 0;
  for (const o of g.decals) if (isFreshScar(o)) scars++;
  if (scars > LIMITS.decals) {
    const old = g.decals.find(isFreshScar);
    if (old) { old.hold = 0; old.life = 6; }
  }
  if (g.decals.length > LIMITS.decals + 24) {
    const i = g.decals.findIndex(o => o.kind !== 'wreck');
    g.decals.splice(i >= 0 ? i : 0, 1);
  }
}
/** Tank wreck on the hull's depth lane. Overlapped older wrecks sink away and only the newest few stay. */
export function addWreck(g: Game, x: number, depth: number) {
  for (const d of g.decals) if (d.kind === 'wreck' && Math.abs(d.x - x) < 34 && Math.abs(d.y - (GROUND_Y + depth)) < 9) d.life = Math.min(d.life, 1.2);
  addDecal(g, x, GROUND_Y + depth, 30, 'wreck');
  const keep = g.status === 'relief' ? LIMITS.wrecks + 2 : LIMITS.wrecks;
  let excess = -keep;
  for (const d of g.decals) if (d.kind === 'wreck' && d.life > 3) excess++;
  for (let i = 0; excess > 0; i++) {
    const d = g.decals[i]!;
    if (d.kind === 'wreck' && d.life > 3) { d.life = Math.min(d.life, 3); excess--; }
  }
}

/** Positions queued this tick for the smoke trails of falling airframe chunks (flat x, y pairs). */
const chunkSmoke: number[] = [];

export function updateEffects(g: Game, dt: number) {
  smoulder(g, dt);
  for (const e of g.explosions) e.life -= dt;
  for (const d of g.decals) {
    if ((d.hold ?? 0) > 0 && d.life <= SCAR_SETTLED) d.hold = (d.hold ?? 0) - dt;
    else d.life -= dt;
  }
  updateParticles(g, dt);
}
/** Damaged sandbags smoulder while the fight is on. */
function smoulder(g: Game, dt: number) {
  const lost = g.status === 'relief' ? 0 : 3 - g.integrity;
  for (let i = 0; i < lost; i++) {
    if (g.cosmeticRng.next() < dt * 9) {
      addParticle(g, BUNKER.x - 40 + i * 38, BUNKER.y - 4, 'smoke', g.cosmeticRng.range(-5, 5), -30, 1.2, 3, 10, 'rgba(92,78,66,0.48)');
    }
  }
}
/** A hard landing bounces and loses spin; a soft one settles flat and stays put. */
function land(p: Particle, dt: number) {
  p.y = groundAt(p.x);
  if (p.vy > REST_SPEED) { p.vy *= -0.3; p.vx *= 0.6; p.spin *= 0.5; return; }
  p.vy = 0; p.spin = 0; p.vx *= Math.max(0, 1 - 12 * dt);
  // A body lies on its back or front; everything else lies flat.
  const lying = p.chunk === 'body' ? Math.PI / 2 : 0;
  const flat = lying + Math.PI * Math.round((p.angle - lying) / Math.PI);
  p.angle += (flat - p.angle) * Math.min(1, 14 * dt);
}
function updateParticles(g: Game, dt: number) {
  let puffs = 0, fires = 0, trails = 0;
  for (const p of g.particles) {
    if (!p.alive) continue;
    p.px = p.x; p.py = p.y; p.life -= dt; if (p.life <= 0) { p.alive = false; continue; }
    if (p.kind === 'smoke' || p.kind === 'dust') puffs++;
    else if (p.kind === 'fire') fires++;
    p.vy += p.gravity * dt; const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k;
    p.x += p.vx * dt; p.y += p.vy * dt; p.size += p.grow * dt; p.angle += p.spin * dt;
    if ((p.kind === 'debris' || p.kind === 'brass') && p.y > groundAt(p.x)) land(p, dt);
    // Big airframe chunks trail thin smoke while they tumble (a few at a time).
    if (p.kind === 'debris' && p.size >= 5 && trails < 6 && p.y < groundAt(p.x) - 12 && p.life > 0.4) {
      trails++;
      if (g.cosmeticRng.next() < dt * 7) chunkSmoke.push(p.x, p.y);
    }
  }
  g.scratch.puffs = puffs; g.scratch.fires = fires;
  const rng = g.cosmeticRng;
  for (let i = 0; i < chunkSmoke.length; i += 2) {
    addParticle(g, chunkSmoke[i]!, chunkSmoke[i + 1]!, 'smoke', rng.range(-10, 10), rng.range(-24, -8), rng.range(0.5, 0.75), 2.6, 9, 'rgba(40,34,32,0.55)');
  }
  chunkSmoke.length = 0;
}
