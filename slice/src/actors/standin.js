// Anybody without a body of their own yet: a plain ball in the right color and size.
// Whoever has parts also gets one ball per part, exactly where shots will hit it.
import * as T from 'three';
import { AMBER } from '../core/config.js';
import { V, max, sin } from '../core/math.js';
import { about } from './about.js';

const ball = new T.IcosahedronGeometry(1, 2), bead = new T.SphereGeometry(1, 10, 7);
const ink = new T.MeshStandardMaterial({ color: '#141024', roughness: 0.2, fog: false });

export function standIn({ kind }) {
  const { color, size } = about(kind), root = new T.Group(), at = V();
  const skin = new T.MeshStandardMaterial({ color, roughness: 0.8, fog: false });
  const hot = new T.MeshStandardMaterial({ color: AMBER, emissive: AMBER, emissiveIntensity: 0.4, roughness: 0.5, fog: false });
  const add = (geo, mat, r) => {
    const o = new T.Mesh(geo, mat);
    o.scale.setScalar(r);
    o.castShadow = true;
    root.add(o);
    return o;
  };
  const body = add(ball, skin, size * 0.8), eyes = [-1, 1].map(() => add(bead, ink, size * 0.13)), balls = new Map();
  return {
    root,
    pose(e, time) {
      const parts = e.parts ?? [], bob = sin(time * 3 + (e.seed ?? 0)) * 0.12 * size;
      // With parts of its own, the ball in the middle is only the crew.
      const r = size * (parts.length ? 0.45 : 0.8);
      body.scale.setScalar(r);
      body.position.y = bob;
      eyes.forEach((o, i) => o.position.set(-r * 0.86, bob + r * 0.3, (i * 2 - 1) * r * 0.38));
      skin.emissive.set(e.wind > 0 ? AMBER : '#ffffff');
      skin.emissiveIntensity = (e.flash ?? 0) * 0.5 + max(0, e.wind ?? 0) * 0.35;
      root.updateWorldMatrix(true, false);
      for (const o of balls.values()) o.visible = false;
      for (const [i, part] of parts.entries()) {
        const key = part.id ?? i;
        if (!balls.has(key)) balls.set(key, add(ball, skin, 1));
        const o = balls.get(key);
        o.visible = !part.dead;
        if (part.dead || !part.p) continue;
        o.material = part.open > 0.5 ? hot : skin;
        o.position.copy(root.worldToLocal(at.copy(part.p)));
        o.scale.setScalar((part.r ?? 1) / root.scale.x);
      }
    },
    tick() {},
    dispose() { skin.dispose(); hot.dispose(); },
  };
}
