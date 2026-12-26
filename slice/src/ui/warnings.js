// How everybody announces trouble, as a little scene without rules: winds up, strikes, thinks about it. For the cabinet.
import { clamp } from '../core/math.js';

const RISE = 1.5, HOLD = 0.25, AFTER = 0.7; // seconds: winding up · the last moment before · what follows
const tell = (e, u) => { e.s = 'tell'; e.wind = u; };
const OWN = {
  // Those two never hurt anybody by themselves. They only look at you like that.
  floater: (e, u) => { e.fist = u; }, runner: tell,
  captain: (e, u) => { e.s = 'whistle'; e.whistle = u; },
  glider: (e, u, after) => { if (after > 0) { e.s = 'dive'; e.wind = 0; } else { e.s = 'warn'; e.wind = u; } },
  piper: (e, u) => { e.s = 'play'; e.playing = u > 0; },
};
/** Moves `e` to second `t` of it. False when it is over. */
export function warnings(e, t) {
  const after = t - RISE - HOLD; if (after > AFTER) return false;
  (OWN[e.kind] ?? ((x, u, late) => { if (late > 0) { x.s = 'aim'; x.wind = 0; x.fired = true; x.timer = -0.35 * (1 - late / AFTER); if (x.kind === 'ram') x.timer = late; } else tell(x, u); }))(e, clamp(t / RISE), after);
  return true;
}
