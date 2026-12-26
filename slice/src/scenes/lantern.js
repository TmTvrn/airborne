// Among the lanterns: an umbrella with a hole in its manners, a spoon that is too shiny, and one too many on top.
import { abs, max, sin } from '../core/math.js';
import { all, bob, eyes, hands, head, hump, lean, line, mouth, press, span, thud, tremble } from './moves.js';

/** It drips. Somebody brings a roof, and roofs have edges. */
const roofs = {
  place: 'lantern', seconds: 5.8, cast: { a: ['runner', 0.4], b: ['runner', 1.9], roof: 'roof' }, props: ['goop:1', 'goop:2'],
  shots: [
    { at: 0, eye: [25.5, 3.6, 0.6], to: [38, 3.7, 0], fov: 26, focus: [37.6, 3.3, 0] },
    { at: 1.75, eye: [22, 2.4, -1], eyeTo: [23.5, 2.6, -0.6], to: [39, 3.6, 1.4], fov: 32, focus: [38, 3, 0], open: 1.7 },
    { at: 4.0, eye: [27, 3.4, -1.4], to: [37, 3.5, 0], fov: 28, focus: [36.8, 3.2, 0] },
  ],
  act(s, t) {
    const wet = t >= 0.85, again = t >= 4.75;
    const sour = all(press(thud(t, 0.85) + thud(t, 4.75)), wet && t < 1.7 ? all(eyes(0.2), hands(0.25, 0.9), tremble(0.1, 50)) : null);
    const happy = t > 2.9 && t < 4.75;
    s.who('a').at(37, 0, t > 1.75 && t < 2.7 ? 0.9 : 0, {}, all(sour, t < 0.85 ? all(head(0, -0.55), hands(0.6, 0.1, 1)) : happy ? all(hands(0.1, 0.6), head(0.12 * sin(t * 5), -0.12), eyes(0.55)) : again ? all(head(0, 0.05), eyes(t > 5.05 ? 0.5 : 0.1), mouth(0)) : null));
    s.who('roof').walk(t, [[1.5, 40.6, 14], [2.9, 40.6, 0.6]], { yaw: 0, roof: 1 });
    // The drop of the beginning lands on the head, the one of the end takes the way over the leaf.
    const sit = (k) => ({ size: [0.42 + 0.18 * k, 0.42 - 0.2 * k, 0.42 + 0.18 * k] });
    if (t < 0.85) s.prop('goop:1').at(36.9, 3.6 + 9 * (1 - line(t, 0.2, 0.85) ** 2), 0, { size: [0.28, 0.42, 0.28] }); else if (t < 2.7) s.prop('goop:1').at(36.95, 3.92, 0.02, sit(1 - 0.9 * line(t, 1.75, 2.7)));
    if (t > 3.5) { const roll = line(t, 3.5, 4.45), fall = line(t, 4.45, 4.75); s.prop('goop:2').at(again ? 36.7 : 40 - 3.1 * roll, again ? 3.92 : 5.75 - 0.5 * roll * roll - 1.4 * fall * fall, again ? -0.05 : 0.3 - 0.3 * roll, again ? sit(1) : { size: 0.42 }); }
  },
  cues: [[0.15, 'drop', { gain: 0.5, rate: 1.5 }], [0.85, 'splash'], [1.0, 'runner:yelp'], [1.7, 'scurry'], [2.1, 'scurry'], [2.5, 'roof:call'], [3.0, 'runner:huff'], [3.5, 'drip'], [3.9, 'drip'], [4.3, 'drip'], [4.75, 'splash'], [5.1, 'boo', { gain: 0.5 }]],
  tune: 'lantern 0.25 E5 D5 B4 . . . G4 A4 B4 D5 E5 . . . E5 D5 B4 . E4 D4 B3',
};

