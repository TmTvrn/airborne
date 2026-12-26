// One little story per place. It goes on while you are busy, one chapter per act, and always between two fights.
//
// A chapter is a generator: every `yield` is one picture (a twelfth of a second) and answers with its length. It never
// decides anything about the game and can be cut off at any moment: when it gets loud, everybody runs (see life.js).
//   s.who(i)          the i-th neighbour, on stage            s.go(f, a, d, speed)   walks them along the ground
//   s.at(a, d, y)     a point, a in radians, 0 straight ahead  s.wait(seconds, pose)  pose(t, u) every picture, u runs 0..1
//   s.folk            hold, lay and span for things            s.keep(name, draw)     stays on stage until the evening ends
import { PI, V, abs, clamp, cos, sin } from '../core/math.js';

const ALL = (...runs) => (function* () { // several at once, until the last one is done
  let left = runs; let dt = yield; while (left.length) { left = left.filter((r) => !r.next(dt).done); if (left.length) dt = yield; }
})();
const cheer = (f, t, k = 1) => { f.arms[0] = f.arms[1] = 2.7 + 0.3 * sin(t * 14 + f.i); f.up = 0.45 * k * abs(sin(t * 7 + f.i)); };
const calm = (f) => { f.arms[0] = f.arms[1] = 0; f.up = f.lean = f.roll = f.squash = 0; f.blind = false; };

// GLADE. You have left a footprint. It becomes, in this order: a problem, a monument, and business.
const PRINT = [1.13, 32];
function* measure(s) {
  const print = s.at(...PRINT, 0.07), [f, g] = [s.who(0, 1.2, 47), s.who(1, 1.22, 49)], heel = s.at(1.17, 29.4, 0.5), toe = s.at(1.13, 35.4, 0.5);
  yield* ALL(s.go(f, 1.13, 35.4, 9), s.go(g, 1.17, 37, 8));
  yield* ALL((function* () { yield* s.go(f, 1.17, 29.4, 5, () => { s.folk.span('tape', toe, V(f.p.x, 0.6, f.p.z), 2.2); }); })(),
    s.wait(1.4, () => { s.look(g, print); g.arms[1] = 1.4; s.folk.hold(g, 'board', [-0.1, 0.8, 0.62], [-0.4, PI, 0]); }));
  yield* s.wait(1.7, (t) => { s.folk.span('tape', toe, heel, 2.2); s.look(f, print); s.look(g, print); f.arms[0] = f.arms[1] = 2.2; f.lean = -0.22 * clamp(t * 4); g.arms[1] = 1.4 + 0.3 * sin(t * 22); s.folk.hold(g, 'board', [-0.1, 0.8, 0.62], [-0.4, PI, 0]); });
  calm(f); calm(g); yield* ALL(s.go(f, 1.24, 50, 11), s.go(g, 1.24, 52, 10, () => s.folk.hold(g, 'board', [0, 2.2, 0], [PI / 2, 0, 0])));
}
const CORNERS = [[1.02, 35.8], [1.27, 35.8], [1.3, 28.5], [1.02, 28.5]];
const fence = (s, n) => { for (let i = 0; i < n; i++) { const p = s.at(...CORNERS[i]); s.folk.lay('post', p, 0, 1.4); if (i) s.folk.span('rope', p.clone().setY(1.9), s.at(...CORNERS[i - 1], 1.9), 1.2); if (i === 3) s.folk.span('rope', p.clone().setY(1.9), s.at(...CORNERS[0], 1.9), 1.2); } };
function* fenceIt(s) {
  const f = s.who(0, 1.22, 48), g = s.who(1, 1.24, 50); let done = 0;
  for (const [i, corner] of CORNERS.entries()) {
    yield* ALL(s.go(f, corner[0], corner[1] + 1.5, 13, () => { fence(s, done); f.arms[0] = f.arms[1] = 1.5; s.folk.hold(f, 'post', [0, 0.7, 0.7]); }), s.go(g, corner[0] + 0.08, corner[1] + 3, 13));
    done = i + 1; s.keep('fence', () => fence(s, done)); calm(f);
    yield* s.wait(0.25, (t) => { f.squash = 0.2 * sin(t * 12); });
  }
  yield* s.wait(0.9, (t) => { cheer(f, t, 0.5); cheer(g, t, 0.5); }); calm(f); calm(g);
  yield* ALL(s.go(f, 1.24, 50, 10), s.go(g, 1.24, 52, 10));
}
const plaque = (s) => s.folk.lay('plaque', s.at(1.0, 37), -PI / 2 - 0.35, 1.35);
function* unveil(s) {
  const f = s.who(0, 1.1, 50), g = s.who(1, 1.14, 52);
  yield* ALL(s.go(f, 1.0, 38.2, 9, () => { f.arms[0] = f.arms[1] = 2.9; s.folk.hold(f, 'plaque', [0, 3.3, -1.4], [PI / 2, 0, 0], 0.95); }), s.go(g, 1.05, 39.5, 9));
  s.keep('plaque', () => plaque(s)); calm(f);
  yield* s.wait(1.8, (t) => { for (const x of [f, g]) { s.face(x); x.arms[0] = 2.2; x.arms[1] = 0; x.lean = 0.5 * abs(sin(t * 2)); } }); // they salute. Not you, the foot
  calm(f); calm(g); yield* ALL(s.go(f, 1.24, 51, 10), s.go(g, 1.24, 53, 10));
}
function* tour(s) {
  const print = s.at(...PRINT), guide = s.who(0, 1.24, 46), guests = [1, 2, 3].map((i) => s.who(i, 1.25, 48 + i * 2)), flag = () => { guide.arms[1] = 2.9; s.folk.hold(guide, 'flag', [-0.5, 1.9, 0.1]); };
  yield* ALL(s.go(guide, 0.99, 34, 8, flag), ...guests.map((g, i) => s.go(g, 1.0 - 0.005 * i, 36.5 + i * 2.1, 8)));
  yield* s.wait(2.6, (t) => { s.look(guide, guests[1].p); guide.arms[0] = 1.5 + 0.4 * sin(t * 6); flag(); guests.forEach((g, i) => { s.look(g, print); const wow = clamp((t - 0.4 - i * 0.35) * 4); g.arms[0] = g.arms[1] = 2.3 * wow; g.lean = -0.25 * wow; }); });
  guests.forEach(calm); yield* ALL(s.go(guide, 1.24, 50, 9, flag), ...guests.map((g, i) => s.go(g, 1.24, 49 + i * 2, 9)));
}

