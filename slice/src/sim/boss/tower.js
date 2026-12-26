// Everyone on Top. Four big ones, three gliders and a bomb, in the order in which they lost the argument.
//
// Parts from the bottom up: s0..s3, 'wings' (the gliders) and 'bomb'. Only the lowest living one can be hurt. While it lifts a foot
// (open > 0, side foe.foot -1|1) its part sits on the sole. Enough in one step and the whole pile staggers.
// 1  s0 and s1: one foot, then the other, after a discussion. foe.torn 0..1 is the time it spends hovering over the choice
// 2  s2 and s3: quicker, two steps at a time, and the chief on top throws bombs. Shoot one over their heads and it falls on them
// 3  The gliders run with the bomb. It swells while they come (foe.swell 0..1), and from 0.55 on it is ripe: hit it and it goes off
//    too early. Breathe in at it and the air goes out. They are embarrassed for a while (foe.dizzy)
//
// foe.tip   -1.5..1.5 how far the pile leans to the side        foe.volley  'stomp' | 'bomb' | 'run'
import { FAR } from '../../core/config.js';
import { V, abs, clamp, max, min, sin } from '../../core/math.js';

export const PHASES = [
  { name: 'Left, right, left', line: 'They have to agree on a foot first.', cap: 14, again: 2, list: [
    [4, 'floater', 6, { a: 0.7, spread: 0.6, d: 27, y: 12, gap: 0.6 }], [10, 'rush', 9, { a: -0.8 }], [13, 'gold', 1, { side: -1 }], [15, 'digger', 2, { a: 0.7, spread: 0.6 }], [21, 'dragon', 2, { a: 0, spread: 1.8 }], [28, 'clear', 4]] },
  { name: 'The third one lost a bet', line: 'Up there somebody has bombs. Up there.', cap: 15, again: 1, list: [
    [3, 'rush', 9, { a: 0.8, form: 'row' }], [7, 'glider', 1, { a: -0.8 }], [11, 'floater', 7, { a: -0.7, spread: 0.6, d: 27, y: 12, gap: 0.5 }], [17, 'roof', 3, { a: 0.4, spread: 0.9 }], [22, 'bomb', 1, { a: 0.5 }], [24, 'glider', 2, { a: 0, spread: 1.3, gap: 2.6 }], [28, 'clear', 4]] },
  { name: 'Three volunteers', line: 'Nobody else wanted to carry it.', cap: 14, again: 1, list: [
    [2, 'rush', 10, { a: -0.9, to: -0.1 }], [5, 'glider', 2, { a: 0.7, spread: 0.5, gap: 2.4 }], [8, 'floater', 7, { a: 0.7, spread: 0.6, d: 26, y: 12, gap: 0.5 }], [11, 'digger', 3, { a: 0, spread: 1.8 }], [14, 'rush', 10, { a: 0.8, form: 'row', to: 0.2 }], [17, 'packer', 1, { a: -0.8 }], [19, 'glider', 3, { a: 0, spread: 1.8, gap: 2.4 }], [26, 'clear', 5]] },
];
const RIPEN = 0.026; // how much the bomb swells on every step, so it is ripe at the same spot however fast they run
const TALL = 4.3, STAGGER = 22, CLOSE = 10; // height of one of them · damage in one step that makes the pile stagger, and up close, where the stomp would hit

