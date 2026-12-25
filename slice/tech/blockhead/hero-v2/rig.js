// Puts him together: gathers the parts by joint and material, lays them out, bakes his skin, and hands out his joints.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shade } from '../hero/shade.js';
import { unfold } from './skin/unfold.js';
import { bakeMaps } from './skin/bake.js';
import { makeDamage } from './skin/damage.js';
import { makeMaterials } from './skin/material.js';
import { KINDS, NODES } from './skin/fields.js';
export const SCALE = 0.43;
const METAL = new Set(['steel', 'chrome', 'wire']), tiny = (p) => p.kind === 'chrome' || (p.kind === 'dark' && !/-hole$| hole$/.test(p.name)), // too small to throw a shadow anyone sees
 
  DENSE = { vinyl: 1, white: 1, enamel: 1.05, band: 1.05, rubber: 0.75, steel: 1.35, chrome: 1.5, wire: 0.85, socket: 1, dark: 0.35 };
// Small round things may lie flat in one piece, a little stretched, before they fall into crumbs.
const BEND = { chrome: 0.12, dark: 0.12, steel: 0.4, wire: 0.45 };
const jointOf = (p) => (p.node === 'boot' ? (p.side > 0 ? 'bootL' : 'bootR') : p.node === 'hand' ? (p.side > 0 ? 'handL' : 'handR') : p.node);
export function dress(renderer, parts, rest, { size = 2048, scars = [], wear = 1, rays, anisotropy, extra } = {}) {
  const joints = {}, root = new T.Group(), sets = new Map(), t0 = performance.now(), log = {};
  root.name = 'hero';
  for (const n of NODES) { const g = (joints[n] = new T.Group()); g.name = n; g.position.set(...(rest[n] ?? [0, 0, 0])); root.add(g); }
  root.updateMatrixWorld(true);
  const own = [];
  for (const p of parts) {
    const joint = jointOf(p), P = p.geometry?.attributes.position;
    // What other parts cover for good is not drawn.
    if (p.covered) p.geometry.setIndex(p.geometry.index.array.reduce((l, v, i, I) => { if (i % 3 === 0 && ![v, I[i + 1], I[i + 2]].every((k) => p.covered(P.getX(k), P.getY(k), P.getZ(k)))) l.push(v, I[i + 1], I[i + 2]); return l; }, []));
    if (p.mesh) { joints[joint].add(p.mesh); own.push(p.mesh); continue; }
    const g = p.geometry, n = g.attributes.position.count, fill = (v, k = 1) => new T.BufferAttribute(new Float32Array(n * k).fill(v), k);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'edge', 'axisdir', 'kind', ...(p.kind === 'white' ? ['color'] : [])].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.kind) g.setAttribute('kind', fill(KINDS.indexOf(p.kind)));
    g.setAttribute('node', fill(NODES.indexOf(joint)));
    if (!g.attributes.edge) g.setAttribute('edge', fill(0));
    if (!g.attributes.axisdir) g.setAttribute('axisdir', fill(0, 3));
    const morph = Object.keys(g.morphAttributes).length > 0, metal = METAL.has(p.kind), key = joint + (metal ? ':metal' : ':shell') + (morph || p.moves ? ':' + p.name : '');
    if (!sets.has(key)) sets.set(key, { joint, metal, list: [], morph: morph || p.moves, moves: p.moves, name: p.name, dense: 0, area: 0 });
    sets.get(key).list.push(p);
  }
  // What throws a shadow comes first, so that the shadow pass can stop early.
  for (const s of sets.values()) s.list.sort((a, b) => tiny(a) - tiny(b));
  // Every kind keeps its own share of the sheet, so parts are laid out one by one and joined afterwards.
  const flat = [...sets.values()].flatMap((s) => s.list.map((p) => ({ s, p, geometry: p.geometry, dense: DENSE[p.kind] * (p.dense ?? (/collar/.test(p.name) ? 0.7 : 1)), bend: BEND[p.kind] })));
  for (const f of flat) { const m = (f.mesh = new T.Mesh(f.geometry)); m.name = f.p.name ?? f.p.kind; joints[f.s.joint].add(m); }
  root.updateMatrixWorld(true);
  for (const side of NODES) { const l = flat.filter((f) => f.s.joint === side).map((f) => f.mesh); if (l.length) shade(l, l); }
  for (const f of flat) f.mesh.removeFromParent();
  log.shade = performance.now() - t0;
  const { geometries, texels, pieces, used, per } = unfold(flat, size, size > 1024 ? 4 : 2);
  log.unfold = performance.now() - t0;
  const toys = [];
  for (const s of sets.values()) {
    const list = flat.map((f, i) => (f.s === s ? geometries[i] : null)).filter(Boolean), g = list.length > 1 ? mergeGeometries(list) : list[0];
    g.deleteAttribute('shade');
    s.shady = flat.reduce((n, f, i) => (f.s === s && !tiny(f.p) ? n + geometries[i].index.count : n), 0);
    toys.push({ geometry: g, rest: joints[s.joint].matrixWorld.clone(), group: s.joint, s });
  }
  const maps = bakeMaps(renderer, toys, { size, texels, scars, wear, rays, anisotropy }), damage = makeDamage(renderer, toys.map((t) => t.geometry), toys.map((t) => t.s.joint), 1024), paint = makeMaterials(maps, damage, extra);
  log.bake = performance.now() - t0;
  const meshes = toys.map((t, i) => {
    const m = new T.Mesh(t.geometry, t.s.metal ? paint.metal : t.geometry.attributes.color ? paint.glove : paint.shell);
    m.name = `${t.s.joint}-${t.s.metal ? 'metal' : 'shell'}${t.s.morph ? '-' + t.s.name : ''}`; m.castShadow = m.receiveShadow = true; m.userData.toy = i;
    if (!t.s.shady) m.castShadow = false;
    else if (t.s.shady < t.geometry.index.count) { m.onBeforeShadow = () => { t.geometry.drawRange.count = t.s.shady; }; m.onAfterShadow = () => { t.geometry.drawRange.count = Infinity; }; }
    joints[t.s.joint].add(m); return m;
  });
  // Parts that change shape on the processor (spring, brow, lips) are laid out too: their new places are copied over.
  const live = [];
  flat.forEach((f, i) => { if (f.s.moves) live.push({ a: f.geometry.attributes, b: geometries[i].attributes, from: Int32Array.from(geometries[i].userData.from), seen: -1 }); });
  const SPOTS = ['position', 'normal'], sync = () => {
    for (const o of live) {
      const v = o.a.position.version; if (v === o.seen) continue; o.seen = v;
      for (const k of SPOTS) { const p = o.a[k].array, q = o.b[k].array, { from } = o; for (let i = 0, j = 0; i < from.length; i++) { const n = from[i] * 3; q[j++] = p[n]; q[j++] = p[n + 1]; q[j++] = p[n + 2]; } o.b[k].needsUpdate = true; }
    }
  };
  return { root, sync, joints, meshes, own, maps, damage, paint, toys, stats: { per: per.map((q, i) => [flat[i].s.joint, flat[i].p.name, ...q]), texels, pieces, used, ...log, triangles: [...meshes, ...own].reduce((s, m) => s + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0), draws: meshes.length + own.length } };
}
