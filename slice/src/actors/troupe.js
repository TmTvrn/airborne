// Everybody on stage who is not the intruder: foes, the ones on their way home after a
// splash, and the passengers of a Return. Bodies come from a wardrobe and go back into it.
import { enter } from './boss/entrance.js';
import * as T from 'three';
import { V, clamp, sin } from '../core/math.js';
import { makeActor, ACTORS } from './index.js';
import { grown } from './distance.js';
import { follow, remember } from './farewell.js';
import { about } from './about.js';
import { makeStruck } from './struck.js';
import { makeAntics } from './antics.js';

const HOMEWARD = 12, HEAVY = 4, SPARE = 10; // on their way home at once · big ones among them · kept per kind
const CROWD = 24; // from here on it is a crowd, see calm
const WRECK = 5.5; // seconds a beaten boss stays to be looked at, longer when it was the last thing to beat
const DULL = new T.Color('#6d5f80'), SOOT = new T.Color('#1d1822'), LEAF_FLIGHT = 0.42, NIGHT = new T.Color('#423e8a'), LAMP = new T.Color(1.9, 2.5, 1.15); // what is left of a color out there, and what goop light makes of it

export function makeTroupe({ scene, renderer }) {
  const bodies = new Map(), wardrobe = new Map(), parting = new Map(), home = [], leaves = [], wrecks = [], riders = new Map(), antics = makeAntics();
  let picture = 0;
  const at = V(), turn = new T.Quaternion(), axis = V(0.4, 0.2, 1).normalize();

  function take(kind, foe) {
    const body = wardrobe.get(kind)?.pop() ?? makeActor({ scene, renderer, kind, foe, size: 1024 });
    body.kind = kind;
    body.worn = !!foe;
    body.full ??= body.root.scale.x;
    body.struck ??= makeStruck(body.root);
    body.root.scale.setScalar(body.full);
    body.root.rotation.set(0, 0, 0);
    scene.add(body.root);
    return body;
  }
  function give(body) {
    scene.remove(body.root);
    dye(body, 0); body.struck.rest();
    const rack = wardrobe.get(body.kind) ?? [];
    wardrobe.set(body.kind, rack);
    // Stand-ins grow parts as they need them and bosses remember every scar, so both are worn once.
    if (rack.length < SPARE && ACTORS[body.kind] && !(body.worn && about(body.kind).boss)) rack.push(body);
    else body.dispose?.();
  }
  // Out of the game also means out of the light: no color of a farewell competes with a threat.
  function dye(body, amount, into = DULL) {
    if (!body.paints) {
      if (!amount) return;
      const found = new Set();
      body.root.traverse((o) => o.material && found.add(o.material));
      body.paints = [...found].map((m) => ({ m, color: m.color.clone() }));
    }
    for (const { m, color } of body.paints) m.color.copy(color).multiply(tint.setRGB(1, 1, 1).lerp(into, amount));
  }
  const tint = new T.Color(), shine = new T.Color();

  function sendHome(body, foe, by, from) {
    body.struck.hit(foe, from);
    const heavy = about(foe.kind).size > 2.2;
    if (home.length >= HOMEWARD) give(home.shift().body);
    if (heavy && home.filter((f) => f.heavy).length >= HEAVY) {
      const i = home.findIndex((f) => f.heavy);
      give(home.splice(i, 1)[0].body);
    }
    home.push(Object.assign(remember(foe, by), { body, heavy }));
  }
  function on(e) {
    antics.on(e);
    if (e.type === 'start') {
      for (const list of [bodies, riders]) { for (const body of list.values()) give(body); list.clear(); }
      for (const list of [home, leaves, wrecks]) for (const f of list.splice(0)) give(f.body);
      parting.clear();
    }
    if (e.type === 'gone' || e.type === 'strip' || e.type === 'bossDown') { if (e.foe) parting.set(e.foe.id, e); }
  }

  // In a crowd the ones who only walk move their limbs in every second picture, half of them each time. They hold every pose for five
  // pictures anyway. Whoever is a danger, is hit, plays a gag or stands close is always up to date, and everybody walks on smoothly.
  const calm = (e) => !e.boss && e.t > 1 && e.d > 20 && e.s === 'in' && !(e.flash > 0 || e.daze > 0 || e.pull > 0 || e.panic > 0 || e.wind > 0) && !antics.now.get(e.id)?.what;
  function foes(w, time, dt) {
    const crowded = w.foes.length > CROWD; picture++;
    const seen = new Set(); antics.plan(w, time);
    for (const e of w.foes) {
      if (e.t < 0 || e.dead) continue; // the rules keep the dead around while the hit freezes
      seen.add(e.id);
      let b = bodies.get(e.id);
      if (!b) bodies.set(e.id, b = take(e.kind, e));
      b.root.position.copy(e.p);
      const grow = e.boss ? 1 : e.cake ? 0.86 : grown(e);
      b.root.position.y += 2 * (grow - 1); // the soles stay where they are
      if (e.pull) {
        b.root.rotation.set(time * 5, e.yaw, time * 7);
        b.root.scale.setScalar(b.full * clamp(1.15 - e.pull, 0.3));
      } else {
        b.root.rotation.set(0, e.yaw, e.s === 'fall' ? time * 9 : 0);
        b.root.scale.setScalar(b.full * grow);
      }
      if (e.sunk > 0 && b.root.position.y < 2) b.root.position.y -= 0.32 * about(e.kind).size * clamp((2 - e.p.y) / 3.4); // up to the belly, the rules only say that it is stuck
      if (w.rules?.dark > 0) { dye(b, w.rules.dark, shine.copy(NIGHT).lerp(LAMP, clamp((e.lit ?? 0) * 1.4 - 0.2))); b.dim = true; } else if (b.dim) { dye(b, 0); b.dim = false; }
      b.owed = (b.owed ?? 0) + dt;
      if (!(crowded && calm(e) && (e.id + picture) % 2)) { b.pose(antics.seen(e), time); b.tick(b.owed, e); b.owed = 0; antics.play(e, b, time); }
      b.struck.watch(e, w.nose.tip); b.struck.apply(dt);
      enter(b.root, e);
    }
    for (const [id, b] of bodies) {
      if (seen.has(id)) continue;
      const bye = parting.get(id);
      bodies.delete(id);
      antics.forget(id);
      // A glider that crashed into the nose, or anybody that close, would only be in the way.
      if (bye?.type === 'strip') leaves.push({ body: b, from: bye.foe.p.clone(), foe: { ...bye.foe, roof: 0.4, leafOnly: true, flash: 0 }, age: 0 });
      else if (bye?.foe.boss) fell(b, bye.foe);
      else if (bye && bye.by !== 'crash' && bye.foe.p.x > 6) sendHome(b, bye.foe, bye.by, w.nose.tip);
      else give(b);
    }
    parting.clear();
  }
  function farewells(time, dt) {
    for (let i = home.length - 1; i >= 0; i--) {
      const f = home[i];
      if (!follow(f, dt, f.body.root, f.body.full)) { give(f.body); home.splice(i, 1); continue; }
      if (f.soot) dye(f.body, 0.9 - 0.3 * clamp(f.age - 1), SOOT); else dye(f.body, clamp(f.age * 6) * 0.86);
      f.body.pose(f.ghost, time);
      f.body.tick(dt, f.ghost); f.body.struck.apply(dt);
    }
  }
  // A boss does not run home. It takes three seconds to fall apart, and `down` tells its body how far along it is.
  function fell(body, foe) {
    const parts = foe.parts?.map((x) => ({ ...x, p: x.p?.clone(), open: 0 })) ?? [];
    wrecks.push({ body, ghost: { ...foe, p: foe.p.clone(), v: foe.v.clone().set(0, 0, 0), parts, s: 'in', wind: 0, flash: 0, pull: 0, ward: 0, timer: 1, dead: false, down: 0 } });
  }
  function collapse(w, time, dt) {
    for (let i = wrecks.length - 1; i >= 0; i--) {
      const { body, ghost } = wrecks[i];
      ghost.down += dt;
      const over = w.state === 'won' ? 0 : clamp((ghost.down - WRECK) / 0.6);
      if (over >= 1) { give(body); wrecks.splice(i, 1); continue; }
      body.root.position.copy(ghost.p);
      body.root.rotation.set(0, ghost.yaw, 0);
      body.root.scale.setScalar(body.full * (1 - over));
      body.pose(ghost, time);
      body.tick(dt, ghost);
    }
  }
  // A leaf that lost its four pairs of hands goes straight up the nose.
  function flutter(w, time, dt) {
    for (let i = leaves.length - 1; i >= 0; i--) {
      const l = leaves[i], u = (l.age += dt) / LEAF_FLIGHT;
      if (u >= 1) { give(l.body); leaves.splice(i, 1); continue; }
      const { root, full } = l.body;
      root.position.lerpVectors(l.from, w.nose.tip, u * u);
      root.position.y += 5 * sin(Math.PI * u);
      root.rotation.set(u * 9, l.foe.yaw, -u * 7);
      root.scale.setScalar(full * (1 - 0.75 * u * u));
      l.body.pose(l.foe, time);
    }
  }
  // Curled up inside the ball while it flies, then bowling across the clearing on their own.
  function passengers(w, time, dt) {
    const seen = new Set();
    function ride(id, kind, p, spin, size) {
      const as = kind === 'floater' ? 'runner' : kind;
      seen.add(id);
      let b = riders.get(id);
      if (b && b.kind !== as) { give(b); b = null; }
      if (!b) riders.set(id, b = take(as, null));
      const e = b.ghost ??= { kind: as, p: V(), v: V(), d: 20, a: 0, yaw: 0, seed: id.length, s: 'fall', wind: 0, flash: 0, pull: 0.5, vy: 0, up: 1, roof: 0, timer: 1 };
      e.t = w.t;
      b.root.position.copy(p);
      b.root.quaternion.copy(turn.setFromAxisAngle(axis, spin));
      b.root.scale.setScalar(b.full * size);
      b.pose(e, time);
      b.tick(dt, e);
    }
    w.shots.forEach((s, k) => s.riders?.forEach((kind, i) => {
      const a = i * 2.4 + w.t * 9, y = 1 - (i + 0.5) * 2 / s.riders.length, r = s.r * 0.72;
      ride(`ball${k}:${i}`, kind, at.set(Math.cos(a) * Math.sqrt(1 - y * y) * r, y * r, Math.sin(a) * Math.sqrt(1 - y * y) * r).add(s.p), w.t * 8 + i, 0.62);
    }));
    for (const x of w.passengers ?? []) if (!x.dead) ride('out' + x.id, x.kind, x.p, x.t * (x.spin ?? 8), 1);
    for (const [id, b] of riders) if (!seen.has(id)) { give(b); riders.delete(id); }
  }

  return {
    bodies, home, wrecks, on,
    /** Puts one body of a kind into the wardrobe, so nobody has to be sewn while the game runs. */
    sew(kind) { give(take(kind, null)); },
    /** For a scene: a body from the wardrobe, and back into it. It comes back as it went. */
    lend: (kind) => take(kind, null), back(body) { body.root.rotation.order = 'XYZ'; give(body); },
    /** Lets the graphics card see the whole cast once, shadows included. The first one on stage should not cost a frame. */
    parade(camera) {
      const cast = [...wardrobe.values()].map((rack) => rack[0]?.root).filter(Boolean);
      for (const root of cast) { root.position.set(30, 2, 0); scene.add(root); }
      renderer.render(scene, camera);
      for (const root of cast) scene.remove(root);
    },
    draw(w, time, dt) { foes(w, time, dt); farewells(time, dt); collapse(w, time, dt); flutter(w, time, dt); passengers(w, time, dt); },
  };
}
