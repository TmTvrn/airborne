// Acting for people without a line of text: small poses on top of the pose a puppet has anyway. Each gives back a function of its bones.
import { abs, clamp, ease, sin } from '../core/math.js';

const sides = [-1, 1];
/** 0 before `a`, 1 after `b`, soft at both ends. */
export const span = (t, a, b) => ease(clamp((t - a) / (b - a)));
/** The same without the softness: things that fall, things that are thrown. */
export const line = (t, a, b) => clamp((t - a) / (b - a));
/** A little squash when something lands at second `at`. */
export const thud = (t, at, deep = 0.35) => (t < at ? 0 : deep * Math.exp(-(t - at) * 7) * Math.cos((t - at) * 18));
/** Up and down again between a and b. */
export const hump = (t, a, b) => sin(Math.PI * clamp((t - a) / (b - a)));

export const all = (...moves) => (p, root, t) => { for (const move of moves) move?.(p, root, t); };
/** Both hands of a small one: `up` 0 hanging, 0.5 straight ahead, 1 overhead, `out` to the sides, less than nothing crosses them. */
export const hands = (up, out = 0.2, only) => (p) => { for (const s of only ? [only] : sides) { p['arm' + s]?.rotation.set(s * out * (up > 0.5 ? 1 : -1), 0, -2.95 * up); p['elbow' + s]?.rotation.set(0, 0, -0.1); } };
/** The head: to the right of the picture, down, and tilted. */
export const head = (side = 0, down = 0, tilt = 0) => (p) => { const h = p.head; h.rotation.y += side; h.rotation.z += down; h.rotation.x += tilt; };
export const lean = (down, side = 0, turn = 0) => (p) => { p.body.rotation.z += down; p.body.rotation.x += side; p.body.rotation.y += turn; };
export const mouth = (open) => (p) => { p.mouth.scale.y = 1 + 3.4 * open; };
/** 1 normal, 0 shut, 1.4 cannot believe it. */
export const eyes = (open) => (p) => { for (const s of sides) if (p['eye' + s]) { p['eye' + s].scale.y *= Math.max(0.08, open); if (open > 1) p['eye' + s].scale.multiplyScalar(1 + (open - 1) * 0.5); } };
export const tremble = (how, speed = 41) => (p, root, t) => { p.body.rotation.x += how * sin(t * speed); p.head.rotation.x -= how * 0.7 * sin(t * speed * 1.3); };
/** Breathes hard. */
export const puffed = (p, root, t) => { p.body.rotation.z += 0.12 * sin(t * 13); p.body.position.y -= 0.05 * abs(sin(t * 6.5)); };
export const bob = (t, speed = 9, high = 0.16) => high * abs(sin(t * speed));
/** Squash and stretch of the whole puppet. */
export const press = (k) => (p, root) => { root.scale.y *= 1 - k; root.scale.x *= 1 + k * 0.6; root.scale.z *= 1 + k * 0.6; };
/** Fat, as after a cake. */
export const stuffed = (k) => (p, root) => { root.scale.z *= 1 + 0.5 * k; root.scale.x *= 1 + 0.5 * k; };
