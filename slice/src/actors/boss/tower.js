// Everyone on Top. Four heavies stacked on each other, three gliders on top of those, and on top of
// everybody the biggest bomb they could find. Whoever is at the bottom regrets it.
//   the lowest one lifts a foot before every step: its bare glowing sole is the weak part
//   every lost storey rolls away, the rest drops, bounces and looks surprised
//   last: only the gliders are left, on their own six feet, below a bomb that swells
//   down: it lands, everybody holds their ears, the lid pops up, and out comes a bunch of flowers
import { clamp } from '../../core/math.js';
import { AMBER, RED } from '../../core/config.js';
import { blink, face } from '../big/crew.js';
import { spring } from '../big/loom.js';
import { folk, FLOOR, reach, stand } from '../team/folk.js';
import { above, ARRIVAL } from './entrance.js';
import { bossRig, memory, stage } from './rig.js';
import { bark, BARK, CORD, cream, flax, GLASS, HIDE, honey, hoop, LEAF, loop, mate, plank, play, sides, tagged, tau, twig, untagged, WING, WOOL } from './craft.js';

const { sin, cos, abs, max, min, PI, sqrt, atan2, hypot, floor } = Math;
const HEAVY = [
  { mood: 'stern', coat: [0xffe07a, 0xf7bd3a, 0xd98d2a], face: 0xffdb68, rim: 0x95521a, wide: 1.12 },
  { mood: 'nervous', coat: [0xf67332, 0xd9571f, 0xb8441e], face: 0xf67332, rim: 0x883612, wide: 1.02 },
  { mood: 'smirk', coat: [0xffe07a, 0xf7bd3a, 0xd98d2a], face: 0xffdb68, rim: 0x95521a, wide: 0.98 },
  { mood: 'stern', coat: [0xf67332, 0xd9571f, 0xb8441e], face: 0xf67332, rim: 0x883612, wide: 0.9 },
];
const STOREYS = HEAVY.length + 1, TALL = 2.95, FLOCK = 2.1, HIP = 1.75;
const BLUE = { wool: 0x4a86ff, face: 0xa9c6ff, trim: 0x86b0ff, dark: 0x213c86 };
const FALLS = 60; // how fast a storey picks up speed on its way down
const BOMB = 2.7; // its radius before it swells

