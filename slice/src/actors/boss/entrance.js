// The first seconds of a boss, before anybody can hurt anybody. The rules already have it where it will stand; only its
// picture comes from above. Sound, dust, spotlight and the neighbours follow the same clock (see fx/overture.js).
import { PI, clamp, cos, max, sin } from '../../core/math.js';

/** Seconds a boss needs to arrive, as long as the rules keep it out of reach. */
export const ARRIVAL = 2.6;
/** When something heavy meets the floor. The tower comes one storey at a time. */
export const LANDS = { airship: [], kite: [], tower: [0.68, 0.9, 1.12, 1.34, 1.56], double: [0.68] };
/** The moment everybody has been waiting for: arms out, light on. */
export const REVEAL = 2.04;

const ease = (u) => 1 - (1 - clamp(u)) ** 3;
const BY = {
  // Lowered on a rope that is too short, by somebody who lets go too early.
  airship(root, t) {
    const u = ease(t / 1.36), late = max(0, t - 1.0);
    root.position.y += 30 * (1 - u) + 1.6 * sin(late * 7) * Math.exp(-late * 2.6);
    root.rotation.x += 0.22 * sin(t * 4.2) * Math.exp(-t * 1.1); root.rotation.z += 0.16 * cos(t * 3.4) * Math.exp(-t * 1.2);
  },
  // All seven come down one corkscrew. The first one steers, the others scream.
  kite(root, t) {
    const u = ease(t / 1.7);
    root.position.y += 24 * (1 - u); root.position.z += 9 * sin(u * PI * 2) * (1 - u); root.rotation.x += PI * 2 * (1 - u) ** 1.4;
  },
  // Jumps in, lands badly, holds the pose anyway.
  double(root, t) {
    const [land] = LANDS.double, u = t / land, after = t - land;
    if (u < 1) { root.position.y += 34 * (1 - u * u); root.scale.y *= 1.12; return; }
    const squash = 0.3 * Math.exp(-after * 5) * cos(after * 15), proud = 0.2 * sin(PI * clamp((t - 1.5) / 1.0));
    root.scale.y *= 1 - squash; root.scale.x *= 1 + squash * 0.5; root.scale.z *= 1 + squash * 0.5; root.rotation.z += proud * -0.5; root.position.y += proud * 2;
  },
};
/** Moves the finished picture of a boss on its way in. Goes last, because poses are made for where the rules want it. */
export function enter(root, e) { if (e.boss && e.t < ARRIVAL) BY[e.kind]?.(root, e.t); }
/** Storey `i` of the tower starts so high that it lands on its beat, when it falls with `g`. */
export const above = (i, g) => 0.5 * g * LANDS.tower[i] ** 2;
