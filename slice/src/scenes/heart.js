// In the heart of the trunk: a parade with a hole in its shoe, dinner that has been had, and somebody who looks like you.
import { abs, max, sin } from '../core/math.js';
import { all, bob, eyes, hands, head, hump, lean, line, mouth, press, span, stuffed, thud, tremble } from './moves.js';

/** Everybody looks at the flag. Nobody looks at the floor. */
const parade = {
  place: 'heart', seconds: 5.7, cast: { a: ['runner', 0.4], x: ['brute', 0.2], y: ['brute', 0.2], z: ['packer', 0.2] }, props: ['flag'],
  shots: [
    { at: 0, eye: [20, 2.4, -3], eyeTo: [20, 2.6, 0], to: [40, 4, -2], toTo: [40, 4, 1], fov: 38, open: 1.1 },
    { at: 2.2, eye: [25, 3.4, 1.5], to: [38, 3.6, 1.7], fov: 32, focus: [37, 3, 1.6] },
    { at: 3.75, eye: [23, 1.4, 3], eyeTo: [23, 1.5, 3.6], to: [38, 2.8, 3], toTo: [38, 2.8, 3.6], fov: 36, open: 1.5 },
  ],
  act(s, t) {
    const speed = 2.7, stop = 2.2, z = -5 + speed * Math.min(t, stop) + 0.7, on = t >= 3.55, flat = on ? thud(t, 3.55, 0.3) : 0, mz = (k) => -5 - 7.5 - 8 * k + (t < 3.75 ? speed * 1.28 * t : speed * 1.28 * 3.75 + 3.2 * (t - 3.75));
    const wave = 0.6 + 0.25 * sin(t * 15);
    // He has a moment with his audience. The parade has a schedule.
    if (t < stop) s.who('a').walk(t, [[0, 37, -4.3], [stop, 37, -4.3 + speed * stop]], {}, all(hands(0.55, 0.1), (p) => { p.thigh1.rotation.z *= 1.2; p.head.rotation.z -= 0.25; }));
    else if (!on) s.who('a').at(37, z, 0, {}, all(hands(0.55, 0.1, 1), hands(wave + 0.3, 0.5, -1), head(0.25 * sin(t * 6), -0.15), mouth(0.4), eyes(t > 3.35 ? 1.4 : 0.7), t > 3.35 ? head(-0.6, -0.5) : null));
    else s.who('a').at(36.6, z + 0.2, 0, {}, all(press(0.72 + flat), eyes(1.5), (p, root) => { root.position.y -= 0.9; }));
    const pole = s.prop('flag'); if (!on) pole.at(35.7, 1.8, z + 1.05, { yaw: 0.2, roll: 0.08 * sin(t * 9) }); else pole.at(35.6, 0.2, z + 0.9, { yaw: 0.2, roll: 0.25 + 0.4 * flat });
    if (t < stop) pole.at(35.7, 1.8, -4.3 + speed * t + 0.8, { yaw: 0.2, roll: 0.08 * sin(t * 9) });
    ['x', 'y', 'z'].forEach((n, k) => { const at = mz(k), me = s.who(n); me.at(39.4, at, Math.PI / 2, { d: -at, y: 0.35 * abs(sin(at * 0.9)) }, null); me.e.v.set(0, 0, 3); });
  },
  cues: [[0.3, 'step'], [0.75, 'step'], [1.2, 'step'], [1.65, 'step'], [2.1, 'step'], [2.3, 'cheer', { gain: 0.8 }], [2.6, 'step'], [3.05, 'step'], [3.35, 'gasp'], [3.55, 'land'], [3.65, 'runner:huff'], [4.1, 'land'], [4.6, 'land'], [5.1, 'land']],
  tune: 'heart 0.2 G4 . G4 C5 . C5 E5 . . C5 D5 . D5 E5 . D5 G4 . C3 . . G4 . C5 . C4',
};

