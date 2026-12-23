// Maps the sim's debris particles to drawable pieces, and throws the extra procedural pieces of a blast.
import { smoothstep } from '../../collision.js';
import type { Particle } from '../../types.js';
import { TAU, hash01, parseColor, toneLum } from '../common.js';
import { baseOf, rnd, type Blast } from './blast.js';
import { Chunk, pushShard } from './shards.js';

/** Chunk shape for a sim debris particle: the sim's `chunk` hint if present, else picked from its id. */
function chunkOf(p: Particle, cls: number): Chunk {
  const hint = p.chunk;
  if (hint === 'turret') return Chunk.Turret;
  if (cls === 2) return Chunk.Clod;
  if (hint === 'blade') return Chunk.Blade;
  if (hint === 'panel') return Chunk.Panel;
  if (hint === 'track') return Chunk.Track;
  if (hint === 'wheel') return Chunk.Wheel;
  if (hint === 'shard') return Chunk.Shard;
  const h = hash01(p.id * 0.731 + 0.17);
  // Big pieces shed by a downed aircraft are blades and panels; smaller ones a mixed bag.
  if (p.size >= 5) return h < 0.5 ? Chunk.Blade : Chunk.Panel;
  return h < 0.34 ? Chunk.Shard : h < 0.62 ? Chunk.Panel : h < 0.78 ? Chunk.Blade : h < 0.9 ? Chunk.Track : Chunk.Wheel;
}
/**
 * Debris class from the sim colour's source: sand clods; armour (olive-drab hues: green >= red) as
 * olive drab, gun steel or charcoal; airframes and everything else (red > green: tan and brown
 * skins) as burnt tan, rust or charcoal. Never a bright green panel.
 */
function chunkClass(p: Particle): number {
  const lum = toneLum(p.color);
  if (lum > 120) return 2;
  const c = parseColor(p.color), h = hash01(p.id * 1.37);
  if (c.g >= c.r * 0.92) return h < 0.45 ? 3 : h < 0.75 ? 4 : 0;
  return h < 0.4 ? 5 : h < 0.7 ? 1 : 0;
}

/** Queues a sim debris particle at interpolated (x, y), k of its life left. */
export function pushDebris(p: Particle, x: number, y: number, k: number) {
  const cls = chunkClass(p), shape = chunkOf(p, cls);
  // Only pieces the sim marks as burning trail smoke; a turret burns for most of its flight.
  const hot = shape === Chunk.Turret ? k > 0.08 : cls !== 2 && k > 0.25 && !!p.burning && Math.hypot(p.vx, p.vy) > 40;
  // Hero pieces (turret, rotor blades, big panels) draw a touch larger than their sim size.
  const big = shape === Chunk.Turret ? 1.1 : shape === Chunk.Blade ? (p.size >= 5 ? 1.2 : 1.05) : shape === Chunk.Panel && p.size >= 5 ? 1.25 : 1.15;
  pushShard(x, y, p.vx, p.vy, p.size * (cls === 2 ? 0.85 : big) * (shape === Chunk.Turret ? 1 : 0.76) * Math.min(1, k * 3), p.angle, hot, cls, shape);
}

/** The same pull as the simulated debris. */
const DEBRIS_GRAVITY = 520;

type Family = 'air' | 'armour' | 'ground';
/** Air bursts shed blades and skin panels; a tank kill throws track runs, road wheels and plates; other ground blasts mostly sand. */
function thrownShape(family: Family, h: number): Chunk {
  if (family === 'air') return h < 0.35 ? Chunk.Blade : h < 0.75 ? Chunk.Panel : Chunk.Shard;
  if (family === 'armour') return h < 0.22 ? Chunk.Clod : h < 0.5 ? Chunk.Track : h < 0.68 ? Chunk.Wheel : h < 0.88 ? Chunk.Panel : Chunk.Shard;
  return h < 0.55 ? Chunk.Clod : h < 0.8 ? Chunk.Panel : Chunk.Shard;
}
/** Tinted from the source: airframe skin (burnt tan, rust, charcoal), armour (olive drab, steel), ground blasts sand and rust. */
function thrownClass(family: Family, shape: Chunk, h: number) {
  if (shape === Chunk.Clod) return 2;
  if (family === 'air') return h < 0.4 ? 5 : h < 0.7 ? 1 : 0;
  if (family === 'armour') return h < 0.45 ? 3 : h < 0.75 ? 4 : 0;
  return h < 0.35 ? 1 : 0;
}
/** Procedural debris thrown by a blast. */
export function blastDebris(b: Blast, family: Family) {
  const { e, k } = b;
  if (k > 0.97) return;
  const age = e.maxLife - e.life, R = e.radius, grounded = family !== 'air', sc = R / 56;
  // Fragments shrink away to nothing as the blast ends, so none blinks out.
  const t = age + 0.02, shrink = 1 - smoothstep(0.65, 1, k), y0 = grounded ? baseOf(e) - 4 : e.y;
  const n = family === 'armour' ? 9 : family === 'air' ? 5 : 6;
  for (let i = 0; i < n; i++) {
    const ang = grounded ? -Math.PI * (0.1 + 0.8 * rnd(b, i + 20)) : rnd(b, i + 20) * TAU;
    const sp = R * (2.8 + 3.4 * rnd(b, i + 30));
    const x = e.x + Math.cos(ang) * sp * t, fall = y0 + Math.sin(ang) * sp * t + DEBRIS_GRAVITY / 2 * t * t;
    const landed = grounded && fall > y0 + 4, y = landed ? y0 + 4 : fall;
    const shape = thrownShape(family, rnd(b, i + 50)), cls = thrownClass(family, shape, rnd(b, i + 55));
    const size = (1.5 + 2.3 * rnd(b, i + 40)) * Math.max(0.75, sc) * shrink * (shape === Chunk.Blade || shape === Chunk.Wheel ? 0.9 : 1);
    const vx = landed ? 0 : Math.cos(ang) * sp, vy = landed ? 0 : Math.sin(ang) * sp + DEBRIS_GRAVITY * t;
    pushShard(x, y, vx, vy, size * 0.8, (landed ? 0 : age * (5 + 8 * rnd(b, i + 45))) + rnd(b, i + 46) * TAU, i % 4 === 0 && shape !== Chunk.Clod, cls, shape);
  }
}
