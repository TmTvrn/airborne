// The Long Argument. Seven crews were asked to sew one dragon and nobody asked anybody else, so it has
// seven patterns, seven opinions and one head. Every piece is held on by a single knot.
//   the knot of a piece glows and wriggles before that piece attacks: cut it and the piece flutters off
//   the shorter it gets, the straighter the stripes stand up and the angrier the painted face looks
//   down: the head notices that nobody is behind it, turns round, and floats down like the paper it is
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp } from '../../core/math.js';
import { AMBER, CAMERA } from '../../core/config.js';
import { bossRig, inside, memory, stage } from './rig.js';
import { BARK, CORD, cream, flax, GLASS, HIDE, honey, loop, mate, plank, play, plum, sides, tagged, tau, twig, untagged, WING, WOOL } from './craft.js';

const { sin, cos, abs, max, min, PI } = Math;
export const LENGTH = 7;
// Every crew brought its own cloth.
const CLOTH = [
  [0x35c9bd, 0x9af0e2, 0xf3e4c4], [0xf2a93b, 0xf7e2b0, 0xc9552f], [0xe46f8e, 0xfbd9e0, 0x8f3f63], [0x5f9be8, 0xe6f0ff, 0x2e4f93],
  [0x9cc253, 0xf0efc2, 0x4f7a2d], [0xef7f45, 0xffe0c0, 0x8f3b2a], [0x2fe0d0, 0xf3e4c4, 0x277f86],
];
const CREW = ['captain', 'floater', 'glider', 'floater', 'glider', 'captain', 'floater'];

function head(m) {
  const { joint, patch, rod, ball, leaf } = m, b = joint('head');
  // Paper over willow. One long snout, a jaw on a string, teeth cut with scissors.
  const shape = (u, v, open = 1) => { // u round, v from the neck to the nose
    const a = u * tau, w = 1.25 - 0.15 * v + 0.35 * sin(PI * v * 1.2) * (1 - v), h = 0.95 - 0.45 * v;
    return [0.5 - 3.3 * v, 0.35 * v * (1 - v) * 2 + h * max(-0.1, sin(a)) * open + 0.12, w * cos(a)];
  };
  for (let k = 0; k < 6; k++) patch(b, [0x35c9bd, 0x9af0e2, 0x35c9bd, 0xf3e4c4, 0x35c9bd, 0x2aa79f][k], WING, 16, 3, (u, v) => [shape(u, (k + v) / 6), 0.6 + 0.4 * sin(PI * v)]);
  patch(b, 0x2aa79f, WING, 12, 3, (u, v) => { const [x, y, z] = shape(u, 1); return [[x - 0.25 * (1 - v * v), 0.13 + (y - 0.13) * v, z * v], 0.8]; });
  for (const k of [0.02, 0.35, 0.68, 1]) rod(b, twig, loop(14, (a) => shape(a / tau, k)), 0.07, 0.07, BARK, 18, 4);
  const jaw = joint('jaw', b, 0.1, -0.02, 0);
  patch(jaw, 0xe46f8e, WING, 10, 8, (u, v) => { const z = (u - 0.5) * 2; return [[0.1 - 2.95 * v, -0.2 - 0.35 * (1 - z * z) * sin(PI * (0.15 + 0.8 * v)), z * (1.05 - 0.2 * v)], 0.6 + 0.4 * v]; });
  rod(jaw, twig, [[0.1, -0.16, 1.05], [-1.6, -0.18, 1.0], [-2.9, -0.15, 0.6], [-3.05, -0.15, 0], [-2.9, -0.15, -0.6], [-1.6, -0.18, -1.0], [0.1, -0.16, -1.05]], 0.09, 0.09, BARK, 18, 5);
  for (let i = 0; i < 7; i++) { const t = -0.75 + i * 0.25; leaf(b, 0xfff6df, [-2.72 + 0.25 * t * t, 0.1, t * 1.05], [-2.78 + 0.25 * t * t, -0.42, t * 1.05], 0.14, [-1, 0, 0], 0.9); }
  for (const s of sides) for (let i = 0; i < 4; i++) leaf(b, 0xfff6df, [-2.2 + i * 0.5, 0.08, s * 1.12], [-2.2 + i * 0.5, -0.38, s * 1.14], 0.14, [0, 0, s], 0.9);
  // Pie-plate eyes that never agree on a direction.
  for (const s of sides) {
    const eye = joint('eye' + s, b, -1.05, 1.12, s * 0.72);
    ball(eye, 0xfffaea, [0, 0, 0], [0.42, 0.62, 0.6], 0.1, 14, HIDE);
    rod(eye, honey, loop(14, (a) => [-0.2, 0.62 * cos(a), 0.6 * sin(a)]), 0.08, 0.08, CORD, 18, 5);
    const look = joint('look' + s, eye, -0.38, 0, 0);
    ball(look, 0x1b1226, [0, 0, 0], [0.1, 0.27, 0.26], 0, 11, GLASS); ball(look, 0xffffff, [-0.09, 0.1, 0.07], [0.04, 0.07, 0.07], 0, 5, GLASS);
    const brow = joint('brow' + s, b, -1.25, 1.85, s * 0.75);
    plank(m, brow, plum, [0, 0, -0.62], [0, 0, 0.62], 0.26, 0.16);
    ball(b, 0x1b1226, [-2.7, 0.52, s * 0.3], [0.16, 0.13, 0.12], 0, 7, HIDE);
    const horn = joint('horn' + s, b, -0.1, 0.95, s * 0.75);
    rod(horn, flax, [[0, 0, 0], [0.5, 0.75, s * 0.2], [1.3, 0.95, s * 0.1], [1.75, 1.5, s * 0.25]], 0.16, 0.04, BARK, 9, 6);
    for (let i = 0; i < 4; i++) leaf(horn, CLOTH[i + 1][0], [0.35 + i * 0.35, 0.55 + 0.13 * i, s * 0.18], [1.1 + i * 0.3, 0.1 + 0.25 * i, s * (0.7 + 0.1 * i)], 0.18, [0, 1, 0]);
    // Whisker ribbons.
    const w = joint('whisker' + s, b, -2.5, 0.25, s * 0.55);
    patch(w, 0xf2a93b, WING, 2, 14, (u, v) => [[2.9 * v, 0.3 * sin(v * 9) + (u - 0.5) * 0.24, s * (0.2 + 1.5 * sin(v * 2))], 0.8]);
  }
  for (let i = 0; i < 9; i++) { const a = PI * (i / 8 - 0.5) * 1.35; leaf(b, CLOTH[i % 7][0], [0.35, 0.3 + 0.8 * cos(a), 1.1 * sin(a)], [1.25, 0.5 + 2.1 * cos(a), 2.5 * sin(a)], 0.36, [-1, 0, 0], 0.4); }
}