// LANTERN. It is the middle of the night, and one of them walks in her sleep.
const candle = (s, f) => { f.arms[0] = f.arms[1] = 1.45; s.folk.hold(f, 'candle', [0, 1.1, 0.85]); };
const asleep = (f) => { f.roll = 0.1 * sin(f.step * 0.5); };
function* sleepwalk(s, watchers, string) {
  const d = 50.5, f = s.who(0, -0.95, 60), others = Array.from({ length: watchers }, (_, i) => s.who(i + 1, -0.99, 62 + i * 2)), dreamer = () => { candle(s, f); asleep(f); };
  yield* s.go(f, -0.8, d, 7, dreamer);
  const line = () => { if (string) s.folk.span('rope', V(f.p.x, 1.2, f.p.z), V(others[0].p.x, 1.4, others[0].p.z), 0.7); };
  // They tiptoe after her. One must not wake them, everybody knows that.
  yield* ALL(s.go(f, 0.12, d, 6.4, () => { dreamer(); line(); }), ...others.map((o, i) => (function* () { yield* s.wait(1.2 + i * 0.3); yield* s.go(o, 0.02 - i * 0.05, d + 0.6, 7.4, () => { o.arms[0] = 1.6; o.arms[1] = 1.2; o.up = 0.12 * abs(sin(o.step)); }); })()));
  yield* s.wait(0.9, (t) => { dreamer(); line(); f.squash = 0.05 * sin(t * 5); others.forEach((o) => { s.look(o, f.p); o.arms[0] = 2.4; }); });
  others.forEach(calm); // turned round by the shoulders, and home
  yield* ALL(s.go(f, -0.95, d + 7, 7, () => { dreamer(); line(); }), ...others.map((o, i) => s.go(o, -0.99 - i * 0.03, d + 8, 7.4, () => { o.arms[0] = o.arms[1] = i ? 0 : 1.5; })));
}
function* contagious(s) { // by the end of the night it has spread
  const all = [0, 1, 2, 3, 4].map((i) => s.who(i, -0.95 - i * 0.03, 60 + i));
  yield* ALL(...all.map((f, i) => (function* () { yield* s.wait(i * 0.55); yield* s.go(f, -0.8, 50.5, 7); yield* s.go(f, 0.85, 50.5, 7.4, () => { if (i % 2) { f.arms[0] = f.arms[1] = 1.5; s.folk.hold(f, 'pillow', [0, 1.1, 0.8], [0.3, 0, 0]); } else candle(s, f); asleep(f); }); yield* s.go(f, 0.95, 61, 7); })()));
}

