// One mesh per rigid joint, with a common atlas and vertex dye.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, UP, makeRandom } from '../core/math.js';
import { addShadow, throwCoarse } from '../skin/shadow.js';
import { felt } from './felt.js';
import { LEAF, HIDE, PLAIN } from './cloth.js';

export const suede = '#cf9263',
  honey = '#f6b241',
  clay = '#ae562d',
  umber = '#633829',
  bone = '#efd2a3';
const FOLD = 0.3; // how much of the coat one point of its shadow stands for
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
        const shade = (tile === LEAF ? 1 : 0.77 + 0.36 * v) + rnd(-0.035, 0.035);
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
      felt(dress, rnd, start, end, out, width, depth, color, tile, curl);
    }
    function cord(points, radius, color, tile = PLAIN, segments = 10) {
      const path = new T.CatmullRomCurve3(points);
      dress(new T.TubeGeometry(path, segments, radius, 6, false), color, tile);
    }
    function finish() {
      if (pieces.length) {
        const m = new T.Mesh(addShadow(mergeGeometries(pieces), FOLD), cloth);
        m.receiveShadow = true;
        throwCoarse(m);
        group.add(m);
      }
      return group;
    }
    return { group, oval, petal, cord, finish };
  }
  return { joint, rnd };
}
