// In the storm: music for the feet only, a scarf that was a mistake, and seven opinions on one rope.
import { abs, max, sin } from '../core/math.js';
import { all, bob, eyes, hands, head, hump, lean, line, mouth, press, span, thud, tremble } from './moves.js';

/** Nobody wants to dance. The feet have not been asked. */
const music = {
  place: 'storm', seconds: 6, cast: { p: 'piper', a: ['runner', 0.4], b: ['runner', 0.4], boss: ['captain', 0.2], big: ['brute', 0.3] }, props: ['note:1', 'note:2', 'note:3'],
  shots: [
    { at: 0, eye: [24, 5, 2.4], to: [38, 5, 5], fov: 31, focus: [37.5, 5.4, 5], open: 1.6 },
    { at: 1.4, eye: [25.5, 3.4, -4], to: [38, 2.7, -2.2], fov: 28, focus: [37.6, 2.8, -2.2] },
    { at: 3.4, eye: [18, 2.6, 0], eyeTo: [17, 2.8, 0], to: [40, 4, 0.6], fov: 37, open: 1.1 },
  ],
  act(s, t) {
    const beat = t * 9.4, step = bob(t, 4.7, 0.45), late = t > 3.4;
    s.who('p').at(39, 6.4, 0.35, { playing: t > 0.5 });
    for (let i = 1; i <= 3; i++) { const u = (t * 0.55 + i / 3) % 1; if (t > 0.6) s.prop(`note:${i}`).at(35.5, 5.4 + 3.4 * u + 0.3 * sin(u * 9), 4.4 - 8.5 * u, { roll: 0.3 * sin(u * 12), size: 0.95 * Math.min(1, u * 5, (1 - u) * 5) }); }
    // First the knees, then the hips. The hands still hold the ears shut.
    [['a', -3.7], ['b', -0.8]].forEach(([n, z], i) => {
      const caught = span(t, 1.8, 2.3), wild = span(t, 2.9, 3.4), side = sin(beat / 2), me = s.who(n);
      me.at(38, z + 0.35 * side * caught, 0.5 * side * wild, { y: step * caught * (0.4 + 0.6 * wild), d: -t * 6 * caught }, all(wild > 0.5 ? all(hands(0.75 + 0.22 * sin(beat / 2 + i), 0.75), mouth(0.7), eyes(1.25)) : all(hands(0.86, -0.95), (p) => { p.elbow1.rotation.set(-1.3, 0, 0); p['elbow-1'].rotation.set(1.3, 0, 0); }, eyes(caught ? 1.25 : 0.2)), head(0, caught && wild < 0.5 ? 0.65 : 0), lean(0, 0.22 * side * caught)));
      if (caught) me.e.v.set(-4, 0, 0);
    });
    if (late) {
      s.who('big').at(46, 1.6, 0, { y: 1.1 * abs(sin(beat / 2)), roll: 0.13 * sin(beat / 2), d: 0 });
      const join = span(t, 4.7, 5.0); s.who('boss').at(35.6, 2.6, join ? 0.5 * sin(beat / 2) : 0.95, { y: step * join, d: -t * 5 }, join > 0.5 ? all(hands(0.75 + 0.22 * sin(beat / 2), 0.8), lean(0, 0.2 * sin(beat / 2)), eyes(1.3)) : all(hands(0.55 + 0.12 * abs(sin(t * 17)), 0.1, 1), mouth(abs(sin(t * 11))), head(0, 0.1)));
      if (join) s.who('boss').e.v.set(-4, 0, 0);
    }
  },
  cues: [[0.5, 'tune'], [1.5, 'tune'], [2.0, 'step'], [2.35, 'step'], [2.7, 'step'], [3.0, 'tune'], [3.4, 'oom'], [3.73, 'pah'], [4.06, 'oom'], [4.39, 'pah'], [4.45, 'captain:call'], [4.73, 'oom'], [5.06, 'pah'], [5.1, 'captain:yelp'], [5.4, 'oom']],
  tune: 'storm 0.167 D5 . F5 . A5 . G#5 A5 F5 . D5 . F5 . A4 . D5 . F5 . A5 . G#5 A5 D6 . A5 . F5 . D5',
};

