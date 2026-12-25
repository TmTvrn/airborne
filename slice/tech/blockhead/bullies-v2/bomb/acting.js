// How the bomb moves. The beats and timing are the original's (game/src/actors/bullies/bomb.js); the weight is new.
// `aim()` turns a state into a list of plain numbers, `apply()` turns numbers and springs into joints, `tick()` lets the springs run.
// So pose() works for any time on its own, and what hangs loose (lid, fuse, star, key, plates) only adds to it.
import * as T from 'three';
import { ease, clamp01, hop } from '../../../game/src/core/math.js';
import { PI, sin, cos, max, min, abs, sides, beat, pulse, knock, now, span } from '../../../game/src/actors/kit/curves.js';
import { air, gloat } from '../../../game/src/actors/kit/acts.js';
import { feel } from '../../../game/src/actors/kit/feel.js';
import { SCALE } from '../rig.js';
import { HULL, HIP, MID, ANKLE, LEG, PETALS, SOLE, SOLIDS } from './model.js';
const { exp, floor, round, hypot, atan2 } = Math, U = 1 / SCALE, NONE = Object.freeze({}), V = () => new T.Vector3(), mix = (a, b, k) => a + (b - a) * k;
const KEEL = -1.81, STRIDE = 14 / (2 * PI), STAND = 0.56, WALK = 2.6 * U, HURRY = 3.4 * U, REACH = 1.8;
const UNDER = (([w, back, mid, tip]) => [[-w, back], [w, back], [w, mid], [-w, mid], [w * 0.82, tip], [-w * 0.82, tip]])(SOLE).map(([x, z]) => new T.Vector3(x, 0, z)), BALLS = HULL.map((p) => p.clone().setY(p.y - MID));
const BUMPS = [[0.48, 1.21, -0.54], [0.48, 1.21, 0.42], [0.57, 0.86, -0.65], [0.57, 0.86, 0.51], [0.72, 0.48, -0.73], [0.72, 0.48, 1.09], [0.59, 0.48, 1.33], [0.725, 0.05, -0.75], [0.73, 0.05, 1.12], [0.6, 0.05, 1.38], [0.65, 0.67, 0.8], [0.6, 0.86, 0], [0.48, 1.21, 0]].flatMap(([x, y, z]) => [new T.Vector3(x, y, z), new T.Vector3(-x, y, z)]);
// One loose thing: how far it is behind where the pose wants it. `lag` = how much of a sudden move it misses.
const spring = (w, damp, lag, limit) => ({ x: 0, v: 0, w, damp, lag, limit, was: null });
function run(s, dt, want, push = 0) {
  if (s.was !== null) s.x -= (want - s.was) * s.lag;
  s.was = want;
  for (let left = dt; left > 1e-6; left -= 1 / 240) { const h = min(left, 1 / 240); s.v += (push - s.w * s.w * s.x - 2 * s.damp * s.w * s.v) * h; s.x += s.v * h; }
  if (abs(s.x) > s.limit) { s.x = max(-s.limit, min(s.limit, s.x)); s.v *= 0.4; }
}

