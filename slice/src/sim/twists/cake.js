// Mind the Smallest One. In the middle of everything somebody very small is carrying a very large cake from one side to the other. He waves.
// All four verbs work, and none of them may touch him. Whoever stands near him puts down his weapon and says hello: he is a shield for them, and for you.
// At the end of the evening he turns round and walks straight up to you.
//
// A foe of kind 'runner' with cake: true, way: where he is going, curious > 0: he has stopped to look, gift: true when he comes to you.
// w.rules.cake  { foe, done 0..1 of the way, slices: how much of the cake is left }
// Events: cake { state: 'in' | 'hit' | 'over' | 'gift', foe, p }, hello { foe }
import { KIND } from '../../core/config.js';
import { abs, clamp, hypot, max, min, sin } from '../../core/math.js';

const EDGE = 0.92, SPEED = 4.4, ROOM = 9, SORRY = 2.4, GIFT = 11; // where he comes in · units a second · so close they are polite · seconds he sits down · where he hands it over
const EDGY = 0.65, DROPS = 4; // this far from the middle of a splash he can still hop aside · so many drops of acid before he notices what is raining on him
const SLICES = 6;
export const RULES = { name: 'Mind the Smallest One', line: 'He is carrying the cake. Whatever you do, do not hit him.', cake: { foe: null, done: 0, slices: SLICES }, meter: { name: 'His way across', value: 0, max: 1 } };

export const ACTS = [
  { name: 'Oh. Hello', list: [
    [1, 'small', 1, { side: -1, d: 24 }], [4, 'rush', 7, { a: 0.7, form: 'row' }], [7, 'rush', 7, { a: -0.6 }], [10, 'floater', 6, { a: 0.4, spread: 1, d: 34, y: 15, gap: 0.6 }], [13, 'brute', 1, { a: 0.1 }]] },
  { name: 'He is not in a hurry', list: [
    [0.8, 'small', 1, { side: 1, d: 21 }], [2, 'rush', 9, { a: -0.5 }], [5, 'brute', 2, { a: 0.3, spread: 1 }], [8, 'roof', 3, { a: -0.3, spread: 1 }], [11, 'rush', 10, { a: 0.8, to: 0 }], [13, 'glider', 2, { a: 0, spread: 1.5 }], [16, 'packer', 2, { a: 0, spread: 1.2 }], [18, 'rush', 10, { a: -0.8 }]] },
  { name: 'Shortcut through the war', list: [
    [0.6, 'brute', 3, { a: 0, spread: 1.4 }], [1, 'small', 1, { side: -1, d: 28 }], [3, 'packer', 2, { a: 0.2, spread: 1 }], [6, 'rush', 11, { a: 0.5 }], [8, 'digger', 3, { a: 0, spread: 1.4 }], [11, 'bomb', 1, { a: -0.4 }], [13, 'rush', 11, { a: -0.7 }], [15, 'netter', 1, { a: 0.5 }], [17, 'gold', 1], [18, 'roof', 4, { a: 0.3, spread: 1.2 }], [21, 'glider', 2, { a: 0, spread: 1.5 }]] },
  { name: 'Everybody, and him', list: [
    [0.6, 'rush', 13, { a: -0.8 }], [1, 'rush', 13, { a: 0.8 }], [2, 'small', 1, { side: 1, d: 24 }], [6, 'brute', 4, { a: 0, spread: 1.6 }], [9, 'packer', 3, { a: 0, spread: 1.3 }], [13, 'hauler', 1, { a: 0 }], [15, 'glider', 3, { a: 0, spread: 1.6 }], [18, 'rush', 13, { a: 0 }], [21, 'roof', 4, { a: -0.4, spread: 1.2 }], [24, 'digger', 3, { a: 0.3, spread: 1.2 }], [27, 'rush', 12, { a: 0.6 }]] },
  { name: 'One slice', list: [[0.4, 'hush'], [1.6, 'small', 1, { gift: true, a: 0.1, d: 50 }], [3, 'crowd', 12]] },
];

