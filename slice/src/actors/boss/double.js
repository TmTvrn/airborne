// You, But Better. They have only ever seen you from the front and in a hurry, and they had barrels, brooms and one pot of paint.
//   phase 1  complete, freshly painted, very proud of its nose
//   phase 2  an eye hangs on its spring, boards are missing, daylight and crew in the gaps
//   phase 3  the hide falls off: ribs, a treadwheel with somebody in it, cogs, and everybody at an oar
//   down     the knees give, it folds up hoop by hoop, the head rolls away, and what they were guarding is a cake
import { Vector3 } from 'three';
import { clamp } from '../../core/math.js';
import { AMBER } from '../../core/config.js';
import { spring } from '../big/loom.js';
import { folk, FLOOR as GROUND, LOOK, reach, stand } from '../team/folk.js';
import { bossRig, inside, memory, stage, stretch } from './rig.js';
import { bark, BARK, CORD, cream, flax, GLASS, HIDE, hole, honey, hoop, ink, LEAF, loop, mate, plank, play, plum, sides, tau, twig, WING, WOOL } from './craft.js';

const { sin, cos, abs, max, min, PI, sqrt, atan2, hypot } = Math;
const suede = 0xcf9263, clay = 0xae562d, blue = 0x568691, saffron = 0xe19336, wine = 0xac4f5e, wood = 0xc79a63;
const COAT = [0xd7b489, 0xd29554, 0xb76941, 0xe9ac53, 0xcb8a56, blue, 0xe5b37a, 0xab5150];
const RINGS = 7, LINK = 0.78, PORTS = 5;
const BIG = 1.22, FLOOR = GROUND / BIG; // as large as they remember you
const MIDDLE = 4.7; // the centre of the barrel above the ground
const HEAD = [-1.9, 2.0, 0]; // of the head, seen from there