/** The most important course, under the largest lid. */
const kitchen = {
  place: 'heart', seconds: 6, cast: { boss: 'captain', a: ['runner', 0.4], b: ['runner', 1.9], c: ['runner', 2.7] }, props: ['cloche', 'plate', 'cake'],
  shots: [
    { at: 0, eye: [23.5, 4, -1], eyeTo: [25, 3.7, -0.6], to: [38, 3, 0], fov: 34, open: 1.4 },
    { at: 2.0, eye: [27, 3.4, 0.6], to: [38, 2.9, 0], fov: 28, focus: [37.5, 2.4, 0] },
    { at: 4.0, eye: [23, 3, 1], to: [38, 3, 0.4], fov: 33, open: 1.4 },
  ],
  act(s, t) {
    const lift = span(t, 1.75, 2.15), burp = t > 3.1 && t < 3.6 ? 1 : 0, shut = span(t, 4.6, 4.85), look = t > 4.0;
    s.prop('plate').at(37.8, 0, 0, { size: 1.15 });
    s.prop('cloche').at(37.8 + 0.9 * lift * (1 - shut), 0.35 + 3.3 * lift * (1 - shut) + 0.12 * thud(t, 4.85, 1), 1.7 * lift * (1 - shut), { roll: 0.62 * lift * (1 - shut), size: 1.12 });
    // Under the lid: no cake, and somebody who knows where it is.
    if (t > 1.7 && shut < 0.95) s.who('c').at(37.8, 0, 0.1, { y: 0.35, daze: 1, size: 0.72 }, all(stuffed(1.5), burp ? all(mouth(1), eyes(0.3), head(0, -0.3)) : t < 2.7 ? all(eyes(0.12), head(0.1, 0.1)) : all(eyes(t > 3.6 ? 1.3 : 1), head(t > 3.6 ? 0.35 * sin(t * 5) : 0, 0)), (p) => { p['arm-1'].rotation.set(0.35, 0, -0.75); p.arm1.rotation.set(-0.35, 0, -0.75); }));
    s.who('boss').at(39.8, 3.7, -0.55, {}, all(hands(lift && !shut ? 0.86 : 0.45, 0.1), head(lift ? -0.15 : 0, lift ? (look ? 0 : 0.35) : -0.25), look && !shut ? all(eyes(1.35), mouth(0.6)) : null, shut ? all(head(0.5, -0.15), hands(0.05, 0.6)) : null));
    [['a', -3.3, 0.7], ['b', -5.4, 0.7]].forEach(([n, z, yaw], i) => s.who(n).at(38.4, z, yaw, { y: t < 1.7 ? 0.35 * abs(sin(t * 9 + i)) : 0 }, all(t < 1.7 ? all(hands(0.55, -0.2), mouth(0.4)) : null, lift ? all(eyes(1.3), mouth(t < 3 ? 0.8 : 0.1), hands(0.1)) : null, look ? head(shut ? -0.7 : 0.1, shut ? -0.1 : 0.1) : null)));
  },
  cues: [[0.3, 'runner:call'], [0.9, 'captain:call'], [1.75, 'wardOn', { gain: 2 }], [2.2, 'flourish'], [2.6, 'gasp'], [3.1, 'burp', { rate: 1.7 }], [3.9, 'boo', { gain: 0.6 }], [4.85, 'wardOff', { gain: 1.6 }], [5.1, 'captain:huff']],
  tune: 'heart 0.24 C4 E4 G4 C5 . E5 G5 . . . . . . D#5 . . . C5 G4 E4 . . C4',
};

