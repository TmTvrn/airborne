// Two evenings that belong to the nose. In Bless You pepper hangs in the air and goes in with everything else; in All You Can Eat
// a napkin ring lies under everybody who fits by now.
import { about } from '../../actors/about.js';
import { MENU } from '../../sim/twists/appetite.js';
import { YOU } from '../../core/config.js';
import { UP, V, cos, max, sin } from '../../core/math.js';

const RIPE = 0.8;
export function bless({ pop, fire, pepper, glow, wool, fly }) {
  const at = V(), side = V(), up = V(), dir = V(); let gust = null;
  // The sneeze itself rolls over the clearing: a wall of cotton wool, everything wet ahead of it, and what is left hangs about for a moment.
  function blow(dt) {
    const u = (gust.age += dt) / 1.05; if (u >= 1) { gust = null; return; }
    const { power, perfect } = gust, run = 1 - (1 - u) ** 3, reach = 10 + 34 * power, open = perfect ? 0.72 : 0.42, many = 34 + Math.round(50 * power);
    dir.copy(gust.dir).setY(gust.dir.y * 0.4).normalize(); side.crossVectors(dir, UP).normalize(); up.crossVectors(side, dir);
    for (let i = 0; i < many; i++) {
      const lag = 0.45 + 0.55 * ((i * 0.618) % 1), far = 1.5 + reach * run * lag, a = (((i * 0.7549) % 1) * 2 - 1) * open, high = ((i * 0.5698) % 1) * (0.4 + far * 0.1), s = (0.5 + 1.7 * power) * (0.5 + (i % 5) * 0.17) * (0.5 + run) * (1 - u * u);
      at.copy(gust.p).addScaledVector(dir, far * cos(a)).addScaledVector(side, far * sin(a)); at.y = max(s * 0.5, at.y * (1 - run * lag) + high); wool(at, s, s * 0.8, s, i % 4 ? '#d9efe6' : i % 8 ? '#a9f5d6' : '#f1ffd0', null, i + Math.floor(gust.age * 12) * 0.5);
    }
    const wet = u * 1.9; if (wet < 1) for (let i = 0; i < many; i++) {
      const a = (((i * 0.4123) % 1) * 2 - 1) * open * 0.9, far = 2 + reach * 1.15 * (1 - (1 - wet) ** 2) * (0.35 + 0.65 * ((i * 0.618) % 1)), s = (0.14 + 0.13 * (i % 3)) * (1 - wet ** 4);
      up.copy(dir).multiplyScalar(cos(a)).addScaledVector(side, sin(a)); at.copy(gust.p).addScaledVector(up, far); at.y = max(0.3, at.y + (i % 7) * 0.5 * wet - 7 * wet * wet); fly(at, s, s * 2.2, s, i % 3 ? '#7ff0c0' : YOU, up, i);
    }
  }
  return {
    on(e) {
      if (e.type === 'start') gust = null;
      if (e.type === 'itch') fire(e.p, 4.5, 0.35, '#ffd9e6', 14);
      if (e.type === 'sneeze') { gust = { p: e.p, dir: e.dir, power: e.power, perfect: e.perfect, age: 0 }; fire(e.p, 5 + 9 * e.power, 0.5, e.perfect ? YOU : '#7ff0c0', 20); if (e.perfect) fire(at.copy(e.p).addScaledVector(e.dir, 14), 13, 0.6, '#e9ffb0', 20, true); }
      if (e.type === 'oops') for (const c of ['#7ff0c0', '#5a4660', '#e9ffb0']) pop(e.p, c, 14, 22, 0.4, true);
    },
    draw(w, dt) {
      const n = w.nose, itch = w.rules.sneeze, t = w.t; dir.copy(n.aim).normalize(); side.crossVectors(dir, UP).normalize(); up.crossVectors(side, dir);
      for (let i = 0; i < 46; i++) { // drifts about, and on every breath it goes the same way as everybody
        const u = (i * 0.618 + t * (0.1 + 1.1 * itch)) % 1, a = i * i * 1.7 + (0.4 + 2.5 * itch) * u, r = (1.2 + 9 * (1 - u)) * (itch > 0 ? 1 : 1.5), s = (0.07 + 0.05 * (i % 3)) * sin(Math.PI * u);
        at.copy(n.tip).addScaledVector(dir, 1 + 17 * (1 - u)).addScaledVector(side, cos(a) * r).addScaledVector(up, sin(a) * r * 0.6 + 1); pepper(at, s, s, s, i % 4 ? '#3a2436' : '#a8765a', null, a + t * 3);
      }
      if (itch > 0.05) for (let i = 0; i < 8; i++) { // a wreath of tickles, one more for every eighth
        const a = i * 0.785 + t * 5, on = itch * 8 > i, hot = itch >= RIPE, s = on ? 0.16 + 0.12 * itch + (hot ? 0.12 * sin(t * 45 + i) : 0) : 0.07; at.copy(n.tip).addScaledVector(side, cos(a) * (2 + itch)).addScaledVector(up, sin(a) * (2 + itch)); glow(at, s, s, s, hot ? '#fffbe6' : on ? '#7ff0c0' : '#4f6f66');
      }
      if (gust) blow(dt);
    },
  };
}
export function appetite({ pop, fire, ring }) {
  const at = V(); let fresh = 0;
  return {
    on(e, w) {
      if (e.type === 'start') fresh = 0;
      if (e.type === 'grow') { if (e.up) { fresh = 1; fire(e.p, 6 + 2 * e.size, 0.55, YOU, 18); for (const c of ['#fff3c4', '#ffd9e6', YOU]) pop(e.p, c, 8 + 3 * e.size, 12, 0.36); } else pop(e.p, '#7d6a86', 14, 7, 0.36); }
      if (e.type === 'plate') for (const c of ['#fff3c4', '#ffd9e6']) pop(e.p, c, 10, 8, 0.3);
      if (e.type === 'gulp' && about(e.foe?.kind).size > 2) { fire(w.nose.tip, 5, 0.35, about(e.foe.kind).color, 14); pop(w.nose.tip, about(e.foe.kind).color, 14, 13, 0.5); }
    },
    draw(w, dt) {
      fresh = max(0, fresh - dt * 0.4); const { size } = w.rules;
      for (const e of w.foes) {
        if (e.dead || e.t < 0 || e.boss || e.pull) continue; const k = about(e.kind), course = MENU.findIndex((list) => list.includes(e.kind)); if (k.small || course > size) continue;
        const r = k.size * (1.25 + 0.06 * sin(w.t * 5 + e.seed) + (course === size ? 0.9 * fresh * Math.abs(sin(w.t * 6)) : 0)); at.set(e.p.x, 0.3, e.p.z); ring(at, r, 1.4, r, YOU); ring(at, r * 0.86, 1, r * 0.86, '#fff3c4');
      }
    },
  };
}
