// The bomb bully: a cast iron ball in thick red plates, a lid on a hinge at the back, a gooseneck fuse, boots on sliding legs.
// Measured off bully-bomb.png: star tip to sole 737 px = 7.05 units. Everything is drawn standing at rest in his own space
// (soles on y = 0, facing +z) and moved into the space of its joint by `add`.
//
// Joints: all (the whole of him) > body (middle of the ball) > petal0..7 (the plates of the lower shell, 0 = face, 4 = key),
//   lid (hinge line at the back) > fuse0..4 > star, key, gear, spring; all > legL/legR (ankle) and bootL/bootR.
// Lights of his own (`glow`): core and lidCore behind the seams, bowl inside, star and ember. All plain colors set by acting.js.
import * as T from 'three';
import { Board, at, circle, cog } from '../kit/solid.js';
import { screw, rivet, key, pin, nut } from '../kit/hardware.js';
import { makeFace } from '../kit/face.js';
import { marks } from './marks.js';
const { sin, cos, PI, sqrt, max } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
export const TALL = 7.05, MID = 3.04, HINGE = [0, 3.95, -2.06], HIP = [1.15, 1.6, 0], ANKLE = 0.97, LEG = 1.9; // a leg slides into itself and into him: acting.js sets how much of LEG shows
// Half his width at each height: collar, lid rim | belt | shoulder, waist, bilge, keel.
const TOP = [[0.99, 4.95], [1.89, 4.01]], RINGS = [[1.92, 3.85], [2.13, 3.04], [1.87, 2.19], [1.16, 1.26]];
const R = 1 / cos(PI / 8); // eight flat sides; their corners stand out this much further than their middles
const ring = (a, y, n = 16) => Array.from({ length: n }, (_, i) => { const q = (i * PI) / 8; return [sin(q) * a * (i % 2 ? R : 1), y, cos(q) * a * (i % 2 ? R : 1)]; });
export const HULL = [...ring(...RINGS[0]), ...ring(...RINGS[1]), ...ring(...RINGS[2]), ...ring(1.13, 1.23), ...ring(...TOP[0]), ...ring(...TOP[1])].map((p) => V(...p)); // what may touch the floor
// What a boot may not enter, as planes [normal, distance, moves with the petals] around the middle of the ball: the ball, the face plate, the key plate.
const box = (x, y0, y1, z0, z1) => [[1, 0, 0, x], [-1, 0, 0, x], [0, 1, 0, y1 - MID], [0, -1, 0, MID - y0], [0, 0, 1, z1], [0, 0, -1, -z0]].map(([a, b, c, d]) => [V(a, b, c), d, 0]);
export const SOLIDS = [
  [[V(0, -1, 0), MID - 1.23, 0], [V(0, 1, 0), 3.85 - MID, 0], ...[0, 1, 2].flatMap((i) => Array.from({ length: 8 }, (_, k) => { const [[a1, y1], [a0, y0]] = [RINGS[i], RINGS[i + 1]], q = (k * PI) / 4, l = Math.hypot(y1 - y0, a1 - a0), h = (y1 - y0) / l, n = V(sin(q) * h, (a0 - a1) / l, cos(q) * h); return [n, n.dot(V(sin(q) * a0, y0 - MID, cos(q) * a0)), i < 2 ? 1 : 0]; }))],
  box(1.285, 1.87, 4.4, 1.5, 2.25), box(1.05, 1.75, 3.85, -2.31, -1.5),
];
export const PETALS = Array.from({ length: 8 }, (_, i) => ({ q: (i * PI) / 4, out: [sin((i * PI) / 4), 0, cos((i * PI) / 4)] }));
export const SOLE = [0.735, -0.75, 1.13, 1.38]; // of a boot: half width, heel, where the nose begins, tip
const FUSE = [[0.34, 5.1, 0], [0.35, 5.45, -0.03], [0.33, 5.78, -0.08], [0.16, 6.03, -0.12], [-0.08, 6.17, -0.1], [-0.3, 6.23, 0.0]], STAR = [-0.31, 6.23, 0.1];