/** The plan is simple, everybody has understood it. Everybody. */
const double = {
  place: 'heart', seconds: 6, cast: { boss: 'captain', a: ['runner', 0.4], b: ['runner', 1.9], c: ['glider', 0.4] }, props: ['plan'],
  shots: [
    { at: 0, eye: [22.5, 3.6, -1], eyeTo: [23.5, 3.7, -0.6], to: [37, 3.2, 0], fov: 34, focus: [36, 3, 0], open: 1.4 },
    { at: 1.9, eye: [19, 4.6, 0], eyeTo: [18.6, 4.8, 0], to: [39, 5.2, 0.2], fov: 38, open: 0.7 },
    { at: 4.7, eye: [20.5, 5, 1], to: [40, 5.6, 0.2], fov: 35, open: 0.7 },
  ],
  act(s, t) {
    const rise = span(t, 1.9, 2.9), nod = t > 3.4 && t < 4.4 ? sin((t - 3.4) * 12.5) : 0, seen = t > 4.7;
    s.prop('plan').at(35.6, 0.35, 3.3, { yaw: -0.12, size: 0.92 });
    // Shows with the whole arm what it is that has to be built.
    s.who('boss').at(35.2, -0.4, seen ? 0 : 0.95, {}, all(seen ? all(eyes(1.5), mouth(1), hands(0.1, 0.4)) : all(hands(0.5 + 0.08 * sin(t * 7), 0.1, 1), mouth(max(0, sin(t * 10)) * 0.8))));
    [['a', -3.4, 34.6], ['b', -5.6, 35.4], ['c', -7.6, 36.6]].forEach(([n, z, x], i) => {
      s.who(n).at(x, z, 0.75 + (seen ? 0.7 : 0), {}, seen ? all(head(0.35, -0.65), eyes(1.5), mouth(0.9), tremble(0.08)) : head(0.15, -0.1 + 0.3 * max(0, sin(t * 6 + i * 0.3))));
    });
    // The original finds it a good likeness.
    s.hero.at(47, 0.6, 0, { y: -11 + 11 * rise }).act({ tip: [5.6, 5 + 0.3 * nod, -4.8], bend: [5, 5.6, -1.6], nod: 0, laugh: seen ? 0.9 : 0.12 + 0.3 * span(t, 3.3, 3.6), lids: seen ? (abs(t - 5.35) < 0.09 ? 1 : 0.1) : t < 3.3 ? 0.42 : 0.3, eyes: seen ? [0, 0] : [-0.25, -0.5], look: [0, -0.35 - 0.22 * nod], also: (p) => { p.crests.forEach((x) => { x.rotation.x *= 1 + nod; }); } });
  },
  cues: [[0.2, 'captain:call'], [0.8, 'runner:call'], [1.3, 'captain:call'], [2.0, 'step', { gain: 1.5 }], [2.5, 'step', { gain: 1.5 }], [3.4, 'heave', { gain: 0.35, rate: 1.1 }], [4.0, 'heave', { gain: 0.35, rate: 1.15 }], [4.7, 'gasp'], [4.8, 'charge'], [5.35, 'tick', { gain: 2 }]],
  tune: 'heart 0.25 C4 . E4 . G4 . . C3 . D3 . D#3 . E3 . E3 . . . C5 . . B2 C3',
};

/** It knocks first. Then a part of it falls off. */
const entrance = {
  place: 'heart', seconds: 5.8, cast: { boss: 'double', a: ['runner', 0.4], b: ['runner', 1.9] }, box: 24,
  shots: [
    { at: 0, eye: [25, 2, 0], to: [37, 2.6, 0.4], fov: 32, focus: [36.5, 2.6, 0], light: { dip: 0.5 } },
    { at: 1.35, eye: [13, 2.2, -5], eyeTo: [15, 2.4, -4], to: [46, 10, 0], fov: 50, open: 0.6 },
    { at: 3.4, eye: [19, 15.5, -9], eyeTo: [20.5, 15.8, -8.6], to: [44, 10.4, -1], fov: 42, open: 0.8 },
  ],
  act(s, t) {
    if (t < 1.35) s.light({ dip: 0.55 });
    const far = 60 - 13 * span(t, 1.0, 2.5), stomp = max(0, sin(t * 9)) ** 4 * (t < 1.35 ? 0.4 : 0), tell = t > 2.5 && t < 3.6 ? span(t, 2.5, 3.0) : 0, broke = t > 4.1, kick = broke && t < 4.6 ? 0.9 * Math.exp(-(t - 4.1) * 6) : 0;
    s.who('boss').at(far, 0, 0, { phase: broke ? 2 : 1, boss: true, parts: [], s: tell ? 'tell' : 'in', wind: tell, flash: kick, d: far }); if (t < 2.5) s.who('boss').e.v.set(-5, 0, 0);
    [['a', -1.8], ['b', 1.9]].forEach(([n, z], i) => {
      if (t < 1.35) s.who(n).at(36.5, z, 0, { y: stomp }, all(t > 0.75 ? all(eyes(1.45), head(i ? -0.8 : 0.8, -0.2), mouth(0.4)) : head(0, 0)));
      else s.who(n).at(36.5, z * 5.2, i ? -2.2 : 2.2, { y: 0.3 * abs(sin(t * 8 + i)) }, all(hands(0.95, 0.4), head(0, -0.5)));
    });
  },
  cues: [[0.25, 'land', { gain: 0.5 }], [0.6, 'land', { gain: 0.7 }], [0.95, 'land'], [1.0, 'gasp'], [1.45, 'land'], [1.9, 'land'], [2.35, 'land'], [2.6, 'double:call'], [2.7, 'heave', { rate: 1.3 }], [4.1, 'unplug'], [4.2, 'double:yelp'], [4.5, 'boo'], [4.9, 'runner:huff']],
  tune: 'heart 0.2 C3 . . C3 . . C3 . . C3 D#3 F#3 . G3 . C4 . C5 . . . F#4 F4 E4 D#4 . . C3',
};

