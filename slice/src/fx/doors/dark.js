// Lights Out. Whoever cannot be aimed at is a pair of eyes, and a pair of eyes blinks.
import { about } from '../../actors/about.js';
import { BONE } from '../../core/config.js';
import { V, clamp, sin } from '../../core/math.js';

const SEEN = 0.35; // from here on the rules let you aim at them
export function dark({ glow, pop, fire, seed }) {
  const at = V(), to = V(), side = V();
  return {
    on(e, w) {
      if (e.type === 'blink') { const { size } = about(e.foe.kind); fire(at.copy(e.p).setY(e.p.y + size * 0.5), 1.6 + size, 0.35, '#e9ffb0', 8); }
      if (e.type === 'lights') for (const c of ['#ffd9e6', '#cfc0ff', '#bfe9ff', '#fff3c4']) for (let i = 0; i < 4; i++) pop(at.set(24 + i * 6, 8, -24 + i * 16), c, 5, 16, 0.4);
    },
    draw(w) {
      if (w.rules.dark < 0.2) return; const n = w.nose;
      for (const e of w.foes) {
        if (e.dead || e.t < 0 || e.boss || e.kind === 'floater' || e.s === 'under') continue; const hidden = clamp((SEEN + 0.2 - (e.lit ?? 0)) * 4) * w.rules.dark; if (hidden < 0.05) continue;
        const { size, small } = about(e.kind), open = (w.t * 0.5 + e.seed) % 2.3 < 0.12 ? 0.12 : 1, s = (0.13 + 0.055 * size) * hidden;
        to.copy(n.base ?? n.tip).setY(9).sub(e.p).normalize(); side.set(-to.z, 0, to.x).normalize();
        at.copy(e.p).addScaledVector(to, size * 0.75); at.y += small ? 0.9 + 0.1 * sin(w.t * 9 + e.seed) : size * 0.25;
        for (const k of [-1, 1]) { to.copy(at).addScaledVector(side, k * (0.24 + size * 0.1)); glow(to, s, s * 1.25 * open, s, BONE); }
      }
      // A few fireflies are left. They keep far away from the goop.
      for (let i = 0; i < 9; i++) { const a = w.t * 0.21 + i * 1.9; at.set(48 + 9 * sin(a), 9 + 4 * sin(a * 1.7 + i), 26 * sin(a * 0.6 + i)); const s = 0.13 * clamp(sin(w.t * 1.4 + i * 2) + 0.6); if (s > 0.02) seed(at, s, s, s, '#cfc0ff'); }
    },
  };
}
