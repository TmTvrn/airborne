// You, But Better. They have watched you for eleven evenings and built what they saw. It has your four verbs and none of your manners.
//
// Parts: four ports p0..p3 (in the last phase new ones, q0..q3) and the 'nose'. A port is open while they look out to see whether it hit.
// foe.volley  what it is doing: 'goop' | 'inhale' | 'snipe' | 'return' | 'look'
//   goop     a ball of its own (a throw with goop: true). Breathe it in, then your next ball is charged at once and carries both: n.borrowed
//   inhale   foe.inhale 0..1. It breathes in small puddles, small balls, its own runners. foe.belly [kinds]. A full ball is too much for it: it chokes
//   snipe    foe.glint 0..1. A clear flash on the bell, then it hurts. Hit the nose first and it goes off into the ceiling
//   return   with three in the belly it knows what comes next. They do not enjoy it as much as yours
// On Ferocious a stone hides behind every other ball of goop. One is for the vacuum, the other for the acid.
// 1  two ports, goop and curiosity     2  the other two ports, and it has learned to eat     3  the hide is off, everybody paddles: foe.beat
//    says which pair of ports is open (0|1), no more pauses, all four verbs one after the other
// The end: with half of the last port left it takes the deepest breath of its life (foe.final 1, event 'lastBreath' with a line).
//    It breathes in and in and cannot stop. Feed it one full ball, or make it hiccup three times with the longshot (foe.hiccups)
import { V, clamp, hypot, max, min, sin } from '../../core/math.js';

export const PHASES = [
  { name: 'Spot the difference', line: 'It is you. It has a door in the belly.', cap: 11, again: 3, list: [
    [6, 'rush', 7, { a: -0.8 }], [10, 'gold', 1, { side: -1 }], [14, 'floater', 6, { a: 0.7, spread: 0.6, d: 27, y: 12, gap: 0.6 }], [22, 'rush', 8, { a: 0.8, form: 'row' }], [29, 'clear', 4]] },
  { name: 'It has your appetite', line: 'Now it eats them too. They had not been told.', cap: 12, again: 2, list: [
    [3, 'rush', 8, { a: 0.8, to: 0.2 }], [10, 'digger', 1, { a: -0.5 }], [13, 'floater', 6, { a: -0.7, spread: 0.6, d: 27, y: 12, gap: 0.5 }], [17, 'glider', 1, { a: 0.6 }], [20, 'rush', 8, { a: -0.8 }], [28, 'clear', 4]] },
  { name: 'Everybody paddle', line: 'The hide is off. There are a lot of you in there.', cap: 13, again: 1, list: [
    [4, 'floater', 6, { a: 0.7, spread: 0.6, d: 27, y: 12, gap: 0.5 }], [12, 'rush', 8, { a: -0.8 }], [16, 'glider', 2, { a: 0, spread: 1.6, gap: 4 }], [22, 'floater', 7, { a: 0, spread: 0.8, d: 17, y: 16, gap: 0.2, steep: true }], [24, 'rush', 10, { a: 0.8 }], [30, 'clear', 5]] },
];
const SPOTS = [[5, 4.2, -3], [5, 4.2, 3], [4.6, 7.4, -3.2], [4.6, 7.4, 3.2]];
const PLAN = [['goop', 'look', 'goop', 'snipe'], ['inhale', 'goop', 'snipe', 'goop'], ['goop', 'snipe', 'inhale', 'goop', 'return']];
const REST = [1.7, 0.9, 1.1], LOOK = [2.8, 2.4, 0], BREATHE = 3.2, DEEP = 7, BIG = 2.2;

