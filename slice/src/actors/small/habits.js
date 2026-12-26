// Everybody in the green crowd has a habit, handed out by seed. Small ones only show it now and then,
// so a squad still reads as a squad, but no two of them walk through the clearing the same way.
import { PI, clamp, sin } from '../../core/math.js';

const STILL = { lean: 0, skip: 0, low: 0, turn: 0, look: 0, swagger: 0, knees: 0, pedal: 0, arms: {} };
const during = (t, from, long) => sin(PI * clamp((t - from) / long)) ** 0.6;

const WALK = [
  () => STILL,
  // waves to somebody in the gallery
  (t) => { const u = during(t, 1.1, 2.4); return { ...STILL, look: -0.9 * u, arms: u > 0.1 ? { [-1]: -2.6 * u + 0.5 * sin(t * 15) * u } : {} }; },
  // skips
  () => ({ ...STILL, skip: 0.26, swagger: 0.3 }),
  // trips over its own feet, windmills, pretends nothing happened
  (t) => { const u = during(t, 3.2, 1); return { ...STILL, lean: 0.55 * u, arms: u > 0.1 ? { [-1]: t * 14, 1: t * 14 + PI } : {} }; },
  // chest out, very important
  () => ({ ...STILL, lean: -0.24, swagger: 0.55, knees: 0.16 }),
  // sneaks, in plain sight
  (t) => ({ ...STILL, lean: 0.26, low: 0.16, knees: 0.22, look: 0.5 * sin(t * 2.2), arms: { [-1]: -1.1 + 0.15 * sin(t * 9), 1: -1.1 - 0.15 * sin(t * 9) } }),
];
const HANG = [
  () => STILL,
  (t) => { const u = during(t, 1.1, 2.8); return { ...STILL, look: -0.7 * u, arms: u > 0.1 ? { [-1]: -2.5 * u + 0.55 * sin(t * 13) * u } : {} }; },
  // pedals, which does not help
  () => ({ ...STILL, pedal: 0.45, lean: 0.12 }),
  // turns on the stem and gets a little sick
  (t) => ({ ...STILL, turn: 0.9 * sin(t * 1.57), pedal: 0.1 }),
  // hangs like washing
  () => ({ ...STILL, lean: 0.3, low: 0.05 }),
  // keeps a hand above its eyes: where is that nose?
  (t) => ({ ...STILL, lean: 0.16, look: 0.6 * sin(t * 1.57), arms: { [-1]: -2.35 } }),
];

/** What this one is up to right now. `rhythm` runs from 0 to 8 seconds and starts again. */
export function habit(e, rhythm) {
  const list = e.sail ? HANG : WALK;
  return list[Math.floor((e.seed ?? 0) * 2.3) % list.length](rhythm);
}
