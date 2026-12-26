// What the scenes need and the play does not have: sewn on the same loom as the big puppets, so it is the same felt, wood and wool.
import { YOU, AMBER } from '../core/config.js';
import { PI, cos, max, sin } from '../core/math.js';
import { puppet, tau, BARK, CORD, FELT, GLASS, HIDE, LEAF, WOOL } from '../actors/big/loom.js';

const ring = (r, y = 0, n = 16, wave = 0) => Array.from({ length: n + 1 }, (_, i) => [r * cos((i * tau) / n), y + wave * sin((i * tau * 3) / n), r * sin((i * tau) / n)]);
/** A round thing from its outline [[radius, height], ...], bottom to top. */
const turned = (m, b, color, tile, outline, cols = 26, wave = 0) => m.patch(b, color, tile, cols, outline.length - 1, (u, v) => {
  const [r, y] = outline[Math.round(v * (outline.length - 1))], a = -u * tau, k = r * (1 + wave * sin(a * 9)); return [[k * cos(a), y, k * sin(a)], 0.78 + 0.3 * v];
});
/** A felt board with rounded edges, standing on its lower edge, front towards -x. */
function board(m, b, color, wide, tall, thick = 0.16, tile = FELT) {
  for (const s of [-1, 1]) m.patch(b, color, tile, 10, 8, (u, v) => {
    const edge = max(Math.abs(2 * u - 1), Math.abs(2 * v - 1)); return [[s * thick * (edge > 0.99 ? 0.1 : 1) + 0.03 * sin(9 * u + 5 * v), v * tall, (s > 0 ? 1 : -1) * (u - 0.5) * wide], 0.85 + 0.15 * (1 - edge)];
  });
}
function cake(m, b, k = 1) {
  turned(m, b, 0xfaf0ff, GLASS, [[0, 0], [1.5 * k, 0.06 * k], [1.62 * k, 0.2 * k], [1.3 * k, 0.16 * k], [0, 0.14 * k]]);
  turned(m, b, 0xf0c68a, WOOL, [[1.12 * k, 0.16 * k], [1.18 * k, 0.4 * k], [1.18 * k, 0.8 * k], [1.05 * k, 0.95 * k], [0, 0.97 * k]]);
  turned(m, b, 0xf0a3bb, WOOL, [[1.24 * k, 0.72 * k], [1.26 * k, 0.86 * k], [1.08 * k, 1.04 * k], [0, 1.06 * k]], 30, 0.06);
  turned(m, b, 0xfff2df, WOOL, [[0.74 * k, 1.04 * k], [0.78 * k, 1.3 * k], [0.72 * k, 1.56 * k], [0, 1.6 * k]], 24, 0.04);
  for (let i = 0; i < 9; i++) { const a = (tau * i) / 9; m.ball(b, 0xc4314f, [0.98 * k * cos(a), 1.14 * k, 0.98 * k * sin(a)], [0.15 * k, 0.15 * k, 0.15 * k], 0, 8, GLASS); }
  m.rod(b, 0x8fb7d9, [[0, 1.55 * k, 0], [0, 2.1 * k, 0]], 0.08 * k, 0.08 * k, CORD, 3, 6);
  m.ball(m.joint('flame', b, 0, 2.28 * k, 0), AMBER, [0, 0, 0], [0.1 * k, 0.2 * k, 0.1 * k], 0, 8, GLASS);
}