// One armour plate, four corners on the outside (counterclockwise from out there). Each edge of it has its own chamfer:
// w how wide, turn = the angle to the neighbour (a ridge is one broad facet shared by both), gap, worn = how much its paint has suffered.
function plate(b, q, thick, edges) {
  const P = q.map((p) => V(...p)), n = P[1].clone().sub(P[0]).cross(P[3].clone().sub(P[0])).normalize(), E = P.map((p, i) => P[(i + 1) % 4].clone().sub(p).normalize()), M = E.map((e) => n.clone().cross(e));
  const inset = (g, deep) => P.map((p, i) => { const h = (i + 3) % 4, c = M[h].dot(M[i]), k = 1 - c * c; return p.clone().addScaledVector(M[h], (g[h] - g[i] * c) / k).addScaledVector(M[i], (g[i] - g[h] * c) / k).addScaledVector(n, -deep(h, i)); });
  const low = edges.map((e) => e.gap + (e.w * (1 - cos(e.turn))) / 2), down = edges.map((e) => max(0.35 * e.w, (e.w * sin(e.turn)) / 2)), none = () => 0;
  const top = inset(edges.map((e, i) => low[i] + e.w), none), band = inset(edges.map((e, i) => low[i] + e.w + 0.075), none), rim = inset(low, (h, i) => (down[h] + down[i]) / 2), foot = inset(edges.map((e, i) => low[i] + thick * Math.tan(e.turn / 2)), () => thick);
  const o = {}, quad = (l, N, k) => { const v = l.map((p, i) => b.put(p, N, o, k[i])); b.tri(v[0], v[1], v[2]); b.tri(v[0], v[2], v[3]); }, side = (l) => l[1].clone().sub(l[0]).cross(l[3].clone().sub(l[0])).normalize();
  quad(band, n, [0, 0, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, w = edges[i].worn, f = [rim[i], rim[j], top[j], top[i]], g = [foot[i], foot[j], rim[j], rim[i]];
    quad([top[i], top[j], band[j], band[i]], n, [w, w, 0, 0]); quad(f, side(f), [w, w, w, w]); quad(g, side(g), [0, 0, w * 0.6, w * 0.6]);
  }
}
// Plate k of a band between two heights. Even seams run down the middle of a side, fine and dark; odd ones are the bold ridges of the ball.
const RIDGE = { w: 0.075, turn: PI / 4, gap: 0.001, worn: 1.15 }, SEAM = { w: 0.012, turn: 0, gap: 0.006, worn: 0.15 }, FREE = { w: 0.055, turn: 0.9, gap: 0, worn: 1 }, fold = (turn) => ({ w: 0.06, turn, gap: 0.006, worn: 0.8 });
function band(b, k, [a0, y0], [a1, y1], lower = FREE, upper = FREE, thick = 0.17) {
  const pt = (i, a, y) => { const q = (i * PI) / 8, r = a * (i & 1 ? R : 1); return [sin(q) * r, y, cos(q) * r]; }, odd = k & 1;
  plate(b, [pt(k, a0, y0), pt(k + 1, a0, y0), pt(k + 1, a1, y1), pt(k, a1, y1)], thick, [lower, odd ? SEAM : RIDGE, upper, odd ? RIDGE : SEAM]);
}
const lerp = (l, m) => l.map((v, i) => v + (m[i] - v) * 0.5);
// A light of his own: unlit, black until acting.js turns `color` up. `shade(p)` 0..1 paints where it is hot.
function lamp(geometry, shade, more) {
  const P = geometry.attributes.position, c = new Float32Array(P.count * 3), p = V(); for (let i = 0; i < P.count; i++) c.fill(shade(p.fromBufferAttribute(P, i)), i * 3, i * 3 + 3);
  geometry.setAttribute('color', new T.BufferAttribute(c, 3));
  return new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, color: 0, ...more }));
}
const wobble = (p) => 0.62 + 0.38 * sin(p.x * 5.1 + sin(p.y * 4.3) * 2) * sin(p.z * 4.7 + p.y * 3.1);
// The wall of the bowl, and eight slots in the baffle.
function grate() {
  const g = lathe([[1.5, 3.345], [1.52, 3.52], [1.53, 3.74]]), p = [...g.attributes.position.array], I = [...g.index.array];
  for (let i = 0; i < 8; i++) { const q = ((i + 0.5) * PI) / 4, k = p.length / 3; for (const [d, r] of [[-1, 0.98], [1, 0.98], [1, 1.4], [-1, 1.4]]) p.push(sin(q) * r + cos(q) * 0.07 * d, 3.344, cos(q) * r - sin(q) * 0.07 * d); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(p, 3)); r.setIndex(I); r.computeVertexNormals(); return r;
}
// Light in the seams that never open: thin strips down in the grooves. k = seam round him, from and to = [half width, height].
const corner = (k, [a, y]) => { const q = (k * PI) / 8, r = a * (k & 1 ? R : 1); return V(sin(q) * r, y, cos(q) * r); };
function groove(list, p, q) { const o = p.clone().add(q).setY(0).normalize(), t = q.clone().sub(p).normalize(), n = o.addScaledVector(t, -o.dot(t)).normalize(), w = t.clone().cross(n).multiplyScalar(0.013), d = n.multiplyScalar(-0.016); for (const [a, s] of [[p, 1], [q, 1], [q, -1], [p, 1], [q, -1], [p, -1]]) list.push(a.clone().add(d).addScaledVector(w, s)); }
const strips = (list) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap((p) => p.toArray()), 3)); return g; };
const lathe = (line, n = 32) => new T.LatheGeometry(line.map((p) => new T.Vector2(...p)), n);