function heavy(m, look, i) {
  const root = m.joint('storey'), n = tagged(m, '');
  const { joint, ball, leaf, rod, rand, patch } = n;
  const body = joint('body', root, 0, HIP + 0.35, 0), [light, mid, dark] = look.coat, w = look.wide;
  ball(body, dark, [0.1, 0, 0], [2.05 * w, 1.02, 1.5 * w], 0, 15, WOOL, () => 0.7);
  for (let row = 0; row < 3; row++) for (let k = 0; k < 15; k++) {
    const a = tau * (k + 0.5 * (row % 2)) / 15 + 0.1, y = 0.85 - 0.46 * row, r = 0.72 + 0.17 * row;
    if (row < 2 && cos(a) < -0.75) continue; // the head is there
    leaf(body, [light, mid, dark][(row + k) % 3], [2 * w * r * cos(a), y, 1.45 * w * r * sin(a)], [2.42 * w * (r + 0.18) * cos(a) + 0.1, y - 0.85 - rand() * 0.35, 1.8 * w * (r + 0.2) * sin(a)], 0.42, [cos(a), 0.5, sin(a)], 0.45);
  }
  // Four footprints of whoever stands up there, and a saddle blanket against them.
  ball(body, [0x995737, 0x6fa7a0, 0xb7654b, 0xc9b28a][i], [0.1, 0.8, 0], [1.35, 0.3, 1.12], 0, 14, HIDE);
  rod(body, flax, loop(18, (a) => [0.1 + 1.28 * cos(a), 0.93, 1.06 * sin(a)]), 0.06, 0.06, CORD, 24, 4);
  const neck = joint('neck', body, -1.45 * w, 0.2, 0);
  ball(neck, mid, [-0.2, 0.1, 0], [0.75, 0.85, 0.82], 0.4, 11);
  face(n, neck, look.face, look.rim, [-0.85, 0.32, 0], [0.96, 0.86, 0.9], look.mood);
  for (let k = 0; k < 11; k++) { const a = PI * (k / 10 - 0.5) * 1.5, r = 0.8; leaf(neck, [light, mid, dark][k % 3], [-0.35, 0.32 + r * cos(a) * 0.7, r * sin(a) * 0.8], [0.35, 0.3 + 1.42 * r * cos(a), 1.5 * r * sin(a)], 0.27, [0.3, cos(a), sin(a)], 0.45); }
  // A drop of sweat. It starts at the brow and never stops.
  ball(joint('sweat', neck, -1.35, 0.9, 0.75), 0xcfeeff, [0, 0, 0], [0.13, 0.2, 0.13], 0, 7, GLASS);
  for (const x of sides) for (const s of sides) {
    const id = `${x > 0 ? 'b' : 'f'}${s > 0 ? 'r' : 'l'}`, leg = joint('leg' + id, root, x * 1.15, 0.3, s * 0.95 * w), foot = joint('foot' + id, root, x * 1.15, 0, s * 0.95 * w);
    patch(leg, mid, WOOL, 11, 6, (u, v) => { const a = u * tau, r = 0.42 * (0.92 + 0.42 * v * v); return [[r * cos(a), v, s * r * sin(a)], 0.95 - 0.5 * v * v]; });
    for (let k = 0; k < 4; k++) leaf(leg, k % 2 ? light : dark, [0.4 * cos(k * 1.6), 0.75, 0.4 * sin(k * 1.6)], [0.6 * cos(k * 1.6), 0.2, 0.6 * sin(k * 1.6)], 0.24, [cos(k * 1.6), 0, sin(k * 1.6)]);
    ball(foot, mid, [-0.05, 0.36, 0], [0.62, 0.36, 0.55], 0, 11, WOOL);
    for (let k = -1; k < 2; k++) ball(foot, light, [-0.5, 0.26, k * 0.36], [0.36, 0.25, 0.24], 0, 7, WOOL);
    if (x > 0) continue;
    // What nobody was meant to see: a pink sole, and a plaster on it.
    const sole = joint('sole' + id, foot, 0, 0.02, 0);
    ball(sole, 0xffc2a4, [0, 0, 0], [0.55, 0.09, 0.47], 0, 12, HIDE);
    for (let k = -1; k < 2; k++) ball(sole, 0xffa88c, [-0.5, 0.02, k * 0.35], [0.25, 0.09, 0.18], 0, 7, HIDE);
    ball(sole, AMBER, [0.02, -0.07, 0], [0.3, 0.09, 0.28], 0, 10, GLASS);
  }
  if (i === 1) { // a very small umbrella, to stay dry
    const u = joint('extra', body, 0.9, 0.7, 1.4);
    rod(u, twig, [[0, 0, 0], [0, 0.8, 0.25], [0, 1.5, 0.4]], 0.06, 0.05); patch(u, 0xd98a8f, WING, 10, 4, (uu, v) => [[0.95 * v * cos(uu * tau), 1.62 - 0.55 * v * v, 0.42 + 0.95 * v * sin(uu * tau)], 0.7 + 0.3 * v]);
  } else if (i === 3) { // a night cap: this one sleeps through everything
    const c = joint('extra', neck, -0.6, 1.0, 0);
    patch(c, 0x8fb7d9, WOOL, 12, 6, (uu, v) => { const r = 0.66 * (1 - v) ** 0.8; return [[r * cos(uu * tau) + 0.9 * v * v, 0.95 * v, r * sin(uu * tau) + 0.8 * v * v], 0.8]; }); ball(c, cream, [0.95, 0.9, 0.85], [0.2, 0.2, 0.2], 0, 8);
    rod(c, cream, loop(10, (a) => [0.68 * cos(a), 0.03, 0.68 * sin(a)]), 0.13, 0.13, WOOL, 14, 5);
  } else joint('extra', body);
}