/** The best polished spoon in the whole trunk. Now to show what it can do. */
const cellar = {
  place: 'lantern', seconds: 5.9, cast: { d: 'digger', a: ['runner', 0.4] }, props: ['cloth', 'hole'],
  shots: [
    { at: 0, eye: [27.5, 3.6, -1.8], to: [38, 2.3, 0.5], fov: 28, focus: [37.4, 2.6, 0.6] },
    { at: 2.2, eye: [25, 2.3, 1.4], to: [38, 2.2, 0.2], fov: 27, focus: [37.5, 2.6, 0] },
    { at: 4.15, eye: [27, 3.8, 0.6], to: [38, 1.6, 0], fov: 25, focus: [38, 1, 0] },
  ],
  act(s, t) {
    const rub = t < 1.45, raise = span(t, 1.45, 1.8) - span(t, 2.35, 2.55), knock = hump(t, 2.5, 2.75) + hump(t, 2.8, 3.05), gone = line(t, 3.25, 3.7), peek = span(t, 4.4, 4.65) * (1 - span(t, 5.35, 5.55));
    const up = 1 - gone * gone, side = 0.3;
    s.prop('hole').at(38, 0.02, side, { size: t < 3.05 ? 0.001 : 1.75 * span(t, 3.05, 3.4) });
    s.who('d').at(38, side, 0, { y: -5.2 * (1 - up) + 3.6 * peek, up: 1 }, (p) => {
      // The spoon in front of the belly, then held against the light, then twice on the floor, only to try it.
      p.tool.position.set(-0.75, 0.35 + 0.9 * raise - 0.55 * knock, 0.75 - 0.3 * raise); p.tool.rotation.set(rub ? -0.25 : 0, 0, rub ? 0.12 : 0.05); p.load.scale.setScalar(0.0001);
      p.arm1.rotation.set(-0.25, 0, -1.25 - 1.2 * raise); if (rub) p['arm-1'].rotation.set(-0.35, 0.5, -1.7 + 0.35 * sin(t * 19));
      p.head.rotation.set(rub ? 0.12 : 0, rub ? 0.45 : raise > 0.3 ? 0.35 : 0, rub ? 0.2 : raise > 0.3 ? -0.35 : 0.05); if (t > 3.05 && t < 3.3) { p.eye1.scale.y = p['eye-1'].scale.y = 1.7; p.head.rotation.z = 0.4; }
      if (t > 4.3) { p.head.rotation.set(0, t < 4.95 ? -0.75 : 0.75, 0); p.tool.scale.setScalar(0.0001); }
    });
    if (rub) s.prop('cloth').at(36.6, 3.3 + 0.22 * sin(t * 19), 1.05, { yaw: 0.2, roll: 0.3 * sin(t * 19), size: 0.75 });
    // Nobody has seen anything. Except one.
    if (t > 4.15) s.who('a').at(39.6, 3.6, -1.1, {}, all(head(0, 0.35), t > 5.0 ? all(eyes(1.3), hands(0.9, 0.2, 1)) : null));
  },
  cues: [[0.1, 'scurry'], [0.4, 'scurry'], [0.7, 'scurry'], [1.0, 'scurry'], [1.5, 'glint', { gain: 2.5 }], [1.7, 'digger:call'], [2.65, 'tick', { gain: 2 }], [2.95, 'tick', { gain: 2 }], [3.1, 'crack', { gain: 0.6 }], [3.3, 'digger:yelp'], [3.35, 'drop'], [3.75, 'land', { gain: 0.7 }], [4.45, 'digup', { gain: 0.5 }], [5.4, 'digdown']],
  tune: 'lantern 0.25 E4 . G4 . B4 . D5 E5 . . . B4 A4 G4 E4 E3 . . G4 . F#4 E4',
};