/** One of them holds the wool. It is that kind of wool. */
const loom = {
  place: 'storm', seconds: 5.9, cast: { n: 'netter', a: ['runner', 0.4], b: ['runner', 1.9] }, props: ['yarn', 'rope'],
  shots: [
    { at: 0, eye: [24, 9, 2], to: [39, 9.6, 0], fov: 38, focus: [38, 9.6, 0], open: 1.2 },
    { at: 1.4, eye: [24, 3.2, -1], eyeTo: [25, 3.1, -0.6], to: [38, 3.2, 0.6], fov: 32, focus: [37.8, 2.8, 0] },
    { at: 4.1, eye: [21, 2, 2], to: [38, 3, 3.2], fov: 38, open: 1.3 },
  ],
  act(s, t) {
    const wound = span(t, 2.1, 3.8), spin = t > 1.9 ? 26 * line(t, 1.9, 3.9) ** 1.3 : 0, roll = 13 * line(t, 4.5, 5.8) ** 1.5, r = 0.35 + 1.35 * wound, hit = t > 5.1;
    if (t < 4.1) s.who('n').at(40, 0.3 * sin(t * 2), 0, { y: 7.4 + 0.3 * sin(t * 3), fly: true, s: t < 1.4 ? 'tell' : 'in', wind: t < 1.4 ? 0.35 : 0 });
    const calm = t < 1.9;
    s.who('a').at(38, roll, calm ? 0 : spin, { y: t > 3.9 ? 0.25 * abs(sin(t * 9)) * (t < 4.5 ? 1 : 0) : 0 }, all(calm ? all(hands(0.55, 0.1), head(0, t < 1.7 ? -0.4 : 0.3)) : all(hands(0.1, 0.05), eyes(1.35), mouth(0.6)), (p, root) => { if (roll > 0) { root.position.y += 0.4; root.rotation.order = 'XYZ'; root.rotation.set(roll / 1.7, 0, 0); } }));
    if (t > 1.3) {
      s.prop('yarn').at(37.95 - 0.05 * wound, (calm ? 2.05 : 1.95) + (roll ? 0.35 : 0) + (t > 3.9 && t < 4.5 ? 0.25 * abs(sin(t * 9)) : 0), roll, { yaw: spin, roll: roll / 1.7, size: calm ? 0.42 : r });
      if (calm) s.prop('yarn').root.position.x = 36.9;
      if (t < 4.0) s.prop('rope').between(s.V(37.2, 2.2 + 0.4 * wound * sin(t * 19), 0.9 * r * sin(t * 13)), s.V(39.4, 9, 0.4), 0.45);
    }
    // Whoever only came to look is part of it now.
    if (t > 1.4) s.who('b').at(38, hit ? 5.6 + 0.7 * (roll - 7) : 6.2, hit ? 1.2 : -0.9, { y: hit ? 1.6 * hump(t, 5.1, 5.6) : 0, s: hit ? 'fall' : 'in' }, hit ? null : all(head(0, 0.1), t > 4.1 ? all(eyes(1.4), hands(0.6, 0.8), mouth(0.8)) : t > 2.4 ? all(head(0.25 * sin(t * 13), 0), hands(0.9, 0.3, -1)) : null));
  },
  cues: [[0.15, 'tick'], [0.35, 'tick'], [0.55, 'tick'], [0.75, 'tick'], [0.95, 'tick'], [1.0, 'netter:call'], [1.5, 'drop', { gain: 0.5 }], [2.0, 'toss'], [2.5, 'toss'], [2.9, 'toss'], [3.3, 'toss'], [3.6, 'toss'], [3.0, 'runner:yelp'], [3.95, 'boing'], [4.25, 'boing'], [4.6, 'bowl'], [5.1, 'swat'], [5.15, 'runner:yelp'], [5.3, 'bowl']],
  tune: 'storm 0.2 A4 D5 A4 D5 A4 D5 E5 F5 G5 A5 A#5 A5 A#5 A5 G5 F5 E5 D5 . . . . D4 E4 F4 D3',
};

