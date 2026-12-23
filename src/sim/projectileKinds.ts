import type { EnemyProjectile } from '../types.js';

/** Ranging shells and suppressive rockets: visible incoming fire that never targets the pit. */
export const isSuppressive = (p: EnemyProjectile) => (p.kind === 'tankShell' || p.kind === 'rocket') && p.ranging === true;
/** Small machine-gun tracer round (strafing, door guns): harmless and not interceptable. */
export const isTracer = (p: EnemyProjectile) => p.kind === 'rocket' && p.tracer === true;

/** Seconds after launch before AA fire can pick a round off: it must be read in flight first. */
const RAIL_TIME = { rocket: 0.35, missile: 0.6 } as const;
/** A missile or aimed rocket still on its rail: AA fire walking onto the launcher cannot touch it. */
export const offTheRail = (p: EnemyProjectile) =>
  p.kind === 'missile' ? (p.age ?? 1) < RAIL_TIME.missile : p.kind === 'rocket' && p.boost !== undefined && p.boost < RAIL_TIME.rocket;
