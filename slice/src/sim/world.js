// The rules. Draws nothing, plays nothing, touches no page. It moves things and tells the others through `events`.
//
// world.foes   [{ id, kind, p, v, yaw, s, wind, flash, pull, sail, load, crew, leaving, stuck, t, seed }]
//    s      'approach' above bridges | 'drop' falling Ram | 'in' coming | 'warn' glider lining up (hidden until t=0) | 'dive' | 'aim' | 'tell' about to hurt | 'fall' lost its seeds
//    wind   0..1 through the warning, the blow lands at 1     flash 1..0 after a hit
//    pull   0 or 0..1 on its way into the nose                sail  hangs on dandelion seeds
//    load   'basket' | 'bomb' | 'ram' | null           crew  has a captain on its back (brute)
// world.shots  acid drops and goop balls: { p, v, r, big 0..1 }
// world.throws what they shoot: { p, v, bomb }
// world.splats goop on the ground: { p, r, t }
// world.nose   { base, bend, tip, aim, charge, fired, kick, suck, wet, dry, spray, gulps: [{ u 1..0, kind }] }
import * as T from 'three';
import { APPROACH, FAR, HALF, HEALTH, KIND, MOST, REACH } from '../core/config.js';
import { V, abs, atan2, clamp, cos, exp, floor, hypot, makeRandom, max, min, mix, ease, sin } from '../core/math.js';
import { approach, convoy } from './convoy.js';
import { longshot, SIP } from './longshot.js';
import { BREATH } from './acts.js';
import { levelOf, MODES } from './levels.js';

const small = (e) => KIND[e.kind].small, flies = (e) => !!KIND[e.kind].fly, here = (e) => !e.dead && e.t >= 0;
const ground = new T.Plane(V(0, 1, 0), 0);