export function make(g, { at, part, spill, stop }) {
  const { w, rnd } = g, { tell } = w;
  const low = (e) => e.parts.find((x) => !x.dead && x.id !== 'bomb');

  function enter(e, phase) {
    if (!e.parts.length) e.parts = [...[0, 1, 2, 3].map((i) => part(e, 's' + i, 2.7, i < 2 ? 215 : 235)), part(e, 'wings', 2.6, 90), part(e, 'bomb', 3.4, 370)];
    const mine = phase === 1 ? ['s0', 's1'] : phase === 2 ? ['s2', 's3'] : ['bomb'];
    for (const x of e.parts) { x.counts = mine.includes(x.id); x.idle = !x.counts; if (/^s/.test(x.id) && +x.id[1] < (phase - 1) * 2) { x.dead = true; x.open = 0; } }
    e.y = 2; e.steps = 0; e.foot = 1; e.swell = 0; e.lift = 0; e.pair = 0; e.volley = 'stomp'; e.gap = 1; if (phase === 3) { e.d = max(e.d, 46); e.gap = 1.4; }
  }
  function pose(e) {
    let up = 1; const first = low(e);
    for (const x of e.parts) {
      if (x.dead) continue;
      if (x.id === 'bomb') { at(e, 0, up + 3.2, 0, x.p); x.open = e.phase === 3 && e.swell > 0.55 ? 1 : 0; continue; }
      if (x === first && e.lift > 0.1 && e.phase < 3) at(e, 5, 1, 2.8 * e.foot, x.p); else at(e, x === first ? 1.2 : 0, up + 1.6, e.tip * (up / 9), x.p);
      x.open = x === first && e.phase < 3 ? e.lift : 0; x.idle = x !== first || e.phase === 3; up += x.id === 'wings' ? 2.6 : TALL;
    }
  }
  function act(e, dt, go) {
    e.tip *= 1 - min(1, dt * 1.1); if (e.limp > 0) { e.lift = max(0, e.lift - dt * 4); e.d += clamp(40 - e.d, -dt * 12, dt * 9); return; }
    if (e.dizzy > 0) { e.lift = max(0, e.lift - dt * 5); e.swell = max(0, e.swell - dt * 2); if (e.reel) e.d = min(46, e.d + dt * 7); return; } e.reel = 0;
    if (e.phase === 3) return run(e, dt, go);
    walk(e, dt, go);
  }
  // Two steps forward, a foot in the air, a pause for the committee, the stomp.
  function walk(e, dt, go) {
    if ((e.gap -= dt) > 0) { e.lift = max(0, e.lift - dt * 6); e.s = 'in'; e.d = max(14, e.d - go * (e.phase === 1 ? 5 : 6)); e.a += clamp(0.45 * sin(w.t * 0.21 + e.seed) - e.a, -dt * 0.05, dt * 0.05); return; }
    if (e.volley === 'bomb') {
      if (!g.windUp(e, dt, 0.2, 1.6, 2)) return;
      const p = at(e, 1, e.parts.find((x) => x.id === 'bomb').p.y - 1, 0), T0 = 2; w.throws.push(Object.assign(g.bomb(p, V(-p.x / T0, (6 - p.y) / T0 + 8 * T0, -p.z / T0), 16), { by: e })); tell('drop', { foe: e, what: 'bomb' });
      e.volley = 'stomp'; e.gap = 1; e.timer = -0.6; return;
    }
    if (e.lift === 0) { e.foot = -e.foot; e.steps++; e.timer = 0; tell('foot', { foe: e, side: e.foot }); }
    e.lift = min(1, e.lift + dt * 3); e.torn = clamp(e.timer / 0.6);
    if (!g.windUp(e, dt, e.phase === 1 ? 0.8 : 0.5, e.phase === 1 ? 2 : 1.45, e.d < 20 ? 0 : 1.3)) return;
    const p = at(e, 5, 0, 2.8 * e.foot).setY(0.1); tell('stomp', { foe: e, p }); e.wise = max(0, e.wise - 1);
    if (e.d < 20) g.hurtYou(p, e); else for (const z of e.phase === 1 ? [0] : [-2.5, 2.5]) g.toss(e, p.clone().setY(3), V(0, 6, z), 17, true); // far away it only kicks up what lies around
    e.lift = 0; e.d = max(14, e.d - 2.5); e.timer = -0.6; e.tip = clamp(e.tip + e.foot * 0.35, -1.5, 1.5);
    if (e.phase === 2 && ++e.pair % 3 === 0) e.volley = 'bomb';
    e.gap = e.phase === 2 && e.pair % 3 === 1 ? 0.3 : e.phase === 1 ? 1.2 : 1.1;
  }
  // Run with it, all the way. The bomb is ripe long before they arrive, that is the flaw in the plan.
  function run(e, dt, go) {
    if ((e.gap -= dt) > 0) { e.s = 'in'; e.wind = 0; e.swell = max(0, e.swell - dt * 2); e.d = min(50, e.d + go * 14); return; } // back to the start, on tiptoe
    e.volley = 'run'; e.a = clamp(e.a + 0.32 * Math.cos(w.t * 1.1 + e.seed) * go, -0.45, 0.45);
    if (e.d > 24) { e.s = 'in'; e.wind = 0; e.timer = 0; const step = go * (9.5 + 0.9 * min(6, e.steps)); e.d -= step; e.swell = min(0.8, e.swell + step * RIPEN); return; }
    if (g.windUp(e, dt, 0, 1.4, 0)) { tell('boom', { p: e.p.clone().setY(8) }); w.shake = 1; g.hurtYou(e.p, e); e.gap = 2.6; e.d += 4; e.timer = -0.6; e.swell = 0; return; }
    if (e.s === 'tell') { e.d = max(12, e.d - go * 6); e.swell = min(1, e.swell + dt * 0.3); }
  }
  function stagger(e, x) {
    e.dizzy = 1.6; e.lift = 0; e.wind = 0; e.gap = 0.7; e.blow = 0; e.d = min(46, e.d + 1); e.tip = 1.5 * e.foot; w.shake = max(w.shake, 0.6);
    tell('stagger', { foe: e, p: x.p.clone() }); spill(at(e, 1, 9, 2 * e.foot), 2);
  }

  function takes(e, x, n, by) {
    if (e.phase === 3) {
      if (e.swell > 0.55 && (by !== 'acid' || (e.drops = (e.drops ?? 0) + 1) > 4)) { // ripe. It goes off over the heads of everybody who voted for it
        const loss = 26 + 14 * e.swell; e.drops = 0; tell('boom', { p: x.p.clone() }); w.shake = 1; w.stop = max(w.stop, 0.1);
        for (const o of [...w.foes]) if (o !== e && g.here(o) && Math.hypot(o.p.x - e.p.x, o.p.z - e.p.z) < 10) g.harm(o, 14, 'bomb');
        e.dizzy = 1.3; e.gap = 1; e.steps++; e.d += 5; return loss + (by === 'return' ? 14 : 0);
      }
      return by === 'acid' ? n * 0.12 : by === 'return' || by === 'vacuum' ? n : n * 0.4;
    }
    const open = e.lift > 0.3 && !(e.dizzy > 0), hurt = by === 'bomb' ? n * 1.8 : by === 'return' ? n * 0.8 : by === 'acid' ? n * (open ? 0.8 : e.dizzy > 0 ? 0.55 : 0.12) : by === 'snipe' ? n * (open ? 1 : 0.35) : n * (open ? 1.5 : 0.5);
    if ((open && (e.d < 20 ? (e.blow ?? 0) + hurt > CLOSE : (e.blow ?? 0) + hurt > STAGGER && stop(e))) || (by === 'bomb' && !(e.dizzy > 0))) stagger(e, x); // close by it can always be stopped, or the stomp would be unfair
    return hurt;
  }
  function lost(e, x) { if (x.id === 's3') g.gasp(2.6); spill(x.p.clone().setY(5), 3); e.dizzy = 2.2; e.reel = 1; e.lift = 0; e.gap = 1; e.tip = e.foot * 1.5; }
  /** Breathing in lets the air out. */
  function breathe(e, dt) {
    if (e.phase !== 3 || !(e.swell > 0.2) || e.dizzy > 0) return;
    const bomb = e.parts.find((x) => x.id === 'bomb'), q = bomb.p.clone().sub(w.nose.tip), far = q.length(); if (far > 26 || q.normalize().dot(w.nose.aim) < 0.72) return;
    e.swell -= dt * 1.1; e.torn = 0.2; if (e.swell > 0.2) return;
    tell('deflate', { foe: e, p: bomb.p.clone() }); e.dizzy = 2.4; e.gap = 1.6; w.nose.wet = min(1, w.nose.wet + 0.4); g.struck(bomb, 14, 'vacuum');
  }
  const over = (e) => e.parts.every((x) => x.dead || !x.counts);
  const body = (e, p, r) => { const top = 4 + e.parts.filter((x) => !x.dead).length * TALL; return p.y < top && Math.hypot(p.x - e.p.x, p.z - e.p.z) < 2.6 + r && abs(p.y) < FAR; };
  return { enter, act, pose, takes, lost, breathe, over, body };
}
