// Pass It On. Everybody has one under the arm, with a string. A lit string burns down where one can see it.
import { about } from '../../actors/about.js';
import { BONE } from '../../core/config.js';
import { V, cos, makeRandom, min, sin } from '../../core/math.js';
const HOT = ['#fffbe6', '#ffd071', '#ff9a4a'];

export function fuse({ bomb, glow, pop, fire }) {
  const at = V(), rnd = makeRandom(5); let spark = 0;
  return {
    on(e) {
      if (e.type === 'fuse') fire(at.copy(e.p).setY(e.p.y + about(e.foe.kind).size), 1.8, 0.2, '#ffd071', 8);
      if (e.type === 'puff') { pop(e.p, '#b07156', 5, 11, 0.45); pop(e.p, '#ffd071', 4, 13, 0.26); }
      if (e.type === 'nomatch') pop(e.p, '#6f5a7c', 3, 3, 0.2);
      if (e.type === 'sweep') fire(at.copy(e.p).setY(0.6), 7, 0.4, BONE, 10, true);
      if (e.type === 'blast' && e.n >= 7) for (let i = 0; i < min(24, e.n); i++) { const a = i * 2.4; pop(at.set(e.p.x + cos(a) * i * 0.4, 1, e.p.z + sin(a) * i * 0.4), HOT[i % 3], 2, 18, 0.34); }
    },
    draw(w, dt) {
      const now = dt && (spark -= dt) < 0; if (now) spark = 0.035;
      for (const e of w.foes) {
        if (e.dead || e.t < 0 || e.boss || e.gold || e.pull || (e.s === 'under' && e.up < 0.4)) continue; const { size, small } = about(e.kind), r = small ? 0.62 : 0.36 * size, lit = e.fuse > 0;
        // On the back of the small ones, on top of the large ones. Held up high as soon as it burns.
        const back = small ? 0.9 : 0, yaw = e.yaw ?? 0; at.set(e.p.x + cos(yaw) * back, e.p.y + (small ? (lit ? 2.4 : 0.55) : size * (e.kind === 'roof' ? 1.15 : 0.95)), e.p.z - sin(yaw) * back);
        const swell = lit ? 1 + 0.16 * Math.abs(sin(w.t * 22)) * (1 - e.fuse / e.long) : 1; bomb(at, r * swell, r * swell, r * swell);
        if (!lit) continue; const s = r * (0.3 + 0.16 * sin(w.t * 60 + e.seed)); at.y += r * (1.1 + 0.4 * e.fuse / e.long); glow(at, s, s, s, HOT[0]); glow(at, s * 1.7, s * 0.5, s * 0.5, HOT[1], null, w.t * 20); glow(at, s * 0.5, s * 1.7, s * 0.5, HOT[1]);
        if (now && rnd() < 0.7) pop(at, HOT[1 + (rnd() < 0.5 ? 1 : 0)], 1, 7, 0.16);
      }
    },
  };
}
