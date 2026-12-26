// Music you can see. As long as a piper plays, little notes hop from it to everybody it carries,
// so nobody has to guess who is to blame. When it stops, they fall down like cutlery.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, clamp, cos, makeRandom, sin } from '../core/math.js';

const MANY = 40, COLORS = ['#d9efff', '#bfe6ff', '#f3ead6'];
function note() {
  const head = new T.SphereGeometry(0.34, 9, 7).scale(1, 0.74, 0.7).rotateZ(0.4), stem = new T.BoxGeometry(0.1, 1.25, 0.1).translate(0.27, 0.66, 0), flag = new T.BoxGeometry(0.5, 0.16, 0.1).rotateZ(-0.6).translate(0.5, 1.12, 0);
  return mergeGeometries([head, stem, flag]).translate(0, -0.4, 0);
}
export function makeNotes(batch) {
  const put = batch('notes', MANY, note(), new T.MeshStandardMaterial({ roughness: 0.55, emissive: '#7fb8e8', emissiveIntensity: 0.35 })), rnd = makeRandom(12);
  const all = Array.from({ length: MANY }, () => ({ p: V(), from: V(), to: null, age: 0, life: 0, side: 0, fall: 0 })), at = V(); let next = 0;
  function send(from, to, after = 0) { const n = all[next++ % MANY]; n.from.copy(from); n.p.copy(from); n.to = to; n.age = -after; n.life = 1.1; n.side = rnd(-2.4, 2.4); n.fall = 0; }
  return {
    on(e, w) {
      if (e.type === 'start') for (const n of all) n.life = 0;
      if (e.type === 'tune') for (let i = 0; i < 3; i++) send(at.copy(e.foe.p).setY(e.foe.p.y + 3.4), null, i * 0.16);
      if (e.type === 'ward' && e.on) { const piper = w?.foes.find((o) => o.kind === 'piper' && o.playing && !o.dead); if (piper) send(at.copy(piper.p).setY(piper.p.y + 3.4), e.foe, 0.1); }
      if (e.type === 'silence') for (const n of all) if (n.age < n.life && !n.fall) n.fall = 0.01;
    },
    draw(w, dt) {
      for (const n of all) {
        if (n.age >= n.life) continue; n.age += dt; if (n.age < 0) continue; const u = clamp(n.age / n.life);
        if (n.fall) { n.fall += dt * 34; n.p.y -= n.fall * dt; if (n.p.y < 0.3) { n.p.y = 0.3; n.fall *= -0.4; } } else if (n.to && !n.to.dead) { n.p.lerpVectors(n.from, n.to.p, u); n.p.y += 4 * sin(Math.PI * u); } else { n.p.copy(n.from); n.p.y += 4.5 * u; n.p.z += n.side * u; n.p.x += sin(n.age * 5 + n.side) * 0.5; }
        const s = 0.95 * Math.min(1, u * 7) * Math.min(1, (1 - u) * 4); put(n.p, s, s, s, COLORS[(n.side * 7 & 3) % 3], null, cos(w.t * 3 + n.side) * 0.9);
      }
    },
  };
}
