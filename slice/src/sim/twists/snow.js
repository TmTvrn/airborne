// Snowball. A few runners have tripped over each other and are rolling. Everybody small in their way sticks to them, and it does not stop.
// It weaves from side to side, comes closer and gets faster with every new one. Peel it (acid), eat it (vacuum), push it aside (goop), or bowl it apart (Return).
// Or let it grow: a really big one rolls straight over brutes, rams and roofs, and it does not ask on whose side they are. Goop decides where it goes.
//
// w.rules.snow  [{ id, p, v, r, n: how many, a, d, spin: how far it has rolled, stun }]
// foe.ball      the ball somebody sticks to. Their p is on its surface, so the bodies draw it by themselves
import { Quaternion } from 'three';
import { HALF, KIND } from '../../core/config.js';
import { V, abs, atan2, clamp, cos, hypot, max, min, sin, sqrt } from '../../core/math.js';

const STICK = 1.4, CRUSH = 14, DOOR = 9.5; // reach beyond its edge · from this many on it flattens big ones · so close it lands on you
const SIP = 0.3; // seconds between two that are breathed off one ball
const LEAST = 3, GOLDEN = Math.PI * (3 - sqrt(5));
export const RULES = { name: 'Snowball', line: 'They are rolling. Everybody in the way joins in.', how: { goop: 'Pushes the ball', acid: 'Peels one off', return: 'Bowls it apart' } };

export const ACTS = [
  { name: 'Somebody has tripped', list: [
    [1, 'snowball', 6, { a: -0.7 }], [2, 'rush', 7, { a: 0.4, form: 'row', hold: 36, wait: 5 }], [6, 'clear', 4], [7, 'rush', 8, { a: -0.4, form: 'row', hold: 40, wait: 6 }], [8, 'snowball', 8, { a: 0.8 }], [12, 'brute', 2, { a: 0.1, spread: 0.7 }]] },
  { name: 'Skittles', list: [ // a triangle of brutes, and something round
    [0.6, 'brute', 3, { a: 0, spread: 0.6, stop: 32 }], [1.4, 'rush', 8, { a: 0.6, form: 'row', hold: 42, wait: 9 }], [2, 'snowball', 14, { a: -0.8 }], [10, 'packer', 2, { a: 0.4, spread: 0.6 }], [14, 'clear', 6], [15, 'glider', 1, { a: 0 }], [16, 'rush', 10, { a: 0, form: 'row', hold: 42, wait: 6 }], [17, 'snowball', 9, { a: 0.8 }], [19, 'gold', 1], [21, 'roof', 3, { a: -0.3, spread: 1 }]] },
  { name: 'Two of them', list: [ // when they meet, it is one
    [0.6, 'snowball', 10, { a: -0.9 }], [0.8, 'snowball', 10, { a: 0.9 }], [6, 'brute', 3, { a: 0.1, spread: 1.2 }], [11, 'rush', 8, { a: 0, form: 'row' }], [14, 'clear', 7], [15, 'floater', 8, { a: -0.3, spread: 1.2, d: 34, y: 14, gap: 0.5 }], [16, 'rush', 10, { a: -0.5, form: 'row', hold: 40, wait: 7 }], [17, 'snowball', 12, { a: 0.7 }], [21, 'ram', 1, { a: -0.2 }], [22, 'glider', 2, { a: 0, spread: 1.5 }]] },
  { name: 'Avalanche', list: [
    [0.4, 'hush'], [1.2, 'rush', 9, { a: -0.2, form: 'row', hold: 45, wait: 9 }], [2, 'brute', 4, { a: 0, spread: 1.7, stop: 32 }], [3, 'snowball', 20, { a: -0.9 }], [16, 'clear', 9], [21, 'packer', 2, { a: 0, spread: 1.4 }], [21, 'snowball', 13, { a: 0.9 }], [21, 'snowball', 10, { a: -0.9 }], [27, 'roof', 3, { a: 0.1, spread: 1.4 }], [28, 'rush', 12, { a: 0, form: 'row' }], [29, 'snowball', 8, { a: 0.9 }], [32, 'brute', 3, { a: 0, spread: 1.4 }]] },
];

