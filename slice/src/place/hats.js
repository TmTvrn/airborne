// What the audience wears for the weather and the occasion. One shape per place, colors from their coats.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cos } from '../core/math.js';

function tint(geometry, shade) {
  const { position: p, uv } = geometry.attributes, colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) colors.fill(typeof shade === 'function' ? shade(uv.getX(i), uv.getY(i)) : shade, i * 3, i * 3 + 3);
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

const SHAPES = {
  // They were asleep. The tip falls over to one side and ends in a bobble.
  nightcap() {
    const cone = new T.ConeGeometry(0.5, 1.5, 6, 3, true).translate(0, 1.05, 0), p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = Math.max(0, (p.getY(i) - 0.5) / 1.3); p.setX(i, p.getX(i) + 1.05 * t * t); p.setY(i, p.getY(i) - 0.85 * t * t); }
    return [tint(cone, (u, v) => (Math.floor(v * 3.01) % 2 ? 0.62 : 1.25)), tint(new T.SphereGeometry(0.17, 4, 3).translate(1.06, 0.92, 0), 1.7)];
  },
  // A leaf on a stick. It is not helping.
  umbrella() {
    const top = new T.ConeGeometry(1.15, 0.55, 8, 2, true), p = top.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); if (p.getY(i) < -0.2) p.setY(i, p.getY(i) - 0.13 * Math.abs(cos(a * 4))); }
    top.translate(0, 1.55, 0);
    return [tint(top, (u, v) => (Math.floor(u * 8.01) % 2 ? 0.72 : 1.2) * (0.7 + 0.5 * v)), tint(new T.CylinderGeometry(0.035, 0.035, 1.7, 4).translate(0, 0.95, 0), 0.35)];
  },
  // It is somebody's birthday, after all.
  party() {
    return [tint(new T.ConeGeometry(0.36, 1.05, 7, 3, true).translate(0, 0.95, 0), (u, v) => (Math.floor(v * 3 + u * 2) % 2 ? 0.55 : 1.6)), tint(new T.SphereGeometry(0.15, 5, 3).translate(0, 1.5, 0), 1.8)];
  },
};
const made = {};
export const hat = (name) => (made[name] ??= mergeGeometries(SHAPES[name]()));
