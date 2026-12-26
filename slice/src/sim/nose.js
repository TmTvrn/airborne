// The four verbs, all through one nose: where it points, and what comes out or goes in.
import * as T from 'three';
import { HALF, KIND, REACH } from '../core/config.js';
import { LATE } from './blows.js';
import { V, atan2, clamp, exp, hypot, max, min } from '../core/math.js';

const ground = new T.Plane(V(0, 1, 0), 0), wall = new T.Plane(V(1, 0, 0), -38);
const PARRY = 12; // whatever is this close when a full ball leaves the nose is blown away with it
const MOUTHFUL = 5; // so many in one breath are a feat
const CLOSE = 22, THIN = 0.7, THICK = 1.15; // goop thins on its way: up to here a splash is as wide as it gets, out at the edge the narrowest. Whoever lets them come gets more of them
const DRAG = 0.28; // seconds a diving glider stands the vacuum
const BROAD = 1.8; // a ball takes along what it passes in the air, a full one more than a small one
const BURP = 23; // how far a burp reaches
export const OVER_TIME = 0.8, SLIP_TIME = 1.7; // held past full: seconds until the ball is as big as it gets · until it slips out of the nose after that
const STREAM = 78, PLUG = 3, RIP = 0.7, THROAT = 4; // of the vacuum: how many fit in at once
export const CHARGE = 0.95, TANK = 0.2, REFILL = 0.3, PULL = 20; // seconds to charge · acid per second out and in · how far the vacuum reaches

