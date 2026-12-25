import { V, UP, sin, cos } from '../core/math.js';
import { EAR, HIDE, PETAL, PLAIN } from './cloth.js';
import { suede, honey, clay, umber, bone } from './pieces.js';

export function face(root, { joint }) {
  const face = joint(root),
    head = face.group;
  const ears = [],
    lids = [],
    crests = [],
    pupils = [];
  face.oval(V(-0.48, -0.1, 0), [3.15, 2.98, 3.21], suede, HIDE, UP, 30);
  face.oval(V(1, -0.26, 0), [2.05, 2.4, 2.75], suede, HIDE, UP, 24);
  face.oval(V(2.26, -1.5, 0), [0.7, 0.95, 2.01], '#3b1922', PLAIN, UP, 20);
  const jaw = joint(head, 1.4, -1.35, 0);
  jaw.oval(V(0.44, -0.98, 0), [1.27, 0.61, 1.93], suede, HIDE);
  jaw.oval(V(1.14, -0.56, 0), [0.6, 0.27, 1.33], '#d67b78', HIDE);
  for (const s of [-1, 1]) {
    jaw.oval(V(1.09, -0.52, 1.18 * s), [0.21, 0.27, 0.22], bone, PLAIN);
    face.oval(V(1.78, -0.28, 1.64 * s), [0.98, 1.29, 1.01], suede, HIDE);
    face.oval(V(1.28, 1.14, 1.48 * s), [1.23, 1.47, 1.36], suede, HIDE);
    const eye = V(1.99, 1.22, 1.61 * s);
    face.oval(eye, [0.92, 0.92, 0.92], '#fff1cb', PLAIN, UP, 20);
    const pupil = joint(head, ...eye);
    pupil.oval(V(0.75, 0, 0.21 * s), [0.44, 0.51, 0.48], '#794028', PLAIN);
    pupil.oval(V(0.99, 0.025, 0.31 * s), [0.28, 0.37, 0.35], '#281825', PLAIN);
    pupil.oval(V(1.24, 0.18, 0.31 * s), [0.075, 0.085, 0.09], '#ffffff', PLAIN, UP, 8);
    pupils.push(pupil.finish());
    const lid = joint(head, ...eye);
    lid.oval(V(0, 0.57, 0), [1.11, 0.79, 1.07], suede, HIDE, UP, 18);
    lid.cord([V(0.29, 0.33, -1.02), V(0.98, 0.28, -0.5), V(1.11, 0.29, 0), V(0.98, 0.31, 0.48), V(0.26, 0.35, 1)], 0.074, umber);
    lid.cord(
      [V(0.68, 1.06, -0.79 * s), V(0.83, 1.23, -0.46 * s), V(0.87, 1.18, 0.33 * s), V(0.48, 0.99, 0.82 * s)],
      0.2,
      '#4a2a23',
      HIDE,
    );
    lids.push(lid.finish());
    const ear = joint(head, -0.22, 1.52, 2.71 * s);
    ear.petal(V(-0.42, 0.12, 0), V(-1.09, -5.19, 1.01 * s), V(0, 0, s), 1.14, 0.32, clay, EAR);
    ear.petal(V(), V(1.45, -3.76, 1.38 * s), V(0.18, 0, s), 1.34, 0.33, honey, EAR);
    ears.push(ear.finish());
  }
  for (const s of [-1, 0, 1]) {
    const crown = joint(head, -0.55 - 0.26 * (1 - s * s), 2.52, s * 0.43);
    const end = V(0.38, 2.24 + 0.62 * (1 - s * s), 1.91 * s);
    crown.cord([V(), V(0.09, 1.31, 0.35 * s), end], 0.105, umber, HIDE);
    for (let i = -3; i <= 3; i++) {
      const angle = 0.82 * s + i * 0.222;
      crown.petal(
        end,
        end.clone().add(V(0.6, 1.65 * cos(angle), 1.65 * sin(angle))),
        V(0.9, 0.33, 0.21),
        0.26,
        0.14,
        i % 2 ? '#e89531' : '#f7bd59',
        PETAL,
      );
    }
    crests.push(crown.finish());
  }
  face.finish();
  jaw.finish();
  return { head, jaw: jaw.group, lids, ears, crests, pupils };
}
