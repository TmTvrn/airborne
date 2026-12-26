// Pass It On. Today they have all brought a bomb, every single one, and nobody has told them that this is a bad idea.
// Whatever falls out of the sky goes off as well, and that costs no match at all.
// Your goop does no harm, it only sweeps them together. Acid does one thing: it lights a fuse, and that costs a match. Whoever is lit runs to his friends.
// One goes off, the next catches fire, and so on. Three matches, and a good chain gives you one back. Herd first, light later. And never next to your nose.
//
// In the last act a few volunteers have lit themselves and run straight at you (foe.brave). Sweep them back to their friends, or let them go off early: that costs no match.
//
// w.rules.meter  the matches       w.rules.blast  { n: how many so far in this chain, left 1..0 until it is over, p }, or null
// foe.fuse       > 0 seconds left  foe.long  seconds it had at first
import { FAR, HALF, KIND } from '../../core/config.js';
import { V, atan2, clamp, hypot, max, min } from '../../core/math.js';

const MATCHES = 3, STRIKE = 0.45, BACK = 4.2; // how many · seconds between two of them · seconds until one grows back
const LONG = 1.7, CATCH = 0.16; // seconds a lit one runs · a fuse that catches fire from a neighbour is much shorter
const REACH_SMALL = 6.2, REACH_BIG = 9.5, SELF = 12, SAFE = 22; // how far a bang carries · closer than this it is yours too · where a sweep puts them at least
const NERVE = 7, SPRINT = 11; // a volunteer: seconds on his fuse, and how fast he comes
const HOLD = 1.1, GOOD = 7, GREAT = 16; // seconds a chain waits for the next bang · a chain of this many gives a match back, or all of them
export const RULES = { name: 'Pass It On', line: 'Everybody has a bomb. Goop herds them, one drop of acid lights one.', verbs: { vacuum: false }, how: { acid: 'Lights a fuse', goop: 'Sweeps them together', longshot: 'Lights one far away' }, byKind: true, meter: { name: 'Matches', value: MATCHES, max: MATCHES } };

export const ACTS = [
  { name: 'One spark', list: [
    [1, 'rush', 9, { a: 0, form: 'row' }], [1.1, 'clear', 1], [2, 'rush', 9, { a: -0.5 }], [2.2, 'rush', 9, { a: 0.4 }], [5, 'clear', 3], [6, 'brute', 2, { a: 0, spread: 0.4 }], [7, 'rush', 11, { a: 0.1, form: 'snake' }], [12, 'floater', 9, { a: 0, spread: 1, d: 34, y: 13, gap: 0.3 }]] },
  { name: 'Three islands', list: [ // too far apart for one spark, unless somebody sweeps
    [0.6, 'rush', 9, { a: -0.8, hold: 32 }], [0.7, 'rush', 9, { a: 0.05, hold: 32 }], [0.8, 'rush', 9, { a: 0.8, hold: 32 }], [8, 'clear', 5], [9, 'roof', 4, { a: 0, spread: 1.4 }], [10, 'rush', 10, { a: 0.5, form: 'row' }], [14, 'glider', 2, { a: 0, spread: 1.4 }], [16, 'packer', 2, { a: -0.5, spread: 0.6 }], [17, 'rush', 10, { a: -0.6 }]] },
  { name: 'A very long fuse', list: [
    [0.6, 'rush', 14, { a: -0.75, form: 'snake', to: 0 }], [0.8, 'rush', 14, { a: 0.75, form: 'snake', to: 0 }], [7, 'brute', 3, { a: 0, spread: 1 }], [10, 'clear', 5], [11, 'dragon', 2, { a: 0, spread: 1 }], [13, 'rush', 12, { a: 0.4 }], [15, 'digger', 3, { a: 0, spread: 1.4 }], [18, 'ram', 1, { a: -0.4 }], [19, 'rush', 12, { a: -0.5, form: 'row' }]] },
  { name: 'All of them', list: [ // a whole street, wall to wall. One match
    [0.4, 'hush'], [2, 'rush', 12, { a: -0.7, form: 'row', hold: 31, wait: 3 }], [2.1, 'rush', 12, { a: 0, form: 'row', hold: 33, wait: 3 }], [2.2, 'rush', 11, { a: 0.7, form: 'row', hold: 31, wait: 3 }], [10, 'clear', 6],
    [11, 'brute', 4, { a: 0, spread: 1.5 }], [12, 'rush', 12, { a: 0.6 }], [12.5, 'brave', 4, { a: 0, spread: 1.4 }], [14, 'packer', 3, { a: 0, spread: 1 }], [17, 'rush', 13, { a: -0.6 }], [18, 'brave', 5, { a: 0.1, spread: 1.6 }], [19, 'glider', 3, { a: 0, spread: 1.6 }], [20, 'hauler', 1, { a: 0.2 }], [22, 'roof', 4, { a: 0.2, spread: 1.4 }], [23, 'rush', 13, { a: 0, form: 'snake' }], [24, 'brave', 6, { a: 0, spread: 1.8 }]] },
];

