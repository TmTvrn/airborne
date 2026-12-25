import * as T from 'three';
export const { sin, cos, max, min, abs, PI, hypot, floor, exp, sqrt, atan2 } = Math;
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);
export const UP = V(0, 1, 0);
/** Repeatable random numbers: rnd(a) gives 0..a, rnd(a, b) gives a..b. */
export function makeRandom(seed = 1) {
  let s = seed >>> 0 || 1;
  return (a = 1, b) => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296; return b === undefined ? u * a : a + u * (b - a); };
}
