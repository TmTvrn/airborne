import { prepare } from './loom.js';
import { buildHauler } from './hauler.js';
import { buildRam } from './ram.js';
import { buildDragon } from './dragon.js';
import { buildWalker } from './walkers.js';
import { buildRoof } from '../team/roof.js';
import { buildDigger } from '../team/digger.js';
import { buildPiper } from '../team/piper.js';
import { buildNetter } from '../team/netter.js';
import { buildAirship } from '../boss/airship.js';
import { buildTower } from '../boss/tower.js';
import { buildKite } from '../boss/kite.js';
import { buildDouble } from '../boss/double.js';

// No per-actor bones, uniforms or spring state until the foe actually arrives.
export const warmBig = [
  ['brute',buildWalker('brute')], ['packer',buildWalker('packer')],
  ['dragon',buildDragon], ['hauler',buildHauler], ['ram',buildRam],
  ['roof',buildRoof], ['digger',buildDigger], ['piper',buildPiper], ['netter',buildNetter],
  ['airship',buildAirship], ['tower',buildTower], ['kite',buildKite], ['double',buildDouble],
].map(([kind,build]) => () => prepare(kind,build));