export function make(g) {
  const { w } = g, { tell } = w; let matches = MATCHES, struck = 0, bang = -9;
  const show = () => { w.rules.meter.value = matches; };
  function light(e, seconds) { e.fuse = e.long = seconds; e.band = null; e.ride = null; e.sunk = 0; e.blind = 0; e.wind = 0; if (e.kind === 'digger' && e.s === 'under') g.flip(e); tell('fuse', { foe: e, p: e.p.clone() }); }
  /** With a match. False when there is none. */
  function strike(e) {
    if (e.fuse > 0) return true; if (struck > 0) return false; if (matches < 1) { tell('nomatch', { p: e.p.clone() }); struck = STRIKE; return false; }
    matches--; struck = STRIKE; show(); light(e, LONG); return true;
  }
  function burst(e) {
    const big = KIND[e.kind].size > 2, r = big ? REACH_BIG : REACH_SMALL, p = e.p.clone(), blast = w.rules.blast ??= { n: 0, left: 1, p: V() };
    e.fuse = 0; e.load = null; e.ward = 0; e.roof = 0; e.hp = 0; blast.n++; blast.left = 1; blast.p.copy(p); w.stats.peak = max(w.stats.peak, blast.n); g.kill(e, 'bomb');
    // A long chain is one long rumble, not forty bangs on top of each other.
    if (w.t - bang > 0.07) { bang = w.t; tell('boom', { p, n: blast.n }); w.shake = min(1, max(w.shake, 0.35 + blast.n * 0.02)); if (big) w.stop = max(w.stop, 0.04); } else tell('puff', { p });
    for (const o of w.foes) if (o !== e && g.here(o) && !o.boss && !(o.fuse > 0) && !o.gold) { const far = hypot(o.p.x - p.x, o.p.z - p.z); if (far < r + KIND[o.kind].size * 0.5 && Math.abs(o.p.y - p.y) < 12) light(o, CATCH + far * 0.02); }
    if (e.d < SELF) g.hurtYou(p, e);
  }
  return {
    call(what, n, o) {
      if (what !== 'brave') return false; const u = (i) => (n > 1 ? i / (n - 1) - 0.5 : 0);
      for (let i = 0; i < n; i++) { const e = g.spawn('runner', { a: clamp((o.a ?? 0) + u(i) * (o.spread ?? 1), -HALF, HALF), d: FAR + i * 7 }); if (e) { light(e, NERVE + i * 0.7); e.brave = true; tell('brave', { foe: e }); } } return true;
    },
    open() { matches = MATCHES; show(); },
    step(dt) {
      struck = max(0, struck - dt); if (matches < MATCHES) { matches = min(MATCHES, matches + dt / BACK); show(); }
      for (const e of [...w.foes]) if (e.fuse > 0 && !e.dead) { e.flash = max(e.flash, (e.fuse * 7) % 1 < 0.5 ? 0.9 : 0); if ((e.fuse -= dt) <= 0) burst(e); }
      const b = w.rules.blast; if (!b || (b.left -= dt / HOLD) > 0) return; w.rules.blast = null; w.stats.feat += b.n >= GOOD;
      if (b.n >= GOOD) { matches = b.n >= GREAT ? MATCHES : min(MATCHES, matches + 1); show(); } tell('blast', { n: b.n, p: b.p, back: b.n >= GOOD });
    },
    /** Lit: towards the most friends in reach, waving. */
    live(e, dt, go) {
      if (!(e.fuse > 0) || g.flies(e) || e.s === 'flip' || e.s === 'fall' || e.s === 'drop') return false; e.wind = 0; e.s = 'in';
      if (e.brave) { e.d = max(4, e.d - go * SPRINT); if (e.d < SELF - 3) e.fuse = min(e.fuse, 0.05); e.p.set(Math.cos(e.a) * e.d, e.y, Math.sin(e.a) * e.d); return true; }
      let to = null, least = 1e9; for (const o of w.foes) if (o !== e && g.here(o) && !(o.fuse > 0) && !g.flies(o) && o.d > SELF + 2) { const far = hypot(o.p.x - e.p.x, o.p.z - e.p.z); if (far < least) { least = far; to = o; } }
      if (to && least > 1.5) { e.p.x += (to.p.x - e.p.x) / least * go * 10; e.p.z += (to.p.z - e.p.z) / least * go * 10; } else if (!to) e.p.x += go * 6;
      e.a = clamp(atan2(e.p.z, e.p.x), -HALF, HALF); e.d = min(FAR, hypot(e.p.x, e.p.z)); return true;
    },
    harm(e, n, by) {
      if (e.boss || e.gold || (g.flies(e) && by !== 'bomb')) return undefined; // what flies falls down as always, and it is the falling that counts
      if (by === 'bomb' || by === 'mishap' || by === 'fall') { if (!(e.fuse > 0)) light(e, CATCH); return true; }
      if (e.brave && (by === 'acid' || by === 'snipe')) { e.fuse = min(e.fuse, 0.05); return true; }
      return by === 'acid' || by === 'snipe' ? strike(e) : true;
    },
    /** Goop is a broom: everybody around is dragged to its middle, the big ones too, and never closer to you than where you may light them. */
    splash(p, r, c) {
      let n = 0; for (const e of w.foes) if (g.here(e) && !e.boss && !g.flies(e) && !e.gold) {
        if (e.kind === 'digger' && e.s === 'under') { if (hypot(e.p.x - p.x, e.p.z - p.z) < r) g.flip(e); continue; }
        const near = hypot(p.x, p.z), out = max(1, SAFE / max(near, 1)), dx = p.x * out - e.p.x, dz = p.z * out - e.p.z, far = hypot(dx, dz), k = KIND[e.kind].size > 2 ? 0.55 : 0.8; if (min(far, hypot(p.x - e.p.x, p.z - e.p.z)) > r + 4 + 9 * c) continue; e.tug = { x: dx * k, z: dz * k, t: 0.4 }; e.brave = false; e.wind = 0; e.daze = max(e.daze, 0.5 + 0.8 * c); if (e.squad?.state === 'march') e.squad.state = 'lost'; n++;
      }
      if (n) tell('sweep', { p: p.clone(), n }); return true;
    },
  };
}
