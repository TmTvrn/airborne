// Behind the side doors: one bad idea each, and only as long as it takes to have it.
import { abs, max, sin } from '../core/math.js';
import { all, bob, eyes, hands, head, hump, lean, line, mouth, press, span, stuffed, thud, tremble } from './moves.js';

/** Dinner is served. Where is dinner? */
const buffet = {
  place: 'glade', seconds: 3.6, cast: { boss: 'captain', a: ['runner', 0.4] }, props: ['plate'],
  shots: [{ at: 0, eye: [23, 3.6, 1], to: [38, 3, 0], fov: 32, open: 1.5 }, { at: 2.0, eye: [18, 3.8, 0], to: [41, 5.4, 0], fov: 39, open: 0.8 }],
  act(s, t) {
    const gone = t >= 1.75, jump = line(t, 1.3, 1.75);
    s.prop('plate').at(37, 0.1, 0, { size: 1.05 });
    s.who('boss').at(37.6, 3.6, gone ? -0.7 - 1.9 * span(t, 2.7, 3.0) : 0, {}, all(gone ? all(eyes(1.4), head(-0.3, 0.3), mouth(t > 2.5 ? 0.1 : 0.9), hands(0.1)) : all(hands(0.5, 0.35, -1), mouth(0.5))));
    if (t > 2.0) s.hero.at(46, -2).act({ tip: [6.2, 6.6, -4.4], bend: [5, 5.8, -1.4], belly: ['runner'], stuff: 0.3, laugh: 0.4 + 0.4 * abs(sin(t * 12)), lids: t > 2.95 ? 0.05 : 0.7, eyes: [t > 2.95 ? -0.35 : 0, -0.3], look: [0, 0] });
    // The dish is honoured. Then the dish is not there any more, only its leaf hair comes down.
    if (!gone) s.who('a').at(37, 0, 0, { y: 0.3 + 0.35 * abs(sin(t * 8)) * (jump ? 0 : 1) + 9 * jump * jump, s: jump ? 'fall' : 'in', size: 0.8 }, jump ? press(-0.35 * jump) : all(stuffed(0.7), hands(0.3, 0.7), eyes(0.35)));
  },
  cues: [[0.3, 'captain:call'], [0.8, 'wardOn'], [1.35, 'sip', { rate: 0.7, gain: 2 }], [1.5, 'runner:yelp'], [1.75, 'gulp'], [2.4, 'tick', { gain: 2 }], [2.8, 'burp']],
  tune: 'glade 0.2 D4 F4 A4 . D5 . . D6 . . . D4 . D3',
};

/** It bounces. Everybody has said that it bounces. */
const boing = {
  place: 'glade', seconds: 3.6, cast: { a: ['runner', 0.4], ball: ['brute', 0.2] },
  shots: [{ at: 0, eye: [22, 3, 0], to: [38, 3.8, 0], fov: 36, open: 1.2 }],
  act(s, t) {
    const land = 1.4, up = t > land ? hump(t, land + 0.1, 2.9) : 0, y = t < land ? 16 * (1 - line(t, 0.7, land) ** 2) : 11 * up;
    const flat = t < land - 0.12 ? 0 : t < land + 0.35 ? 0.82 : 0.82 * Math.exp(-(t - land - 0.35) * 2.5) * Math.cos((t - land) * 14);
    s.who('a').at(37, 0, 0, {}, all(t < 0.75 ? head(0, -0.1) : t < land ? all(head(0, -0.7), eyes(1.4), mouth(0.8)) : all(eyes(1.5), head(0.3 * sin(t * 6), 0)), press(max(-0.3, flat)), (p, root) => { root.position.y -= 2 * max(0, flat); }));
    if (t > 0.6 && t < 2.6) s.who('ball').at(38.6, 0, 0, { y: y, s: 'fall', roll: t * 3, size: 0.75 }, all(stuffed(0.5), press(0.35 * thud(t, land, 0.16))));
  },
  cues: [[0.65, 'drop'], [1.4, 'boing', { gain: 1.6 }], [1.45, 'runner:yelp'], [1.85, 'boing', { gain: 0.5, rate: 1.5 }], [2.15, 'boing', { gain: 0.35, rate: 1.8 }], [2.9, 'runner:huff']],
  tune: 'glade 0.2 D4 . F4 . A4 G#4 . D3 . D5 . A5 . D6 . D4',
};