function barrel(m, body) {
  const { joint, ball, leaf, rod, patch } = m;
  // The frame that is left in the end: five ribs, a keel, and what drives it.
  const frame = joint('frame', body);
  for (let i = 0; i < 5; i++) { const x = -1.9 + i * 1.05, r = 2.95 * sqrt(max(0.1, 1 - (x / 3.3) ** 2)); rod(frame, i % 2 ? twig : wood, loop(22, (a) => [x, r * cos(a), r * 1.06 * sin(a)]), 0.15, 0.15, BARK, 30, 6); }
  for (const a of [0, 0.9, 2.1, PI, -2.1, -0.9]) rod(frame, bark, [-2.6, -1, 1, 2.8].map((x) => { const r = 2.9 * sqrt(max(0.02, 1 - (x / 3.3) ** 2)); return [x, r * cos(a), r * 1.06 * sin(a)]; }), 0.11, 0.1, BARK, 8, 5);
  const wheel = joint('wheel', frame, 0.1, -0.35, 0);
  for (const x of [-0.65, 0.65]) rod(wheel, honey, loop(20, (a) => [x, 1.75 * cos(a), 1.75 * sin(a)]), 0.12, 0.12, BARK, 28, 5);
  for (let i = 0; i < 14; i++) { const a = tau * i / 14; plank(m, wheel, i % 2 ? wood : twig, [-0.75, 1.72 * cos(a), 1.72 * sin(a)], [0.75, 1.72 * cos(a), 1.72 * sin(a)], 0.4, 0.09, [0, -cos(a), -sin(a)]); }
  folk(m, frame, 'runner', [0.1, -0.85, 0], LOOK.green);
  for (const s of sides) {
    const cog = joint('cog' + s, frame, -1.5, 1.35 - 0.3 * s, s * 1.35), R = s > 0 ? 0.85 : 0.6, teeth = s > 0 ? 11 : 8;
    patch(cog, s > 0 ? honey : 0xb7654b, HIDE, teeth * 4, 4, (u, v) => { const k = v < 0.1 || v > 0.9 ? 0.25 : 1, r = R * k * (1 + 0.16 * (sin(u * tau * teeth) > 0 ? 1 : 0) * (k === 1)); return [[(v - 0.5) * 0.3, r * cos(u * tau), r * sin(u * tau)], 0.6 + 0.4 * v]; });
    ball(cog, bark, [0, 0, 0], [0.24, 0.17, 0.17], 0, 8, HIDE);
    const oar = joint('oar' + s, frame, -0.9, -0.2, s * 2.55);
    rod(oar, twig, [[0, 0, -s * 1.2], [0, 0, s * 1.6]], 0.09, 0.08, BARK, 2, 5); plank(m, oar, cream, [0, 0, s * 1.5], [0, -0.1, s * 2.7], 0.6, 0.1, [-1, 0, 0]);
    mate(m, frame, 'rower' + s, s > 0 ? 'glider' : 'floater', [-0.75, -0.55, s * 1.75]);
  }
  // Staves in front, and over them the famous coat: roof shingles, tied on with string.
  const hide = joint('hide', body);
  const skin = (a, v, out = 1) => { const x = -2.75 + 5.6 * v, r = 2.95 * sqrt(max(0.02, 1 - (x / 3.35) ** 2)) * out; return [x, r * cos(a), r * 1.06 * sin(a)]; };
  for (let i = 0; i < 18; i++) patch(hide, [wood, 0xb98150, 0xd0a872][i % 3], BARK, 3, 7, (u, v) => { const a = tau * (i + 0.04 + 0.92 * u) / 18; return [skin(a, v, 1.03), 0.55 + 0.45 * sin(PI * u)]; });
  patch(hide, suede, BARK, 20, 4, (u, v) => { const r = 2.2 * v; return [[-2.5 - 0.35 * (1 - v * v), r * cos(u * tau), r * 1.06 * sin(u * tau)], 0.75 + 0.15 * cos(v * 20)]; });
  rod(hide, plum, Array.from({ length: 13 }, (_, i) => [-2.9 + 0.012 * i, -0.9 + 0.045 * i * cos(i * 0.9), 0.045 * i * sin(i * 0.9)]), 0.06, 0.06, HIDE, 16, 4); // a belly button. They looked closely
  for (const v of [0.12, 0.5]) rod(hide, 0x6b5a72, loop(24, (a) => skin(a, v, 1.06)), 0.13, 0.13, HIDE, 32, 5);
  const coat = joint('coat', body);
  for (let row = 0; row < 5; row++) for (let i = 0; i < 13; i++) {
    const a = (i - 6 + 0.5 * (row % 2)) * 0.27, v0 = 0.2 + row * 0.15, r = 1.1 + 0.02 * row, p0 = skin(a * 0.86, v0, r), p1 = skin(a, v0 + 0.05, r), long = 1.5 + 0.2 * ((i * 7 + row * 3) % 4);
    const drop = [p1[0] - 0.25 + row * 0.12, p1[1] - long * (0.35 + 0.65 * abs(sin(a))), p1[2] + Math.sign(a || 1) * long * 0.45 * cos(a) * abs(sin(a))];
    leaf(coat, COAT[(i * 3 + row * 5) % 8], p0, drop, 0.62, [-0.6, cos(a), sin(a)], 0.38);
    if ((i + row) % 3 === 0) rod(coat, flax, [[p0[0] - 0.12, p0[1] - 0.1, p0[2] - 0.12], [p0[0] - 0.25, p0[1] + 0.02, p0[2]], [p0[0] - 0.12, p0[1] - 0.1, p0[2] + 0.12]], 0.045, 0.045, CORD, 3, 4);
  }
  // The belly door, for deliveries.
  const lid = joint('belly', hide, -2.75, -1.55, 0);
  plank(m, lid, 0x6fa7a0, [0, -0.7, -0.45], [0, 0.75, -0.45], 0.85, 0.16); plank(m, lid, 0xd9b27a, [0, -0.75, 0.45], [0, 0.7, 0.45], 0.85, 0.16); plank(m, lid, bark, [-0.12, 0.3, -0.8], [-0.12, 0.3, 0.8], 0.2, 0.1);
}

