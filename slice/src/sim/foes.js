// Who comes, and how each of them behaves. They are a team: hurt the right one first and the others lose their step.
//
// dt always is real time. `go` is time for moving: faster with music, on Ferocious, slower in goop.
// Warnings never use `go`. They run through windUp(), which keeps them long enough and never lets two blows land together.
import { APPROACH, FAR, HALF, KIND, MOST } from '../core/config.js';
import { V, abs, atan2, clamp, cos, ease, hypot, max, min, mix, sin } from '../core/math.js';
import { approach, convoy } from './convoy.js';
import { LEAST } from './blows.js';

const ELBOW = 5.6; // room a big one takes, side by side
const AWE = 17, STARE = 0.8, TIPTOE = 4; // here small ones notice how big you are · seconds they need for that · how fast they dare to go on
const WIDE_AWAKE = 35; // from here on even a squad in line has time to jump aside
const NEAR = 10, FRONT = 21; // where small ones stop to hit · where a squad waits for the whistle
export function makeFoes(g) {
  const { w, rnd } = g, { tell } = w, q = V(); let ids = 0;
  const small = (e) => KIND[e.kind].small, flies = (e) => !!KIND[e.kind].fly, here = (e) => !e.dead && e.t >= 0;
  const broad = (e) => KIND[e.kind].size > 2.5 && !flies(e) && !e.boss;
  const edible = (e) => g.house.eats?.(e) ?? (small(e) || (e.kind === 'digger' && (e.s !== 'under' || e.up > 0.3)));
  const place = (e) => e.p.set(cos(e.a) * e.d, e.y, sin(e.a) * e.d);

  function spawn(kind, o = {}) {
    if (w.foes.length >= MOST) return null;
    const e = { id: ++ids, kind, hp: KIND[kind].hp, a: rnd(-HALF, HALF) * 0.85, d: FAR, y: 2, t: 0, s: 'in', timer: 0, wind: 0, flash: 0, pull: 0, ward: 0, safe: 0, tune: 0, daze: 0, panic: 0, up: 0, roof: kind === 'roof' ? 1 : 0, parts: null, boss: false, phase: 0, sail: kind === 'floater', load: null, crew: kind === 'brute', blind: 0, sunk: 0, ride: null, gold: false, leaving: false, stuck: false, seed: rnd(9), p: V(), old: V(), v: V(), yaw: 0, ...o };
    if (kind === 'dragon') { e.load ??= 'basket'; e.y = rnd(12, 17); e.drops = e.load === 'bomb' ? 1 : 5; e.timer = rnd(1.6, 2.4); }
    if (kind === 'hauler') { e.load = 'ram'; e.y = 14; }
    if (kind === 'glider') e.y = rnd(15, 21);
    if (e.s === 'approach') { e.entry = e.d; e.cruise = e.y; e.y = 24; }
    if (kind === 'packer') e.stop ??= rnd(21, 28);
    if (kind === 'brute') e.stop ??= rnd(21, 26);
    if (kind === 'piper') e.stop ??= rnd(45, 50);
    if (kind === 'netter') { e.y = rnd(11, 14); e.stop ??= rnd(21, 26); }
    if (kind === 'digger') { e.s = 'under'; e.to = clamp(e.a + rnd(-0.3, 0.3), -HALF, HALF); e.stop = rnd(13, 17); }
    if (kind === 'glider') { e.s = 'warn'; tell('lane', { foe: e }); }
    place(e); e.old.copy(e.p); w.foes.push(e); tell('arrive', { foe: e }); return e;
  }

  /** Rests, books a landing time, warns. True on the frame the blow leaves. `flight` is how long it stays in the air after that. */
  function windUp(e, dt, rest, seconds, flight) {
    e.timer += dt; const fear = g.cornered(), D = max(LEAST, seconds * g.mode.warn * fear);
    if (e.timer < rest * g.mode.rest * fear || (!e.wind && !g.claim(e, D + flight))) { e.s = 'aim'; e.wind = 0; return false; }
    e.s = 'tell'; const slow = e.stuck && w.has('honey') ? 0.5 : 1; if (slow < 1 && e.slot) e.slot.at += dt * (1 - slow); // up to the knees in honey nobody is quick
    e.wind = min(1, e.wind + dt * slow / D); if (e.wind < 1) return false;
    e.wind = 0; e.timer = 0; e.s = 'aim'; return true;
  }
  const walkTo = (e, go, stop, speed) => { if (e.d <= stop) return false; e.d = max(stop, e.d - go * speed); e.s = 'in'; e.wind = 0; return true; };

  // Small ones on foot walk around puddles, so goop also is a fence.
  function around(e, go) {
    if (e.stuck) return; let turn = 0;
    for (const s of w.splats) { const d = hypot(s.p.x, s.p.z), a = atan2(s.p.z, s.p.x), side = (e.a - a) * d; if (d < e.d && e.d - d < s.r + 6 && abs(side) < s.r + 1.6) turn += (side >= 0 ? 1 : -1) * 6; }
    if (turn) e.a = clamp(e.a + clamp(turn, -6, 6) * go / e.d, -HALF, HALF);
  }
  // A shadow grows, half of them look up in time and jump aside. A squad still in line does not dare to.
  function dodge(e, go) {
    if (e.stuck || (e.kind !== 'piper' && e.seed % 1 < 0.4)) return false;
    for (const s of w.shots) {
      if (!s.big || s.dead) continue; const left = (s.v.y + Math.sqrt(max(0, s.v.y * s.v.y + 2 * s.g * s.p.y))) / s.g; if (left > (e.kind === 'piper' ? 1.3 : 0.55)) continue;
      const dx = e.p.x - s.p.x - s.v.x * left, dz = e.p.z - s.p.z - s.v.z * left, far = hypot(dx, dz); if (far > (e.kind === 'piper' ? 6 : 3.5) + s.big * 4) continue;
      e.a = clamp(e.a + (dz >= 0 ? 1 : -1) * (e.kind === 'piper' ? 18 : 9.5) * go / e.d, -HALF, HALF); if (dx < 0) e.d -= go * 3; return true;
    }
    return false;
  }
  // Big ones keep an elbow's width between them. Three behind each other are one unreadable heap.
  function elbow(e, go) {
    let push = 0;
    for (const o of w.foes) {
      if (o === e || !broad(o) || !here(o) || abs(o.d - e.d) > 5) continue; const side = (e.a - o.a) * e.d;
      if (abs(side) < ELBOW) push += (side || e.id - o.id) > 0 ? 1 : -1;
    }
    if (push) e.a = clamp(e.a + clamp(push, -1, 1) * 2.6 * go / e.d, -HALF, HALF);
  }
  function strike(e, dt) {
    if (e.wind < 0) { e.wind = min(0, e.wind + dt); return; } // the little jump back after a blow
    if (windUp(e, dt, 0, 1.25, 0)) { g.hurtYou(e.p, e); e.wind = -0.45; }
  }
  /** They stop, look up, and further up. Then they come on tiptoe. That is when a nose is worth the most. */
  function awe(e, dt) { if (e.awe === undefined) { e.awe = STARE; tell('awe', { foe: e }); } return (e.awe -= dt) > 0; }
  /** The captain is gone before he could whistle, from so far away that nobody saw how. They huddle where he stood. */
  function headless(e) { const s = e.squad; s.state = 'lost'; tell('headless', { foe: e, p: e.p.clone() }); for (const o of w.foes) if (o.squad === s && here(o)) { o.daze = 3.4; o.tug = { x: (e.p.x - o.p.x) * 0.6, z: (e.p.z - o.p.z) * 0.6, t: 0.4 }; } }
  const loose = (e) => { const s = e.squad; return !s || s.state === 'lost'; };

  /** Up to the line, or back to it after a feint. */
  const line = (e, go) => { e.s = 'in'; e.wind = 0; e.d = e.d > e.hold ? max(e.hold, e.d - go * (e.d > e.hold + 12 ? 11 : 7)) : min(e.hold, e.d + go * 10); };
  /** Halfway there they turn round and laugh. Whoever has thrown his goop by now is meant to feel it. */
  function fool(e, s) { s.feint--; s.state = 'march'; s.wait = -0.4; e.whistle = 0; tell('feint', { foe: e }); }
  /** Sideways while walking, so that ways cross: e.to is the angle they are heading for. */
  function drift(e, go) { if (e.to === undefined || e.kind === 'digger' || e.s !== 'in' || e.d < NEAR + 2) return; e.a += clamp(e.to - e.a, -go * 5.5 / e.d, go * 5.5 / e.d); }
  /** A band marches past and has not even seen you. One of them gets hurt, and all of them have. */
  function marchPast(e, go) { e.s = 'in'; e.wind = 0; e.d += clamp(e.lane - e.d, -go * 7, go * 7); if (e.d - e.lane > 6) return; e.a += Math.sign(e.to - e.a) * go * 4.6 / e.d; if (abs(e.to - e.a) < 0.03) { e.band = null; e.leaving = true; e.home = true; } }
  function insult(e) { const band = e.band; tell('insulted', { foe: e }); for (const o of w.foes) if (o.band === band) { o.band = null; o.to = undefined; o.daze = 1.1; } }

  function veer(e) {
    e.feint = false; e.s = 'warn'; e.t = 0; e.wind = 0; e.entry = e.d; e.veer = clamp(-e.a + rnd(-0.2, 0.2), -0.8, 0.8); w.due = w.due.filter((x) => x.by !== e); tell('feint', { foe: e }); tell('lane', { foe: e });
  }

  const ACT = {
    ...convoy(spawn, tell, g.toss, windUp),
    dragon(e, dt, go) {
      const bomb = e.load === 'bomb'; e.leaving ||= e.drops <= 0 || (!bomb && e.d < 24);
      e.d -= go * (e.leaving ? -9 : bomb ? 7.5 : 9.5);
      if (e.leaving) { e.y += dt * 5; e.a += dt * 0.1 * Math.sign(e.a || 1); if (e.d > FAR + 6) e.dead = true; return; }
      if (bomb) {
        e.wind = clamp((26 - e.d) / 9); e.s = e.wind > 0 ? 'tell' : 'in'; if (e.d >= 17) return;
        const p = V(e.p.x, e.p.y - 3, e.p.z), T0 = 1.15; e.drops = 0; e.load = null; e.s = 'in'; e.wind = 0;
        w.due.push({ at: w.t + T0, by: e });
        w.throws.push(Object.assign(g.bomb(p, V(-p.x / T0, (6 - p.y) / T0 + 13 * T0, -p.z / T0), 26), { by: e })); tell('drop', { foe: e, what: 'bomb' }); return;
      }
      e.timer -= go; if (e.timer < 0) { e.timer = 0.62; e.drops--; spawn('floater', { a: clamp(e.a + rnd(-0.07, 0.07), -HALF, HALF), d: e.d + 1, y: e.y - 4 }); tell('drop', { foe: e, what: 'floater' }); }
    },
    floater(e, dt, go) {
      if (e.y < 7.5 && !w.wind.z) { g.board(e); if (e.ride) return; }
      e.y -= go * 2.7; e.d -= go * (e.steep ? 0.4 : 3 + abs(w.wind.z) * 0.25); if (e.y <= 2) { e.kind = 'runner'; e.sail = false; e.y = 2; tell('land', { foe: e }); }
    },
    runner(e, dt, go) {
      if (e.gold) return g.flee(e, go);
      if (e.d <= NEAR) return strike(e, dt);
      const s = e.squad; e.s = 'in'; e.wind = 0;
      if (s?.state === 'march') { if (!(e.d > WIDE_AWAKE && dodge(e, go))) line(e, go); return; } // a ball that takes two seconds to arrive surprises nobody. Close by it does
      if (dodge(e, go)) return;
      if (e.d < AWE && !g.mode.sly && awe(e, dt)) return;
      around(e, go); e.d -= go * (e.d < AWE && !g.mode.sly ? TIPTOE : s?.state === 'charge' && e.d < FRONT + 12 ? 11 : 5);
    },
    // Brings the squad up to a line, takes a breath, whistles. Without a captain nobody knows when to run.
    captain(e, dt, go) {
      const s = e.squad; if (s?.state === 'charge' && s.feint > 0 && e.d < s.turn) return fool(e, s);
      if (!s || s.state !== 'march') return ACT.runner(e, dt, go);
      if (abs(e.d - e.hold) > 0.01) return line(e, go);
      s.wait += dt; if (s.wait < 0.7) return;
      if (!e.whistle) tell('whistle', { foe: e }); e.s = 'whistle'; e.whistle = min(1, (e.whistle ?? 0) + dt / max(LEAST, 1.1 * g.mode.warn));
      if (e.whistle >= 1) { s.state = 'charge'; e.s = 'in'; e.daze = 0.5; tell('charge', { foe: e }); }
    },
    // A wall that comes closer after every throw. Up close it stamps.
    brute(e, dt, go) {
      if (walkTo(e, go, e.stop, 5)) return;
      if (e.stop > 13) { if (windUp(e, dt, 0.8, 1.5, 1.5)) { g.toss(e, V(e.p.x, 7, e.p.z), V(0, 6, 0), 17, true); e.timer = -0.4; e.stop = max(12, e.stop - 7); } }
      else if (windUp(e, dt, 1.2, 2.1, 0)) { tell('stomp', { foe: e, p: e.p.clone() }); g.hurtYou(e.p, e); e.timer = -0.8; }
    },
    // Hides behind the nearest brute and shoots over its shoulder. When the wall falls it runs back and thinks again.
    packer(e, dt, go) {
      let wall = null; for (const o of w.foes) if (o.kind === 'brute' && here(o) && abs(o.a - e.a) < 0.8 && o.d < e.d + 6 && (!wall || abs(o.a - e.a) < abs(wall.a - e.a))) wall = o;
      if (e.wall && e.wall.dead) { e.panic = 1; e.timer = -1.2; e.wind = 0; e.stop = min(36, e.d + 7); tell('exposed', { foe: e }); } e.wall = wall;
      if (wall) { e.a += clamp(wall.a - e.a, -go * 0.3, go * 0.3); e.stop = clamp(wall.d + 7.5, 20, 40); if (e.d < e.stop - 1) e.d += go * 4; }
      if (walkTo(e, go, e.stop + (wall ? 0.5 : 0), 6.5)) return;
      if (windUp(e, dt, 1, 1.2, 1.6)) { for (const z of [-2, 2]) g.toss(e, V(e.p.x, 6, e.p.z), V(0, 6.5, z), 17); e.again = g.mode.sly && !e.again; e.timer = e.again ? 1 : -0.5; if (e.again) tell('volley', { foe: e }); }
    },
    /** Not this time. It pulls up, swings round and lines up again from the other side. */
    glider(e, dt, go) {
      if (e.s === 'warn') {
        if (e.t > 0) e.wind = min(1, e.wind + dt / max(LEAST, 1.7 * g.mode.warn * g.cornered()));
        if (e.veer !== undefined) e.a += clamp(e.veer - e.a, -dt * 0.9, dt * 0.9);
        if (e.entry) { e.d = mix(e.entry, FAR + 4, e.wind); e.y = mix(24, e.cruise, ease(e.wind)); }
        if (e.wind >= 1) { e.s = 'dive'; w.due.push({ at: w.t + (e.d - 4) / 24, by: e }); tell('dive', { foe: e }); }
        return;
      }
      if (e.feint && e.d < 34) return veer(e);
      e.d -= go * 24; const u = clamp(1 - e.d / FAR); e.y = mix(e.y, mix(18, 6, ease(u)), dt * 5); if (e.d < 4) { g.hurtYou(e.p, e); g.kill(e, 'crash'); }
    },
    // Four pairs of feet under one leaf. Acid runs off, so either the leaf goes or everybody goes.
    roof(e, dt, go) { if (walkTo(e, go, 13, 4.6)) return; if (windUp(e, dt, 0.4, 1.6, 0.9)) { g.toss(e, V(e.p.x - 2, 4, e.p.z), V(0, 6, 0), 15); e.timer = -0.6; } },
    digger(e, dt, go) {
      if (e.s === 'flip') { // out of the ground, over, and flat on its back
        if (e.y > 2 || e.vy > 0) { e.vy -= 26 * dt; e.y = max(2, e.y + e.vy * dt); if (e.y === 2) { e.vy = 0; e.timer = 2.4; tell('land', { foe: e }); } return; }
        e.timer -= dt; if (e.timer <= 0) { e.s = 'under'; e.timer = 0; e.stop = rnd(13, 17); } return;
      }
      if (e.s === 'under') {
        e.up = max(0, e.up - dt * 3); e.wind = 0; e.a += clamp(e.to - e.a, -go * 0.35, go * 0.35);
        if (e.d > e.stop) { e.d = max(e.stop, e.d - go * 7.5); return; }
        e.timer += dt; if (e.timer < 1 || abs(e.to - e.a) > 0.05) return;
        e.s = 'aim'; e.timer = 0; e.shots = 0; tell('digup', { foe: e }); return;
      }
      e.up = min(1, e.up + dt * 4);
      if (windUp(e, dt, 0.35, 1.1, 1.1)) { g.toss(e, V(e.p.x - 1, 3, e.p.z), V(0, 6, 0), 12, true, { dirt: true, r: 1.9 }); e.shots++; }
      else if (e.shots && e.timer > 0.7) { e.s = 'under'; e.timer = -0.8; e.to = clamp(e.a + (e.a > 0 ? -1 : 1) * rnd(0.3, 0.8), -HALF, HALF); tell('digdown', { foe: e }); }
    },
    // Far away, playing. As long as it plays, the others are quick and wear a ward. Alone on stage it comes closer to be heard.
    piper(e, dt, go) {
      if (e.alone > 3 ? false : dodge(e, dt)) return; // it has good ears: goop is heard a second ahead
      if (!w.foes.some((o) => here(o) && o.kind !== 'piper')) e.alone = (e.alone ?? 0) + dt; if (e.alone > 3) e.stop = 32;
      if (walkTo(e, go, e.stop, 6)) { e.playing = e.d < FAR - 4; if (!e.playing) return; } else { e.playing = true; e.s = 'play'; }
      e.beat = (e.beat ?? 0) - dt; if (e.beat > 0) return; e.beat = 0.5; e.bar = (e.bar ?? 0) + 1; if (e.bar % 4 === 1) tell('tune', { foe: e });
      for (const o of w.foes) if (o.kind !== 'piper' && here(o) && hypot(o.p.x - e.p.x, o.p.z - e.p.z) < 16) { o.tune = 4; if (!o.warded && !o.boss) { o.warded = true; o.ward = 1; tell('ward', { foe: o, on: true }); } }
    },
    // Two thirds of a loom are in the basket. One that stays far back is out of reach for acid, until it has run out of patience.
    netter(e, dt, go) {
      e.a = clamp(e.a + (sin(e.t * 0.7 + e.seed) * 2.6 + w.wind.z * 0.3) * go / e.d, -HALF, HALF); e.y += sin(e.t * 1.7 + e.seed) * dt;
      if (walkTo(e, go, e.stop, 8)) return;
      if (w.plug > 0 || w.throws.some((x) => x.net)) e.timer = min(e.timer, 0.8); // one net at a time is plenty
      if (windUp(e, dt, 1.6, 1.6, 1.6)) { g.toss(e, V(e.p.x - 2, e.p.y - 1, e.p.z), V(0, 6.4, 0), e.grand ? 11 : 17, false, e.grand ? { net: true, grand: true, hp: 16, r: 5 } : { net: true, hp: 3, r: 2.4 }); e.timer = -0.6; if (e.stop > 40 && (e.casts = (e.casts ?? 0) + 1) >= 3) e.stop = 28; }
    },
  };

  /** Goop under a mound: the digger comes out like a cork. */
  function flip(e) { e.s = 'flip'; e.up = 1; e.vy = 15; e.y = 2.1; e.flash = 1; e.wind = 0; w.stats.flipped++; g.score({ kind: 'mound', p: e.p }, 'goop'); tell('flip', { foe: e }); g.hole(e); }
  /** The leaf is gone. Four of them look up. */
  function strip(e, wind = false) {
    e.dead = true; w.shake = max(w.shake, 0.4); if (!wind) { w.stats.stripped++; g.score(e, 'vacuum'); g.leaf(e); } tell('strip', { foe: e, p: e.p.clone() });
    for (const [da, dd] of [[-1, 0], [1, 0], [-1, 2.6], [1, 2.6]]) spawn('runner', { a: clamp(e.a + da * 1.5 / e.d, -HALF, HALF), d: e.d + dd, daze: wind ? 2.6 : 1.3 });
  }
  /** The music stops in the middle of a step, and everybody trips over it. */
  function silence(e) { if (w.foes.some((o) => o !== e && o.kind === 'piper' && o.playing && here(o))) return; tell('silence', { foe: e }); for (const o of w.foes) if (o.tune > 0 && here(o)) { o.tune = 0; o.ward = 0; g.mishap('tune', 'piper', o); if (!flies(o)) o.daze = max(o.daze, 1); if (o.squad?.audience) o.squad.state = 'lost'; } }

  /** Fly Paper: goop on the ground has not let go of them yet. */
  function cling(e) { if (e.tug || e.stuck || !small(e) || flies(e)) return; for (const s of w.splats) { const dx = s.p.x - e.p.x, dz = s.p.z - e.p.z, far = hypot(dx, dz); if (far < s.r + 7 && far > s.r * 0.6) { e.tug = { x: dx * 0.5, z: dz * 0.5, t: 0.4 }; return; } } }
  function live(e, dt) {
    e.t += dt; e.flash = max(0, e.flash - dt * 7); e.safe = max(0, e.safe - dt); e.tune = max(0, e.tune - dt); e.torn = max(0, (e.torn ?? 0) - dt); e.blind = max(0, e.blind - dt);
    if (e.pull > 0) g.carry(e, dt);
    else {
      e.stuck = !flies(e) && e.s !== 'under' && w.splats.some((s) => hypot(s.p.x - e.p.x, s.p.z - e.p.z) < s.r);
      // A squad that loses its captain before the whistle looks at each other, then everybody goes alone.
      if (e.squad?.state === 'march' && e.squad.captain.dead) { e.squad.state = 'lost'; tell('lostStep', { foe: e.squad.captain }); for (const o of w.foes) if (o.squad === e.squad) o.daze = rnd(0.6, 1.8); }
      const go = dt * g.mode.speed * (e.tune > 0 ? 1.35 : 1) * (g.house.haste?.(e) ?? 1) * (e.stuck ? (e.boss ? 0.65 : w.has('honey') && small(e) ? 0.04 : 0.3) : 1);
      if (w.splats.length && w.combo('flypaper')) cling(e);
      if (e.tug && !e.boss) { const t = e.tug; e.p.x += t.x * dt / 0.4; e.p.z += t.z * dt / 0.4; e.a = clamp(atan2(e.p.z, e.p.x), -HALF, HALF); e.d = max(6, hypot(e.p.x, e.p.z)); if ((t.t -= dt) <= 0) e.tug = null; }
      if (flies(e) && w.wind.z && e.kind !== 'netter' && !e.boss) e.a = clamp(e.a + w.wind.z * (e.kind === 'floater' ? 0.7 : 0.25) * dt / max(e.d, 14), -HALF, HALF);
      const own = !e.boss && g.house.live?.(e, dt, go);
      if (e.boss) g.bossLive(e, dt, go);
      else if (own); // moved by the rule of the house
      else if (e.ride) g.ride(e);
      else if (e.sunk > 0) { e.wind = 0; e.y = max(-1.4, e.y - dt * 9); if ((e.sunk -= dt) <= 0) { e.y = 2; tell('climb', { foe: e }); } }
      else if (e.blind > 0) { e.wind = 0; e.daze = 0.3; e.a = clamp(e.a + sin(e.t * 2 + e.seed) * go * 3 / e.d, -HALF, HALF); } // into whatever stands there
      else if (e.band && !(e.daze > 0)) marchPast(e, go);
      else if (e.home) { e.d += go * 7; if (e.d > FAR + 4) e.dead = true; }
      else if (e.s === 'approach') approach(e, go);
      else if (e.s === 'fall') fall(e, dt);
      else if (e.panic > 0) { e.panic = max(0, e.panic - dt); if (e.d < FAR) e.d += go * 7; e.s = e.kind === 'digger' ? 'under' : 'in'; e.wind = 0; }
      else if (e.daze > 0 && !flies(e)) { e.daze = max(0, e.daze - dt); e.wind = 0; if (e.s === 'tell') e.s = 'in'; }
      else { ACT[e.kind]?.(e, dt, go); drift(e, go); if (broad(e) && e.s !== 'drop') elbow(e, go); }
      if (!own) place(e); if (e.boss) g.bossUpdate(e, dt);
    }
    if (dt > 0) e.v.copy(e.p).sub(e.old).divideScalar(dt); e.old.copy(e.p); e.yaw = -e.a;
  }
  function fall(e, dt) {
    e.vy -= 26 * dt; e.y += e.vy * dt; if (e.y > 2 || e.vy >= 0) return;
    if (e.snipped || e.vy < -17) { e.y = 1; e.ward = 0; g.harm(e, 9, 'fall'); } else { e.y = 2; e.s = 'in'; }
  }

  /** A squad on a line. `form` decides how it looks: a wedge, a row or a snake. */
  function rush(n, a, form = 'wedge', { hold = FRONT, wait = 0, to, feint = 0, audience = false } = {}) {
    const s = { state: 'march', wait: -wait, captain: null, feint, turn: hold * 0.8, audience };
    for (let i = 0; i < n; i++) {
      const k = i - 1, row = form === 'snake' ? k : floor3(k), side = form === 'snake' ? 0 : form === 'row' ? k - (n - 2) / 2 : (k % 3) - 1;
      const back = form === 'row' ? 0 : row * (form === 'snake' ? 1.7 : 2.4), width = form === 'row' ? 0.075 : 0.085;
      const at = i ? { a: a + side * width, hold: hold - 3 + back } : { a, hold: hold + (form === 'row' ? 1 : 0) };
      const e = spawn(i ? 'runner' : 'captain', { a: clamp(at.a, -HALF, HALF), d: FAR - 6 + (i ? back : 2), hold: at.hold, squad: s, rush: true, to: to === undefined ? undefined : clamp(to + at.a - a, -HALF, HALF) });
      if (!e) break; if (!i) s.captain = e;
    }
  }
  const floor3 = (k) => Math.floor(k / 3);
  Object.assign(g, { windUp, small, flies, here, edible, loose, spawn, live, rush, headless, flip, strip, silence, insult });
}
