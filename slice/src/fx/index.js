// Acid, goop, splats, throws, warnings, bursts. Gray stand-in, one draw call per kind.
// makeFx({ scene }) → { on(event, world), draw(world, dt) }
import * as T from 'three';
import { AMBER, BONE, FAR, KIND, RED, YOU } from '../core/config.js';
import { UP, V, cos, floor, max, min, sin, PI } from '../core/math.js';
export function makeFx({ scene }) {
  const O = new T.Object3D(), C = new T.Color(), dir = V(), bits = [], rnd = (a, b) => a + Math.random() * (b - a);
  const pool = (n, geo, m, shadow) => { const im = new T.InstancedMesh(geo, m, n); im.frustumCulled = false; im.castShadow = !!shadow; im.count = 0; im.cap = n; scene.add(im); return im; };
  const glow = (c) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.45, roughness: 0.25 }), flat = (n) => { const g = new T.CircleGeometry(1, n); g.rotateX(-PI / 2); return g; };
  const shots = pool(90, new T.IcosahedronGeometry(1, 1), glow(YOU)), throws = pool(40, new T.OctahedronGeometry(1), glow(RED), true), burst = pool(320, new T.TetrahedronGeometry(1), new T.MeshStandardMaterial({ roughness: 0.5, flatShading: true }));
  const splats = pool(26, flat(11), new T.MeshStandardMaterial({ color: YOU, roughness: 0.15, polygonOffset: true, polygonOffsetFactor: -2 })), shade = pool(60, flat(16), new T.MeshBasicMaterial({ color: '#05060f', transparent: true, opacity: 0.4, depthWrite: false }));
  const lane = new T.PlaneGeometry(1, 1); lane.rotateX(-PI / 2); lane.translate(0.5, 0, 0); const lanes = pool(12, lane, new T.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.5, depthWrite: false, side: 2 }));
  const ring = new T.RingGeometry(0.86, 1, 36); ring.rotateX(-PI / 2); const mark = pool(1, ring, new T.MeshBasicMaterial({ color: YOU, transparent: true, opacity: 0.9, depthTest: false }));
  const fill = (im, list, f) => { const n = (im.count = min(list.length, im.cap)); for (let i = 0; i < n; i++) { O.rotation.set(0, 0, 0); f(list[i], i); O.updateMatrix(); im.setMatrixAt(i, O.matrix); } im.instanceMatrix.needsUpdate = true; };
  const pop = (p, color, n, power = 9, size = 0.3) => { for (let i = 0; i < n && bits.length < 320; i++) bits.push({ p: p.clone(), v: V(rnd(-1, 1), rnd(-0.2, 1.3), rnd(-1, 1)).multiplyScalar(power * rnd(0.4, 1)), color, t: 0, life: rnd(0.45, 1), size: size * rnd(0.6, 1.5) }); };
  return {
    on(e) {
      const p = e.p ?? e.foe?.p, k = e.foe && KIND[e.foe.kind];
      if (e.type === 'gone') { pop(p, k.color, k.size > 2 ? 22 : 10, k.size > 2 ? 13 : 8, k.size > 2 ? 0.55 : 0.32); if (e.by !== 'crash') pop(p, YOU, 6, 8, 0.25); }
      if (e.type === 'hit') pop(p, YOU, 2, 6, 0.2); if (e.type === 'splash') pop(p, YOU, (14 + e.big * 26) | 0, 10 + e.big * 8, 0.34 + e.big * 0.25); if (e.type === 'drip') pop(p, YOU, 2, 4, 0.18); if (e.type === 'lob') pop(p, YOU, 8, 7, 0.25);
      if (e.type === 'boom') { pop(p, RED, 26, 17, 0.5); pop(p, AMBER, 16, 12, 0.5); } if (e.type === 'snip') pop(V(p.x, p.y + 5, p.z), BONE, 12, 6); if (e.type === 'swat') pop(p, RED, 9, 8); if (e.type === 'ouch') pop(p, RED, 14, 10, 0.35);
    },
    draw(w, dt) {
      const N = w.nose; if (N.suck > 0.5 && bits.length < 300) for (let i = 0; i < 2; i++) { dir.copy(N.aim).applyAxisAngle(UP, rnd(-0.6, 0.6)); dir.y += rnd(-0.45, 0.45); const from = N.tip.clone().addScaledVector(dir.normalize(), rnd(8, 17)); bits.push({ p: from, v: N.tip.clone().sub(from).multiplyScalar(2.6), color: BONE, t: 0, life: 0.36, size: 0.16, air: true }); }
      for (const b of bits) { b.t += dt; if (!b.air) b.v.y -= 24 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.15) { b.p.y = 0.15; b.v.multiplyScalar(0.4); b.v.y = Math.abs(b.v.y); } } for (let i = bits.length; i--; ) if (bits[i].t >= bits[i].life) bits.splice(i, 1);
      fill(shots, w.shots, (s) => { O.position.copy(s.p); O.quaternion.setFromUnitVectors(UP, dir.copy(s.v).normalize()); const k = s.big ? 1 + sin(s.t * 26) * 0.1 : 1; O.scale.set(s.r / k, s.r * (s.big ? 1.15 * k : 3), s.r / k); });
      fill(throws, w.throws, (s) => { O.position.copy(s.p); O.rotation.set(s.t * 7, s.t * 5, 0); O.scale.setScalar(s.bomb ? 1.9 : 0.85); });
      fill(burst, bits, (b, i) => { O.position.copy(b.p); O.rotation.set(b.t * 9, b.t * 7, i); O.scale.setScalar(b.size * (1 - (b.t / b.life) ** 3)); burst.setColorAt(i, C.set(b.color)); }); if (burst.instanceColor) burst.instanceColor.needsUpdate = true;
      fill(splats, w.splats, (s, i) => { const k = min(1, s.t * 9) * (s.t > 5 ? max(0.01, 6 - s.t) : 1); O.position.copy(s.p); O.position.y += i * 0.004; O.scale.set(s.r * k, 1, s.r * k * 0.92); });
      fill(shade, [...w.foes.filter((e) => e.p.y > 3.2 && e.s !== 'warn'), ...w.shots.filter((s) => s.big)], (e) => { const r = (e.kind ? KIND[e.kind].size : e.r) * 1.05; O.position.set(e.p.x, 0.12, e.p.z); O.scale.set(r, 1, r); });
      fill(lanes, w.foes.filter((e) => e.kind === 'glider'), (e) => { O.position.set(cos(e.a) * 4, 0.16, sin(e.a) * 4); O.rotation.y = -e.a; O.scale.set((FAR - 4) * (e.s === 'warn' ? min(1, e.wind * 1.4) : 1), 1, 1.7); });
      fill(mark, N.charge > 0 ? [N] : [], () => { O.position.copy(N.land); O.scale.setScalar(3 + N.charge * 4.2); });
    },
  };
}