function headpiece(m, body) {
  const { joint, ball, leaf, rod, patch } = m, head = joint('head', body, ...HEAD);
  const bone = joint('skull', head);
  // Under the face: two hoops and a kitchen chair.
  for (const s of [0.35, 1]) rod(bone, twig, loop(18, (a) => [-0.9 * s + 0.4, 1.75 * cos(a) * (1.15 - 0.2 * s), 1.95 * sin(a) * (1.15 - 0.2 * s)]), 0.13, 0.13, BARK, 24, 5);
  for (const a of [0.4, 1.9, 3.1, 4.4, 5.7]) rod(bone, bark, [[0.4, 1.9 * cos(a), 2.1 * sin(a)], [-0.6, 1.6 * cos(a), 1.75 * sin(a)], [-1.2, 0.5 * cos(a), 0.5 * sin(a)]], 0.1, 0.08, BARK, 6, 5);
  const mask = joint('mask', head);
  ball(mask, suede, [0, 0, 0], [1.75, 2.0, 2.2], 0, 20, BARK, (q) => 0.8 + 0.18 * cos(q.z * 22));
  for (const y of [-1.0, 1.15]) rod(mask, 0x6b5a72, loop(18, (a) => { const r = sqrt(1 - (y / 2.0) ** 2) * 1.03; return [1.75 * r * cos(a), y + 0.03 * sin(3 * a), 2.2 * r * sin(a)]; }), 0.1, 0.1, HIDE, 26, 5);
  // The face, as remembered. Rosy cheeks, a grin with a budget.
  for (const s of sides) {
    ball(mask, 0xe58a7b, [-1.33, -0.42, s * 1.28], [0.12, 0.42, 0.45], s * 0.05, 11, HIDE);
    rod(mask, plum, [[-1.3, 1.95 + 0.1 * s, s * 0.35], [-1.15, 2.2, s * 0.95], [-0.75, 1.95 - 0.1 * s, s * 1.6]], 0.13, 0.08, HIDE, 7, 6);
  }
  const grin = (z) => [-1.71 + 0.2 * z * z, -0.98 + 0.33 * z * z, z];
  patch(mask, plum, HIDE, 14, 3, (u, v) => { const z = (u - 0.5) * 2.5, [x, y] = grin(z), h = 0.46 * sqrt(max(0, 1 - (z / 1.25) ** 2)); return [[x - 0.04, y + 0.2 - h * v, z], 0.7]; });
  for (let i = 0; i < 6; i++) { const z = -0.86 + 0.34 * i, [x, y] = grin(z); plank(m, mask, i === 4 ? honey : 0xfff6df, [x - 0.12, y + 0.2, z], [x - 0.1, y - 0.1 - 0.06 * (i % 2), z], 0.27, 0.08); }
  // Eyes: a dinner plate and the lid of a pot.
  for (const s of sides) {
    const eye = joint('eye' + s, head, -1.2, 1.12, s * 1.12), R = s > 0 ? 0.88 : 0.72;
    rod(eye, 0x9aa0b8, Array.from({ length: 25 }, (_, i) => [0.75 - i * 0.03, 0.16 * cos(i * 0.9), 0.16 * sin(i * 0.9)]), 0.04, 0.04, HIDE, 34, 4);
    ball(eye, s > 0 ? 0xfff3da : 0xc9cfe0, [0, 0, 0], [0.18, R, R], 0, 16, s > 0 ? HIDE : GLASS);
    rod(eye, s > 0 ? 0x5f9be8 : 0x7d84a3, loop(16, (a) => [-0.1, 0.83 * R * cos(a), 0.83 * R * sin(a)]), 0.055, 0.055, HIDE, 20, 4);
    const pupil = joint('pupil' + s, eye, -0.2, 0, 0);
    ball(pupil, 0x794028, [0, 0, 0], [0.07, 0.33, 0.33], 0, 12, HIDE); ball(pupil, ink, [-0.05, 0, 0], [0.07, 0.22, 0.22], 0, 10, GLASS); ball(pupil, 0xffffff, [-0.13, 0.09, 0.07], [0.03, 0.06, 0.06], 0, 6, GLASS);
    rod(pupil, 0x794028, [[-0.04, -0.28, 0.1], [-0.05, -0.62, 0.12]], 0.05, 0.03, HIDE, 2, 4); // the paint ran
    const lid = joint('lid' + s, eye, -0.05, R * 0.95, 0);
    plank(m, lid, s > 0 ? clay : wood, [-0.2, 0.05, -R], [-0.2, -0.08, R], 0.46, 0.14);
    const ear = joint('ear' + s, head, 0.35, 1.3, s * 1.95);
    leaf(ear, clay, [0, 0, 0], [0.3, -3.5, s * 1.25], 1.0, [-1, 0, 0.1 * s], 0.4); leaf(ear, honey, [-0.12, -0.05, 0], [0.05, -2.7, s * 0.95], 0.72, [-1, 0, 0.1 * s], 0.42);
    ball(ear, bark, [0, 0, 0], [0.2, 0.22, 0.22], 0, 8, HIDE);
    const cord = joint('cord' + s, body); rod(cord, flax, [[0, 0, 0], [0, 1, 0]], 0.07, 0.07, CORD, 3, 5);
  }
  // The crown: it has fans up there, so a broom, a carpet beater and a rake.
  [-1, 0, 1].forEach((s) => {
    const c = joint('crest' + s, head, 0.1, 1.85, s * 0.72);
    rod(c, twig, [[0, 0, 0], [0.12, 0.9, s * 0.35], [0, 1.9, s * 0.75]], 0.1, 0.08, BARK, 6, 6);
    const e = [0, 1.9, s * 0.75];
    if (s === 0) { for (const r of [0.72, 0.45]) rod(c, honey, loop(14, (a) => [e[0], e[1] + 0.75 + r * cos(a), e[2] + 0.8 * r * sin(a)]), 0.08, 0.08, CORD, 20, 5); rod(c, honey, [[0, 1.95, 0], [0, 3.35, 0]], 0.06, 0.06, CORD, 2, 4); rod(c, honey, [[0, 2.65, -0.55], [0, 2.65, 0.55]], 0.06, 0.06, CORD, 2, 4); }
    else for (let i = -3; i < 4; i++) { const q = s * 0.35 + i * 0.17, z = [e[0] - 0.05, e[1] + 1.25 * cos(q), e[2] + 1.25 * sin(q)]; if (s < 0) leaf(c, i % 2 ? saffron : 0xf7bd59, e, z, 0.15, [-1, 0, 0]); else rod(c, i % 2 ? 0x9a6a44 : 0xb98150, [e, [z[0], (e[1] + z[1]) / 2, (e[2] + z[2]) / 2 + 0.05], z, [z[0] - 0.3, z[1] - 0.05, z[2]]], 0.065, 0.045, BARK, 5, 4); }
    if (s) rod(c, plum, [[e[0], e[1] - 0.15, e[2] - 0.13], [e[0] - 0.1, e[1], e[2]], [e[0], e[1] - 0.15, e[2] + 0.13]], 0.09, 0.09, CORD, 4, 5);
  });
}