/** They brought a piece. It is a very good evening. */
const won = {
  place: 'heart', seconds: 6.2, cast: { a: ['runner', 0.4] }, props: ['cake'],
  shots: [
    { at: 0, eye: [23, 3.2, 3], eyeTo: [23.5, 3.4, 2.6], to: [40, 4.4, 0.8], fov: 38, open: 0.9, focus: [38, 4, 1.6] },
    { at: 2.1, eye: [27.5, 6.4, -4], eyeTo: [28.4, 6.6, -3.6], to: [41, 6.6, -0.1], fov: 32, focus: [42, 7, 0], open: 1.6 },
    { at: 4.3, eye: [23, 3.6, -2], to: [40, 4.8, 0.6], fov: 38, open: 0.9, focus: [38.5, 5, 1] },
  ],
  act(s, t) {
    const touched = span(t, 2.2, 2.6) * (1 - span(t, 3.7, 3.9)), bite = span(t, 4.45, 4.65), gone = t >= 4.65, chew = gone && t < 5.4 ? abs(sin(t * 12)) : 0;
    s.hero.at(43, 0).act({ tip: gone ? [6.6, 4.6, -4.4] : [6.4, 6.8 - 3.2 * bite, -4.6 + 1.2 * bite], bend: [5.2, 5.8, -1.4], belly: ['runner'], stuff: gone ? 0.6 : 0.2, suck: t > 4.4 && !gone ? 1 : 0, gulps: gone && t < 5.3 ? [{ u: 1 - line(t, 4.65, 5.3), kind: 'runner' }] : [], laugh: t < 2.1 ? 0.1 : touched ? 0.5 : gone ? 0.2 + 0.5 * chew : 0.9, lids: t < 2.1 ? 0.35 : touched > 0.2 ? 0.05 : gone ? (t > 5.5 ? 0.08 : 0.8) : 0.3, eyes: t < 2.1 || (t > 4.2 && !gone) ? [-0.2, -0.4] : [0.05, 0.1], look: [0, 0], heave: 0.2 * hump(t, 4.65, 5.0),
      also: (p) => { p.ears.forEach((x) => { x.rotation.z += 0.25 * touched; }); p.head.rotation.x += 0.12 * touched; p.pupils.forEach((x) => { x.scale.setScalar(1 + 0.16 * touched); }); } });
    // Both arms up, twice his own weight. And then without a cake, and without anything.
    const carry = t < 1.7 ? s.who('a').walk(t, [[0, 36.4, 11], [1.7, 36.4, 2.4]], { yaw: Math.PI - 0.7, cake: true }) : s.who('a').at(36.4, 2.4, Math.PI - 0.7, { cake: !gone }, gone ? all(head(0, t > 5.2 ? 0 : -0.5), hands(0.9, 0.3)) : head(0, -0.35));
    if (!gone) s.prop('cake').at(36.4 + 1.2 * bite, carry.e.p.y + 1.75 + 2.6 * bite, carry.e.p.z + 0.4 * bite, { size: 0.86 * (1 - 0.6 * bite), roll: 0.06 * sin(t * 9) });
  },
  cues: [[0.3, 'scurry'], [0.8, 'scurry'], [1.3, 'scurry'], [1.8, 'runner:call'], [2.3, 'oooh'], [2.7, 'cheer', { gain: 0.4 }], [4.4, 'sip', { rate: 0.6 }], [4.7, 'gulp'], [5.0, 'gulp', { rate: 1.2 }], [5.55, 'burp']],
  tune: 'tender 0.27 C5 . E5 D5 C5 . G5 . . E5 . F5 E5 D5 . C5 . . . G4 . C5 E5 . C4',
};

