// A single sweep follows the three control points supplied by the simulation.
// Three sections have real apertures, with an independent transparent outer skin.
import * as T from 'three';
import { YOU, BONE } from '../core/config.js';
import { about } from '../actors/about.js';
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
const gap = (j, i) => windows.some(([a, b]) => j >= a && j < b) && i >= 14 && i < 26;
const stripe = (j) => (j % 12 < 3 ? saffron : j % 12 < 5 ? leather : '#345264');
const bump = (x) => exp(-x * x);

export function makeBellows(root, cloth) {
  const curve = { v0: null, v1: null, v2: null },
    center = V(),
    tangent = V(),
    top = V(),
    side = V();
  const p = V(),
    tmp = new T.Object3D(),
    tint = new T.Color();
  const fabric = cloth.clone();
  fabric.side = T.DoubleSide;
  const pane = new T.MeshPhysicalMaterial({
    color: '#b0a6b8', transparent: true, opacity: 0.18, roughness: 0.18, depthWrite: false,
    clearcoat: 1, clearcoatRoughness: 0.16, specularIntensity: 1, ior: 1.65,
  });
  // The interior remains readable through the centre. Bright reflections
  // and glancing angles cover more of it, like polished, cloudy resin.
  pane.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float glint = max3(totalSpecular + clearcoatSpecularDirect + clearcoatSpecularIndirect);
      float edge = 1.0 - saturate(dot(geometryNormal, geometryViewDir));
      diffuseColor.a += 0.36 * edge * edge + 0.46 * smoothstep(0.12, 0.68, glint);
      outgoingLight += 1.65 * totalSpecular;
      #include <opaque_fragment>
    `);
  };
  // The far wall of the leather housing is visible through the resin.
  // Keep it in shadow, including when the sun is behind the puppet.
  fabric.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      'if (!gl_FrontFacing) outgoingLight *= vec3(0.23, 0.14, 0.22);\n#include <opaque_fragment>');
  };
  const lists = [[], []],
    vertices = [],
    colors = [],
    uv = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < sides; i++) {
      vertices.push(0, 0, 0);
      uv.push((2.01 + (0.98 * i) / sides) / 3, 0.5 + (0.5 * j) / rows);
      const band = windows.find(([a, b]) => j >= a - 1 && j <= b + 1);
      const border = band && (i === 14 || i === 26 || j === band[0] || j === band[1]);
      if (j >= 62) tint.set(j >= 70 ? '#f6c574' : j >= 68 ? '#ce703b' : i % 4 === 0 ? '#db8366' : wine);
      else tint.set(border ? brass : band ? leather : stripe(j));
      tint.multiplyScalar(j === rows || (band && !border && (i === 13 || i === 27)) ? 0.51 : i % 3 === 0 ? 0.85 : 1);
      colors.push(tint.r, tint.g, tint.b);
      if (j === rows) continue;
      const x = j * sides + i,
        y = j * sides + ((i + 1) % sides);
      lists[+gap(j, i)].push(x, y, x + sides, y, y + sides, x + sides);
    }
  }
  const xyz = new T.Float32BufferAttribute(vertices, 3).setUsage(T.DynamicDrawUsage);
  // Both skins share one set of normals. They come from the neighbours in the grid, which costs a tenth of asking every face.
  const normal = new T.BufferAttribute(new Float32Array(vertices.length), 3).setUsage(T.DynamicDrawUsage);
  function shade() {
    const v = xyz.array, out = normal.array;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < sides; i++) {
      const k = (j * sides + i) * 3, a = (j * sides + (i + 1) % sides) * 3, b = (j * sides + (i + sides - 1) % sides) * 3, c = j < rows ? k + sides * 3 : k, d = j ? k - sides * 3 : k;
      const ax = v[a] - v[b], ay = v[a + 1] - v[b + 1], az = v[a + 2] - v[b + 2], bx = v[c] - v[d], by = v[c + 1] - v[d + 1], bz = v[c + 2] - v[d + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, len = Math.sqrt(x * x + y * y + z * z) || 1;
      out[k] = x / len; out[k + 1] = y / len; out[k + 2] = z / len;
    }
    normal.needsUpdate = true;
  }
  const bands = Array.from({ length: rows + 1 }, (_, j) => windows.find(([a, b]) => j >= a && j <= b) ?? null);
  lists.forEach((faces, i) => {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', xyz);
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', normal);
    geo.setIndex(faces);
    const m = new T.Mesh(geo, i ? pane : fabric);
    m.name = i ? 'Window glass' : 'Bellows';
    m.castShadow = !i;
    m.frustumCulled = false;
    root.add(m);
  });
  // Reading a color from its name every time is slow, there are only a dozen of them.
  const known = new Map(), paint = (name) => { if (!known.has(name)) known.set(name, new T.Color(name)); return known.get(name); };
  function balls(n, glow, facets = 12) {
    const pool = new T.InstancedMesh(
      new T.SphereGeometry(1, facets, Math.floor((facets * 2) / 3)),
      glow
        ? new T.MeshPhysicalMaterial({ emissive: YOU, emissiveIntensity: 0.51, roughness: 0.19, clearcoat: 0.76 })
        : new T.MeshStandardMaterial({ roughness: facets === 6 ? 0.39 : 0.61 }),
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
        pool.setColorAt(pool.count++, paint(color));
      },
      finish() {
        pool.instanceMatrix.needsUpdate = true;
        if (pool.instanceColor) pool.instanceColor.needsUpdate = true;
      },
    };
  }
  const beads = balls(168, false, 10),
    light = balls(12, true),
    knots = balls(144, false, 6);
  function frame(u) {
    // Written out, because the ready-made version leaves three vectors behind on every call.
    const { v0, v1, v2 } = curve, a = (1 - u) ** 2, b = 2 * u * (1 - u), c = u * u;
    center.set(a * v0.x + b * v1.x + c * v2.x, a * v0.y + b * v1.y + c * v2.y, a * v0.z + b * v1.z + c * v2.z);
    tangent.set((1 - u) * (v1.x - v0.x) + u * (v2.x - v1.x), (1 - u) * (v1.y - v0.y) + u * (v2.y - v1.y), (1 - u) * (v1.z - v0.z) + u * (v2.z - v1.z)).normalize();
    side.crossVectors(tangent, UP).normalize();
    top.crossVectors(side, tangent);
  }
  // A head with a view: body, eyes and one mitten flat against the pane.
  function guest(kind, u, radius, i, t, sideways, up) {
    const { color } = about(kind), look = 0.3 * sin(t * 1.7 + i * 2.3), blink = sin(t * 1.3 + i * 5) > 0.985 ? 0.3 : 1;
    frame(u);
    const c = center.addScaledVector(top, up).addScaledVector(side, sideways);
    beads.put(c, color, radius);
    beads.put(p.copy(c).addScaledVector(top, 0.72 * radius).addScaledVector(tangent, -0.55 * radius), color, 0.34 * radius);
    beads.put(p.copy(c).addScaledVector(side, 0.62 * radius).addScaledVector(top, 0.28 * radius).addScaledVector(tangent, (0.75 + 0.1 * sin(t * 6 + i)) * radius), color, 0.27 * radius);
    for (const s of [-1, 1]) {
      p.copy(c).addScaledVector(top, 0.6 * radius).addScaledVector(side, 0.62 * radius).addScaledVector(tangent, (0.36 * s + 0.12 * look) * radius);
      beads.put(p, BONE, 0.33 * radius * blink);
      beads.put(p.addScaledVector(top, 0.13 * radius).addScaledVector(side, 0.2 * radius).addScaledVector(tangent, 0.12 * look * radius), '#161126', 0.18 * radius * blink);
    }
  }
  /** `belly` is who is inside. `strain` 0..1 is the Return on its way up, `heave` the moment after, `stuck` a net on the tip. */
  return function pose(n, t, { belly = [], strain = 0, heave = 0, stuck = 0, bubble = 0 } = {}) {
    curve.v0 = n.base;
    curve.v1 = n.bend;
    curve.v2 = n.tip;
    const lump = n.fired < 0.16 ? mix(0.72, 1.05, n.fired / 0.16) : mix(0.08, 0.72, ease(n.charge));
    const power = n.fired < 0.16 ? n.last : n.charge;
    // Six people do not fit through a nose. It tries anyway.
    const crowd = Math.max(strain, n.fired < 0.16 ? heave : 0), tremble = strain ** 3 * 0.09 * sin(t * 47);
    beads.start();
    light.start();
    knots.start();
    for (let j = 0; j <= rows; j++) {
      const u = j / rows;
      frame(u);
      let swell = bump((u - lump) / (0.14 + 0.05 * crowd)) * power * (1 + 1.65 * crowd + tremble);
      if (stuck) swell = Math.max(swell, bump((u - 0.76) / 0.16) * stuck);
      for (const g of n.gulps) swell = Math.max(swell, 0.63 * bump((u - g.u) / 0.095));
      const lip = ease(clamp((u - 0.83) / 0.17));
      const ripple = n.spray ? 0.08 * sin(t * 30 - u * 24) : 0.06 * n.suck * sin(t * 22 + u * 28);
      const band = bands[j];
      const edge = band && Math.min(j - band[0], band[1] - j);
      const hoop = edge === 0;
      const fold = j < 8 || (j > 56 && j < 62) ? 0.097 * cos((j * PI) / 2) : 0;
      const r = 1.76 - 0.82 * u + ripple + 0.90 * swell + fold + lip * (0.74 + 1.43 * n.suck);
      for (let i = 0; i < sides; i++) {
        // Narrow the corners of each cutout at the leather collar.
        const dx = i - 20, span = Math.abs(dx);
        const corner = band ? clamp(1 - edge / 3) ** 2 * clamp(1 - Math.abs(6 - span) / 3) : 0;
        const a = (2 * PI * (i - Math.sign(dx) * 1.39 * corner)) / sides - PI;
        const rail = band && span === 6;
        const bevel = hoop || rail ? 0.155 : !band || span > 6 ? 0 : -0.08 + 0.18 * sin(PI * edge / 14) * cos(PI * dx / 12);
        const rim = j === rows ? -0.1 : j === rows - 1 ? 0.17 : j === rows - 2 ? 0.12 : 0;
        const radius = r + bevel + rim + lip * (0.12 + 0.41 * n.suck) * cos(a * 6);
        p.copy(center)
          .addScaledVector(top, cos(a) * radius)
          .addScaledVector(side, sin(a) * radius);
        xyz.setXYZ(j * sides + i, p.x, p.y, p.z);
        if (hoop && i % 2 === 0) knots.put(p, '#e8b56e', 0.064);
        if (rail && edge && edge % 3 === 0) knots.put(p, '#e8b56e', 0.056);
        if (j === 62 && i % 2 === 1) knots.put(p, brass, 0.062);
      }
    }
    xyz.needsUpdate = true;
    shade();
    if (power > 0) {
      frame(Math.min(1, lump));
      if (strain) frame(Math.min(0.9, lump));
      // The more people, the less room for the light behind them.
      light.put(center, YOU, 1.85 * power * (1 - 0.12 * strain));
      // They all come along, noses flat against the leather.
      if (strain) {
        const mid = Math.min(0.9, lump), ball = 2.6 * power;
        belly.forEach((kind, i) => {
          const a = i * 1.05 + t * 2.1;
          guest(kind, clamp(mid + 0.07 * sin(i * 2.4)), 0.78 * power + 0.18, i, t * 3, 0.72 * ball * cos(a), 0.72 * ball * sin(a));
        });
      }
    } else {
      // Between meals everybody gets a window seat, nearest the belly first.
      belly.slice(0, 6).forEach((kind, i) => {
        const w = Math.floor(i / 2), u = (15 + 17 * w) / rows + (i % 2 ? 0.052 : -0.05);
        guest(kind, u, (0.74 - 0.07 * w) * (n.spray ? 0.88 : 1), i, t, 0.36, 0.24 + 0.1 * sin(t * 2.6 + i * 1.9) + (n.spray ? 0.08 * sin(t * 33 + i) : 0));
      });
    }
    if (bubble > 0) light.put(p.copy(n.tip).addScaledVector(tangent.subVectors(n.tip, n.bend).normalize(), 0.35 + bubble), YOU, 0.2 + 1.05 * bubble);
    for (let i = 0; i < 6 && !n.gulps.length && !strain; i++) {
      // Acid sinks below whoever sits in the window.
      const taken = !n.spray && i < belly.length;
      const u = n.spray ? (i / 6 + t * 2.25) % 1 : (15 + 17 * Math.floor(i / 2)) / rows + (i % 2) * 0.046;
      frame(u);
      light.put(
        p
          .copy(center)
          .addScaledVector(top, n.spray ? 0 : taken ? -0.62 : i % 2 ? 0.07 : -0.21)
          .addScaledVector(side, 0.31 + 0.15 * sin(t * 4 + i)),
        YOU,
        (n.spray ? 0.56 : i % 2 ? 0.31 : 0.52) * n.wet,
      );
    }
    for (const g of n.gulps) {
      frame(clamp(g.u));
      const radius = 1.27 - 0.39 * g.u;
      beads.put(center, about(g.kind).color, radius);
      // A little pair of mittens pressed against the pane.
      for (const sign of [-1, 1]) {
        p.copy(center)
          .addScaledVector(side, (0.67 + 0.51 * sign) * radius)
          .addScaledVector(top, (0.67 - 0.51 * sign) * radius);
        beads.put(p, about(g.kind).color, 0.24 * radius);
        for (const finger of [-1, 0, 1]) {
          const hand = p.copy(center)
            .addScaledVector(side, (0.68 + 0.62 * sign) * radius)
            .addScaledVector(top, (0.68 - 0.62 * sign) * radius)
            .addScaledVector(tangent, 0.15 * finger * radius);
          beads.put(hand, about(g.kind).color, 0.105 * radius);
        }
      }
      p.copy(center).addScaledVector(top, 0.39 * radius).addScaledVector(side, 0.88 * radius);
      beads.put(p, '#42152a', 0.25 * radius);
      for (const sign of [-1, 1]) {
        p.copy(center)
          .addScaledVector(top, 0.79 * radius)
          .addScaledVector(side, 0.56 * radius)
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