/** Higher than anybody has ever stood. Then a guest arrives who weighs nothing. */
const tower = {
  place: 'lantern', seconds: 5.7, cast: { a: ['runner', 0.4], b: ['runner', 1.4], c: ['runner', 2.6], boss: 'captain', f: ['floater', 0.7] },
  shots: [
    { at: 0, eye: [20, 2, -2], to: [38, 5.6, 0], fov: 40, open: 1.2 },
    { at: 1.6, eye: [28, 13.4, 3], to: [38, 13.2, 0.6], fov: 34, focus: [37.8, 13, 0] },
    { at: 3.35, eye: [21, 1.6, 1], to: [38, 5, 1], fov: 42, open: 1.1 },
  ],
  act(s, t) {
    const fall = line(t, 3.65, 4.35), tip = 0.03 * sin(t * 6) * (1 + max(0, t - 2.9) * 2.5) + 0.12 * span(t, 3.2, 3.6), high = 3.25;
    ['a', 'b', 'c', 'boss'].forEach((n, i) => {
      if (fall > 0) { // each one from where it stood
        const land = 3.65 + 0.28 + 0.13 * i, u = line(t, 3.65, land), z = 1.2 + i * 2.9 * u, down = t >= land;
        s.who(n).at(38 - 0.4 * (i % 2), i ? z * u : 0, 0, { y: high * i * (1 - u * u) + 0.5 * hump(t, land, land + 0.25), daze: down && i ? 1 : 0, s: down || !i ? 'in' : 'fall', roll: down ? 0 : i * u }, down ? press(thud(t, land)) : null); return;
      }
      const lift = i * high, z = tip * lift * 1.1 + 0.12 * sin(t * 6 - i);
      const work = i === 3 ? all(hands(0.55 + 0.1 * sin(t * 9), 1.35), head(t > 1.9 ? -0.5 : 0, t > 1.9 ? -0.35 : -0.1), t > 3.05 ? all(eyes(1.4), mouth(0.8)) : null) : all(hands(1, 0.3), tremble(0.03 + 0.02 * (3 - i), 30 + i * 7), i ? head(0, 0.1) : all(head(0, 0.2), mouth(0.35), lean(0.1)));
      s.who(n).at(38, z, 0, { y: lift, roll: tip * i * 0.7 }, work);
    });
    const glide = span(t, 1.5, 3.05);
    if (t < 3.65) s.who('f').at(38, -5.5 + 5.5 * glide + tip * 13 * glide, 0.7 * (1 - glide), { y: 16.2 - 3.0 * glide, sail: true }, null);
    else s.who('f').at(37.4, 0.6 * (t - 3.65) - 1, 0, { y: max(0, 13.2 - 6.6 * (t - 3.65)), sail: t < 5.65 }, all(head(0.5, 0.5), eyes(1.2)));
  },
  cues: [[0.1, 'runner:huff'], [0.6, 'step'], [1.1, 'captain:call'], [1.7, 'runner:call'], [3.05, 'tick', { gain: 1.6 }], [3.15, 'gasp'], [3.65, 'charge'], [3.95, 'thump'], [4.1, 'thump'], [4.25, 'thump'], [4.4, 'land'], [4.9, 'runner:huff']],
  tune: 'lantern 0.22 E3 . B3 . E4 . G4 . B4 . D5 . E5 . . . . E5 B4 G4 E4 E3',
};

/** Storey by storey, and it really holds. */
const entrance = {
  place: 'lantern', seconds: 5.9, box: 26, cast: { boss: 'tower', a: ['runner', 0.4] },
  shots: [
    { at: 0, eye: [23, 1.6, -5], eyeTo: [20, 1.8, -5], to: [44, 8, 0], toTo: [44, 11, 0], fov: 52, open: 0.7 },
    { at: 2.3, eye: [18, 12, 3], eyeTo: [27, 21.5, 2], to: [44, 14, 0], toTo: [44, 21.5, 0], fov: 42, open: 0.8 },
    { at: 3.75, eye: [22, 2.4, 6], to: [39, 4.4, 4.2], fov: 36, open: 1.2, focus: [36, 3, 5.4] },
    { at: 4.75, eye: [10, 2.4, 6], to: [44, 11.5, 2], fov: 46, open: 0.5 },
  ],
  act(s, t) {
    const parts = Array.from({ length: 5 }, (_, i) => ({ id: `s${i}`, p: s.V(44, 4.3 * i, 0), r: 3, hp: 5, max: 5, open: 0, dead: false })), push = span(t, 4.35, 4.5);
    s.who('boss').at(44, 0, 0, { since: 0, phase: 1, parts, boss: true, foot: 1, tip: 1.2 * push + 1.7 * span(t, 4.7, 5.5) + (t > 4.5 ? 0.25 * sin((t - 4.5) * 9) : 0) });
    const land = t > 0.6 && t < 2.2 ? max(0, sin((t - 0.68) * 28.5)) * 0.4 : 0;
    s.who('a').at(36, 5.4 - 1.1 * span(t, 4.0, 4.3), t < 4.0 ? -0.9 : -1.45, { y: land }, all(head(t > 4.6 ? 0.9 : 0, t < 3.9 ? -0.6 : -0.1), t > 4.1 && t < 4.7 ? hands(0.5, 0.05, -1) : hands(0.1), t > 4.6 ? all(eyes(1.45), mouth(0.5)) : null));
  },
  cues: [[0.68, 'bigfall', { gain: 0.6 }], [0.9, 'land'], [1.12, 'land'], [1.34, 'land'], [1.56, 'land'], [1.9, 'tower:call'], [2.5, 'cheer', { gain: 0.7 }], [4.4, 'tick', { gain: 2 }], [4.6, 'tower:yelp'], [4.7, 'gasp']],
  tune: 'lantern 0.22 E2 . G2 . B2 . D3 . E3 . . E4 . D4 E4 . . . . . B4 . E2',
};