/** Which way does a kite fly? A vote. */
const kite = {
  place: 'storm', seconds: 5.6, cast: { a: ['runner', 0.4], b: ['runner', 1.9], c: ['runner', 2.8], d: ['runner', 3.3], boss: ['captain', 0.3] }, props: ['rope:1', 'rope:2'],
  shots: [
    { at: 0, eye: [20, 2.8, 0], to: [38, 2.9, 0], fov: 32, open: 1.3 },
    { at: 1.7, eye: [26, 3, 3], to: [37.6, 2.9, 0.4], fov: 27, focus: [36.6, 3, 0.4], open: 2 },
    { at: 3.1, eye: [20, 2.4, 0], to: [38, 2.9, 0], fov: 36, open: 1.2 },
  ],
  act(s, t) {
    const snap = 3.75, gone = t >= snap, u = line(t, snap, snap + 0.45), shift = gone ? 0 : 1.1 * sin(t * 3.3) * (1 + 0.3 * t);
    [['a', -3.4, -1], ['b', -6.1, -1], ['c', 3.4, 1], ['d', 6.1, 1]].forEach(([n, z, side], i) => {
      const down = u >= 1;
      s.who(n).at(38, z + shift + side * 2.6 * u, gone && down ? 0 : -side * 1.35, { y: 1.1 * hump(t, snap, snap + 0.45), s: gone && !down ? 'fall' : 'in', daze: down ? 1 : 0, d: -t * 5 }, gone ? press(thud(t, snap + 0.45)) : all(hands(0.5, 0.05), lean(-0.55 - 0.12 * sin(t * 6.6 + i)), mouth(0.4 + 0.4 * max(0, sin(t * 6.6))), eyes(0.6), tremble(0.03, 50)));
    });
    // The captain stands on the rope, which is not a good place for a captain.
    const hop = gone ? 5.2 * hump(t, snap, 5.0) : 0, spin = gone ? 15 * line(t, snap, 5.0) : 0;
    s.who('boss').at(37.8, gone ? 0 : shift * 0.5, t > 5 ? 0 : spin, { y: (gone ? 0 : 1.45) + hop, s: gone && t < 5 ? 'fall' : 'in', daze: t > 5 ? 1 : 0 }, gone ? press(thud(t, 5.0)) : all(hands(0.2, 1.3 + 0.2 * sin(t * 6.6)), (p) => { p.arm1.rotation.y = 0.5 * sin(t * 6); }, head(t < 1.7 ? 0.8 * Math.sign(sin(t * 3.3)) : 0.5 * sin(t * 8), 0.05), mouth(0.5 + 0.5 * sin(t * 13)), lean(0, 0.18 * sin(t * 6.6))));
    if (!gone) s.prop('rope:1').between(s.V(37.3, 1.95, -7.4 + shift), s.V(37.3, 1.75, shift * 0.5), 1.1).root.updateMatrix();
    if (!gone) s.prop('rope:2').between(s.V(37.3, 1.75, shift * 0.5), s.V(37.3, 1.95, 7.4 + shift), 1.1);
    else if (u < 1) for (const k of [1, 2]) { const side = k === 1 ? -1 : 1; s.prop(`rope:${k}`).between(s.V(37.3, 2 - u, side * (5 + 3 * u)), s.V(37.3, 2.4 + 2.5 * hump(u, 0, 1), side * (1 + 4 * u)), 1.1); }
  },
  cues: [[0.15, 'runner:huff'], [0.6, 'heave', { gain: 0.4, rate: 1.6 }], [1.1, 'runner:huff'], [1.55, 'heave', { gain: 0.4, rate: 1.5 }], [1.8, 'captain:call'], [2.4, 'captain:call'], [2.7, 'heave', { gain: 0.4, rate: 1.7 }], [3.75, 'swat', { gain: 1.6 }], [3.8, 'captain:yelp'], [4.2, 'thump'], [5.0, 'land'], [5.1, 'captain:huff']],
  tune: 'storm 0.21 D4 A3 D4 A3 E4 A3 F4 A3 G4 A3 A4 . B4 . C#5 . . D6 . . . . . . D3',
};

