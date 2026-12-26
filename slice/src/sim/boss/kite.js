// The Long Argument. Seven crews, seven opinions, one dragon.
//
// Parts k0..k6 from front to back, each a knot. foe.p is the head, the rest follows it like a rope. The dead ones drop out, the
// body closes up, gets shorter, faster and angrier. Before every attack two knots quarrel over it (both flicker), then one glows
// (open 1) and strikes. Hurt it enough while it glows and it loses the thread.
//    k0 stones · k1 a net · k2 a party of floaters · k3 a bomb · k4 a hail · k5 one of its gliders · k6 dirt
// 3 begins with the only thing they ever agreed on: straight down the middle, through their own people.
// Every few attacks they agree for once: the whole dragon lines up and swoops down a marked lane. It turns aside when it is hurt enough.
//
// foe.mode    'roam' | 'argue' | 'aim' | 'line' | 'dive' | 'away'       foe.want  index of the knot that strikes, foe.rival the one that wanted to
// w.lanes     [{ a, d, t, s: 'warn' | 'dive', wind }] while it lines up and swoops, the same fields a glider has
// The eighth part is the 'head'. It can only be hit while it lines up or swoops, and that is how a swoop is stopped.
// 1 ends with two knots cut, 2 with five, 3 with all of them. In 3 the last two strike together, out of spite.
import { V, abs, atan2, clamp, cos, hypot, max, min, sin } from '../../core/math.js';

export const PHASES = [
  { name: 'On the one hand', line: 'Seven crews, one dragon. They are voting.', cap: 12, again: 3, list: [
    [6, 'rush', 8, { a: 0.8, to: 0.2 }], [12, 'gust', 1, { dir: 1, time: 4 }], [15, 'gold', 1, { side: 1 }], [17, 'floater', 6, { a: -0.7, spread: 0.7, d: 28, y: 13, gap: 0.6 }], [25, 'rush', 8, { a: -0.8, form: 'row' }], [31, 'clear', 4]] },
  { name: 'On the other hand', line: 'Two votes less. It does not go any quieter.', cap: 12, again: 2, list: [
    [4, 'rush', 8, { a: -0.8 }], [11, 'gust', 1, { dir: -1, time: 5 }], [14, 'floater', 7, { a: 0.7, spread: 0.7, d: 28, y: 13, gap: 0.5 }], [20, 'piper', 1, { a: 0.2 }], [22, 'rush', 8, { a: 0.8 }], [30, 'clear', 4]] },
  { name: 'And another thing', line: 'Only the two who started it are left.', cap: 12, again: 2, list: [
    [2.5, 'rush', 14, { a: 0, form: 'row', hold: 34, wait: 8 }], [7, 'glider', 1, { a: 0.8 }], [11, 'gust', 1, { dir: 1, time: 5 }], [13, 'rush', 10, { a: -0.8, form: 'row' }], [16, 'glider', 2, { a: 0.3, spread: 1.4, gap: 2.4 }], [19, 'floater', 7, { a: 0, spread: 1.8, d: 28, y: 13, gap: 0.5 }], [24, 'rush', 10, { a: 0.8 }], [30, 'clear', 4]] },
];
const LINK = 4.1, UNTIL = [2, 5, 7], CUT = 15;

