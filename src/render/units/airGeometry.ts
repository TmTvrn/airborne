// Shared airframe dimensions and the per-entity variation hash.
import type { Aircraft } from '../../types.js';

/** Stable per-entity hash (entity ids come in strides, so id % n alone would repeat within a formation). */
export function idHash(id: number) { let h = Math.imul(id ^ 0x5bd1e995, 0x27d4eb2d); h ^= h >>> 15; return Math.imul(h, 0x2c1b3c6d) >>> 0; }
/** Transports are drawn 1.15x their sprite size (the C-130 dwarfs a helicopter); the sim's hit radius matches. */
export const TRANSPORT_SCALE = 1.15;
/** Jets are drawn longer and slimmer than their sprite (a fast jet, not a helicopter-sized blob). */
export const JET_STRETCH_X = 1.24, JET_STRETCH_Y = 0.86;
/** Half length of the drawn jet airframe. */
export const JET_HALF = 51;
type HalfExtents = readonly [w: number, h: number];
const TRANSPORT_HALF: HalfExtents = [90, 35], JET_HALF_EXTENTS: HalfExtents = [JET_HALF, 12], GUNSHIP_HALF: HalfExtents = [52, 16], HELI_HALF: HalfExtents = [40, 16];
/** Rough half extents of an airframe (for overlap tests). */
export function airHalf(c: Aircraft): HalfExtents {
  return c.kind === 'transport' ? TRANSPORT_HALF : c.kind === 'jet' ? JET_HALF_EXTENTS : c.variant === 'gunship' ? GUNSHIP_HALF : HELI_HALF;
}
