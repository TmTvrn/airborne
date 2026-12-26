// The one thing in each level that no other level has. The rules say when, here is what it does to the air. See docs/levels.md.
import { BONE } from '../core/config.js';
import { about } from '../actors/about.js';
import { V, cos, makeRandom, max, min, sin } from '../core/math.js';

const SOIL = ['#64405c', '#7d5273', '#4a2f48'], LEAF = ['#8fae4a', '#b98a4a', '#6f8f3f', '#efe6c8'], PAPER = ['#e9c7d8', '#c9bfe8', '#efe0c2', '#b9d3e6'];

export function makeMoments({ seed, pop, thud, fire }) {
  const rnd = makeRandom(87), at = V(), storm = Array.from({ length: 90 }, () => ({ p: V(), v: V(), age: 1, life: 0, r: 0, c: '' }));
  let next = 0, blow = 0, dir = 1, dim = 0, want = 0, hold = 0, glare = 0, paper = 0;
  function loose(p, v, life, r, c) { const x = storm[next++ % storm.length]; x.p.copy(p); x.v.copy(v); x.age = 0; x.life = life; x.r = r; x.c = c; }
  const hush = (amount, seconds) => { want = amount; hold = seconds; };
  /** Somebody large in a hole: a rim of broken ground around them for as long as they are in there. */
  function rim(e, t) {
    const r = about(e.kind).size * 1.25, up = min(1, (2 - e.p.y) / 2.4);
    for (let i = 0; i < 13; i++) { const a = i * 0.483 + e.seed, s = (0.5 + 0.28 * sin(i * 5)) * up; at.set(e.p.x + cos(a) * r, 0.15 + 0.25 * up, e.p.z + sin(a) * r); seed(at, s, s * 0.8, s * 1.2, SOIL[i % 3], null, a); }
    if (rnd() < 0.05) pop(at.set(e.p.x, 0.5, e.p.z), SOIL[1], 2, 5, 0.3);
  }
  return {
    on(e, w) {
      const p = e.p ?? e.foe?.p;
      switch (e.type) {
        case 'start': for (const x of storm) x.age = x.life; blow = dim = want = hold = glare = paper = 0; break;
        case 'sitdown': fire(at.copy(p).setY(0.6), 15, 0.6, '#f3e4c4', 20, true); thud(at, 7, 60, 19); thud(at, 3, 30, 9); break;
        case 'leafstorm': blow = 1.7; dir = Math.sign(e.dir || 1); hush(0.16, 1.2); break;
        case 'cavein': hush(0.34, 1.1); for (const o of w.foes) if (o.sunk > 0 && o.p) { thud(at.copy(o.p).setY(0.3), 2.5, 20, 11); for (const c of SOIL) pop(at, c, 7, 17, 0.6); } break;
        case 'sink': for (const c of SOIL) pop(at.copy(p).setY(0.4), c, 4, 9, 0.45); break;
        case 'climb': pop(at.copy(p).setY(0.4), SOIL[1], 10, 8, 0.4); break;
        case 'gasp': hush(0.3, e.seconds * 0.8); break;
        case 'insulted': glare = 0.7; fire(p, 6, 0.4, BONE, 16); for (const c of PAPER) pop(p, c, 8, 13, 0.36); break; // eight sheets of music
      }
    },
    draw(w, dt) {
      if ((blow -= dt) > 0) for (let i = 0; i < 2 && dt; i++) loose(at.set(rnd(12, 56), rnd(1, 13), -dir * rnd(18, 38)), at.clone().set(rnd(-6, 2), rnd(-1, 5), dir * rnd(26, 40)), rnd(1, 1.8), rnd(0.35, 0.8), LEAF[Math.floor(rnd(4))]);
      // Paper from the galleries as long as a band marches and has not noticed anything.
      if (w.foes.some((e) => e.band && !e.dead && e.t >= 0) && (paper -= dt) < 0) { paper = 0.07; loose(at.set(rnd(22, 58), rnd(17, 24), rnd(-32, 32)), at.clone().set(rnd(-1, 1), rnd(-4, -2.5), rnd(-1.5, 1.5)), 6, 0.3, PAPER[Math.floor(rnd(4))]); }
      for (const x of storm) {
        if (x.age >= x.life) continue; x.age += dt; x.p.addScaledVector(x.v, dt); x.p.y += sin(x.age * 9 + x.r * 40) * dt * 4; if (x.p.y < 0.2) { x.p.y = 0.2; x.v.multiplyScalar(0.9); }
        const a = x.age * 8 + x.r * 30, s = x.r * min(1, (x.life - x.age) * 4); at.set(cos(a), sin(a), cos(a * 0.7)).normalize(); seed(x.p, s * 0.7, s * 1.5, s * 0.12, x.c, at, a);
      }
      for (const e of w.foes) if (e.p.y < 1.8 && e.sunk > 0 && !e.dead) rim(e, w.t);
      const goal = (hold -= dt) > 0 ? want : 0; dim += (goal - dim) * min(1, dt * 7); glare = max(0, glare - dt * 2.6);
    },
    get light() { return 1 - dim + 0.4 * glare * glare; },
  };
}