/** Proud. The lamp thinks so too. */
const won = {
  place: 'lantern', seconds: 5.6, cast: { a: ['runner', 0.4], b: ['runner', 1.9] }, props: ['cloth:1', 'cloth:2'],
  shots: [
    { at: 0, eye: [27, 2.2, 7.4], eyeTo: [26.5, 2.4, 7], to: [40, 2.6, 4.4], fov: 31, focus: [39.6, 2, 5], open: 1.8 },
    { at: 2.0, eye: [22.5, 4.6, -5], eyeTo: [24, 5, -4], to: [41, 6.4, 0], fov: 38, focus: [41, 7, 0], open: 1.3 },
    { at: 3.9, eye: [28, 6.8, -4], to: [41, 6.7, -0.2], fov: 31, focus: [41.8, 7, 0], open: 1.6 },
  ],
  act(s, t) {
    // Two of them polish the toes. They were asked to.
    const chin = span(t, 2.1, 2.6), wink = t > 4.35 && t < 4.75;
    s.hero.at(43, 0).act({ tip: [6.4, 3 + 5.6 * chin, -4.6], bend: [5.4, 5 + 1.6 * chin, -1.4], belly: ['runner', 'floater', 'captain'], stuff: 0.6, laugh: 0.15 + 0.65 * chin, lids: wink ? [0.45, 1] : 0.5 - 0.1 * chin, eyes: [t < 3.9 ? -0.1 : 0.12, 0.1], look: [0, 0.3 * chin], strut: 0.35 * sin(t * 6) * chin, also: (p) => { p.body.position.y += 0.35 * chin; p.crests.forEach((x, i) => { x.rotation.z -= 0.35 * chin; x.rotation.x += 0.12 * sin(t * 12 + i); }); } });
    [['a', 5.6, 1], ['b', -4.1, 2]].forEach(([n, z, k], i) => {
      const rub = sin(t * 17 + i * 2), slip = t > 4.95 && i === 0;
      s.who(n).at(39.2, z + 0.25 * rub, Math.PI - (i ? -0.7 : 0.7), {}, all(lean(0.55), hands(0.45 + 0.08 * rub, 0.1), head(i ? 0.5 : -0.5, -0.3 * (t > 1.2 && t < 1.9 ? 1 : 0))));
      if (!slip) s.prop(`cloth:${k}`).at(40.4, 2.0 + 0.12 * rub, z + 0.4 * rub + (i ? 0.7 : -0.7), { roll: 0.3 * rub, yaw: Math.PI, size: 0.75 });
    });
  },
  cues: [[0.1, 'scurry'], [0.4, 'scurry'], [0.8, 'scurry'], [1.2, 'runner:huff'], [2.1, 'heave', { gain: 0.6 }], [2.4, 'cheer', { gain: 0.7 }], [4.35, 'glint', { gain: 3 }], [4.8, 'burp', { rate: 1.2, gain: 0.7 }]],
  tune: 'lantern 0.25 G4 . A4 . B4 . . . E5 . D5 E5 G5 . . . B4 D5 E5 . . E4',
};