function piece(m, i) {
  const { joint, patch, rod, ball, leaf } = m, [main, pale, dark] = CLOTH[i], b = joint('piece'), size = 1.32 - 0.075 * i;
  // A box of cloth over four hoops, open at both ends, with a wing at either side and a keel below.
  const body = (u, v) => { const a = u * tau, r = size * (1 + 0.13 * sin(PI * v) + 0.03 * cos(4 * a)); return [1.05 - 2.1 * v, r * 0.92 * cos(a), r * 1.05 * sin(a)]; };
  const cols = 8;
  for (let k = 0; k < cols; k++) {
    const c = i % 3 === 0 ? [main, pale][k % 2] : i % 3 === 1 ? [main, main, pale, dark][k % 4] : [pale, main, dark, main][k % 4];
    for (let row = 0; row < 2; row++) patch(b, i % 2 ? (k + row) % 2 ? main : pale : c, WING, 3, 3, (u, v) => { const q = body((k + u) / cols, (row + v) / 2); return [q, 0.62 + 0.4 * sin(PI * v) * sin(PI * u)]; });
  }
  for (const v of [0, 0.5, 1]) rod(b, v === 0.5 ? flax : twig, loop(14, (a) => body(a / tau, v)), 0.08, 0.08, v === 0.5 ? CORD : BARK, 18, 4);
  patch(b, 0x2a1838, HIDE, 12, 2, (u, v) => { const [x, y, z] = body(u, 1); return [[x + 0.3, y * v * 0.98, z * v * 0.98], 0.5]; });
  for (const s of sides) {
    const wing = joint('wing' + s, b, 0, 0.25, s * size * 0.9), span = 2.35 - 0.13 * i;
    patch(wing, main, WING, 9, 6, (u, v) => { const x = (u - 0.5) * 2; return [[x * (1.15 - 0.55 * v) + 0.45 * v, 0.5 * sin(PI * v * 0.9) + 0.06 * sin(u * 14), s * (span * v - 0.5 * v * x * x * 0.8)], 0.55 + 0.5 * v]; });
    for (const x of [-1, 0, 1]) rod(wing, twig, [[x * 1.12, 0, 0], [x * 0.85 + 0.2, 0.42, s * span * 0.5], [x * 0.55 + 0.45, 0.2, s * span * (1 - 0.35 * abs(x))]], 0.06, 0.03, BARK, 5, 4);
    // A patch of the neighbour's cloth. Nobody admits to it.
    ball(wing, CLOTH[(i + 3) % 7][0], [0.1, 0.5, s * span * 0.45], [0.42, 0.05, 0.36], 0, 8, WOOL);
    for (let k = 0; k < 3; k++) leaf(wing, k % 2 ? pale : dark, [0.45, 0.2, s * span * (0.62 + 0.14 * k)], [1.5, -0.25, s * span * (0.65 + 0.2 * k)], 0.14, [0, 1, 0]);
  }
  for (let k = 0; k < 3; k++) leaf(b, [dark, pale, main][k], [0.7 - 0.7 * k, size * 0.95, 0], [1.25 - 0.7 * k, size * 0.95 + 1.0, 0], 0.34, [0, 0, 1], 0.42);
  // The crew has cut itself a hole to argue through.
  rod(b, honey, loop(12, (a) => [-0.35 + 0.42 * cos(a), size * 0.86 - 0.05 * cos(2 * a), 0.42 * sin(a)]), 0.09, 0.09, CORD, 14, 5);
  mate(m, b, 'crew', CREW[i], [-0.35, size * 0.72, 0]);
  // The knot of the belt, always on the side you can see. A big silly bow, faces -x.
  const knot = joint('knot', undefined, -1.4, 0.6, 0);
  for (const s of sides) rod(knot, flax, [[0, 0, 0], [0.12, 0.12, s * 0.8], [0.7, 0.2, s * 1.35]], 0.12, 0.08, CORD, 6, 5);
  const bow = joint('bow', knot);
  ball(joint('core', bow), AMBER, [0, 0, 0], [0.5, 0.5, 0.5], 0, 12, GLASS);
  for (const s of sides) { rod(bow, 0xc7a676, [[-0.1, 0, 0], [-0.25, 0.55, s * 0.55], [-0.15, 0.3, s * 1.15], [-0.25, -0.12, s * 0.75], [-0.1, 0, 0]], 0.13, 0.13, CORD, 12, 6); rod(bow, 0xc7a676, [[-0.1, 0, 0], [-0.3, -0.6, s * 0.35], [-0.2, -1.15, s * 0.62]], 0.13, 0.05, CORD, 6, 6); }
}

