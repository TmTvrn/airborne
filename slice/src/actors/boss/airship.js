// The Good Ship Enough. A village that had enough, seven balloons with painted opinions and a hull woven out of everybody's fence.
//   phase 1  the balloons are the weak part, the laundry is still on the line
//   phase 2  low and lopsided, propellers cranked by hand, hatches flap open and brass horns look out
//   phase 3  half the village is overboard, the mayor's inflated long johns hold up the rest
//   down     long johns whistle off, the hull hangs in the air for one look at you, drops, bounces, falls open
import { Vector3 } from 'three';
import { clamp } from '../../core/math.js';
import { bossRig, inside, memory, stage, stretch, thump } from './rig.js';
import { balloon, bark, CORD, cream, flax, GLASS, HIDE, hole, honey, hoop, hut, LEAF, loop, mate, plank, plum, play, rag, sides, tau, twig, BARK, WING, WOOL } from './craft.js';
import { AMBER } from '../../core/config.js';

const { sin, cos, abs, max, min, PI, sqrt } = Math;
const DYES = [0xd98a8f, 0x8fb7d9, 0xe07a4f, 0xd9a441, 0x9fb26a, 0x6fb5ad, 0xc98ab8];
const ROOFS = [[0x9aa84a, 0x5d7a35], [0xc96f45, 0x8f3f35], [0x6fa7a0, 0x376a6d]];
const HALF = 6.1, MOST = 5; // half the length of the hull · hatches we have carpentry for
const DECK = 1.05;
export const ANCHORS = [[-4.6, 5.3], [0, 5.0], [4.6, 5.3], [-6.4, 8.9], [-2.2, 9.3], [2.2, 9.1], [6.5, 8.7]]; // z, y of the balloons when nobody says otherwise
const hatchAt = (i, n) => [-2.25, -0.75, (i - (n - 1) / 2) * min(2.9, 9 / n)];
const FURNITURE = ['chair', 'tub', 'clock'];

// Where the skin of the hull is: a = round the rim, v = 0 keel .. 1 deck.
const skin = (a, v, out = 1) => {
  const w = sin(PI * (0.17 + 0.33 * v)) ** 1.1 * out, end = 1 + 0.06 * cos(2 * a);
  return [2.5 * w * cos(a), -2.6 + 3.7 * v + 0.75 * abs(sin(a)) ** 5 * v, HALF * end * w * sin(a)];
};

