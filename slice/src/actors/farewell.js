// Nobody dies here. Whoever is dealt with goes through three small scenes and is gone:
//   the blow       how they take it depends on what hit them: goop, acid, longshot, a passenger, a bomb (BLOWS)
//   the last word  what they think of it depends on who they are (WORDS)
//   the way home   on foot, in the air or straight down
// Pure numbers: where the body is and what mood it plays at a given age.
import { PI, abs, clamp, cos, ease, max, sin } from '../core/math.js';
import { about } from './about.js';

export const HOME = 2.2; // seconds until the last one is out of the picture
const WORD = 0.72, LEAVE = 1.4, HIP = 2, TURN = 2 * PI;
const between = (t, a, b, edge = 0.08) => clamp((t - a) / edge) * clamp((b - t) / edge);
/** A ball that bounces lower every time: 0 on the ground, 1 at the top of the first jump. */
const bounce = (u, times) => { const k = Math.floor(u * times); return k >= times ? 0 : abs(sin(u * times * PI)) * 0.5 ** k; };

// Every scene answers with a pose. What it does not mention is 0.
//   out, y         further away · above the ground        turn, roll, lean  round the upright axis · sideways · backwards when negative
//   flat, long     squashed · pulled long                 flail   arms and legs everywhere
//   daze, fist     stars · opinion                        shake   throws off whatever sticks to it
const BLOWS = {
  // Flat as a pancake, peels itself off the ground, shakes like a wet dog.
  goop: (t) => { const s = between(t, 0.44, 0.74, 0.06); return { out: 1.2 * ease(clamp(t / 0.2)), flat: between(t, 0, 0.36, 0.05), long: between(t, 0.33, 0.5, 0.07), shake: s, turn: 0.55 * sin(t * 58) * s, daze: between(t, 0.2, 0.48) }; },
  // Hot, hot, hot. Three hops on the spot, once all the way round.
  acid: (t) => { const u = clamp(t / 0.66); return { out: 0.8 * u, y: 2.3 * bounce(u, 3), flail: between(t, 0.02, 0.66), turn: TURN * ease(u), lean: -0.35 * sin(u * PI) }; },
  // Far back in one go, and down on the head. The legs need a moment to find out.
  snipe: (t) => {
    const u = clamp(t / 0.3), stuck = between(t, 0.27, 0.66, 0.05), pop = clamp((t - 0.62) / 0.14);
    return { out: 7 * (1 - (1 - u) ** 2), y: 3.4 * sin(PI * u) - 0.9 * stuck + 2 * sin(PI * pop), lean: -PI * (u + ease(pop)), flail: max(1 - u, stuck), roll: 0.18 * sin(t * 26) * stuck, flat: 0.6 * between(t, 0.27, 0.38, 0.04) };
  },
  // A skittle: spins like a top, the top gets tired.
  return: (t) => { const u = clamp(t / 0.74); return { out: 3.5 * (1 - (1 - u) ** 2), y: 2.6 * bounce(clamp(t / 0.36), 1), turn: 4 * TURN * (1 - (1 - u) ** 2), roll: 0.42 * sin(t * 17) * u * (1 - u) * 3, lean: 0.24 * cos(t * 17) * u, daze: clamp((t - 0.3) * 5) }; },
  // Nothing at all for half a second. Then over it goes, stiff as a board.
  bomb: (t) => { const over = clamp((t - 0.5) / 0.14), up = clamp((t - 0.66) / 0.08); return { out: 1.4 * clamp(t / 0.07), lean: -1.45 * over ** 2 * (1 - up), y: 0.35 * sin(PI * clamp((t - 0.62) / 0.1)), long: 0.35 * between(t, 0, 0.12, 0.03), flat: 0.3 * between(t, 0.6, 0.7, 0.03) }; },
  // From high up: a rubber ball in the end.
  fall: (t) => { const u = clamp(t / 0.7), h = bounce(u, 3); return { y: t < 0.03 ? 0 : 3.4 * h, flat: 0.8 * clamp(1 - h * 7) * (1 - u), long: 0.3 * h, roll: 0.5 * sin(u * 9) * (1 - u), daze: clamp((t - 0.4) * 5) }; },
  // Blown over backwards, twice.
  fizz: (t) => { const u = ease(clamp(t / 0.6)); return { out: 6 * u, y: 1.7 * bounce(clamp(t / 0.6), 2), lean: -2 * TURN * u, flail: 1 - u, daze: clamp((t - 0.5) * 5) }; },
};
BLOWS.pepper = BLOWS.fizz;

