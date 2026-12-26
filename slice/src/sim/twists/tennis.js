// Match Point. The double has brought one ball of varnished goop, and it wants to play. Breathe the ball in, aim, let go. It runs, it breathes it in, it lets go.
// Hitting it is worth nothing. Put the ball where it is not: it needs a moment to turn round, and it runs back to the middle only as fast as it runs.
// It also watches your nose while you hold the ball, and runs to wherever it points. So point left, and let go right.
// From the second exchange on, in the second set from the first, it throws a stone along with the ball. That one is for the acid. In the last set there are two, one before the ball and one after.
// Breathe in at the very last moment (less than EARLY before you have it) and it is a smash: your ball flies so fast that it hardly gets anywhere.
// Every exchange is quicker than the one before, and long rallies make it tired. What you miss costs a heart, what lands outside costs the point.
//
// w.rules.tennis { you, it: points in this set, need, rally: exchanges, calls: '15 : 30', court: { near, far, wide }, land: where your ball comes down or null, server }
// The ball is a throw with goop: true on its way to you and a shot with borrowed: 1 on its way back, like in the great evening with the double.
import { V, abs, clamp, cos, hypot, max, min, sin } from '../../core/math.js';

const NEED = [3, 3, 3]; // points for each set
const COURT = { near: 22, far: 48, wide: 0.72 }; // what is in: units, units, radians
const SPEED = [13, 16.5, 20], ARM = 6.5, REACT = 0.26, GUESS = 0.75, TIRED = 0.07; // how it runs in each set · how far its nose reaches · seconds until it understands · how fast it follows your nose while you still hold the ball · slower with every exchange
const EARLY = 0.32, SMASH = 1.3; // seconds the nose may have been at it · how much faster a smash is
const BALL = 17.5, FASTER = 2.8, FASTEST = 40, PAUSE = 1.7, HIT = 0.95; // speed of its shots, and what every exchange adds · seconds between two points · seconds it needs to return one
const CALLS = ['0', '15', '30', '40', 'A'];
export const RULES = { name: 'Match Point', line: 'Breathe the ball in, send it back. Put it where it is not.', verbs: { longshot: false }, how: { vacuum: 'Catch the ball', goop: 'Play it back' }, byKind: true, tennis: { you: 0, it: 0, need: NEED[0], rally: 0, calls: '0 : 0', court: COURT, land: null } };

