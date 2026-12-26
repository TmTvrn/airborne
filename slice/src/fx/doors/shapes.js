// What the side doors need in their hands. All radius 1, all painted in their own colors.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI, cos, sin } from '../../core/math.js';

function pieces() {
  const all = [];
  return { add(geo, tint) { const g = geo.index ? geo.toNonIndexed() : geo, c = new T.Color(tint), n = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); all.push(g); }, done: () => mergeGeometries(all) };
}
/** One of six slices of a cake with two storeys, strawberries on top. */
export function birthday() {
  const { add, done } = pieces(), wedge = PI / 3 - 0.05, tier = (r, y, h, tint, cream) => {
    const shape = new T.Shape(); shape.moveTo(0, 0); shape.absarc(0, 0, r, 0, wedge, false); shape.lineTo(0, 0);
    const layer = (at, high, color, k = 1) => add(new T.ExtrudeGeometry(shape, { depth: high, bevelEnabled: false, curveSegments: 6 }).scale(k, k, 1).rotateX(-PI / 2).translate(0, at, 0), color);
    layer(y, h * 0.42, tint); layer(y + h * 0.42, h * 0.14, '#fff6ec', 1.01); layer(y + h * 0.56, h * 0.3, tint); layer(y + h * 0.86, h * 0.14, cream, 1.05);
    for (let i = 0; i < 2; i++) { const a = -wedge * (0.27 + 0.48 * i); add(new T.SphereGeometry(0.13, 8, 6).translate(cos(a) * r * 0.86, y + h + 0.05, sin(a) * r * 0.86), i ? '#fff6ec' : '#e8486a'); }
  };
  tier(1, 0, 0.62, '#e08a9c', '#fff6ec'); tier(0.62, 0.62, 0.5, '#c9708f', '#ffeec9');
  return done();
}
/** Round, black and homemade. The string sticks out at (0, 1.45, 0). */
export function bomb() {
  const { add, done } = pieces();
  add(new T.SphereGeometry(0.92, 14, 10), '#33203f'); add(new T.TorusGeometry(0.93, 0.07, 5, 18).rotateX(PI / 2), '#b8354c'); add(new T.CylinderGeometry(0.28, 0.34, 0.26, 10).translate(0, 0.95, 0), '#6f5a7c');
  add(new T.CylinderGeometry(0.07, 0.07, 0.45, 5).translate(0, 1.25, 0), '#f3e4c4'); add(new T.SphereGeometry(0.17, 6, 5).translate(-0.6, 0.45, 0.4), '#a08bb0');
  return done();
}
/** What a snowball is made of when there is no snow: moss, felt and somebody's hat. */
export function lump() {
  const { add, done } = pieces(); add(new T.IcosahedronGeometry(0.86, 2), '#5d3f6c');
  for (let i = 0; i < 26; i++) { const y = 1 - 2 * (i + 0.5) / 26, k = Math.sqrt(1 - y * y), a = i * 2.4; add(new T.IcosahedronGeometry(0.24 + 0.08 * sin(i * 5), 1).translate(cos(a) * k * 0.8, y * 0.8, sin(a) * k * 0.8), ['#6d4a78', '#4b7a45', '#7f5a86', '#55355f'][i % 4]); }
  return done();
}
export function pepper() { const { add, done } = pieces(); add(new T.DodecahedronGeometry(1, 0), '#ffffff'); return done(); }
/** A round tablecloth with a scalloped edge. */
export function flat() {
  const { add, done } = pieces(), n = 96, ring = (r0, r1, tint, wave = 0) => { const g = new T.RingGeometry(r0, r1, n, 1).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (wave && r > (r0 + r1) / 2) { const k = 1 + wave * Math.abs(sin(Math.atan2(z, x) * 12)); p.setX(i, x * k); p.setZ(i, z * k); } } add(g, tint); };
  ring(0, 0.8, '#8a4a60'); ring(0.8, 0.84, '#f3d9c4'); ring(0.84, 0.9, '#a85c74'); ring(0.9, 0.95, '#f3d9c4', 0.05);
  return done();
}
