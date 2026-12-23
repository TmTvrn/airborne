// The armour layer: depth lanes, draw order, hull variants and which guns are loaded.
import { clamp, smoothstep } from '../../collision.js';
import { GROUND_Y, UNITS, W } from '../../config.js';
import type { Game } from '../../game.js';
import type { Tank, Trooper } from '../../types.js';
import { pos } from '../common.js';
import { frame } from './frameFlags.js';
import { drawTank } from './tankHull.js';
import { isAirborne, laneDepthR } from './trooperLook.js';
import { drawTrooper } from './troopers.js';

const tankOrder: Tank[] = [];
export const isAirTank = (t: Tank) => t.state === 'descending' || t.state === 'hardFall';
export const isOnGround = (t: Tank) => t.alive && !isAirTank(t);
/** Depth lane (px, negative = further back); an airborne tank uses the lane it will land on. */
const tankLane = (t: Tank) => clamp(t.depth, -12, 8);
/** Draw scale of a tank by depth lane: the far lane about 0.9x, the near lane a touch larger. */
export const laneScale = (d: number) => 1 + d * 0.01;
export const tankScale = (t: Tank) => laneScale(tankLane(t));

export function drawTanks(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  // Back to front by depth (the far lane behind); on one lane the right-hand hull goes behind its left neighbour.
  tankOrder.length = 0;
  for (const t of g.tanks) if (t.alive) tankOrder.push(t);
  tankOrder.sort((p, q) => p.y - q.y || q.x - p.x || p.id - q.id);
  for (const t of tankOrder) drawTank(ctx, t, pos(t, a), dusk, tankLane(t));
  // Infantry draws before armour (a crowd never hides a hull on its own lane), but a soldier standing
  // clearly nearer than a far-lane hull is drawn again over it, so depth never reads backwards.
  for (const s of g.troopers) {
    if (!s.alive || isAirborne(s) || !inFrontOfFarTank(s)) continue;
    drawTrooper(ctx, s, pos(s, a), g, dusk);
  }
}
/** A ground soldier whose feet are clearly nearer than a far-lane tank he overlaps. */
export function inFrontOfFarTank(s: Trooper) {
  const feet = s.y + laneDepthR(s.depth) + UNITS.trooperH;
  for (const t of tankOrder) {
    if (isAirTank(t) || tankLane(t) > -3 || Math.abs(t.x - s.x) > 36) continue;
    if (feet > t.y + UNITS.tankH + 4) return true;
  }
  return false;
}

export type TankVariant = 0 | 1 | 2;
/** Visible barrel length per variant (the sim's muzzle stays at UNITS.tankBarrelLen). */
export const TANK_BARREL = [UNITS.tankBarrelLen, UNITS.tankBarrelLen + 5, UNITS.tankBarrelLen - 5] as const;
/**
 * Hull variant per tank. Entity ids come off one shared counter in strides, so `id % 3` often
 * gives a whole drop the same hull; instead each tank takes the next variant in turn the first
 * time it is drawn, so tanks that land together always differ.
 */
const tankVariants = new WeakMap<Tank, TankVariant>();
let nextTankVariant: TankVariant = 0;
export function tankVariant(t: Tank): TankVariant {
  let v = tankVariants.get(t);
  if (v === undefined) { v = nextTankVariant; nextTankVariant = v === 2 ? 0 : v === 1 ? 2 : 1; tankVariants.set(t, v); }
  return v;
}

/**
 * How loaded a tank in range is (0..1): a parked or crawling hull on screen whose reload is (nearly)
 * done, so it can lay its gun on the pit any moment. Aiming tanks count as loaded too.
 */
export function tankLoaded(t: Tank) {
  if (!frame.telegraphs || !t.alive || isAirTank(t) || t.x > W - 34 || t.y < GROUND_Y - 40) return 0;
  if (t.state === 'aiming') return 1;
  if (t.state !== 'driving') return 0;
  return smoothstep(1.3, 0.5, t.shotCooldown);
}