/** Served. */
const lost = {
  place: 'heart', seconds: 5.9, cast: { a: ['runner', 0.4], b: ['runner', 1.9], c: ['runner', 2.7], d: ['floater', 0.9], boss: ['captain', 0.3] }, props: ['plate', 'apple', 'bonds', 'candle:1', 'candle:2', 'cloche'], box: 24,
  shots: [
    { at: 0, eye: [21, 4.6, -3], eyeTo: [22.5, 4.8, -2.6], to: [41, 5.4, 0], fov: 40, open: 0.9 },
    { at: 2.3, eye: [27, 6.6, -3.4], to: [41, 6.2, 0], fov: 32, focus: [42, 7, 0], open: 1.5 },
    { at: 4.0, eye: [17, 4.4, 1], to: [42, 6.4, 0], fov: 44, open: 0.7 },
  ],
  act(s, t) {
    const away = span(t, 4.45, 4.85), lid = 1 - line(t, 4.7, 5.05) ** 2, pop = t > 3.4 ? line(t, 3.4, 3.6) : 0, ay = 6.3 - 6 * pop * pop;
    s.hero.at(43, 0, 0, { y: 0.55, size: 0.86 }).act({ tip: [6.4, 5.0, -4.2], bend: [5.2, 5.6, -1.3], laugh: 0.75 - 0.5 * pop, guilt: 0.3, lids: t > 2.6 && t < 2.75 ? 1 : t > 4.4 ? 0.02 : 0.38, eyes: t < 2.3 ? [0.25 * sin(t * 3), 0] : t < 3.4 ? [0.05, 0] : t < 4.4 ? [-0.2, -0.35] : [0, 0.4], look: [0, 0], also: (p) => { p.crests.forEach((x) => { x.rotation.z += 0.3; }); } });
    s.prop('plate').at(48, 0.1, 0, { size: [5.2, 2.2, 4.4] }); s.prop('bonds').at(43, 0.55, 0, { yaw: Math.PI, size: 0.86 });
    // The apple belongs into the mouth. He spits it out, somebody has to look for it.
    if (pop < 1) s.hero.tie(s.prop('apple'), 0.985).root.scale.setScalar(0.92); else s.prop('apple').at(33.5 - 1.5 * line(t, 3.6, 4.2), 0.9, 4 + 3 * line(t, 3.6, 4.2), { roll: 5 * line(t, 3.6, 4.2), size: 0.9 });
    if (pop > 0 && pop < 1) s.prop('apple').at(37 - 3.5 * pop, ay - 1, 3.4 + 0.6 * pop, { size: 0.9 });
    for (const [k, z] of [[1, -9.6], [2, 9.6]]) s.prop(`candle:${k}`).at(39, 0, z, { size: 2.1 }).parts.flame.scale.set(1, 1 + 0.25 * sin(t * 25 + k), 1);
    [['a', -6.6, 35.5], ['b', -8.6, 37], ['c', 6.2, 35.5], ['d', 8.4, 37], ['boss', 11.4, 38]].forEach(([n, z, x], i) => s.who(n).at(x - 5 * away, z * (1 + 0.55 * away), Math.sign(-z) * 1.9 * (away && away < 1 ? -1 : 1), { y: bob(t, 6 + i * 0.5, t < 4 ? 0.35 : 0.1) }, all(hands(0.55 + 0.3 * abs(sin(t * 9 + i)), 0.15), head(0, t > 4.4 ? -0.6 : -0.2))));
    if (t > 4.2) s.prop('cloche').at(45, 1 + 24 * lid + 0.2 * thud(t, 5.05, 1), 0, { size: 5.1 });
  },
  cues: [[0.3, 'cheer', { gain: 0.7 }], [1.0, 'wardOn'], [1.5, 'wardOn', { rate: 1.1 }], [2.65, 'tick', { gain: 2 }], [3.4, 'unplug'], [3.65, 'bowl'], [3.9, 'runner:yelp'], [4.5, 'drop', { rate: 0.7 }], [5.05, 'wardOff', { gain: 2.4, rate: 0.6 }], [5.1, 'land']],
  tune: 'heart 0.26 C4 . G4 . E4 . C4 . . . D#4 D4 C4 . . G3 . . . C3',
};