/** The first one stops. The others were not told. */
const entrance = {
  place: 'storm', seconds: 5.8, cast: { boss: 'kite' }, box: 24,
  shots: [
    { at: 0, eye: [10, 3, -5], to: [52, 20, 4], toTo: [46, 13, 0], fov: 54, open: 0.4 },
    { at: 2.2, eye: [18, 6, 0], eyeTo: [20, 7.4, 0], to: [40, 9.4, 0], fov: 46, open: 0.8 },
    { at: 4.15, eye: [14, 7, -3], to: [44, 10, 2], fov: 41, open: 0.5 },
  ],
  act(s, t) {
    // A corkscrew out of the sky that ends in front of the lens.
    const way = (u) => s.V(38 + 24 * u - 0.6 * sin(u * 7), 9 + 15 * u + 1.2 * sin(u * 9), 15 * sin(u * 5.2) * Math.min(1, u * 1.6)), at = 1 - span(t, 0, 3.0) * 0.999;
    const gap = 0.155 - 0.062 * span(t, 3.0, 3.9), p = way(at), next = way(at + 0.03), parts = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, p: way(at + 0.1 + gap * (i + 0.25 - 0.55 * hump(t, 2.95 + i * 0.13, 3.5 + i * 0.13))), r: 2, hp: 5, max: 5, open: t > 4.3 ? 0.5 + 0.5 * sin(t * 7 + i * 2) : 0, dead: false }));
    const roar = t > 2.3 && t < 3.0, push = [0, 1, 2, 3, 4].reduce((k, i) => k + thud(t, 3.05 + i * 0.13, 0.5), 0), yaw = t < 2.6 ? Math.atan2(next.z - p.z, next.x - p.x) * 0.5 : 0;
    s.who('boss').at(p.x - 1.4 * push, p.z, yaw, { y: p.y - 2, phase: 1, parts, boss: true, s: roar ? 'tell' : 'in', wind: roar ? 0.8 : 0, roll: 0.25 * push });
  },
  cues: [[0.2, 'gustIn'], [1.0, 'kite:call'], [2.35, 'kite:yelp', { gain: 1.6 }], [3.05, 'thump'], [3.18, 'thump'], [3.31, 'thump'], [3.44, 'thump'], [3.6, 'captain:call'], [3.9, 'runner:call'], [4.2, 'brute:call'], [4.6, 'captain:call'], [5.0, 'jeer', { gain: 0.6 }]],
  tune: 'storm 0.2 D3 . D3 . F3 . G3 . A3 . C4 . D4 . E4 . . . . . . D4 C4 D4 C4 D4 . D2',
};

/** A fine evening to fly somebody. */
const won = {
  place: 'storm', seconds: 6, cast: { f: ['floater', 0.4], a: ['runner', 1.2] }, props: ['rope', 'bow'],
  shots: [
    { at: 0, eye: [20, 2.2, -4], to: [41, 8.6, 2], fov: 46, open: 0.7 },
    { at: 2.0, eye: [25, 14.2, 5], to: [38, 14.4, 7], fov: 31, focus: [37, 14.4, 7.2], open: 1.7 },
    { at: 3.4, eye: [26.5, 6.8, -4], eyeTo: [28, 6.8, -3.4], to: [41, 6.7, 0], fov: 33, focus: [42, 7, 0], open: 1.6 },
  ],
  act(s, t) {
    const free = t >= 4.1, tug = 0.5 * sin(t * 2.6), guilt = span(t, 4.5, 4.75), side = 7 + 1.5 * sin(t * 1.7);
    s.hero.at(43, 0, 0.1 * sin(t * 1.3)).act({ tip: [6.8, 5.8 + tug - 1.6 * guilt, -4.6], bend: [5.4, 5.4, -1.5], belly: ['glider', 'runner', 'floater', 'runner'], stuff: 0.7, laugh: guilt ? 0.03 : 0.75 + 0.2 * sin(t * 5), lids: guilt ? (abs(t - 5.35) < 0.09 ? 1 : 0.1) : free ? 0.1 : 0.42, eyes: guilt ? [t < 5.1 ? 0 : 0.4, t < 5.1 ? 0 : 0.18] : [-0.3, 0.3], look: [0, free ? 0 : 0.18], also: (p) => { p.ears.forEach((x) => { x.rotation.z -= 0.3 * abs(sin(t * 7)) * (1 - guilt); }); } });
    const y = 11.6 + 1.2 * sin(t * 2.6) + (free ? 9 * (t - 4.1) : 0), nose = s.hero.root.localToWorld(s.V(6.6, 5.6 + tug, -4.4));
    s.who('f').at(37, side, 0.2 * sin(t * 3), { y, sail: true, roll: 0.35 * sin(t * 3.1) }, all(eyes(1.45), mouth(0.9), (p) => { p['arm-1'].rotation.set(0.6, 0, -1.5 + 0.9 * sin(t * 19)); }));
    s.hero.tie(s.prop('bow'), 0.8); s.prop('rope').between(free ? s.V(38, 7 - 5 * line(t, 4.1, 4.5), 5) : nose, free ? s.V(37.6, 8.4 - 7 * line(t, 4.1, 4.5), 7) : s.V(37, y + 0.3, side), 0.55);
    s.who('a').at(37.4, 7.6, -0.5, {}, all(head(0, free ? -0.7 : -0.6), free ? all(eyes(1.4), hands(0.9, 0.4)) : hands(0.55 + 0.4 * abs(sin(t * 8)), 0.2)));
  },
  cues: [[0.2, 'gustIn', { gain: 0.7 }], [1.0, 'cheer', { gain: 0.6 }], [2.1, 'runner:yelp'], [2.7, 'runner:yelp'], [4.1, 'swat'], [4.2, 'runner:yelp', { gain: 0.6 }], [4.6, 'gasp'], [5.35, 'tick', { gain: 2 }], [5.5, 'burp', { rate: 1.3, gain: 0.6 }]],
  tune: 'storm 0.24 D5 . F5 E5 D5 . A5 . G5 . F5 E5 D5 . A4 . . . D4 . . A3 . D4',
};

