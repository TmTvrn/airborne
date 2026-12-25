// You: the intruder. Gray stand-in. The nose follows world.nose exactly: `base`, `bend` and `tip` are the three points of its curve.
// make(ctx) → { root, pose(world, time), tick(dt, world) }
import * as T from 'three';
import { makeBellows } from './bellows.js';
import { KIND, YOU, BONE } from '../core/config.js';
import { V, UP, PI, clamp, cos, ease, exp, mix, sin, sqrt, atan2 } from '../core/math.js';
const HIDE = '#d9bd8e', DARK = '#a07a4e', TEAL = '#2f8f93', RINGS = 22, isGlass = (i) => i > 3 && i < 18 && i % 5 > 2;
export function makeHero() {
  const root = new T.Group(), head = new T.Group(), mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...o }), hide = mat(HIDE), dark = mat(DARK);
  const add = (geo, m, parent, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  root.add(head); add(new T.IcosahedronGeometry(6, 2), hide, root, -9.5, 4).scale.set(1.15, 1, 1.05);
  const n = 150, strip = new T.ConeGeometry(0.62, 2.6, 4), O = new T.Object3D(), C = new T.Color(); strip.translate(0, 1, 0);
  const mane = new T.InstancedMesh(strip, new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), n); mane.castShadow = true; root.add(mane);
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, r = sqrt(1 - y * y), u = V(cos(a) * r, y, sin(a) * r); O.position.copy(u).multiply(V(6.7, 5.8, 6.1)).add(V(-9.5, 4)); O.quaternion.setFromUnitVectors(UP, u.add(V(-0.7, -0.9)).normalize()); O.scale.setScalar(0.8 + (i % 6) * 0.09); O.updateMatrix(); mane.setMatrixAt(i, O.matrix); mane.setColorAt(i, C.set([HIDE, DARK, TEAL][i % 7 === 0 ? 2 : i % 2])); }
  add(new T.IcosahedronGeometry(3.2, 2), hide, head).scale.set(1, 0.95, 1.1); const lids = [];
  for (const s of [-1, 1]) {
    const ear = add(new T.ConeGeometry(2, 4.6, 5), mat('#c4822f'), head, -1.6, 2.4, s * 3.2); ear.scale.x = 0.3; ear.rotation.set(s * 1.05, 0, 0.35);
    add(new T.SphereGeometry(1.05, 14, 10), mat(BONE, { roughness: 0.2, flatShading: false }), head, 1.6, 1.7, s * 1.75); add(new T.SphereGeometry(0.5, 10, 8), mat('#10131f', { roughness: 0.1 }), head, 2.45, 1.75, s * 1.85);
    lids.push(add(new T.SphereGeometry(1.16, 12, 6, 0, PI * 2, 0, PI * 0.42), dark, head, 1.6, 1.7, s * 1.75));
  }
  const paw = add(new T.SphereGeometry(1.7, 9, 7), hide, root, 1, 1.1, 6); paw.scale.set(1.2, 0.7, 1.1); for (const z of [-1, 0, 1]) add(new T.ConeGeometry(0.38, 1.3, 6), mat(BONE), root, 3, 0.9, 6 + z * 1.05).rotation.z = -PI / 2;
  const nose = makeBellows(root);
  return {
    root,
    pose(w, time) {
      const N = w.nose, t = w.t;
      root.scale.y = 1 + sin(time * 2.2) * 0.012; head.position.set(-3 - N.kick * 1.2 - w.hurt * 0.8, 7 + sin(time * 2.2) * 0.12, 0); head.rotation.set(0, -atan2(N.aim.z, N.aim.x) * 0.55, N.aim.y * 0.4 + N.charge * 0.22); for (const l of lids) l.rotation.z = -0.35 - N.charge * 0.5 - w.hurt * 0.6;
      nose(N,t);
    },
    tick() {},
  };
}
