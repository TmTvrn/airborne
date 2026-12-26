// Boing. One single goop ball, as big as a house, and it must not stop. It hops to wherever you point and flattens whoever stands there.
// Everybody it flattens makes it fatter, every empty bounce makes it thinner, and once it is all gone it costs a heart.
// Press goop in the moment it touches the ground and it bounces twice as wide. On the beat, off the beat: the whole evening is a rhythm.
//
// w.rules.ball  { p, v, r, fat 0..1, land: where it comes down next, left: seconds until then, beat: how many on the beat in a row, super: this hop is a big one }
//               It also lies in w.shots with giant: true, so that whoever draws goop draws it.
import { HALF, KIND } from '../../core/config.js';
import { V, abs, atan2, clamp, hypot, max, min, mix, cos, sin } from '../../core/math.js';

const HOP = 1.05, GRAVITY = 42, FAR_HOP = 24, WAY = 38; // seconds and pull of a hop · how far one goes, how far a big one goes
export const EARLY = 0.17, LATE = 0.13; // seconds around the bounce that count as on the beat
const GAIN = 0.055, LOSS = 0.13, FIRST = 0.55, AGAIN = 1.4; // fatter by each guest · thinner by an empty bounce · how it begins · seconds until the next one
export const RULES = { name: 'Boing', line: 'One ball. It hops where you point. Press goop on the bounce.', verbs: { goop: false, vacuum: false, longshot: false }, how: { goop: 'Press as it lands', acid: 'Swat what flies' }, meter: { name: 'Ball', value: FIRST, max: 1 } };

export const ACTS = [
  { name: 'It has started to hop', list: [
    [1.5, 'rush', 6, { a: 0, form: 'row' }], [1.6, 'clear', 2], [3, 'rush', 7, { a: -0.6 }], [6, 'rush', 7, { a: 0.6 }], [10, 'clear', 4], [11, 'rush', 8, { a: 0.1, form: 'snake' }], [13, 'floater', 8, { a: 0, spread: 1.4, d: 36, y: 15, gap: 0.6 }], [16, 'brute', 1, { a: 0.4 }]] },
  { name: 'Left foot, right foot', list: [ // a crowd here, a crowd there, exactly one hop apart
    [0.6, 'rush', 8, { a: -0.55 }], [2, 'rush', 8, { a: 0.45 }], [6, 'brute', 2, { a: 0, spread: 1.2 }], [8, 'rush', 10, { a: -0.7, form: 'row' }], [11, 'glider', 1, { a: 0.3 }], [12, 'gold', 1], [13, 'roof', 3, { a: 0.5, spread: 0.7 }], [16, 'rush', 10, { a: 0.7 }], [18, 'packer', 2, { a: -0.2, spread: 0.8 }]] },
  { name: 'Hopscotch', list: [
    [0.6, 'roof', 5, { a: 0, spread: 1.7, gap: 0 }], [5, 'rush', 10, { a: -0.8, to: 0.1 }], [7, 'digger', 3, { a: 0.2, spread: 1.4 }], [10, 'brute', 3, { a: 0.4, spread: 0.9 }], [12, 'rush', 10, { a: 0.8, form: 'snake' }], [15, 'glider', 2, { a: 0, spread: 1.5, gap: 3 }], [18, 'packer', 2, { a: 0.5, spread: 0.6 }], [20, 'rush', 12, { a: -0.3, form: 'row' }]] },
  { name: 'Everybody on the dance floor', list: [
    [0.6, 'rush', 12, { a: -0.7 }], [2, 'rush', 12, { a: 0.7 }], [7, 'ram', 1, { a: 0 }], [9, 'roof', 4, { a: -0.4, spread: 1 }], [12, 'brute', 4, { a: 0.1, spread: 1.6 }], [15, 'dragon', 2, { a: 0, spread: 1.4 }], [18, 'rush', 14, { a: 0.4 }], [21, 'packer', 3, { a: -0.3, spread: 1.2 }], [24, 'digger', 4, { a: 0, spread: 1.6 }], [27, 'rush', 14, { a: -0.6 }], [30, 'brute', 2, { a: 0.3, spread: 1 }]] },
];

