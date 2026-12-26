// Nobody dies here. Whoever is splattered lands on their seat, sees stars, shakes a fist
// and goes home. Pure numbers: where the body is and what mood it plays at a given age.
import { clamp, cos, ease, max, PI, sin } from '../core/math.js';
import { about } from './about.js';

export const HOME = 1.5; // seconds until the last one is out of the picture
const DAZED = 0.14, ANGRY = 0.5, LEAVE = 0.88, HIP = 2;
const between = (t, a, b, edge = 0.08) => clamp((t - a) / edge) * clamp((b - t) / edge);

/** Freezes a foe as it was when it was hit. The rules may forget it, the picture does not. */
export function remember(foe, by) {
  const flies = !!about(foe.kind).fly && !(foe.kind === 'floater'), small = !!about(foe.kind).small;
  return {
    by, age: 0, flies, small, a: foe.a ?? 0, d: foe.d ?? foe.p.length(), y: foe.p.y,
    ghost: {
      ...foe, kind: foe.kind === 'floater' ? 'runner' : foe.kind, p: foe.p.clone(), v: foe.v.clone().set(0, 0, 0), s: 'in', wind: 0, flash: 0, pull: 0,
      ward: 0, tune: 0, daze: 0, panic: 0, whistle: 0, sail: false, crew: false, playing: false, load: null, stuck: false, up: 1, timer: 1, parts: null,
    },
  };
}

/** Moves a farewell on. Returns false when it is over. `root` is the body's outermost group, `full` its own size. */
export function follow(f, dt, root, full) {
  f.age += dt;
  const t = f.age, g = f.ghost, run = clamp((t - LEAVE) / (HOME - LEAVE));
  if (t >= HOME) return false;
  const daze = between(t, DAZED, ANGRY + 0.05), fist = between(t, ANGRY, LEAVE), knock = 1 - (1 - clamp(t / 0.28)) ** 2;
  const far = f.d + 1.5 * knock + (f.flies ? 34 : f.small ? 25 : 15) * run ** 1.7;
  // Everybody leaves the ground for a moment, the big ones only just.
  const hop = f.small ? 7 : f.flies ? 0 : 3.5, stamp = fist * Math.abs(sin(t * 19)) * (f.small ? 0.9 : 0.35);
  g.p.x = cos(f.a) * far; g.p.z = sin(f.a) * far;
  g.p.y = f.flies ? max(HIP, f.y - 4 * ease(clamp(t / 0.5))) + 13 * run ** 1.6 : max(HIP, f.y + hop * t - 19 * t * t) + stamp;
  g.d = 2 * f.d - far; // the way home, counted so that the feet step forwards
  g.t = (g.t ?? 0) + dt;
  g.v.set(run > 0 ? cos(f.a) * 20 : 0, 0, run > 0 ? sin(f.a) * 20 : 0);
  g.daze = daze; g.fist = fist; g.rush = true;
  g.away = t < LEAVE ? 1 : 0;
  g.leaving = f.flies && run > 0;
  if (g.kind === 'digger') { g.up = 1 - run * 1.6; g.s = run > 0.1 ? 'under' : 'flip'; } // his way home is right below him
  const turn = ease(clamp((t - LEAVE + 0.06) / 0.16)), sway = sin(t * 15) * 0.2 * daze;
  // Knocked over backwards first, then drunk, then a limp on every second step.
  const back = -0.9 * between(t, 0, DAZED + 0.12, 0.1), limp = f.small ? 0 : 0.11 * sin(t * 21) * (run > 0 ? 1 : 0);
  root.position.copy(g.p);
  root.rotation.set(sway + limp + (f.flies ? 0.55 * sin(t * 11) * (1 - run) : 0), -f.a + PI * turn, f.flies ? 0.3 * sin(t * 13) * (1 - run) : back);
  const squash = 1 - 0.42 * between(t, 0, 0.2, 0.09), end = clamp((1 - run) / 0.22);
  root.scale.set(full * end / squash ** 0.5, full * end * squash, full * end / squash ** 0.5);
  return true;
}