export function makeNose(g) {
  const { w, rnd } = g, { tell } = w, n = w.nose, q = V(), scr = V(), ray = new T.Raycaster();

  function takeAim(input, camera, width, height) {
    ray.setFromCamera(input, camera); n.locked = null; const far = input.focus || n.focus; const reach = far ? clamp(height * .044, 22, 52) : 48, zoom = far ? 0 : height * 0.5 * camera.projectionMatrix.elements[5]; let best = 1;
    for (const e of w.foes.flatMap((o) => (o.boss ? (o.parts ?? []).filter((x) => !x.idle) : o))) { if (!g.here(e) || (e.s === 'under' && n.charge === 0) || g.house.hidden?.(e)) continue; scr.copy(e.p).project(camera); const d = hypot((scr.x - input.x) * width / 2, (scr.y - input.y) * height / 2) / (reach + 0.7 * zoom * (e.r ?? KIND[e.kind].size) / q.copy(e.p).distanceTo(camera.position)) * (e.boss && e.open < 0.3 ? 1.5 : e.s === 'dive' ? 0.7 : 1); if (d < best && scr.z < 1) { best = d; n.locked = e; } } // big and close things are easy to point at, and so is what comes diving
    // Acid also locks on to what they throw, so swatting is a matter of looking, not of luck.
    let thrown = null;
    if (!far && !n.charge && !input.goop) for (const x of w.throws) { if (x.dead || x.back) continue; scr.copy(x.p).project(camera); const d = hypot((scr.x - input.x) * width / 2, (scr.y - input.y) * height / 2) / (reach + zoom * x.r / q.copy(x.p).distanceTo(camera.position)); if (d < best && scr.z < 1) { best = d; thrown = x; } }
    n.swat = thrown; if (thrown) n.locked = null;
    const hit = ray.ray.intersectPlane(ground, V()), e = n.locked;
    if (thrown) n.target.copy(thrown.p).addScaledVector(thrown.v, n.tip.distanceTo(thrown.p) / (STREAM - thrown.v.x));
    else if (e) n.target.copy(e.p).addScaledVector(e.v, n.charge > 0 || far ? 0 : n.tip.distanceTo(e.p) / STREAM);
    else if (hit && hit.x > 2 && hypot(hit.x, hit.z) < 72) { const d = hypot(hit.x, hit.z); n.target.copy(hit).multiplyScalar(max(1, 7 / d)).setY(0.6); }
    else if (ray.ray.intersectPlane(wall, q)) n.target.set(max(6, q.x), clamp(q.y, 0, 40), clamp(q.z, -70, 70));
    n.land.copy(n.target); if (e ? !g.flies(e) && !e.boss : !thrown && n.target.y < 1) n.land.y = 0.2;
  }
  /** How wide a ball bursts at this distance. w.nose.thin has it for wherever you point right now. */
  const thin = (p) => clamp(THICK - (hypot(p.x, p.z) - CLOSE) * 0.016, THIN, THICK);
  function moveNose(dt) {
    n.thin = thin(n.land);
    n.kick *= exp(-dt * 7); n.fired += dt; q.copy(n.target).sub(scr.set(0, 6.5, 0)).normalize(); n.aim.lerp(q, 1 - exp(-dt * 16)).normalize();
    n.base.set(-0.3 - n.kick, 6.4 + n.aim.y * 0.6, 0); const len = 9.2 - n.charge * 1.5 - n.kick * 1.4;
    n.tip.copy(n.base).addScaledVector(n.aim, len); n.tip.y = max(1.2, n.tip.y); n.bend.copy(n.base).addScaledVector(n.aim, len * 0.5); n.bend.y -= 2.4 - n.kick * 2; n.bend.x += 1;
    for (const s of n.gulps) s.u -= dt / 0.5; n.gulps = n.gulps.filter((s) => s.u > -0.05);
  }

  // --- Goop, and the Return when the belly is ready ---
  function release() {
    const c = n.charge, over = min(1, n.over); n.charge = 0; n.over = 0; if (c < 0.12) return;
    const T0 = 0.42 + n.tip.distanceTo(n.land) / 38, v = n.land.clone().sub(n.tip).divideScalar(T0); v.y += 15 * T0; if (n.locked) v.addScaledVector(V(n.locked.v.x, 0, n.locked.v.z), 0.9);
    if (c >= 1) parry();
    const riders = c >= 1 ? g.unload() : null;
    if (w.plug > 0 && c >= 1) { w.plug = 0; w.stats.sneezed++; tell('unplug', { p: n.tip.clone(), blown: true }); }
    w.shots.push({ p: n.tip.clone(), v, g: 30, r: (riders ? 2.8 : 0.75 + c * 0.95) * (1 + 0.3 * over), big: c, over, riders, t: 0, until: T0, home: n.locked?.boss && (riders || n.borrowed) ? n.locked : null, borrowed: c >= 1 && n.borrowed ? 1 : 0 }); if (c >= 1) n.borrowed = 0; n.fired = 0; n.last = c; n.kick = 0.5 + c; w.shake = max(w.shake, c * 0.4);
    tell('lob', { p: n.tip.clone(), big: c, over, riders }); if (riders) tell('return', { p: n.tip.clone(), n: riders.length, burst: false });
  }
  /** A full ball leaves with a bang. Stones, nets and bombs that are nearly here do not like that. */
  function parry() {
    const near = w.throws.filter((x) => !x.dead && !x.back && !x.goop && x.p.distanceTo(n.tip) < PARRY); if (!near.length) return;
    for (const x of near) { x.hp = 1; g.swat(x); } tell('parry', { p: n.tip.clone(), n: near.length });
  }
  /** Keep holding and it grows, trembles, and in the end has its own idea. nose.over 0..1 growing, 1..2 trembling. */
  function hold(dt) {
    if (n.charge < 1) { n.charge = min(1, n.charge + dt * (n.borrowed ? 3 : 1) / CHARGE); return; }
    if (n.over === 0) tell('full'); const before = n.over; n.over += dt / (n.over < 1 ? OVER_TIME : SLIP_TIME); if (before < 1 && n.over >= 1) tell('tremble', { p: n.tip.clone() });
    if (n.over < 2) return;
    n.charge = n.over = 0; n.slipped = true; tell('slip', { p: n.tip.clone() }); g.splash(n.tip.clone().setY(0.2), 0.4);
  }
  function burst(s) {
    if (g.house.landed?.(s)) return;
    if (s.borrowed) g.splash(s.p, 1, 'goop', 8, 42); // it knows how this tastes
    if (s.riders) { if (w.combo('fireworks')) for (let i = 0; i < 6; i++) w.shots.push({ p: s.p.clone().setY(1), v: V(Math.cos(i * 1.047) * 13, 15, Math.sin(i * 1.047) * 13), g: 30, r: 1.2, big: 0.5, t: 0, child: true, last: true }); return g.burst(s.p, s.riders, s.over); }
    if (!s.borrowed) g.splash(s.p, s.big, 'goop', (2.4 + s.big * 4.2) * thin(s.p) * (1 + 0.35 * (s.over ?? 0)), 3 + s.big * 8, s.over);
    const again = (big, vx, vz, last = true) => w.shots.push({ p: s.p.clone().setY(max(0.8, s.p.y)), v: V(vx, 12, vz), g: 30, r: 0.75 + big * 0.95, big, t: 0, child: true, last });
    if (s.child) { if (!s.last) again(s.big, s.v.x, s.v.z); return; }
    if (w.has('dumpling')) { const k = max(3, hypot(s.v.x, s.v.z)); again(max(0.15, s.big * 0.6), s.v.x / k * 11, s.v.z / k * 11); }
    if (w.has('popcorn') && s.big >= 1) for (const a of [-1, 0, 1]) again(0.35, 9, a * 9, !w.combo('dumplings'));
  }

  // --- Acid ---
  function spray(on, dt, idle) {
    n.spray = on; n.cool -= dt;
    if (!on) { if (idle) { n.wet = min(1, n.wet + dt * REFILL); if (n.wet > 0.45) n.dry = false; } return; }
    n.wet -= dt * TANK;
    if (n.wet <= 0) { n.wet = 0; n.dry = true; w.stats.dried++; tell('dry'); if (w.has('fizz')) burp(); }
    if (n.cool > 0) return;
    n.cool = 0.055; tell('spray'); const twin = w.has('noodle');
    for (const side of twin ? [-1, 1] : [0]) {
      const v = n.target.clone().sub(n.tip).normalize().multiplyScalar(STREAM); v.x += rnd(-1, 1); v.y += rnd(-1, 1); v.z += rnd(-1, 1) + side * 4.5;
      w.shots.push({ p: n.tip.clone(), v, g: 0, r: twin ? 0.55 : 0.36, big: 0, t: 0, life: ((twin ? REACH - 5 : REACH) - 8) / STREAM });
    }
  }
  function burp() {
    const stereo = w.combo('burps'); tell('burp', { p: n.tip.clone() }); w.shake = 0.8;
    for (const e of [...w.foes]) if (g.here(e) && !g.flies(e) && e.d < BURP * (stereo ? 1.75 : 1)) { g.harm(e, 6, 'fizz'); if (!e.dead) e.d = min(40, e.d + 5); }
    for (const x of w.throws) if (!x.bomb && x.p.x < BURP) x.dead = true;
    n.wet = stereo ? 1 : 0.5; n.dry = false;
  }
  /** A net sits on the nose: no acid, no vacuum, no longshot, until time or a full goop ball helps. */
  function plug(x) { if (w.mercy > 0 || w.plug > 0) return; w.plug = PLUG; w.mercy = 0.8; w.shake = 0.7; n.focus = 0; tell('plug', { by: x.by, p: x.p.clone() }); }

  // --- Vacuum ---
  function letGo(e) { e.pull = 0; e.a = clamp(atan2(e.p.z, e.p.x), -HALF, HALF); e.d = hypot(e.p.x, e.p.z); e.y = max(2, e.p.y); e.s = 'fall'; e.vy = 0; if (e.kind === 'floater') e.kind = 'runner'; }
  function grab(e) { e.late = e.s === 'tell' && e.wind > LATE; if (e.band) g.insult(e); e.ride = e.ball = null; e.pull = 0.01; e.held = 0; e.from = e.p.distanceTo(n.tip) + 1; e.s = 'in'; e.wind = 0; e.sail = false; tell('grab', { foe: e }); }
  function inhale(on, dt) {
    if (on && n.suck === 0) { tell('inhale'); n.breath = 0; } n.suck = clamp(n.suck + (on ? dt * 6 : -dt * 7)); let leaf = null, least = 0.8, room = THROAT + w.rules.throat - w.foes.filter((e) => e.pull > 0).length;
    if (on) { g.breathe(dt); drink(dt); }
    for (const e of on ? [...w.foes].sort((a, b) => a.d - b.d) : w.foes) {
      if (!g.here(e)) continue;
      if (!on) { if (e.pull && w.rules.id !== 'appetite') letGo(e); continue; } // the really hungry never let go
      if (e.pull) continue; const fits = g.house.eats?.(e);
      q.copy(e.p).sub(n.tip); const far = q.length(), along = q.normalize().dot(n.aim);
      if (e.s === 'dive' && e.kind === 'glider' && !fits) { if (far < 26 && along > 0.75 && (e.drag = (e.drag ?? 0) + dt) > DRAG) { tell('tumble', { foe: e, p: e.p.clone() }); g.kill(e, 'vacuum'); } continue; } // wings are made of paper
      if (e.roof > 0 && !fits) { if (far < 26 && along > least) { least = along; leaf = e; } continue; }
      if (!g.edible(e) || e.s === 'under' || e.safe > 0 || (far >= 8 && !(far < PULL + w.rules.reach && along > 0.72))) continue;
      if (e.ward) { e.ward = 0; e.safe = 0.35; tell('ward', { foe: e, on: false }); continue; }
      if (room-- <= 0) break;
      grab(e);
    }
    if (leaf) { leaf.roof = max(0.001, leaf.roof - dt / RIP); leaf.torn = 0.15; if (leaf.roof <= 0.001) g.strip(leaf); }
    if (on && (w.has('mint') || w.rules.sips)) for (const x of w.throws) if (!x.bomb && !x.goop && !x.dead && !x.back) { q.copy(x.p).sub(n.tip); const far = q.length(); if (far < 5 || (far < 13 && q.normalize().dot(n.aim) > 0.6)) { x.dead = true; if (x.net) w.stats.nets++; n.wet = min(1, n.wet + 0.1); tell('sip', { p: x.p.clone() }); if (w.combo('spit') && x.by && !x.by.dead) for (const z of [-3, 0, 3]) w.throws.push({ p: n.tip.clone(), v: V(x.by.p.x, x.by.p.y, x.by.p.z + z).sub(n.tip).normalize().multiplyScalar(40), g: 0, t: 0, hp: 1, r: 1.4, back: true, by: x.by, kind: x.kind }); } }
  }
  /** Goop that is not ours. It tastes of varnish, and the next ball is ready at once. */
  function drink(dt) {
    for (const x of w.throws) {
      if (!x.goop || x.dead) continue; q.copy(x.p).sub(n.tip); const far = q.length(); if (far > PULL || (far > 6 && q.divideScalar(far).dot(n.aim) < 0.6)) continue;
      x.g = 0; x.v.copy(n.tip).sub(x.p).normalize().multiplyScalar(24); x.p.addScaledVector(x.v, dt * 0.2); if (far > 3) continue;
      x.dead = true; n.borrowed = 1; n.wet = 1; n.dry = false; n.gulps.push({ u: 1, kind: 'goop' }); w.stats.borrowed++; g.score({ kind: 'mound', p: x.p }, 'vacuum'); tell('gulp', { goop: true, foe: x.by, p: x.p.clone() });
    }
  }
  /** One frame on the way into the nose. */
  function carry(e, dt) {
    q.copy(n.tip).sub(e.p); const far = q.length(); e.held += dt; e.pull = clamp(1 - far / e.from, 0.01); e.p.addScaledVector(q.normalize(), min(far, dt * (7 + e.held * 30 + 60 / (far + 2))));
    if (far >= 1.8) return;
    e.dead = true; if (e.gold) g.caught(e, 'vacuum'); else if (!g.house.swallow?.(e)) g.swallow(e.kind); n.wet = min(1, n.wet + 0.15); n.kick = max(n.kick, 0.18); w.stats.eaten++; g.score(e, 'vacuum'); tell('gulp', { foe: e }); if (++n.breath % MOUTHFUL === 0) { n.wet = 1; n.dry = false; g.bonus('mouthful', e); } if (e.late) g.bonus('nick', e);
  }

  // --- Drops and balls in the air ---
  /** The great balls, the ones you worked for, bend a little after a boss that walks on. Missing with them would be no fun at all. */
  function follow(s, dt) {
    const left = s.until - s.t; if (left < 0.08) return; const k = min(1, dt * 6);
    s.v.x += ((s.home.p.x - s.p.x) / left - s.v.x) * k; s.v.z += ((s.home.p.z - s.p.z) / left - s.v.z) * k;
  }
  function shots(dt) {
    for (const s of w.shots) {
      if (s.giant) continue; // that one follows its own rules, see twists/boing.js
      s.t += dt; if (!s.big && s.t > s.life) { s.v.multiplyScalar(1 - dt * 3); s.g = 95; }
      if (s.big && !s.child) s.v.z += w.wind.z * dt * 0.9;
      if (s.home && !s.home.dead) follow(s, dt);
      s.v.y -= s.g * dt; s.p.addScaledVector(s.v, dt);
      for (const e of [...w.foes]) {
        if (!g.here(e) || s.dead || e.pull || s.known) continue;
        if (!s.big && e.s === 'under') continue;
        if (e.boss) { meet(s, e); continue; }
        const sail = e.sail && s.p.distanceTo(q.set(e.p.x, e.p.y + 5, e.p.z)) < 2.6 + s.r, body = s.p.distanceTo(e.p) < KIND[e.kind].size + s.r + 0.35;
        if (!sail && !body) continue; s.dead = true;
        if (s.big) burst(s); else if (sail && !body) { if (e.ward) g.harm(e, 1, 'acid'); else { e.s = 'fall'; e.snipped = true; e.vy = -8; e.sail = false; tell('snip', { foe: e }); } } else g.harm(e, sting(e), 'acid');
      }
      for (const x of w.throws) if (!s.dead && !x.dead && !x.back && s.p.distanceTo(x.p) < x.r + s.r + (s.big ? s.big * BROAD : 0)) { if (s.big && !x.goop) x.hp = 1; g.swat(x); if (!s.big) s.dead = true; }
      if (!s.dead && s.p.y < 0.3) { s.dead = true; if (s.big) { s.p.setY(0.2); burst(s); } else tell('drip', { p: s.p.clone() }); }
      if (s.t > 2.6) s.dead = true;
    }
  }
  /** A shot and a boss: its parts first, then the rest of it, which does not mind much. */
  function meet(s, e) {
    const x = e.parts.find((o) => !o.dead && !o.idle && s.p.distanceTo(o.p) < o.r + s.r + 0.2); if (!x && !g.bossBody(e, s.p, s.r)) return;
    s.dead = true; if (s.big) burst(s); else if (x) g.harm(x, 1, 'acid', s.p); else g.harm(e, 0.5, 'acid', s.p);
  }
  // Acid cuts what flies. On the ground small ones hold up their arms and need three drops.
  // Armor hardly notices, unless it stands in goop, in a hole or under a leaf: that is where it comes apart.
  const sting = (e) => (g.flies(e) || e.kind === 'digger' || e.kind === 'piper' ? 1 : g.small(e) ? 0.34 : e.stuck || e.sunk > 0 || e.blind > 0 ? 0.7 : 0.22);

  Object.assign(g, { grab, takeAim, moveNose, release, hold, spray, plug, inhale, carry, shots });
}