/** Nice and bright. For a moment one was not alone. */
const lights = {
  place: 'lantern', seconds: 3.8, cast: { a: ['runner', 0.4], b: ['brute', 0.2] }, props: ['candle'], light: { sky: 0.1, dip: 0.5 },
  shots: [{ at: 0, eye: [23, 3.4, 0.6], eyeTo: [24.5, 3.4, 0.4], to: [38, 3.4, 0], fov: 32, focus: [36, 3, 0], open: 1.4 }],
  act(s, t) {
    const out = t > 2.5, near = line(t, 0.6, 2.2), fire = 1 + 0.25 * sin(t * 25);
    s.light(out ? { sky: 0.02, dip: 0.12 } : { sun: [0xffb24d, 2.6 * (0.94 + 0.06 * sin(t * 23))], from: [-30, 10, -14], sky: 0.1, dip: 0.62 });
    s.who('a').at(36, -0.6, 0, {}, all(hands(0.5, 0.05, 1), t > 1.7 ? all(eyes(1.4), head(t > 2.1 ? 0.75 : 0, -0.3), tremble(0.08)) : head(0, 0.1)));
    s.prop('candle').at(35, 2.0, 0.35, { size: 0.9 }).parts.flame.scale.setScalar(out ? 0.001 : 1).y *= fire;
    s.who('b').at(58 - 17.5 * near, 2.6, -0.15, { d: t * 3, y: 0.2 * abs(sin(t * 5)) }, t > 2.2 ? mouth(1) : null);
  },
  cues: [[0.3, 'tick'], [0.9, 'step', { gain: 0.6 }], [1.3, 'step', { gain: 0.8 }], [1.7, 'step'], [2.0, 'gasp'], [2.5, 'spritz', { gain: 3, rate: 0.5 }], [2.75, 'runner:yelp'], [3.1, 'brute:huff']],
  tune: 'lantern 0.24 G4 Bb4 D5 . G2 . G2 . C#5 . . . G2',
};

/** A small one, thrown for fun. It has collected a few things on the way. */
const snowball = {
  place: 'lantern', seconds: 3.8, cast: { a: ['runner', 0.4], b: ['runner', 1.9], c: ['runner', 2.8] }, props: ['yarn'],
  shots: [{ at: 0, eye: [25, 3.2, -4], to: [38, 2.6, -3], fov: 32, open: 1.5 }, { at: 1.5, eye: [19, 2.6, 0], to: [40, 4, 0], fov: 42, open: 1 }],
  act(s, t) {
    const toss = line(t, 0.55, 0.95), back = line(t, 1.9, 3.7), r = t < 1 ? 0.24 : 0.4 + 2.1 * line(t, 1.5, 2.8), z = t < 0.55 ? -2.6 : t < 1.5 ? -2.6 + 14 * toss : 16 - 34 * back;
    const run = t > 2.0;
    if (!run) s.who('a').at(37.4, -3.6, 0.9, {}, all(hands(t < 0.55 ? 0.75 : 0.35, 0.1, 1), t > 1 ? all(hands(0.55, -0.2), mouth(0.5), bobbing) : null));
    else { const me = s.who('a'); me.at(36.6, -3.6 - 13 * line(t, 2.1, 3.7), -1.4, { d: -t * 9 }, all(hands(0.9, 0.4), eyes(1.4), mouth(0.9))); me.e.v.set(0, 0, -7); }
    // Whoever stood in the way is part of it, feet first.
    s.prop('yarn').at(39, r, z, { roll: -z / r, size: r });
    if (t > 1.5) for (const [i, n] of ['b', 'c'].entries()) { const a = -z / r + i * 2.6 + 0.6; s.who(n).at(38.6, z - Math.sin(a) * r * 0.9, i ? 1 : -1, { y: r + Math.cos(a) * r * 0.9 - 1.5, s: 'fall', roll: a, size: 0.8 }, all(eyes(1.4), mouth(0.9))); }
  },
  cues: [[0.55, 'toss'], [1.1, 'runner:huff'], [1.5, 'bowl', { rate: 0.7 }], [1.9, 'bowl', { rate: 0.6 }], [2.0, 'gasp'], [2.2, 'runner:yelp'], [2.5, 'bowl', { rate: 0.5 }], [2.9, 'land']],
  tune: 'lantern 0.2 G5 D5 . . . . G2 G2 Bb2 Bb2 C3 C#3 D3 D3 . G2',
};
const bobbing = (p, root, t) => { root.position.y += bob(t, 9, 0.3); };