export const PROPS = {
  /** A leaf as long as a big one is tall, lying flat along z. */
  leaf(m) {
    const b = m.joint('leaf');
    for (const s of [-1, 1]) m.patch(b, s > 0 ? 0x74a02f : 0x5a7d2c, LEAF, 10, 18, (u, v) => { const w = 1.75 * sin(PI * Math.min(1, v * 1.02)) ** 0.75 * (1 + 0.05 * sin(v * 40)), x = 2 * u - 1; return [[s * x * w, 0.42 * Math.abs(x) * w * 0.5 + 0.35 * sin(v * PI) + 0.03 * s, (v - 0.5) * 8], 0.8 + 0.3 * v]; });
    m.rod(b, 0xb7c66a, [[0, 0.02, -5], [0, 0.12, -4], [0, 0.36, 0], [0, 0.05, 4]], 0.16, 0.04, BARK, 14, 7);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = -2.8 + i, w = 1.3 * sin((PI * (z + 4.8)) / 8.4); m.rod(b, 0x9fb457, [[0, 0.3, z], [s * w * 0.6, 0.46, z + 0.5], [s * w, 0.62, z + 0.9]], 0.05, 0.02, BARK, 5, 5); }
  },
  /** Brown paper, string, a stamp, and far too heavy for whoever gets it. */
  parcel(m) {
    const b = m.joint('box'), side = (n) => { const f = [[1, 0], [0, 1], [-1, 0], [0, -1]][n]; m.patch(b, 0xc08a52, HIDE, 8, 8, (u, v) => { const x = (2 * u - 1) * 1.5, y = v * 2.6, puff = 1.5 + 0.12 * sin(PI * u) * sin(PI * v); return [[f[0] * puff + f[1] * x, y, f[1] * puff - f[0] * x], 0.75 + 0.3 * v]; }); };
    for (let i = 0; i < 4; i++) side(i);
    m.patch(b, 0xcf9a60, HIDE, 8, 8, (u, v) => [[(2 * v - 1) * 1.5, 2.6 + 0.1 * sin(PI * u) * sin(PI * v), (2 * u - 1) * 1.5], 1.05]);
    for (const k of [0, 1]) { const w = (x, y) => (k ? [x, y, 0.15] : [0.1, y, x]); m.rod(b, 0xf3e3c0, [w(-1.66, 0), w(-1.7, 1.3), w(-1.56, 2.66), w(0, 2.76), w(1.56, 2.66), w(1.7, 1.3), w(1.66, 0)], 0.09, 0.09, CORD, 26, 6); }
    for (const s of [-1, 1]) m.rod(b, 0xf3e3c0, [[0, 2.75, 0.1], [0.1, 3.25, 0.1 + s * 0.6], [0, 3.05, 0.1 + s * 0.95], [0, 2.78, 0.12]], 0.08, 0.08, CORD, 14, 6);
    m.rod(b, 0xb3263c, [[-1.68, 1.75, -1.05], [-1.68, 1.75, -0.55]], 0.26, 0.26, FELT, 3, 6); m.ball(b, 0xf6d9a4, [-1.86, 1.75, -0.8], [0.1, 0.14, 0.14], 0, 8);
  },
  balloon(m) {
    const b = m.joint('skin'); m.ball(b, 0xe0503d, [0, 1.35, 0], [1.15, 1.35, 1.15], 0, 24, HIDE, (q) => { q.x *= 1 + 0.12 * q.y; q.z *= 1 + 0.12 * q.y; return 1.1; });
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 4; m.rod(b, 0xf3c069, Array.from({ length: 13 }, (_, k) => { const h = -PI / 2 + (k * PI) / 12; return [1.17 * cos(h) * cos(a) * (1 + 0.12 * sin(h)), 1.35 + 1.37 * sin(h), 1.17 * cos(h) * sin(a) * (1 + 0.12 * sin(h))]; }), 0.035, 0.035, CORD, 14, 4); }
    turned(m, b, 0xa93427, HIDE, [[0.08, 0.02], [0.24, -0.16], [0.1, -0.06]], 10);
  },
  /** A drop, a puddle, a ball: everything that is yours. */
  goop(m) { m.ball(m.joint('drop'), YOU, [0, 0, 0], [1, 1, 1], 0, 26, GLASS, () => 1.25); },
  cloche(m) {
    const b = m.joint('dome'); turned(m, b, 0xb9c6dd, GLASS, [[2.15, 0], [2.2, 0.12], [2.05, 0.2], [2, 0.8], [1.75, 1.4], [1.25, 1.85], [0.6, 2.08], [0, 2.12]], 34);
    m.ball(b, 0xe6b24e, [0, 2.36, 0], [0.26, 0.26, 0.26], 0, 12, GLASS);
  },
  plate(m) { turned(m, m.joint('dish'), 0xf2ecff, GLASS, [[0, 0], [1.2, 0.02], [2.3, 0.26], [2.5, 0.32], [2.3, 0.34], [1.3, 0.12], [0, 0.1]], 34); },
  cake(m) { cake(m, m.joint('cake')); },
  /** One unit long, up. Stretch it along y. */
  rope(m) { const b = m.joint('line'); m.rod(b, 0xe9c88e, [[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], 0.12, 0.12, CORD, 8, 7); },
  /** Five times round the intruder, in its own coordinates. */
  bonds(m) {
    const b = m.joint('bonds'); [1.7, 2.35, 3.1, 3.75, 4.4].forEach((y, k) => m.rod(b, k % 2 ? 0xe9c88e : 0xd4ac6c, Array.from({ length: 33 }, (_, i) => {
      const a = Math.PI + (i * tau) / 32, c = cos(a), d = sin(a), n = (Math.abs(c) ** 4 + Math.abs(d) ** 4) ** -0.25; return [-7.6 + 8.1 * c * n, y + 0.35 * cos(a * 2 + k) - 0.3 * c, (7 - 0.25 * k) * d * n];
    }), 0.24, 0.24, CORD, 64, 7));
  },
  /** Tied round a nose, with a bow so that it looks nice. */
  bow(m) {
    const b = m.joint('bow'); for (const y of [-0.22, 0.22]) m.rod(b, 0xe9c88e, ring(1.08, y, 18, 0.05), 0.2, 0.2, CORD, 26, 7);
    for (const s of [-1, 1]) { m.rod(b, 0xe9c88e, [[-1.2, 0, 0], [-1.7, 0.3, s * 0.9], [-1.55, 0.2, s * 1.8], [-1.35, -0.3, s * 1.2], [-1.2, 0, 0]], 0.17, 0.17, CORD, 20, 7); m.rod(b, 0xd4ac6c, [[-1.2, 0, 0], [-1.7, -0.6, s * 0.5], [-1.4, -1.6, s * 0.9]], 0.16, 0.12, CORD, 8, 7); }
    m.ball(b, 0xd4ac6c, [-1.25, 0, 0], [0.32, 0.32, 0.32], 0, 10, CORD);
  },
  yarn(m) {
    const b = m.joint('ball'); m.ball(b, 0xc93f6b, [0, 0, 0], [0.94, 0.94, 0.94], 0, 18, CORD);
    for (let i = 0; i < 15; i++) { const a = i * 2.4, k = 0.35 + 0.6 * ((i * 7) % 5) / 5, n = [cos(a) * k, Math.sqrt(1 - k * k), sin(a) * k], x = [n[1], -n[0], 0], l = Math.hypot(...x), u = x.map((v) => v / l), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; m.rod(b, i % 3 ? 0xe2587f : 0xa92f58, Array.from({ length: 17 }, (_, j) => { const c = (j * tau) / 16; return [0, 1, 2].map((d) => (u[d] * cos(c) + w[d] * sin(c)) * 0.97); }), 0.075, 0.075, CORD, 22, 5); }
  },
  flag(m) {
    const b = m.joint('pole'); m.rod(b, 0x8a5a36, [[0, 0, 0], [0, 3.4, 0]], 0.09, 0.07, BARK, 5, 7); m.ball(b, AMBER, [0, 3.5, 0], [0.16, 0.16, 0.16], 0, 10, GLASS);
    const c = m.joint('cloth', b, 0, 3.3, 0); for (const s of [-1, 1]) m.patch(c, 0xc93f4f, FELT, 12, 6, (u, v) => [[s * 0.03 + 0.18 * sin(u * 6) * u, -v * 1.35, u * 2.1 * (u > 0.99 ? 0.86 + 0.28 * Math.abs(v - 0.5) : 1)], 0.9 + 0.2 * u]);
    m.ball(c, 0xf5dba4, [-0.05, -0.66, 0.85], [0.14, 0.34, 0.34], 0, 12, FELT);
  },
  bomb(m) {
    const b = m.joint('bomb'); m.ball(b, 0x32243f, [0, 0, 0], [0.62, 0.62, 0.62], 0, 18, HIDE, () => 1.3); m.rod(b, 0xb98a4e, ring(0.63, 0.04, 14), 0.045, 0.045, CORD, 18, 5);
    m.rod(b, 0xe9c88e, [[0, 0.56, 0], [0.05, 0.85, 0.04], [0.2, 1.05, 0.02]], 0.06, 0.05, CORD, 6, 6); m.ball(m.joint('spark', b, 0.2, 1.1, 0.02), 0xfff0b0, [0, 0, 0], [0.16, 0.2, 0.16], 0, 9, GLASS, () => 1.4);
  },
  feather(m) { const b = m.joint('feather'); m.leaf(b, 0xf3e7ff, [0, 0.9, 0], [0, 4, 0.5], 0.55, [1, 0, 0]); m.leaf(b, 0xd9b8f0, [0, 0.9, 0], [0.05, 3.8, 0.9], 0.4, [1, 0, 0]); m.rod(b, 0xf3d9a0, [[0, 0, 0], [0, 1.5, 0], [0, 3.6, 0.4]], 0.07, 0.02, BARK, 7, 6); },
  candle(m) { const b = m.joint('wax'); turned(m, b, 0xb98247, HIDE, [[0, 0], [0.55, 0.04], [0.6, 0.16], [0.2, 0.12]], 16); m.rod(b, 0xfff0d2, [[0, 0.1, 0], [0, 1.2, 0]], 0.2, 0.17, HIDE, 4, 9); m.ball(m.joint('flame', b, 0, 1.42, 0), 0xffd873, [0, 0, 0], [0.13, 0.27, 0.13], 0, 10, GLASS, () => 1.5); },
  /** The plan of the double: everybody can see who that is meant to be. */
  plan(m) {
    const b = m.joint('sheet'); board(m, b, 0x3d5fa0, 5.4, 4, 0.05); const ink = 0xf0f4ff, x = -0.12, line = (p, r = 0.06) => m.rod(b, ink, p.map(([z, y]) => [x, y, z]), r, r, CORD, p.length * 4, 5);
    const loop = (z, y, rz, ry) => line(Array.from({ length: 13 }, (_, i) => [z + rz * cos((i * tau) / 12), y + ry * sin((i * tau) / 12)]));
    loop(0.95, 1.65, 1.05, 0.95); loop(-0.35, 2.35, 0.62, 0.6); loop(-0.5, 2.55, 0.16, 0.16); loop(-0.1, 2.55, 0.13, 0.13);
    line([[-0.75, 2.2], [-1.3, 2.1], [-1.75, 1.7], [-1.95, 1.2]], 0.13); line([[-2.3, 1.1], [-1.65, 1.0]], 0.1); for (const s of [-1, 0, 1]) line([[-0.3 + s * 0.12, 2.95], [-0.25 + s * 0.4, 3.45]]);
    for (const z of [0.35, 1.5]) line([[z, 0.85], [z, 0.45], [z - 0.3, 0.42]], 0.09); for (const s of [-1, 1]) m.rod(b, 0x9b6a3e, [[0, s > 0 ? 4.05 : -0.05, -2.9], [0, s > 0 ? 4.05 : -0.05, 2.9]], 0.13, 0.13, BARK, 4, 7);
  },
  /** A dust sheet over something large. */
  sheet(m) {
    const b = m.joint('sheet'); m.patch(b, 0xe9ddf2, FELT, 40, 14, (u, v) => { const a = -u * tau, fold = 0.5 + 0.5 * sin(a * 11 + 2 * sin(a * 3)), r = (v < 0.45 ? sin((v / 0.45) * PI / 2) : 1 + 0.12 * (v - 0.45)) * (1 + 0.1 * fold * v), y = v < 0.45 ? cos((v / 0.45) * PI / 2) * 0.4 + 0.6 : 0.6 * (1 - (v - 0.45) / 0.55); return [[r * cos(a), y + 0.06 * sin(a * 4) * v, r * sin(a)], 0.62 + 0.4 * fold]; });
  },
  /** A hole with a rim of torn floor. */
  hole(m) { const b = m.joint('hole'); m.patch(b, 0x0d0614, WOOL, 24, 2, (u, v) => [[v * cos(-u * tau), 0.03, v * sin(-u * tau)], 0.2]); for (let i = 0; i < 18; i++) { const a = (tau * i) / 18, k = 0.16 + 0.05 * sin(i * 5); m.ball(b, i % 3 ? 0x5a3566 : 0x744a78, [1.04 * cos(a), 0.02, 1.04 * sin(a)], [k, k * 0.7, k], 0, 14); } },
  cloth(m) { const b = m.joint('rag'); for (const s of [-1, 1]) m.patch(b, 0xf0c33c, FELT, 8, 8, (u, v) => [[s * 0.04 + 0.12 * sin(u * 7 + v * 3), -v * 1.1, s * (u - 0.5) * 1.3], 0.85 + 0.2 * v]); },
  apple(m) { const b = m.joint('apple'); m.ball(b, 0xc62d34, [0, 0, 0], [1, 0.92, 1], 0, 20, GLASS, (q) => { const d = Math.hypot(q.x, q.z); q.y -= 0.28 * max(0, 1 - d * 2.2) * Math.sign(q.y); return 1.1; }); m.rod(b, 0x5d3823, [[0, 0.6, 0], [0.05, 1.1, 0.1], [0.12, 1.35, 0.25]], 0.09, 0.07, BARK, 5, 6); m.leaf(b, 0x86b33a, [0.05, 1.05, 0.1], [0.1, 1.5, 1.1], 0.32, [1, 0, 0]); },
  note(m) { const b = m.joint('note'); for (const z of [0, 0.9]) { m.ball(b, 0xffd873, [0, 0, z], [0.2, 0.26, 0.34], 0, 10, FELT); m.rod(b, 0xffd873, [[0, 0.1, z + 0.28], [0, 1.4, z + 0.28]], 0.08, 0.08, CORD, 3, 6); } m.rod(b, 0xffd873, [[0, 1.4, 0.24], [0, 1.5, 1.22]], 0.13, 0.13, CORD, 3, 6); },
};

/** `at(x, y, z, { yaw, roll, pitch, size })` puts it into this picture, size may be [x, y, z]. `between(a, b)` spans a rope. The joints are in `parts`. */
export function makeProp(name) {
  const p = puppet(`prop:${name}`, PROPS[name]), { root } = p; root.name = name; root.rotation.order = 'YXZ'; root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  p.at = (x, y, z, { yaw = 0, roll = 0, pitch = 0, size = 1 } = {}) => { root.visible = true; root.position.set(x, y, z); root.rotation.set(roll, yaw, pitch); if (size.length) root.scale.set(...size); else root.scale.setScalar(size); return p; };
  p.between = (a, b, thick = 1) => { root.visible = true; root.position.copy(a); const way = root.scale.clone().subVectors(b, a), long = way.length(); root.quaternion.setFromUnitVectors(root.up, way.divideScalar(long || 1)); root.scale.set(thick, long, thick); return p; };
  return p;
}