function flock(m) {
  const { joint, patch, rod } = m, root = joint('flock');
  for (let i = 0; i < 3; i++) {
    const a = PI + (i - 1) * 1.9, name = 'g' + i, b = folk(m, root, name, [1.05 * cos(a), 1, 1.35 * sin(a)], BLUE);
    for (const s of sides) {
      const wing = joint(name + 'wing' + s, b, 0.15, 0.6, s * 0.2);
      patch(wing, 0x9dc0ff, WING, 6, 5, (u, v) => [[0.15 + 0.75 * u * (0.4 + v) - 0.2 * v, 0.55 * v - 0.35 * u, s * 1.35 * v], 0.6 + 0.5 * v]);
      rod(wing, 0x33539c, [[0, 0, 0], [-0.1, 0.35, s * 0.7], [-0.1, 0.55, s * 1.35]], 0.05, 0.02, BARK, 4, 4);
    }
  }
  const board = joint('board', root, 0, FLOCK, 0);
  for (let k = -2; k < 3; k++) plank(m, board, [0xb98150, 0xd9b27a, 0xc98457, 0xd9b27a, 0xb98150][k + 2], [k * 0.52, 0, -1.7 + 0.1 * k * k], [k * 0.52, 0, 1.7 - 0.12 * k * k], 0.5, 0.17, [0, 1, 0]);
}