function hull(m, b) {
  const { patch, rod, ball, leaf } = m;
  patch(b, 0x4a2a26, HIDE, 36, 7, (u, v) => [skin(u * tau, v, 0.955), 0.35 + 0.3 * v]);
  patch(b, 0x8a5a3a, BARK, 20, 4, (u, v) => { const [x, , z] = skin(u * tau, 1, 0.97 * v); return [[x, DECK - 0.12 + 0.02 * sin(z * 9), z], 0.85]; });
  // Woven for real: every row goes over one upright and under the next.
  const rows = 13, posts = 30;
  for (let k = 0; k < rows; k++) {
    const v = 0.03 + 0.93 * k / (rows - 1);
    rod(b, [twig, 0xb98150, bark, 0xc79a63][k % 4], loop(45, (a) => skin(a, v, 1 + 0.018 * cos(a * posts / 2 + PI * k))), 0.135, 0.135, BARK, 45, 4);
  }
  for (let i = 0; i < posts; i++) rod(b, i % 3 ? bark : 0x7a4b30, [0, 0.35, 0.7, 1].map((v) => skin(tau * (i + 0.5) / posts, v, 1.012)), 0.07, 0.06, BARK, 5, 3);
  for (const y of [0, 0.22]) rod(b, y ? flax : twig, loop(40, (a) => { const p = skin(a, 1, 1.03); return [p[0], p[1] + y, p[2]]; }), y ? 0.09 : 0.2, y ? 0.09 : 0.2, y ? CORD : BARK, 40, 6);
  for (let i = 0; i < 26; i++) { const a = tau * i / 26, p = skin(a, 1, 1.04); rod(b, flax, [[p[0], p[1] - 0.25, p[2]], [p[0] * 1.08, p[1] + 0.05, p[2] * 1.02], [p[0], p[1] + 0.32, p[2]]], 0.045, 0.045, CORD, 3, 3); }
  // Fences, doors and one bed frame nailed over the leaks.
  for (const [z, y, tilt, c] of [[-4.6, -0.3, 0.3, 0xb7654b], [-3.1, -1.6, -0.2, 0x6fa7a0], [4.7, -0.5, -0.35, 0xd9a441], [3.2, -1.7, 0.25, 0xc9b28a], [0.2, -2.0, 0.1, 0xb7654b]]) {
    const x = -sqrt(max(0.05, 1 - (z / 6.4) ** 2)) * 2.52 * (y < -1 ? 0.8 : 1) - 0.1;
    plank(m, b, c, [x, y - tilt, z - 0.8], [x, y + tilt, z + 0.8], 0.42, 0.14);
    for (const s of sides) ball(b, honey, [x - 0.1, y + tilt * s * 0.8, z + s * 0.62], [0.05, 0.07, 0.07], 0, 5, GLASS);
  }
  // The figurehead at the bow (it is at the side, nobody asked a shipwright): a portrait of the guest, nose tied into a knot.
  const bow = m.joint('bow', b, 0, 0.6, -HALF - 0.3);
  plank(m, bow, 0xc79a63, [0, -1.1, -0.35], [0, 1.1, -0.35], 1.9, 0.22);
  ball(bow, 0xcf9263, [-0.2, 0.25, -0.35], [0.16, 0.62, 0.66], 0, 12, HIDE);
  for (const s of sides) { ball(bow, cream, [-0.36, 0.5, -0.35 + s * 0.3], [0.08, 0.2, 0.2], 0, 8, HIDE); rod(bow, plum, [[-0.45, 0.4, -0.35 + s * 0.2], [-0.45, 0.6, -0.35 + s * 0.4]], 0.04, 0.04, HIDE, 1, 4); rod(bow, plum, [[-0.45, 0.6, -0.35 + s * 0.2], [-0.45, 0.4, -0.35 + s * 0.4]], 0.04, 0.04, HIDE, 1, 4); }
  rod(bow, 0x8b4a57, [[-0.3, 0.15, -0.35], [-0.6, -0.3, -0.3], [-0.55, -0.7, -0.6], [-0.75, -0.55, -0.1], [-0.6, -0.35, -0.55], [-0.6, -0.9, -0.2]], 0.15, 0.2, CORD, 18, 7);
  leaf(bow, honey, [0, 0.9, -0.35], [-0.1, 1.7, -0.7], 0.2, [-1, 0, 0]); leaf(bow, honey, [0, 0.9, -0.35], [-0.1, 1.75, 0], 0.2, [-1, 0, 0]);
}

function hatch(m, body, i) {
  const { joint, rod, ball, patch } = m, at = hatchAt(i, MOST);
  const b = joint('hatch' + i, body, ...at);
  hole(m, b, [-0.1, 0, 0], 1.02, 0.95);
  hoop(m, b, honey, [-0.18, 0, 0], 1.04, 0.15, 0.95);
  for (let k = 0; k < 8; k++) { const a = tau * k / 8; ball(b, flax, [-0.3, 0.99 * cos(a), 1.04 * sin(a)], [0.08, 0.1, 0.1], 0, 5, HIDE); }
  mate(m, b, 'gunner' + i, i % 2 ? 'glider' : 'floater', [0.35, -0.5, 0.42]);
  // A brass flower with too much powder in it. The bulb inside is the thing to hit.
  const gun = joint('gun' + i, b, 0, -0.1, 0);
  patch(gun, 0xe2a63c, HIDE, 14, 7, (u, v) => { const r = 0.27 + 0.62 * v ** 4 + 0.05 * sin(v * 25); return [[0.5 - 1.75 * v, r * cos(u * tau), r * sin(u * tau)], 0.7 + 0.4 * v]; });
  for (const x of [0.1, -0.5]) hoop(m, gun, 0x8f4a33, [x, 0, 0], 0.31, 0.06);
  const bulb = joint('bulb' + i, gun, -1.12, 0, 0);
  ball(bulb, AMBER, [0, 0, 0], [0.42, 0.56, 0.56], 0, 10, GLASS);
  // The flap hangs on two leather hinges and has a silly little handle.
  const door = joint('door' + i, b, -0.25, 0.98, 0);
  for (let k = -2; k < 3; k++) plank(m, door, [0xb7654b, 0xd9b27a, 0xb7654b, 0xc98457, 0xd9b27a][k + 2], [-0.06, 0.08, k * 0.4], [-0.06, -2.02 + 0.14 * k * k, k * 0.4], 0.4, 0.15);
  for (const y of [-0.5, -1.35]) plank(m, door, bark, [-0.18, y, -0.9], [-0.18, y + 0.1, 0.9], 0.24, 0.1);
  for (const s of sides) ball(door, 0x4a2a26, [-0.05, 0.04, s * 0.55], [0.13, 0.17, 0.2], 0, 7, HIDE);
  rod(door, flax, [[-0.26, -1.6, -0.14], [-0.44, -1.7, 0], [-0.26, -1.6, 0.14]], 0.05, 0.05, CORD, 5, 5);
  // Afterwards: two crossed planks, a burnt flower, a very small white flag.
  const wreck = joint('wreck' + i, b, -0.28, 0, 0);
  plank(m, wreck, 0x6b4636, [0, -0.95, -0.8], [0, 0.9, 0.85], 0.36, 0.14);
  plank(m, wreck, 0x55382f, [-0.1, 0.8, -0.95], [-0.1, -0.85, 0.7], 0.34, 0.14);
  const flag = joint('flag' + i, wreck, -0.2, -0.1, 0.5);
  rod(flag, twig, [[0, 0, 0], [-0.7, 0.7, 0], [-1.15, 1.35, 0]], 0.05, 0.035, BARK, 3, 5);
  patch(flag, 0xfff8e6, WING, 6, 4, (u, v) => [[-1.12 + 0.3 * v, 1.3 - 0.62 * v + 0.05 * sin(u * 7), u * 0.95], 0.95]);
}

