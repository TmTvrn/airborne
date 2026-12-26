// One folder per creature. Until a folder has its own `index.js` entry here, a gray stand-in plays the part.
//
// make(ctx) → { root, pose(foe, time), tick(dt, foe), dispose?() }
//   ctx   { renderer, kind, foe, size: 2048 | 1024 }
//   root  origin on the ground line under the body (0, -2, 0 below foe.p for walkers), facing -x at yaw 0. The view moves and turns it.
//   pose  an exact function of foe and time. tick only moves loose parts on springs.
import { SMALL } from '../core/config.js';
import { warmBig } from './big/warm.js';
import { mold } from './small/puppets.js';
import { paint } from './small/workshop.js';
import { makeSmall } from './small/index.js';
import { standIn } from './standin.js';
import { walker } from './big/walkers.js';
import { hauler } from './big/hauler.js';
import { ram } from './big/ram.js';
import { dragon } from './big/dragon.js';
import { roof } from './team/roof.js';
import { digger } from './team/digger.js';
import { piper } from './team/piper.js';
import { netter } from './team/netter.js';
import { airship } from './boss/airship.js';
import { tower } from './boss/tower.js';
import { kite } from './boss/kite.js';
import { double } from './boss/double.js';
export const ACTORS = {
  floater: makeSmall, runner: makeSmall, captain: makeSmall, glider: makeSmall,
  brute: walker, packer: walker, dragon, hauler, ram,
  roof, digger, piper, netter,
  airship, tower, kite, double,
};
export const makeActor = (ctx) => (ACTORS[ctx.kind] ?? standIn)(ctx);

// These are the same cache entries makeActor uses. No live joints, animation,
// or random simulation state need to exist before the first arrival.
// One step takes a few milliseconds, so a menu can spread them over its frames.
export const WARMUP = [
  ...warmBig,
  paint,
  ...SMALL.map((kind) => () => mold(kind)),
];
export const warmCast = () => WARMUP.forEach((step) => step());