export function make(g, { part, spill, stop }) {
  const { w, rnd } = g, { tell } = w, q = V(), knots = (e) => e.parts.slice(0, 7), alive = (e) => knots(e).filter((x) => !x.dead), gone = (e) => 7 - alive(e).length;

  function enter(e, phase) {
    if (!e.parts.length) { e.parts = Array.from({ length: 7 }, (_, i) => part(e, 'k' + i, 2.1, 68)); e.y = 24; e.parts.forEach((x, i) => x.p.set(e.d + LINK * (i + 1), e.y, 0)); e.parts.push(part(e, 'head', 3, 99, { counts: false, idle: true })); }
    const cut = [0, UNTIL[0], UNTIL[1]][phase - 1]; for (let i = 6; gone(e) < cut; i--) e.parts[i].dead = true; // an evening that starts at a checkpoint
    for (const x of alive(e)) x.hp = x.max *= [1, 1.15, 1.6][phase - 1]; // whoever is left holds on tighter
    e.mode = 'roam'; e.rest = 1.5; e.votes = phase === 3 ? 3 : 0; e.want = e.rival = null; e.clock ??= rnd(9); w.lanes = [];
  }
  function pose(e) {
    let front = e.p; const lead = V().copy(e.p);
    const face = e.parts[7]; face.p.copy(e.p); face.hp = face.max; face.idle = !(e.mode === 'dive' || e.mode === 'line') || e.limp > 0; face.open = face.idle ? 0 : 1;
    knots(e).forEach((x, i) => {
      if (x.dead) { x.p.copy(front); return; }
      q.copy(x.p).sub(lead); if (q.lengthSq() < 0.01) q.set(1, 0, 0); x.p.copy(lead).addScaledVector(q.normalize(), LINK); if (x.p.y < 4) x.p.y = 4; lead.copy(x.p); front = x.p;
      const strikes = e.want === i || (e.both && e.rival === i), flicker = e.mode === 'argue' && (e.want === i || e.rival === i) ? (Math.floor(w.t * 7 + (e.want === i ? 0 : 1)) % 2 ? 0.75 : 0.1) : 0;
      x.open = e.limp > 0 ? 0 : e.mode === 'dive' || e.mode === 'line' ? 0.7 : e.dizzy > 0 ? 0.8 : strikes && e.mode === 'aim' ? 1 : flicker;
    });
  }
  function fly(e, x, y, z, speed, dt) { q.set(x, y, z).sub(e.p); const far = q.length(), step = min(far, speed * dt); if (far > 0.01) e.p.addScaledVector(q.divideScalar(far), step); e.a = atan2(e.p.z, e.p.x); e.d = hypot(e.p.x, e.p.z); e.y = e.p.y; return far < 2; }

  function act(e, dt, go) {
    const angry = 1 + gone(e) * 0.09; w.lanes = [];
    if (e.dizzy > 0 && e.mode !== 'away') { e.mode = 'roam'; e.rest = 1; e.want = null; }
    if (e.mode === 'line' || e.mode === 'dive') return swoop(e, dt, go);
    if (e.mode === 'away') { if (fly(e, 46, 25, 16 * Math.sign(e.lane || 1), 26, go)) { e.mode = 'roam'; e.rest = 1.2; } e.s = 'in'; e.wind = 0; return; }
    // Loops over the clearing, never the same one twice.
    e.clock += go * angry * (e.dizzy > 0 ? 0.3 : 1); const c = e.clock, d = 33 + 7 * sin(c * 0.53), a = 0.62 * sin(c * 0.37);
    fly(e, cos(a) * d, 13 + 4.5 * sin(c * 0.9), sin(a) * d, 13 * angry, go); if (e.limp > 0) return;
    if (e.mode === 'roam') { e.s = 'in'; if ((e.rest -= dt) <= 0) vote(e); return; }
    if (e.mode === 'argue') { if ((e.rest -= dt) <= 0) { e.mode = 'aim'; e.timer = 0; tell('voted', { foe: e, part: e.parts[e.want] }); } return; }
    if (e.parts[e.want]?.dead) { e.mode = 'roam'; e.rest = 0.8; e.wind = 0; e.s = 'in'; return; }
    if (!g.windUp(e, dt, 0.1, [1.5, 1.45, 1.35][e.phase - 1], 1.6)) return;
    strike(e, e.want); if (e.both) strike(e, e.rival); e.timer = -0.6; e.mode = 'roam'; e.want = null; e.rest = [2.1, 1.3, 0.9][e.phase - 1] / angry;
  }
  function vote(e) {
    const list = knots(e).map((x, i) => i).filter((i) => !e.parts[i].dead); if (!list.length) return;
    if (++e.votes % 4 === 0) { e.mode = 'line'; e.lane = e.phase === 3 && e.votes === 4 ? 0.06 : clamp(0.3 * (e.votes % 8 ? 1 : -1) * rnd(0.4, 1.4), -0.5, 0.5); e.timer = 0; tell('lane', { foe: e }); return; }
    e.want = list[Math.floor(rnd(list.length * 0.999))]; e.rival = list.length > 1 ? list[(list.indexOf(e.want) + 1 + Math.floor(rnd((list.length - 1) * 0.999))) % list.length] : null;
    e.both = (e.phase === 3 || g.mode.sly) && e.rival !== null; e.mode = 'argue'; e.rest = 0.9; tell('argue', { foe: e });
  }
  const THINGS = [
    (e, p) => { for (const z of [-1.6, 1.6]) g.toss(e, p.clone(), V(0, 6.4, z), 21); },
    (e, p) => { if (w.plug > 0 || w.throws.some((x) => x.net)) THINGS[0](e, p); else g.toss(e, p.clone(), V(0, 6.4, 0), 18, false, { net: true, hp: 3, r: 2.4 }); },
    (e, p) => { for (let i = 0; i < 5; i++) g.spawn('floater', { a: atan2(p.z, p.x) + (i - 2) * 0.06, d: hypot(p.x, p.z), y: p.y - 2, t: -i * 0.25 }); tell('drop', { foe: e, what: 'party' }); },
    (e, p) => { const T0 = 1.7; w.throws.push(Object.assign(g.bomb(p.clone(), V(-p.x / T0, (6 - p.y) / T0 + 9 * T0, -p.z / T0), 18), { by: e })); tell('drop', { foe: e, what: 'bomb' }); },
    (e, p) => { for (const z of [-4, 0, 4]) g.toss(e, p.clone(), V(0, 6.4, z), 18, true); },
    (e, p) => { g.spawn('glider', { a: atan2(p.z, p.x), d: hypot(p.x, p.z), y: p.y }); },
    (e, p) => { g.toss(e, p.clone(), V(0, 6, 0), 17, true, { dirt: true, r: 1.9 }); },
  ];
  const strike = (e, i) => { const x = e.parts[i]; if (x && !x.dead) THINGS[i](e, x.p); };

  function swoop(e, dt, go) {
    const lane = { a: e.lane, d: e.mode === 'line' ? 58 : e.d, t: e.t, s: e.mode === 'line' ? 'warn' : 'dive', wind: e.wind }; w.lanes = [lane];
    if (e.mode === 'line') {
      const out = e.wind < 0.5 ? 64 : 50; fly(e, cos(e.lane) * out, e.wind < 0.5 ? 17 : 14, sin(e.lane) * out, 34, go); // out and round, so that the whole of it comes head first
      if (g.windUp(e, dt, 0, 2.1, 2.2)) { e.mode = 'dive'; e.s = 'dive'; e.brave = e.phase === 3 && e.votes === 4 ? 34 : 14; tell('dive', { foe: e }); } return;
    }
    // Seven crews, and not one of them looks where they are going.
    e.s = 'dive'; if (e.d < 46) g.sweep(e.p, 5, 'dragon'); const u = clamp(1 - e.d / 50); fly(e, 0, 14 - 9 * u, 0, 23, dt);
    if (e.brave <= 0) { e.mode = 'away'; e.s = 'in'; e.dizzy = 0; tell('veer', { foe: e, p: e.p.clone() }); if (e.slot) e.slot.at = 0; return; }
    if (e.d < 7) { g.hurtYou(e.p, e); e.mode = 'away'; e.s = 'in'; }
  }

  function takes(e, x, n, by) {
    if (e.mode === 'dive' && x.id !== 'head') e.brave -= n * 0.5;
    if (x.id === 'head') { const next = alive(e)[0]; if (next?.hp > 1) next.hp = max(1, next.hp - n * 0.4); if (e.mode === 'dive') e.brave -= by === 'snipe' ? 14 : n; return n; } // it does not count, but it stops the swoop
    const open = x.open > 0.5, hurt = by === 'return' ? n : by === 'bomb' ? n * 1.4 : by === 'goop' ? n * (open ? 1.5 : 0.7) : by === 'snipe' ? n * (open ? 1.2 : 0.6) : n * (open ? 1 : 0.2);
    if (e.mode === 'aim' && e.parts[e.want] === x && (e.blow ?? 0) + hurt > CUT && stop(e)) { e.dizzy = 1.3; e.want = null; e.blow = 0; e.timer = 0; tell('tangle', { foe: e, part: x, p: x.p.clone() }); return hurt + 6; }
    return hurt;
  }
  function lost(e, x) { spill(x.p, 3); e.dizzy = 1.1; e.want = null; e.rest = 1.4; }
  const over = (e) => gone(e) >= UNTIL[e.phase - 1];
  /** Only the weakest ones count, because any two, three and two will do. */
  function left(e) {
    const from = [0, ...UNTIL][e.phase - 1], need = UNTIL[e.phase - 1] - from, open = UNTIL[e.phase - 1] - gone(e);
    return alive(e).map((x) => x.hp / x.max).sort((a, b) => a - b).slice(0, open).reduce((s, x) => s + x, 0) / need;
  }
  return { enter, act, pose, takes, lost, over, left, body: (e, p, r) => p.distanceTo(e.p) < 2.6 + r && abs(p.y - e.p.y) < 4 };
}