function furniture(m, hand, what) {
  const { ball, patch, rod } = m;
  if (what === 'chair') {
    plank(m, hand, 0xb7654b, [0, 0, -0.45], [0, 0, 0.45], 0.8, 0.16, [0, 1, 0]);
    for (const s of sides) { plank(m, hand, honey, [0.36, 0, s * 0.38], [0.5, 1.2, s * 0.38], 0.15, 0.13); for (const x of sides) rod(hand, bark, [[x * 0.32, 0, s * 0.36], [x * 0.4, -0.7, s * 0.42]], 0.07, 0.05, BARK, 1, 5); }
    for (const y of [0.5, 0.95]) plank(m, hand, honey, [0.42 + 0.06 * y, y, -0.45], [0.42 + 0.06 * y, y, 0.45], 0.24, 0.1);
  } else if (what === 'tub') {
    patch(hand, 0xf1e6d0, HIDE, 18, 6, (u, v) => { const r = 0.2 + 0.62 * v ** 0.5; return [[r * cos(u * tau) * 0.8, 0.75 * v - 0.2, 1.25 * r * sin(u * tau)], 0.6 + 0.45 * v]; });
    rod(hand, honey, loop(16, (a) => [0.67 * cos(a), 0.56, 1.03 * sin(a)]), 0.07, 0.07, HIDE, 22, 5);
    for (const [x, z, r] of [[0, 0, 0.3], [-0.25, 0.4, 0.24], [0.2, -0.45, 0.27], [-0.2, -0.2, 0.2]]) ball(hand, 0xfafcff, [x, 0.6, z], [r, r, r], 0, 8, GLASS);
    for (const s of sides) for (const x of sides) ball(hand, honey, [x * 0.35, -0.3, s * 0.45], [0.1, 0.16, 0.1], 0, 6, HIDE);
  } else {
    plank(m, hand, 0x7c4a3a, [0, -0.7, 0], [0, 1.1, 0], 0.8, 0.5);
    ball(hand, cream, [-0.27, 0.65, 0], [0.08, 0.32, 0.32], 0, 14, HIDE);
    rod(hand, plum, [[-0.37, 0.65, 0], [-0.37, 0.88, 0.02]], 0.03, 0.03, HIDE, 1, 4); rod(hand, plum, [[-0.37, 0.65, 0], [-0.37, 0.6, 0.2]], 0.03, 0.03, HIDE, 1, 4);
    rod(hand, honey, [[-0.28, 0.1, 0], [-0.3, -0.35, 0.05]], 0.025, 0.025, CORD, 1, 4); ball(hand, honey, [-0.3, -0.4, 0.05], [0.05, 0.14, 0.14], 0, 8, GLASS);
    m.leaf(hand, 0x7c4a3a, [0, 1.05, -0.5], [0, 1.5, 0], 0.28, [0, 1, -0.8]); m.leaf(hand, 0x7c4a3a, [0, 1.05, 0.5], [0, 1.5, 0], 0.28, [0, 1, 0.8]);
  }
}

