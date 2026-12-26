// Being hit, and hitting. What it is worth stands in chain.js, what falls on whom in mishaps.js.
import { KIND } from '../core/config.js';
import { V, abs, clamp, hypot, max, min } from '../core/math.js';

export const MERCY = 0.8; // after a hit nothing else counts for this long
const GLOAT = 1.7; // seconds a boss admires its own hit. Its weak spots enjoy the view as well
const AFRAID = 2.2; // with one heart left you are cornered, and nobody likes to be close to something cornered: they aim and rest so much longer
export const LEAST = 0.9; // no warning is ever shorter, whatever the difficulty says
export const LATE = 0.8; // from here on in a warning, stopping it is a last-moment save
const ENCORE = 2.4; // on Ferocious a boss waits that much longer before it lands the next one. It wants to be admired, and it hits often enough
const OVER = 0.8; // how far past full a ball has to be held to be worth a bonus
const FACE = 0.42; // seconds before it lands that a swat counts as close
export function makeBlows(g) {
  const { w } = g, { tell } = w;

  const cornered = () => (w.health === 1 && !w.endless ? AFRAID : 1);
  function kill(e, by) {
    if (e.dead) return;
    const saved = e.s === 'tell' && e.wind > LATE;
    e.dead = true; w.stats.splat++; g.score(e, by); if (saved && by !== 'end') g.bonus('nick', e); tell('gone', { foe: e, by }); if (by === 'return') g.countReturn(e);
    if (e.load === 'bomb') w.throws.push(g.bomb(V(e.p.x, e.p.y - 4, e.p.z), V(), 26));
    if (g.flies(e) && by !== 'crash') g.drop(e);
    if ((e.kind === 'brute' || e.kind === 'ram') && by !== 'acid') g.timber(e);
    if (e.kind === 'packer') g.lunch(e);
    if (e.gold) g.caught(e, by);
    if (e.crew) g.spawn('captain', { a: e.a, d: e.d - 1, y: 6, s: 'fall', vy: 6 });
    if (KIND[e.kind].size > 2 && !e.boss) { w.stats.heavies++; w.stop = max(w.stop, 0.05); w.shake = max(w.shake, 0.35); }
    if (e.kind === 'piper') g.silence(e);
  }

  function harm(e, n, by, p) {
    if (e.boss) return g.struck(e, n, by, p);
    if (e.dead || e.safe > 0) return false;
    const other = g.house.harm?.(e, n, by, p); if (other !== undefined) return other;
    if (e.band) g.insult(e);
    // Under ground only goop reaches them, and it throws them out instead of hurting.
    if (e.kind === 'digger' && e.up < 0.3 && e.s === 'under') { if (by === 'goop' || by === 'return' || by === 'bomb') g.flip(e); return false; }
    if (e.roof > 0 && (by === 'acid' || by === 'fizz')) { tell('shed', { foe: e }); return false; }
    if (e.ward) { e.ward = 0; e.safe = 0.35; tell('ward', { foe: e, on: false }); return false; }
    if (e.roof > 0 && by === 'snipe') n = min(n, 5);
    e.flash = 1; e.hp -= n;
    if (e.hp <= 0) kill(e, by); else tell('hit', { foe: e, by });
    return true;
  }

  function hurtYou(p, by) {
    if (w.state !== 'play') return;
    if (w.mercy > 0) { tell('swat', { p: p.clone(), mercy: true }); return; }
    const proud = by?.boss ? by : by?.by?.boss ? by.by : null, sly = g.mode.sly;
    w.hurt = 1; w.shake = 1; w.stop = 0.07; w.mercy = MERCY; w.calm = w.t + g.mode.breather * (proud && sly ? ENCORE : 1); g.endChain();
    // The roar: small ones jump back, and whoever is winding up on the ground loses the thread. Only what already flies still comes.
    for (const e of w.foes) {
      if (!g.here(e) || e.pull || g.flies(e) || e.boss) continue;
      if (g.small(e) && e.d < 15) e.panic = max(e.panic, 0.6);
      if (e.s === 'tell') { e.wind = 0; e.timer = 0; e.s = 'aim'; if (e.slot?.by === e) e.slot.at = 0; }
    }
    if (proud && !proud.dead) { proud.dizzy = max(proud.dizzy ?? 0, sly ? GLOAT / 2 : GLOAT); tell('gloat', { foe: proud, p: proud.p.clone() }); }
    g.house.hurt?.(p, by);
    if (w.has('bib') && w.belly.ready) { const lost = w.belly.list.splice(0); w.belly.ready = false; tell('spill', { p: p.clone(), lost, by }); if (w.combo('revenge')) g.burst(V(14, 2, p.z * 0.6), lost); return; }
    w.stats.hits++; if (w.foes.some((e) => e.kind === 'piper' && e.playing && !e.dead)) w.stats.hitsInTune++;
    g.present.hit(by); tell('ouch', { p: p.clone(), by });
    if (--w.health === 1 && !w.endless) tell('cornered', { by });
    if (w.health <= 0) { w.state = 'lost'; w.stats.time = w.t; w.crumbs = g.crumbs(); g.present.offer(); tell('lost'); }
  }

  /** Books the moment a blow would land. Two blows never share the same 0.8 seconds: whoever asks second has to wait. */
  function claim(e, seconds) {
    const at = w.t + seconds; if (e.slot && e.slot.at > w.t) return true;
    w.due = w.due.filter((d) => d.at > w.t - 0.1 && !d.by.dead);
    if (at < w.calm || w.due.some((d) => abs(d.at - at) < MERCY)) return false;
    w.due.push(e.slot = { at, by: e }); return true;
  }

  function boom(s) {
    s.dead = true; w.shake = max(w.shake, 0.8); w.stop = max(w.stop, 0.06); tell('boom', { p: s.p.clone() });
    for (const e of [...w.foes]) if (g.here(e)) { if (e.boss ? g.bossBody(e, s.p, 7) : hypot(e.p.x - s.p.x, e.p.z - s.p.z) < 8 && abs(e.p.y - s.p.y) < 9) { if (!e.boss && s.by !== e) g.mishap('bomb', 'dragon', e); harm(e, 14, 'bomb', s.p); } }
  }

  /** Something flies at the nose. `more` makes it a net or dirt. */
  function toss(e, from, to, speed, arc, more) {
    const v = to.sub(from), T0 = v.length() / (speed * (g.mode.swift ?? 1)); v.divideScalar(T0); if (arc) v.y += 5 * T0;
    const x = { p: from, v, g: arc ? 10 : 0, t: 0, bomb: false, by: e, kind: e.kind, hp: 1, r: 1.6, ...more };
    w.throws.push(x); if (e.boss) e.wise = max(0, e.wise - 1); if (e.slot) e.slot.by = x; tell('toss', { foe: e, p: from.clone(), what: x }); return x;
  }

  function splash(p, c, by = 'goop', r = 2.4 + c * 4.2, damage = 3 + c * 8, over = 0) {
    let under = 0; w.shake = max(w.shake, 0.25 + c * 0.5); tell('splash', { p: p.clone(), r, big: c, by });
    if (p.y < 1.2) { w.splats.push({ p: V(p.x, 0.1, p.z), r, t: 0 }); if (w.splats.length > 24) w.splats.shift(); }
    if (g.house.splash?.(p, r, c, by)) return;
    for (const e of [...w.foes]) if (e.boss) {
      const near = e.dead ? [] : e.parts.filter((x) => !x.dead && !x.idle && x.p.distanceTo(p) < r + x.r).sort((a, b) => a.p.distanceTo(p) - b.p.distanceTo(p)).slice(0, by === 'return' ? 2 : 1);
      for (const x of near) harm(x, damage, by, p); if (!near.length && !e.dead && g.bossBody(e, p, r * 0.6)) harm(e, damage, by, p);
    } else if (g.here(e) && e.p.distanceTo(p) < r + KIND[e.kind].size) {
      const heavy = KIND[e.kind].size > 2 && !g.flies(e);
      under++; if (harm(e, damage, by) && !e.dead && heavy && c > 0.95) { e.d = min(e.d + 3.5, 50); e.timer = min(e.timer, 0); e.wind = 0; } // a full load pushes the big ones off their feet
    }
    if (over > OVER && under >= 3) g.bonus('over', { p }, p);
    if (w.has('onion')) for (const e of w.foes) if (g.here(e) && g.edible(e) && !g.flies(e) && e.s !== 'under') {
      const dx = p.x - e.p.x, dz = p.z - e.p.z, far = hypot(dx, dz); if (far < r + 9 && far > 1) { e.tug = { x: dx * 0.8, z: dz * 0.8, t: 0.4 }; }
    }
    if (by === 'return') for (const e of w.foes) if (g.here(e) && g.small(e) && hypot(p.x - e.p.x, p.z - e.p.z) < r + 12) e.panic = max(e.panic, 1.1);
  }

  /** What they threw, on its way. */
  function throws(dt) {
    for (const x of w.throws) {
      x.t += dt; x.v.y -= x.g * dt; x.p.addScaledVector(x.v, dt);
      if (x.junk) { g.fallOn(x); if (x.t > 6) x.dead = true; continue; }
      if (x.back) { for (const e of [...w.foes]) if (!x.dead && g.here(e) && x.p.distanceTo(e.p) < KIND[e.kind].size + 1.8) { x.dead = true; harm(e, 5, 'pepper'); } if (x.p.x > 70 || x.t > 5) x.dead = true; continue; }
      if (x.bomb && !x.dead && x.p.y < 1 && x.p.x > 1.5) boom(x);
      if (!x.dead && x.p.x < 1.5) {
        x.dead = true; if (x.bomb) tell('boom', { p: x.p.clone() });
        if (x.net) g.plug(x); else hurtYou(x.p, x);
      }
      if (x.t > 6 || x.p.y < -2) x.dead = true;
    }
  }
  /** Acid or a passenger meets something in the air. */
  function swat(x) {
    const close = x.v.x < -4 && x.p.x > 1.5 && (x.p.x - 1.5) / -x.v.x < FACE;
    if (x.bomb) { if (close) g.bonus('bomb', x); return boom(x); }
    if (--x.hp > 0) return;
    if (close && !x.net) g.bonus('close', x);
    if (x.net) { g.snag(x); w.stats.nets++; g.score({ kind: 'net', p: x.p }, 'acid'); }
    w.stats.swatted++; tell('swat', { p: x.p.clone(), net: !!x.net });
    if (w.has('pepper') && x.by && !x.by.dead && !x.net) { const v = x.by.p.clone().sub(x.p), T0 = clamp(v.length() / 34, 0.2, 2); x.back = true; x.t = 0; x.g = 0; x.v.copy(v.divideScalar(T0)); } else x.dead = true;
  }

  Object.assign(g, { cornered, kill, harm, hurtYou, claim, boom, toss, splash, throws, swat, bomb: (p, v, grav) => ({ p, v, g: grav, t: 0, bomb: true, hp: 1, r: 2.2 }) });
}
