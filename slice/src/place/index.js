// Their home, its light and its crowd. Gray stand-in.
// makePlace({ scene, renderer }) → { tick(world, time, dt) }. The fan between -HALF and HALF stays empty and quiet: that is where the game is read.
import * as T from 'three';
import { BONE, HALF, KIND, REACH, ROOM, YOU } from '../core/config.js';
import { PI, abs, cos, makeRandom, mix, sin, sqrt } from '../core/math.js';
export function makePlace({ scene }) {
  const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...o }), near = mat(ROOM.near), mid = mat(ROOM.mid), rnd = makeRandom(5), perch = [];
  const add = (geo, m, x = 0, y = 0, z = 0, cast = true) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
  scene.background = new T.Color(ROOM.far); scene.fog = new T.Fog(ROOM.far, 30, 125);
  const sky = new T.HemisphereLight('#ffffff', ROOM.mid, 1.5), sun = new T.DirectionalLight('#fff3dc', 2.6); sun.position.set(2, 46, 26); sun.target.position.set(22, 0, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -56, right: 56, top: 50, bottom: -50, far: 120 }); sun.shadow.bias = -0.002; scene.add(sky, sun, sun.target);
  const fan = new T.Shape(), wide = HALF + 0.1; fan.moveTo(-9, 0); for (let i = 0; i <= 28; i++) { const a = mix(-wide, wide, i / 28); fan.lineTo(cos(a) * 74, sin(a) * 74); }
  const floor = new T.ExtrudeGeometry(fan, { depth: 5, bevelEnabled: false }); floor.rotateX(PI / 2); add(floor, mat(ROOM.floor, { flatShading: false }), 0, 0, 0, false);
  for (const a of [HALF, -HALF]) add(new T.BoxGeometry(66, 0.12, 0.12), new T.MeshBasicMaterial({ color: BONE }), cos(a) * 37, 0.07, sin(a) * 37, false).rotation.y = -a;
  const ring = (r, w, color, opacity) => { add(new T.RingGeometry(r - w, r + w, 48, 1, -HALF, HALF * 2), new T.MeshBasicMaterial({ color, transparent: true, opacity }), 0, 0.07, 0, false).rotation.x = -PI / 2; }; ring(14, 0.06, BONE, 0.3); ring(28, 0.06, BONE, 0.3); ring(REACH, 0.12, YOU, 0.75);
  for (let i = 0; i < 4; i++) { const r = 26 + i * 9, R = r * 1.3 + 14; add(new T.TorusGeometry(R, 0.9 + i * 0.25, 6, 32, PI * 0.5), i < 2 ? near : mid, r, -1.5, 0, false).rotation.y = PI / 2; }
  for (const d of [-1, 1]) for (let i = d > 0 ? 5 : 0; i < 11; i++) {
    const far = 14 + i * 6.4, a0 = HALF + 0.1 + (7 + rnd(4)) / far, x = cos(a0) * far, z = d * sin(a0) * far, h = 3 + rnd(7) + i * 0.9, m = i < 4 ? near : mid, w = 5 + rnd(3.5); add(new T.CylinderGeometry(2.6 + rnd(), 1.5 + rnd(), h, 9), m, x, h / 2 - 1, z);
    add(new T.SphereGeometry(w, 14, 5, 0, PI * 2, 0, PI / 2), m, x, h - 0.6, z + d * 1.5).scale.y = 0.32; for (let k = 0; k < 9; k++) { const a = rnd(6.3), v = rnd(w * 0.75); perch.push([x + cos(a) * v, h - 0.6 + sqrt(1 - (v / w) ** 2) * w * 0.32 + 0.55, z + d * 1.5 + sin(a) * v]); }
  }
  for (let i = 0; i < 15; i++) { const h = 16 + rnd(26), a = mix(-1.25, 1.25, i / 14), r = 84 + rnd(14); add(new T.CylinderGeometry(3 + rnd(3), 5 + rnd(3), h, 9), mid, cos(a) * r, h / 2 - 3, sin(a) * r, false); }
  const crowd = new T.InstancedMesh(new T.CapsuleGeometry(0.34, 0.6, 2, 6), new T.MeshStandardMaterial({ roughness: 1 }), perch.length), O = new T.Object3D(), C = new T.Color(), ink = new T.Color(ROOM.mid), cast = ['runner', 'captain', 'brute', 'packer', 'glider']; crowd.frustumCulled = false; scene.add(crowd);
  perch.forEach((_, i) => crowd.setColorAt(i, C.set(KIND[cast[i % 5]].color).lerp(ink, 0.38)));
  return { tick(w, time) { perch.forEach(([x, y, z], i) => { O.position.set(x, y + abs(sin(time * 5 + i * 1.7)) * (i % 3 ? 0.15 : 0.7), z); O.scale.setScalar(1 + (i % 4) * 0.12); O.updateMatrix(); crowd.setMatrixAt(i, O.matrix); }); crowd.instanceMatrix.needsUpdate = true; } };
}
