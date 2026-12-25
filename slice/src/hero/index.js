// You: the intruder. Gray stand-in. The nose follows world.nose exactly: `base`, `bend` and `tip` are the three points of its curve.
// make(ctx) → { root, pose(world, time), tick(dt, world) }
import * as T from 'three';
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
  const nose = new T.InstancedMesh(new T.CylinderGeometry(1, 1.12, 1, 10), new T.MeshStandardMaterial({ roughness: 0.55, flatShading: true }), RINGS); nose.castShadow = true; nose.frustumCulled = false; root.add(nose);
  const band = [new T.Color(HIDE), new T.Color(TEAL)], goo = new T.Color(YOU), glass = new T.Color('#3b2350'), food = new T.Color(), way = V();
  return {
    root,
    pose(w, time) {
      const N = w.nose, t = w.t, curve = new T.QuadraticBezierCurve3(N.base, N.bend, N.tip), len = N.base.distanceTo(N.tip), dry = N.dry;
      root.scale.y = 1 + sin(time * 2.2) * 0.012; head.position.set(-3 - N.kick * 1.2 - w.hurt * 0.8, 7 + sin(time * 2.2) * 0.12, 0); head.rotation.set(0, -atan2(N.aim.z, N.aim.x) * 0.55, N.aim.y * 0.4 + N.charge * 0.22); for (const l of lids) l.rotation.z = -0.35 - N.charge * 0.5 - w.hurt * 0.6;
      const lump = N.fired < 0.16 ? mix(0.72, 1.05, N.fired / 0.16) : mix(0.02, 0.72, ease(N.charge)), big = N.fired < 0.16 ? N.last : N.charge;
      for (let i = 0; i < RINGS; i++) {
        const u = i / (RINGS - 1), see = isGlass(i), near = exp(-(((u - lump) / 0.11) ** 2)) * big; curve.getPoint(u, O.position); O.quaternion.setFromUnitVectors(UP, curve.getTangent(u, way));
        let g = 0, who = null; for (const x of N.gulps) { const k = exp(-(((u - x.u) / 0.07) ** 2)); if (k > g) { g = k; who = x.kind; } }
        let r = mix(1.75, 0.62, u ** 0.8) + (u > 0.8 ? ((u - 0.8) / 0.2) ** 1.6 * (0.85 + N.suck * 0.75) : 0) + near * 1.25 + g * 0.8; if (i % 3 === 1) r *= 0.86; r *= 1 + sin(u * 20 + t * 40) * 0.05 * N.suck + (N.spray ? sin(u * 14 - t * 22) * 0.05 : 0);
        O.scale.set(r, (len / RINGS) * 1.15, r); O.updateMatrix(); nose.setMatrixAt(i, O.matrix); const flow = see && N.spray ? 0.55 + 0.45 * sin(u * 30 - t * 30) : 0;
        C.copy(see ? glass : band[i % 5 === 0 ? 1 : 0]).lerp(goo, see ? clamp(Math.max(near * 2.2, flow, 0.18)) : clamp(near * 0.35)); if (i > RINGS - 3) C.copy(goo).lerp(band[1], dry ? 0.9 : 0.25); if (who) C.lerp(food.set(KIND[who].color), clamp(g * (see ? 1.4 : 0.4))); nose.setColorAt(i, C);
      }
      nose.instanceMatrix.needsUpdate = nose.instanceColor.needsUpdate = true;
    },
    tick() {},
  };
}