export function make(g) {
  const { w, rnd } = g, { tell } = w; let he = null;
  const off = (e) => { e.dead = true; he = w.rules.cake.foe = null; };
  function walk(e, dt) {
    const c = w.rules.cake; w.rules.cake.foe = e; e.s = 'in'; e.wind = 0; e.y = 2; e.panic = e.blind = e.sunk = 0; e.tug = null; e.ride = null; if (e.y < 2) e.y = 2;
    if (e.sorry > 0) { e.sorry -= dt; e.daze = max(0.1, e.sorry); return; } e.daze = 0;
    if (e.gift) { e.d = max(GIFT, e.d - dt * SPEED * 0.95); c.done = clamp((50 - e.d) / (50 - GIFT)); if (e.d > GIFT) return; if (!(e.wait > 0)) { e.wait = 2.6; tell('cake', { state: 'gift', foe: e, p: e.p.clone() }); w.health = min(w.maxHealth, w.health + 1); } if ((e.wait -= dt) <= 0) off(e); return; }
    // He looks at everything. A brute is worth a stop, and so are you.
    if (e.curious > 0) { e.curious -= dt; return; } if ((e.stroll -= dt) <= 0) { e.stroll = rnd(4, 7); e.curious = rnd(0.8, 1.7); tell('hello', { foe: e, p: e.p.clone() }); return; }
    e.a += e.way * dt * SPEED / e.d; e.d = e.lane + 3.5 * sin(e.a * 5 + e.seed); c.done = clamp((e.a * e.way + EDGE) / (2 * EDGE)); w.rules.meter.value = c.done;
    if (e.a * e.way < EDGE) return; w.stats.feat++; w.score += 6000; w.loot += 2; w.crumbs = g.crumbs(); tell('cake', { state: 'over', foe: e, p: e.p.clone() }); off(e);
  }
  function ouch(e) {
    if (e.sorry > 0 || w.mercy > 0) return; e.sorry = SORRY; w.stats.slips++; w.rules.cake.slices = max(0, w.rules.cake.slices - 1); tell('cake', { state: 'hit', foe: e, p: e.p.clone() }); g.hurtYou(e.p, e);
  }
  return {
    /** The rim of a puddle is no hit: he sees it coming and hops. */
    splash(p, r) { if (he && !he.dead && hypot(he.p.x - p.x, he.p.z - p.z) > r * EDGY) { he.hop = w.t + 0.05; tell('hop', { foe: he, p: he.p.clone() }); } return false; },
    open() { he = null; w.rules.cake.foe = null; w.rules.meter.value = 0; },
    busy: () => !!he && !he.dead,
    hidden: (e) => !!e.cake,
    call(what, n, o) {
      if (what === 'crowd') { for (let i = 0; i < n; i++) g.spawn('runner', { a: (i / (n - 1) - 0.5) * 1.7, d: 44 + 3 * abs(sin(i * 5)), watching: true, s: 'in' }); return true; }
      if (what !== 'small') return false; const side = o.side ?? 1, d = o.d ?? 24;
      he = g.spawn('runner', { cake: true, gift: !!o.gift, a: o.gift ? o.a : side * EDGE, d, lane: d, way: -side, stroll: 3, curious: 0, sorry: 0, wait: 0 }); w.rules.cake.foe = he; if (he) tell('cake', { state: 'in', foe: he, p: he.p.clone() }); return true;
    },
    live(e, dt) {
      if (e.cake) { walk(e, dt); e.p.set(Math.cos(e.a) * e.d, e.y, Math.sin(e.a) * e.d); return true; }
      if (e.watching) { e.s = 'in'; e.wind = 0; if (he) { e.daze = 0.3; return false; } e.watching = false; e.home = e.leaving = true; return false; }
      // Nobody shoots next to a cake.
      if (he && !g.flies(e) && !(e.s === 'fall') && hypot(e.p.x - he.p.x, e.p.z - he.p.z) < ROOM + KIND[e.kind].size * 0.5 && e.s !== 'under') { if (!e.polite) { e.polite = true; w.stats.hellos++; tell('hello', { foe: e, p: e.p.clone() }); } e.wind = 0; e.timer = min(e.timer, 0); e.daze = max(e.daze, 0.12); }
      return false;
    },
    eats: (e) => (e.watching ? false : undefined),
    harm(e, n, by) { if (e.watching) return false; if (!e.cake) return undefined; if (e.hop > w.t) return false; if (by === 'acid') { if (w.t - (e.wetted ?? -9) > 1.5) e.drops = 0; e.wetted = w.t; if (++e.drops < DROPS) return false; }
      if (by !== 'mishap' && by !== 'fall' && by !== 'thud') ouch(e); return false; },
    /** Breathed in by mistake. He is put down again at once, with apologies. */
    swallow(e) { if (!e.cake) return false; const x = he = w.rules.cake.foe = g.spawn('runner', { cake: true, gift: e.gift, a: e.a, d: max(16, e.lane - 4), lane: e.lane, way: e.way, stroll: 4, curious: 0, sorry: 0, wait: 0 }); ouch(x); return true; },
  };
}