function bomb(m) {
  const { joint, ball, rod, leaf, patch } = m, pod = joint('pod'), R = BOMB;
  // Sewn from eleven leftover hides, each one stuffed a little too full. No two were bought together.
  const HIDES = [0x8f3a38, 0x7a2f3c, 0x9c4636, 0x883736, 0x74324a, 0x964038], GORES = 11;
  const shell = (b, v0, v1, rows) => {
    for (let k = 0; k < GORES; k++) patch(b, HIDES[(k * 5) % 6], HIDE, 4, rows, (u, v) => {
      const h = v0 + (v1 - v0) * v, f = PI * (1 - h), a = tau * (k + 0.5 + u) / GORES, fat = R * (0.965 + 0.05 * sin(PI * u) * sin(f));
      return [[fat * sin(f) * cos(a), fat * cos(f), fat * sin(f) * sin(a)], (0.5 + 0.5 * h) * (0.72 + 0.32 * sin(PI * u))];
    });
  };
  shell(pod, 0, 0.7, 11);
  const lid = joint('lid', pod, R * 0.8, 0.58 * R, 0), cap = joint('cap', lid, -R * 0.8, -0.58 * R, 0);
  shell(cap, 0.7, 1, 5);
  rod(pod, honey, loop(20, (a) => [0.83 * R * cos(a), 0.57 * R, 0.83 * R * sin(a)]), 0.12, 0.12, HIDE, 28, 6);
  patch(pod, 0x3a1827, HIDE, 18, 3, (u, v) => [[0.8 * R * v * cos(u * tau), 0.52 * R - 0.5 * (1 - v * v), 0.8 * R * v * sin(u * tau)], 0.7]);
  const thorns = joint('thorns', pod), hot = joint('hot', pod), up = joint('upthorns', cap);
  for (let j = 0; j < 30; j++) {
    const y = 1 - (j + 0.5) / 15, r = sqrt(1 - y * y), a = j * 2.4, at = (d) => [cos(a) * r * d * R, y * d * R, sin(a) * r * d * R], top = y > 0.6;
    if (y > 0.86 || (y > 0.42 && y <= 0.6) || (cos(a) < -0.55 && abs(sin(a)) < 0.62 && y > -0.62 && y < 0.5)) continue; // somebody sits there, the hinge needs room, and so does the face
    ball(top ? cap : pod, 0xae5036, at(1), [0.3, 0.3, 0.3], 0, 6, HIDE);
    rod(top ? up : thorns, RED, [at(0.98), at(1.3)], 0.25, 0.012, GLASS, 1, 7);
    if (!top) rod(hot, AMBER, [at(0.98), at(1.17)], 0.3, 0.1, GLASS, 1, 7);
  }
  for (let j = 0; j < GORES; j++) { const a = tau * (j + 0.5) / GORES; if (cos(a) < -0.8) continue; rod(pod, flax, [-2.6, -1.7, -0.8, 0, 0.5].map((q) => { const f = q * PI / 6; return [1.02 * R * cos(f) * cos(a), 1.02 * R * sin(f), 1.02 * R * cos(f) * sin(a)]; }), 0.06, 0.06, CORD, 8, 4); }
  // Painted on by somebody who wanted it to look friendly.
  // Buttons for eyes, loose enough to roll, one of them from a larger coat. The brows are honest, the smile is not.
  for (const s of sides) {
    const big = s > 0 ? 0.56 : 0.44, eye = joint('look' + s, pod, -R * 0.96, 0.46, s * 0.68);
    ball(eye, cream, [0, 0, 0], [0.17, big, big], 0, 12, HIDE); rod(eye, honey, loop(12, (a) => [-0.04, big * cos(a), big * sin(a)]), 0.06, 0.06, HIDE, 16, 5);
    ball(joint('roll' + s, eye, -0.17, 0, 0), 0x1b1226, [0, 0, 0], [0.07, big * 0.5, big * 0.5], 0, 9, GLASS);
    plank(m, joint('brow' + s, pod, -R * 0.99, 1.16, s * 0.68), bark, [0, 0, -0.55], [0, 0, 0.55], 0.26, 0.13, [1, 0, 0]);
    ball(pod, 0xc65a52, [-R * 0.84, -0.42, s * 1.3], [0.12, 0.3, 0.36], 0, 9, HIDE);
  }
  const lips = [-3, -2, -1, 0, 1, 2, 3].map((k) => { const z = k * 0.3 + 0.06, y = -0.8 + 0.065 * k * k + 0.03 * k; return [-1.05 * sqrt(R * R - z * z - y * y), y, z]; });
  rod(pod, cream, lips, 0.13, 0.09, HIDE, 14, 6);
  for (const k of [1, 2, 4]) { const [x, y, z] = lips[k]; plank(m, pod, 0xfff3c4, [x + 0.02, y + 0.02, z], [x + 0.02, y - 0.28 - 0.04 * k, z], 0.24, 0.1, [1, 0, 0]); }
  // Where a thorn once came through from the inside, and rivets, so that it does not happen again.
  for (const [a, y, size, tint] of [[2.25, 0.2, 0.75, 0xc9853f], [4.35, -0.9, 0.62, 0x6fa7a0]]) {
    const r = sqrt(R * R - y * y) * 1.03, on = (u, v, d = 1) => { const b = a + (u - 0.5) * size / r * 2, h = y + (v - 0.5) * size * 1.7, q = sqrt(R * R - h * h) * 1.035 * d; return [q * cos(b), h, q * sin(b)]; };
    patch(pod, tint, WOOL, 4, 4, (u, v) => [on(u, v), 0.95]);
    for (let k = 0; k < 4; k++) for (const e of [0, 1]) { rod(pod, flax, [on((k + 0.5) / 4, e - 0.12, 1.01), on((k + 0.5) / 4, e + 0.12, 1.01)], 0.04, 0.04, CORD, 1, 4); }
  }
  for (let k = 0; k < 16; k++) { const a = tau * (k + 0.5) / 16; ball(pod, k % 5 ? honey : 0x8c6a4a, [0.88 * R * cos(a), 0.57 * R, 0.88 * R * sin(a)], [0.11, 0.11, 0.11], 0, 6, GLASS); }
  const flowers = joint('flowers', pod, 0, 0.35 * R, 0);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = 0.25 + 0.75 * sqrt(i / 7), x = r * cos(a), z = r * sin(a), h = 2.7 - 0.7 * r, c = [0xffffff, 0xffc7d9, 0xfff0a8][i % 3];
    rod(flowers, 0x6f9e34, [[x * 0.2, 0, z * 0.2], [x * 0.7, h * 0.6, z * 0.7], [x, h, z]], 0.05, 0.04, LEAF, 5, 4);
    for (let k = 0; k < 7; k++) { const q = tau * k / 7; leaf(flowers, c, [x, h, z], [x - 0.12, h + 0.5 * cos(q), z + 0.5 * sin(q)], 0.17, [-1, 0.3, 0]); }
    ball(flowers, honey, [x - 0.08, h, z], [0.12, 0.15, 0.15], 0, 7, WOOL);
  }
  const boss = mate(m, cap, 'chief', 'captain', [0, R * 0.96, 0]);
  const match = joint('match', boss, -0.7, 0.9, 0.55);
  rod(match, twig, [[0, -0.5, 0], [0, 0.35, 0]], 0.05, 0.05); ball(match, AMBER, [0, 0.52, 0], [0.13, 0.22, 0.13], 0, 8, GLASS);
}

