// A single sweep follows the three control points supplied by the simulation.
// Three sections have real apertures, with an independent transparent outer skin.
import * as T from 'three';
import { KIND, YOU, BONE } from '../core/config.js';
import { V, UP, PI, clamp, cos, ease, exp, mix, sin } from '../core/math.js';

const wine = '#ac4f5e',
  saffron = '#e19336',
  brass = '#f8bc61',
  leather = '#875739';
const rows = 72,
  sides = 32;
const windows = [
  [8, 22],
  [25, 39],
  [42, 56],
];
const gap = (j, i) => windows.some(([a, b]) => j >= a && j < b) && i >= 11 && i < 29;
const stripe = (j) => (j % 12 < 3 ? saffron : j % 12 < 5 ? leather : '#345264');
const bump = (x) => exp(-x * x);

export function makeBellows(root, cloth) {
  const curve = new T.QuadraticBezierCurve3(),
    center = V(),
    tangent = V(),
    top = V(),
    side = V();
  const p = V(),
    tmp = new T.Object3D(),
    tint = new T.Color();
  const fabric = cloth.clone();
  fabric.side = T.DoubleSide;
  const pane = new T.MeshStandardMaterial({ color: '#f3c7df', transparent: true, opacity: 0.26, roughness: 0.12, depthWrite: false });
  const lists = [[], []],
    vertices = [],
    colors = [],
    uv = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < sides; i++) {
      vertices.push(0, 0, 0);
      uv.push((2.01 + (0.98 * i) / sides) / 3, 0.5 + (0.5 * j) / rows);
      const near = windows.some(([a, b]) => j >= a - 1 && j <= b + 1);
      const rim = near && (i === 11 || i === 29 || windows.some(([a, b]) => j === a || j === b));
      if (j >= 60) tint.set(j >= 70 ? '#ffe4af' : j>=68 ? brass : i % 4 === 0 ? saffron : wine);
      else tint.set(rim ? brass : near ? leather : stripe(j));
      tint.multiplyScalar((j % 4 === 0 && j !== rows ? 0.69 : 1) * (i % 3 === 0 ? 0.88 : 1));
      colors.push(tint.r, tint.g, tint.b);
      if (j === rows) continue;
      const x = j * sides + i,
        y = j * sides + ((i + 1) % sides);
      lists[+gap(j, i)].push(x, y, x + sides, y, y + sides, x + sides);
    }
  }
  const xyz = new T.Float32BufferAttribute(vertices, 3).setUsage(T.DynamicDrawUsage);
  const meshes = lists.map((faces, i) => {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', xyz);
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(faces);
    const m = new T.Mesh(geo, i ? pane : fabric);
    m.name = i ? 'Window glass' : 'Bellows';
    m.castShadow = !i;
    m.frustumCulled = false;
    root.add(m);
    return geo;
  });
  function balls(n, glow, facets = 12) {
    const pool = new T.InstancedMesh(
      new T.SphereGeometry(1, facets, Math.floor((facets * 2) / 3)),
      glow ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial({emissive: facets === 6 ? 0x795136 : 0}),
      n,
    );
    root.add(pool);
    pool.frustumCulled = false;
    return {
      start() {
        pool.count = 0;
      },
      put(position, color, radius) {
        if (radius <= 0 || pool.count >= n) return;
        tmp.position.copy(position);
        tmp.scale.setScalar(radius);
        tmp.updateMatrix();
        pool.setMatrixAt(pool.count, tmp.matrix);
        pool.setColorAt(pool.count++, tint.set(color));
      },
      finish() {
        pool.instanceMatrix.needsUpdate = true;
        if (pool.instanceColor) pool.instanceColor.needsUpdate = true;
      },
    };
  }
  const beads = balls(84, false),
    light = balls(12, true),
    knots = balls(144, false, 6);
  function frame(u) {
    curve.getPoint(u, center);
    curve.getTangent(u, tangent);
    side.crossVectors(tangent, UP).normalize();
    top.crossVectors(side, tangent);
  }
  return function pose(n, t) {
    curve.v0 = n.base;
    curve.v1 = n.bend;
    curve.v2 = n.tip;
    const lump = n.fired < 0.16 ? mix(0.72, 1.05, n.fired / 0.16) : mix(0.08, 0.72, ease(n.charge));
    const power = n.fired < 0.16 ? n.last : n.charge;
    beads.start();
    light.start();
    knots.start();
    for (let j = 0; j <= rows; j++) {
      const u = j / rows;
      frame(u);
      let swell = bump((u - lump) / 0.14) * power;
      for (const g of n.gulps) swell = Math.max(swell, 0.63 * bump((u - g.u) / 0.095));
      const lip = clamp((u - 0.79) / 0.21) ** 2;
      const ripple = n.spray ? 0.08 * sin(t * 30 - u * 24) : 0.06 * n.suck * sin(t * 22 + u * 28);
      const hoop = windows.some(([a, b]) => j === a || j === b);
      const fold = windows.some(([a, b]) => j > a && j < b) ? 0 : 0.085 * cos((j * PI) / 2);
      const r = 1.76 - 0.82 * u + ripple + 0.9 * swell + fold + (hoop ? 0.12 : 0) + lip * (0.95 + 1.39 * n.suck);
      for (let i = 0; i < sides; i++) {
        // +Y points through the window at the overhead camera.
        const a = (2 * PI * i) / sides - PI;
        const radius = r + lip * 0.27 * cos(a * 8);
        p.copy(center)
          .addScaledVector(top, cos(a) * radius)
          .addScaledVector(side, sin(a) * radius);
        xyz.setXYZ(j * sides + i, p.x, p.y, p.z);
        if (hoop && i % 2 === 0) knots.put(p, '#eeb976', 0.083);
        if (j === rows) knots.put(p, '#ffe3a5', 0.172);
        if (j === 62 && i % 2 === 1) knots.put(p, leather, 0.079);
      }
    }
    xyz.needsUpdate = true;
    for (const geo of meshes) geo.computeVertexNormals();
    if (power > 0) {
      frame(Math.min(1, lump));
      light.put(center, YOU, 1.75 * power);
    }
    for (let i = 0; i < 6 && !n.gulps.length; i++) {
      const u = n.spray ? (i / 6 + t * 2.25) % 1 : (15 + 17 * Math.floor(i / 2)) / rows + (i % 2) * 0.046;
      frame(u);
      light.put(
        p
          .copy(center)
          .addScaledVector(top, n.spray ? 0 : -0.19)
          .addScaledVector(side, 0.15 * sin(t * 6 + i)),
        YOU,
        (n.spray ? 0.52 : 0.32) * n.wet,
      );
    }
    for (const g of n.gulps) {
      frame(clamp(g.u));
      const radius = 1.27 - 0.39 * g.u;
      beads.put(center, KIND[g.kind].color, radius);
      // A little pair of mittens pressed against the pane.
      for (const sign of [-1, 1]) {
        p.copy(center)
          .addScaledVector(side, (0.67 + 0.51 * sign) * radius)
          .addScaledVector(top, (0.67 - 0.51 * sign) * radius);
        beads.put(p, KIND[g.kind].color, 0.28 * radius);
      }
      for (const sign of [-1, 1]) {
        p.copy(center)
          .addScaledVector(top, 0.65 * radius)
          .addScaledVector(side, 0.62 * radius)
          .addScaledVector(tangent, sign * 0.31 * radius);
        beads.put(p, BONE, 0.34 * radius);
        beads.put(p.addScaledVector(top, 0.18 * radius).addScaledVector(side, 0.2 * radius), '#161126', 0.16 * radius);
      }
    }
    beads.finish();
    light.finish();
    knots.finish();
  };
}
