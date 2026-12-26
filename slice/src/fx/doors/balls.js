// Two things that roll. Boing is one enormous drop of goop that likes its life, and two rings that say when it lands:
// the big one waits, the small one closes in, and when they touch it is time to press. Snowball is moss, felt and everybody who was in the way.
import { BONE, YOU } from '../../core/config.js';
import { V, clamp, cos, max, min, sin } from '../../core/math.js';

const HOP = 1.05;
export function boing({ pop, thud, fire, ring, glow }) {
  const at = V(), to = V(), side = V(), dir = V(); let wink = 0, glad = 0;
  return {
    on(e) {
      if (e.type === 'start') wink = glad = 0;
      if (e.type === 'bounce') { thud(at.copy(e.p).setY(0.3), 2.5 + 2 * e.fat, 16 + 12 * e.super, e.super ? 16 : 9); pop(at, YOU, e.super ? 18 : 8, e.super ? 16 : 9, 0.42, true); if (e.n > 2) glad = 1; }
      if (e.type === 'beat' && e.n) { wink = 1; glad = 1; fire(at.copy(e.p).setY(0.6), 9 + min(6, e.n), 0.45, '#e9ffb0', 16, true); }
      if (e.type === 'ball' && e.state === 'gone') pop(e.p, YOU, 30, 14, 0.4, true);
    },
    draw(w, dt) {
      wink = max(0, wink - dt * 2.4); glad = max(0, glad - dt * 0.9); const b = w.rules.ball; if (!b || b.dead) return;
      const wide = b.r * (b.super ? 2.35 : 1.6), u = clamp(b.left / HOP), near = u < 0.17 ? 1 : 0; at.copy(b.land).setY(0.35);
      ring(at, wide, 1 + 3 * near, wide, near ? '#f4ffc4' : YOU); ring(at, wide * (1 + 1.7 * u), 1, wide * (1 + 1.7 * u), BONE);
      // It looks where it is going, and it is very pleased with itself.
      dir.copy(w.nose.tip).sub(b.p).setY(3).normalize(); side.set(-dir.z, 0, dir.x).normalize(); to.set(-dir.x * dir.y, 1 - dir.y * dir.y, -dir.z * dir.y).normalize(); const r = b.r * 1.02;
      for (const k of [-1, 1]) {
        const shut = (k > 0 && wink > 0.1) || w.t % 3.1 < 0.1 ? 0.15 : 1; at.copy(b.p).addScaledVector(dir, r * 0.9).addScaledVector(side, k * r * 0.33).addScaledVector(to, r * 0.22); glow(at, r * 0.17, r * 0.23 * shut, r * 0.17, '#fffdf0');
        at.addScaledVector(dir, r * 0.12).addScaledVector(side, clamp(b.v.z * 0.02, -1, 1) * -r * 0.05).addScaledVector(to, clamp(-b.v.y * 0.02, -1, 1) * -r * 0.05); glow(at, r * 0.085, r * 0.12 * shut, r * 0.085, '#1b1226');
      }
      for (let i = 0; i < 7; i++) { const q = i / 3 - 1; at.copy(b.p).addScaledVector(dir, r * (0.98 - 0.1 * q * q)).addScaledVector(side, q * r * 0.26).addScaledVector(to, -r * (0.2 + (0.05 + 0.13 * glad) * (1 - q * q) - 0.05)); glow(at, r * 0.045, r * 0.045, r * 0.045, '#33500a'); }
    },
  };
}
export function snow({ pop, thud, fire, lump, ring }) {
  const at = V(), axis = V(); let puff = 0;
  return {
    on(e) {
      const p = e.p;
      if (e.type === 'stick') pop(p, '#7d5a86', 3, 6, 0.3); if (e.type === 'peel') pop(p, '#efe0c2', 4, 6, 0.24);
      if (e.type === 'shove') { pop(p, YOU, 12, 12, 0.36, true); thud(at.copy(p).setY(0.3), 3, 14, 8); }
      if (e.type === 'thaw') { thud(at.copy(p).setY(0.3), 3, 40, 15); fire(p, 6 + e.n * 0.35, 0.55, '#efe0c2', 18); for (const c of ['#7d5a86', '#4b7a45', '#efe0c2']) pop(p, c, 14, 16, 0.5); }
      if (e.type === 'snowball') { thud(at.copy(p).setY(0.3), 4, 24, 12); if (e.state === 'merge') fire(p, 10, 0.6, '#efe0c2', 20); }
    },
    draw(w, dt) {
      const dust = dt && (puff -= dt) < 0; if (dust) puff = 0.05;
      for (const b of w.rules.snow) {
        if (b.dead) continue; const r = max(0.7, b.r * 0.9), fast = Math.hypot(b.v.x, b.v.z); axis.set(0, 1, 0).applyQuaternion(b.turn); at.copy(b.p); at.y += 0.12 * Math.abs(sin(b.spin * 1.5)); lump(at, r, r, r, null, axis);
        if (dust && fast > 1) { pop(at.set(b.p.x - b.v.x * 0.1, 0.4, b.p.z - b.v.z * 0.1), '#7d6287', 2, 4, 0.3 + 0.05 * b.r); }
        if (b.n >= 14) for (let i = 0; i < 3; i++) ring(at.set(b.p.x - b.v.x * 0.06 * i, 0.3, b.p.z - b.v.z * 0.06 * i), b.r * (1.15 + 0.12 * i + 0.05 * cos(w.t * 9)), 1, b.r * (1.15 + 0.12 * i), '#efe0c2'); // big enough for brutes: the ground says so
      }
    },
  };
}