export function buildTower(m) {
  HEAVY.forEach((look, i) => heavy(tagged(m, '_' + i), look, i));
  flock(m);
  bomb(m);
}

export function tower({ kind }) {
  const rig = bossRig(kind, buildTower), { parts: p, tone, root } = rig, mind = memory(), sway = spring();
  const crew = HEAVY.map((_, i) => untagged(p, '_' + i));
  // How high everybody stands now. Losing the one below means falling, not sliding.
  const high = [], fall = [];
  let drift = 0;
  const storeys = (e) => (e.parts ?? []).filter((x) => !/bomb/i.test(String(x.id)));

  function heavyPose(i, e, t, y, lean, lowest, gone, down) {
    const c = crew[i], k = i % 2 ? -1 : 1, part = storeys(e)[i], m = part ? mind.of(part) : { age: -1, open: 0, hit: 0 };
    const w = e.s === 'tell' ? max(0, e.wind) : 0;
    if (gone) { // rolls off to the side like a barrel, sits up, runs
      const u = m.age, out = 1 - (1 - clamp(u / 0.9)) ** 2;
      c.storey.position.set(1.5 * out + 9 * max(0, u - 0.9) ** 2, FLOOR + 1.1 * abs(sin(min(u, 1) * 7)) * (1 - clamp(u)) + 0.4, k * (0.6 + 6.4 * out));
      c.storey.rotation.set(k * 8.5 * out, 0, 0);
      c.storey.scale.setScalar(max(0.0001, 1 - stage(u, 1.05, 1.45)));
    } else {
      const flip = i === 2 && !lowest ? 1 : 0; // the third one lost a bet
      c.storey.scale.setScalar(1);
      c.storey.position.set(lean.x, y + flip * (TALL - 0.05), lean.z);
      c.storey.rotation.set(flip * PI + lean.roll, 0, lean.pitch);
    }
    const walking = lowest && e.s !== 'tell' && e.v.lengthSq() > 0.05, step = lowest && !gone ? m.open : 0, load = lowest && !gone ? 1 : 0;
    const breath = sin(t * (lowest ? 9 : 2.5) + i), squash = load * (0.1 + 0.03 * breath) + 0.3 * max(0, high[i]?.v ?? 0);
    c.body.position.set(-0.05 * w, HIP + 0.35 - 0.5 * squash, 0.12 * step * (sideOf(e) > 0 ? -1 : 1) + 0.03 * load * sin(t * 47));
    c.body.scale.set(1 + 0.35 * squash, 1 - squash, 1 + 0.35 * squash);
    c.body.rotation.set(-0.1 * step * sideOf(e), 0, -0.05 * w * load);
    const hit = max(e.flash * load, m.hit, gone ? 1 : 0), asleep = i === 3 && !gone && !lowest && down < 0;
    blink(c, t + i * 2.3, hit, w * load);
    if (asleep) for (const s of sides) c['lids' + s].scale.y = 0.07;
    c.neck.rotation.set(0.1 * sin(t * 1.7 + i) + 0.2 * load * sin(t * 13) * 0.3, 0.32 * sin(t * (0.8 + 0.2 * i) + i * 2) * (1 - load * 0.6), (asleep ? 0.28 + 0.1 * sin(t * 1.4) : 0.05 * sin(t * 2 + i)) + 0.25 * step - 0.3 * hit + 0.12 * load);
    c.mouth.scale.y *= load ? 1.8 + 0.4 * breath : asleep ? 1.4 + sin(t * 1.4) : 1;
    const drop = (t * (load ? 1.6 : 0.5) + i * 0.4) % 1;
    c.sweat.scale.setScalar(asleep ? 0.0001 : (load ? 1.25 : 0.6) * sin(PI * drop)); c.sweat.position.set(-1.35 - 0.35 * drop, 0.95 - 1.1 * drop * drop, (i % 2 ? -1 : 1) * (0.7 + 0.4 * drop));
    if (i === 1) c.extra.rotation.set(0.1 * sin(t * 2), 0, 0.15 * sin(t * 2.7));
    if (i === 3) c.extra.rotation.z = 0.15 * sin(t * 1.4);
    for (const x of sides) for (const s of sides) {
      const id = `${x > 0 ? 'b' : 'f'}${s > 0 ? 'r' : 'l'}`, foot = c['foot' + id], leg = c['leg' + id];
      const raised = x < 0 && s === sideOf(e) ? step : 0, phase = t * 1.6 + (x * s > 0 ? 0 : 0.5), u = phase - floor(phase);
      const lift = (walking ? 0.35 * max(0, sin(u * tau)) : 0) + 1.75 * raised + (gone ? 0.5 + 0.4 * sin(t * 20 + x + s) : 0);
      const fx = x * 1.15 + (walking ? 0.4 * cos(u * tau) : 0) - 1.75 * raised;
      foot.position.set(fx, lift, s * (0.95 + 1.05 * raised) * HEAVY[i].wide);
      foot.rotation.set(0, s * 0.35 * raised, -1.45 * raised + 0.12 * raised * sin(t * 25)); foot.scale.setScalar(1 + 0.45 * raised);
      const hx = x * 0.95, hy = HIP + 0.35 - 0.5 * squash - lift - 0.3, dx = hx - fx;
      leg.position.set(fx, 0.3 + lift, foot.position.z); leg.rotation.set(-s * 0.7 * raised, 0, -atan2(dx, max(0.2, hy))); leg.scale.set(1, max(0.3, hypot(dx, hy)), 1);
      if (x < 0) { tone('sole' + id + '_' + i, raised * (0.8 + 0.7 * sin(t * 13) ** 2)); tone('foot' + id + '_' + i, raised * 0.22, 0, raised ? m.hit : 0); }
    }
    for (const j of ['body', 'neck']) tone(j + '_' + i, 0, gone ? 0.35 : 0, m.hit * 0.4);
  }
  const sideOf = (e) => e.foot ?? (floor(((e.id ?? 0) + (e.steps ?? 0))) % 2 ? 1 : -1);

  return {
    ...rig,
    pose(e, time) {
      const t = time + e.seed, down = e.down ?? -1, going = down >= 0, w = e.s === 'tell' ? max(0, e.wind) : 0, list = storeys(e);
      const dead = (i) => !!list[i]?.dead || (going && i < STOREYS - 1);
      const lost = Array.from({ length: STOREYS }, (_, i) => dead(i)).filter(Boolean).length;
      let y = 0, first = -1;
      const left = STOREYS - lost, wobble = (0.035 + 0.012 * left) * (1 + 1.6 * w), topple = (e.tip ?? 0) + drift;
      // Each storey leans a little more than the one below, that is what a tower is.
      const lean = { x: 0, z: 0, roll: 0, pitch: 0 };
      const shift = (tall, n) => { lean.x -= tall * lean.pitch; lean.z += tall * -lean.roll * -1; lean.roll = (wobble * sin(t * 1.5 - n * 0.55) + topple * 0.12) * n; lean.pitch = (0.03 * sin(t * 1.1 - n * 0.4) + 0.07 * w) * n; };
      let n = 0;
      for (let i = 0; i < HEAVY.length; i++) {
        const gone = dead(i);
        if (!gone && first < 0) first = i;
        const up = high[i]?.y ?? y;
        heavyPose(i, e, t, FLOOR + (gone ? 0 : up), lean, i === first, gone, down);
        if (gone && going && !(mind.of(list[i] ?? {}).age >= 0)) crew[i].storey.scale.setScalar(0.0001);
        if (gone) continue;
        y += TALL; n++; shift(TALL, n);
      }
      const alone = first < 0, base = (high[4]?.y ?? y) * (1 - stage(down, 0.3, 0.75)), flat = going ? stage(down, 0.35, 0.6) : 0;
      const last = list[4] ? mind.of(list[4]) : { open: 0, hit: 0 };
      p.flock.position.set(lean.x, FLOOR + base, lean.z); p.flock.rotation.set(lean.roll, 0, lean.pitch);
      p.flock.scale.set(1, 1 - 0.0 * flat, 1);
      for (let i = 0; i < 3; i++) {
        const g = 'g' + i, a = PI + (i - 1) * 1.9, away = flat * 2.6, run = alone && !going && e.s !== 'tell' ? 1 : 0, c = t * 11 + i * 2.1;
        const hip = 1 - 0.12 * w * abs(sin(t * 31)) - 0.42 * flat + (alone ? 0.05 * sin(c * 2) : 0);
        p[g].position.set((1.05 + away * 0.6) * cos(a), hip, (1.35 + away) * sin(a)); p[g].rotation.set(0.1 * sin(t * 3 + i), going && down > 0.6 ? (i - 1) * 0.7 : 0, 0.1 * sin(t * 4 + i) + 0.25 * w);
        const cover = going && down > 0.6 && down < 2.2 ? 1 : 0, joy = going && down > 2.25 ? 1 : 0;
        for (const s of sides) {
          const lift = max(0, sin(c + (s > 0 ? PI : 0)));
          const raised = alone && !going && i === 1 && s === sideOf(e) ? last.open : 0;
          stand(p, g, s, -0.32 * cos(c + (s > 0 ? PI : 0)) * run - 0.7 * raised, -hip + 0.1 + 0.32 * lift * run + 0.55 * raised, 0.1, -0.9 * raised);
          if (joy) reach(p, g, s, 2.6 + 0.4 * sin(t * 17 + s), 0.4, -0.3); else if (cover) reach(p, g, s, 2.4, 0.55, -1.9); else reach(p, g, s, 2.95 + 0.08 * sin(t * 23 + s + i), 0.12, 0.05);
          p[g + 'wing' + s].rotation.x = s * (0.4 + 0.75 * sin(t * (alone ? 34 : 17) + i));
          tone(g + 'foot' + s, raised * (0.9 + 0.6 * sin(t * 15) ** 2));
          p[g + 'eyes' + s].scale.y = cover ? 0.1 : max(0.1, 1.15 - max(0, cos(t * 2 + i)) ** 80);
        }
        p[g + 'head'].rotation.set(0.15 * sin(t * 2 + i), 0.4 * sin(t * 1.1 + i * 2), cover ? 0.35 : -0.25 + 0.3 * joy);
        p[g + 'mouth'].scale.y = cover ? 0.4 : 1.3 + 1.2 * w + joy;
        tone(g, 0, 0, last.hit * 0.4); tone(g + 'head', 0, 0, last.hit * 0.4);
      }
      p.board.scale.setScalar(going ? max(0.0001, 1 - stage(down, 0.5, 0.7)) : 1);
      // The bomb: swells with the last phase and with every threat, shrinks again, embarrassed.
      const swell = alone ? 0.12 + 0.2 * w : 0.1 * w, puff = 1 + swell + 0.05 * w * sin(t * 40) + (going ? 0.35 * sin(PI * clamp(down / 0.5)) : 0);
      const sit = BOMB * puff + 0.1, thud = going ? max(0, 1 - abs(down - 0.85) * 5) : 0, drop = going ? stage(down, 0.42, 0.85) ** 1.4 : 0, pop = going ? stage(down, 2.15, 2.4) : 0;
      const top = FLOOR + base + FLOCK + sit;
      const hold = going && down > 1 && down < 2.15 ? 0.03 * sin(down * 60) * (down - 1) : 0;
      p.pod.position.set(lean.x * (1 - drop) - lean.pitch * 3, top + (FLOOR + BOMB * 0.93 - top) * drop, lean.z * (1 - drop) + lean.roll * 3 + hold);
      p.pod.rotation.set(lean.roll * 1.3 * (1 - drop), 0, lean.pitch + 0.03 * sin(t * 2)); p.pod.scale.set(puff * (1 + 0.16 * thud), puff * (1 - 0.24 * thud + 0.1 * sin(PI * pop)), puff * (1 + 0.16 * thud));
      for (const s of sides) {
        p['roll' + s].position.set(-0.17, 0.2 * sin(t * 1.3 + s) - 0.1 - 0.12 * w, 0.2 * sin(t * (0.9 + 0.3 * s)) * (1 - w) - s * 0.14 * w + clamp(drift * 0.4, -0.2, 0.2));
        p['look' + s].scale.set(1, 1 + 0.25 * w - 0.8 * max(0, cos(t * 1.1 + s * 0.2)) ** 90, 1 + 0.15 * w);
        p['brow' + s].rotation.x = -s * (w ? 0.5 * w : -0.22) + 0.1 * sin(t * 1.7 + s); p['brow' + s].position.y = 1.16 + 0.12 * sin(t * 2.1 + s * 1.4) - 0.22 * w + (alone ? 0.15 : 0);
      }
      p.hot.scale.setScalar(w || (going && down < 2.1) ? 1 + 0.06 * sin(t * 25) + 0.08 * w : 0.0001);
      p.thorns.scale.setScalar(going ? 1 - 0.28 * stage(down, 2.1, 2.3) : 1);
      p.upthorns.scale.copy(p.thorns.scale);
      tone('pod', w * 0.3 * (alone ? 1.4 : 0.6) + (going && down < 2.1 ? 0.35 * sin(down * 14) ** 2 : 0), 0, max(e.flash * 0.25, 0)); tone('cap', w * 0.3, 0, e.flash * 0.25);
      p.lid.rotation.z = -2.1 * pop + 0.25 * sin(max(0, down - 2.4) * 16) * max(0, 1 - (down - 2.4) * 2) * pop;
      p.flowers.scale.setScalar(max(0.0001, pop * (1 + 0.25 * sin(max(0, down - 2.3) * 14) * max(0, 1 - (down - 2.3) * 1.6)))); p.flowers.rotation.set(0.08 * sin(t * 3), 0, 0.08 * sin(t * 2.3));
      play(p, 'chief', t, going ? (down < 2.2 ? 'duck' : 'sulk') : w ? 'point' : e.flash > 0.3 ? 'panic' : alone ? 'panic' : 'cheer', 0, 1.35);
      p.match.rotation.z = 0.2 * sin(t * 5); tone('match', 0.8 + 0.5 * sin(t * 31));
      rig.paint.emissive.setScalar(0);
    },
    tick(dt, e) {
      const list = storeys(e);
      mind.tick(dt, list);
      drift = sway(dt, e.flash > 0.5 ? 1.2 : 0);
      let y = 0;
      for (let i = 0; i < STOREYS; i++) {
        const gone = !!list[i]?.dead, h = high[i] ??= { y: y + (e.t < ARRIVAL && !gone ? above(i, FALLS) : 0), v: 0, speed: 0 };
        if (gone && i < STOREYS - 1) continue;
        // Falls at the speed of falling, then bounces once.
        h.speed -= FALLS * dt; h.y += h.speed * dt; h.v = max(0, h.v - dt * 4);
        if (h.y <= y) { if (h.speed < -4) h.v = min(1, -h.speed / 18); h.speed = h.speed < -6 ? min(9, -h.speed * 0.28) : 0; h.y = y; }
        y += i < HEAVY.length ? TALL : FLOCK;
      }
    },
  };
}
