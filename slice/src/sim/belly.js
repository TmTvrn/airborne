// Everybody you swallow waits in the belly. Three or more, and the next full goop ball takes them all with it: the Return.
//
// world.passengers  [{ id, kind, p, v, t, hops, spin, dead }]: the ones bouncing across the clearing after a Return
import { FAR, KIND, REACH } from '../core/config.js';
import { V, cos, hypot, max, min, sin } from '../core/math.js';

const GRAVITY = 34, HOPS = 4, KNOCKS = 5; // jumps from the ground, people one passenger can knock over
export function makeBelly(g) {
  const { w, rnd } = g, { tell } = w; let ids = 0;
  const enough = () => (w.has('dough') ? 2 : 3);

  function swallow(kind) {
    const b = w.belly; w.nose.gulps.push({ u: 1, kind });
    if (b.list.length >= b.max) return;
    b.list.push(kind); if (b.list.length === b.max) w.stats.filled++;
    if (!b.ready && b.list.length >= enough()) { b.ready = true; tell('feast', { n: b.list.length }); }
  }
  /** Called for a fully charged ball. Gives back who flies along, or null. */
  function unload() {
    const b = w.belly; if (!b.ready) return null;
    const riders = b.list.splice(0); b.ready = false; w.returnHits = 0; return riders;
  }

  // A passenger looks for somebody nobody else is flying at, near first. Bowling should feel lucky every time.
  function choose(x) {
    let best = null, least = 1e9;
    for (const e of w.foes.flatMap((o) => (o.boss ? o.parts.filter((x) => !x.idle) : o))) {
      if (!g.here(e) || e.pull || e.cake || x.seen.has(e.id) || e.s === 'under' || e.d > FAR + 4 || (e.p.y > 20 && !e.boss) || (e.kind === 'piper' && e.d > REACH)) continue; // a piper far back hears them coming
      const far = hypot(e.p.x - x.p.x, e.p.z - x.p.z); if (far > 26) continue;
      const value = far + (!e.boss && w.passengers.some((o) => o !== x && o.aim === e.id) ? 14 : 0) + e.d * 0.12;
      if (value < least) { least = value; best = e; }
    }
    return best;
  }
  function hop(x) {
    const e = choose(x); x.hops++; x.aim = e?.id ?? 0;
    if (e) {
      const far = hypot(e.p.x - x.p.x, e.p.z - x.p.z), T0 = max(0.3, min(0.85, far / 26));
      x.v.set((e.p.x + e.v.x * T0 - x.p.x) / T0, (e.p.y - x.p.y) / T0 + 0.5 * GRAVITY * T0, (e.p.z + e.v.z * T0 - x.p.z) / T0);
    } else { const a = rnd(-0.9, 0.9); x.v.set(cos(a) * 12, rnd(9, 13), sin(a) * 12); }
  }
  function burst(p, riders, over = 0) {
    g.splash(p, 1, 'return', 8.8 * (1 + 0.25 * over), 14, over); w.shake = 1; w.stop = max(w.stop, 0.09);
    riders.forEach((kind, i) => {
      const a = (i / riders.length) * Math.PI * 2, x = { id: ++ids, kind, p: V(p.x + cos(a) * 1.5, max(2, p.y + 1), p.z + sin(a) * 1.5), v: V(), t: 0, hops: 0, knocks: 0, spin: rnd(6, 12), seen: new Set(), aim: 0, dead: false };
      w.passengers.push(x); hop(x);
    });
    tell('return', { p: p.clone(), n: riders.length, burst: true });
  }
  function count(foe) { w.returnHits++; w.stats.returned++; w.stats.bestReturn = max(w.stats.bestReturn, w.returnHits); if (w.returnHits === 12 && w.has('soda') && w.sodaAct !== w.act) { w.sodaAct = w.act; w.health = min(w.maxHealth, w.health + 1); tell('heal', { foe }); } }

  function roll(dt) {
    for (const x of w.passengers) {
      x.t += dt; x.v.y -= GRAVITY * dt; x.p.addScaledVector(x.v, dt);
      for (const e of w.foes.flatMap((o) => (o.boss ? o.parts.filter((x) => !x.idle) : o))) {
        if (!g.here(e) || e.cake || x.seen.has(e.id) || x.p.distanceTo(e.p) > (e.r ?? KIND[e.kind].size) + 1.9) continue;
        x.seen.add(e.id); x.knocks++; const before = e.hp; g.harm(e, 6, 'return');
        if (e.dead || e.hp < before) { if (!e.dead) count(e); w.stop = max(w.stop, 0.028); w.shake = max(w.shake, 0.22); }
        tell('passenger', { p: x.p.clone(), kind: x.kind, foe: e, who: x }); if (x.knocks >= KNOCKS) { x.dead = true; tell('home', { p: x.p.clone(), who: x }); } else hop(x); break;
      }
      for (const s of w.throws) if (!s.dead && !s.back && s.p.distanceTo(x.p) < s.r + 1.6) g.swat(s);
      if (x.p.y < 1.6 && x.v.y < 0) { x.p.y = 1.6; if (x.hops > HOPS) x.dead = true; else { x.seen.clear(); tell('passenger', { p: x.p.clone(), kind: x.kind, foe: null, who: x }); hop(x); } }
      if (x.dead) continue;
      if (x.t > 4.5 || x.p.x > 74 || x.p.x < -4) x.dead = true;
    }
  }
  Object.assign(g, { swallow, unload, burst, roll, countReturn: count });
}