// One pair of long johns, sewn at legs' length for the mayor, who is not small. Origin at the waistband, legs up.
function longjohns(m, b) {
  const { patch, rod, ball } = m, stripes = 9;
  for (let k = 0; k < stripes; k++) patch(b, k % 2 ? 0xd4596a : 0xfdf0dc, WOOL, 20, 2, (u, v) => {
    const y = (k + v) / stripes, a = u * tau;
    return [[1.35 * (0.62 + 0.55 * sin(PI * min(1, 0.12 + 0.72 * y))) * cos(a), 2.7 * y, 2.3 * (0.62 + 0.5 * sin(PI * min(1, 0.1 + 0.75 * y))) * sin(a)], 0.7 + 0.35 * sin(PI * v)];
  });
  ball(b, 0xfdf0dc, [0, 2.75, 0], [1.25, 0.5, 2.1], 0, 14, WOOL);
  for (const s of sides) {
    const leg = m.joint('trouser' + s, b, 0, 2.45, s * 1.15), knee = m.joint('knee' + s, leg, 0, 2.1, 0);
    const tube = (j, from, r0, r1) => { for (let k = 0; k < 6; k++) patch(j, (k + from) % 2 ? 0xd4596a : 0xfdf0dc, WOOL, 14, 2, (u, v) => { const y = (k + v) / 6, r = (r0 + (r1 - r0) * y) * (1 + 0.05 * sin(PI * v)); return [[r * cos(u * tau), y * 2.15, r * sin(u * tau)], 0.7 + 0.35 * sin(PI * v)]; }); };
    tube(leg, 1, 0.98, 0.8); tube(knee, 1, 0.8, 0.58);
    ball(leg, 0xd4596a, [0, 2.1, 0], [0.8, 0.5, 0.8], 0, 12, WOOL);
    ball(knee, 0xfdf0dc, [0, 2.2, 0], [0.62, 0.4, 0.62], 0, 12, WOOL);
  }
  // The buttoned flap at the back is at the front. They were in a hurry.
  patch(b, 0xfdf0dc, WOOL, 8, 5, (u, v) => { const z = (u - 0.5) * 2; return [[-1.62 + 0.3 * z * z, 0.35 + 1.35 * v, z], 1.02]; });
  for (const s of sides) ball(b, honey, [-1.45, 1.55, s * 0.78], [0.09, 0.16, 0.16], 0, 8, GLASS);
  ball(b, honey, [-1.75, 1.6, 0], [0.09, 0.16, 0.16], 0, 8, GLASS);
}