/** Neatly packed. Special delivery, return to sender. */
const lost = {
  place: 'storm', seconds: 6, cast: { h: 'hauler', n: 'netter', a: ['runner', 0.4], b: ['runner', 1.9], c: ['runner', 2.8], boss: ['captain', 0.3] }, props: ['bonds', 'bow:1', 'bow:2', 'rope:1', 'rope:2'], box: 24,
  shots: [
    { at: 0, eye: [22, 5, -5], eyeTo: [23, 5, -4], to: [41, 6, 0], fov: 38, open: 1.2, focus: [41, 6, 0] },
    { at: 2.1, eye: [27, 6.8, 4], to: [41, 7.1, 0], fov: 31, open: 1.7, focus: [42, 7, 0] },
    { at: 3.6, eye: [13, 2.4, 0], to: [42, 9.4, 0], fov: 46, open: 0.6 },
  ],
  act(s, t) {
    const lift = 9.5 * line(t, 4.1, 5.8) ** 1.6, jerk = t > 3.7 && t < 4.1 ? 0.5 * abs(sin((t - 3.7) * 16)) : 0, y = lift + jerk, swing = 0.12 * sin(t * 4) * line(t, 4.1, 4.5);
    s.hero.at(43, 0, 0, { y, roll: swing }).act({ tip: [6, 3, t > 2.1 && t < 3.6 ? 4 : -3.8], bend: [5, 5.2, t > 2.1 && t < 3.6 ? 1.3 : -1.2], laugh: 0, guilt: 0.35, lids: t > 3.0 && t < 3.15 ? 1 : 0.25, eyes: t < 2.1 ? [0.2, 0] : [0, t < 3.0 ? 0.3 : 0], look: [0, 0], also: (p) => { p.ears.forEach((x) => { x.rotation.z -= 0.3; }); p.crests.forEach((x) => { x.rotation.z += 0.9; }); } });
    s.prop('bonds').at(43, y, 0, { yaw: Math.PI, roll: s.hero.root.rotation.x }); s.hero.tie(s.prop('bow:1'), 0.8);
    s.prop('bow:2').at(43.2, y + 10.3, 0.4, { roll: 0.1 * sin(t * 5), size: 1.7 }); // for the looks
    if (t < 2.1) s.who('n').at(41, 7 - 1.0 * t, 0.5, { y: 6.6 + 0.4 * sin(t * 5), s: 'tell', wind: 0.3 });
    s.who('h').at(43, 0, 0, { y: y + 13 + (t < 3.6 ? 20 : 0), wind: 0, fist: 0 }); if (t > 3.6) for (const k of [1, 2]) s.prop(`rope:${k}`).between(s.V(43, y + 8.6, k === 1 ? -4 : 4), s.V(43, y + 13.6, k === 1 ? -0.5 : 0.5), 1.3);
    [['a', -6.4, 37], ['b', 6.6, 37], ['c', 9.2, 38], ['boss', -9.4, 37.4]].forEach(([n, z, x], i) => s.who(n).at(x, z, t > 4.1 ? 0 : i % 3 ? -2.2 : 2.2, { y: t > 4.3 ? bob(t, 7 + i * 0.6, 0.6) : 0 }, all(head(0, t > 4.1 ? -0.7 : -0.3), t > 4.1 ? all(hands(0.95, 0.55 + 0.25 * sin(t * 13 + i)), mouth(0.6)) : hands(0.15, 0.7))));
  },
  cues: [[0.2, 'tick'], [0.5, 'tick'], [0.8, 'tick'], [1.1, 'snip'], [1.4, 'netter:call'], [3.05, 'tick', { gain: 2 }], [3.7, 'hauler:call'], [3.75, 'heave', { gain: 0.6, rate: 1.4 }], [4.1, 'toss'], [4.4, 'cheer'], [5.0, 'burp', { rate: 0.6, gain: 0.5 }]],
  tune: 'storm 0.24 D4 . F4 . A4 . D5 . . . C5 . A4 . F4 . D4 . A3 . D3 . . D2',
};

export const STORM = { music, loom, kite, 'boss:kite': entrance, 'won:storm': won, 'lost:storm': lost };