export function make(g) {
  const { w } = g, { tell } = w; let b = null, wait = 0, held = false, pressed = -9, spent = false, since = 9;
  const radius = (fat) => 1.8 + 2.6 * fat;
  function drop() {
    b = w.rules.ball = { p: V(26, 24), v: V(0, 0, 0), g: GRAVITY, r: radius(FIRST), big: 1, over: 0, riders: null, giant: true, t: 0, fat: FIRST, land: V(26, 0.2), left: 1, beat: 0, super: false, hit: new Set(), dead: false };
    b.left = Math.sqrt(2 * (24 - b.r) / GRAVITY); w.shots.push(b); tell('ball', { state: 'in', p: b.p.clone() });
  }
  /** Up again, towards the pointer. On the beat it goes further and comes down harder. */
  function hop(big) {
    const n = w.nose, e = n.locked, T = big ? HOP * 1.18 : HOP, to = V().copy(n.land); if (e && !g.flies(e)) to.addScaledVector(e.v, T * 0.8);
    let a = clamp(atan2(to.z, to.x), -HALF, HALF), d = clamp(hypot(to.x, to.z), 13, 54); to.set(cos(a) * d, 0, sin(a) * d);
    const dx = to.x - b.p.x, dz = to.z - b.p.z, far = hypot(dx, dz), most = big ? WAY : FAR_HOP, k = far > most ? most / far : 1;
    b.land.set(b.p.x + dx * k, 0.2, b.p.z + dz * k); b.v.set(dx * k / T, GRAVITY * T / 2, dz * k / T); b.left = T; b.super = big; b.hit.clear();
  }
  function bounce() {
    const wide = b.r * (b.super ? 2.35 : 1.6), before = w.stats.splat;
    g.splash(V(b.p.x, 0.2, b.p.z), 1, b.super ? 'bomb' : 'goop', wide, (b.super ? 14 : 7) + b.fat * 5); w.splats.pop(); // it takes its goop along
    const n = w.stats.splat - before, onBeat = pressed > 0 && pressed <= EARLY; w.stats.peak = max(w.stats.peak, n);
    b.fat = min(1, b.fat + n * GAIN - (n ? 0 : LOSS)); b.r = radius(max(0, b.fat)); tell('bounce', { p: b.p.clone(), n, super: b.super, fat: b.fat });
    for (const x of w.throws) if (!x.dead && !x.back && hypot(x.p.x - b.p.x, x.p.z - b.p.z) < wide) g.swat(x);
    if (b.fat <= 0) { b.dead = true; w.rules.ball = null; const p = b.p.clone(); b = null; wait = AGAIN; tell('ball', { state: 'gone', p }); g.hurtYou(p, { kind: 'runner', ball: true }); return; }
    b.p.y = b.r * 0.6; since = 0; hop(false); if (onBeat) beat(); else if (!spent) spent = true;
  }
  function beat() { b.beat++; w.stats.feat++; since = 9; spent = false; tell('beat', { n: b.beat, p: b.p.clone() }); hop(true); }
  return {
    open() { if (!b) wait = 0.4; },
    close() { if (b) b.dead = true; },
    step(dt, input) {
      const press = input.goop && !held; held = !!input.goop; pressed -= dt; since += dt;
      if (!b) { w.rules.meter.value = 0; if ((wait -= dt) <= 0) drop(); return; }
      if (press) { if (since <= LATE) beat(); else if (b.left <= EARLY) pressed = EARLY + dt; else { pressed = -9; if (b.beat) tell('beat', { n: 0, p: b.p.clone() }); b.beat = 0; } }
      b.t = 0; b.left -= dt; b.v.y -= GRAVITY * dt; b.p.addScaledVector(b.v, dt); w.rules.meter.value = b.fat;
      for (const e of [...w.foes]) if (g.here(e) && !e.boss && !b.hit.has(e.id) && g.flies(e) && b.p.distanceTo(e.p) < b.r + KIND[e.kind].size) { b.hit.add(e.id); g.harm(e, 9, 'goop'); }
      if (b.left <= 0) bounce();
    },
  };
}
