// Closed, cupped felt cutouts. Sample the same surface for the wool, the
// blanket stitch that wraps its edge, and the short ends escaping the seam.
import * as T from 'three';
import { V, PI, sin, cos } from '../core/math.js';
import { LEAF, EAR, PLAIN } from './cloth.js';

export function felt(dress, rnd, start, end, out, width, depth, color, tile, curl) {
  const ear = tile === EAR, leaf = tile === LEAF, fan = !ear && !leaf;
  const axis = end.clone().sub(start), side = axis.clone().cross(out).normalize();
  const normal = side.clone().cross(axis).normalize();
  const phase = rnd(2 * PI), turn = rnd(-0.35, 0.35), bend = rnd(-0.26, 0.26);
  const nick = rnd(0.48, 0.88), chipped = rnd() < 0.5 ? 1 : -1;
  const tip = ear ? 0.38 : fan ? 0.4 : rnd(0.49, 0.82);
  const ribs = ear ? 16 : fan ? 8 : 14, rows = fan ? 9 : 16;
  // Angle around the flattened tube and distance from the hinge.
  function at(a, u) {
    const x = sin(a), z = cos(a);
    const open = Math.pow(Math.max(0, 4 * u * (1 - u)), tip) * (fan || ear ? 0.36 + 1.1 * u : 0.86 + 0.24 * u);
    const dent = x * chipped > 0 && leaf ? Math.max(0, 1 - Math.abs(u - nick) * 13) * 0.21 * x * x : 0;
    const w = open * (1 + 0.055 * sin(28 * u + 3 * x + phase) - dent);
    const twist = open * (turn * x * u + 0.064 * sin(13 * u + phase + x * 3));
    const roll = Math.sin(PI * u);
    const ridge = leaf ? 0.54 * Math.exp(-8 * x * x) - 0.69 * x * x : 0.53 * cos(3.4 * x);
    const h = depth * (Math.sign(z) * Math.pow(Math.abs(z), 0.56) + ridge) * Math.pow(roll, 0.38);
    return start.clone().addScaledVector(axis, u)
      .addScaledVector(side, width * (w * x + bend * roll))
      .addScaledVector(normal, h + width * twist + curl * u * u + (fan ? 0.04 : 0.28) * roll);
  }
  const pos = [], uv = [], index = [], tint = [];
  for (let j = 0; j <= rows; j++) {
    const u = 0.5 - 0.5 * cos(PI * j / rows);
    for (let i = 0; i <= ribs; i++) {
      const a = (i / ribs - 0.5) * 2 * PI;
      pos.push(...at(a, u));
      uv.push(i / ribs, u);
      // The matte underside sits in the shadow of the overlapping row.
      tint.push((0.27 + Math.min(1, u * 1.42) * 0.85) * (0.66 + 0.37 * cos(a)) * (u > 0.86 ? 1.23 : 1));
      if (j && i) {
        const k = pos.length / 3 - 1, b = k - ribs - 1;
        if (j > 1) index.push(b - 1, b, k - 1);
        if (j < rows) index.push(b, k, k - 1);
      }
    }
  }
  function geometry(points, faces, coords) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(coords ?? new Float32Array(points.length / 3 * 2).fill(0.5), 2));
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
  }
  const g = dress(geometry(pos, index, uv), color, tile);
  const c = g.attributes.color;
  tint.forEach((v, i) => c.setXYZ(i, c.getX(i) * v, c.getY(i) * v, c.getZ(i) * v));

  const thread = [], faces = [];
  if (!fan) {
    const step = ear ? 0.077 : rnd(0.11, 0.16), radius = ear ? 0.047 : 0.037;
    for (const s of [-1, 1]) {
      for (let v = rnd(0.28, 0.37); v < 0.96; v += step) {
        const u = v + rnd(-0.012, 0.012), slope = rnd(-0.024, 0.024);
        const hole = rnd(0.65, 0.84);
        const path = [at(s * hole, u).addScaledVector(normal, -0.068),
          at(s * (hole + 0.13), u).addScaledVector(normal, 0.047),
          at(s * 1.52, u + slope).addScaledVector(side, 0.025 * s).addScaledVector(normal, 0.046),
          at(s * 2.32, u + slope).addScaledVector(normal, 0.055)];
        const along = axis.clone().normalize();
        for (let j = 0; j < 4; j++) {
          const across = path[Math.min(3, j + 1)].clone().sub(path[Math.max(0, j - 1)]).cross(along).normalize();
          for (let i = 0; i < 3; i++) {
            const a = i * 2 * PI / 3, k = thread.length / 3;
            thread.push(...path[j].clone().addScaledVector(along, radius * cos(a)).addScaledVector(across, radius * sin(a)));
            if (j) {
              const b = k + (i === 2 ? -2 : 1);
              faces.push(k - 3, b - 3, k, b - 3, b, k);
            }
          }
        }
      }
    }
    dress(geometry(thread, faces), rnd() < 0.32 ? '#bc793b' : '#eabd83', PLAIN);
  }
  const hairs = [], tufts = [];
  for (let i = 0; i < (fan ? 9 : ear ? 54 : 38); i++) {
    const s = i % 2 ? -1 : 1, u = rnd(0.23, 0.975);
    const a = s * (i % 3 ? rnd(1.18, 1.63) : rnd(0.04, 1.21));
    const p = at(a, u).addScaledVector(normal, -0.028);
    const q = p.clone().addScaledVector(normal, rnd(0.055, 0.13)).addScaledVector(side, s * rnd(0.03, 0.11));
    const r = q.clone().addScaledVector(axis, rnd(0.009, 0.043)).addScaledVector(side, rnd(-0.054, 0.054));
    const k = hairs.length / 3, h = rnd(0.009, 0.021);
    const w = axis.clone().normalize().multiplyScalar(h);
    hairs.push(...p.clone().sub(w), ...p.add(w), ...q.clone().sub(w), ...q.add(w), ...r);
    if (s === 1) tufts.push(k, k+1, k+2, k+1, k+3, k+2, k+2, k+3, k+4);
    else tufts.push(k, k+2, k+1, k+1, k+2, k+3, k+2, k+4, k+3);
  }
  const fluff = new T.Color(color).lerp(new T.Color('#fff0d0'), 0.28);
  dress(geometry(hairs, tufts), fluff, PLAIN);
}
