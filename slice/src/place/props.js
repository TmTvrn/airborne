// What the neighbours carry about: small, dull, and in one draw. Everything is one unit big and is held at 0,0,0.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI, V } from '../core/math.js';

const WOOD = '#7a5063', STRAW = '#b08a84', PAPER = '#c3aebf', CLOTH = '#8f78b4', DARK = '#3a2040', ROSE = '#b5738c', TIN = '#9a8ba6', SOIL = '#2b0d3a', FLAME = new T.Color('#ffd0a0').multiplyScalar(5); // brighter than any cloth: it burns
const dyed = (g, tint) => {
  const c = new T.Color(tint), n = g.attributes.position.count, colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  g.setAttribute('color', new T.BufferAttribute(colors, 3)); g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
const box = (x, y, z, w, h, d, tint) => dyed(new T.BoxGeometry(w, h, d).translate(x, y, z), tint);
const tube = (r, r2, h, y, tint, sides = 7) => dyed(new T.CylinderGeometry(r, r2, h, sides).translate(0, y, 0), tint);
const orb = (r, x, y, z, tint) => dyed(new T.SphereGeometry(r, 7, 5).translate(x, y, z), tint);
const flat = (points, tint) => dyed(new T.ShapeGeometry(new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))), tint);

const SHAPES = {
  broom: () => [tube(0.05, 0.05, 2.3, 0.2, WOOD, 5), tube(0.12, 0.42, 0.7, -1.2, STRAW, 8)],
  // A tape from here to one unit further along z.
  tape: () => [box(0, 0, 0.5, 0.14, 0.03, 1, PAPER), ...[0.2, 0.4, 0.6, 0.8].map((z) => box(0, 0.02, z, 0.14, 0.03, 0.02, DARK))],
  board: () => [box(0, 0.25, 0, 0.72, 0.9, 0.06, WOOD), box(0, 0.25, 0.05, 0.6, 0.76, 0.02, PAPER), ...[0.45, 0.3, 0.15].map((y) => box(-0.04, y, 0.07, 0.4, 0.04, 0.02, DARK))],
  post: () => [tube(0.1, 0.13, 1.5, 0.75, WOOD, 6), orb(0.17, 0, 1.55, 0, ROSE)],
  rope: () => [dyed(new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 0, 0), V(0, -0.28, 0.5), V(0, 0, 1)]), 8, 0.05, 4), ROSE)],
  // A plaque with the thing itself on it, in case anybody missed it.
  plaque: () => [box(0, 0.8, 0, 0.12, 1.6, 0.12, WOOD), box(0, 1.9, 0, 1.7, 1.2, 0.1, PAPER), orb(0.3, 0, 1.75, 0.02, DARK), ...[-0.32, 0, 0.32].map((x) => orb(0.13, x, 2.2 - Math.abs(x) * 0.35, 0.02, DARK))],
  flag: () => [tube(0.04, 0.04, 2.6, 0.9, WOOD, 5), flat([[0, 2.2], [0.95, 1.85], [0, 1.5]], ROSE)],
  tray: () => [box(0, 0, 0, 1.3, 0.08, 0.85, WOOD), ...[-0.4, 0, 0.4].flatMap((x) => [orb(0.19, x, 0.2, -0.18, STRAW), orb(0.19, x, 0.2, 0.2, ROSE)])],
  candle: () => [tube(0.3, 0.34, 0.07, 0, TIN), tube(0.09, 0.09, 0.5, 0.28, PAPER, 6), orb(0.11, 0, 0.64, 0, FLAME)],
  pillow: () => [dyed(new T.SphereGeometry(0.6, 8, 5).scale(1, 0.4, 0.75), PAPER)],
  sock: () => [flat([[-0.32, 1], [0.32, 1], [0.32, -0.2], [0.95, -0.55], [1, -0.9], [0.1, -1.05], [-0.32, -0.6]], CLOTH), flat([[-0.32, 1], [0.32, 1], [0.32, 0.72], [-0.32, 0.72]], PAPER).translate(0, 0, 0.01)],
  // Somebody is under it.
  sheet: () => [dyed(new T.ConeGeometry(1.05, 2.3, 9, 3, true).translate(0, 1.15, 0), PAPER), dyed(new T.SphereGeometry(0.5, 9, 5, 0, 2 * PI, 0, PI / 2).scale(1, 0.7, 1).translate(0, 1.75, 0), PAPER)],
  basket: () => [dyed(new T.CylinderGeometry(0.62, 0.44, 0.6, 9, 1, true), STRAW), tube(0.44, 0.44, 0.05, -0.28, WOOD, 9)],
  plates: () => Array.from({ length: 9 }, (_, i) => tube(0.55, 0.34, 0.1, i * 0.17, i % 3 ? PAPER : ROSE, 10)),
  present: () => [box(0, 0.75, 0, 1.5, 1.5, 1.5, CLOTH), box(0, 0.75, 0, 1.54, 1.52, 0.26, PAPER), box(0, 0.75, 0, 0.26, 1.52, 1.54, PAPER), orb(0.26, -0.24, 1.62, 0, PAPER), orb(0.26, 0.24, 1.62, 0, PAPER)],
  garland: () => [0, 1, 2, 3, 4].map((i) => flat([[-0.2, 0], [0.2, 0], [0, -0.5]], [ROSE, PAPER, CLOTH][i % 3]).rotateY(PI / 2).translate(0, -0.5 * (1 - (i / 2 - 1) ** 2) * 0.6, 0.1 + i * 0.2)),
  // Both of these lie on the ground: what your foot left behind, and what your goop did.
  print: () => [dyed(new T.CircleGeometry(1, 18).scale(0.95, 0.8, 1), SOIL), ...[-0.85, 0, 0.85].map((x) => dyed(new T.CircleGeometry(0.42, 12).scale(0.8, 1.15, 1).translate(x, 1.35 - Math.abs(x) * 0.32, 0), SOIL))].map((g) => g.rotateX(-PI / 2)),
  stain: () => [dyed(new T.CircleGeometry(1, 16).rotateX(-PI / 2), '#59693a'), ...[0, 1, 2, 3].map((i) => dyed(new T.CircleGeometry(0.3, 8).rotateX(-PI / 2).translate(1.1 * Math.cos(i * 1.7), 0, 1.1 * Math.sin(i * 1.7)), '#59693a'))],
};
export const PROPS = Object.keys(SHAPES);

/** All props in one draw. put(name, matrix) shows one for this picture, up to `MOST` at once. */
export function makeProps(scene) {
  const MOST = 40, shapes = PROPS.map((name) => mergeGeometries(SHAPES[name]())), points = shapes.reduce((n, g) => n + g.attributes.position.count, 0);
  const mesh = new T.BatchedMesh(MOST, points, 0, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide }));
  mesh.name = 'Things they carry'; mesh.frustumCulled = false; mesh.perObjectFrustumCulled = false; mesh.sortObjects = false; mesh.receiveShadow = true;
  const ids = new Map(PROPS.map((name, i) => [name, mesh.addGeometry(shapes[i])]));
  for (let i = 0; i < MOST; i++) mesh.setVisibleAt(mesh.addInstance(0), false);
  scene.add(mesh); let n = 0, before = 0;
  return {
    mesh,
    begin() { n = 0; },
    put(name, matrix) { if (n >= MOST) return; mesh.setGeometryIdAt(n, ids.get(name)); mesh.setMatrixAt(n, matrix); mesh.setVisibleAt(n++, true); },
    end() { for (let i = n; i < before; i++) mesh.setVisibleAt(i, false); before = n; mesh.visible = n > 0; },
  };
}
