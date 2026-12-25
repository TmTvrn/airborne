// Puts a bully together: hangs his parts on his joints, lays them out on one sheet, paints and bakes it, hands out the joints.
// `nodes`: [{ name, parent?, at: [x, y, z], turn?: [rx, ry, rz], shade?: name of the group it shares its corner shadows with }], parents first.
// `parts`: [{ node, kind, name, geometry, dense?, covered?(x,y,z) }] or finished ones with their own material [{ node, mesh, name }].
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { unfold } from '../hero-v2/skin/unfold.js';
import { makeDamage } from '../hero-v2/skin/damage.js';
import { bakeMaps } from './skin/bake.js';
import { makeMaterials } from './skin/material.js';
import { KINDS, METALS } from './skin/fields.js';
export const SCALE = 0.43; // metres per unit, the hero's own
const DENSE = { red: 1, blue: 1, yellow: 1, black: 0.8, steel: 1.1, chrome: 1.4, brass: 1.2, ink: 0.4, dark: 0.3 }, tiny = (p) => p.kind === 'chrome' || p.kind === 'dark' || p.kind === 'ink';
export function dress(renderer, name, nodes, parts, { size = 2048, scars = [], wear = 1, rays = 48, anisotropy, extra } = {}) {
  const t0 = performance.now(), log = {}, root = new T.Group(), joints = {}, names = nodes.map((n) => n.name), sets = new Map(), own = [];
  root.name = name;
  for (const n of nodes) { const g = (joints[n.name] = new T.Group()); g.name = n.name; g.position.set(...n.at); if (n.turn) g.rotation.set(...n.turn); (n.parent ? joints[n.parent] : root).add(g); }
  root.updateMatrixWorld(true);
  for (const p of parts) {
    if (!joints[p.node]) throw new Error(`${name}: no joint ${p.node} for ${p.name}`);
    if (p.mesh) { joints[p.node].add(p.mesh); own.push(p.mesh); continue; }
    const g = p.geometry, P = g.attributes.position, n = P.count, fill = (v, k = 1) => new T.BufferAttribute(new Float32Array(n * k).fill(v), k);
    if (p.covered) g.setIndex(g.index.array.reduce((l, v, i, I) => { if (i % 3 === 0 && ![v, I[i + 1], I[i + 2]].every((k) => p.covered(P.getX(k), P.getY(k), P.getZ(k)))) l.push(v, I[i + 1], I[i + 2]); return l; }, []));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'edge', 'axisdir'].includes(k)) g.deleteAttribute(k);
    if (KINDS.indexOf(p.kind) < 0) throw new Error(`${name}: unknown kind ${p.kind}`);
    g.setAttribute('kind', fill(KINDS.indexOf(p.kind))); g.setAttribute('node', fill(names.indexOf(p.node)));
    if (!g.attributes.edge) g.setAttribute('edge', fill(0));
    if (!g.attributes.axisdir) g.setAttribute('axisdir', fill(0, 3));
    const metal = METALS.has(p.kind), key = p.node + (metal ? ':metal' : ':shell');
    if (!sets.has(key)) sets.set(key, { joint: p.node, metal, list: [] });
    sets.get(key).list.push(p);
  }
  for (const s of sets.values()) s.list.sort((a, b) => tiny(a) - tiny(b));
  const flat = [...sets.values()].flatMap((s) => s.list.map((p) => ({ s, p, geometry: p.geometry, dense: DENSE[p.kind] * (p.dense ?? 1), bend: METALS.has(p.kind) ? 0.2 : undefined })));
  const { geometries, texels, pieces, used } = unfold(flat, size, size > 1024 ? 4 : 2);
  log.unfold = performance.now() - t0;
  const toys = [...sets.values()].map((s) => {
    const list = flat.map((f, i) => (f.s === s ? geometries[i] : null)).filter(Boolean), g = list.length > 1 ? mergeGeometries(list) : list[0];
    g.deleteAttribute('shade'); s.shady = flat.reduce((n, f, i) => (f.s === s && !tiny(f.p) ? n + geometries[i].index.count : n), 0);
    return { geometry: g, rest: joints[s.joint].matrixWorld.clone(), group: nodes.find((n) => n.name === s.joint).shade ?? s.joint, s };
  });
  const maps = bakeMaps(renderer, toys, { size, texels, scars, wear, rays, anisotropy }), damage = makeDamage(renderer, toys.map((t) => t.geometry), toys.map((t) => t.s.joint), 1024), paint = makeMaterials(maps, damage, extra);
  log.bake = performance.now() - t0;
  const meshes = toys.map((t, i) => {
    const m = new T.Mesh(t.geometry, t.s.metal ? paint.metal : paint.shell); m.name = `${t.s.joint}-${t.s.metal ? 'metal' : 'shell'}`; m.castShadow = m.receiveShadow = true; m.userData.toy = i;
    if (!t.s.shady) m.castShadow = false;
    else if (t.s.shady < t.geometry.index.count) { m.onBeforeShadow = () => { t.geometry.drawRange.count = t.s.shady; }; m.onAfterShadow = () => { t.geometry.drawRange.count = Infinity; }; }
    joints[t.s.joint].add(m); return m;
  });
  root.scale.setScalar(SCALE);
  return { root, joints, meshes, own, maps, damage, paint, stats: { texels: Math.round(texels), pieces, used: +used?.toFixed?.(2), ...log, triangles: Math.round([...meshes, ...own].reduce((s, m) => s + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0)), draws: meshes.length + own.length } };
}
// Plain paint for looking at shapes only: quick, no baking.
const P = (color, o) => new T.MeshPhysicalMaterial({ color, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.15, ...o }), bare = { metalness: 1, clearcoat: 0, roughness: 0.3 };
export const PLAIN = { red: P('#b3110f'), blue: P('#1a3a86'), yellow: P('#efac12'), black: P('#17161a'), steel: P('#b9b4ae', bare), chrome: P('#d2cdc6', { ...bare, roughness: 0.18 }), brass: P('#c79a4c', bare), ink: P('#0b0a0c'), dark: P('#050406') };
export function rough(name, nodes, parts) {
  const root = new T.Group(), joints = {}; root.name = name;
  for (const n of nodes) { const g = (joints[n.name] = new T.Group()); g.name = n.name; g.position.set(...n.at); if (n.turn) g.rotation.set(...n.turn); (n.parent ? joints[n.parent] : root).add(g); }
  const meshes = parts.map((p) => { const m = p.mesh ?? new T.Mesh(p.geometry, PLAIN[p.kind]); m.name = p.name; if (!p.mesh) m.castShadow = m.receiveShadow = true; joints[p.node].add(m); return m; });
  root.scale.setScalar(SCALE); return { root, joints, meshes, own: [], stats: { triangles: Math.round(meshes.reduce((s, m) => s + (m.geometry.index?.count ?? 0) / 3, 0)) } };
}