// STORM. One sock. It does not want to come home.
const flying = (s, t) => s.at(-0.62 + t * 0.135, 49 + 1.6 * sin(t * 1.3), 2.6 + 1.3 * abs(sin(t * 2.6)));
function* chase(s, clever) {
  const f = s.who(0, -0.98, 58), g = clever ? s.who(1, -1.0, 61) : null, sock = (t) => { const p = flying(s, t); s.folk.lay('sock', p, PI / 2, 1.15, 0.5 * sin(t * 9), t * 3); return p; };
  yield* s.wait(6.5, (t, u, dt) => {
    const p = sock(t); s.toward(f, p.x, p.z, 8.6, dt); f.arms[0] = f.arms[1] = 2.4;
    if (sin(t * 2.6 + 0.4) > 0.86) { f.up = 0.8; f.lean = 0.5; } else f.up = f.lean = 0; // jumps, always a little late
    if (g) { s.toward(g, f.p.x - 2.6, f.p.z - 2.6, 8.4, dt); g.arms[0] = g.arms[1] = 1.5; s.folk.hold(g, 'basket', [0, 1, 0.9]); }
  });
  const t0 = 6.5;
  if (!clever) { yield* s.wait(1.4, (t) => { sock(t0 + t * 3.4); s.look(f, flying(s, t0 + t * 3)); f.arms[0] = 2.2 + 0.4 * sin(t * 20); f.arms[1] = 0; f.up = f.lean = 0; }); calm(f); yield* s.go(f, 0.6, 61, 8); return; }
  // Got it. It also got them.
  calm(f); yield* s.wait(1.7, (t, u) => { f.up = 7 * u * u; f.p.z += 0.5 * u; f.arms[0] = f.arms[1] = 3; f.lean = 0.3 * sin(t * 15); s.folk.hold(f, 'sock', [0, 3.1, 0], [0, PI / 2, 0.4 * sin(t * 8)], 1.1); s.look(g, f.p); g.arms[0] = g.arms[1] = 2.6; });
  yield* ALL(s.wait(1.2, (t, u) => { f.up = 7 + 10 * u; f.p.x += 1; f.p.z += 1.4; f.arms[0] = f.arms[1] = 3; s.folk.hold(f, 'sock', [0, 3.1, 0], [0, PI / 2, 0], 1.1); }), s.go(g, 0.75, 61, 10));
}
function* ghost(s) { // the big sheet has caught somebody, and now everybody believes in ghosts
  const f = s.who(0, -0.9, 60), others = [1, 2, 3].map((i) => s.who(i, 0.3 + i * 0.06, 61)), veil = () => { f.blind = true; s.folk.lay('sheet', V(f.p.x, f.p.y + 0.12 * abs(sin(f.step)), f.p.z), f.yaw, 1.5, 0, 0.12 * sin(f.step)); };
  yield* ALL(s.go(f, 0.02, 50, 9, veil), ...others.map((o, i) => s.go(o, 0.24 + i * 0.06, 50, 6)));
  yield* s.wait(0.7, () => { veil(); others.forEach((o) => { s.look(o, f.p); o.arms[0] = o.arms[1] = 2.8; o.lean = -0.25; }); });
  others.forEach(calm);
  yield* ALL(s.go(f, 0.7, 50, 9.5, veil), ...others.map((o, i) => s.go(o, 0.95, 54 + i, 11 + i, () => { o.arms[0] = o.arms[1] = 2.9; })));
  yield* s.go(f, 0.9, 61, 9, veil);
}

// HEART. There is going to be a party behind there, and everything has to go past you. The things get larger, the people do not.
function* carry(s, loads) {
  const d = 50.5;
  yield* ALL(...loads.map((what, i) => (function* () {
    const f = s.who(i, -0.95 - i * 0.02, 61 + i); const hold = () => {
      f.arms[0] = f.arms[1] = what === 'present' ? 2.8 : 1.5; const wob = sin(f.step * 0.5 + i);
      if (what === 'plates') s.folk.hold(f, 'plates', [0.08 * wob, 1, 0.85], [0, 0, 0.13 * wob]); else if (what === 'present') s.folk.hold(f, 'present', [0, 1.75, 0], [0, 0, 0.09 * wob], 1.05);
      else if (what === 'candle') s.folk.hold(f, 'candle', [0, 1.1, 0.85], [0, 0, 0], 1.3); else s.folk.hold(f, what, [0, 1.1, 0.95]);
    };
    yield* s.wait(i * 0.8, hold); yield* s.go(f, -0.82, d, 8, hold); yield* s.go(f, 0.1 - 0.07 * i, d, 8.4, hold);
    // Freezes. You are looking. There is nothing here at all.
    if (i === loads.length - 1) yield* s.wait(1.3, (t) => { s.face(f); hold(); f.squash = 0.12 * clamp(t * 8); });
    f.squash = 0; yield* s.go(f, 0.88, d, i === loads.length - 1 ? 12 : 8.4, hold); yield* s.go(f, 0.98, 62, 9, hold);
  })()));
}
function* garland(s) {
  const f = s.who(0, -0.92, 60), g = s.who(1, -0.97, 62), string = () => { const a = V(f.p.x, 2.7, f.p.z), b = V(g.p.x, 2.7, g.p.z); f.arms[0] = f.arms[1] = g.arms[0] = g.arms[1] = 2.9; for (let i = 0; i < 3; i++) s.folk.span('garland', b.clone().lerp(a, i / 3), b.clone().lerp(a, (i + 1) / 3), 2.4); };
  yield* ALL(s.go(g, -0.86, 50.5, 8), s.go(f, -0.7, 50.5, 8.5));
  yield* ALL(s.go(f, 0.86, 50.5, 8, string), s.go(g, 0.7, 50.5, 8)); yield* ALL(s.go(f, 0.98, 62, 9), s.go(g, 0.95, 62, 9));
}

