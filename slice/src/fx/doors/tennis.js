// Match Point. Somebody has drawn a court with chalk and hung up a net. It is not straight, but it is there.
import * as T from 'three';
import { YOU } from '../../core/config.js';
import { V, cos, sin } from '../../core/math.js';

const NET = 33, HIGH = 1.7, CHALK = '#e9dcef', PARTY = ['#ffd9e6', '#cfc0ff', '#bfe9ff', '#fff3c4', '#e9ffb0'];
/** Flat strips along arcs and rays, wobbling a little like a line drawn by hand. */
function chalk({ near, far, wide }) {
  const xyz = [], add = (p, q, w) => { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, x = -dz / l * w, z = dx / l * w; for (const v of [[p.x + x, p.z + z], [q.x + x, q.z + z], [q.x - x, q.z - z], [p.x + x, p.z + z], [q.x - x, q.z - z], [p.x - x, p.z - z]]) xyz.push(v[0], 0.11, v[1]); };
  const at = (a, d) => V(cos(a) * d, 0, sin(a) * d), line = (from, to, n) => { let before = null; for (let i = 0; i <= n; i++) { const u = i / n, p = at(from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u + 0.12 * sin(i * 1.7)); if (before) add(before, p, 0.13 + 0.04 * sin(i * 2.3)); before = p; } };
  for (const d of [near, far, (NET + far) / 2]) line([-wide, d], [wide, d], 40); for (const a of [-wide, wide]) line([a, near], [a, far], 14); line([0, near], [0, (NET + far) / 2], 14);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3)); return new T.Mesh(g, new T.MeshBasicMaterial({ color: CHALK, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide }));
}
function net(wide) {
  const xyz = [], bar = (a, y0, b, y1, w) => { const p = V(cos(a) * NET, y0, sin(a) * NET), q = V(cos(b) * NET, y1, sin(b) * NET), up = Math.abs(y1 - y0) > Math.abs(b - a) * NET, s = up ? V(-sin(a) * w, 0, cos(a) * w) : V(0, w, 0); for (const [o, k] of [[p, 1], [q, 1], [q, -1], [p, 1], [q, -1], [p, -1]]) xyz.push(o.x + s.x * k, o.y + s.y * k, o.z + s.z * k); };
  const n = 40, sag = (i) => HIGH - 0.35 * sin(Math.PI * i / n), a = (i) => -wide * 1.06 + 2.12 * wide * i / n;
  for (let i = 0; i <= n; i++) bar(a(i), 0.1, a(i), sag(i), i % n ? 0.025 : 0.12); for (let i = 0; i < n; i++) { bar(a(i), sag(i), a(i + 1), sag(i + 1), 0.11); for (const k of [0.28, 0.55, 0.8]) bar(a(i), sag(i) * k, a(i + 1), sag(i + 1) * k, 0.025); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3)); return new T.Mesh(g, new T.MeshBasicMaterial({ color: '#d8c4e2', side: T.DoubleSide }));
}
export function tennis({ scene, pop, fire, ring }) {
  const at = V(); let court = null;
  return {
    on(e) {
      if (e.type === 'point') { if (e.you) { fire(at.copy(e.p).setY(0.7), 11, 0.6, YOU, 20, true); for (const c of PARTY) pop(at, c, 9, 17, 0.36); } else pop(e.p, '#7d6a86', 16, 8, 0.36); }
      if (e.type === 'out') pop(at.copy(e.p).setY(0.4), CHALK, 14, 9, 0.3);
      if (e.type === 'catch' && e.smash) fire(e.p, 6, 0.35, '#e9ffb0', 16);
      if (e.type === 'caught') pop(e.p, '#e0a02a', 10, 8, 0.3, true);
    },
    draw(w) {
      const { tennis: game } = w.rules; if (!game) return;
      if (!court) { court = new T.Group(); court.name = 'Court'; court.add(chalk(game.court), net(game.court.wide)); scene.add(court); } court.visible = true;
      if (game.land) { const r = 2.2 + 0.4 * sin(w.t * 14); at.copy(game.land).setY(0.35); ring(at, r, 2, r, YOU); ring(at, r * 0.5, 2, r * 0.5, '#f4ffc4'); }
    },
    leave() { if (court) court.visible = false; },
  };
}