// The nose. Every bucket hangs in the one before, and the last one is somebody's gramophone.
function trunk(m, head) {
  const { joint, ball, patch, rod } = m;
  let parent = joint('nose', head, -1.3, -0.55, 0);
  ball(parent, clay, [0.1, 0, 0], [0.6, 0.95, 0.95], 0, 14, HIDE);
  for (let i = 0; i < RINGS; i++) {
    const n = joint('ring' + i, parent, i ? -LINK : -0.2, 0, 0), r = 0.86 - 0.055 * i, c = [0x345264, saffron, wine][i % 3];
    patch(n, c, i % 3 ? WOOL : HIDE, 16, 5, (u, v) => { const q = r * (1.06 - 0.12 * v + 0.1 * sin(PI * v)); return [[0.12 - (LINK + 0.16) * v, q * cos(u * tau), q * sin(u * tau)], 0.55 + 0.45 * sin(PI * v)]; });
    rod(n, 0xf8bc61, loop(16, (a) => [0.06, r * 1.08 * cos(a), r * 1.08 * sin(a)]), 0.085, 0.085, HIDE, 22, 5);
    if (i % 2) for (const s of sides) ball(n, 0xf8bc61, [-LINK * 0.5, r * 0.75, s * r * 0.72], [0.09, 0.1, 0.1], 0, 6, GLASS);
    else if (i < 5) { // Painted windows. One of them is real.
      ball(n, lampOf(i), [-LINK * 0.45, r * 0.55, r * 0.78], [0.24, 0.2, 0.2], 0, 9, GLASS); ball(n, lampOf(i), [-LINK * 0.45, r * 0.55, -r * 0.78], [0.24, 0.2, 0.2], 0, 9, GLASS);
    }
    parent = n;
  }
  const bell = joint('bell', parent, -LINK, 0, 0);
  patch(bell, 0x7a2f38, HIDE, 20, 7, (u, v) => { const r = 0.5 + 0.95 * v ** 2.6 + 0.05 * cos(u * tau * 8) * v; return [[0.05 - 1.05 * v, r * cos(u * tau), r * sin(u * tau)], 0.6 + 0.5 * v]; });
  rod(bell, honey, loop(24, (a) => { const r = 1.45 + 0.05 * cos(a * 8); return [-1.0, r * cos(a), r * sin(a)]; }), 0.13, 0.13, HIDE, 32, 6);
  // A lump of borrowed goop, not a lamp: several swellings that turn over each other, with lighter ones on top.
  const charge = joint('charge', bell, -0.75, 0, 0);
  ball(charge, 0xb8690f, [0.12, 0, 0], [0.5, 0.6, 0.6], 0, 12, GLASS);
  for (let i = 0; i < 5; i++) { const a = tau * i / 5; ball(charge, i % 2 ? 0xd98a16 : 0xc87812, [-0.12 - 0.1 * (i % 3), 0.32 * cos(a), 0.32 * sin(a)], [0.3 + 0.05 * (i % 2), 0.3, 0.27], 0, 9, GLASS); }
  for (const [y, z, r] of [[0.2, -0.12, 0.09], [-0.18, 0.2, 0.12], [0.03, 0.34, 0.07]]) ball(charge, 0xffdc7a, [-0.5, y, z], [r, r, r], 0, 6, GLASS);
  hole(m, bell, [-0.25, 0, 0], 0.72);
}
const lampOf = (i) => [0xffd98a, 0, 0x8fb7d9, 0, 0xd98a8f][i];

