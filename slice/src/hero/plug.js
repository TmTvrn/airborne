// A net round the tip of the nose, pulled tight with a very neat bow.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, UP, PI, clamp, cos, sin } from '../core/math.js';

export function makePlug(root) {
  const parts = [], dye = new T.Color();
  function add(geo, color) {
    const colors = [];
    dye.set(color);
    for (let i = 0; i < geo.attributes.position.count; i++) colors.push(dye.r, dye.g, dye.b);
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    parts.push(geo);
  }
  const cord = (points, r, color, n = 10) => add(new T.TubeGeometry(new T.CatmullRomCurve3(points), n, r, 4, false), color);
  // Down the axis of the nose: 0 at the opening, negative towards the head.
  const at = (a, u) => {
    const r = 2.06 * sin(clamp(u, 0.02, 1) * PI * 0.62) ** 0.8;
    return V(r * cos(a), 0.85 - 2.35 * u * u, r * sin(a));
  };
  for (let i = 0; i < 11; i++) {
    const a = (i * 2 * PI) / 11;
    for (const s of [-1, 1]) cord([0.05, 0.3, 0.55, 0.8, 1].map((u) => at(a + s * u * 0.62, u)), 0.06, s > 0 ? '#7ff0c0' : '#e9f7e4', 9);
  }
  for (const u of [0.34, 0.62, 0.86]) cord(Array.from({ length: 25 }, (_, k) => at((k * PI) / 12, u)), 0.055, '#4fc79b', 20);
  for (let i = 0; i < 16; i++) add(new T.SphereGeometry(0.12, 6, 4).translate(...at((i * PI) / 4 + (i > 7 ? PI / 8 : 0), i > 7 ? 0.74 : 0.48)), '#dca866');
  const tie = Array.from({ length: 25 }, (_, k) => at((k * PI) / 12, 1).add(V(0, 0.05, 0)));
  cord(tie, 0.12, '#f7edd2', 28);
  cord(tie.map((p) => p.clone().add(V(0, -0.2, 0))), 0.12, '#7ff0c0', 28);
  // The bow sits on the side the player sees.
  const knot = at(0.9, 1).multiply(V(1.12, 1, 1.12));
  for (const s of [-1, 1]) {
    cord([knot, knot.clone().add(V(0.5, 0.5 * s + 0.1, 0.5)), knot.clone().add(V(0.9, 0.75 * s, -0.1)), knot.clone().add(V(0.3, 0.2 * s, 0)), knot], 0.1, '#f7edd2', 14);
    cord([knot, knot.clone().add(V(0.3, -0.5, 0.3 * s + 0.2)), knot.clone().add(V(0.35, -1.1, 0.5 * s + 0.2))], 0.09, '#7ff0c0', 6);
  }
  add(new T.SphereGeometry(0.2, 8, 6).translate(...knot), '#dca866');
  const mesh = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  mesh.name = 'Net on the nose';
  mesh.castShadow = true;
  mesh.visible = false;
  mesh.frustumCulled = false;
  root.add(mesh);
  const along = V();
  let on = 0;
  /** `push` is how hard the nose is trying to get rid of it. */
  return (n, plug, t, push) => {
    on = plug > 0 ? Math.min(1, on + 0.2) : 0;
    mesh.visible = on > 0;
    if (!on) return;
    along.subVectors(n.tip, n.bend).normalize();
    mesh.position.copy(n.tip).addScaledVector(along, 0.35 * push);
    mesh.quaternion.setFromUnitVectors(UP, along);
    const snap = 1 + 0.7 * (1 - on) ** 2, w = 1 + 0.12 * push + 0.03 * sin(t * 31);
    mesh.scale.set(w * snap, 1 + 0.45 * push, w * snap);
  };
}
