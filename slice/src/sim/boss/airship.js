// The Good Ship Enough. A village that has had enough and took everything along.
//
// 1  Seven balloons b0..b6 (open 1: acid reaches it, 0.4: only the longshot does). The ship swings in and out and lets parties
//    down. Every balloon that pops tips two of the crew over the rail, and the ship hangs crooked and lower.
// 2  Low and lopsided. Three hatches h0..h2 open one after the other. Hurt one while it aims and it chokes on its own shot.
//    Goop in the hinge keeps a hatch open: e.parts[i].goo > 0 seconds.
// 3  The mayor's long johns ('johns') carry everything, and the crew at the 'rail' blows air into them. e.aboard 0..5 is how many are
//    at it. Breathe them off the deck, then nobody blows and the trousers sag: e.sag 0..1. Furniture flies as long as there are hands.
//
// foe.volley  which attack is on its way: 'pods' | 'ballast' | 'hatch' | 'chairs'
import { KIND } from '../../core/config.js';
import { V, clamp, max, min, sin } from '../../core/math.js';

export const PHASES = [
  { name: 'All aboard', line: 'Seven balloons. Somebody counted.', cap: 12, again: 6, list: [
    [6, 'rush', 7, { a: -0.8 }], [10, 'gold', 1, { side: 1 }], [14, 'floater', 6, { a: 0.7, spread: 0.7, d: 28, y: 13, gap: 0.6 }], [21, 'rush', 8, { a: 0.8, form: 'row' }], [27, 'clear', 4]] },
  { name: 'All hands on the flaps', line: 'Lower than planned. They open the windows.', cap: 12, again: 2, list: [
    [3, 'floater', 6, { a: -0.7, spread: 0.6, d: 27, y: 12, gap: 0.5 }], [9, 'rush', 8, { a: 0.8 }], [16, 'glider', 1, { a: -0.8 }], [21, 'rush', 7, { a: -0.7, form: 'row' }], [25, 'bomb', 1, { a: 0.8 }], [30, 'clear', 4]] },
  { name: 'Women, children and trousers first', line: 'The mayor has given his trousers. Do not laugh.', cap: 13, again: 1, list: [
    [3, 'rush', 10, { a: 0.8, form: 'row', to: 0.2 }], [6, 'brute', 2, { a: -0.7, spread: 0.3 }], [9, 'floater', 7, { a: 0, spread: 0.8, d: 17, y: 16, gap: 0.2, steep: true }], [12, 'glider', 2, { a: 0, spread: 1.8, gap: 2.4 }], [18, 'rush', 10, { a: -0.8, to: 0 }], [22, 'glider', 1, { a: 0.7 }], [27, 'clear', 5]] },
];
// forward, up, side in world units. Measured from the body, so the ring sits on the balloon.
const BALLOONS = [[0, 8.8, -7.7], [0, 8.3, 0], [0, 8.8, 7.7], [0, 14.8, -10.7], [0, 15.4, -3.7], [0, 15.1, 3.7], [0, 14.5, 10.7]];
const HATCH = [-4.8, 0, 4.8], HANDS = 5, UP = 6.5; // hands on deck · seconds until they are all back up the rope

