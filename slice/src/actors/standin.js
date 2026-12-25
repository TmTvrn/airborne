// Gray-box bodies: right size, right color, right gesture. Every one of them is meant to be replaced.
import * as T from 'three';
import { KIND, RED, SIZE } from '../core/config.js';
import { V, PI, abs, cos, sin, sqrt } from '../core/math.js';
const G = { ball: new T.IcosahedronGeometry(1, 1), cone: new T.ConeGeometry(1, 1, 7), eye: new T.SphereGeometry(1, 8, 6), wing: new T.CylinderGeometry(1, 1, 0.14, 3), stick: new T.CylinderGeometry(0.14, 0.1, 1, 5), slab: new T.CylinderGeometry(1, 1.25, 1, 8) };
const paint = new Map(), mat = (color, glow = 0.3) => { const k = color + glow; if (!paint.has(k)) paint.set(k, new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, roughness: 0.75, flatShading: true, fog: false, side: 2 })); return paint.get(k); };
const INK = mat('#12142a', 0), HOT = mat(RED, 0.45), PALE = mat('#f1dfbd', 0.25), WOOD = mat('#8a5a34', 0.25);
function body(kind, root, P) {
  const m = mat(KIND[kind].color).clone(); P.skin.push(m);
  const add = (geo, x, y, z, sx, sy = sx, sz = sx, mm = m, parent = root) => { const o = new T.Mesh(geo, mm); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o; };
  const lean = (o, x, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; }, group = (x, y, z, parent = root) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const eyes = (x, y, z, r, parent = root) => [-1, 1].forEach((s) => add(G.eye, x, y, s * z, r, r, r, INK, parent));
  const tuft = (x, y, n, len) => { for (let i = 0; i < n; i++) lean(add(G.cone, x + i * 0.16, y + 0.1 - i * 0.12, 0, 0.2, len, 0.2), (i % 2 ? -1 : 1) * 0.3, 0, -0.7 - i * 0.3); };
  if (kind === 'dragon') {
    lean(add(G.ball, 0, 0, 0, 2.1, 0.85, 0.85), 0, 0, -0.12); add(G.ball, -2, 0.45, 0, 0.75, 0.65, 0.6); eyes(-2.4, 0.6, 0.45, 0.2); lean(add(G.cone, 2.9, -0.3, 0, 0.5, 3, 0.4), 0, 0, -PI / 2 - 0.15);
    P.wings = [-1, 1].map((s) => { const w = group(-0.3, 0.4, s * 0.6); lean(add(G.wing, 0.5, 0, s * 2.1, 2.5, 1, 2.7, m, w), 0, s > 0 ? 0 : PI); lean(add(G.cone, 0.3, 0, s * 4.5, 0.8, 2.6, 0.12, m, w), (s * PI) / 2); return w; });
    P.load = group(0, -2.7, 0); for (const x of [-1, 1]) lean(add(G.stick, x * 0.6, 1.3, 0, 0.5, 2, 0.5, WOOD, P.load), 0, 0, x * 0.4);
    P.bomb = group(0, 0, 0, P.load); add(G.ball, 0, 0, 0, 1.25, 1, 1.05, WOOD, P.bomb); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1 - i / 4, k = sqrt(1 - y * y); add(G.cone, cos(a) * k * 1.3, y * 1.05, sin(a) * k * 1.1, 0.24, 0.75, 0.24, HOT, P.bomb).quaternion.setFromUnitVectors(V(0, 1, 0), V(cos(a) * k, y, sin(a) * k)); }
    P.basket = group(0, 0, 0, P.load); add(G.slab, 0, 0, 0, 0.95, 0.8, 0.95, WOOD, P.basket); for (const z of [-0.36, 0, 0.36]) add(G.ball, 0, 0.65, z, 0.36, 0.42, 0.36, mat(KIND.floater.color), P.basket);
  } else if (KIND[kind].small) {
    const boss = kind === 'captain'; add(G.ball, 0, -0.1, 0, 0.5, 0.8, 0.5); add(G.ball, -0.12, 0.85, 0, 0.52, 0.48, 0.46); eyes(-0.5, 0.95, 0.24, 0.15); tuft(0.2, 1.2, boss ? 2 : 5, boss ? 1.5 : 1);
    P.legs = [-1, 1].map((s) => add(G.stick, 0, -0.98, s * 0.28, 1.4, 0.8, 1.4)); P.spear = lean(add(G.cone, -0.9, 0.1, 0.6, 0.16, 1.4, 0.16, HOT), 0, 0, PI / 2); if (boss) lean(add(G.wing, 0.75, 0.1, 0, 1, 0.7, 0.9, PALE), 0, 0, -0.95);
    P.sail = group(0, 0, 0); for (const [x, z, y] of [[-0.8, -0.8, 3.6], [0.7, -1, 3.3], [-0.6, 1, 3.4], [0.9, 0.8, 3.8], [0, 0, 4.2]]) { lean(add(G.cone, x * 1.25, y, z * 1.25, 1.15, 0.7, 1.15, PALE, P.sail), PI - z * 0.35, 0, -x * 0.35); lean(add(G.stick, x * 0.6, y / 2 + 0.55, z * 0.6, 0.4, y - 1.3, 0.4, WOOD, P.sail), z * 0.4, 0, -x * 0.4); }
  } else if (kind === 'brute') {
    lean(add(G.ball, 0.3, 0.75, 0, 2.3, 1.25, 1.35), 0, 0, 0.12); add(G.ball, -2, 1.5, 0, 1, 0.85, 0.85); eyes(-2.5, 1.75, 0.6, 0.25); P.legs = [-1, 1].flatMap((x) => [-1, 1].map((s) => add(G.slab, x * 1.3 + 0.2, -0.5, s * 0.8, 0.4, 1.6, 0.4)));
    for (let i = 0; i < 9; i++) { const c = (i / 3) | 0; lean(add(G.cone, -1 + c * 1.1, 1.75 - c * 0.18, (i % 3 - 1) * 0.85, 0.62, 1.5, 0.2), (i % 3 - 1) * 0.8, 0, -1.25); }
    P.rider = group(-0.4, 3.1, 0); body('captain', P.rider, { skin: P.skin }); P.rider.children.at(-1).visible = false; P.heat = add(G.eye, -1.5, 4.2, 0, 0.5, 0.5, 0.5, HOT);
  } else if (kind === 'packer') {
    add(G.ball, 0.2, 0.4, 0, 1.6, 0.95, 0.95); lean(add(G.ball, -1.6, 1.3, 0, 0.55, 1.05, 0.5), 0, 0, 0.6); add(G.ball, -2.05, 2, 0, 0.62, 0.5, 0.48); eyes(-2.4, 2.1, 0.35, 0.17); tuft(-1.7, 2.3, 4, 0.8); P.legs = [-1, 1].flatMap((x) => [-1, 1].map((s) => add(G.slab, x * 0.95 + 0.2, -0.65, s * 0.6, 0.3, 1.35, 0.3)));
    P.bag = group(0.6, 1.7, 0); add(G.slab, 0, 0, 0, 1.05, 0.9, 1.05, WOOD, P.bag); for (const [z, k] of [[-0.45, 'glider'], [0.45, 'floater']]) { add(G.ball, 0, 0.85, z, 0.42, 0.48, 0.42, mat(KIND[k].color), P.bag); eyes(-0.35, 0.95, 0.15, 0.09, P.bag); } P.heat = lean(add(G.cone, -0.5, 3, 0, 0.5, 1, 0.5, HOT), 0, 0, PI / 2);
  } else {
    add(G.ball, 0, 0, 0, 1.5, 0.45, 0.45); add(G.ball, -1.45, 0.2, 0, 0.5, 0.42, 0.4); eyes(-1.75, 0.3, 0.26, 0.14); tuft(-1.2, 0.5, 4, 0.8); for (const s of [-1, 1]) lean(add(G.stick, 1.9, 0, s * 0.22, 1, 1.4, 1), 0, 0, PI / 2);
    P.wings = [-1, 1].map((s) => { const w = group(0, 0, 0); lean(add(G.wing, 0.1, 0.2, s * 1.5, 1.3, 0.6, 1.9, PALE, w), 0, s > 0 ? 0 : PI); lean(add(G.stick, -0.6, 0.28, s * 1.5, 1, 3, 1, WOOD, w), PI / 2 - s * 0.12); return w; }); lean(add(G.cone, -2.5, 0.1, 0, 0.3, 1.5, 0.3, HOT), 0, 0, PI / 2);
  }
}
export function standIn({ kind }) {
  const root = new T.Group(), P = { skin: [] }; body(kind, root, P); root.scale.setScalar(SIZE);
  return {
    root,
    pose(e, time) {
      const q = time + e.seed, walk = e.v.lengthSq() > 1 && !e.sail && !e.pull;
      for (const m of P.skin) m.emissiveIntensity = 0.3 + e.flash * 1.3;
      P.legs?.forEach((l, i) => (l.rotation.z = walk || e.pull ? sin(q * 9 + i * PI) * 0.6 : 0)); P.wings?.forEach((w, i) => (w.rotation.x = (i ? -1 : 1) * sin(q * (kind === 'dragon' ? 5 : 2)) * (kind === 'dragon' ? 0.45 : 0.1)));
      if (P.sail) P.sail.visible = e.sail; if (P.spear) P.spear.position.x = -0.9 + e.wind * 0.8;
      if (P.heat) P.heat.scale.setScalar(0.35 + Math.max(0, e.wind) * 0.55); if (P.rider) P.rider.visible = e.crew;
      if (P.load) { P.load.visible = !!e.load; P.bomb.visible = e.load === 'bomb'; P.basket.visible = e.load === 'basket'; P.load.rotation.x = sin(q * 3) * 0.2; }
      root.children[0].position.y = -0.1 * (KIND[kind].small ? 1 : 0) + (walk ? abs(sin(q * 9)) * 0.12 : 0);
    },
    tick() {}, dispose() { for (const m of P.skin) m.dispose(); },
  };
}