export function buildKite(m) {
  head(m);
  for (let i = 0; i < LENGTH; i++) piece(tagged(m, '_' + i), i);
  const { joint, patch, rod, leaf } = m;
  // Cloth between the pieces: a hose that is stretched every frame.
  for (let i = 0; i < LENGTH; i++) {
    const link = joint('link' + i);
    rod(link, CLOTH[i][2], [[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], 0.52, 0.46, WOOL, 5, 9);
    for (const k of [0.25, 0.75]) rod(link, cream, loop(10, (a) => [0.56 * cos(a), k, 0.56 * sin(a)]), 0.05, 0.05, CORD, 12, 4);
  }
  const tail = joint('tail');
  patch(tail, 0xf2a93b, WING, 3, 20, (u, v) => [[4.2 * v, 0.35 * sin(v * 8) * v, (u - 0.5) * (0.9 - 0.5 * v) + 0.5 * sin(v * 5) * v], 0.75 + 0.2 * sin(v * 30)]);
  for (let k = 0; k < 5; k++) for (const s of sides) leaf(tail, CLOTH[(k * 2) % 7][0], [0.6 + 0.75 * k, 0.35 * sin((0.6 + 0.75 * k) / 4.2 * 8) * k * 0.2, 0.5 * sin((0.6 + 0.75 * k) / 4.2 * 5) * k * 0.2], [0.8 + 0.75 * k, 0.45 + 0.1 * k, s * (0.75 + 0.1 * k)], 0.2, [1, 0, 0]);
}

const V = () => new Vector3(), UP = new Vector3(0, 1, 0), FRONT = new Vector3(-1, 0, 0), eyeAt = new Vector3(...CAMERA.at);
export function kite({ kind }) {
  const rig = bossRig(kind, buildKite), { parts: p, tone, root } = rig, mind = memory();
  const crews = CREW.map((_, i) => untagged(p, '_' + i));
  const at = V(), dir = V(), side = V(), top = V(), prev = V(), here = V(), prevDir = V(), basis = new Matrix4(), turn = new Quaternion();
  const face = (q, ahead) => { // ahead points from this piece to the one before it
    side.crossVectors(ahead, UP).normalize(); if (!side.lengthSq()) side.set(0, 0, 1);
    top.crossVectors(side, ahead);
    basis.makeBasis(dir.copy(ahead).negate(), top, side.negate()); // cloth faces -x
    return q.setFromRotationMatrix(basis);
  };
  const ease = Array.from({ length: LENGTH }, () => ({ q: new Quaternion(), set: false }));
  return {
    ...rig,
    pose(e, time) {
      const t = time + e.seed, parts = (e.parts ?? []).slice(0, LENGTH), down = e.down ?? -1, going = down >= 0;
      const left = parts.length ? parts.filter((x) => !x.dead).length : LENGTH, anger = 1 - left / LENGTH, w = e.s === 'tell' || e.s === 'dive' ? max(0, e.wind || (e.s === 'dive' ? 1 : 0)) : 0;
      // The head leads. When everybody else is gone it looks round for them, then drifts down.
      const lost = going ? stage(down, 0.5, 1.1) : 0, high = max(0, (root.position.y - 1.2) / root.scale.x), sink = going ? high * clamp((down - 1.1) / 1.6) ** 1.3 : 0;
      p.head.position.set(0, 0.22 * sin(t * 2.1) - sink, going ? 2.4 * sin(max(0, down - 1.1) * 3.6) * clamp((2.9 - down) * 2) : 0);
      p.head.rotation.set(going ? 0.75 * sin(max(0, down - 1.1) * 3.6 + 1) * clamp((2.8 - down) * 2) : 0.08 * sin(t * 1.7), (going ? PI * 0.8 * sin(PI * clamp((down - 0.45) / 0.9)) : 0) + 0.12 * sin(t * 1.3), 0.08 * sin(t * 2.3) - 0.12 * w + (going ? 0.35 * stage(down, 2.5, 2.8) : 0));
      p.head.scale.setScalar(1.55 + 0.15 * anger); if (going) p.head.scale.y *= 1 - 0.55 * stage(down, 2.55, 2.8);
      p.jaw.rotation.z = 0.12 + 0.14 * abs(sin(t * 4)) * (1 - w) + 0.45 * w + 0.3 * anger * abs(sin(t * 6)) + 0.35 * lost;
      const shut = going ? stage(down, 2.6, 2.8) : 0;
      for (const s of sides) {
        const dizzy = going && down > 1 ? t * 9 * s : 0;
        p['look' + s].position.set(-0.38, 0.2 * cos(dizzy || t * 0.9 + s) * (1 - w), 0.24 * sin(dizzy || t * 1.3 + s * 1.9) * (1 - w) - s * 0.1 * w);
        p['eye' + s].scale.set(1, max(0.12, 1 - shut + 0.15 * w), 1);
        p['brow' + s].rotation.set(s * (-0.15 + 0.75 * max(anger, w)) - s * 0.9 * lost, 0, 0); p['brow' + s].position.y = 1.85 - 0.28 * max(anger, w) + 0.35 * lost;
        p['horn' + s].rotation.set(s * 0.15 * sin(t * 3), 0, 0.1 * sin(t * 2.6 + s) - 0.35 * w);
        p['whisker' + s].rotation.set(0.2 * sin(t * 4 + s), s * 0.25 * sin(t * 3), 0.35 * sin(t * 5 + s));
      }
      tone('head', 0.22 * w, 0, e.flash * 0.35);

      let scaleOf = 1;
      prev.copy(p.head.position).add(at.set(0.55, 0.15, 0));
      for (let i = 0; i < LENGTH; i++) {
        const part = parts[i], n = '_' + i, j = (k) => p[k + n], m = part ? mind.of(part) : { age: -1, open: 0, hit: 0 }, dead = !!part?.dead || going;
        const wave = 0.5 * sin(t * 2.2 - i * 0.8), age = part?.dead ? m.age : going ? 9 : -1;
        if (part?.p) inside(root, part.p, here); else here.set(3.2 + 2.7 * i, 0.6 * sin(t * 1.6 - i * 0.9), 1.6 * sin(t * 1.1 - i * 0.7));
        if (dead) { // cut loose: tumbles up, unfolds, swings away on the wind like a paper bag
          const u = clamp(age / 1.5);
          j('piece').position.copy(here).add(at.set(2 * u + 5 * u * u, 2.2 * sin(PI * min(1, u * 1.5)) - 6 * u * u, (i % 2 ? 1 : -1) * (2.5 * u + 1.2 * sin(u * 9))));
          j('piece').quaternion.copy(ease[i].q); j('piece').rotateX(u * 5); j('piece').rotateZ(u * 3.4);
          j('piece').scale.setScalar(max(0.0001, 1 - stage(age, 0.9, 1.5)));
          p['link' + i].scale.setScalar(0.0001);
        } else {
          here.y += part ? 0.12 * wave : 0;
          dir.copy(prev).sub(here); if (dir.lengthSq() < 1e-4) dir.set(-1, 0, 0);
          face(turn, at.copy(dir).normalize()); ease[i].q.copy(turn);
          const size = part ? clamp(part.r / root.scale.x / 1.2, 0.9, 1.6) : 1, reach = 1.05 * size;
          j('piece').position.copy(here); j('piece').quaternion.copy(turn); j('piece').rotateX(0.16 * sin(t * 2.4 - i * 0.9)); j('piece').scale.setScalar(size * (1 + 0.1 * m.hit));
          const front = here.clone().addScaledVector(at, reach * 0.9), link = p['link' + i], gap = prev.clone().sub(front);
          link.position.copy(front); link.scale.set(1, max(0.05, gap.length()), 1); link.quaternion.setFromUnitVectors(UP, gap.normalize());
          prev.copy(here).addScaledVector(at, -reach * 0.9); prevDir.copy(at); scaleOf = size;
        }
        const hot = dead ? 0 : m.open, busy = dead ? 'panic' : hot > 0.5 ? 'pull' : m.hit > 0.2 ? 'panic' : 'argue';
        play(crews[i], 'crew', t, busy, i * 1.9, 1.15);
        for (const s of sides) j('wing' + s).rotation.x = -s * (0.12 + 0.3 * sin(t * (4.5 + 3 * anger) - i * 0.9) + 0.35 * hot);
        j('bow').scale.setScalar((0.5 + 0.85 * hot) * (1 + 0.13 * hot * sin(t * 19))); j('bow').rotation.x = (0.15 + 0.35 * hot) * sin(t * (4 + 12 * hot) + i);
        // On the outside of the belt, towards the nose, and never behind the neighbour in front.
        if (dead) j('knot').scale.setScalar(0.0001);
        else {
          inside(root, eyeAt, side).sub(here);
          at.copy(prevDir).multiplyScalar(-side.dot(prevDir)).add(side).normalize();
          j('knot').position.copy(here).addScaledVector(at, 1.36 * scaleOf); j('knot').quaternion.setFromUnitVectors(FRONT, at); j('knot').scale.setScalar(1.25 * scaleOf);
        }
        j('core').scale.setScalar(0.55 + 0.5 * hot); tone('core' + n, hot * (0.9 + 0.7 * sin(t * 13) ** 2) - 0.22 * (1 - hot), 0, m.hit * 0.8); tone('bow' + n, hot * (0.55 + 0.55 * sin(t * 13) ** 2), 0, m.hit * 0.8); tone('piece' + n, hot * 0.16, dead ? 0.3 : 0, m.hit * 0.5); for (const s of sides) tone('wing' + s + n, hot * 0.1, dead ? 0.3 : 0, m.hit * 0.4);
      }
      p.tail.position.copy(prev); p.tail.quaternion.copy(ease[max(0, lastOf(parts))].q); p.tail.rotateY(0.3 * sin(t * 2.6)); p.tail.rotateZ(0.3 * sin(t * 3.3));
      if (going) { p.tail.position.copy(p.head.position); p.tail.position.x += 0.5; }
      rig.paint.emissive.setScalar(0);
    },
    tick(dt, e) { mind.tick(dt, e.parts ?? []); },
  };
}
const lastOf = (parts) => { for (let i = parts.length - 1; i >= 0; i--) if (!parts[i].dead) return i; return parts.length ? 0 : LENGTH - 1; };
