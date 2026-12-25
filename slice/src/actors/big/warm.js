import { prepare } from './loom.js';
import { buildHauler } from './hauler.js';
import { buildRam } from './ram.js';
import { buildDragon } from './dragon.js';
import { buildWalker } from './walkers.js';

// No per-actor bones, uniforms or spring state until the foe actually arrives.
export function warmBig() {
  for (const kind of ['brute','packer']) prepare(kind,buildWalker(kind));
  prepare('dragon',buildDragon);
  prepare('hauler',buildHauler);
  prepare('ram',buildRam);
}