const stamp = (u) => abs(sin(u * PI * 4));
const GREEN = [
  // shakes a fist and stamps
  (u) => ({ fist: 1, y: 0.9 * stamp(u) }),
  // turns round and shows what it thinks
  (u, on) => ({ fist: 0.6, turn: PI * on, lean: 0.55 * on, roll: 0.3 * sin(u * 40) * on }),
  // says it is fine, falls over once more
  (u) => { const down = between(u, 0.3, 0.8, 0.12); return { fist: clamp(1.4 - u * 3), lean: -1.4 * down, daze: down, y: 0.3 * stamp(u) * (1 - down) }; },
];
const WORDS = {
  floater: GREEN, runner: GREEN,
  // Attention, about turn, all of it with dignity and the hat on backwards.
  captain: (u, on) => ({ fist: 1, lean: -0.24 * on, y: 0.7 * stamp(u / 2), turn: 0.7 * (sin(u * 6) > 0 ? on : -on) * (1 - u) }),
  // Tries to take off, twice.
  glider: (u) => ({ fist: 1, y: 3.2 * bounce(u, 2) - 0.6 * u, lean: 0.5 * sin(u * 12.6), roll: 0.4 * sin(u * 31) }),
  // Lies down and has a proper tantrum.
  brute: (u) => { const down = between(u, 0.02, 0.9, 0.16); return { fist: 1, flail: down, lean: -1.25 * down, y: 0.5 * down + 0.35 * down * stamp(u), roll: 0.3 * sin(u * 38) * down }; },
  // Looks for whoever did this. It is always just behind.
  packer: (u) => ({ fist: 1, turn: 2 * TURN * ease(u), roll: 0.28 * sin(u * PI), y: 0.5 * stamp(u) }),
  // On its cap, legs up, and still turning.
  ram: (u) => { const over = between(u, 0.02, 0.86, 0.14); return { fist: 1, lean: -PI * over, y: 0.9 * over, turn: 3 * TURN * (1 - (1 - u) ** 2), flail: over }; },
  // One loop, out of pride.
  hauler: (u) => ({ fist: 1, lean: -TURN * ease(u), y: 2.6 * sin(PI * u), out: 2 * sin(TURN * u) }),
  // A balloon somebody let go of.
  dragon: (u) => ({ fist: 1, y: 2 * sin(u * 23), out: 2 * sin(u * 17), roll: 0.7 * sin(u * 29), lean: 0.6 * sin(u * 19), flat: 0.3 * u }),
  // Four opinions about which way is home.
  roof: (u) => ({ fist: 1, turn: 0.75 * sin(u * 25), roll: 0.24 * sin(u * 31), y: 0.4 * stamp(u) }),
  // Back where it came from, head first.
  digger: (u) => { const down = ease(clamp(u * 3)); return { fist: 1, flail: 1, lean: -PI * down, y: 1.4 * sin(PI * clamp(u * 3)) - 0.8 * down, roll: 0.2 * sin(u * 30) * down }; },
  // Thank you, thank you. You have been a terrible audience.
  piper: (u) => ({ fist: u > 0.7 ? 1 : 0.4, lean: 0.95 * abs(sin(u * TURN)) }),
  // Both of them steer.
  netter: (u) => ({ fist: 1, turn: -2 * TURN * ease(u), roll: 0.5 * sin(u * 21), y: 0.9 * sin(u * 13) }),
};
const word = (f) => { const w = WORDS[f.ghost.kind] ?? GREEN[0]; return Array.isArray(w) ? w[Math.floor((f.ghost.seed ?? 0) * 7.7) % w.length] : w; };

