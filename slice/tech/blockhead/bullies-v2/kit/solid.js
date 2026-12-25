// Cast and machined parts. A drawing board after studies/valley/shapes.js: draw with block, box, plate, turned, hose, then
// `take(node, kind, name)` lifts everything drawn since the last take off the board as one part, in the space of that node.
//   block(corners, o)              convex solid by its corners, every edge beveled
//   box(x, y, z, w, h, d, o)       by middle and size
//   plate(outline, z0, z1, o, holes)   cut plate in x/y
//   turned([[r, y, edge], ...], n, o)  lathe part around y, bottom to top
//   hose(points, r, n, o)          bent rod
// `o`: { at: Matrix4, bevel: .04, band: width where the wear fades out, wear: 1 }.
import * as T from 'three';
import { Toy, at, circle, cog } from '../../valley/shapes.js';
export { at, circle, cog };
const GRAY = { color: new T.Color(1, 1, 1), metal: 0, rough: 0, glow: 0 };
export class Board extends Toy {
  put(p, n, o, edge) { return super.put(p, n, { ...o, paint: GRAY }, edge); }
  block(p, o = {}) { return super.block(p, { ...o, paint: GRAY }); }
  box(x, y, z, w, h, d, o = {}) { return super.box(x, y, z, w, h, d, { ...o, paint: GRAY }); }
  plate(l, a, b, o = {}, holes) { return super.plate(l, a, b, { ...o, paint: GRAY }, holes); }
  turned(l, n = 24, o = {}) { return super.turned(l, n, { ...o, paint: GRAY }); }
  hose(p, r, n = 12, o = {}) { return super.hose(p, r, n, { ...o, paint: GRAY }); }
  // `axis`: for turned metal, the way its lathe went round, in the node's space: brushed highlights follow it. [middle, direction]
  take(node, kind, name = kind, { axis, ...more } = {}) {
    const g = new T.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('edge', new T.Float32BufferAttribute(Float32Array.from({ length: n }, (_, i) => this.kind[i * 4]), 1)); g.setIndex(this.index);
    if (axis) {
      const m = new T.Vector3(...axis[0]), d = new T.Vector3(...axis[1]).normalize(), v = new T.Vector3(), a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { v.fromArray(this.pos, i * 3).sub(m).cross(d); if (v.lengthSq() < 1e-8) v.set(1, 0, 0); v.normalize().toArray(a, i * 3); }
      g.setAttribute('axisdir', new T.BufferAttribute(a, 3));
    }
    for (const k of ['pos', 'nor', 'col', 'kind', 'bone', 'index']) this[k] = [];
    return { node, kind, name, geometry: g, ...more };
  }
}
