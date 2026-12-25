// Marks put somewhere on purpose, in the space of the node they are on. Owner: paint.
//   mark('chip', nodes, 'body', [x,y,z], [x,y,z]|null, width, power, middle?)      power 0..1
// Drawn by scars() in hero-v2/skin/fields.js:
//   cut      a deep line from a to b, `width` = half its width (.015 to .03; thinner ones bead up on the sheet)
//   scrape   a raked patch dragged from a to b (.05 to .15)
//   dent     a soft hollow at a (.1 to .4)
//   chip     paint gone along a..b (.02 to .1)
//   print    a fingerprint, a..b its long way (.12 to .2)
//   scuff    a dull smear from a to b
// Drawn by placed() in enamel.js, on painted parts:
//   knock    a corner that is always hit first: around a, and b and m if given, the paint is eaten away in radius `width`
//   bleed    rust running from a (a screw, a deep chip) down to b, `width` = half its width at the top
//   crush    paint and sheet torn open by a hard blow: crumpled bare metal in radius `width`, cracks running out (one per bully!)
//   drip     a run of paint that dried on its way from a to b, thick at the end (width .02 to .04)
//   rubber   turns the black paint inside the box from a to b into rubber (soles, tires, bumpers)
// `wearOf(nodes, parts, { room })` finds the convex corners, screws and soles by itself and gives marks for them:
//   marks: [...yours, ...wearOf(nodes, parts, { room: 96 - yours.length })]        96 marks is all the sheet takes.
import * as T from 'three';
const KIND = { cut: 0, scrape: 1, dent: 2, chip: 3, print: 4, scuff: 5, knock: 6, bleed: 7, crush: 8, drip: 9, rubber: 10 };
export const OURS = 100; // added to the node of our own kinds, so that the hero's scars() passes them by
let n = 0;
const make = (kind, node, a, b, m, w, power) => ({ kind: KIND[kind], node: node + (KIND[kind] > 5 ? OURS : 0), a, b, m, w, power, seed: ((n++ * 7.31) % 50) + 1 });
export function mark(kind, nodes, node, a, b, w, power = 1, m) {
  if (!(kind in KIND)) throw new Error(`no such mark: ${kind}`);
  const i = nodes.findIndex((x) => x.name === node); if (i < 0) throw new Error(`no node ${node} for the mark ${kind}`);
  if (kind === 'knock') { b ??= a; m ??= a; } else if (kind === 'drip' || kind === 'bleed') b ??= [a[0], a[1] - w * 10, a[2]];
  b ??= [a[0] + 0.0001, a[1] + 0.02, a[2]]; m ??= a.map((v, i) => (v + b[i]) / 2);
  return make(kind, i, a, b, m, w, power);
}
const rnd = (x, y, z, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 53.3) * 43758.5453; return v - Math.floor(v); };
export function wearOf(nodes, parts, { room = 96, amount = 1, bleeds = true } = {}) {
  const out = [], knocks = [], P = new T.Vector3(), Q = new T.Vector3(), turn = {};
  for (const x of nodes) { const q = new T.Quaternion().setFromEuler(new T.Euler(...(x.turn ?? [0, 0, 0]))); turn[x.name] = x.parent ? turn[x.parent].clone().multiply(q) : q; }
  for (const p of parts) {
    if (p.mesh || !['red', 'blue', 'yellow', 'black', 'chrome'].includes(p.kind)) continue;
    const node = nodes.findIndex((x) => x.name === p.node), at = p.geometry.attributes.position, nor = p.geometry.attributes.normal, edge = p.geometry.attributes.edge, down = new T.Vector3(0, -1, 0).applyQuaternion(turn[p.node].clone().invert());
    p.geometry.computeBoundingBox(); const box = p.geometry.boundingBox, size = box.getSize(new T.Vector3());
    if (p.kind === 'chrome') { // each screw of the part: its pieces that hang together
      if (!bleeds) continue;
      const seen = []; for (let i = 0; i < at.count; i++) { P.fromBufferAttribute(at, i); let s = seen.find((s) => s.distanceToPoint(P) < 0.08); if (!s) seen.push((s = new T.Box3())); s.expandByPoint(P); }
      for (const s of seen) { const c = s.getCenter(new T.Vector3()), z = s.getSize(new T.Vector3()), r = Math.max(z.x, z.y, z.z) / 2; if (r > 0.3 || r < 0.02 || rnd(c.x, c.y, c.z) > 0.6) continue; c.addScaledVector(down, r * 0.7); const e = c.clone().addScaledVector(down, r * (4 + 6 * rnd(c.z, c.x, c.y))); out.push(make('bleed', node, c.toArray(), e.toArray(), c.clone().lerp(e, 0.5).toArray(), r * 0.85, 0.6 + 0.4 * rnd(c.y, c.z, c.x))); }
      continue;
    }
    if (p.kind === 'black' && /sole|tire|tyre|rubber|pad|bumper/i.test(p.name)) { out.push(make('rubber', node, box.min.toArray(), box.max.toArray(), box.getCenter(P).toArray(), 0.02, 1)); continue; }
    // Corners: worn vertices of three faces that look different ways, close together, bulging outwards.
    const cells = new Map(), s = 0.12;
    for (let i = 0; i < at.count; i++) if (edge?.getX(i) > 0.9) { const k = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v / s)).join(); cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i]); }
    const done = new Set(), I = p.geometry.index.array, mid = new Map();
    // How each worn vertex's own flat face goes on, to tell corners from notches.
    for (let t = 0; t < I.length; t += 3) for (let a = 0; a < 3; a++) for (const b of [(a + 1) % 3, (a + 2) % 3]) { const i = I[t + a], j = I[t + b]; if (edge?.getX(i) > 0.9 && nor.getX(i) * nor.getX(j) + nor.getY(i) * nor.getY(j) + nor.getZ(i) * nor.getZ(j) > 0.999) { const m = mid.get(i) ?? mid.set(i, [0, 0, 0, 0]).get(i); m[0] += at.getX(j); m[1] += at.getY(j); m[2] += at.getZ(j); m[3]++; } }
    for (const [k, l0] of cells) {
      if (done.has(k)) continue; const [x, y, z] = k.split(',').map(Number), l = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const o = cells.get(`${x + a},${y + b},${z + c}`); if (o) for (const i of o) if (Q.fromBufferAttribute(at, i).distanceTo(P.fromBufferAttribute(at, l0[0])) < 0.14) l.push(i); }
      const faces = []; for (const i of l) { const v = new T.Vector3().fromBufferAttribute(nor, i); if (!faces.some((f) => f.n.dot(v) > 0.86)) faces.push({ n: v, p: new T.Vector3().fromBufferAttribute(at, i), m: mid.get(i) }); }
      if (faces.length < 3 || Math.abs(P.copy(faces[0].n).cross(faces[1].n).dot(faces[2].n)) < 0.12) continue;
      if (faces.some((f) => faces.some((g) => g.m && Q.set(g.m[0], g.m[1], g.m[2]).divideScalar(g.m[3]).sub(f.p).dot(f.n) > 0.004))) continue;
      done.add(k); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) done.add(`${x + a},${y + b},${z + c}`);
      const c = faces.reduce((v, f) => v.add(f.p), new T.Vector3()).divideScalar(faces.length), r = rnd(c.x, c.y, c.z, node);
      knocks.push({ node, c: c.toArray(), r, w: Math.min(0.34, 0.09 + 0.10 * Math.sqrt(Math.max(size.x, size.y, size.z))) * (0.55 + 0.75 * r) * amount, score: r * Math.max(size.x, size.y, size.z) });
    }
  }
  // Three corners of like size share one mark. The rest of the corners stay whole.
  knocks.sort((a, b) => b.score - a.score); const left = Math.max(0, room - out.length); knocks.length = Math.min(knocks.length, Math.ceil(knocks.length * 0.72), left * 3);
  for (let i = 0; i < nodes.length; i++) { const l = knocks.filter((k) => k.node === i).sort((a, b) => a.w - b.w); for (let j = 0; j < l.length; j += 3) { const [a, b = a, c = b] = l.slice(j, j + 3); out.push(make('knock', i, a.c, b.c, c.c, (a.w + b.w + c.w) / 3, 0.55 + 0.45 * b.r)); } }
  return out.slice(0, room);
}