/** Freezes a foe as it was when it was hit. The rules may forget it, the picture does not. */
export function remember(foe, by) {
  const flies = !!about(foe.kind).fly && !(foe.kind === 'floater'), small = !!about(foe.kind).small;
  return {
    by, age: 0, flies, small, a: foe.a ?? 0, d: foe.d ?? foe.p.length(), y: foe.p.y, shake: 0, soot: by === 'bomb',
    ghost: {
      ...foe, kind: foe.kind === 'floater' ? 'runner' : foe.kind, p: foe.p.clone(), v: foe.v.clone().set(0, 0, 0), s: 'in', wind: 0, flash: 0, pull: 0,
      ward: 0, tune: 0, daze: 0, panic: 0, whistle: 0, sail: false, crew: false, playing: false, load: null, stuck: false, up: 1, timer: 1, parts: null, squad: null,
    },
  };
}

/** Moves a farewell on. Returns false when it is over. `root` is the body's outermost group, `full` its own size. */
export function follow(f, dt, root, full) {
  f.age += dt;
  const t = f.age, g = f.ghost, run = clamp((t - LEAVE) / (HOME - LEAVE));
  if (t >= HOME) return false;
  const u = clamp((t - WORD) / (LEAVE - WORD)), blow = (BLOWS[f.by] ?? BLOWS.goop)(t), last = t > WORD ? word(f)(u, between(u, 0, 1, 0.14)) : {};
  // Heavy ones leave the ground less, and everything they do takes a little less room.
  const add = (k) => (t > WORD ? last[k] ?? 0 : blow[k] ?? 0), weight = f.small ? 1 : 0.6, landed = blow.out ?? 0;
  const goes = f.flies ? 38 : f.small ? 29 : 17, dizzy = f.by === 'return' ? 0.08 * sin(run * 15) * run : 0;
  const far = f.d + landed * (f.small ? 1 : 0.7) + (t > WORD ? max(0, last.out ?? 0) : 0) + goes * run ** 1.6, a = f.a + dizzy;
  // Some are in a hurry, some are sore: whoever stepped on acid skips all the way home.
  const skip = run > 0 && !f.flies ? abs(sin(t * (f.by === 'acid' ? 13 : 9))) * (f.by === 'acid' ? 1.5 : f.by === 'goop' ? 0 : 0.35) * (f.small ? 1 : 0.4) : 0;
  g.p.x = cos(a) * far; g.p.z = sin(a) * far;
  g.p.y = max(HIP - 1, (f.flies ? max(HIP, f.y - 4 * ease(clamp(t / 0.5))) + 14 * run ** 1.6 : HIP + max(0, f.y - HIP) * (1 - clamp(t / 0.12) ** 2)) + add('y') * weight + skip);
  g.d = 2 * f.d - far; // the way home, counted so that the feet step forwards
  g.t = (g.t ?? 0) + dt;
  g.v.set(run > 0 ? cos(a) * 20 : 0, 0, run > 0 ? sin(a) * 20 : 0);
  const flail = add('flail') > 0.4;
  g.daze = add('daze'); g.fist = t > WORD && run === 0 ? add('fist') : 0; g.rush = true;
  g.s = flail ? 'fall' : 'in'; g.away = run === 0 && !flail && f.by !== 'bomb' ? 1 : 0; g.leaving = f.flies && run > 0;
  if (g.kind === 'digger') { g.up = 1 - run * 1.6; g.s = run > 0.1 ? 'under' : 'flip'; } // his way home is right below him
  f.shake = blow.shake && t < WORD ? blow.shake : 0;
  const round = ease(clamp((t - LEAVE) / 0.16)), limp = f.small ? 0 : 0.11 * sin(t * 21) * (run > 0 ? 1 : 0), dive = f.flies ? run * (1 - run) : 0;
  root.position.copy(g.p);
  root.rotation.set(add('roll') + limp + 0.6 * sin(t * 11) * dive + 0.2 * sin(t * 15) * g.daze, -f.a + add('turn') + PI * round, add('lean') + 0.5 * sin(t * 13) * dive);
  const flat = 0.62 * add('flat'), end = clamp((1 - run) / 0.2), tall = (1 - flat) * (1 + 0.42 * add('long')), wide = 1 / Math.sqrt(tall);
  root.scale.set(full * end * wide, full * end * tall, full * end * wide);
  return true;
}
