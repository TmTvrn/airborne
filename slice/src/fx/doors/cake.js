// Mind the Smallest One. He carries the cake over his head, all of it that is left, and walks on a tablecloth of peace:
// inside its edge nobody fights. One candle, because he is one.
import { PI, V, cos, max, min, sin } from '../../core/math.js';
const ROOM = 9, PARTY = ['#ffd9e6', '#cfc0ff', '#bfe9ff', '#ffc7a8', '#fff3c4'];

export function cake({ seed, pop, fire, slice, glow, cloth }) {
  const at = V(), spot = V(); let wide = 0;
  return {
    on(e) {
      if (e.type === 'hello') { for (const c of ['#ffd9e6', '#fff3c4']) pop(at.copy(e.p).setY(e.p.y + 2), c, 3, 5, 0.24); }
      if (e.type !== 'cake') return;
      if (e.state === 'hit') for (const c of ['#fff6ec', '#e08a9c', '#e8486a']) pop(at.copy(e.p).setY(e.p.y + 2.6), c, 12, 12, 0.42, true);
      else for (const c of PARTY) pop(at.copy(e.p).setY(e.p.y + 2.5), c, e.state === 'in' ? 3 : 14, e.state === 'in' ? 6 : 18, 0.34);
      if (e.state === 'over' || e.state === 'gift') fire(at.copy(e.p), 7, 0.6, '#ffd9e6', 16);
    },
    draw(w, dt) {
      const { foe: he, slices } = w.rules.cake; if (!he || he.dead) { wide = 0; return; }
      wide += (1 - wide) * min(1, dt * 3); spot.copy(he.p); const t = w.t, sad = he.sorry > 0 ? 1 : 0, r = 1.5, sway = sad ? 0.35 : 0.1;
      cloth(at.set(spot.x, 0.1, spot.z), ROOM * wide, 1, ROOM * wide, '#ffffff', null, t * 0.05);
      for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + t * 0.12, s = 0.28 + 0.1 * sin(t * 3 + i * 2); at.set(spot.x + cos(a) * ROOM * wide, 0.5 + s, spot.z + sin(a) * ROOM * wide); seed(at, s, s * 1.3, s, PARTY[i % 5]); } // little balls of light paper along its edge
      const top = spot.y + (sad ? 0.9 : 2.25) + 0.12 * Math.abs(sin(t * 7)), tilt = V(sway * sin(t * 3.5), 1, sway * cos(t * 2.7)).normalize(); at.set(spot.x, top, spot.z);
      for (let i = 0; i < slices; i++) slice(at, r, r, r, null, tilt, i * PI / 3);
      at.addScaledVector(tilt, r * 1.35); seed(at, 0.1, 0.42, 0.1, '#cfc0ff', tilt); at.addScaledVector(tilt, 0.6); const f = max(0.1, 1 + 0.25 * sin(t * 23)); glow(at, 0.15, 0.3 * f, 0.15, '#ffdf8a'); glow(at, 0.08, 0.17 * f, 0.08, '#fffbe6');
    },
  };
}