/** A present. For you. No, for you. */
const fuse = {
  place: 'storm', seconds: 4, cast: { a: ['runner', 0.4], b: ['runner', 1.9], c: ['floater', 2.8], d: ['captain', 0.3] }, props: ['bomb'],
  shots: [{ at: 0, eye: [21, 3, 0], to: [38, 3, 0], fov: 33, open: 1.3 }, { at: 2.35, eye: [26, 3.4, 4.6], to: [38, 3, 5.2], fov: 30, open: 1.7 }],
  act(s, t) {
    const PASS = [0.5, 1.1, 1.7], spots = [-5.4, -1.9, 1.7, 5.4], hop = PASS.findIndex((p) => t < p + 0.35), i = hop < 0 ? 3 : hop, u = i < 3 ? line(t, PASS[i], PASS[i] + 0.35) : 0, z = spots[i] + (i < 3 ? (spots[i + 1] - spots[i]) * u : 0), boom = t > 3.45;
    ['a', 'b', 'c', 'd'].forEach((n, k) => {
      const has = k === i && !u, rid = k < i || (k === i && u > 0), next = !has && !rid;
      s.who(n).at(38, spots[k], has && k < 3 ? 0.8 : rid ? 0 : k === 3 && !has ? -0.5 : -0.6, { y: rid ? bob(t, 9 + k, 0.25) : 0 }, all(has ? all(hands(0.55, -0.1), eyes(1.35), k === 3 ? all(head(0, t < 2.9 ? 0.45 : -0.05), tremble(0.05)) : mouth(0.8)) : null, next ? hands(0.2, 0.1) : null, rid ? all(hands(t > 2.6 ? 0.88 : 0.1, t > 2.6 ? -0.95 : 0.2), eyes(t > 2.6 ? 0.1 : 1)) : null));
    });
    if (!boom) s.prop('bomb').at(36.6, 2.35 + 1.8 * hump(u, 0, 1), z + (i < 3 && !u ? 0.5 : 0), { roll: u * 6, size: 0.62 * (1 + (t > 2.9 ? 0.12 * abs(sin(t * 20)) : 0)) });
    if (boom) s.light({ dip: t < 3.56 ? 3 : 0.05 });
  },
  cues: [[0.2, 'charge', { gain: 0.6 }], [0.5, 'toss'], [0.8, 'runner:yelp', { gain: 0.6 }], [1.1, 'toss'], [1.4, 'runner:yelp', { gain: 0.6 }], [1.7, 'toss'], [2.1, 'captain:huff'], [2.5, 'tick', { gain: 2 }], [2.8, 'tick', { gain: 2 }], [3.05, 'tick', { gain: 2 }], [3.25, 'tick', { gain: 2 }], [3.45, 'boom']],
  tune: 'storm 0.2 D4 F4 . E4 G4 . F4 A4 . . D5 . D5 . D5 D5 . D2',
};

/** Left. Right. Left. */
const tennis = {
  place: 'storm', seconds: 4, cast: { a: ['runner', 0.4], b: ['captain', 1.9], c: ['runner', 2.8] }, props: ['yarn'],
  shots: [{ at: 0, eye: [22, 3.4, 0], to: [38, 3.3, 0], fov: 32, open: 1.5 }],
  act(s, t) {
    const ball = t < 2.9 ? sin(t * 5.2) : sin(2.9 * 5.2), hit = t > 2.9, side = ball > 0 ? 1 : -1;
    // The one in the middle has a stiff neck. It solves itself.
    [['a', -3], ['b', 0], ['c', 3]].forEach(([n, z], i) => s.who(n).at(38, z, 0, { daze: hit && i === 1 && t > 3.2 ? 1 : 0, y: 0 }, all(head(hit ? (i === 1 ? 0 : i ? -0.9 : 0.9) : 0.95 * Math.tanh(ball * 2.5), hit && i !== 1 ? 0.15 : 0), hit && i === 1 ? all(press(thud(t, 2.95)), lean(-0.3 * thud(t, 2.95, 1))) : null, hit && i !== 1 ? all(eyes(1.35), mouth(0.6)) : null)));
    if (!hit) s.prop('yarn').at(35.5, 4.6 + 1.1 * Math.cos(t * 5.2) ** 2, 13 * ball, { roll: t * 9, size: 0.45 });
    else s.prop('yarn').at(36 - 1.4 * line(t, 2.9, 3.6), max(0.45, 3.4 + 2 * hump(t, 2.9, 3.4) - 6 * line(t, 3.0, 3.6) ** 2), 0.3 * side, { roll: t * 4, size: 0.45 });
  },
  cues: [[0.3, 'swat'], [0.9, 'swat', { rate: 1.1 }], [1.5, 'swat'], [2.1, 'swat', { rate: 1.1 }], [2.6, 'swat'], [2.92, 'thump'], [3.0, 'captain:huff'], [3.3, 'gasp']],
  tune: 'storm 0.3 D4 A4 D4 A4 D4 A4 D4 A4 D4 D5 . D3',
};