export function buildAirship(m) {
  const { joint, rod, ball, leaf, patch } = m;
  const body = joint('body');
  hull(m, body);
  for (let i = 0; i < MOST; i++) hatch(m, body, i);
  // The village. The middle one is the pub.
  const homes = [[-3.4, 0.95, 1.15], [0.3, 1.2, 1.5], [3.7, 0.9, 1.05]].map(([z, r, tall], i) => { const h = joint('hut' + i, body, 0.45, DECK - 0.1, z); hut(m, h, [0xe8d2a6, 0xd9b27a, 0xe5c6b0][i], ROOFS[i], r, tall); return h; });
  const sign = joint('sign', homes[1], -1.3, 1.15, 1.1);
  plank(m, sign, honey, [0, -0.35, -0.42], [0, -0.35, 0.42], 0.55, 0.1); ball(sign, cream, [-0.1, -0.35, 0], [0.05, 0.16, 0.13], 0, 7, HIDE); rod(sign, bark, [[0, 0, -0.3], [0, 0.05, 0], [0, 0, 0.3]], 0.04, 0.04);
  // Steering wheel, captain, somebody pointing at you, somebody at every rope.
  mate(m, body, 'captain', 'captain', [-1.35, DECK + 0.05, -1.45]);
  const wheel = joint('wheel', body, -1.95, DECK + 0.75, -1.45);
  hoop(m, wheel, honey, [0, 0, 0], 0.5, 0.07);
  for (let i = 0; i < 6; i++) { const a = tau * i / 6; rod(wheel, twig, [[0, 0, 0], [0, 0.72 * cos(a), 0.72 * sin(a)]], 0.05, 0.05, BARK, 1, 5); }
  FURNITURE.forEach((what, i) => { const z = [-3.5, 1.6, 4.3][i]; mate(m, body, 'hand' + i, ['floater', 'glider', 'floater'][i], [-1.25, DECK + 0.02, z]); furniture(m, joint('load' + i, body, -1.35, DECK + 2.2, z), what); });
  // Emergency masts: cranks and maple keys, folded away until they are needed.
  for (const s of sides) {
    const mast = joint('mast' + s, body, 0.2, DECK, s * 5.3);
    rod(mast, bark, [[0, 0, 0], [0.05, 1.1, s * 0.1], [0, 2.5, s * 0.25]], 0.16, 0.11, BARK, 6, 7);
    mate(m, mast, 'crank' + s, 'glider', [-0.75, 0, -s * 0.2]);
    const rotor = joint('rotor' + s, mast, 0, 2.6, s * 0.25);
    ball(rotor, honey, [0, 0, 0], [0.2, 0.2, 0.2], 0, 9, HIDE);
    for (let k = 0; k < 4; k++) {
      const c = cos(k * tau / 4), d = sin(k * tau / 4);
      patch(rotor, k % 2 ? cream : 0x8fb7d9, WING, 5, 9, (u, v) => { const w = (u - 0.45) * 0.95 * sin(PI * min(1, 0.16 + v * 0.86)) ** 0.7, r = 0.2 + 2.5 * v; return [[r * c - w * d, 0.05 + 0.2 * v + w * 0.3, r * d + w * c], 0.75 + 0.35 * u]; });
      rod(rotor, bark, [[0, 0.02, 0], [1.3 * c, 0.12, 1.3 * d], [2.5 * c, 0.2, 2.5 * d]], 0.06, 0.02, CORD, 5, 4);
    }
  }
  // Laundry between the masts, until the wind takes it.
  const wash = joint('wash', body, 0, DECK + 2.5, 0);
  rod(wash, flax, [[-0.9, 0.05, -5], [-1.1, -0.42, -2.5], [-1.2, -0.55, 0], [-1.1, -0.42, 2.5], [-0.9, 0.05, 5]], 0.035, 0.035, CORD, 14, 4);
  [[-3.9, 0xd98a8f, 0.36, 0.7], [-3.1, cream, 0.26, 0.5], [-0.2, 0x8fb7d9, 0.42, 0.85], [0.9, cream, 0.2, 0.42], [2.7, 0xd9a441, 0.4, 0.75], [3.6, 0xe9d8c0, 0.25, 0.5]].forEach(([z, c, w, h], i) => {
    const y = -0.55 + 0.6 * (z / 5) ** 2, cloth = joint('cloth' + i, wash, -1.13, y, z);
    patch(cloth, c, WOOL, 5, 5, (u, v) => [[0.05 * sin(u * 8), -h * v, (u - 0.5) * 2 * w * (1 - 0.2 * v)], 0.8 + 0.25 * sin(u * 9)]);
  });
  const johns = joint('johns', body, 0, 5.4, 0);
  longjohns(m, johns);
  ANCHORS.forEach(([z, y], i) => {
    const b = joint('balloon' + i, body, 0, y, z);
    balloon(m, b, DYES[i], [1, -1, 0.4, -0.5, 1, -1, 0.1][i]);
    rag(m, joint('rag' + i, body, -2.6, 1, z * 0.85), DYES[i]);
    const rope = joint('rope' + i, body, 0, 1, z * 0.8);
    rod(rope, flax, [[0, 0, 0], [0, 1, 0]], 0.06, 0.06, CORD, 3, 5);
  });
  for (const x of sides) for (const s of sides) { const rope = joint('stay' + x + s, body, 0, 1, 0); rod(rope, flax, [[0, 0, 0], [0, 1, 0]], 0.065, 0.065, CORD, 3, 5); }
  const smoke = joint('smoke', homes[1], 0.2, 3.2, 0.6);
  for (let i = 0; i < 4; i++) ball(smoke, 0xe8dcf0, [0.25 * i, 0.55 * i, 0.12 * sin(i * 2)], [0.16 + 0.1 * i, 0.15 + 0.08 * i, 0.16 + 0.1 * i], 0, 8, WOOL);
  // For the very end.
  const white = joint('white', body, -0.4, DECK, 2.1);
  rod(white, twig, [[0, 0, 0], [0.05, 2, 0], [0, 4, 0.1]], 0.1, 0.07, BARK, 5, 6);
  patch(white, 0xfff8e6, WING, 12, 6, (u, v) => [[0.12 * sin(u * 8 + v), 3.9 - 1.7 * v + 0.15 * sin(u * 6), 0.1 + 2.7 * u], 0.95]);
}