export function buildDouble(m) {
  const { joint, ball, rod, patch } = m, body = joint('body', undefined, 0, FLOOR + MIDDLE, 0);
  barrel(m, body); headpiece(m, body); trunk(m, m.joint('noseroot', body, ...HEAD));
  // Clogs with spoons for claws, on bed posts.
  for (const x of sides) for (const s of sides) {
    const id = (x > 0 ? 'b' : 'f') + (s > 0 ? 'r' : 'l'), at = [x * 1.75 - 0.2, FLOOR, s * 1.95];
    const leg = joint('leg' + id, undefined, ...at), foot = joint('foot' + id, undefined, ...at);
    rod(leg, wood, [[0, 0, 0], [0, 0.25, 0], [0, 0.4, 0], [0, 0.7, 0], [0, 1, 0]], 0.42, 0.36, BARK, 8, 9); for (const y of [0.3, 0.75]) rod(leg, honey, loop(10, (a) => [0.46 * cos(a), y, 0.46 * sin(a)]), 0.09, 0.09, HIDE, 14, 4);
    ball(foot, clay, [-0.1, 0.45, 0], [1.0, 0.48, 0.85], 0, 13, BARK);
    for (let k = -1; k < 2; k++) { ball(foot, suede, [-0.9, 0.34, k * 0.52], [0.42, 0.34, 0.3], 0, 9, HIDE); ball(foot, 0xd5d9e6, [-1.32, 0.24, k * 0.55], [0.32, 0.1, 0.17], 0.25, 8, GLASS); }
  }
  // Management, and two who pull the ears.
  mate(m, body, 'chief', 'captain', [0.6, 3.05, 0]);
  const horn = joint('megaphone', body, -0.2, 4.0, 0);
  patch(horn, honey, HIDE, 12, 3, (u, v) => { const r = 0.12 + 0.4 * v; return [[-0.95 * v, r * cos(u * tau), r * sin(u * tau)], 0.7 + 0.3 * v]; });
  for (const s of sides) mate(m, body, 'puller' + s, s > 0 ? 'floater' : 'glider', [1.0, 2.55, s * 1.75]);
  mate(m, body, 'peek', 'floater', [-1.9, -2.0, 0]);
  // Weak spots: a brass porthole with a lamp behind it. Placed where the rules want them.
  for (let i = 0; i < PORTS; i++) {
    const b = joint('port' + i, body, -2.7, 0.6 - i * 0.2, (i - 2) * 1.0);
    hoop(m, b, 0xf8bc61, [0, 0, 0], 0.9, 0.16); hole(m, b, [0, 0, 0], 0.88);
    ball(joint('lamp' + i, b, -0.1, 0, 0), AMBER, [0, 0, 0], [0.4, 0.66, 0.66], 0, 14, GLASS);
    const shutter = joint('shutter' + i, b, -0.12, 0.92, 0);
    for (const s of sides) plank(m, shutter, s > 0 ? wood : 0xb98150, [-0.04, 0.05, s * 0.42], [-0.04, -1.85, s * 0.42], 0.82, 0.14);
    plank(m, shutter, bark, [-0.14, -0.9, -0.75], [-0.14, -0.8, 0.75], 0.22, 0.1);
    const nailed = joint('nailed' + i, b, -0.2, 0, 0);
    plank(m, nailed, 0x6b4636, [0, -0.9, -0.75], [0, 0.9, 0.75], 0.34, 0.12); plank(m, nailed, 0x55382f, [-0.1, 0.8, -0.85], [-0.1, -0.8, 0.8], 0.32, 0.12);
  }
  const cake = joint('cake');
  ball(cake, 0xfaf4ff, [0, 0, 0], [1.25, 0.1, 1.25], 0, 16, GLASS);
  for (const [y, r, c] of [[0.1, 0.95, 0xf4d6a0], [0.55, 0.72, 0xf2b6c4]]) patch(cake, c, WOOL, 18, 5, (u, v) => { const k = [0, 1, 1.03, 1, 0.5, 0][Math.round(v * 5)], h = [0, 0, 0.2, 0.45, 0.47, 0.47][Math.round(v * 5)]; return [[r * k * cos(u * tau), y + h, r * k * sin(u * tau)], 0.85 + 0.2 * v]; });
  for (let i = 0; i < 9; i++) { const a = tau * i / 9; ball(cake, 0xfff6fb, [0.86 * cos(a), 0.58, 0.86 * sin(a)], [0.17, 0.13, 0.17], 0, 7, WOOL); }
  rod(cake, 0x8fb7d9, [[0, 1.0, 0], [0, 1.55, 0]], 0.07, 0.07, CORD, 2, 5); ball(joint('flame', cake, 0, 1.72, 0), AMBER, [0, 0, 0], [0.09, 0.17, 0.09], 0, 8, GLASS);
}