export function make(g, { at, part, spill }) {
  const { w, rnd } = g, { tell } = w, nose = (e) => e.parts.find((x) => x.id === 'nose'), ports = (e) => e.parts.filter((x) => x.id !== 'nose');

  function enter(e, phase) {
    if (!e.parts.length) e.parts = [...SPOTS.map((_, i) => part(e, 'p' + i, 1.7, i < 2 ? 150 : 205)), part(e, 'nose', 2, 1, { counts: false })];
    if (phase === 3) e.parts = [...SPOTS.map((_, i) => part(e, 'q' + i, 1.7, 112)), part(e, 'nose', 2, 1, { counts: false })];
    ports(e).forEach((x, i) => { const mine = phase === 3 || (i < 2) === (phase === 1); x.counts = mine; x.idle = !mine; if (phase === 2 && i < 2) x.dead = true; });
    Object.assign(e, { y: 2, belly: e.belly ?? [], step: 0, volley: PLAN[phase - 1][0], inhale: 0, glint: 0, look: 0, breath: 0, beat: 0, timer: 0, final: 0, hiccups: 0 });
  }
  function pose(e) {
    e.parts.forEach((x, i) => {
      if (x.id === 'nose') { at(e, 11 - 1.5 * e.inhale, 5.6 + 2 * e.wind + e.inhale - (e.look > 0 ? 1.6 : 0), 1.2 * sin(w.t * 0.8), x.p); x.hp = x.max; x.open = e.limp > 0 ? 0 : max(e.inhale * 0.9, e.glint); return; }
      const [f, u, s] = SPOTS[i]; at(e, f, u, s, x.p); if (x.dead) return;
      const paddles = e.phase === 3 && (i % 3 === 0 ? 0 : 1) === e.beat;
      x.open = x.idle || e.limp > 0 ? 0 : e.look > 0 || e.dizzy > 0 || paddles ? 1 : 0;
    });
  }
  function act(e, dt, go) {
    const far = [34, 31, 27][e.phase - 1]; e.look = max(0, e.look - dt); e.beat = Math.floor(w.t / 2.6) % 2;
    const wide = e.dizzy > 0 || e.inhale > 0 || e.s === 'tell' ? 0 : 1; e.pace = (e.pace ?? 0) + go * wide;
    e.a += clamp(0.42 * sin(e.pace * 0.5) - e.a, -go * 0.22 * wide, go * 0.22 * wide); e.d += clamp(far + 2.5 * sin(e.pace * 0.7) - e.d, -go * 7, go * 7);
    if (e.behind > 0 && (e.behind -= dt) <= 0) g.toss(e, nose(e).p.clone(), V(0, 6.2, 0), 17, true);
    if (e.limp > 0 || e.dizzy > 0) { e.inhale = max(0, e.inhale - dt * 4); e.glint = 0; return; }
    if (e.final) return deep(e, dt);
    if (e.volley === 'inhale') return inhale(e, dt);
    e.inhale = max(0, e.inhale - dt * 4); const rest = REST[e.phase - 1] + e.look; e.look = max(0, e.look);
    if (e.volley === 'goop' && g.windUp(e, dt, rest, 1.4, 1.75)) { g.toss(e, nose(e).p.clone(), V(0, 6.2, 0), 16.5, true, { goop: true, hp: 9, r: 2.4 }); if (g.mode.sly && e.step % 2) e.behind = 0.95; done(e); }
    else if (e.volley === 'snipe') {
      const fire = g.windUp(e, dt, rest, 1.95, 0); e.glint = fire ? 0 : e.wind;
      if (fire) { tell('glare', { foe: e, from: nose(e).p.clone(), p: w.nose.base.clone() }); g.hurtYou(nose(e).p, e); done(e); }
    } else if (e.volley === 'look') { e.look = max(e.look, LOOK[0]); done(e); }
    else if (e.volley === 'return') {
      if (e.belly.length < 3) return done(e, false);
      if (!g.windUp(e, dt, rest, 1.7, 1.7)) return; const n = min(5, e.belly.length), riders = e.belly.splice(0);
      for (let i = 0; i < n; i++) g.toss(e, nose(e).p.clone(), V(0, 6.2, (i - (n - 1) / 2) * 3), 18, true, { rider: riders[i] }); tell('mimic', { foe: e, n }); done(e);
    }
  }
  function done(e, look = true) {
    const plan = PLAN[e.phase - 1]; e.timer = -0.5; e.wind = 0; e.s = 'in'; if (look) e.look = max(e.look, LOOK[e.phase - 1]);
    e.volley = e.belly.length >= 3 && e.volley !== 'return' ? 'return' : plan[++e.step % plan.length]; e.breath = 0;
  }
  /** Whatever lies about: your small puddles, and everybody who stands in front of it and thought they were on the same side. */
  function inhale(e, dt) {
    e.s = 'in'; e.breath += dt; e.inhale = min(1, e.inhale + dt * 1.6); if (e.breath === dt) tell('sniff', { foe: e });
    if (e.inhale > 0.6) draw(e, dt);
    if (e.breath > BREATHE) done(e);
  }
  function draw(e, dt) {
    const n = nose(e);
      for (const s of w.splats) if (s.r < 5.5 && s.t < 5 && hypot(s.p.x - n.p.x, s.p.z - n.p.z) < 13) { s.t = 99; const x = ports(e).find((p) => !p.dead && !p.idle && p.hp < p.max); if (x) x.hp = min(x.max, x.hp + 6); tell('slurp', { foe: e, p: s.p.clone() }); }
      for (const o of w.foes) if (g.here(o) && g.small(o) && !o.pull && o.d > 14 && e.belly.length < 6 && o.p.distanceTo(n.p) < 12) {
        o.p.lerp(n.p, min(1, dt * 5)); o.a = Math.atan2(o.p.z, o.p.x); o.d = hypot(o.p.x, o.p.z); o.y = max(2, o.p.y); o.daze = max(o.daze, 0.6); o.sail = false; if (o.kind === 'floater') o.kind = 'runner';
        if (o.p.distanceTo(n.p) < 3.5) { o.dead = true; e.belly.push(o.kind); tell('swallowed', { foe: e, who: o, p: n.p.clone() }); }
      }
  }
  /** Three of the crew are thrown out first, right in front of your nose. They would like to go with you. */
  function lastBreath(e) {
    e.final = 1; e.dizzy = 1.4; e.breath = 0; e.wind = 0; e.belly.length = 0; w.shake = 1; for (const x of w.throws) if (x.by === e) x.dead = true;
    w.boss.line = 'It takes a very deep breath. Feed it.'; tell('lastBreath', { foe: e, line: w.boss.line, p: e.p.clone() }); spill(at(e, 14, 6, 0), 5);
  }
  function deep(e, dt) {
    e.breath += dt; if (e.breath < DEEP) { e.s = 'in'; e.wind = 0; e.inhale = min(1, e.inhale + dt * 1.5); draw(e, dt); return; }
    e.volley = 'return'; e.inhale = max(0, e.inhale - dt * 3); if (!g.windUp(e, dt, 0, 1.6, 1.7)) return; // a hiccup of its own
    const riders = e.belly.splice(0); for (const z of [-3, 0, 3]) g.toss(e, nose(e).p.clone(), V(0, 6.2, z), 18, true, { rider: riders.pop() ?? 'runner' }); e.breath = 0;
  }
  function choke(e, big) { const n = nose(e); e.dizzy = big ? 3.8 : 1.6; e.inhale = 0; e.timer = 0; e.breath = 0; tell('choke', { foe: e, p: n.p.clone() }); w.shake = max(w.shake, 0.7); if (e.belly.length) { spill(n.p, e.belly.length); e.belly.length = 0; } done(e, false); e.timer = 0; }

  function takes(e, x, n, by) {
    if (e.final) {
      const p = ports(e).find((o) => !o.dead), end = () => { tell('choke', { foe: e, p: nose(e).p.clone() }); if (x === p) return 999; g.struck(p, 999, 'return'); return 0; };
      if (x === p && n >= 900) return n; if (e.breath < BIG) return 0; // it has to be really full first, and everybody has to see it
      if (by === 'goop' ? n > 10.5 : by === 'return') return end();
      if (by === 'snipe') { tell('hiccup', { foe: e, p: x.p.clone() }); e.dizzy = 0.8; if (++e.hiccups >= 3) return end(); return x === p ? min(5, x.hp - 1) : 0.001; }
      return x === p ? n * 0.5 : 0;
    }
    if (x.id === 'nose') {
      const p = ports(e).find((o) => !o.dead && !o.idle), pass = (much) => { if (p) g.struck(p, much, 'return'); return 0.001; };
      if (e.inhale > 0.3) { if (n > 10 && by !== 'acid' && by !== 'snipe') { choke(e, true); return pass(n * 1.6); } if (by === 'snipe') { choke(e, false); return pass(10); } return 0; }
      if (e.glint > 0 && (by !== 'acid' || (e.drops = (e.drops ?? 0) + 1) > 6)) { e.drops = 0; e.glint = 0; e.wind = 0; e.dizzy = 1.8; tell('misfire', { foe: e, p: x.p.clone() }); done(e, false); e.timer = 0; return pass(10); }
      return 0;
    }
    if (e.phase === 3 && !e.final && x.hp - n <= x.max / 2 && ports(e).filter((o) => !o.dead).length === 1) { lastBreath(e); return max(0.01, x.hp - x.max / 2); }
    if (n >= 30) { e.dizzy = max(e.dizzy, 1.8); return n; } // its own goop, with interest
    const open = x.open > 0.4; return by === 'return' ? n * 1.1 : by === 'bomb' ? n * 1.5 : by === 'goop' ? n * (open ? 1.4 : 0.5) : by === 'snipe' ? n * (open ? 1.1 : 0.35) : n * (open ? 0.8 : 0.1);
  }
  function lost(e, x) { spill(x.p, 3); e.dizzy = max(e.dizzy, 1.2); }
  const over = (e) => e.parts.every((x) => x.dead || x.counts === false);
  return { enter, act, pose, takes, lost, over, body: (e, p, r) => hypot(p.x - e.p.x, p.z - e.p.z) < 4.2 + r && p.y < 13 };
}