/** Before the last evening. Everything it wanted is right there, and so is everybody else. */
const wall = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`w${i}`, [['runner', 'runner', 'captain', 'floater', 'glider', 'runner', 'floater'][i % 7], i * 0.61]]));
const finale = {
  place: 'heart', seconds: 6.4, cast: { ...wall, tiny: ['runner', 0.4], big: ['brute', 0.4], ram: ['ram', 0.7] }, props: ['cake', 'feather'], box: 24,
  shots: [
    { at: 0, eye: [24, 4.6, 0], eyeTo: [27, 4.4, 0], to: [40, 3.6, 0], fov: 32, light: { sky: 0.12, dip: 0.72 }, focus: [38, 3.6, 0] },
    { at: 1.6, eye: [27, 6.8, -4], eyeTo: [28.4, 6.8, -3.6], to: [41, 6.5, 0], fov: 32, focus: [42, 7, 0], open: 1.6 },
    { at: 3.0, eye: [19, 3.4, 0], eyeTo: [17.5, 3.8, 0], to: [41, 4.4, 0], fov: 42, open: 0.8 },
    { at: 4.7, eye: [25.5, 2.9, 1.4], to: [36, 2.6, 0], fov: 32, focus: [35, 2.4, 0], open: 2 },
  ],
  act(s, t) {
    const want = t >= 1.6 && t < 3.0, close = span(t, 3.1, 3.7);
    if (want) s.hero.at(43, 0).act({ tip: [6.6, 5.4 + 0.3 * sin(t * 11), -4.6], bend: [5.3, 5.7, -1.4], suck: 0.25, laugh: 0.3 + 0.7 * span(t, 1.9, 2.4), lids: 0.4 - 0.36 * span(t, 1.8, 2.2), eyes: [0, 0.02], look: [0, 0], also: (p) => { p.pupils.forEach((x) => { x.scale.setScalar(1 + 0.22 * span(t, 1.8, 2.2)); }); p.ears.forEach((x) => { x.rotation.z += 0.4 * span(t, 1.8, 2.2); }); } });
    else {
      s.prop('cake').at(41, 0, 0, { size: 2.1, yaw: 0.2 * t }).parts.flame.scale.set(1, 1 + 0.25 * sin(t * 25), 1);
      if (t > 3.0) {
        // From both sides at once, until there is no cake to be seen.
        for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), to = side * (0.95 + k * 1.75), me = s.who(`w${i}`); me.at(37.6 + (i % 3) * 0.7, to + side * 16 * (1 - close), close < 1 ? -side * 1.4 : 0, { d: -t * 7 }, all(hands(close < 1 ? 0.5 : 0.1, 0.4), t > 3.7 ? head(0, 0.1) : null, press(thud(t, 3.7, 0.2)))); if (close < 1) me.e.v.set(0, 0, 5); }
        s.who('big').at(45, -8 - 12 * (1 - close), 0, { d: t * 5 }); s.who('ram').at(46, 9 + 12 * (1 - close), 0, { d: t * 5 });
      }
      // The smallest one has something to say, with a feather.
      if (t > 4.0) { const go = s.who('tiny').walk(t, [[4.0, 37, 0], [4.55, 34.8, 0]], { yaw: 0, size: 0.68 }, t > 5.1 ? all(hands(0.55, 0.1, 1), mouth(t < 5.7 ? 1 : 0.1), lean(0.25 * hump(t, 5.1, 5.6)), tremble(0.05), eyes(1.25)) : all(tremble(0.1), eyes(1.2))); const up = span(t, 5.1, 5.3); s.prop('feather').at(go.e.p.x - 0.3 - 0.8 * up, 0.5 + 0.7 * up, 0.75, { pitch: 1.1 * up, roll: -0.08, size: 0.8 }); }
    }
  },
  cues: [[0.2, 'glint', { gain: 2.5 }], [0.8, 'oooh', { gain: 0.6 }], [1.8, 'gustIn', { rate: 1.4, gain: 0.4 }], [2.3, 'heave', { gain: 0.5 }], [3.1, 'charge'], [3.7, 'land'], [4.2, 'tick'], [4.4, 'tick'], [5.15, 'runner:call', { gain: 1.6 }], [5.6, 'gasp']],
  tune: 'tender 0.25 C5 E5 G5 . B4 C5 . . E4 . G4 . C3 . C3 D#3 . . . . . G5 F#5 G5 . C3',
};

export const HEART = { parade, kitchen, double, 'boss:double': entrance, 'won:heart': won, 'lost:heart': lost, finale };
