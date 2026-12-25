import { V, UP, sin, cos } from '../core/math.js';
import { LEAF, PETAL, EAR, COAT, HIDE } from './cloth.js';
import { suede, honey, clay, umber } from './pieces.js';

// The coat spreads down the shoulders from a knot on the spine.
// Each layer can shift as one on its own hinge without updating any vertices.
function mantle(parent, { joint, rnd }) {
  const layers = [], leaves = [];
  const straw = ['#d7b489', '#d29554', '#b76941', '#cb8a56', '#e9ac53', '#e5b37a', '#be703d'];
  for (let row = 0; row < 5; row++) {
    const x = -3.75 - row * 1.49;
    const layer = joint(parent, x, 9, 0);
    const count = 9 + row * 2;
    const section = (dx, a, rise) => {
      const t = (x + dx + 8.3) / 6.8;
      const r = Math.sqrt(Math.max(0.05, 1 - t * t)) * (5.15 + rise);
      return V(dx, -4.5 + r * cos(a), r * sin(a));
    };
    for (let i = 0; i < count; i++) {
      const k = i - (count - 1) * 0.5;
      const a = (k + (row % 2 ? 0.43 : -0.09)) * 0.25 + rnd(-0.035, 0.035);
      const start = section(rnd(-0.23, 0.22), a * 0.74, 1.19 - row * 0.14);
      const end = section(-rnd(3.11, 4.14), a * 1.12 + rnd(-0.11, 0.11), 1.87 - row * 0.15 + rnd(-0.2, 0.17));
      const blue = (row === 1 && k === 3) || (row === 3 && k === 1) || (row === 4 && k === 6) || k === -row - 2;
      let color = blue ? '#568691' : row === 4 && k % 4 === 3 ? '#ab5150' : straw[Math.floor(rnd(straw.length))];
      if ((row === 1 && k === 1) || (row === 0 && k === -1)) color = '#477782';
      if (row === 2 && k === 0) color = '#a55849';
      const out = V(-0.12 * row, cos(a), sin(a));
      const width = rnd(0.94, 1.29);
      layer.petal(start, end, out, width, rnd(0.17, 0.23), color, LEAF, rnd(0.09, 0.42));
      const axis = end.clone().sub(start), side = axis.clone().cross(out).normalize();
      const up = side.clone().cross(axis).normalize();
      const center = start.clone().lerp(end, 0.52).add(layer.group.position).addScaledVector(up, 0.36);
      leaves.push({ center, up, axis: axis.divideScalar(0.56 * axis.lengthSq()), side: side.divideScalar(width) });
    }
    layers.push(layer.finish());
  }
  // Bake the overlap in the resting pose. Approximate each cupped leaf as
  // a disc so the shadow dies away softly beyond its edge as the row lifts.
  const point = V(), delta = V();
  for (const layer of layers) {
    const { position, color } = layer.children[0].geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).add(layer.position);
      let shadow = 0;
      for (const { center, axis, side, up } of leaves) {
        delta.subVectors(center, point);
        if (delta.lengthSq() > 10) continue;
        const h = delta.dot(up);
        if (h <= 0 || h > 1.58) continue;
        const r = delta.dot(axis) ** 2 + delta.dot(side) ** 2;
        if (r > 1.6) continue;
        shadow += Math.min(1, h * 5) * (1 - h / 1.58) * Math.min(1, (1.6 - r) * 1.3);
      }
      const light = 0.19 + 0.81 / (1 + 2.5 * shadow);
      color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light);
    }
  }
  return layers;
}

function paw(model, sgn, x, z, fore) {
  const y = fore ? 0.85 : 0.8,
    toe = '#ecc88e';
  model.oval(V(x, y, z), [1.64, 1, 1.49], umber, HIDE);
  for (let i = -1; i <= 1; i++) {
    const p = V(x + 1.01 - 0.16 * i * i, 0.72, z + i * 0.86);
    model.oval(p, [0.85, 0.75, 0.56], suede, HIDE);
    model.oval(p.clone().add(V(0.62, -0.16, 0)), [0.32, 0.66, 0.33], toe, PETAL, V(0.94, -0.32, 0.12 * i), 10);
  }
  model.oval(V(x - 0.45, 2, z), [1.73, 1.52, 1.52], '#fff7e1', COAT, V(-0.65, 1, -0.13 * sgn), 18);
  model.oval(V(x - 0.29, 1.69, z), [1.76, 0.52, 1.61], fore ? clay : '#893b46', EAR, V(-0.56, 1, -0.1 * sgn));
}

export function costume(root, tools) {
  const { joint } = tools,
    suit = joint(root),
    feet = joint(root);
  suit.oval(V(-8.3, 4.5, 0), [6.34, 5.06, 5.2], '#fff4dd', COAT, UP, 36);
  suit.oval(V(-5.15, 4.18, 0), [3.4, 3.96, 4.17], suede, HIDE, UP, 24);
  for (const s of [-1, 1]) {
    const arm = V(4.2, -2, 0.8 * s);
    suit.oval(V(-4.47, 4.75, s * 4.34), [2.09, 4.25, 1.99], '#fff9ed', COAT, arm, 24);
    suit.oval(V(-2.38, 3.67, s * 4.75), [1.91, 0.57, 1.92], clay, EAR, arm, 18);
    suit.oval(V(-11.2, 3.55, s * 3.17), [2.1, 2.5, 2.1], '#fffbed', COAT);
    paw(feet, s, -0.6, 4.9 * s, true);
    paw(feet, s, -10.86, 3.36 * s, false);
  }
  // Raised knotwork along the central parting of the plumes.
  const braid = [V(-3.6, 9.3, 0), V(-6.3, 10.92, 0), V(-8.7, 11.03, 0), V(-11.8, 10.1, 0), V(-14.25, 7.98, 0), V(-14.57, 4.35, 0)];
  suit.cord(braid, 0.21, umber, HIDE, 30);
  for (let i = 1; i < 5; i++) {
    const p = braid[i];
    for (const s of [-1, 1])
      suit.cord(
        [
          p.clone().add(V(0, -0.38, 0.52 * s)),
          p.clone().add(V(-0.18, 0.26, 0.26 * s)),
          p.clone().add(V(0.28, 0.24, -0.39 * s)),
          p.clone().add(V(0.13, -0.36, -0.54 * s)),
        ],
        0.082,
        '#db9556',
      );
  }
  feet.group.scale.x = 1.14;
  const tail = joint(suit.group, -14.57, 4.35, 0);
  tail.cord([V(), V(-0.6, -1.24, 0), V(-1.6, -1.91, 0)], 0.12, umber);
  for (const s of [-1, 0, 1]) tail.petal(V(-1.6, -1.91, 0), V(-1.9, -3.18, 0.65 * s), V(1, 0, 0), 0.38, 0.24, honey, PETAL);
  tail.finish();
  feet.finish();
  const layers = mantle(suit.group, tools);
  for (const s of [-1, 1])
    suit.oval(V(-2.73, 3.89, s * 4.72), [1.97, 0.28, 1.93], '#8f4443', HIDE, V(4.2, -2, 0.8 * s), 20);
  suit.finish();
  return { body: suit.group, tail: tail.group, layers };
}