export const PHASES = [
  { name: 'First set', line: 'It bows. It has practised this.', cap: 7, again: 6, list: [[10, 'rush', 4, { a: 0.9 }], [24, 'rush', 4, { a: -0.9 }]] },
  { name: 'Second set', line: 'It has put on a headband.', cap: 9, again: 5, list: [[7, 'floater', 4, { a: -0.7, spread: 0.6, d: 27, y: 12, gap: 0.6 }], [17, 'rush', 5, { a: 0.9 }], [24, 'gold', 1], [29, 'glider', 1, { a: 0 }]] },
  { name: 'Match point', line: 'It has stopped smiling. It could never smile.', cap: 10, again: 4, list: [[4, 'rush', 6, { a: -0.9 }], [12, 'glider', 2, { a: 0.4, spread: 1.2 }], [20, 'floater', 5, { a: 0.7, spread: 0.6, d: 27, y: 12, gap: 0.6 }], [30, 'rush', 5, { a: 0.9 }]] },
];
/** The opponent: the body of the double, but nothing on it can be hurt, it only counts points. */
export function opponent(g, { at, part }) {
  const { w, rnd } = g, { tell } = w, me = () => w.rules.tennis; let e = null, wait = 0, plan = null, ball = null, stone = 0, second = 0;
  const say = () => { const t = me(), left = t.need - max(t.you, t.it); t.calls = `${CALLS[min(4, t.you)]} : ${CALLS[min(4, t.it)]}`; t.last = left === 1; };
  function enter(foe, phase) {
    e = foe; if (!e.parts.length) e.parts = [part(e, 'body', 5, 9999), part(e, 'nose', 2, 1, { counts: false })];
    Object.assign(e, { y: 2, belly: [], volley: 'look', inhale: 0, glint: 0, look: 0, beat: 0, final: 0, swing: 0 }); Object.assign(me(), { you: 0, it: 0, need: NEED[phase - 1], rally: 0, land: null }); say(); wait = PAUSE; plan = null; ball = null; w.nose.borrowed = 0;
  }
  function pose() { for (const x of e.parts) { x.idle = true; if (x.id === 'nose') at(e, 10 - e.inhale * 1.5, 5.6 + 2 * e.wind + e.inhale, 0, x.p); else at(e, 1, 5, 0, x.p); x.open = x.id === 'nose' ? e.inhale : 0; } }
  /** A point for you. It is the only thing that hurts. */
  function point(why, p) {
    const t = me(); t.you++; w.stats.feat++; w.stats.peak = max(w.stats.peak, t.rally); say(); tell('point', { you: true, why, rally: t.rally, calls: t.calls, p: p.clone() }); w.shake = max(w.shake, 0.6); g.score({ kind: 'mound', p }, 'goop'); w.score += 400 * t.rally; e.dizzy = 0.9; pause();
    const x = e.parts[0]; x.idle = false; g.struck(x, 1, 'return'); x.idle = true;
  }
  function pause() { me().rally = 0; me().land = null; plan = null; ball = null; wait = PAUSE; w.nose.borrowed = 0; }
  const pace = () => min(FASTEST, (BALL + FASTER * me().rally) * (0.75 + 0.25 * g.mode.speed));
  /** Over the net. The later it gets, the further it swings to one side before it comes to you. */
  function play() {
    const p = e.parts[1].p.clone(), speed = pace(); ball = g.toss(e, p, V(0, 6.2, 0), speed, true, { goop: true, hp: 99, r: 2.4, tennis: true, curl: rnd(-1, 1) * min(1, me().rally * 0.2 + (e.phase - 1) * 0.3) }); e.swing = 1; if (e.phase + me().rally > 2) stone = e.phase === 3 ? 0.12 : 0.35; second = e.phase === 3 ? 1.25 : 0; tell('rally', { n: me().rally, p });
  }
  function act(foe, dt, go) {
    const t = me(); e.swing = max(0, e.swing - dt * 3); e.inhale = max(0, e.inhale - dt * 3); e.d += clamp(38 - e.d, -go * 7, go * 7);
    const x = ball; if (x && !x.dead) { x.p.z += x.curl * 9 * dt * cos(min(1, x.t / 1.2) * Math.PI); } else if (x) { ball = null; if (!w.nose.borrowed) { t.it++; say(); tell('point', { you: false, calls: t.calls, p: w.nose.tip.clone() }); if (t.it >= t.need) { t.it = 0; say(); } pause(); } }
    if (e.limp > 0 || e.dizzy > 0) return;
    if (plan) return chase(dt, go);
    if (w.nose.borrowed) { const n = w.nose, a = clamp(Math.atan2(n.aim.z, n.aim.x), -COURT.wide, COURT.wide), step = go * pull() * GUESS / e.d; e.a += clamp(a - e.a, -step, step); return; }
    if (stone > 0 && (stone -= dt) <= 0) g.toss(e, at(e, 6, 9, 3), V(0, 6.3, 0), pace() * 1.1, true);
    if (second > 0 && (second -= dt) <= 0) g.toss(e, at(e, 6, 9, -3), V(0, 6.3, 0), pace() * 0.9, true);
    const home = -e.a; if (abs(home) * e.d > 0.5 && !wait) e.a += clamp(home, -go * pull() / e.d, go * pull() / e.d);
    if (wait > 0) { e.a += clamp(-e.a, -go * 12 / e.d, go * 12 / e.d); if (ball || w.nose.borrowed) return; wait = max(0, wait - dt); e.s = wait < LEAD ? 'tell' : 'in'; e.wind = clamp(1 - wait / LEAD); if (!wait) { e.wind = 0; e.s = 'in'; play(); } }
  }
  const LEAD = 1.1, pull = () => SPEED[e.phase - 1] * max(0.45, 1 - TIRED * me().rally);
  /** Your ball is in the air. It has seen where it goes and runs, or it does not get there. */
  function chase(dt, go) {
    plan.t += dt; if (plan.back > 0) { e.inhale = 1; e.s = 'tell'; e.wind = clamp(1 - plan.back / HIT); if ((plan.back -= dt) <= 0) { plan = null; e.wind = 0; e.s = 'in'; me().rally++; w.stats.peak = max(w.stats.peak, me().rally); play(); } return; }
    if (plan.t < REACT) return; const step = go * pull(); e.a += clamp(plan.a - e.a, -step / e.d, step / e.d); e.d += clamp(plan.d + 3 - e.d, -step * 0.6, step * 0.6);
  }
  /** Called when your ball leaves the nose. */
  function sent(s) { const T0 = s.until, p = V(s.p.x + s.v.x * T0, 0.2, s.p.z + s.v.z * T0); plan = { p, a: Math.atan2(p.z, p.x), d: hypot(p.x, p.z), t: 0, back: 0 }; me().land = p; }
  function landed(s) {
    if (!s.borrowed || !plan) return false; const p = s.p.clone(), d = hypot(p.x, p.z), a = Math.atan2(p.z, p.x), side = abs(a - e.a) * d; me().land = null;
    if (hypot(p.x - e.p.x, p.z - e.p.z) < ARM + 2 || (side < ARM && abs(d - e.d) < 11)) { plan.back = HIT; plan.t = 9; tell('caught', { foe: e, p, n: me().rally }); return true; }
    g.splash(p, 1, 'goop', 5, 11); if (d < COURT.near || d > COURT.far || abs(a) > COURT.wide) { tell('out', { p }); pause(); return true; }
    point('winner', p); return true;
  }
  Object.assign(g, { rally: { landed, sent, get foe() { return e; } } });
  return { enter, act, pose, takes: (_, x, n) => (n <= 1 ? 0.01 : 0), over: () => me().you >= me().need, left: () => 1 - me().you / me().need, body: () => false };
}

export function make(g) {
  const { w } = g, { tell } = w, n = w.nose; let held = 0, had = false, smash = false;
  /** The same way in less time. */
  function hurry(s) { const T0 = s.until, T1 = T0 / SMASH, down = s.v.y * T0 - 15 * T0 * T0; s.v.x *= SMASH; s.v.z *= SMASH; s.v.y = down / T1 + 15 * T1; s.until = T1; }
  return {
    // A ball can only be played by somebody who has one. Everything else on the court is swatted or eaten.
    allow: () => ({ acid: true, vacuum: true, longshot: false, goop: !!n.borrowed || n.charge > 0 }),
    step(dt, input) {
      if (n.borrowed && !had) { smash = held < EARLY; w.stats.smashes += smash; tell('catch', { smash, p: n.tip.clone() }); } had = !!n.borrowed; held = input.suck ? held + dt : 0;
      const s = w.shots.find((x) => x.borrowed && !x.known); if (!s) return; s.known = true; s.home = null; if (smash) hurry(s); g.rally.sent(s);
    },
    landed: (s) => g.rally.landed(s),
  };
}
