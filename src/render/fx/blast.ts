// What every blast family needs to know about one explosion.
import { groundAt } from '../../config.js';
import type { Explosion } from '../../types.js';
import { hash01 } from '../common.js';

export interface Blast {
  e: Explosion;
  seed: number;
  /** Age as a fraction of life, 0..1. */
  k: number;
  /** One of the newest blasts: gets dirt fans, debris, licks, rings and every lobe. */
  detail: boolean;
}
/** A stable per-blast random number for slot i. */
export const rnd = (b: Blast, i: number) => hash01(b.seed * 1013 + i * 7.31);
export const blastSeed = (e: Explosion) => hash01(e.x * 0.731 + e.y * 1.913 + e.maxLife * 17.3);
export const easeOut = (k: number) => 1 - (1 - Math.min(1, k / 0.4)) ** 3;

/** Ground line under a grounded blast (tank kills explode at hull centre, 13 px above the treads). */
export const baseOf = (e: Explosion) => Math.max(e.y, Math.min(groundAt(e.x), e.y + 16));
