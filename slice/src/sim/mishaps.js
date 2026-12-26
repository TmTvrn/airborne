// What they do to each other. Nobody plans any of it, but a player soon will: every kind has a way of falling over every other kind.
//
//   out of the sky    whatever flies drops what it holds when it is shot down: a parcel, a net, a basket, a toolbox. It lands on whoever is below
//   backwards         a brute or a ram that is knocked over takes the row behind it along, a ram even rolls
//   on the head       a leaf that is ripped away sails to the nearest neighbour. Whoever wears it (foe.blind > 0) sees nothing, does nothing, walks into things
//   from below        a digger that is thrown out trips everybody around it, and the big ones sink into the hole (foe.sunk > 0): no attack, no armor
//   lunch             a packer that goes down spills it. Small ones cannot walk past food
//   first class       floaters coming down over somebody big ride along (foe.ride) and get off right in front of your nose
//   the rest          bombs do not ask who is under them, music does something to everybody
//
// Everyone is told as { type: 'mishap', how: 'crash'|'net'|'timber'|'leaf'|'hole'|'lunch'|'ride'|'bomb'|'tune', a: kind that did it, b: kind it happened to, foe, p }.
// What falls is in world.throws with junk: the kind it came from, and back: true, because it is no danger to you.
import { FAR, HALF, KIND } from '../core/config.js';
import { V, abs, atan2, clamp, cos, hypot, max, min, sin } from '../core/math.js';

const LOAD = { hauler: { r: 5.5, n: 14 }, dragon: { r: 4, n: 6 }, glider: { r: 3.6, n: 5 }, netter: { r: 5.5, n: 0 } }; // reach and weight of what falls
const HEAP = 9; // a parcel that was only passing by is the biggest of all
const TANGLED = 2.4, SEATS = 2; // seconds under a net · passengers on one back