const stats = () => ({ eaten: 0, splat: 0, hits: 0, sniped: 0, intercepts: 0, returned: 0, bestReturn: 0, bestChain: 0, swatted: 0, nets: 0, sneezed: 0, stripped: 0, flipped: 0, critic: 0, heavies: 0, filled: 0, dried: 0, hitsInTune: 0, bossShots: 0, time: 0, verbs: { acid: 0, goop: 0, vacuum: 0, longshot: 0, return: 0, bomb: 0 } });
export function makeWorld({ seed = 1, level = 'rim', kit = [], mode = 'proper', endless = false, from = 0, acts = levelOf(level).acts } = {}) {
  const rnd = makeRandom(seed), q = V(), scr = V(), ray = new T.Raycaster();
  let ids = 0;
  const w = {
    level: levelOf(level), mode: MODES[mode] ? mode : 'proper', kit: [...kit], maxHealth: HEALTH, endless, checkpoint: from,
    belly: { list: [], max: 6, ready: false }, chain: { n: 0, t: 0, verb: null }, score: 0, crumbs: 0, boss: null, wind: { x: 0, z: 0 }, gust: 0, plug: 0,
    t: 0, state: 'title', act: 0, actT: 0, next: 0, rest: 0, health: HEALTH, shake: 0, stop: 0, hurt: 0,
    foes: [], shots: [], throws: [], splats: [], events: [], stats: stats(),
    nose: { base: V(0, 6.4), bend: V(4, 4), tip: V(8, 6), aim: V(1, 0, 0), target: V(30, 6), land: V(), locked: null, charge: 0, focus: 0, reload: 0, last: 0, fired: 1, kick: 0, suck: 0, wet: 1, dry: false, spray: false, gulps: [], cool: 0 },
  };
  const tell = (type, more) => w.events.push({ type, ...more });

  function spawn(kind, o = {}) {
    if (w.foes.length >= MOST) return null;
    const e = { id: ++ids, kind, hp: KIND[kind].hp, a: rnd(-HALF, HALF) * 0.85, d: FAR, y: 2, t: 0, s: 'in', timer: 0, wind: 0, flash: 0, pull: 0, ward: 0, up: 0, roof: kind === 'roof' ? 1 : 0, parts: null, boss: false, phase: 0, sail: kind === 'floater', load: null, crew: kind === 'brute', leaving: false, stuck: false, seed: rnd(9), p: V(), old: V(), v: V(), yaw: 0, ...o };
    if (kind === 'dragon') { e.load ??= 'basket'; e.y = rnd(12, 17); e.drops = e.load === 'bomb' ? 1 : 5; e.timer = rnd(1.6, 2.4); }
    if (kind === 'hauler') { e.load = 'ram'; e.y = 14; }
    if (kind === 'glider') e.y = rnd(15, 21);
    if (e.s === 'approach') {
      e.entry = e.d;
      e.cruise = e.y;
      e.y = 24;
    }
    if (kind === 'packer') e.stop = rnd(25, 32);
    if (kind === 'brute') e.stop = rnd(22, 29);
    if (kind === 'glider') { e.s = 'warn'; tell('lane', { foe: e }); }
    place(e); e.old.copy(e.p); w.foes.push(e); tell('arrive', { foe: e }); return e;
  }
  const place = (e) => e.p.set(cos(e.a) * e.d, e.y, sin(e.a) * e.d);
  function call(what, n) {
    if (what === 'rush') { const a = rnd(-HALF, HALF) * 0.6; for (let i = 0; i < n; i++) spawn(i ? 'runner' : 'captain', { a: clamp(a + (i % 3 - 1) * 0.09, -HALF, HALF), d: FAR - 8 + i * 1.5, rush: true }); return; }
    const kind = what === 'bomb' ? 'dragon' : what;
    if (kind === 'dragon' || kind === 'hauler') {
      for (let i=0;i<n;i++) {
        const a = n>1 ? mix(-.56,.62,i/(n-1)) + rnd(-.04,.04) : rnd(-.51,.61);
        spawn(kind, {a, d:APPROACH + 2*i, s:'approach', load:what==='bomb'?'bomb':null});
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      const a = n > 1 ? mix(-HALF, HALF, (i + .5) / n) * .8 + rnd(-.05, .05) : rnd(-HALF, HALF) * .6;
      if (kind === 'glider') spawn(kind, { a, t: -i * .8, d: APPROACH, s: 'approach' });
      else spawn(kind, { a, d: FAR + i * 3 });
    }
  }

  function kill(e, by) {
    if (e.dead) return; e.dead = true; w.stats.splat++; tell('gone', { foe: e, by });
    if (e.load === 'bomb') w.throws.push({ p: V(e.p.x, e.p.y - 4, e.p.z), v: V(), g: 26, t: 0, bomb: true });
    if (e.crew) spawn('captain', { a: e.a, d: e.d - 1, y: 6, s: 'fall', vy: 6, rush: true });
    if (KIND[e.kind].size > 2) { w.stop = max(w.stop, 0.05); w.shake = max(w.shake, 0.35); }
  }
  function harm(e, n, by) { if (e.dead) return; e.flash = 1; e.hp -= n; if (e.hp <= 0) kill(e, by); else tell('hit', { foe: e, by }); }
  function hurtYou(p, by) { if (w.state !== 'play') return; w.stats.hits++; w.hurt = 1; w.shake = 1; w.stop = 0.07; tell('ouch', { p: p.clone(), by }); if (--w.health <= 0) { w.state = 'lost'; tell('lost'); } }
  function boom(s) { s.dead = true; w.shake = max(w.shake, 0.8); w.stop = max(w.stop, 0.06); tell('boom', { p: s.p.clone() }); for (const e of [...w.foes]) if (!e.dead && hypot(e.p.x - s.p.x, e.p.z - s.p.z) < 8 && abs(e.p.y - s.p.y) < 9) harm(e, 14, 'bomb'); }
  function toss(e, from, to, speed, arc) { const v = to.sub(from), T0 = v.length() / speed; v.divideScalar(T0); if (arc) v.y += 5 * T0; w.throws.push({ p: from, v, g: arc ? 10 : 0, t: 0, bomb: false }); tell('toss', { foe: e, p: from.clone() }); }

  const ACT = {
    ...convoy(spawn,tell,toss),
    dragon(e, dt) {
      const bomb = e.load === 'bomb'; e.leaving ||= e.drops <= 0 || (!bomb && e.d < 24);
      e.d -= dt * (e.leaving ? -9 : bomb ? 7.5 : 9.5);
      if (e.leaving) { e.y += dt * 5; e.a += dt * 0.1 * Math.sign(e.a || 1); if (e.d > FAR + 6) e.dead = true; return; }
      if (bomb) {
        e.wind = clamp((26 - e.d) / 9); e.s = e.wind > 0 ? 'tell' : 'in'; if (e.d >= 17) return;
        const p = V(e.p.x, e.p.y - 3, e.p.z), T0 = 1.15; e.drops = 0; e.load = null; e.s = 'in'; e.wind = 0;
        w.throws.push({ p, v: V(-p.x / T0, (6 - p.y) / T0 + 13 * T0, -p.z / T0), g: 26, t: 0, bomb: true }); tell('drop', { foe: e, what: 'bomb' }); return;
      }
      e.timer -= dt; if (e.timer < 0) { e.timer = 0.62; e.drops--; spawn('floater', { a: clamp(e.a + rnd(-0.07, 0.07), -HALF, HALF), d: e.d + 1, y: e.y - 4 }); tell('drop', { foe: e, what: 'floater' }); }
    },
    floater(e, dt) { e.y -= dt * 2.7; e.d -= dt * 3; if (e.y <= 2) { e.kind = 'runner'; e.sail = false; e.y = 2; tell('land', { foe: e }); } },
    runner(e, dt) {
      if (e.d > 10) { e.d -= dt * (e.rush && e.d < 34 ? 8.5 : 4.4) * (e.stuck ? 0.3 : 1); e.s = 'in'; e.wind = 0; return; }
      e.s = 'tell'; e.wind = min(1, e.wind + dt / 1.5); if (e.wind >= 1) { hurtYou(e.p, e); e.wind = -0.45; }
    },
    brute(e, dt) {
      if (e.d > e.stop) { e.d -= dt * 5; return; }
      e.timer += dt; e.wind = clamp((e.timer - 1.4) / 1.6); e.s = e.wind > 0 ? 'tell' : 'aim';
      if (e.wind >= 1) { toss(e, V(e.p.x, 7, e.p.z), V(0, 6, 0), 17, true); e.timer = -0.6; e.wind = 0; }
    },
    packer(e, dt) {
      if (e.d > e.stop) { e.d -= dt * 6.5; return; }
      e.timer += dt; e.wind = clamp((e.timer - 1.5) / 1.3); e.s = e.wind > 0 ? 'tell' : 'aim';
      if (e.wind >= 1) { for (const z of [-2, 2]) toss(e, V(e.p.x, 6, e.p.z), V(0, 6.5, z), 19); e.timer = -0.4; e.wind = 0; }
    },
    glider(e, dt) {
      if (e.s === 'warn') {
        e.wind = clamp(e.t / 1.7);
        if (e.entry) {
          e.d = mix(e.entry, FAR + 4, e.wind);
          e.y = mix(24, e.cruise, ease(e.wind));
        }
        if (e.wind >= 1) { e.s = 'dive'; tell('dive', { foe: e }); }
        return;
      }
      e.d -= dt * 27; const u = clamp(1 - e.d / FAR); e.y = mix(e.y, mix(18, 6, ease(u)), dt * 5); if (e.d < 4) { hurtYou(e.p, e); kill(e, 'crash'); }
    },
  };
  ACT.captain = ACT.runner;
  for (const kind of Object.keys(KIND)) ACT[kind] ??= (e, dt) => { if (e.d > 20) e.d -= dt * 4; };

  function live(e, dt) {
    e.t += dt; e.flash = max(0, e.flash - dt * 7);
    if (e.pull > 0) { // off its feet and into the nose
      q.copy(w.nose.tip).sub(e.p); const far = q.length(); e.held += dt; e.pull = clamp(1 - far / e.from, 0.01); e.p.addScaledVector(q.normalize(), min(far, dt * (7 + e.held * 30 + 60 / (far + 2))));
      if (far < 1.8) { e.dead = true; w.nose.gulps.push({ u: 1, kind: e.kind }); w.nose.wet = min(1, w.nose.wet + 0.12); w.nose.kick = max(w.nose.kick, 0.18); w.stats.eaten++; tell('gulp', { foe: e }); }
    } else {
      e.stuck = !flies(e) && w.splats.some((s) => hypot(s.p.x - e.p.x, s.p.z - e.p.z) < s.r);
      if (e.s === 'approach') approach(e,dt);
      else if (e.s === 'fall') { e.vy -= 26 * dt; e.y += e.vy * dt; if (e.y <= 2 && e.vy < 0) { if (e.vy < -13) { e.y = 1; harm(e, 9, 'fall'); } else { e.y = 2; e.s = 'in'; } } } else ACT[e.kind](e, dt);
      place(e);
    }
    if (dt > 0) e.v.copy(e.p).sub(e.old).divideScalar(dt); e.old.copy(e.p); e.yaw = -e.a;
  }

  function takeAim(input, camera, width, height) {
    const n = w.nose; ray.setFromCamera(input, camera); n.locked = null; let best = input.focus || n.focus ? clamp(height*.044, 22, 52) : 48;
    for (const e of w.foes) { if (!here(e)) continue; scr.copy(e.p).project(camera); const d = hypot((scr.x - input.x) * width / 2, (scr.y - input.y) * height / 2); if (d < best && scr.z < 1) { best = d; n.locked = e; } }
    const hit = ray.ray.intersectPlane(ground, V()), e = n.locked;
    if (e) n.target.copy(e.p).addScaledVector(e.v, n.charge > 0 || input.focus || n.focus ? 0 : n.tip.distanceTo(e.p) / 78);
    else if (hit && hit.x > 2 && hypot(hit.x, hit.z) < 72) { const d = hypot(hit.x, hit.z); n.target.copy(hit).multiplyScalar(max(1, 7 / d)).setY(0.6); }
    else if (ray.ray.intersectPlane(new T.Plane(V(1, 0, 0), -38), q)) n.target.set(max(6, q.x), clamp(q.y, 0, 40), clamp(q.z, -70, 70));
    n.land.copy(n.target); if (e ? !flies(e) : n.target.y < 1) n.land.y = 0.2;
  }
  function moveNose(dt) {
    const n = w.nose; n.kick *= exp(-dt * 7); n.fired += dt; q.copy(n.target).sub(scr.set(0, 6.5, 0)).normalize(); n.aim.lerp(q, 1 - exp(-dt * 16)).normalize();
    n.base.set(-0.3 - n.kick, 6.4 + n.aim.y * 0.6, 0); const len = 9.2 - n.charge * 1.5 - n.kick * 1.4;
    n.tip.copy(n.base).addScaledVector(n.aim, len); n.tip.y = max(1.2, n.tip.y); n.bend.copy(n.base).addScaledVector(n.aim, len * 0.5); n.bend.y -= 2.4 - n.kick * 2; n.bend.x += 1;
    for (const g of n.gulps) g.u -= dt / 0.5; n.gulps = n.gulps.filter((g) => g.u > -0.05);
  }
  function release() {
    const n = w.nose, c = n.charge; n.charge = 0; if (c < 0.12) return;
    const T0 = 0.38 + n.tip.distanceTo(n.land) / 46, v = n.land.clone().sub(n.tip).divideScalar(T0); v.y += 15 * T0; if (n.locked) v.addScaledVector(V(n.locked.v.x, 0, n.locked.v.z), 0.9);
    w.shots.push({ p: n.tip.clone(), v, g: 30, r: 0.75 + c * 0.95, big: c, t: 0 }); n.fired = 0; n.last = c; n.kick = 0.5 + c; w.shake = max(w.shake, c * 0.4); tell('lob', { p: n.tip.clone(), big: c });
  }
  function splash(p, c) {
    const r = 3 + c * 4.2; w.shake = max(w.shake, 0.25 + c * 0.5); tell('splash', { p: p.clone(), r, big: c });
    if (p.y < 1.2) { w.splats.push({ p: V(p.x, 0.1, p.z), r, t: 0 }); if (w.splats.length > 24) w.splats.shift(); }
    for (const e of [...w.foes]) if (here(e) && e.p.distanceTo(p) < r + KIND[e.kind].size) harm(e, 3 + c * 8, 'goop');
  }
  function inhale(on, dt) {
    const n = w.nose; if (on && n.suck === 0) tell('inhale'); n.suck = clamp(n.suck + (on ? dt * 6 : -dt * 7));
    for (const e of w.foes) {
      if (!here(e) || !small(e)) continue;
      if (on && !e.pull) { q.copy(e.p).sub(n.tip); const far = q.length(); if (far < 8 || (far < 19 && q.normalize().dot(n.aim) > 0.72)) { e.pull = 0.01; e.held = 0; e.from = far + 1; e.s = 'in'; e.wind = 0; e.sail = false; tell('grab', { foe: e }); } }
      else if (!on && e.pull) { e.pull = 0; e.a = clamp(atan2(e.p.z, e.p.x), -HALF, HALF); e.d = hypot(e.p.x, e.p.z); e.y = max(2, e.p.y); e.s = 'fall'; e.vy = 0; if (e.kind === 'floater') e.kind = 'runner'; }
    }
  }

  function script(dt) {
    if (w.rest > 0) { w.rest -= dt; if (w.rest <= 0) { w.act++; w.actT = w.next = 0; tell('act', { act: w.act, name: acts[w.act].name }); } return; }
    w.actT += dt; const { list } = acts[w.act];
    while (w.next < list.length && w.actT >= list[w.next][0]) { const [, what, n] = list[w.next++]; call(what, n); }
    if (w.foes.length) return;
    if (w.next < list.length) w.actT = max(w.actT, list[w.next][0] - 0.5); // never an empty stage
    else if (w.act + 1 < acts.length) { w.rest = BREATH; w.health = min(HEALTH, w.health + 1); tell('breath', { act: w.act }); }
    else { w.state = 'won'; tell('won'); }
  }

  w.start = () => { Object.assign(w, { t: 0, state: 'play', act: 0, actT: 0, next: 0, rest: 0, health: HEALTH, shake: 0, stop: 0, hurt: 0, foes: [], shots: [], throws: [], splats: [], events: [], stats: stats() }); Object.assign(w.nose, { charge: 0, focus: 0, reload: 0, cool: 0, fired: 1, kick: 0, suck: 0, wet: 1, dry: false, spray: false, gulps: [], locked: null }); tell('start'); tell('act', { act: 0, name: acts[0].name }); };
  /** One step. input: { x, y (-1..1 on the picture), acid, goop, suck, focus }. The camera turns the pointer into a direction. */
  w.step = (dt, input, camera, width = 1600, height = 900) => {
    if (w.stop > 0) { w.stop -= dt; return; }
    const n = w.nose; w.t += dt; w.hurt = max(0, w.hurt - dt * 2.6); w.shake = max(0, w.shake - dt * 3);
    const play = w.state === 'play'; if (play) script(dt);
    takeAim(input, camera, width, height);
    if (play && input.goop) n.charge = min(1, n.charge + dt / 0.95); else if (n.charge > 0) release();
    const aiming = longshot(w,input,dt);
    const suck = play && input.suck && !n.charge; n.spray = play && !aiming && input.acid && !suck && !n.dry && !n.charge; n.cool -= dt;
    if (n.spray) {
      n.wet -= dt * 0.2; if (n.wet <= 0) { n.wet = 0; n.dry = true; tell('dry'); }
      if (n.cool <= 0) { n.cool = 0.055; tell('spray'); const v = n.target.clone().sub(n.tip).normalize().multiplyScalar(78); v.x += rnd(-1, 1); v.y += rnd(-1, 1); v.z += rnd(-1, 1); w.shots.push({ p: n.tip.clone(), v, g: 0, r: 0.36, big: 0, t: 0 }); }
    } else if (!aiming) { n.wet = min(1, n.wet + dt * 0.42); if (n.wet > 0.45) n.dry = false; }
    moveNose(dt); inhale(suck, dt);
    for (const e of [...w.foes]) if (!e.dead) live(e, dt);
    for (const s of w.shots) {
      s.t += dt; if (!s.big && s.t > (REACH - 8) / 78) { s.v.multiplyScalar(1 - dt * 3); s.g = 95; } s.v.y -= s.g * dt; s.p.addScaledVector(s.v, dt);
      for (const e of [...w.foes]) {
        if (!here(e) || s.dead) continue;
        const sail = e.sail && s.p.distanceTo(q.set(e.p.x, e.p.y + 5, e.p.z)) < 2.6 + s.r, body = s.p.distanceTo(e.p) < KIND[e.kind].size + s.r + 0.35;
        if (!sail && !body) continue; s.dead = true;
        if (s.big) splash(s.p, s.big); else if (sail && !body) { e.s = 'fall'; e.vy = -8; e.sail = false; tell('snip', { foe: e }); } else harm(e, flies(e) || small(e) ? 1 : 0.22, 'acid');
      }
      for (const x of w.throws) if (!s.dead && !x.dead && s.p.distanceTo(x.p) < (x.bomb ? 2.2 : 1.1) + s.r) { if (x.bomb) boom(x); else { x.dead = true; tell('swat', { p: x.p.clone() }); } if (!s.big) s.dead = true; }
      if (!s.dead && s.p.y < 0.3) { s.dead = true; if (s.big) splash(s.p.setY(0.2), s.big); else tell('drip', { p: s.p.clone() }); }
      if (s.t > 2.6) s.dead = true;
    }
    for (const x of w.throws) {
      x.t += dt; x.v.y -= x.g * dt; x.p.addScaledVector(x.v, dt);
      if (x.bomb && !x.dead && x.p.y < 1 && x.p.x > 1.5) boom(x);
      if (!x.dead && x.p.x < 1.5) { x.dead = true; if (x.bomb) tell('boom', { p: x.p.clone() }); hurtYou(x.p, x); }
      if (x.t > 6 || x.p.y < -2) x.dead = true;
    }
    for (const s of w.splats) s.t += dt;
    for (const k of ['foes', 'shots', 'throws']) w[k] = w[k].filter((x) => !x.dead);
    w.splats = w.splats.filter((s) => s.t < 6);
  };
  Object.assign(w, { spawn, call, harm, tell }); return w;
}

/** Plays by itself, for the title, for tests and for trailers. Writes into `input`. */
export function makePilot() {
  let target = null, mind = 0;
  return (w, input, camera, dt) => {
    const n = w.nose, all = w.foes.filter((e) => here(e) && !e.leaving && e.d < (flies(e) ? REACH + 1 : 42)); mind -= dt;
    // Intercept loaded transports when the close lanes are clear. The pilot
    // steers the same reticle and uses the same charge and reload as a player.
    input.focus = false;
    const carrier = w.foes.find(e => e.load === 'ram' && !e.dead && e.d > REACH);
    if (carrier && !n.charge && !n.reload && n.wet >= SIP && !n.dry &&
        !all.some(e=>e.d<17 || e.s==='dive' || e.wind>.65)) {
      const at = carrier.p.clone().project(camera);
      input.x = at.x; input.y = at.y;
      input.acid = input.suck = input.goop = false;
      input.focus = n.focus < 1;
      return;
    }
    const score = (e) => e.d - (e.kind === 'glider' ? 40 : 0) - (e.load === 'bomb' || e.load === 'ram' ? 18 : 0) - (e.s === 'tell' ? 14 : 0) + (e.kind === 'floater' ? 6 : 0);
    let best = all.includes(target) && mind > 0 ? target : all.filter((e) => !(small(e) && e.d < 27 && e.y < 9)).sort((a, b) => score(a) - score(b))[0];
    if (best !== target) { target = best; mind = 0.6; }
    if (n.charge > 0 && n.charge < 1 && best && flies(best)) best = all.filter((e) => !flies(e)).sort((a, b) => a.d - b.d)[0] ?? best;
    const close = all.filter((e) => small(e) && e.d < 23 && e.y < 10 && e.s !== 'fall').sort((a, b) => a.d - b.d);
    input.suck = !n.charge && (close.length > 1 || (close.length === 1 && (close[0].d < 17 || n.suck > 0.5))); if (input.suck) best = close[0];
    best ??= w.foes.find((e) => e.s === 'warn' && e.wind > 0.3); // look down the marked lane before it comes
    if (!best || best.s === 'warn') { if (best) { const at = V(cos(best.a) * 40, 14, sin(best.a) * 40).project(camera), k = 1 - exp(-dt * 6); input.x = mix(input.x, at.x, k); input.y = mix(input.y, at.y, k); } input.acid = false; if (n.charge >= 1) input.goop = false; return; }
    const at = best.p.clone().project(camera), k = 1 - exp(-dt * 6); input.x = mix(input.x, at.x, k); input.y = mix(input.y, at.y, k);
    if (input.suck) input.acid = input.goop = false;
    else if (flies(best)) { input.acid = !n.dry; if (n.charge >= 1) input.goop = false; }
    else { input.acid = false; input.goop = n.charge < (KIND[best.kind].size > 2 ? 1 : 0.55); }
  };
}
/** Puppets are posed on twos: twelve poses a second. The camera, goop and effects stay smooth. */
export const twos = (t) => floor(t * 12) / 12;