export function make(g, { at, part, spill, stop, twice }) {
  const { w, rnd } = g, { tell } = w, near = (x) => x.p.distanceTo(w.nose.tip) < 29;

  function enter(e, phase) {
    e.clock ??= rnd(6); e.volley = null; e.shots = 0; e.party = 4; e.aboard = HANDS; e.climb = 0; e.sag = 0; e.grip = 0; e.want = null;
    const old = e.parts.length ? e.parts : [...BALLOONS.map((_, i) => part(e, 'b' + i, 2.8, 52)), ...HATCH.map((_, i) => part(e, 'h' + i, 1.9, 205, { idle: true, counts: false, goo: 0 }))];
    old.forEach((x) => { const mine = x.id[0] === (phase === 1 ? 'b' : phase === 2 ? 'h' : '-'); x.counts = mine; x.idle = !mine; if (!mine && (x.id[0] === 'b' ? phase > 1 : phase > 2)) { x.dead = true; x.open = 0; } });
    e.parts = phase < 3 ? old : [...old, part(e, 'johns', 2.7, 290), part(e, 'rail', 2.6, HANDS, { counts: false })];
    if (phase === 1) e.y = 11;
  }
  function pose(e) {
    e.parts.forEach((x, i) => {
      if (x.id[0] === 'b') { const [f, u, s] = BALLOONS[i]; at(e, f, u + 0.3 * sin(w.t * 1.3 + i * 2), s, x.p); if (!x.dead) x.open = near(x) ? 1 : 0.4; }
      else if (x.id[0] === 'h') at(e, 3.7, -1.2, HATCH[i - 7], x.p);
      else if (x.id === 'johns') at(e, 0, 7.2 - 1.4 * e.sag, 0, x.p);
      else at(e, 2, 2.6, 0, x.p);
    });
  }
  const bomb = (e) => { const p = at(e, 2, -2, rnd(-3, 3)), T0 = 1.5; return g.bomb(p, V(-p.x / T0, (6 - p.y) / T0 + 11 * T0, -p.z / T0), 22); };

  function sail(e, dt) {
    const far = [38, 27, 32][e.phase - 1], swing = [12, 3, 9][e.phase - 1], high = [10.5 - 0.45 * e.parts.filter((x) => x.dead).length, 9, 9.5][e.phase - 1], v = [0.34, 0.5, 0.45][e.phase - 1];
    e.clock += dt * (e.dizzy > 0 ? 0.3 : 1);
    e.d += clamp(far + swing * sin(e.clock * v) - e.d, -dt * 11, dt * 11); e.a += clamp(0.42 * sin(e.clock * v * 0.62) - e.a, -dt * 0.4, dt * 0.4);
    e.sat = max(0, (e.sat ?? 0) - dt);
    e.y += clamp(high + (e.sat > 0 ? -6 : e.dizzy > 0 ? -1 : 0) - e.y, -dt * (e.sat > 0 ? 14 : 5), dt * 3);
  }
  function act(e, dt, go) {
    sail(e, go); if (e.limp > 0) return;
    e.sag += clamp((e.phase === 3 && e.aboard === 0 ? 1 : 0) - e.sag, -dt * 1.5, dt * 1.5);
    [pods, hatches, chairs][e.phase - 1](e, dt);
  }

  // --- 1 ---
  function pods(e, dt) {
    if ((e.party -= dt) <= 0) { e.party = 9; tell('drop', { foe: e, what: 'party' }); for (const s of [-6, -3, 0, 3, 6]) { const p = at(e, 3, -3, s); g.spawn('floater', { a: Math.atan2(p.z, p.x), d: Math.hypot(p.x, p.z), y: p.y, t: -Math.abs(s) * 0.05 }); } }
    e.volley = e.shots % 4 === 3 ? 'ballast' : 'pods';
    if (!g.windUp(e, dt, 4.4, 1.7, 1.7)) return;
    if (e.volley === 'ballast') { w.throws.push(Object.assign(bomb(e), { by: e })); tell('drop', { foe: e, what: 'bomb' }); }
    else for (const s of e.shots < 3 ? [0] : [-4, 4]) g.toss(e, at(e, 3, 0, s), V(0, 6.4, s * 0.5), 20);
    e.shots++; e.timer = twice(e) ? 9 : -0.6;
  }
  // --- 2 ---
  function hatches(e, dt) {
    const list = e.parts.filter((x) => x.id[0] === 'h' && !x.dead); if (!list.length) return;
    for (const x of list) { x.goo = max(0, x.goo - dt); x.open = clamp(x.open + (x === e.want && !(e.dizzy > 0) || x.goo > 0 || (e.dizzy > 0 && x === e.last) ? dt * 4 : -dt * 3)); }
    if (e.dizzy > 0) return;
    if (!e.want) { e.pause = (e.pause ?? 0.8) - dt; if (e.pause > 0) return; e.want = list[e.shots % list.length]; e.last = e.want; e.timer = 0; e.aim = 0; }
    if (e.want.dead) { e.want = null; e.pause = 0.8; e.wind = 0; e.s = 'in'; return; }
    e.volley = 'hatch';
    if (e.aim > 0) { if ((e.aim -= dt) <= 0) { e.want = null; e.pause = 0.7; } return; } // a look at what it did
    if (!g.windUp(e, dt, 0.7, 1.7, 1.4)) return;
    const p = e.want.p; for (const s of [-3, 0, 3]) g.toss(e, p.clone(), V(0, 6.4, s), 19); e.shots++; e.aim = twice(e) ? 0.2 : 1.6; e.timer = -0.6;
  }
  // --- 3 ---
  function chairs(e, dt) {
    const rail = e.parts.find((x) => x.id === 'rail'), johns = e.parts.find((x) => x.id === 'johns');
    rail.hp = rail.max; rail.open = clamp(e.aboard) * 0.5; johns.open = e.aboard ? 0.35 : 1;
    if ((e.climb += dt) > (e.aboard ? 2.6 : UP)) { e.climb = 0; e.aboard = e.aboard ? min(HANDS, e.aboard + 1) : HANDS; } // up the rope again, one by one or all in a row
    if (!e.aboard && e.sag > 0.95 && !e.sitting) { e.sitting = true; e.sat = 1.6; w.shake = 1; w.stop = max(w.stop, 0.12); tell('sitdown', { foe: e, p: at(e, 0, 0, 0).setY(0.2) }); g.sweep(e.p, 9, 'hauler'); } // nobody blows, so the village sits down, on whoever is there
    if (e.aboard) e.sitting = false;
    e.volley = 'chairs'; if (!e.aboard) { e.wind = 0; e.s = 'in'; return; }
    if (!g.windUp(e, dt, 2.4, 1.6, 1.5)) return;
    const n = Math.ceil(e.aboard / 2); for (let i = 0; i < n; i++) g.toss(e, at(e, 2, 2.5, (i - (n - 1) / 2) * 4), V(0, 6.4, (i - (n - 1) / 2) * 2.5), 16, true);
    e.shots++; e.timer = twice(e) ? 9 : -0.6;
  }
  /** One of the crew less. They hold on to each other, which is how five of them end up in one nose. */
  function off(e, how) {
    if (!e.aboard) return null; e.aboard--; e.climb = 0; const p = at(e, 2, 2.6, rnd(-3, 3));
    const o = g.spawn('runner', { a: Math.atan2(p.z, p.x), d: Math.hypot(p.x, p.z), y: p.y, s: 'fall', vy: 7, ...how });
    if (!e.aboard) { tell('overboard', { foe: e }); e.wind = 0; e.s = 'in'; } return o;
  }
  function breathe(e, dt) {
    if (e.phase === 2) return;
    const rail = e.parts.find((x) => x.id === 'rail'); if (!rail || !e.aboard) return;
    const q = rail.p.clone().sub(w.nose.tip), far = q.length(); if (far > 27 || q.normalize().dot(w.nose.aim) < 0.72) return;
    if ((e.grip += dt) < 0.5) return; e.grip = 0; e.flash = 0.5; const o = off(e, {}); if (o) { o.p.copy(rail.p); g.grab(o); }
  }

  function takes(e, x, n, by) {
    if (e.phase === 1) return by === 'goop' ? n * 1.3 : n;
    if (e.phase === 2) {
      if (by === 'goop' && n > 6) { x.goo = 5; x.open = max(x.open, 0.6); }
      const hurt = x.open > 0.3 || by === 'return' ? (by === 'goop' ? n * 1.4 : n) : by === 'snipe' ? n * 0.3 : 0;
      if (hurt && e.want === x && e.s === 'tell' && (e.blow ?? 0) + hurt > 15 && stop(e)) { e.dizzy = 2.2; e.last = x; e.want = null; e.pause = 0.4; e.blow = 0; e.timer = 0; tell('choke', { foe: e, p: x.p.clone() }); return hurt + 10; } // swallowed its own shot
      return hurt;
    }
    if (x.id === 'rail') { if (e.aboard && (by !== 'acid' || (e.drops = (e.drops ?? 0) + 1) % 9 === 0)) { off(e, {}); if (by === 'return' || n > 9) { off(e, {}); off(e, {}); } return 0.01; } return 0; }
    return n * (by === 'goop' ? 1.3 : 1) * (by === 'return' ? 1.2 : e.aboard ? 0.4 : 1);
  }
  function lost(e, x) { if (x.id[0] === 'b') { spill(at(e, 2, 1, x.p.z > e.p.z ? 5 : -5), 2); e.dizzy = 0.9; } if (x.id[0] === 'h') { spill(x.p, 3); e.want = null; e.pause = 1.2; e.goo = 0; } }
  const over = (e) => e.parts.every((x) => x.dead || x.counts === false);
  return { enter, act, pose, takes, lost, breathe, over, body: (e, p, r) => p.distanceTo(e.p) < KIND.airship.size * 0.8 + r };
}
