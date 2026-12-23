// Shared airframe dimensions.
import type { Aircraft } from '../../types.js';

/** Stable per-entity hash (entity ids come in strides, so id % n alone would repeat within a formation). */
export function idHash(id: number) { let h = Math.imul(id ^ 0x5bd1e995, 0x27d4eb2d); h ^= h >>> 15; return Math.imul(h, 0x2c1b3c6d) >>> 0; }
/** Transports are drawn 1.15x their sprite size (the C-130 dwarfs a helicopter); the sim's hit radius matches. */
export const TRANSPORT_SCALE = 1.15;
/** Jets are drawn longer and slimmer than their sprite (a fast jet, not a helicopter-sized blob). */
export const JET_STRETCH_X = 1.24, JET_STRETCH_Y = 0.86;
/** Half length of the drawn jet airframe. */
export const JET_HALF = 51;
/** Rough half extents of an airframe (for overlap tests). */
export function airHalf(c: Aircraft): [number, number] {
  return c.kind === 'transport' ? [90, 35] : c.kind === 'jet' ? [JET_HALF, 12] : c.variant === 'gunship' ? [52, 16] : [40, 16];
}
