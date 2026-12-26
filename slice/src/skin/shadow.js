// A shadow is a soft blot of a dozen texels, nobody counts its feathers. Bodies therefore carry a second, very coarse set of
// triangles over the same points: everything inside one small cube of a joint is drawn together to a single point.
// Points, weights and joints stay the same, so the coarse body moves exactly like the fine one.
import { Vector3 } from 'three';

/** Triangles of `g` with its points drawn together in cells of `cell` units. Facing is kept, because shadows only draw backs. */
export function coarse(g, cell) {
  const { position: p, skinIndex, skinWeight } = g.attributes, n = p.count, cells = new Map(), home = new Array(n), at = new Vector3();
  for (let i = 0; i < n; i++) {
    let joint = 0;
    if (skinIndex) { let most = -1; for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k); if (w > most) { most = w; joint = skinIndex.getComponent(i, k); } } }
    at.fromBufferAttribute(p, i);
    const key = `${joint}:${Math.round(at.x / cell)}:${Math.round(at.y / cell)}:${Math.round(at.z / cell)}`;
    if (!cells.has(key)) cells.set(key, { sum: new Vector3(), n: 0, best: 0, far: Infinity });
    const c = home[i] = cells.get(key); c.sum.add(at); c.n++;
  }
  for (const c of cells.values()) c.sum.divideScalar(c.n);
  for (let i = 0; i < n; i++) { const c = home[i], far = at.fromBufferAttribute(p, i).distanceToSquared(c.sum); if (far < c.far) { c.far = far; c.best = i; } }
  const out = [], seen = new Set(), index = g.index.array;
  const { start, count } = g.drawRange, end = Math.min(index.length, start + count);
  for (let i = start; i < end; i += 3) {
    let a = home[index[i]].best, b = home[index[i + 1]].best, c = home[index[i + 2]].best;
    if (a === b || b === c || a === c) continue;
    while (a > b || a > c) [a, b, c] = [b, c, a];
    const key = (a * n + b) * n + c; if (seen.has(key)) continue;
    seen.add(key); out.push(a, b, c);
  }
  return out;
}

/** Appends the coarse body to the index. Call it last: the picture keeps drawing the range it drew before. */
export function addShadow(g, cell) {
  const extra = coarse(g, cell), start = g.index.count, full = Math.min(g.drawRange.count, start);
  g.setIndex([...g.index.array, ...extra]); g.setDrawRange(0, full);
  g.userData.shadow = { full, start, count: extra.length };
  return g;
}

/** Lets a mesh throw the coarse shadow of whatever geometry it wears at the moment. */
export function throwCoarse(mesh) {
  mesh.castShadow = true;
  mesh.onBeforeShadow = (r, o, c, s, g) => { const x = g.userData.shadow; g.setDrawRange(x.start, x.count); };
  mesh.onAfterShadow = (r, o, c, s, g) => g.setDrawRange(0, g.userData.shadow.full);
}