export function makeMishaps(g) {
  const { w, rnd } = g, { tell } = w;
  const big = (e) => KIND[e.kind].size > 2 && !g.flies(e) && !e.boss, ground = (e) => !g.flies(e) && !e.boss && e.s !== 'under';
  const tellAll = (how, a, foe) => { w.stats.mishaps++; tell('mishap', { how, a, b: foe.kind, foe, p: foe.p.clone() }); };
  const near = (p, r) => w.foes.filter((e) => g.here(e) && !e.boss && !e.pull && !e.gold && hypot(e.p.x - p.x, e.p.z - p.z) < r + KIND[e.kind].size * 0.6);
  /** Stands there and thinks about it. Whatever was being aimed is forgotten. */
  function stun(e, seconds) { e.wind = 0; e.timer = min(e.timer, 0); if (e.s === 'tell') e.s = 'in'; if (g.flies(e)) { if (e.kind === 'glider') g.kill(e, 'mishap'); else e.blind = max(e.blind, seconds); } else e.daze = max(e.daze, seconds); }

  /** Something is shot out of the sky. */
  function drop(e) { const load = LOAD[e.kind]; if (load && e.load !== 'bomb' && !(e.kind === 'hauler' && !e.load)) w.throws.push({ p: e.p.clone().setY(e.p.y - 2), v: V(), g: 26, t: 0, hp: 1, back: true, junk: e.kind, net: e.kind === 'netter', r: e.kind === 'netter' ? 2.4 : 1.6, reach: e.pass ? HEAP : load.r }); }
  /** A net that was popped on its way comes down where it is, and it does not care on whom. */
  function snag(x) { w.throws.push({ p: x.p.clone(), v: V(), g: 22, t: 0.4, hp: 1, back: true, junk: 'netter', net: true, r: x.r, reach: x.grand ? 15 : 5 }); }
  /** One moment of a fall. In the air it takes along whoever is right below. */
  function fallOn(x) {
    if (x.p.y > 2) { const e = near(x.p, 2.4).find((o) => g.flies(o) && abs(o.p.y - x.p.y) < 3 && o.p.y > 3); if (!e) return; land(x, [e]); if (x.net) return; } else land(x, near(x.p, x.reach).filter((o) => o.p.y < 8));
    x.dead = true;
  }
  function land(x, hit) {
    if (x.p.y <= 2) { w.shake = max(w.shake, x.net ? 0.15 : 0.35); tell('crash', { what: x.junk, net: !!x.net, p: x.p.clone().setY(0.2), n: hit.length }); }
    for (const e of hit) { if (e.s === 'under') continue; tellAll(x.net ? 'net' : 'crash', x.junk, e); if (x.net) { if (e.sail) g.harm(e, 9, 'mishap'); else stun(e, TANGLED); } else { g.harm(e, LOAD[x.junk].n, 'mishap'); if (!e.dead) stun(e, 1); } }
  }

  /** A wall falls over, away from the nose. */
  function timber(e) {
    const long = e.kind === 'ram' ? 13 : 7;
    for (const o of w.foes) {
      if (o === e || !g.here(o) || !ground(o) || o.pull || o.gold) continue; const back = o.d - e.d, side = abs(o.a - e.a) * o.d;
      if (back < 0.5 || back > long || side > 2.6) continue; tellAll('timber', e.kind, o); g.harm(o, big(o) ? 4 : 5, 'mishap'); if (!o.dead) stun(o, 1.1);
    }
  }
  /** A leaf without anybody under it wants a new head. */
  function leaf(e) {
    const o = w.foes.filter((o) => o !== e && g.here(o) && !o.boss && !o.pull && !o.gold && !(o.blind > 0) && o.s !== 'under' && !g.small(o) && o.p.distanceTo(e.p) < 15).sort((a, b) => a.p.distanceToSquared(e.p) - b.p.distanceToSquared(e.p))[0]
      ?? w.foes.find((o) => g.here(o) && g.small(o) && !o.gold && !o.pull && o.d > 14 && o.p.distanceTo(e.p) < 15 && o.squad);
    if (!o) return; tellAll('leaf', 'roof', o); o.blind = 2.6; stun(o, 2.6);
  }
  /** The ground opens where a digger comes out. */
  function hole(e) {
    for (const o of near(e.p, 4.5)) {
      if (o === e || o.kind === 'digger') continue; if (o.sail) { if (o.p.y < 12) { o.y += 3; tellAll('hole', 'digger', o); } continue; }
      if (!ground(o)) continue; tellAll('hole', 'digger', o); o.wind = 0;
      if (g.small(o)) { o.s = 'fall'; o.vy = 11; o.daze = 1; } else sink(o, 2.8);
    }
  }
  function sink(o, seconds) { o.sunk = seconds; o.wind = 0; o.timer = min(o.timer, 0); if (o.s === 'tell') o.s = 'in'; w.shake = max(w.shake, 0.4); tell('sink', { foe: o, p: o.p.clone() }); }
  /** The whole floor gives way under everybody who is too heavy for it. */
  function cavein() { const list = w.foes.filter((o) => g.here(o) && big(o) && o.d < FAR - 2 && o.kind !== 'digger'); tell('cavein', { n: list.length }); w.shake = 1; for (const o of list) { tellAll('hole', 'digger', o); sink(o, 6); } }
  function lunch(e) { for (const o of near(e.p, 8)) if (g.small(o) && !o.sail && o.s === 'in' && o.d > 11) { tellAll('lunch', 'packer', o); o.daze = max(o.daze, 1.8); } }

  /** Somebody big right below? Then nobody walks. */
  function board(e) {
    const o = w.foes.find((o) => big(o) && g.here(o) && o.kind !== 'digger' && o.d > 19 && !(o.sunk > 0) && hypot(o.p.x - e.p.x, o.p.z - e.p.z) < 4.2 && w.foes.filter((r) => r.ride === o).length < SEATS);
    if (!o) return; tellAll('ride', o.kind, e); e.kind = 'runner'; e.sail = false; e.ride = o; e.seat = w.foes.filter((r) => r.ride === o && r !== e).length ? 1 : -1; e.s = 'in';
  }
  /** On somebody's back. It ends with a jump, or with the back. */
  function ride(e) {
    const o = e.ride; e.a = clamp(o.a + e.seat * 1.1 / o.d, -HALF, HALF); e.d = o.d; e.y = o.y + 4.6;
    if (!o.dead && o.d > 16 && !(o.sunk > 0)) return; e.ride = null; e.s = 'fall'; e.vy = o.dead ? 6 : 4; if (o.dead) e.daze = 1.2;
  }

  /** Wind under every leaf at once. Nobody asked for that, least of all the ones below. */
  function leafstorm(dir) {
    const roofs = w.foes.filter((e) => e.roof > 0 && g.here(e)); tell('leafstorm', { n: roofs.length, dir });
    for (const e of roofs) { e.roof = 0.001; g.strip(e, true); }
  }
  /** Something enormous comes through here and does not look down. */
  const sweep = (p, r, a) => { for (const o of near(p, r)) if ((ground(o) || o.sail) && !(o.swept > w.t)) { o.swept = w.t + 2; tellAll('crash', a, o); g.harm(o, 9, 'mishap'); if (!o.dead) stun(o, 1); } };
  /** Everybody stands still and looks up. */
  function gasp(seconds) { tell('gasp', { seconds }); for (const o of w.foes) if (g.here(o) && !o.boss && !g.flies(o)) stun(o, seconds); }

  Object.assign(g, { drop, snag, fallOn, timber, leaf, hole, cavein, lunch, board, ride, leafstorm, sweep, gasp, mishap: tellAll });
}