export function makeActing(me) {
  const J = me.joints, L = me.lights, live = (me.live = { burn: 0, dizzy: 0, lid: 0, seam: 0, open: 0 }), F0 = { mood: 'idle', look: 0, up: 0, brow: 0, glow: 0 };
  me.tip = J.star; // the fuse burns here
  const fresh = () => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, size: 1, sit: 0, hop: 0, spin: 0, ax: 1, az: 0, lid: 0, open: 0, heat: 0, star: 1, droop: 0, shake: 0, off: 0,
    x0: 0, y0: 0, z0: 0, p0: 0, w0: 0, r0: 0, x1: 0, y1: 0, z1: 0, p1: 0, w1: 0, r1: 0 });
  let P = fresh(), from = null, start = -9, wasK = '', wasT = -9, S = { time: 0, phase: 'idle', p: 0 }, speed = null, turnKey = 0, clicks = 0, starAt = 0, winks = 0, lastTick = 0, wasSit = 0, wasOff = 0;
  const G = { rx: spring(9, 0.2, 0.35, 0.3), rz: spring(9, 0.2, 0.35, 0.3), y: spring(17, 0.3, 0.25, 0.12), lid: spring(24, 0.16, 0.7, 0.8), star: spring(20, 0.16, 0.6, 0.5), roll: spring(12, 0.12, 0, 0.9), key: spring(46, 0.2, 1, 0.6), open: spring(38, 0.12, 0.5, 0.5), coil: spring(30, 0.06, 0.8, 0.5) },
    fx = Array.from({ length: 5 }, (_, i) => spring(21 - i * 2.2, 0.13, 0, 0.34)), fz = fx.map((_, i) => spring(20 - i * 2.2, 0.13, 0, 0.34)), rattle = PETALS.map((_, i) => spring(60 + ((i * 17) % 23), 0.09, 0, 0.35));

  // ---- one boot: beside where it stands, how high its lowest point is, how it is turned
  const put = (i, z, y = 0, pitch = 0, x = 0, yaw = 0, roll = 0) => { P['x' + i] = x; P['y' + i] = max(0, y); P['z' + i] = z; P['p' + i] = pitch; P['w' + i] = yaw; P['r' + i] = roll; };
  // He walks: while a sole stands, it goes back exactly as fast as he goes forward.
  function walk(t, m, lit) {
    if (m < 0.01) return;
    const v = speed ?? m * (lit ? HURRY : WALK), a = min(1.02, (v * STAND) / STRIDE / 2), up = min(1, m * 1.4);
    for (let i = 0; i < 2; i++) {
      const u = (((t * STRIDE + i / 2) % 1) + 1) % 1;
      if (u < STAND) put(i, a * (1 - (2 * u) / STAND));
      else { const s = (u - STAND) / (1 - STAND); put(i, -a * cos(PI * s), 0.32 * up * sin(PI * s), 0.42 * up * sin(2 * PI * s)); }
    }
    const q = (t * STRIDE - STAND / 2) * 2 * PI; // the first boot stands in the middle of its step at q = 0
    P.x = sides[0] * 0.17 * up * cos(q); P.rz += -sides[0] * 0.12 * up * cos(q - 0.35); P.ry += 0.09 * up * sin(q); P.y += 0.05 * up + 0.10 * up * abs(cos(q)); P.rx += (lit ? 0.13 : 0.07) * up + 0.03 * up * cos(2 * q);
  }

  function aim({ time: t = 0, phase: k = 'idle', p = 0, move: m = 0, flash = 0, mode = '', yaw = 0, reduce = false, extra = NONE }) {
    P = fresh(); extra = extra ?? NONE;
    const F = { ...F0 }, calm = reduce ? 0.35 : 1, held = k === 'held', wind = k === 'wind', tick = held ? 3 * clamp01(extra.fuse ?? 0) : wind ? p * 3 : 0, blink = wind || held ? pulse(tick % 1, 0.137, 0.235) : 0;
    const lit = wind || held || k === 'strike' || k === 'thrown', last = wind ? ease((p - 0.882) / 0.118) : 0;
    // Standing about: he breathes, and his weight goes from boot to boot.
    P.y = (0.02 + 0.02 * sin(4.2 * t)) * calm; P.rx = -0.05; P.rz = 0.045 * sin(3.52 * t) * calm; P.x = -0.06 * sin(3.52 * t) * calm;
    P.w0 = -0.13; P.w1 = 0.13;
    walk(t, m, wind);
    F.mood = tick > 2 ? 'shock' : tick > 1 ? 'grit' : tick > 0.15 ? 'angry' : 'idle';
    if (lit) {
      // Every tick of the wick swells him, lifts him on his legs and knocks at the lid.
      P.size += 0.045 * blink + 0.02 * tick + 0.07 * last; P.y += 0.42 * blink + 0.09 * tick; P.rx += 0.07 * blink; P.rz += (0.05 * tick * sin(29 * tick) * tick * calm) / 3;
      P.lid = 0.055 * tick + 0.36 * blink + 0.3 * last; P.open = 0.10 * blink + 0.05 * tick + last; P.star = 1 + 0.42 * blink + 0.1 * tick + 0.3 * last;
      P.heat = 0.10 * tick + 0.5 * blink + 1.1 * last; P.shake = 0.12 * tick + 0.8 * last; P.droop = -0.35 * blink; F.brow = tick > 2 ? 0.7 : -0.5; F.glow = min(1, 0.14 * tick + 0.4 * blink + 0.5 * last);
    }
    if (wind && tick > 1.78) desert(t, tick, yaw, last, F, calm);
    const f = feel(t, k, p, { extra, reduce, yaw }, 12);
    if (f.mood && k !== 'thrown' && !held) emote(t, k, p, f, F, calm);
    if (held) dangle(t, tick);
    else if (k === 'thrown') { P.spin = (reduce ? 0.2 : 2.2) * 2 * PI * p + 0.5; for (let i = 0; i < 2; i++) { const s = sin(t * 31 + i * PI); put(i, 0.6 * s, 0.25, -0.9 * s, sides[i] * 0.45); } P.lid = 0.3; P.star = 1.5; P.heat = 0.5; P.open = 0.12; P.shake = 0.6; F.mood = 'shock'; F.glow = 0.4; }
    else if (k === 'die') { const a = extra.from || 0; P.ax = cos(a); P.az = -sin(a); P.spin = (reduce ? 0.12 : 0.9) * 2 * PI * (1 - (1 - clamp01(p)) ** 1.6); for (let i = 0; i < 2; i++) put(i, 0.3 * sin(p * 9 + i * 2), 0.3, -0.5 + i * 0.4, sides[i] * 0.6 * ease(p * 3), sides[i] * 0.5); P.lid = 0.9 * ease(p * 3); P.open = ease((p - 0.2) / 0.6); P.heat = ease(p * 2); F.mood = p < 0.22 ? 'shock' : 'ko'; F.glow = 0.5; }
    else if (k === 'strike') leap(t, p, reduce, F);
    else if (k === 'stun') topple(t, p, extra.from || 0, F, calm);
    else if (k === 'act') play(extra.act, p, F);
    else if (k === 'sleep') { const b = 0.5 + 0.5 * sin(t * 1.7); P.sit = 1; P.rz = 0.06 * sin(t * 0.85); P.rx = -0.12; P.lid = 0.16 * b; P.droop = 0.8; legsUp(1, 0); F.mood = 'sleepy'; }
    else if (k === 'idle' && extra.calm) fidget(t, F, calm);
    if (k === 'idle' && flash > 0.42) F.mood = 'stun';
    if (k === 'idle' || k === 'recover') { P.rx -= 0.2 * clamp01(flash); P.lid += 0.25 * clamp01(flash); }
    P.F = F; P.lit = lit; P.tick = tick; P.t = t; P.calm = calm;
  }

  // His own boots leave without him. For a moment he does not notice; then he sits, rocks, and swells at every seam.
  function desert(t, tick, yaw, last, F, calm) {
    const turn = ease((tick - 1.78) / 0.3), far = ease((tick - 2.02) / 0.96) * 4.76 * U, dx = cos(yaw), dz = sin(yaw), way = atan2(dx, dz), on = ease((tick - 2) / 0.1);
    for (let i = 0; i < 2; i++) {
      const s = sin(38 * t + i * PI) * on, side = sides[i], w = side * mix(0, 0.55 - HIP[0], on);
      // Side by side across their own way.
      const x = far * dx + 0.55 * s * dx * on + mix(0, (dz * 0.5 - HIP[0]) * side, on), z = far * dz + 0.55 * s * dz * on - dx * 0.5 * side * on;
      put(i, z, 0.45 * max(0, cos(38 * t + i * PI)) * on + 0.35 * beat(tick, 1.8, 1.9, 1.94, 2.04), 0.6 * s, x, turn * way, 0 * w);
    }
    P.off = tick > 2.02 ? 1 : 0;
    const u = tick - 2.02; if (u < 0) return;
    const drop = clamp01((u - 0.2) / 0.13) ** 2, land = max(0, u - 0.33);
    P.y = mix(P.y + 0.12, 0, drop); P.sit = drop; P.x *= 1 - drop;
    if (u < 0.33) { P.rx = 0.14 * beat(u, 0.03, 0.1, 0.24, 0.33); F.up = -1; }
    else { const r = exp(-land * 2.6); P.rz = (0.34 * r * sin(land * 17) + 0.04 * sin(t * 61) * last) * calm; P.rx = (-0.16 * r * cos(land * 14) + 0.03 * sin(t * 53) * last) * calm; P.ry = 0.2 * r * sin(land * 9) * calm; P.lid += 0.12 * abs(sin(land * 24)) * r; }
  }

  function emote(t, k, p, f, F, calm) {
    F.mood = f.mood; P.rx += f.lean; P.rz += f.roll; P.ry += f.look; F.look = f.look; P.lid = max(P.lid, max(0, -f.squash) * 2.2); P.y += max(0, -f.squash) * 0.8; P.size *= 1 - 0.12 * f.squash;
    if (k === 'laugh') {
      // The lid flaps. One boot drums on the floor, the other one says who.
      P.lid = 0.1 + 0.5 * f.ha; P.y = 0.12 * f.ha; P.x = sides[0] * 0.3; P.rx = -0.24 * f.back + 0.03 - 0.06 * f.ha; P.rz = f.roll - sides[0] * 0.09; F.up = 0.4 * f.back;
      put(0, 0, 0, -0.42 * abs(sin(t * 12)), 0, -0.13); put(1, 1.3 + 0.12 * sin(t * 9), 0.7 + 0.14 * f.ha, -1.0, -0.12, 0.05);
    } else if (k === 'panic') {
      for (let i = 0; i < 2; i++) { const s = sin(t * 30 + i * PI); put(i, 0.3 * s * calm, 0.24 * max(0, s) * calm, 0.25 * max(0, s) * calm, 0, sides[i] * 0.13); }
      P.shake = 0.3; P.lid = 0.12 + 0.1 * abs(sin(t * 15));
    } else if (k === 'fume') {
      // Three stamps, all of him in the air for each.
      const up = f.hop * U; P.y += up * 1.05; for (let i = 0; i < 2; i++) put(i, 0, up, 0.25 * up, 0, sides[i] * 0.13); P.lid = 0.28 * min(1, up); P.heat = 0.22 * beat(p, 0, 0.1, 0.85, 1); P.shake = 0.25 * P.heat; F.glow = 0.3; F.brow = -0.8;
    } else if (k === 'notice') { P.star = 1 + 1.2 * max(0, -f.squash); P.droop = -2.5 * max(0, -f.squash); for (let i = 0; i < 2; i++) put(i, 0.1 * max(0, -f.squash), 0, 0, 0, sides[i] * 0.13); }
    else if (k === 'gasp') { P.lid = 0.45 * beat(p, 0, 0.16, 0.6, 1); P.droop = -0.6 * beat(p, 0, 0.16, 0.6, 1); }
    else if (k === 'ouch') { P.lid = 0.4 * beat(p, 0, 0.1, 0.2, 0.7); P.x += 0.2 * f.roll * -1; P.z = -0.25 * f.lean * -1; }
  }

  // Upstairs and helpless. The kicks get faster as the wick gets shorter.
  function dangle(t, tick) {
    const pace = t * 13 + tick * 5; P.y += 0.24 * U; P.rx = -0.2 + 0.1 * sin(t * 6); P.ry = 0.12 * sin(t * 9); P.rz += 0.14 * sin(t * 7.4);
    for (let i = 0; i < 2; i++) { const s = sin(pace + i * PI); put(i, 0.2 + 0.7 * s, 0.62 + 0.28 * abs(s), -0.8 * s, sides[i] * 0.1, sides[i] * 0.12, -sides[i] * 0.12); }
    P.F0 = 1;
  }

  // Knees up. This is the brave part.
  function leap(t, p, calm, F) {
    const tuck = ease(p / 0.12); P.spin = calm ? 0 : 2 * PI * ease(p); P.size = 1.05 + 0.09 * p; P.y = 0.1 + 0.25 * hop(p); P.rx = -0.3 * tuck * (1 - ease((p - 0.7) / 0.3)); P.rz = 0;
    for (let i = 0; i < 2; i++) put(i, 0.75 * tuck, 0.5 * tuck + 0.25 * hop(p), -0.95 * tuck, sides[i] * 0.55 * tuck, sides[i] * 0.35 * tuck);
    P.lid = 0.16 + 0.22 * p + 0.05 * sin(t * 50); P.open = 0.2 + 0.5 * p; P.heat = 0.5 + 0.7 * p; P.star = 1.45 + 0.3 * sin(t * 50); P.shake = 0.3 + 0.5 * p; P.droop = 0; F.mood = 'bellow'; F.glow = 0.7; F.brow = -1;
  }

  const legsUp = (w, kick) => { for (let i = 0; i < 2; i++) { const s = sides[i]; put(i, (1.5 + 0.1 * kick * s) * w, (0.10 + max(0, kick * s) * 0.14) * w, -1.12 * w, s * 0.72 * w, s * mix(0.13, 0.55, w)); } };
  // Off his feet and onto his round bottom, where he rocks until his head is clear.
  function topple(t, p, a, F, calm) {
    const down = ease(p / 0.1), up = ease((p - 0.8) / 0.12), w = down * (1 - up), u = p * 1.7, r = exp(-u * 1.5), fall = beat(p, 0, 0.07, 0.09, 0.2);
    P.sit = w; P.y = 0.5 * beat(p, 0.78, 0.86, 0.88, 0.96) + 0.3 * beat(p, 0, 0.04, 0.05, 0.12); legsUp(w, sin(t * 7) * r);
    P.rx = mix(P.rx, (0.4 * r * cos(u * 7.5) * (cos(a) < 0 ? 1 : -1) - 0.07) * calm, w) - 0.16 * fall; P.rz = mix(P.rz, (0.3 * r * sin(u * 6 + a) + 0.07 * sin(u * 5)) * calm, w); P.ry = 0.25 * w * sin(u * 3) * r;
    P.lid = 0.5 * beat(p, 0.02, 0.09, 0.1, 0.3) + 0.06 * abs(sin(u * 7.5)) * w; P.droop = 0.75 * w; P.shake = 0.4 * r * w; F.mood = p < 0.32 ? 'stun' : 'dazed'; F.look = sin(u * 5) * w; F.up = cos(u * 5) * w; P.dizzy = w;
  }

  function play(what, p, F) {
    if (what === 'bounce') {
      const up = air(p), land = knock(p, 0.5, 0.17); P.y = 0.6 * U * up; P.size = 1 - 0.02 * land; P.lid = 0.42 * land + 0.1 * up; P.rx = -0.075 - 0.12 * up + 0.08 * land; P.rz = P.x = 0;
      for (let i = 0; i < 2; i++) put(i, 0.5 * up, 0.55 * U * up, -0.8 * up, sides[i] * 0.2 * up, sides[i] * 0.13); F.mood = gloat(p, land);
    } else if (what === 'shove') {
      // It is a bomb kicking you, and it thinks that is hilarious.
      const back = span(p, 0.12, 0.3, 0.12), kick = beat(p, 0.29, 0.4, 0.44, 0.72); P.x = sides[0] * 0.35 * max(back, kick); P.rz = -sides[0] * 0.12 * max(back, kick);
      put(1, -0.95 * back + 1.36 * kick, 0.6 * back + 0.62 * kick, 0.75 * back - 0.75 * kick, -0.2 * max(back, kick)); P.rx += 0.2 * back - 0.3 * kick; P.z = -0.3 * kick + 0.12 * back; P.lid = 0.4 * span(p, 0.42, 0.8) * (0.6 + 0.4 * abs(sin(p * 40)));
      F.mood = p < 0.32 ? 'grit' : p < 0.84 ? 'haha' : 'smug';
    } else {
      const a = p * 2 * PI; for (let i = 0; i < 2; i++) { const s = max(0, sin(a + i * PI)); put(i, 0.62 * cos(a + i * PI), 0.5 * s, -0.4 * s, 0, sides[i] * 0.1); }
      P.y = 0.06 + 0.18 * abs(cos(a)); P.rz = 0.11 * sin(a) * -sides[0]; P.x = 0.15 * sin(a) * -sides[0]; P.rx = -0.2; F.mood = 'smug';
    }
  }

  // A yawn as wide as a lid can go, a worried look at his own wick, then a little tap dance.
  function fidget(t, F, calm) {
    const yawn = now(t, 8.8, 2.2, 1.4), wick = now(t, 8.8, 1.3, 3.8), tap = now(t, 8.8, 1.8, 5.2);
    if (yawn >= 0) { const gape = beat(yawn, 0, 0.35, 0.62, 0.88); P.lid = 0.72 * gape; P.rx -= 0.2 * gape; P.y += 0.16 * gape; P.droop = 0.5 * gape; F.mood = yawn > 0.1 && yawn < 0.76 ? 'yawn' : 'sleepy'; }
    else if (wick >= 0) { const on = span(wick, 0.08, 0.9, 0.12); F.up = on; F.look = -0.5 * on; P.rx -= 0.1 * on; P.ry = 0.16 * on; P.rz += 0.06 * on; P.droop = 0.55 * on * sin(wick * 20) * (1 - wick); F.brow = 0.8 * on; }
    else if (tap >= 0) {
      const on = span(tap, 0.05, 0.95, 0.08) * calm, s = sin(tap * 44); put(0, 0.3 * max(0, s) * on, 0.24 * max(0, s) * on, -0.35 * max(0, s) * on, 0, -0.13); put(1, 0.3 * max(0, -s) * on, 0.24 * max(0, -s) * on, -0.35 * max(0, -s) * on, 0, 0.13);
      P.rz += 0.1 * s * on; P.x += 0.2 * s * on; P.y += 0.07 * abs(s) * on; P.ry = 0.14 * sin(tap * 11) * on; F.mood = 'wink';
    }
  }

  // ---- numbers into joints
  const e = new T.Euler(), q = new T.Quaternion(), v = V(), w = V(), hip = V(), back = new T.Quaternion(), UP = new T.Vector3(0, 1, 0);
  // A boot in the air gives way to the ball: it moves out the shortest way until no corner of it is inside.
  function clear(boot, floor, open) {
    const body = J.body; back.copy(body.quaternion).invert();
    for (let n = 0; n < 14; n++) {
      let deep = 0.004, away = null;
      for (const p of BUMPS) { v.copy(p).applyQuaternion(boot.quaternion).add(boot.position).sub(body.position).applyQuaternion(back).divideScalar(P.size);
        for (const solid of SOLIDS) { let least = 9, by = null; for (const [n0, d, moves] of solid) { const e = d + 0.015 + moves * open - n0.dot(v); if (e <= 0) { by = null; break; } if (e < least) { least = e; by = n0; } } if (by && least > deep) { deep = least; away = by; } } }
      if (!away) return;
      boot.position.addScaledVector(w.copy(away).applyQuaternion(body.quaternion), deep * P.size); boot.position.y = max(boot.position.y, -floor);
      // Squeezed between ball and floor there is only the way out to the side.
      if (n > 4 && w.y < -0.3 && boot.position.y <= -floor + 1e-4) { v.set(boot.position.x - body.position.x, 0, 0.4 * (boot.position.z - body.position.z)).normalize(); boot.position.addScaledVector(v, deep); }
    }
  }
  const push = [V(), V()], want = [V(), V()], aside = V(); let eased = -9, rode = 0;
  // `passed`: seconds since the last call while time runs; the way a boot gives way is eased over them.
  function apply(passed = 0) {
    const t = P.t, all = J.all, body = J.body, wobble = P.shake * P.calm;
    // The ball. It never goes below the floor, and never lower than what it leans on.
    body.rotation.set(P.rx + G.rx.x + 0.012 * wobble * sin(t * 97), P.ry + 0.01 * wobble * sin(t * 71), P.rz + G.rz.x + 0.014 * wobble * sin(t * 83)); body.scale.setScalar(P.size);
    let low = 0; for (const p of BALLS) low = min(low, v.copy(p).applyQuaternion(body.quaternion).y); low *= P.size;
    const stand = max(MID + P.y + max(-0.05, G.y.x) + max(0, KEEL - low) * 0.85, -low), roll = P.sit * 1.3;
    // A boot that lifts under the ball lifts the ball: he rides up on his legs.
    let ride = 0; for (let i = 0; i < 2 && !P.off; i++) { e.set(P['p' + i], P['w' + i], P['r' + i], 'YXZ'); q.setFromEuler(e); let floor = 9, high = -9; for (const p of UNDER) floor = min(floor, v.copy(p).applyQuaternion(q).y); for (let k = 0; k < 4; k++) high = max(high, v.copy(BUMPS[k]).applyQuaternion(q).y); ride = max(ride, (high - floor + P['y' + i] - 1.21) * (1 - ease((abs(P['z' + i]) - 0.75) / 0.55)) * (1 - ease((abs(P['x' + i]) - 0.4) / 0.6))); }
    // Eased, and kept from the loose parts (see tick): being lifted by his own boots is no blow to the lid.
    rode = abs(t - eased) > 0.12 ? max(0, MID + ride + max(0, KEEL - low) * 0.85 - stand) : mix(rode, max(0, MID + ride + max(0, KEEL - low) * 0.85 - stand), 1 - exp(-passed * 30));
    body.position.set(P.x - body.rotation.z * roll, mix(stand + rode, -low, P.sit), P.z + body.rotation.x * roll);
    // Boots, then the legs that slide through him. They pull a boot along before they would slip out.
    for (let i = 0; i < 2; i++) {
      const n = i ? 'L' : 'R', d = sides[i], boot = J['boot' + n], leg = J['leg' + n];
      boot.rotation.set(P['p' + i], P['w' + i], P['r' + i], 'YXZ'); let floor = 9; for (const p of UNDER) floor = min(floor, v.copy(p).applyQuaternion(boot.quaternion).y);
      boot.position.set(d * HIP[0] + P['x' + i], P['y' + i] - floor, P['z' + i]);
      const planted = P['y' + i] < 0.001 && abs(P['p' + i]) < 0.001;
      leg.position.set(0, ANKLE, 0).applyQuaternion(boot.quaternion).add(boot.position); hip.set(d * HIP[0], HIP[1] - MID, 0).multiplyScalar(P.size).applyQuaternion(body.quaternion).add(body.position);
      if (P.off) { leg.quaternion.copy(boot.quaternion); leg.scale.y = mix(leg.scale.y, 0.75, 0.3); }
      else { v.subVectors(hip, leg.position); const far = v.length(); if (far > REACH) { w.copy(v).multiplyScalar((far - REACH) / far); w.y = max(w.y, -floor - boot.position.y); boot.position.add(w); }
        aside.copy(boot.position); if (!planted) clear(boot, floor, 0.2 * max(0, P.open + G.open.x)); want[i].copy(boot.position).sub(aside);
        if (abs(t - eased) > 0.12) push[i].copy(want[i]); else push[i].add(v.subVectors(want[i], push[i]).multiplyScalar(1 - exp(-passed * 45)).clampLength(0, passed * 26)); if (planted) push[i].set(0, 0, 0); boot.position.copy(aside).add(push[i]); boot.position.y = max(boot.position.y, -floor); leg.position.set(0, ANKLE, 0).applyQuaternion(boot.quaternion).add(boot.position); v.subVectors(hip, leg.position); leg.scale.y = min(1, (v.length() + 0.12) / LEG); leg.quaternion.setFromUnitVectors(UP, v.normalize()); }
    }
    // All of him, head over heels round his middle.
    all.quaternion.setFromAxisAngle(v.set(P.ax, 0, P.az).normalize(), P.spin); all.position.set(0, MID, 0).sub(v.set(0, MID, 0).applyQuaternion(all.quaternion)); all.position.y += P.hop;
    const lid = max(0, P.lid + G.lid.x), wide = max(0, P.open + G.open.x);
    J.lid.rotation.x = -lid; J.spring.scale.set(1, 1 + 0.55 * min(0.8, lid) + 0.35 * G.coil.x * min(1, lid * 4), 1); J.spring.rotation.x = -0.12 * lid;
    PETALS.forEach(({ out, q: a }, i) => { const j = J['petal' + i], g = max(0, wide * 0.2 + rattle[i].x * 0.16 + 0.012 * wobble * sin(t * (88 + i * 5) + i * 2)); j.position.set(out[0] * (1.8 + g), 2.19 - MID + g * 0.35, out[2] * (1.8 + g)); j.quaternion.setFromAxisAngle(v.set(cos(a), 0, -sin(a)), g * 0.42); });
    for (let i = 0; i < 5; i++) J['fuse' + i].rotation.set(fx[i].x, 0, fz[i].x + P.droop * (0.1 + 0.05 * i));
    J.star.scale.setScalar(max(0.6, P.star + G.star.x)); J.star.rotation.set(0.6 * fx[4].x, 0, starAt + G.roll.x);
    J.key.rotation.z = PI / 2 + turnKey + G.key.x; J.gear.rotation.y = -1.7 * (turnKey + G.key.x); J.gear2.rotation.y = 1.7 * 1.25 * (turnKey + G.key.x);
    // Light: behind the seams, down in the bowl, over the star.
    const flick = 0.82 + 0.12 * sin(t * 43) + 0.1 * sin(t * 67 + 1), heat = P.heat * flick, warm = (m, k) => m.material.color.setRGB(2.1 * k, 0.62 * k * (0.6 + 0.6 * min(1, k)), 0.03 * k);
    warm(L.core, 0.004 + min(1.15, 1.6 * heat)); warm(L.lidCore, 0.004 + min(1.15, 1.6 * heat)); warm(L.bowl, lid > 0.02 ? 0.22 + heat : heat); warm(L.mouth, 0.4 + heat); warm(L.lining, lid > 0.02 ? 0.02 + 0.5 * heat : 0.004); warm(L.haze, 0.13 * heat); L.haze.visible = lid > 0.02 && heat > 0.01;
    L.lines.visible = L.lidLines.visible = heat > 0.03;
    if (L.lines.visible) { warm(L.lines, min(0.8, 1.5 * heat)); warm(L.lidLines, min(0.8, 1.5 * heat)); const at = L.lines.geometry.attributes.position; PETALS.forEach((_, i) => J['petal' + i].updateMatrix()); L.lines.userData.rest.forEach(({ i, p }, k) => { v.copy(p).applyMatrix4(J['petal' + i].matrix); at.setXYZ(k, v.x, v.y, v.z); }); at.needsUpdate = true; }
    const burn = P.lit ? 0.3 + (0.7 * max(P.tick, S.phase === 'strike' ? 2 + S.p : S.phase === 'thrown' ? 2 : 0)) / 3 : 0; warm(L.star, burn * (0.3 + 0.5 * burn) * flick); L.star.visible = burn > 0;
    Object.assign(live, { burn, dizzy: P.dizzy ?? 0, lid: min(1, lid / 0.72), seam: min(1, P.heat), open: min(1, wide) });
    const F = P.F, face = me.face; if (face) { face.express(F.mood); face.look?.(max(-1, min(1, F.look)), F.up); face.brow = F.brow; face.glow = F.glow; face.flash = clamp01(S.flash ?? 0); face.reduce = !!S.reduce; }
    const flash = me.paint?.shared?.uFlash; if (flash) flash.value = clamp01(S.flash ?? 0) * (S.reduce ? 0.02 : 0.1);
  }

  function pose(s) {
    S = s; const { time: t = 0, phase: k = 'idle' } = s, old = P;
    aim(s);
    // What was cut short fades into what comes next; blows and leaps land on their first frame.
    if (k !== wasK || t < wasT) { from = k !== 'strike' && k !== 'held' && t >= wasT && t - wasT < 0.12 && !old.off ? old : null; start = t; }
    wasK = k; wasT = t;
    const left = from ? 1 - ease((t - start) / 0.12) : 0;
    if (left > 0) { from.spin -= 2 * PI * round((from.spin - P.spin) / (2 * PI)); for (const n in P) if (typeof P[n] === 'number' && !['t', 'tick', 'off', 'calm', 'ax', 'az'].includes(n)) P[n] = mix(P[n], from[n] ?? P[n], left); }
    apply();
  }

  // ---- time passes
  const top = V(), was = V(), vel = V(), acc = V(), turned = new T.Quaternion(), root = V(), rootWas = V(); let seen = 0;
  function tick(dt, camera) {
    if (dt > 0) {
      dt = min(dt, 0.1); const size = me.root.scale.x || 1;
      // How the foot of the fuse is thrown about, in his own frame. It tells everything loose which way to lag.
      J.fuse0.updateWorldMatrix(true, false); top.setFromMatrixPosition(J.fuse0.matrixWorld).divideScalar(size); top.y -= rode * P.size * (1 - P.sit); J.body.getWorldQuaternion(turned).invert();
      acc.set(0, 0, 0); if (seen && top.distanceTo(was) < 40 * dt + 0.3) { acc.copy(top).sub(was).divideScalar(dt); v.copy(acc); acc.sub(vel).divideScalar(max(dt, 1 / 60)).clampLength(0, 260); if (seen < 2) acc.set(0, 0, 0); vel.copy(v); seen = 2; } else { vel.set(0, 0, 0); seen = 1; }
      was.copy(top); acc.applyQuaternion(turned);
      // His real speed, if somebody moves him: then his soles keep to the floor.
      root.copy(me.root.position).divideScalar(size); const go = hypot(root.x - rootWas.x, root.z - rootWas.z) / dt; speed = go > 0.4 && go < 14 ? mix(speed ?? go, go, 0.35) : null; rootWas.copy(root);
      const k = P.calm, a = acc.multiplyScalar(k), hit = P.sit > 0.98 && wasSit <= 0.98;
      run(G.rx, dt, P.rx, -a.z * 0.10); run(G.rz, dt, P.rz, a.x * 0.10); run(G.y, dt, P.sit ? 0 : P.y, -a.y * 0.05); run(G.star, dt, P.star); run(G.open, dt, P.open); run(G.coil, dt, P.lid, a.y * 0.4);
      run(G.lid, dt, P.lid, -a.y * 0.55 * (P.lid > 0.02 || a.y < -45 ? 1 : 0.15)); if (P.lid + G.lid.x < 0) { G.lid.x = -P.lid; if (G.lid.v < 0) { G.lid.v *= -0.34; if (G.lid.v > 1) shudder(0.5 * G.lid.v); } }
      for (let i = 0; i < 5; i++) { const g = 0.10 + 0.045 * i; run(fx[i], dt, 0, -a.z * g); run(fz[i], dt, 0, a.x * g + a.y * g * 0.35 * (i > 1 ? 1 : 0.3)); }
      if (hit) { shudder(9); G.lid.v += 5; me.fx?.emit('puff', { on: me.root, x: 0, y: 0.05, z: 0, n: 9, r: 0.3, speed: 2 }); }
      if (P.off && !wasOff) { shudder(4); me.fx?.emit('puff', { on: me.root, x: 0, y: 1.2, z: 0, kind: 'steam', n: 5, r: 0.2 }); }
      wasSit = P.sit; wasOff = P.off;
      for (const r of rattle) run(r, dt, 0);
      // The key turns in clicks, faster and faster; before the end it only whirrs. The star starts to spin.
      const fast = P.lit ? 2 + P.tick * P.tick * 1.6 : S.phase === 'sleep' ? 0.5 : 1.3; clicks += dt * fast * k; const want = floor(clicks) * (PI / 6); turnKey = want; run(G.key, dt, want);
      starAt = (starAt + dt * k * (P.lit ? 1.7 + 2.6 * P.tick : 0.35)) % (2 * PI); run(G.roll, dt, 0, a.x * 0.5 - a.y * 0.2);
      const n = P.lit ? floor(P.tick) : 0; if (n > lastTick && n < 3) { shudder(3 + n * 2); me.fx?.emit('sparks', { on: J.star, x: 0, y: 0, z: 0.3, n: 6 + 6 * n, speed: 3 }); } lastTick = n;
      const b = floor(((S.time ?? 0) + 1.1) / 2.96); if (b !== winks) { winks = b; if (S.phase === 'idle' && !P.lit) me.face?.blink?.(); }
      apply(dt); eased = P.t;
    }
    me.face?.tick?.(dt);
  }
  const shudder = (power) => rattle.forEach((r, i) => { r.v += power * (0.6 + 0.4 * sin(i * 2.4 + clicks)) * P.calm; });
  pose(S);
  // `punch(dir, power)`: a blow knocks at everything loose, whatever he is doing. `dir` in his own space.
  return { pose, tick, punch([x, , z], power = 1) { G.rx.v += 3 * z * power; G.rz.v -= 3 * x * power; G.lid.v += 4 * power; shudder(7 * power); for (let i = 0; i < 5; i++) { fx[i].v -= 3 * z * power; fz[i].v += 3 * x * power; } } };
}