/** Up to the ears in somebody's hole, and they have already found a use for it. */
const lost = {
  place: 'lantern', seconds: 5.8, cast: { a: ['runner', 0.4], b: ['runner', 1.9], c: ['floater', 2.4], d: ['captain', 0.4] }, props: ['hole', 'candle'],
  shots: [
    { at: 0, eye: [23, 5.4, -3.4], eyeTo: [25, 5, -3], to: [41, 3.2, 0], fov: 34, focus: [40.5, 3, 0], open: 1.3 },
    { at: 2.2, eye: [28, 4.2, -4], to: [41.4, 3.5, -0.4], fov: 32, focus: [41.8, 3.6, 0], open: 1.7 },
    { at: 3.8, eye: [21.5, 4.4, 2], to: [40, 3.6, 0.4], fov: 38, open: 1.1 },
  ],
  act(s, t) {
    const wriggle = t < 1.9 ? max(0, sin(t * 3.4)) * sin(t * 31) : 0, lids = t > 2.7 && t < 2.85 ? 1 : t > 2.2 && t < 3.8 ? 0.3 : 0.55, set = span(t, 3.3, 3.7);
    s.prop('hole').at(43.4, 0.06, 0, { size: 7.3 });
    s.hero.at(43, 0, 0, { y: -3.7 + 0.16 * abs(wriggle), roll: 0.05 * wriggle }).act({ tip: [7.2, 5.4, -4.2], bend: [5.4, 5.6, -1.4], strain: 0, laugh: 0, lids, eyes: [t > 2.2 && t < 3.8 ? 0.05 : 0.3 * sin(t * 2), t > 3.8 ? 0.35 : 0.05], look: [0, 0], guilt: 0.25, also: (p) => { p.ears.forEach((x, i) => { x.rotation.x += (i ? -1 : 1) * 0.75; }); p.crests.forEach((x) => { x.rotation.z += 0.4; }); } });
    // A table with eyes: a cloth, a plate, a light, and everybody sits down.
    [['a', 37, 4.6, -0.5], ['b', 37, -6.6, 0.6], ['c', 39, 8.6, -0.9]].forEach(([n, x, z, yaw], i) => s.who(n).at(x - 2, z, yaw, { daze: 0 }, all(t < 2.2 ? all(hands(0.85, 0.5), head(0, -0.1)) : null, t > 3.9 ? all(hands(0.4 + 0.12 * abs(sin(t * 12 + i)), 0.1), head(i === 1 ? 0.7 : -0.7, 0.1)) : null, (p, root) => { root.position.y += t < 2.2 ? bob(t, 8 + i, 0.5) : 0; })));
    if (t > 3.0) { s.who('d').walk(t, [[2.95, 41.6, 11], [3.4, 41.6, 3.8]], { y: 0, yaw: -1.1 }, all(hands(0.4, 0.1), head(0, -0.2))); if (set > 0) s.prop('candle').at(41.6, 6.15 + 1.3 * (1 - set), 0, { size: 1.15, roll: 0.05 * sin(t * 7) }).parts.flame.scale.set(1, 1 + 0.25 * sin(t * 25), 1); }
  },
  cues: [[0.3, 'heave', { gain: 0.6 }], [0.8, 'cheer', { gain: 0.6 }], [1.2, 'heave', { gain: 0.6, rate: 1.1 }], [2.75, 'tick', { gain: 2 }], [3.1, 'scurry'], [3.5, 'tick', { gain: 2, rate: 1.5 }], [4.0, 'runner:call'], [4.5, 'burp', { rate: 0.7, gain: 0.4 }]],
  tune: 'lantern 0.27 E4 . D4 . B3 . . A3 B3 . . E3 . . G4 A4 B4 . E4 . E3',
};

export const LANTERN = { roofs, cellar, tower, 'boss:tower': entrance, 'won:lantern': won, 'lost:lantern': lost };