export const STORIES = {
  glade: [measure, fenceIt, unveil, tour, tour],
  lantern: [(s) => sleepwalk(s, 1), (s) => sleepwalk(s, 2), (s) => sleepwalk(s, 1, true), (s) => sleepwalk(s, 3, true), contagious, contagious],
  storm: [(s) => chase(s, false), (s) => chase(s, true), ghost, (s) => chase(s, true), ghost],
  heart: [(s) => carry(s, ['candle', 'plates']), (s) => carry(s, ['plates', 'basket', 'plates']), garland, (s) => carry(s, ['present', 'candle', 'present']), (s) => carry(s, ['plates', 'present', 'basket', 'candle'])],
};
/** What is already there when an evening begins, and what a restart from act `act` has to put back. */
export function scenery(id, act, s) {
  if (id !== 'glade') return;
  s.keep('print', () => s.folk.lay('print', s.at(...PRINT, 0.09), -PI / 2 - PRINT[0], 2.6));
  if (act > 1) s.keep('fence', () => fence(s, 4)); if (act > 2) s.keep('plaque', () => plaque(s));
}

// Everywhere: somebody dares somebody to run across. Nobody has ever been so brave.
export function* dare(s) {
  const side = s.rnd() < 0.5 ? -1 : 1, f = s.who(6, 0.93 * side, 61), pals = [7, 8].map((i) => s.who(i, (0.95 + (i - 7) * 0.03) * side, 62.5));
  yield* ALL(s.go(f, 0.84 * side, 53, 8), ...pals.map((p, i) => s.go(p, (0.89 + i * 0.035) * side, 54.5, 8)));
  yield* s.wait(1.3, (t) => { s.face(f); f.lean = 0.12 * sin(t * 9); f.arms[0] = f.arms[1] = 0.8; pals.forEach((p, i) => { s.look(p, f.p); p.arms[0] = p.arms[1] = 1.5 + 0.5 * max0(sin(t * 8 + i)); p.lean = 0.2 * max0(sin(t * 8 + i)); }); });
  calm(f); pals.forEach((p) => { calm(p); });
  let t0 = 0; const watch = s.wait(60, (t) => { t0 = t; pals.forEach((p) => { s.look(p, f.p); cheer(p, t); }); }); watch.next();
  yield* s.go(f, -0.84 * side, 51, 17, (dt) => { watch.next(dt); f.arms[0] = f.arms[1] = 2.9; f.lean = 0.22; });
  yield* s.wait(1.4, (t, u, dt) => { watch.next(dt); s.face(f); cheer(f, t0, 1.4); }); [f, ...pals].forEach(calm);
  yield* ALL(s.go(f, -0.97 * side, 62, 10), ...pals.map((p) => s.go(p, 0.97 * side, 62, 10)));
}
const max0 = (x) => (x > 0 ? x : 0);

// Everywhere: somebody has to clean up after you. `stains` is the list of life.js, what is swept away leaves it.
export function* sweep(s, stains) {
  const f = s.who(9, 0, 0), broom = (t = 0) => { f.arms[0] = 1.1; f.arms[1] = 1.4; s.folk.hold(f, 'broom', [0.1 + 0.35 * sin(t * 9), 1.05, 0.75], [0.5, 0, 0.3 * sin(t * 9)]); };
  const jobs = [...stains].sort((a, b) => a.a - b.a).slice(0, 3), from = jobs[0].a < 0 ? -0.97 : 0.97; if (from > 0) jobs.reverse();
  f.p.copy(s.at(from, 60));
  for (const job of jobs) {
    yield* s.go(f, job.a, job.d + job.r + 0.8, 11, () => broom());
    yield* s.wait(1.5, (t, u) => { s.look(f, job.p); broom(t); job.left = 1 - u; f.p.x += 0.02 * cos(t * 9); });
    stains.splice(stains.indexOf(job), 1);
  }
  yield* s.wait(0.7, (t) => { s.face(f); f.arms[0] = 2.3; f.arms[1] = 0.4; f.roll = 0.1 * sin(t * 6); }); calm(f); // a word with you about this
  yield* s.go(f, f.p.z < 0 ? -0.97 : 0.97, 61, 9, () => broom());
}
