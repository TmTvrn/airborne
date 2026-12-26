// Whoever is inside wants out. Six patches of the coat bulge between the leaves of the back,
// each in the color of the one behind it, with two fists and a nose pressed against the wool.
import * as T from 'three';
import { V, UP, clamp, cos, exp, sin } from '../core/math.js';
import { throwCoarse } from '../skin/shadow.js';
import { about } from '../actors/about.js';
import { HIDE, PLAIN } from './cloth.js';

// Along the spine and round it. All six sit where the shoulder camera sees them.
const spots = [[-4.1, 0.42], [-5.3, 0.86], [-5.9, 0.36], [-4.0, 0.98], [-7.0, 0.72], [-7.4, 0.24]];

export function makeBelly(parent, { joint }, cloth) {
  const model = joint(new T.Group());
  model.oval(V(0, 0.12, 0), [1, 0.86, 1], '#ffffff', HIDE, UP, 12);
  for (const s of [-1, 1]) {
    model.oval(V(0.34, 0.78, 0.42 * s), [0.24, 0.2, 0.22], '#ffffff', HIDE, UP, 7);
    for (const k of [-1, 0, 1]) model.oval(V(0.5 + 0.04 * k, 0.8 - 0.06 * k * k, 0.42 * s + k * 0.12), [0.09, 0.1, 0.07], '#ffffff', HIDE, UP, 5);
    model.oval(V(-0.16, 0.86, 0.2 * s), [0.12, 0.05, 0.1], '#5b4a50', PLAIN, UP, 8);
  }
  model.oval(V(0.1, 0.96, 0), [0.17, 0.12, 0.15], '#ffffff', HIDE, UP, 8);
  // The seam strains all round.
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    model.cord([V(0.86 * cos(a), 0.4, 0.86 * sin(a)), V(1.04 * cos(a), 0.2, 1.04 * sin(a)), V(1.17 * cos(a), -0.08, 1.17 * sin(a))], 0.045, i % 2 ? '#fff0c8' : '#e8c48c', PLAIN, 2);
  }
  model.finish();
  const mesh = new T.InstancedMesh(model.group.children[0].geometry, cloth, spots.length);
  mesh.name = 'Belly';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true; throwCoarse(mesh);
  parent.add(mesh);
  const stamp = new T.Object3D(), tint = new T.Color(), size = spots.map(() => 0), who = spots.map(() => null), out = V();
  const twist = new T.Quaternion();
  return function show(list, t, dt, strain, shake) {
    mesh.count = spots.length;
    let any = false;
    spots.forEach(([x, a], i) => {
      if (list[i]) who[i] = list[i];
      // Pops up with a wobble, and is gone before the next breath once they have left through the nose.
      const want = list[i] ? 1 - 0.85 * clamp(strain * 1.3 - i * 0.05) : 0;
      size[i] += (want - size[i]) * (1 - exp(-dt * (want ? 9 : 14)));
      const u = (x + 8.3) / 6.8, r = Math.sqrt(1 - u * u) * 5.95, s = size[i];
      out.set(0.35 * u, cos(a), sin(a)).normalize();
      stamp.position.set(x, 4.5 + r * cos(a), r * sin(a));
      stamp.quaternion.setFromUnitVectors(UP, out).multiply(twist.setFromAxisAngle(UP, -0.7 + 0.5 * i));
      // Somebody always punches, never two at once.
      const punch = Math.max(0, sin(t * 5.3 + i * 2.1)) ** 6 * 0.24 + shake * 0.12 * sin(t * 39 + i);
      stamp.scale.set(1.45 * s, (1.05 + punch) * s, 1.45 * s);
      if (s < 0.02) stamp.scale.setScalar(0);
      else any = true;
      stamp.updateMatrix();
      mesh.setMatrixAt(i, stamp.matrix);
      mesh.setColorAt(i, tint.set(who[i] ? about(who[i]).color : '#ffffff'));
    });
    mesh.visible = any;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  };
}