const V = () => new Vector3();
export function airship({ kind }) {
  const rig = bossRig(kind, buildAirship), { parts: p, tone, root } = rig, mind = memory(), at = V(), a = V(), b = V();
  const show = (name, size) => p[name].scale.setScalar(max(0.0001, size));
  let list = 0, sunk = 0, phase = 0;
  const kinds = (e) => { const parts = e.parts ?? []; return { balls: parts.filter(isBalloon), doors: parts.filter((x) => !isBalloon(x)) }; };
  const isBalloon = (x) => /^b/i.test(String(x.id));

  return {
    ...rig,
    pose(e, time) {
      const t = time + e.seed, stageNow = e.phase || 1, w = e.s === 'tell' ? max(0, e.wind) : 0, { balls, doors } = kinds(e), down = e.down ?? -1, going = down >= 0;
      phase = stageNow;
      const held = balls.length ? balls.filter((x) => !x.dead).length : stageNow > 1 ? 0 : 7;
      // Pulled up where balloons are left: the hull hangs crooked under them.
      let pull = 0; balls.forEach((x, i) => { if (!x.dead) pull += (inside(root, x.p, at).z || ANCHORS[i % 7][0]) / 7; });
      const lost = 7 - held;
      list = going ? 0 : stageNow === 1 ? -pull * 0.05 : 0.05 * sin(t * 1.3);
      const sway = 0.05 * sin(t * 0.9) + list, jolt = e.flash * 0.06 * sin(t * 40);
      const hang = going ? stage(down, 0, 0.35) * 0.35 - 0.35 * stage(down, 0.7, 0.9) : 0;
      const high = max(0, (root.position.y - 2.75 * root.scale.x) / root.scale.x); // up to the ground in our own units
      const drop = going ? thump(down - 0.85, high, 0.45) - high : 0, hit = going ? max(0, 1 - abs(down - 1.36) * 6) : 0;
      p.body.position.set(0, 0.2 * sin(t * 1.4) * (going ? 0 : 1) + hang + drop, 0);
      p.body.rotation.set(sway + jolt + 0.16 * stage(down, 1.3, 1.6) + 0.05 * sin(down * 22) * hit, 0, 0.03 * sin(t * 1.1) + 0.1 * w * (stageNow === 3 ? 1 : 0) + 0.2 * (1 - 0) * (going ? stage(down, 1.3, 1.7) * 0.5 : 0));
      p.body.scale.set(1 + 0.1 * hit, 1 - 0.24 * hit, 1 + 0.08 * hit);
      p.body.updateMatrix();
      const local = p.body.matrix.clone().invert();

      for (let i = 0; i < 7; i++) {
        const part = balls[i], dead = part ? part.dead : stageNow > 1, m = part ? mind.of(part) : { age: 9, hit: 0, open: 0 };
        const [z, y] = ANCHORS[i], ball = p['balloon' + i], base = a.set(0.2, 1.3, z * 0.74).clone();
        if (part?.p) inside(root, part.p, at).applyMatrix4(local); else at.set(0, y, z);
        const r = part ? part.r / root.scale.x * 1.06 : 1.7;
        // Half a second of whistling round in circles, then a wet sock on a string.
        const fly = dead ? clamp(m.age / 0.55) : 0, live = !dead || m.age < 0.55;
        if (dead) at.add(b.set(-1.2 * sin(fly * 14), 2.6 * fly + 1.1 * sin(fly * 21), 1.6 * cos(fly * 17) * fly));
        ball.position.copy(at);
        const breath = 1 + 0.025 * sin(t * 2.3 + i * 2), knock = m.hit;
        ball.rotation.set(0.09 * sin(t * 1.2 + i) + fly * 9, 0.22 * sin(t * 0.7 + i * 1.7), 0.07 * sin(t * 1.6 + i) + 0.25 * knock);
        ball.scale.set(1, breath, 1).multiplyScalar(live ? r * (1 - 0.86 * fly) * (1 - 0.12 * knock) : 0.0001);
        if (knock && live) ball.scale.y *= 1 - 0.2 * knock;
        const near = part && !dead ? m.open : 0;
        tone('balloon' + i, near * (0.1 + 0.08 * sin(t * 5 + i)) * (w ? 1 + 2 * w : 1), 0, knock * 0.55);
        const rope = p['rope' + i], knot = at.clone().add(b.set(0, -1.2 * r * (1 - fly), 0));
        const socks = p['rag' + i];
        if (live) { stretch(rope, base, knot); socks.scale.setScalar(0.0001); }
        else {
          // Over the rail and down the outside, swinging.
          const fall = clamp((m.age - 0.55) / 0.35), rail = a.set(-2.75, 1.35, z * 0.74 + 0.15 * sin(t * 2 + i));
          socks.position.lerpVectors(knot, rail, fall * fall);
          stretch(rope, base, b.copy(socks.position));
          socks.rotation.set(0.2 * sin(t * 2.1 + i), 0, -0.12 + 0.1 * sin(t * 1.7 + i));
          socks.scale.setScalar(stageNow === 3 || going ? 0.0001 : 0.95);
          if (stageNow === 3 || going) rope.scale.setScalar(0.0001);
        }
      }

      for (let i = 0; i < MOST; i++) {
        const part = doors[i], hatch = p['hatch' + i], n = max(3, doors.length || 3);
        hatch.scale.setScalar(i < n ? 1 : 0.0001);
        if (i >= n) continue;
        const m = part ? mind.of(part) : { age: -1, hit: 0, open: 0 }, dead = !!part?.dead, broke = dead ? clamp(m.age * 5) : 0;
        if (part?.p) hatch.position.copy(inside(root, part.p, at).applyMatrix4(local)); else hatch.position.set(...hatchAt(i, n));
        if (part) hatch.scale.setScalar(part.r / root.scale.x / 0.98);
        const open = dead ? 0.42 : m.open, rattle = !dead && part && !open && stageNow === 2 ? 0.05 * max(0, sin(t * 1.7 + i * 2)) * sin(t * 40) : 0;
        p['door' + i].rotation.set(dead ? 0.5 * broke + 0.06 * sin(t * 3) : 0, 0, -(open * 2.35 + rattle));
        const aim = open * (0.6 + 0.4 * w);
        p['gun' + i].scale.setScalar(dead ? 0.0001 : max(0.0001, clamp(open * 1.6)));
        p['gun' + i].position.x = 0.85 - 1.15 * aim + 0.5 * max(0, -(e.timer ?? 0)) * open + 0.05 * w * sin(t * 55);
        p['bulb' + i].scale.setScalar(0.72 + 0.5 * w * open + 0.08 * sin(t * 14) + 0.3 * m.hit);
        tone('bulb' + i, dead ? 0 : open * (0.7 + 1.1 * w + 0.3 * sin(t * 12)), 0, m.hit);
        tone('gun' + i, dead ? 0 : open * (0.12 + 0.3 * w), 0, m.hit * 0.5);
        tone('hatch' + i, dead ? 0 : open * 0.25, dead ? 0.8 : 0, m.hit * 0.3); tone('door' + i, 0, dead ? 0.7 : 0);
        show('wreck' + i, dead ? broke : 0);
        p['flag' + i].rotation.set(0.5 * sin(t * 5 + i), 0, 0.2 * sin(t * 3)); show('flag' + i, clamp((m.age - 0.8) * 4));
        play(p, 'gunner' + i, t, dead ? 'sulk' : 'duck', i, clamp(dead ? 1 : open * 2) || 0.0001);
        p['gunner' + i].position.set(dead ? -0.1 : 0.1, dead ? -0.55 : -0.2, 0.55);
        for (const j of ['gunner' + i, 'gunner' + i + 'head']) tone(j, 0, dead ? 0.65 : 0);
      }

      // Who stands where. In the last phase two huts are gone and what is left is thrown at you.
      const thrown = stageNow >= 3 || going, wobble = 0.03 * sin(t * 2.2);
      for (let i = 0; i < 3; i++) {
        const home = p['hut' + i], off = thrown && i !== 1 ? 1 : 0, hop = going && i === 1 ? thump(down - 1.4, 0, 0.3) + 2.2 * sin(PI * clamp((down - 1.36) / 0.55)) : 0;
        home.scale.setScalar(off ? 0.0001 : 1);
        home.position.y = DECK - 0.1 + hop;
        home.rotation.set(wobble * (i - 1) + (stageNow > 1 ? 0.1 * (i - 1) : 0) + 0.3 * stage(down, 1.4, 1.9), 0, 0.04 * sin(t * 3 + i) + 0.9 * sin(PI * clamp((down - 1.36) / 0.55)) * (going ? 1 : 0));
      }
      p.sign.rotation.x = 0.4 * sin(t * 2.6) + sway * 3;
      p.smoke.position.y = 3.2 + 0.2 * sin(t); show('smoke', going ? 0 : 0.8 + 0.25 * sin(t * 1.4)); p.smoke.rotation.y = t * 0.4;
      const calm = going ? (down < 1.3 ? 'panic' : 'sulk') : null;
      play(p, 'captain', t, calm ?? (w > 0 ? 'point' : e.flash > 0.2 ? 'panic' : stageNow === 1 ? 'point' : 'argue'), 0, 1.2);
      p.wheel.rotation.x = stageNow > 1 || going ? t * 5 : 1.4 * sin(t * 1.1);
      for (let i = 0; i < 3; i++) {
        const mine = thrown && !going ? clamp(w * 1.4 - i * 0.12) : 0, let_go = thrown && !going ? clamp(-(e.timer ?? 0) * 3) : 0;
        play(p, 'hand' + i, t, calm ?? (thrown ? 'cheer' : lost && stageNow === 1 && (floorOf(t) + i) % 3 === 0 ? 'panic' : stageNow === 2 ? 'pull' : i === 1 ? 'argue' : 'idle'), i, 1.12);
        const z = [-3.5, 1.6, 4.3][i], load = p['load' + i];
        load.position.set(-1.35 - 0.5 * mine, DECK + 1.75 + 0.55 * mine + 0.08 * sin(t * 9 + i), z);
        load.rotation.set(0.15 * sin(t * 4 + i), 0.6 * sin(i), 0.2 + 0.55 * mine);
        load.scale.setScalar(thrown && !going && !let_go ? 0.95 + 0.12 * mine : 0.0001);
        tone('load' + i, mine * (0.55 + 0.25 * sin(t * 20)));
      }
      for (const s of sides) {
        const busy = stageNow > 1 && !going;
        play(p, 'crank' + s, t * (busy ? 2.4 : 0.9), calm ?? (busy ? 'pull' : 'idle'), s, 1.05);
        p['rotor' + s].rotation.set(0.05 * sin(t * 13), s * t * (busy ? 19 : going ? 2 : 0.6), 0);
        p['rotor' + s].scale.set(busy ? 1 : 0.42, 1, busy ? 1 : 0.42);
        p['mast' + s].rotation.x = s * (0.05 * sin(t * 6) + 0.5 * stage(down, 1.35, 1.6));
      }
      show('wash', stageNow === 1 && !going ? 1 : 0.0001);
      for (let i = 0; i < 6; i++) p['cloth' + i].rotation.set(0.12 * sin(t * 3 + i), 0, 0.35 + 0.35 * sin(t * 4 + i * 1.3));

      // The mayor's long johns.
      const puff = thrown ? 1 - stage(down, 0.05, 0.75) : 0, johns = p.johns, zoom = going ? clamp(down / 0.8) : 0;
      show('johns', puff * 1.12);
      johns.position.set(-zoom * 3 * sin(zoom * 15), 5.6 + 0.2 * sin(t * 1.9) + zoom * 4 + 1.2 * sin(zoom * 24), zoom * 5 * cos(zoom * 11) * zoom);
      johns.rotation.set(0.07 * sin(t * 1.5) + zoom * 7, 0.2 * sin(t * 0.8), 0.06 * sin(t * 2));
      if (thrown) johns.scale.y *= 1 + 0.04 * sin(t * 3.1);
      for (const s of sides) { p['trouser' + s].rotation.set(s * 0.25 + 0.28 * sin(t * 2.7 + s), 0, 0.22 * sin(t * 2.1 + s * 2)); p['knee' + s].rotation.set(0.55 * sin(t * 3.4 + s * 1.4), 0, 0.5 * sin(t * 2.6 + s)); }
      for (const x of sides) for (const s of sides) {
        const rope = p['stay' + x + s];
        if (puff > 0.9) stretch(rope, a.set(x * 1.2, 1.4, s * 3.6), b.set(x * 0.9, 0.1, s * 1.5).applyQuaternion(johns.quaternion).add(johns.position)); else rope.scale.setScalar(0.0001);
      }
      show('white', going ? stage(down, 1.9, 2.3) : 0); p.white.rotation.set(0.35 * sin(t * 4) * stage(down, 2.2, 2.6), 0, 0);
      p.bow.rotation.set(0.05 * sin(t * 2) + 1.3 * stage(down, 1.4, 1.7), 0, 0);
      rig.paint.emissive.setScalar(e.flash * 0.22);
    },
    tick(dt, e) { mind.tick(dt, e.parts ?? []); },
  };
}
const floorOf = (t) => Math.floor(t / 1.5);