const V = () => new Vector3();
export function double({ kind }) {
  const rig = bossRig(kind, buildDouble), { parts: p, tone, root } = rig, mind = memory(), flop = spring(), at = V(), a = V(), b = V();
  const show = (name, size) => p[name].scale.setScalar(max(0.0001, size));
  root.scale.multiplyScalar(BIG);
  let hic = 0, had = 0;
  let loose = 0, bare = -1, first = true; // bare: seconds since the hide came off
  return {
    ...rig,
    pose(e, time) {
      const t = time + e.seed, now = e.phase || 1, parts = e.parts ?? [], down = e.down ?? -1, going = down >= 0, w = e.s === 'tell' ? max(0, e.wind) : 0, kick = clamp(-(e.timer ?? 0) * 2.5), hit = e.flash;
      const walking = e.s === 'in' && e.v.lengthSq() > 0.05 && !going, step = walking ? t * 3.2 : 0, suck = e.inhale ?? 0, naked = now >= 3 || going, off = naked ? (bare < 0 ? 9 : bare) : 0;
      const kneel = stage(down, 0.25, 0.6), fold = stage(down, 0.75, 1.35), rest = MIDDLE - 1.55 * kneel - 1.9 * fold;
      const shiver = going && down < 0.4 ? 0.06 * sin(t * 60) : 0, bob = walking ? 0.16 * abs(sin(step)) : 0.06 * sin(t * 2.2);
      p.body.position.set(0.35 * kick - 0.25 * w + shiver, FLOOR + rest + bob, walking ? 0.25 * sin(step) : 0);
      p.body.rotation.set((walking ? 0.09 * sin(step) : 0.025 * sin(t * 1.7)) + 0.1 * hit * sin(t * 50) + 0.35 * sin(PI * clamp((down - 0.3) / 0.5)) * (going ? 1 : 0), 0.04 * sin(t * 0.9), -0.08 * w + 0.16 * kick);
      p.body.scale.set(1 + 0.12 * fold, 1 - 0.5 * fold, 1 + 0.22 * fold);
      // The last breath goes in and in. The frame creaks, bulges, and every hiccup runs through all of it.
      const full = e.final && !going ? clamp((e.breath ?? 0) / 7) * suck : 0, creak = full * (0.5 + 0.5 * sin(t * (9 + 26 * full)));
      if (full || hic) {
        const s = p.body.scale; s.y *= 1 + 0.2 * full + 0.03 * creak - 0.16 * hic; s.x *= 1 + 0.1 * full + 0.1 * hic; s.z *= 1 + 0.3 * full + 0.05 * creak + 0.1 * hic;
        p.body.position.y += 0.7 * full + 1.1 * hic; p.body.rotation.z += 0.12 * full; p.body.rotation.x += 0.02 * full * sin(t * 43);
      }
      p.body.updateMatrix(); const local = p.body.matrix.clone().invert();
      for (const x of sides) for (const s of sides) {
        const id = (x > 0 ? 'b' : 'f') + (s > 0 ? 'r' : 'l'), c = step + (x * s > 0 ? 0 : PI), lift = walking ? 0.75 * max(0, sin(c)) : 0, foot = p['foot' + id], leg = p['leg' + id], splay = kneel * 0.9;
        foot.position.set(x * 1.75 - 0.2 + (walking ? 0.55 * cos(c) : 0) + x * splay * 0.6, FLOOR + lift, s * (1.95 + splay)); foot.rotation.set(0, -s * 0.12, -0.25 * lift);
        const hip = a.set(x * 1.5, -1.6, s * 1.6).applyMatrix4(p.body.matrix), base = b.copy(foot.position); base.y += 0.6; if (hip.y < base.y + 0.3) hip.y = base.y + 0.3;
        stretch(leg, base, hip);
      }
      // The hide goes in one piece, like a coat off a hook.
      for (const [name, late, dx] of [['coat', 0, 2.5], ['hide', 0.18, 1.5], ['mask', 0.4, -2.6]]) {
        const u = clamp((off - late) / 0.8), part = p[name];
        part.position.set(dx * u, 1.6 * sin(PI * u) - 5.5 * u * u, 0.8 * sin(u * 6)); part.rotation.set(u * 1.2, 0, (dx > 0 ? -1.3 : 1.9) * u); show(name, naked ? 1 - stage(off, late + 0.45, late + 0.85) : 1);
      }
      const gap = now === 2 && !going; // boards are missing
      p.belly.rotation.z = gap ? -1.9 + 0.2 * sin(t * 4) : 0; p.belly.position.y = -1.55 + (gap ? -0.2 : 0);
      p.coat.rotation.x += 0.03 * sin(t * 2.1);

      const roll = stage(down, 1.2, 1.9), nod = walking ? 0.07 * sin(step * 2) : 0.05 * sin(t * 1.9);
      p.head.position.set(HEAD[0] - 1.6 * roll - 0.2 * w + 0.3 * kick, HEAD[1] + (naked && !going ? 0.12 * sin(t * 9) * 0.4 : 0) - 1.2 * fold, 1.8 * roll);
      p.head.rotation.set((loose * 0.3 + 0.06 * sin(t * 1.3)) * (1 - roll) + 2.7 * roll, 0.12 * sin(t * 0.8) * (1 - w), nod - 0.2 - 0.12 * w + 0.25 * kick - 0.25 * hit); p.head.scale.setScalar(1.18);
      p.noseroot.position.copy(p.head.position); p.noseroot.rotation.copy(p.head.rotation); p.noseroot.scale.setScalar(1.12); if (going) p.noseroot.rotation.x *= 1 - roll;
      for (const s of sides) {
        const hang = now >= 2 && s > 0 ? 1 : 0, spin = suck || hit > 0.3 || going ? t * 11 * s : 0;
        p['eye' + s].position.set(-1.2 - 0.6 * hang - 0.35 * (naked ? 1 : 0), 1.12 - (hang ? 0.75 + 0.15 * sin(t * 5) : 0) + 0.12 * loose, s * (1.12 + 0.35 * hang)); p['eye' + s].rotation.set(0, 0, hang ? 0.5 + 0.2 * sin(t * 4.1) : 0);
        p['pupil' + s].position.set(-0.2, 0.22 * (spin ? cos(spin) : 0.6 * sin(t * 0.9) * (1 - w)), 0.2 * (spin ? sin(spin) : sin(t * 1.1 + s * 0.6) * (1 - w) - 0.7 * s * w));
        p['lid' + s].rotation.x = s * (0.12 + 0.22 * w); p['lid' + s].position.y = (s > 0 ? 0.84 : 0.69) - 0.42 * w - 0.9 * max(0, cos(t * 1.4 + s * 0.1)) ** 60; show('lid' + s, going || hang ? 0 : 1);
        const tug = 0.5 + 0.5 * sin(t * 3 + s), ear = p['ear' + s];
        ear.rotation.set(-s * (0.1 + 0.75 * tug * (walking ? 1 : 0.5) + 0.5 * w + 0.6 * loose), 0, 0.1 * sin(t * 2.4 + s) + 0.35 * loose + (going ? 0.8 * kneel : 0) + 0.7 * full * (1 + 0.15 * sin(t * 37 + s)));
        play(p, 'puller' + s, t, going ? (down < 1.4 ? 'panic' : 'sulk') : hit > 0.2 ? 'panic' : 'pull', s, 1.05);
        a.set(0.1, -1.9, s * 0.7).applyEuler(ear.rotation).add(ear.position).multiplyScalar(1.18).applyEuler(p.head.rotation).add(p.head.position);
        stretch(p['cord' + s], b.set(0.75, 2.95 + 0.25 * tug, s * 1.85), a); if (going && down > 1) show('cord' + s, 0);
      }
      for (const k of [-1, 0, 1]) { p['crest' + k].rotation.set(0.1 * k + 0.12 * sin(t * 2 + k * 2), 0, 0.12 * sin(t * 2.6 + k) + 0.6 * loose - 0.3 * w); p['crest' + k].rotation.z += 0.9 * full; show('crest' + k, now >= 2 && k === 0 ? 0 : 1); }

      // Rears up to blow, droops when it is tired, and never quite points where they want.
      const raise = 0.55 * w + 0.25 * suck - 0.45 * kick, rings = going ? 1 - stage(down, 0.9, 1.5) : 1;
      p.nose.rotation.z = 0.34 - 0.55 * raise;
      for (let i = 0; i < RINGS; i++) {
        const n = p['ring' + i], wave = sin(t * 2.4 - i * 0.55);
        n.rotation.set(0, (0.05 + 0.03 * (naked ? 1 : 0)) * sin(t * 1.5 - i * 0.6) * (1 - w), (i < 3 ? 0.2 : -0.24) * (1 - 0.7 * raise) + 0.05 * wave * (1 - w) + 0.1 * loose * (i % 2 ? 1 : -1) - (going ? -0.16 * fold : 0));
        const lump = w ? max(0, 1 - abs(w * (RINGS + 1) - i) * 0.6) : suck ? max(0, sin(t * 14 + i * 0.9)) * 0.6 : 0;
        n.scale.setScalar(1); n.scale.y = n.scale.z = (1 + 0.16 * lump) / (i ? 1 : 1); if (i) { const before = p['ring' + (i - 1)].scale.y; n.scale.y /= before; n.scale.z /= before; }
        n.position.x = i ? -LINK * (1 + 0.1 * kick - 0.13 * w) * (0.45 + 0.55 * rings) : -0.2;
        tone('ring' + i, 0.3 * lump + 0.5 * full * max(0, sin(t * 16 + i * 0.9)));
      }
      p.bell.scale.setScalar(1 + 0.22 * w + 0.05 * w * sin(t * 45) + (0.15 + 0.1 * full) * suck * sin(t * 30) + 0.35 * full - 0.3 * hic);
      show('charge', w ? 0.35 + 0.95 * w : 0); p.charge.rotation.x = t * 2.2; p.charge.scale.x *= 1 + 0.2 * sin(t * 13) * w; tone('charge', 0.06 + 0.16 * w + 0.08 * sin(t * 25)); tone('bell', 0.4 * w);

      // Inside.
      const speed = naked && !going ? 6.5 + 7 * full : 3, seen = now >= 2 || going;
      show('wheel', seen ? 1 : 0); p.wheel.rotation.x = -t * speed * 0.55 * (going ? 1 - fold : 1);
      show('runner', seen && !going ? 0.92 : 0);
      const c = t * speed; p.runner.rotation.y = -PI / 2 * 0; p.runner.position.y = -0.95 + 0.08 * abs(sin(c));
      for (const s of sides) { const q = c + (s > 0 ? PI : 0); stand(p, 'runner', s, -0.45 * cos(q), -0.92 + 0.35 * max(0, sin(q))); reach(p, 'runner', s, 1.1 - 0.9 * cos(q), 0.2, -0.9); p['runnereyes' + s].scale.y = 1.3; }
      p.runnerhead.rotation.z = -0.15 + 0.1 * sin(c * 2); p.runnermouth.scale.y = 2 + sin(c);
      for (const s of sides) {
        p['cog' + s].rotation.x = s * t * (s > 0 ? 1.6 : 2.2) * speed * 0.35; show('cog' + s, seen ? 1 : 0);
        show('oar' + s, naked && !going ? 1 : 0); p['oar' + s].rotation.set(s * 0.35 * sin(t * 4.4), 0.55 * cos(t * 4.4), 0);
        play(p, 'rower' + s, t, going ? 'sulk' : full > 0.4 || hic > 0.2 ? 'panic' : 'pull', s * 2, naked ? 1.05 : 0.0001);
      }
      play(p, 'chief', t, going ? (down < 1.5 ? 'panic' : 'sulk') : hit > 0.3 || full > 0.4 ? 'panic' : w ? 'point' : now === 3 ? 'argue' : 'cheer', 0, 1.25);
      p.megaphone.position.set(-0.35, 4.1 + 0.1 * sin(t * 7), 0.1); p.megaphone.rotation.set(0, 0.2 * sin(t), -0.15 + 0.12 * sin(t * 9)); show('megaphone', going ? 0 : 1);
      play(p, 'peek', t, 'duck', 1, gap ? 1.1 : 0.0001); p.peek.position.set(-2.1, -2.15 + 0.35 * max(0, sin(t * 1.3)), 0);

      for (let i = 0; i < PORTS; i++) {
        const part = parts[i], port = p['port' + i];
        if (!part || !part.p || going) { port.scale.setScalar(0.0001); continue; }
        const m = mind.of(part), nose = /nose|snout|tip|bell/i.test(String(part.id));
        inside(root, part.p, at); port.position.copy(at.applyMatrix4(local)); port.scale.setScalar(nose ? 0.0001 : part.r / root.scale.x / 0.92);
        const open = part.dead ? 0 : m.open;
        p['shutter' + i].rotation.z = -2.2 * open; show('shutter' + i, part.dead ? 0 : 1); show('nailed' + i, part.dead ? 1 : 0);
        show('lamp' + i, part.dead ? 0 : 0.35 + 0.75 * open + 0.08 * open * sin(t * 16)); tone('lamp' + i, open * (0.9 + 0.7 * sin(t * 12) ** 2), 0, m.snap); tone('port' + i, open * 0.3, part.dead ? 0.8 : 0, m.snap * 0.6);
      }
      // What they were guarding all along.
      const serve = going ? stage(down, 2.0, 2.45) : 0; show('cake', serve * 1.15);
      p.cake.position.set(-1.2, FLOOR + 2.2 + 1.9 * serve + 0.12 * sin(t * 3), -0.3); p.cake.rotation.y = t * 0.7; tone('flame', 1.1 + 0.4 * sin(t * 23));
    },
    tick(dt, e) {
      mind.tick(dt, e.parts ?? []);
      const many = e.hiccups ?? 0; hic = many > had ? 1 : hic > 0.02 ? hic * Math.exp(-4.5 * dt) : 0; had = many;
      loose = flop(dt, e.flash > 0.4 ? 0.8 : 0);
      // Whoever is first met without its hide lost it long ago.
      if ((e.phase || 1) < 3 && !(e.down >= 0)) bare = -1; else bare = bare < 0 ? (first ? 9 : 0) : bare + dt;
      first = false;
    },
  };
}
