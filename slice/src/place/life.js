// Life goes on, even with you in the middle of it. Small stories run along the edge while nobody is fighting, a vendor walks
// the lower gallery all evening, and after a gust the washing comes down on somebody.
//
// None of this may ever look like a threat: dull coats, no shine, never closer than the far third of the clearing except beside
// the cone, and at the first real trouble everybody runs. Runs on twos, like all puppets.
import { PI, V, abs, atan2, clamp, cos, hypot, makeRandom, max, min, sin } from '../core/math.js';
import { FOLK, makeFolk } from './folk.js';
import { STORIES, dare, scenery, sweep } from './stories.js';

const LOUD = 6, SETTLED = 0.9, PAUSE = 2.5; // foes at once that make them run · quiet seconds before they dare again · between two stories
const VENDOR = FOLK - 1, RUN = 15;

export function makeLife(scene, seats, breeze) {
  const folk = makeFolk(scene), { people } = folk, rnd = makeRandom(63), kept = new Map(), stains = [], falling = [];
  let id = 'glade', now = null, last = -1, quiet = 0, pause = 1, chapter = 0, turn = 0, act = 0, blew = false;
  // The lower gallery, from left to right: where the vendor walks. And the seats close enough to see a sock on a head.
  const path = seats.filter((p) => { const r = hypot(p.x, p.z); return r > 66 && r < 75 && p.y < 11.5; }).sort((a, b) => atan2(a.z, a.x) - atan2(b.z, b.x));
  const near = seats.filter((p) => hypot(p.x + 18, p.y - 24, p.z - 16) < 62 && p.y > 4), vendor = { at: path.length * 0.3, way: 1, stop: 0 };

  const at = (a, d, y = 0) => V(cos(a) * d, y, sin(a) * d);
  const s = {
    folk, rnd, at,
    who(i, a, d) { const f = people[i]; Object.assign(f, { on: true, blind: false, lean: 0, roll: 0, up: 0, squash: 0, run: 0, fleeing: false }); f.arms[0] = f.arms[1] = 0; f.p.copy(at(a, d)); return f; },
    look(f, p) { f.yaw = atan2(p.x - f.p.x, p.z - f.p.z); }, face(f) { f.yaw = atan2(-f.p.x, -f.p.z); },
    toward(f, x, z, speed, dt) {
      const dx = x - f.p.x, dz = z - f.p.z, far = hypot(dx, dz), go = min(far, speed * dt); if (far < 0.05) { f.run = 0; return true; }
      f.p.x += dx / far * go; f.p.z += dz / far * go; f.yaw = atan2(dx, dz); f.step += go * 1.9 / f.size; f.run = min(0.95, 0.35 + speed * 0.05); return far <= go + 0.05;
    },
    // Along the ring first, so that nobody takes the short way through the middle.
    *go(f, a, d, speed, also) {
      for (let dt = yield; ; dt = yield) {
        const a0 = atan2(f.p.z, f.p.x), d0 = hypot(f.p.x, f.p.z), step = clamp(a - a0, -6 / d0, 6 / d0), left = abs(a - a0), p = at(a0 + step, d0 + (d - d0) * (left > 6 / d0 ? 0.35 : 1));
        const there = s.toward(f, p.x, p.z, speed, dt); also?.(dt); if (there && left < 6 / d0) { f.run = 0; return; }
      }
    },
    *wait(seconds, pose) { for (let t = 0, dt = yield; t < seconds; t += dt, dt = yield) pose?.(t, t / seconds, dt); },
    keep(name, draw) { kept.set(name, draw); },
  };

  /** Is anything going on that needs eyes? */
  function loud(w) {
    if (w.state !== 'play') return w.state === 'lost';
    let n = 0; for (const e of w.foes ?? []) if (!e.dead && e.t >= 0) { n += e.boss ? 9 : 1; if (e.s === 'tell' || e.s === 'dive') n += 3; }
    return n >= LOUD || w.passengers.length > 0 || (w.belly?.ready && w.nose?.charge > 0.2);
  }
  function scatter() { now = null; for (const f of people) if (f.on && f.i !== VENDOR) f.fleeing = true; }
  function flee(dt) {
    for (const f of people) if (f.on && f.fleeing) {
      const a = atan2(f.p.z, f.p.x), side = abs(a) > 0.9, out = at(side ? a : a + Math.sign(a || 1) * 0.05, 66);
      f.blind = false; f.lean = 0.25; f.up = f.roll = f.squash = 0; f.arms[0] = f.arms[1] = 2.8 + 0.3 * sin(f.step);
      s.toward(f, out.x, out.z, RUN, dt); if (hypot(f.p.x, f.p.z) > (side ? 52 : 63)) f.on = f.fleeing = false;
    }
  }
  function direct(w, dt) {
    if (loud(w)) { quiet = 0; if (now) scatter(); return; }
    quiet += dt; if (now) { if (now.next(dt).done) { now = null; pause = PAUSE; for (const f of people) if (f.i !== VENDOR) f.on = false; } return; }
    if (quiet < SETTLED || (pause -= dt) > 0 || people.some((f) => f.fleeing) || w.state === 'won') return;
    // The story of the place first, one chapter an act. Then whatever there is to do.
    const list = STORIES[id];
    if (chapter <= min(act, list.length - 1)) now = list[chapter++](s); else if (stains.length && turn++ % 2 === 0) now = sweep(s, stains); else now = dare(s);
    now.next();
  }
  function sell(t, dt) {
    const f = people[VENDOR]; if (path.length < 2) return; f.on = true;
    if ((vendor.stop -= dt) < 0) { vendor.at += vendor.way * dt * 1.5; if (vendor.at < 1 || vendor.at > path.length - 3) { vendor.way *= -1; vendor.at = clamp(vendor.at, 1, path.length - 3); } if (rnd() < dt * 0.22) vendor.stop = 2.4; f.step += dt * 8; f.run = 0.5; } else f.run = 0;
    const i = Math.floor(vendor.at), u = vendor.at - i, a = path[i], b = path[i + 1]; f.p.copy(a).lerp(b, u); f.p.x -= 1.5; f.p.y -= 0.3; breeze.ride(f.p, f.p);
    f.yaw = vendor.stop > 0 ? atan2(f.p.x, f.p.z) : atan2((b.x - a.x) * vendor.way, (b.z - a.z) * vendor.way);
    f.arms[0] = f.arms[1] = vendor.stop > 0 ? 2.5 + 0.2 * sin(t * 7) : 2.8; folk.hold(f, 'tray', [0, vendor.stop > 0 ? 1.8 : 2.15, vendor.stop > 0 ? 0.6 : 0.1], [0, 0, 0.06 * sin(f.step)], 1.2);
  }
  // Down it comes, over the ears, and after a while somebody finds out where the light went.
  function washing(w, dt) {
    if (id === 'storm') { const blows = (w.gust ?? 0) > 0.9; if (blew && !blows) for (let i = 0; i < 3; i++) falling.push({ seat: near[Math.floor(rnd(near.length))], t: -0.6 * i, what: i % 2 ? 'sock' : 'sheet', yaw: rnd(6) }); blew = blows; }
    for (let i = falling.length - 1; i >= 0; i--) {
      const x = falling[i]; x.t += dt; if (x.t < 0) continue; if (x.t > 8 || !x.seat) { falling.splice(i, 1); continue; }
      const down = clamp(x.t / 1.5), off = max(0, x.t - 6.6), p = x.seat.clone(); breeze.ride(p, p); const drift = (1 - down) * 4 * sin(x.t * 3);
      p.y += (x.what === 'sock' ? 1.15 : -0.35) + 14 * (1 - down) + (off ? 9 * off - 8 * off * off : 0.12 * sin(x.t * 11) * (down === 1 ? 1 : 0)); p.z += drift + off * 5;
      folk.lay(x.what, p, x.yaw + 0.3 * drift, x.what === 'sock' ? 0.8 : 0.72, x.what === 'sock' ? PI / 2.4 : 0, 0.15 * drift + off * 3);
    }
  }
  return {
    mesh: folk.mesh,
    get busy() { return !!now; }, stains,
    enter(place, coats) { id = place; folk.dress(coats); clear(0); },
    on(e, w) {
      if (e.type === 'start') clear(w.act ?? 0);
      if (e.type === 'act') act = e.act ?? w.act;
      if (e.type === 'checkpoint' || e.type === 'breath') pause = 0;
      if (e.type !== 'splash') return;
      const d = hypot(e.p.x, e.p.z); // what goop leaves on the floor when it has dried
      if (e.p.y < 1.2 && d > 36 && d < 54) { stains.push({ p: V(e.p.x, 0.06, e.p.z), a: atan2(e.p.z, e.p.x), d, r: (e.r ?? 3) * 0.42, left: 1, age: 0 }); if (stains.length > 6) stains.shift(); }
      for (const f of people) if (now && f.on && f.i !== VENDOR && f.p.distanceTo(e.p) < (e.r ?? 3) + 5) { scatter(); break; }
    },
    tick(w, t) {
      if (t === last) return;
      const dt = t < last ? 0 : min(0.17, t - last); last = t; folk.begin();
      for (const draw of kept.values()) draw();
      // It dries slowly, after the goop itself is gone.
      for (const x of stains) { x.age += dt; const r = x.r * clamp((x.age - 5) / 2) * x.left; if (r > 0.05) folk.lay('stain', x.p, x.a * 9, [r, 1, r]); }
      direct(w, dt); flee(dt); sell(t, dt); washing(w, dt); folk.end();
    },
  };
  function clear(from) {
    now = null; act = chapter = from; pause = 1; quiet = 0; turn = 0; blew = false; stains.length = falling.length = 0; kept.clear();
    for (const f of people) f.on = f.fleeing = false; scenery(id, from, s);
  }
}