/** Soft. Light. Harmless. */
const bless = {
  place: 'heart', seconds: 4, cast: { a: ['runner', 0.4] }, props: ['feather'],
  shots: [{ at: 0, eye: [23.5, 5.4, 1.6], to: [40, 5.2, 2.2], fov: 36, focus: [41, 6.6, 0], open: 1.4 }],
  act(s, t) {
    const itch = line(t, 0.8, 2.3), blow = t > 2.4, u = line(t, 2.4, 2.75), tickle = sin(t * 13);
    s.hero.at(43, 0).act({ tip: blow ? [8.6 - 2 * line(t, 2.9, 3.4), 4.8, -3.6] : [6.2 - 1.3 * itch, 5 + 1.6 * itch, -4.4], bend: [5, 5.6 + 0.5 * itch, -1.4], laugh: blow ? 0.8 : 0.1, lids: blow ? (t < 3.0 ? 1 : 0.05) : 0.25 + 0.65 * itch, eyes: [-0.15, blow ? 0.1 : -0.35], look: [0, blow ? -0.25 : 0.25 * itch], heave: blow ? 0.6 * Math.exp(-(t - 2.4) * 4) : 0.25 * itch, also: (p) => { p.ears.forEach((x) => { x.rotation.z += blow ? 1.1 * Math.exp(-(t - 2.4) * 3) : -0.3 * itch; }); } });
    if (u < 1) s.who('a').at(36.5 - 24 * u, 6.5 - 3 * u, -1.0, { y: 6 * u, s: blow ? 'fall' : 'in', roll: u * 5 }, all(hands(0.68 + 0.05 * tickle, 0.05), blow ? null : eyes(0.5)));
    s.prop('feather').at(36.4 - 16 * u, 2.9 + 5 * u, 5.8 - 4 * u, { roll: -0.45 + 0.12 * tickle + u * 4, size: 0.75 });
  },
  cues: [[0.3, 'runner:call', { gain: 0.6 }], [0.7, 'spritz', { gain: 2 }], [1.1, 'spritz', { gain: 2 }], [1.4, 'heave', { gain: 0.4, rate: 1.4 }], [1.9, 'heave', { gain: 0.6, rate: 1.7 }], [2.4, 'sneeze'], [2.5, 'runner:yelp'], [3.3, 'gasp']],
  tune: 'heart 0.2 C5 D5 C5 D5 E5 F5 E5 F5 G5 A5 G#5 A5 C3 . . . . . C4',
};

/** Not this one. */
const cake = {
  place: 'heart', seconds: 4, cast: { a: ['runner', 0.4] }, props: ['cake'],
  shots: [{ at: 0, eye: [23.5, 3.2, -1], to: [38, 3.4, 0], fov: 32, focus: [37, 2.4, 0], open: 1.4 }, { at: 2.4, eye: [26, 2.6, 0.6], to: [38, 2.8, -0.4], fov: 30, focus: [36.6, 2, 0], open: 1.6 }],
  act(s, t) {
    const reach = span(t, 0.5, 1.5) * (1 - 0.35 * span(t, 2.5, 2.8)), step = span(t, 1.3, 1.6), stamp = thud(t, 2.45, 0.25);
    s.hero.at(46, -2.5).act({ tip: [6.4 + 1.3 * reach, 5 - 0.6 * reach, -3.6], bend: [5, 5.6, -1.2], suck: t < 1.6 ? 0.4 * reach : 0, laugh: t < 2.4 ? 0.3 : 0, lids: t < 2.4 ? 0.3 : 0.05, eyes: [-0.2, -0.45], look: [0, -0.1] });
    s.prop('cake').at(38, 0, 1.4, { size: 0.95 }).parts.flame.scale.set(1, 1 + 0.25 * sin(t * 25), 1);
    // Half as tall as the candle, and both arms wide.
    s.who('a').at(36.4, 3.6 - 2.9 * step, step < 1 ? -1.3 : -0.25, { size: 0.68, y: 0.5 * hump(t, 2.3, 2.45) }, all(step ? all(hands(0.5, 1.25), eyes(1.2), head(0, t > 2.45 ? -0.35 : -0.5), mouth(t > 2.4 && t < 3.3 ? 1 : 0.1), lean(0.2 * stamp)) : null, press(0.25 * stamp)));
  },
  cues: [[0.4, 'sip', { rate: 0.6 }], [0.8, 'sip', { rate: 0.7 }], [1.3, 'scurry', { gain: 2 }], [1.7, 'gasp'], [2.45, 'step', { gain: 1.6 }], [2.5, 'runner:call', { gain: 2, rate: 1.3 }], [3.2, 'burp', { gain: 0.5, rate: 0.7 }]],
  tune: 'heart 0.2 C3 . D#3 . F#3 . G5 . . . . . C5 C5 C5 . . C3',
};

export const DOORS = { buffet, boing, lights, snowball, fuse, tennis, bless, cake };
