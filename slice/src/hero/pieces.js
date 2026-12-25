// One mesh per rigid joint, with a common atlas and vertex dye.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, UP, sin, makeRandom } from '../core/math.js';
import { LEAF, HIDE, PLAIN } from './cloth.js';

export const suede = '#cf9263',
  honey = '#f6b241',
  clay = '#ae562d',
  umber = '#633829',
  bone = '#efd2a3';
export function workshop(cloth) {
  const rnd = makeRandom(27);
  function joint(parent, x = 0, y = 0, z = 0) {
    const group = new T.Group(),
      pieces = [];
    group.position.set(x, y, z);
    parent.add(group);
    function dress(geo, color, tile) {
      const dye = new T.Color(color),
        { uv } = geo.attributes;
      const colors = [];
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i),
          v = uv.getY(i);
        const shade = (tile === LEAF ? 0.55 + 0.78 * v : 0.76 + 0.29 * v) + rnd(-0.035, 0.035);
        colors.push(dye.r * shade, dye.g * shade, dye.b * shade);
        uv.setXY(i, ((tile % 3) + 0.01 + 0.98 * u) / 3, 1 - (Math.floor(tile / 3) + 0.01 + 0.98 * (1 - v)) / 2);
      }
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      pieces.push(geo);
      return geo;
    }
    function oval(center, scale, color, tile = HIDE, axis = UP, res = 14) {
      const g = new T.SphereGeometry(1, res, Math.ceil(res * 0.67));
      g.scale(...scale);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, axis.clone().normalize()));
      g.translate(...center);
      return dress(g, color, tile);
    }
    function petal(start, end, out, width, depth, color, tile = LEAF, curl = 0.1) {
      const axis = end.clone().sub(start),
        side = axis.clone().cross(out).normalize();
      const normal = side.clone().cross(axis).normalize();
      const geo = new T.SphereGeometry(1, 10, 8),
        { position: p } = geo.attributes;
      const point = V(),
        taper = rnd(0.08, 0.28);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          u = (p.getY(i) + 1) * 0.5,
          z = p.getZ(i);
        const w = width * x * (1 + taper * (2 * u - 1)) * (1 + 0.046 * sin(32 * u));
        const h = z * depth + curl * u * u + depth * (0.38 * Math.cos(3 * x) + 0.4 * u);
        point.copy(start).addScaledVector(axis, u).addScaledVector(side, w).addScaledVector(normal, h);
        p.setXYZ(i, point.x, point.y, point.z);
      }
      geo.computeVertexNormals();
      dress(geo, color, tile);
    }
    function cord(points, radius, color, tile = PLAIN, segments = 10) {
      const path = new T.CatmullRomCurve3(points);
      dress(new T.TubeGeometry(path, segments, radius, 6, false), color, tile);
    }
    function finish() {
      if (pieces.length) {
        const m = new T.Mesh(mergeGeometries(pieces), cloth);
        m.receiveShadow = true;
        m.castShadow = true;
        group.add(m);
      }
      return group;
    }
    return { group, oval, petal, cord, finish };
  }
  return { joint, rnd };
}