export function make(g) {
  const { w, rnd } = g, { tell } = w, q = V(), axis = V(), step = new Quaternion(); let ids = 0, balls = [];
  const crew = (b) => w.foes.filter((e) => e.ball === b && !e.dead && !e.pull);
  const radius = (n) => 1.5 + 0.85 * sqrt(n);
  /** Somebody comes off, looks up and is dizzy. After a while they will want to join in again. */
  function off(e, b = e.ball, daze = 1.6) {
    e.ball = null; e.a = clamp(atan2(e.p.z, e.p.x) + rnd(-3, 3) / max(e.d, 9), -HALF, HALF); e.d = max(12, hypot(e.p.x, e.p.z) + rnd(-1, 3)); e.y = max(2.4, e.p.y); e.s = 'fall'; e.vy = rnd(4, 9); e.daze = daze; e.apart = w.t + daze + 0.5; tell('peel', { foe: e, p: e.p.clone() });
  }
  function break_(b, daze = 2.4) { b.dead = true; for (const e of crew(b)) { off(e, b, daze); e.d = max(e.d, 15); } tell('thaw', { p: b.p.clone(), n: b.n }); w.shake = max(w.shake, 0.7); }
  function shed(b, n) { for (const e of crew(b).slice(-n)) off(e, b); }
  function start(n, o) {
    const b = { id: ++ids, a: clamp(o.a ?? rnd(-0.8, 0.8), -0.95, 0.95), d: o.d ?? 52, n, r: radius(n), p: V(), v: V(), spin: 0, side: (o.a ?? 0) > 0 ? -1 : 1, push: V(), turn: new Quaternion(), stun: 0, dead: false };
    b.p.set(cos(b.a) * b.d, b.r, sin(b.a) * b.d); balls.push(b); let made = 0;
    for (let i = 0; i < max(4, Math.round(n * g.mode.crowd)); i++) { const e = g.spawn('runner', { a: b.a, d: b.d }); if (!e) break; e.ball = b; made++; } b.n = made; tell('snowball', { state: 'in', p: b.p.clone(), n: made });
  }
  function roll(b, dt) {
    const list = crew(b); b.n = list.length; w.stats.peak = max(w.stats.peak, b.n); if (b.n < LEAST) return break_(b);
    b.r += (radius(b.n) - b.r) * min(1, dt * 5); b.stun = max(0, b.stun - dt); const go = dt * g.mode.speed * (b.stun > 0 ? 0.15 : 1), fast = 8 + b.n * 0.3;
    if (b.a * b.side > 0.72) b.side = -b.side;
    const side = b.side * fast * go, ahead = (2.1 + b.n * 0.03) * go, old = b.p.clone(); b.a += side / b.d; b.d -= ahead;
    b.p.set(cos(b.a) * b.d, b.r, sin(b.a) * b.d).addScaledVector(b.push, dt); b.push.multiplyScalar(max(0, 1 - dt * 2.2));
    b.a = clamp(atan2(b.p.z, b.p.x), -HALF, HALF); b.d = min(54, hypot(b.p.x, b.p.z)); b.p.set(cos(b.a) * b.d, b.r, sin(b.a) * b.d);
    q.copy(b.p).sub(old); const way = hypot(q.x, q.z); if (dt > 0) b.v.copy(q).setY(0).divideScalar(dt); if (way > 1e-4) { axis.set(q.z / way, 0, -q.x / way); b.spin += way / b.r; b.turn.premultiply(step.setFromAxisAngle(axis, way / b.r)); }
    for (const e of w.foes) {
      if (e.ball || !g.here(e) || e.boss || e.pull || e.gold || e.s === 'under') continue; const far = hypot(e.p.x - b.p.x, e.p.z - b.p.z), size = KIND[e.kind].size;
      if (g.small(e)) { if (far < b.r + STICK && e.p.y < b.r * 2 && !(e.apart > w.t)) { e.ball = b; e.squad = null; e.sail = false; e.ride = null; if (e.kind === 'floater') e.kind = 'runner'; e.wind = 0; tell('stick', { foe: e, n: b.n + 1, p: e.p.clone() }); } }
      else if (!g.flies(e) && far < b.r + size * 0.6 && !(e.rolled > w.t)) {
        e.rolled = w.t + 1.5; g.mishap('crash', 'runner', e);
        if (b.n >= CRUSH) { g.harm(e, 7 + b.n * 0.5, 'mishap'); if (e.dead) w.stats.feat++; b.stun = 0.25; if (b.n > CRUSH + 4) shed(b, 2); w.stop = max(w.stop, 0.05); } else { b.side = -b.side; b.push.copy(b.p).sub(e.p).setY(0).normalize().multiplyScalar(9); }
      }
    }
    for (const o of balls) if (o !== b && !o.dead && !b.dead && o.n <= b.n && o.p.distanceTo(b.p) < o.r + b.r) { for (const e of crew(o)) e.ball = b; o.dead = true; w.shake = 1; tell('snowball', { state: 'merge', p: b.p.clone(), n: b.n + o.n }); }
    if (b.d - b.r * 0.5 > DOOR) return;
    g.hurtYou(b.p, { kind: 'runner', ball: true }); break_(b, 1.8);
  }
  return {
    open() { balls = balls.filter((b) => !b.dead); },
    call(what, n, o) { if (what !== 'snowball') return false; start(n, o); return true; },
    busy: () => balls.length > 0,
    step(dt) { for (const b of balls) if (!b.dead) roll(b, dt); balls = balls.filter((b) => !b.dead); w.rules.snow = balls; },
    /** Everybody has a place on the ball, evenly spread, and goes round with it. */
    live(e) {
      const b = e.ball; if (!b) return false; if (b.dead) { off(e, b); return false; }
      const list = crew(b), i = list.indexOf(e), y = 1 - 2 * (i + 0.5) / list.length, k = sqrt(max(0, 1 - y * y)); q.set(cos(i * GOLDEN) * k, y, sin(i * GOLDEN) * k); q.applyQuaternion(b.turn);
      e.p.copy(b.p).addScaledVector(q, max(0.8, b.r - 1)); e.p.y = max(1.4, e.p.y); e.a = atan2(e.p.z, e.p.x); e.d = hypot(e.p.x, e.p.z); e.y = e.p.y; e.s = 'in'; e.wind = 0; e.daze = 0; return true;
    },
    /** They hold on to each other. One comes off at a time. */
    eats(e) { const b = e.ball; if (!b) return undefined; if (b.sip > w.t) return false; b.sip = w.t + SIP; return undefined; },
    harm(e, n, by) {
      if (!e.ball) return undefined; const b = e.ball;
      if (by === 'goop' || by === 'mishap') return true; // the ball as a whole has felt it already
      if (by === 'acid') { e.flash = 1; if ((e.hp -= n) <= 0) { e.hp = 1; off(e); g.score(e, 'acid'); } return true; }
      if (by === 'snipe' || by === 'return') shed(b, by === 'return' ? 3 : 4); e.ball = null; return undefined;
    },
    splash(p, r, c, by) {
      for (const b of balls) {
        if (b.dead || b.p.distanceTo(q.copy(p)) > r + b.r + 1.5) continue; const push = q.copy(b.p).sub(p).setY(0); if (push.length() < 0.5) push.set(1, 0, 0); push.normalize();
        b.push.copy(push.multiplyScalar(9 + 15 * c)).x += 5 * c; if (Math.abs(b.push.z) > 4) b.side = Math.sign(b.push.z * cos(b.a)); b.stun = 0.5;
        if (by === 'return') { shed(b, 12); b.stun = 2.4; } else if (c > 0.5 && !(b.shaken > w.t)) { b.shaken = w.t + 1; shed(b, 3); } tell('shove', { p: b.p.clone(), n: b.n });
      }
      return false;
    },
  };
}