export function makeModel() {
  const W = { all: [0, 0, 0], body: [0, MID, 0], lid: HINGE, spring: [0, 3.36, 0], gear: [1.16, 3.42, 0.0], gear2: [1.03, 3.42, 0.53], star: STAR }, nodes = [], parts = [], b = new Board();
  const node = (name, parent, shade = name, turn) => { const w = W[name], p = W[parent] ?? [0, 0, 0]; nodes.push({ name, parent, at: w.map((v, i) => v - p[i]), shade, ...(turn ? { turn } : {}) }); };
  const shift = (name, g) => g.translate(...W[name].map((v) => -v));
  // Lifts the board into a joint. `spin`: [middle, direction] of turned metal, in his own space.
  const add = (name, kind, label, o = {}) => { const p = b.take(name, kind, label, o); shift(name, p.geometry); parts.push(p); return p; };
  const own = (name, mesh, label) => { shift(name, mesh.geometry); mesh.name = label; parts.push({ node: name, mesh, name: label }); return mesh; };
  const local = (name, p) => p.map((v, i) => v - W[name][i]);
  node('all', undefined); node('body', 'all');
  PETALS.forEach(({ out }, i) => { W['petal' + i] = [out[0] * 1.8, RINGS[2][1], out[2] * 1.8]; node('petal' + i, 'body', 'body'); });
  node('lid', 'body'); node('spring', 'body', 'body'); node('gear', 'body', 'body'); node('gear2', 'body', 'body');
  for (let i = 0; i < 5; i++) { W['fuse' + i] = FUSE[i]; node('fuse' + i, i ? 'fuse' + (i - 1) : 'lid', 'fuse'); }
  node('star', 'fuse4');

  // ---- the lower shell: eight petals of four plates round a fixed keel
  for (let i = 0; i < 8; i++) for (const [lo, hi] of [[2, 1], [1, 0]]) { for (const k of [2 * i - 1, 2 * i]) band(b, k, RINGS[lo], RINGS[hi], hi ? fold(0.36) : fold(0.55), hi ? fold(0.55) : FREE); if (hi === 0) add('petal' + i, 'red', 'plate'); }
  for (let k = 0; k < 16; k++) if (![3, 4, 11, 12].includes(k)) band(b, k, RINGS[3], RINGS[2], FREE, fold(0.36));
  // Under each arm of the ball one wide plate with an arch for the leg; between them the keel is cut back to let the legs swing.
  const arch = (r, y = 0.24) => [...Array.from({ length: 11 }, (_, i) => { const q = PI - (i / 10) * PI; return [cos(q) * r, y + sin(q) * r]; })], cheek = (s) => { const n = V(s * 0.795, -0.607, 0), v = V(s * 0.607, 0.795, 0); return new T.Matrix4().makeBasis(v.clone().cross(n), v, n).setPosition(s * 1.15, 1.26, 0); };
  for (const s of [-1, 1]) b.plate([[-0.476, 0.006], [-0.36, 0.006], ...arch(0.36), [0.36, 0.006], [0.476, 0.006], [0.77, 1.16], [-0.77, 1.16]], -0.17, 0, { at: cheek(s), bevel: 0.045, band: 0.06 });
  b.block([...ring(1.13, 1.23), ...ring(1.0, 1.38)].map(([x, y, z]) => [max(-0.95, Math.min(0.95, x)), y, z]), { bevel: 0.04 });
  add('body', 'red', 'keel');
  // Mating faces without teeth: a black gasket below, a steel ring above.
  const eight = (a) => ring(a, 0).filter((_, i) => i & 1).map(([x, , z]) => [x, -z]), flat = at(0, 0, 0, -PI / 2, 0, 0);
  b.plate(eight(1.86), 3.7, 3.945, { at: flat, bevel: 0.035 }, [circle(1.53, 32)]); add('body', 'black', 'gasket');
  b.plate(eight(1.85), 3.98, 4.06, { at: flat, bevel: 0.02 }, [circle(1.58, 32)]); add('lid', 'steel', 'lid ring');

  // ---- inside: a baffle, the powder drum in its coil spring, two gears that the key drives
  b.turned([[1.62, 3.26], [1.62, 3.34, 1], [0, 3.34]], 40); add('body', 'steel', 'baffle', { axis: [[0, 3.3, 0], [0, 1, 0]] });
  b.turned([[0.6, 3.3], [0.6, 3.94, 1], [0.55, 3.99, 1], [0.34, 3.99, 1], [0.32, 4.1], [0.32, 4.2, 1], [0.27, 4.23, 1], [0.2, 4.23, 1], [0.2, 4.08]], 20); add('body', 'black', 'powder drum');
  for (const y of [3.44, 3.82]) b.turned([[0.6, y - 0.05], [0.635, y - 0.04, 1], [0.635, y + 0.04, 1], [0.6, y + 0.05]], 20); add('body', 'brass', 'hoops', { axis: [[0, 3.6, 0], [0, 1, 0]] });
  b.plate([[-0.16, 3.48], [0.16, 3.48], [0.16, 3.78], [-0.16, 3.78]], 0.56, 0.65, { bevel: 0.015 }); add('body', 'yellow', 'label');
  const coil = (r, y0, y1, turns) => Array.from({ length: turns * 7 + 1 }, (_, i) => { const u = i / (turns * 7), q = u * turns * 2 * PI; return [sin(q) * r, y0 + (y1 - y0) * u, cos(q) * r]; });
  b.hose(coil(0.82, 3.4, 4.2, 4), 0.045, 5, { steps: 52 }); add('spring', 'steel', 'coil spring');
  for (const [g, r, n, q] of [['gear', 0.36, 10, 0], ['gear2', 0.24, 8, 0.2]]) {
    const [x, y, z] = W[g]; b.plate(cog(n, r * 0.78, r, 0.62, 0), 0.05, 0.15, { at: at(x, y, z, -PI / 2, 0, q), bevel: 0.012 }, [circle(r * 0.42, 8)]); add(g, 'brass', 'gear');
    b.turned([[r * 0.24, 0], [r * 0.24, 0.24, 1], [r * 0.16, 0.27, 1], [0, 0.27]], 10, { at: at(x, y, z) }); for (let i = 0; i < 3; i++) b.box(0, 0.1, r * 0.26, r * 0.16, 0.07, r * 0.52, { at: at(x, y, z, 0, (i * 2 * PI) / 3, 0), bevel: 0.01 }); add(g, 'brass', 'spokes');
  }

  // ---- the lid: one ring of plates, closed on top, lined with black
  for (let k = 0; k < 16; k++) band(b, k, TOP[1], TOP[0]);
  b.block([...ring(0.985, 4.95), ...ring(0.93, 4.8)], { bevel: 0.03 }); add('lid', 'red', 'lid');
 
  for (let i = 0; i < 5; i++) b.box(0, 0, 0, 0.12, 0.09, 1.0, { at: at(0, 4.42, 0, 0, (i * PI) / 2.5 + 0.3, 0).multiply(at(0, 0, 1.08, 0.72, 0, 0)), bevel: 0.02 }); add('lid', 'black', 'ribs');
  // The wick comes through: a brass gland over the mouth of the drum.
  b.turned([[0.13, 4.3], [0.26, 4.3, 1], [0.28, 4.34, 1], [0.28, 4.5, 1], [0.42, 4.54, 1], [0.42, 4.68, 1], [0.38, 4.72]], 20); add('lid', 'brass', 'gland', { axis: [[0, 4.4, 0], [0, 1, 0]] });
  // Collar on top, a little off the middle as on the sheet, with the socket of the fuse.
  const C = at(0.13, 4.93, 0); b.turned([[0.77, 0], [0.8, 0.03, 1], [0.8, 0.13, 1], [0.75, 0.18, 1], [0.44, 0.19], [0, 0.19]], 36, { at: C }); b.turned([[0.36, 0], [0.36, 0.06, 1], [0.32, 0.09, 1], [0.24, 0.1]], 28, { at: at(FUSE[0][0], 5.1, 0) }); add('lid', 'black', 'collar');
  for (const q of [2.2, 3.6, 5.2]) parts.push(...rivet('lid', { at: local('lid', [0.13 + sin(q) * 0.6, 5.115, cos(q) * 0.6]), out: [0, 1, 0], r: 0.055, n: 8, gap: false }));

  // ---- the hinge: three knuckles below, two above, one pin
  const [, hy, hz] = HINGE, knuckle = (x, w) => { b.turned([[0.07, -w], [0.135, -w, 1], [0.15, -w + 0.02, 1], [0.15, w - 0.02, 1], [0.135, w, 1], [0.07, w]], 14, { at: at(x, hy, hz, 0, 0, -PI / 2) }); };
  for (const x of [-0.62, 0, 0.62]) { knuckle(x, 0.145); b.box(x, hy - 0.16, hz + 0.05, 0.27, 0.34, 0.12, { bevel: 0.02 }); b.box(x, hy - 0.2, hz + 0.24, 0.27, 0.22, 0.36, { bevel: 0.02 }); } add('body', 'black', 'hinge');
  for (const x of [-0.31, 0.31]) { knuckle(x, 0.145); b.block([[-1, 0], [1, 0], [1, 1], [-1, 1]].flatMap(([s, u]) => { const y = hy + 0.04 + u * 0.62, z = hz + 0.12 + u * 0.56; return [[x + s * 0.135, y, z - 0.1], [x + s * 0.135, y - 0.03, z + 0.06]]; }), { bevel: 0.018 }); } add('lid', 'black', 'hinge leaf');
  for (const x of [-0.31, 0.31]) parts.push(...rivet('lid', { at: local('lid', [x, hy + 0.42, hz + 0.348]), out: [0, 0.67, -0.74], r: 0.06, n: 10, gap: false }));
  parts.push(...pin('body', { from: local('body', [-0.76, hy, hz]), to: local('body', [0.76, hy, hz]), r: 0.07, caps: 0.12, bare: true, n: 14 }));

  // ---- the face plate on a black block, four screws standing proud of everything
  b.block([[-1, 2.0], [1, 2.0], [-1, 3.82], [1, 3.82]].flatMap(([s, y]) => [[s * 1.12, y, 2.08], [s * 1.04, y, 1.5]]), { bevel: 0.03 }); add('petal0', 'red', 'mount');
  const F = [1.285, 1.265, 0.33], [fx, fy, fc] = F, fm = [0, 3.135], Z = 2.25;
  b.plate([[-fx + fc, -fy], [fx - fc, -fy], [fx, -fy + fc], [fx, fy - fc], [fx - fc, fy], [-fx + fc, fy], [-fx, fy - fc], [-fx, -fy + fc]].map(([x, y]) => [x, y + fm[1]]), 2.04, Z, { bevel: 0.065, band: 0.1 }); add('petal0', 'yellow', 'face plate');
  [[-0.985, 0.985], [0.985, 0.985], [-0.99, -0.915], [0.99, -0.915]].forEach(([x, y], i) => parts.push(...screw('petal0', { at: local('petal0', [x, y + fm[1], Z]), r: 0.1, spin: 0.5 + i * 1.3 })));
  const f0 = local('petal0', [0, 3.176, Z]), face = makeFace('bomb', { node: 'petal0', size: 2.44, x: f0[0], y: f0[1], z: f0[2] }); parts.push(...face.parts);

  // ---- the key plate at the back, eight rivets, the key upright
  const back = at(0, 2.8, -2.0, -PI / 2, 0, 0); b.turned([[0.93, -0.5], [0.93, 0.1]], 32, { at: back }); add('petal4', 'black', 'key mount');
  b.turned([[1.02, 0.08], [1.05, 0.11, 1], [1.05, 0.25, 1], [1.0, 0.3, 1], [0.9, 0.305, 0], [0, 0.305]], 40, { at: back }); add('petal4', 'red', 'key plate');
  for (let i = 0; i < 8; i++) { const q = (i * PI) / 4; parts.push(...rivet('petal4', { at: local('petal4', [sin(q) * 0.83, 2.8 + cos(q) * 0.83, -2.305]), out: [0, 0, -1], r: 0.085, n: 12 })); }
  const k = key('bomb', { parent: 'petal4', at: local('petal4', [0, 2.8, -2.305]), out: [0, 0, -1], size: 1.98, spin: PI / 2 }); k.node.shade = 'body'; nodes.push(k.node); parts.push(...k.parts);

  // ---- the fuse: five links of a ribbed gooseneck, each with a ball end inside the next
  // At rest they make one smooth bent pipe; a slim ring sits on each joint and hides how it opens.
  const pipe = new T.CatmullRomCurve3(FUSE.map((p) => V(...p))), FR = 0.245, way = (u) => new T.Matrix4().compose(pipe.getPoint(u), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), pipe.getTangent(u)), V(1, 1, 1));
  for (let i = 0; i < 5; i++) {
    b.hose([0, 0.25, 0.5, 0.75, 1].map((u) => pipe.getPoint((i + u) / 5).toArray()), FR, 16, { steps: 4 });
    if (i) { const M = way(i / 5); b.turned([[0, -FR + 0.005], [0.17, -0.17], [FR - 0.004, 0]], 16, { at: M }); b.turned([[FR - 0.01, -0.045], [FR + 0.016, -0.03, 0.6], [FR + 0.016, 0.03, 0.6], [FR - 0.01, 0.045]], 16, { at: M }); }
    add('fuse' + i, 'black', 'fuse');
  }
  { const M = way(1), a = pipe.getPoint(1), d = pipe.getTangent(1); b.turned([[0.22, -0.1], [0.285, -0.08, 1], [0.285, 0.07, 1], [0.24, 0.11, 1], [0, 0.12]], 16, { at: M }); add('fuse4', 'brass', 'cap', { axis: [a.toArray(), d.toArray()] }); }
  // ---- the star: six crooked points round a high ridge, the same on both sides
  const [sx, sy, sz] = STAR, tips = [[66, 0.96], [7, 0.86], [-59, 0.92], [-110, 0.97], [-165, 0.96], [138, 0.88]].flatMap(([a, r], i, l) => { const c = l[(i + 1) % 6][0], m = ((a + (c > a ? c - 360 : c)) / 2) * (PI / 180), q = (a * PI) / 180; return [[cos(q) * r * 1.05, sin(q) * r * 1.05], [cos(m) * 0.45, sin(m) * 0.45]]; });
  // Each facet has a worn rim along the outline; a bevel leads round to the narrow side.
  const starOn = (board, g, tz) => { for (const s of [1, -1]) for (let i = 0; i < 12; i++) {
    const half = (j) => (j % 2 ? 0.15 : 0.085), o = { at: at(sx, sy, sz + 0.14) }, c = V(0, 0, s * tz), out = (j) => V(tips[j % 12][0] * g, tips[j % 12][1] * g, s * half(j) * 0.8), A = out(i), B = out(i + 1), e = 0.035;
    const a = A.clone().multiplyScalar(1 - e / A.length()).setZ(s * (half(i) + 0.012)), d = B.clone().multiplyScalar(1 - e / B.length()).setZ(s * (half(i + 1) + 0.012)), n = d.clone().sub(a).cross(c.clone().sub(a)).normalize(); if (n.z * s < 0) n.negate();
    const m = V(B.y - A.y, A.x - B.x, 0).normalize(); if (m.dot(A) < 0) m.negate(); const I = [a.clone().lerp(c, 0.1), d.clone().lerp(c, 0.1)], put = (v, w, N = n) => board.put(v, N, o, w), face = (l) => { for (let k = 2; k < l.length; k++) { const [p, q, r] = [l[0], l[k - 1], l[k]], P = (x) => V(board.pos[x * 3], board.pos[x * 3 + 1], board.pos[x * 3 + 2]), N = V(board.nor[p * 3], board.nor[p * 3 + 1], board.nor[p * 3 + 2]); if (P(q).sub(P(p)).cross(P(r).sub(P(p))).dot(N) > 0) board.tri(p, q, r); else board.tri(p, r, q); } };
    const y = [put(a, 1), put(d, 1), put(I[1], 0), put(I[0], 0), put(a.clone().lerp(c, 0.95), 0.1), put(d.clone().lerp(c, 0.95), 0.1), put(c, 0.8)], z = [put(A, 1, m), put(B, 1, m)];
    face([y[0], y[1], y[2], y[3]]); face([y[3], y[2], y[5], y[4]]); face([y[4], y[5], y[6]]); face([y[0], y[1], z[1], z[0]]);
    if (s > 0) face([z[0], z[1], put(B.clone().setZ(-B.z), 1, m), put(A.clone().setZ(-A.z), 1, m)]);
  } };
  starOn(b, 1, 0.34); add('star', 'yellow', 'star');

  // ---- boots and legs. A chrome rod stands on a ball in each boot and slides up through a ball in the keel.
  for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
    const B = 'boot' + n, L = 'leg' + n, x = HIP[0] * s; W[B] = [x, 0, 0]; W[L] = [x, ANKLE, 0]; node(B, 'all'); node(L, 'all', B);
    const foot = (w, back, mid, tip, y, nose = 0.82) => [[-w, y, back], [w, y, back], [w, y, mid], [w * nose, y, tip], [-w * nose, y, tip], [-w, y, mid]], O = { at: at(x, 0, 0) };
    b.plate(foot(...SOLE, 0).map(([X, , z]) => [X, -z]), 0.03, 0.1, { at: at(x, 0, 0, -PI / 2, 0, 0), bevel: 0.02 });
    for (let i = 0; i < 5; i++) b.box(0, 0.022, -0.5 + i * 0.36, 1.12, 0.044, 0.2, { ...O, bevel: 0.012 }); add(B, 'black', 'sole');
    // Broad flat planes: a low block with a steep nose, a square block on top that reaches up to the belly.
    b.block([...foot(0.725, -0.74, 1.12, 1.36, 0.09), ...foot(0.72, -0.735, 1.1, 1.33, 0.48), ...foot(0.585, -0.66, 0.52, 0.64, 0.86, 0.86)], { ...O, bevel: 0.05, band: 0.08 });
    b.block([[1, 0.84], [0, 1.21]].flatMap(([u, y]) => [-1, 1].flatMap((d) => [[d * (0.49 + 0.045 * u), y, -0.54 - 0.06 * u], [d * (0.49 + 0.045 * u), y, 0.42 + 0.06 * u]])), { ...O, bevel: 0.05, band: 0.08 }); add(B, 'blue', 'boot');
    b.turned([[0.33, 1.2], [0.33, 1.222, 1], [0.3, 1.23, 1], [0.24, 1.24], [0.235, 1.33, 0.6], [0.2, 1.35, 0.6], [0.14, 1.35]], 20, O); add(B, 'black', 'cuff');
    for (const d of [-1, 1]) parts.push(...screw(B, { at: local(B, [x + d * 0.513, 1.03, -0.06]), out: [d, 0.12, 0], r: 0.075, spin: d + s, n: 12, gap: false }));
    b.turned([[0.21, -0.02], [0.24, 0.02], [0.235, 0.08], [0.19, 0.16], [0, 0.23]], 14, { at: at(x, ANKLE, 0) }); add(B, 'steel', 'ankle ball', { axis: [[x, 0, 0], [0, 1, 0]] });
    b.turned([[0.15, 0], [0.15, LEG - 0.03, 1], [0.12, LEG, 1], [0, LEG]], 14, { at: at(x, ANKLE, 0) }); add(L, 'chrome', 'leg', { axis: [[x, 0, 0], [0, 1, 0]] });
    // The ball sits deep in an arch of black iron, open below: the leg swings to and fro and all the way out to the side.
    b.plate([[-0.3, -0.01], ...arch(0.3), [0.3, -0.01], [0.41, -0.01], ...arch(0.43).reverse(), [-0.41, -0.01]], -0.24, 0.05, { at: cheek(s), bevel: 0.025 }); b.box(s * 0.8, 1.72, 0, 0.3, 0.72, 0.9, { bevel: 0.04 }); add('body', 'black', 'arch');
    b.turned([[0, -0.3], [0.13, -0.27], [0.22, -0.2], [0.29, -0.08], [0.29, 0.08], [0.22, 0.2]], 16, { at: at(x, HIP[1], 0) }); add('body', 'steel', 'hip ball', { axis: [[x, HIP[1], 0], [0, 1, 0]] });
  }

  // ---- what shines through: behind the plates, under the lid, in the bowl, over the star
  const lights = {
    core: own('body', lamp(lathe([[0.9, 1.4], [1.62, 2.24], [1.87, 3.04], [1.7, 3.7]].map((p) => p)), wobble), 'core'),
    lidCore: own('lid', lamp(lathe([[1.62, 4.12], [0.78, 4.78]]), wobble), 'lid core'),
    bowl: own('body', lamp(grate(), (p) => (p.y < 3.4 ? 1 : p.y < 3.6 ? 0.35 : 0.04), { side: T.DoubleSide }), 'bowl'),
    lining: own('lid', lamp(lathe([[0, 4.75], [0.5, 4.74], [0.74, 4.72], [1.1, 4.42], [1.55, 4.04]]), (p) => 0.06 + 0.94 * max(0, 1 - Math.hypot(p.x, p.z) / 1.5) ** 1.4), 'lining'),
    haze: own('body', lamp(lathe([[1.5, 3.5], [1.44, 3.75], [1.36, 3.95], [1.24, 4.1], [1.0, 4.28], [0.6, 4.42]]), (p) => max(0, 1 - (p.y - 3.5) / 0.92) ** 1.8, { transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 'haze'),
    mouth: own('body', lamp(lathe([[0.2, 4.16], [0, 4.16]], 20), () => 1), 'mouth'),
  };
  // The strips of the petals are one mesh; acting.js moves its corners along with the petals (`petal` says whose each is).
  const lines = [], lidLines = []; for (let i = 0; i < 8; i++) { const from = lines.length; for (const [lo, hi] of [[2, 1], [1, 0]]) groove(lines, corner(2 * i, RINGS[lo]), corner(2 * i, RINGS[hi])); for (const h of [1, 2]) for (const k of [2 * i - 1, 2 * i]) groove(lines, corner(k, RINGS[h]), corner(k + 1, RINGS[h])); groove(lidLines, corner(2 * i, TOP[1]), corner(2 * i, TOP[0])); for (let j = from; j < lines.length; j++) lines[j].petal = i; }
  lights.lines = own('body', lamp(strips(lines), () => 1, { side: T.DoubleSide }), 'seam light'); lights.lines.frustumCulled = false;
  lights.lines.userData.rest = lines.map((p) => ({ i: p.petal, p: p.clone().sub(V(...W['petal' + p.petal])) }));
  lights.lidLines = own('lid', lamp(strips(lidLines), () => 1, { side: T.DoubleSide }), 'lid seam light');
  lights.star = (() => { const B = new Board(); starOn(B, 1.015, 0.358); const g = B.take('star', 'yellow').geometry; for (const n of ['edge']) g.deleteAttribute(n); return own('star', lamp(g, (p) => max(0.12, 1 - Math.hypot(p.x - sx, p.y - sy) * 1.05), { transparent: true, blending: T.AdditiveBlending, depthWrite: false }), 'star heat'); })();
  for (const m of Object.values(lights)) m.castShadow = m.receiveShadow = false;
  return { nodes, parts, face, lights, marks: marks(nodes, parts, { local, tips: tips.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, 0.14]) }), sockets: [
    { fx: 'fuse', node: 'star', live: 'burn', o: { at: [0, 0, 0.46], r: 0.24 } },
    { fx: 'stars', node: 'body', live: 'dizzy', o: { at: [0, 2.7, 0], r: 1.5, size: 0.36 } },
  ] };
}
