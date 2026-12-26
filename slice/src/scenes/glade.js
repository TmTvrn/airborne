// The glade: a leaf nobody can lift, a parcel for the wrong address, and a balloon with company.
import { abs, clamp, max, sin } from '../core/math.js';
import { all, bob, eyes, hands, head, hump, lean, line, mouth, press, puffed, span, thud, tremble } from './moves.js';

const four = ['a', 'b', 'c', 'd'];

/** Four of them and one leaf. It takes somebody who shouts. */
const rim = {
  place: 'glade', seconds: 5.9, cast: { a: ['runner', 0.1], b: ['runner', 0.9], c: ['runner', 2.2], d: ['runner', 3.7], boss: 'captain' }, props: ['leaf'],
  shots: [
    { at: 0, eye: [23.5, 3.2, -1], eyeTo: [25, 2.9, 0], to: [39, 2.3, 0.4], fov: 29, focus: [38.5, 2, 0] },
    { at: 1.75, eye: [27, 2.5, 5], to: [37, 3.1, 8.4], fov: 27, focus: [36.5, 3, 8.4], open: 3 },
    { at: 2.95, eye: [22, 1.5, 3], eyeTo: [22, 1.7, 3.5], to: [38.5, 4.3, 3], fov: 34, open: 1.8 },
  ],
  act(s, t) {
    const pull = t < 1.7 ? max(0, sin(t * 5.4)) : 0, go = span(t, 3.05, 3.3), walk = 6.6 * span(t, 3.5, 4.6), fly = clamp((t - 4.6) / 0.65), thump = t >= 5.25;
    four.forEach((n, i) => {
      const z = -3.6 + i * 2.3, hop = t > 3 && t < 3.5 ? 1.1 * hump(t, 3.05, 3.45) : 0, over = t > 4.6;
      const look = t > 1.75 && t < 3 ? head(0.8 - i * 0.12, -0.1) : over ? head(0.5, thump ? 0.25 : -0.5 * (1 - fly)) : null;
      const pose = t < 1.7 ? all(hands(0.12, 0.3), lean(0.55 - 0.45 * pull), tremble(0.05 * pull, 60 + i * 3), mouth(pull)) : t < 3 ? all(puffed, look, hands(0.05, 0.25)) : all(hands(1, 0.3), look, mouth(over ? 0.8 : 0.4), eyes(over ? 1.3 : 1));
      if (t > 3.5 && t < 4.6) s.who(n).walk(t, [[3.5, 39.8, z], [4.6, 39.8, z + 6.6]], {}, all(hands(1, 0.3), head(-0.3)));
      else s.who(n).at(39.8, z + walk, 0, { y: hop }, pose);
    });
    // In the end they are so good at it that nobody thinks of the one in front.
    const boss = s.who('boss');
    if (t < 1.75) boss.at(36.5, 14, 0.5); else if (t < 2.3) boss.walk(t, [[1.6, 36.5, 12.2], [2.25, 36.5, 8.4]], { yaw: -0.5 });
    else boss.at(36.5, 8.4 + 0.4 * span(t, 3.2, 3.6), t < 3.2 ? -1.0 : 0.25, t > 2.3 && t < 3.05 ? { s: 'whistle', whistle: 0.4 * span(t, 2.3, 2.6) } : {}, all(t > 2.4 && t < 3.05 ? all(mouth(1), lean(0.3)) : head(0, -0.25), thump ? press(0.42 + thud(t, 5.25, 0.4)) : t > 3.2 ? hands(0.5 + 0.2 * abs(sin(t * 8)), 0.8) : null));
    const leaf = s.prop('leaf');
    if (thump) leaf.at(36.6, 2.0 + 0.6 * thud(t, 5.25), 8.8, { pitch: 0.18, roll: 0.06 * sin(t * 20) * max(0, 5.8 - t) });
    else if (t > 4.6) leaf.at(39.4 - 2.8 * fly, 3.75 + 4 * sin(Math.PI * fly * 0.75) - 4.6 * fly * fly, walk + 2.4 * fly - 0.2, { pitch: 0.2 + 0.5 * sin(fly * 3), roll: 0.5 * sin(fly * 3) });
    else leaf.at(38.4 + 0.9 * go, 0.25 + 0.42 * pull + 3.35 * go + bob(t, 11, 0.12 * go), walk, { pitch: 0.3 - 0.2 * go, roll: 0.03 * sin(t * 47) * pull });
  },
  cues: [[0.15, 'heave', { gain: 0.35, rate: 1.7 }], [0.6, 'step'], [1.3, 'heave', { gain: 0.35, rate: 1.8 }], [1.7, 'step'], [1.75, 'scurry'], [2.35, 'whistle'], [3.05, 'charge'], [3.3, 'toss'], [3.7, 'scurry'], [4.05, 'scurry'], [4.6, 'toss'], [5.25, 'splat', { gain: 0.6 }], [5.3, 'captain:yelp']],
  tune: 'glade 0.2 D4 F4 A4 . D4 F4 A4 . . . . . . D5 A4 F4 D4 . F4 . A4 . D3',
};

/** Three of them wait for the post. It arrives. */
const parcel = {
  place: 'glade', seconds: 5.7, cast: { a: ['runner', 0.4], b: ['runner', 1.6], c: ['runner', 2.9], post: 'hauler' }, props: ['parcel'],
  shots: [
    { at: 0, eye: [25, 4.2, 1], to: [38, 2.9, 0], fov: 27, focus: [38, 3, 0] },
    { at: 1.45, eye: [29, 1.2, -3], to: [42, 13.5, 1], fov: 40, open: 1 },
    { at: 2.25, eye: [24, 2.2, 1.6], eyeTo: [25, 2.2, 1.8], to: [38, 2.7, 0.4], toTo: [38, 2.5, 2.4], fov: 29, focus: [37.6, 2.4, 0] },
  ],
  act(s, t) {
    // They follow a sound in the sky with their arms out, three steps left, three steps right.
    const sway = 2.2 * sin(t * 4.2), hit = t >= 2.75, box = s.prop('parcel'), away = 7 * span(t, 4.3, 5.7), lift = span(t, 3.75, 4.0);
    ['a', 'b', 'c'].forEach((n, i) => {
      const z = (i - 1) * 2.7, waiting = all(head(0.25 * sin(t * 4.2), -0.75), hands(0.72, -0.35), mouth(0.4));
      if (i === 1 && hit) { // still there, underneath
        s.who(n).at(37.6, away, away ? -1.1 : 0, { d: -t * 9, size: 0.86 }, (p) => p.crest.scale.setScalar(0.01));
        if (away) s.who(n).e.v.set(0, 0, 4); s.who(n).seen = lift > 0; return;
      }
      if (t < 1.45) s.who(n).at(38, z + sway, 0, { d: sway * 1.5 }, waiting); if (t < 1.45) s.who(n).e.v.set(0, 0, 3);
      if (t >= 1.45) s.who(n).at(38, z * (hit ? 1.25 : 1), hit ? (i ? 0.55 : -0.55) : 0, { y: hit ? 0.7 * hump(t, 2.75, 3.05) : 0 }, hit ? all(head(i ? -0.9 : 0.9, t > 4.2 ? 0 : 0.3), eyes(t < 4 ? 1.35 : 1), mouth(t < 3.6 ? 0.8 : 0.2), t > 4.4 ? hands(0.93, 0.7, 1) : hands(0.1)) : waiting);
    });
    if (t < 2.4) s.who('post').walk(t, [[0, 46, -16], [1.5, 42, -4], [2.3, 40, 5]], { y: 12 }, null);
    const y = t < 2.05 ? 9.6 : t < 2.75 ? 9.6 * (1 - line(t, 2.35, 2.75) ** 2) : 0.75 * lift + bob(t, 13, 0.14 * lift);
    if (t < 2.05) box.at(s.who('post').e.p.x - 0.4, y, s.who('post').e.p.z, { roll: 0.2 * sin(t * 5) }); else box.at(37.6, y, away, { roll: 0.05 * sin(t * 13) * lift, size: [1 + 0.4 * thud(t, 2.75), 1 - thud(t, 2.75), 1 + 0.4 * thud(t, 2.75)] });
  },
  cues: [[0.1, 'runner:call'], [0.5, 'scurry'], [0.9, 'scurry'], [1.5, 'hauler:call'], [1.95, 'drop'], [2.75, 'land'], [2.85, 'gasp'], [3.8, 'pop', { gain: 0.5 }], [4.3, 'scurry'], [4.6, 'scurry'], [4.9, 'scurry'], [5.2, 'scurry']],
  tune: 'glade 0.2 A4 . D4 . A4 . F4 . . . . . . D3 . . . . . D5 C5 A4 F4 G4 A4 D4',
};

/** Blowing up a balloon: hold on, and hold on to somebody. */
const airship = {
  place: 'glade', seconds: 6.4, cast: { a: ['runner', 0.4], b: ['runner', 1.9], boss: 'captain' }, props: ['balloon', 'rope'],
  shots: [
    { at: 0, eye: [25, 3.4, 3], to: [38, 3.3, 1.4], fov: 30, focus: [37.5, 3.4, 0] },
    { at: 2.7, eye: [22, 2.2, 4], eyeTo: [22, 2.6, 4], to: [38, 4.2, 1.8], toTo: [38, 8, 2], fov: 38, open: 1.6 },
    { at: 4.45, eye: [25.5, 2.4, 6], to: [37, 3.4, 4.6], fov: 30, focus: [36.6, 3, 5.4] },
  ],
  act(s, t) {
    const breath = Math.min(3, Math.floor(t / 0.75) + clamp((t % 0.75) / 0.35)), blow = t < 2.7 && t % 0.75 < 0.4 ? 1 : 0, big = 0.35 + 0.42 * breath, up = 26 * line(t, 2.9, 5.2) ** 2, tug = t > 5.0;
    const at = s.V(37.3, 2.75 + 1.15 * span(t, 2.7, 2.95) + up, 1.15 - 0.9 * span(t, 2.7, 2.95)), low = s.V(0, 0, 0);
    s.prop('balloon').at(at.x, at.y, at.z, { roll: 0.95 - 0.95 * span(t, 2.6, 3), size: big * (1 + 0.04 * sin(t * 30) * blow) });
    s.who('a').at(38, 0, 0.9 * (t < 2.7 ? 1 : 0.6), { y: up * (t > 2.9 ? 1 : 0), s: t > 3 ? 'fall' : 'in' }, t < 2.7 ? all(hands(0.55, -0.25), head(0, -0.1), mouth(blow), lean(-0.2 + 0.35 * blow), press(0.12 * blow)) : all(hands(1, 0.1), eyes(1.4), mouth(1)));
    // The second one only wants to help.
    const grab = span(t, 2.95, 3.25), hang = max(0, up - 1.2);
    s.who('b').at(38, 3.6 - 3.4 * grab, -0.9, { y: t < 3.3 ? 0 : hang - 1.2 > 0 ? hang - 2.2 : 0, s: hang > 2.3 ? 'fall' : 'in' }, t < 2.7 ? all(hands(0.5, 0.1), (p, r) => { p.arm1.rotation.z += 0.5 * sin(t * 16); }, eyes(1.1)) : all(hands(1, 0.15), mouth(0.9), eyes(1.35)));
    // The captain is satisfied. Then the rope is used up.
    const drag = 1.1 * span(t, 5.0, 5.15) + 0.25 * sin((t - 5) * 14) * (tug ? 1 : 0) + 22 * line(t, 5.7, 6.3) ** 2, boss = s.who('boss');
    boss.at(36.6, 5.8, tug ? 0.2 : -0.55 + 0.75 * span(t, 4.4, 4.7), { y: drag, roll: tug ? Math.min(1, (t - 5.0) * 7) * Math.PI : 0, s: tug ? 'fall' : 'in' }, tug ? (p, root) => { root.position.y += 0.3; } : t > 4.5 ? all(hands(0.95, 0.75, 1), head(0, -0.25 + 0.15 * sin(t * 9))) : all(head(-0.3, -0.05 - 0.5 * span(t, 3, 3.6)), hands(0.1, 0.9)));
    if (t > 2.7) { low.set(36.6, tug ? drag + 4.2 : 0.25, 5.5); s.prop('rope').between(low, s.V(37.6, tug ? 34 : max(1.6, hang - 2), 0.4 + 5 * line(t, 4.4, 5.0)), 0.7); }
  },
  cues: [[0.05, 'sip'], [0.75, 'sip', { rate: 0.9 }], [1.5, 'sip', { rate: 0.8 }], [2.25, 'sip', { rate: 0.7 }], [2.95, 'runner:yelp'], [3.3, 'runner:yelp'], [4.5, 'captain:call'], [5.0, 'swat'], [5.05, 'captain:yelp'], [5.7, 'toss'], [5.75, 'captain:yelp']],
  tune: 'glade 0.25 D4 . . F4 . . A4 . . D5 E5 F5 G5 A5 . . . . . F4 D3',
};

/** The ship comes down to the ones who are waiting for it. */
const entrance = {
  place: 'glade', seconds: 5.6, cast: { ship: 'airship', a: ['runner', 0.4], b: ['runner', 1.9], c: ['floater', 0.4] },
  shots: [
    { at: 0, eye: [25, 2.4, -2], to: [37, 3, 0], fov: 28, focus: [36.5, 3, 0] },
    { at: 1.4, eye: [14, 1.6, -4], eyeTo: [16, 1.8, -3], to: [46, 22, 0], toTo: [46, 10.5, 0], fov: 46, open: 0.7 },
    { at: 4.1, eye: [21, 3.2, 1], to: [38, 5.4, 0], fov: 34, open: 0.9 },
  ],
  act(s, t) {
    const down = 1 - span(t, 1.3, 3.5), sit = t > 4.35 ? 1 : 0, y = 12 + 24 * down + 0.7 * sin(t * 2) * (1 - sit) - 5.2 * span(t, 4.1, 4.35);
    const parts = [['b0', -7.7, 8.8, 2.8], ['b1', 0, 8.3, 2.8], ['b2', 7.7, 8.8, 2.8], ['b3', -10.7, 14.8, 2.8], ['b4', -3.7, 15.4, 2.8], ['b5', 3.7, 15.4, 2.8], ['b6', 10.7, 14.8, 2.8]].map(([id, z, up, r]) => ({ id, p: s.V(48, y + up, z), r, hp: 5, max: 5, open: 0, dead: false }));
    s.who('ship').at(48, 0, 0.06 * sin(t), { y: y - 2, phase: 1, parts, boss: true, roll: 0.05 * sin(t * 1.7) + 0.05 * thud(t, 4.35) });
    [['a', -2.2, 0], ['b', 1.4, 0], ['c', 4.6, 0]].forEach(([n, z], i) => {
      const flat = sit && i < 2, shade = span(t, 0.7, 1.1);
      s.who(n).at(36.5, z, 0, {}, flat ? all(press(0.55), eyes(1.4)) : all(head(0, -0.7 * shade), shade ? all(mouth(0.7), hands(t > 3 ? 0.9 + 0.1 * sin(t * 15 + i) : 0.3, 0.4)) : null, sit ? all(head(-0.9, 0.3), eyes(1.4)) : null));
    });
  },
  cues: [[0.8, 'gasp'], [1.5, 'airship:call'], [2.4, 'cheer', { gain: 0.7 }], [4.1, 'drop'], [4.35, 'bigfall'], [4.7, 'runner:huff']],
  tune: 'glade 0.25 D3 . . D3 . . F3 . D3 A3 . F3 . D4 . . . D2',
};

/** Too full to stand, and there is still one left. */
const won = {
  place: 'glade', seconds: 6, cast: { a: ['runner', 0.4], b: ['runner', 1.9], c: ['captain', 0.4] },
  shots: [
    { at: 0, eye: [24, 4.6, -4], eyeTo: [25, 4.6, -3], to: [41, 5.4, 0.5], fov: 36, focus: [38.5, 5, 0], open: 1.1 },
    { at: 3.15, eye: [27, 6.6, -4.4], eyeTo: [28.5, 6.8, -4], to: [41, 6.5, 0], fov: 32, focus: [42, 7, 0], open: 1.7 },
  ],
  act(s, t) {
    const wake = t > 1.9, gulp = line(t, 2.55, 3.4), gone = t > 2.55, guilt = span(t, 3.5, 3.9), crowd = ['runner', 'captain', 'runner', 'glider', 'floater'];
    const suck = t > 2.1 && t < 2.6 ? 1 : 0, belly = gulp >= 1 ? [...crowd, 'runner'] : crowd;
    s.hero.at(43, 0, 0).act({ tip: wake && !guilt ? [7.6, 2.4, -4.6 + 1.6 * line(t, 1.9, 2.2)] : [6.4, 2.2 + 2 * guilt, -4.4], bend: [5, 5, -1.2], belly, stuff: 1, suck, gulps: gone && gulp < 1 ? [{ u: 1 - gulp, kind: 'runner' }] : [], look: [0, 0], guilt: 0, laugh: guilt ? 0.05 : t < 1.9 ? 0.45 + 0.1 * sin(t * 4) : 0.7,
      lids: t < 1.6 ? 1 : wake && !guilt ? [0.75, 0.15] : guilt ? 0.12 + 0.88 * (Math.abs(t - 4.7) < 0.07 || Math.abs(t - 4.95) < 0.07 ? 1 : 0) : [1, 0.5], eyes: guilt ? [t < 4.5 ? 0 : 0.42, t < 4.5 ? 0 : 0.2] : [-0.35, -0.3],
      also: (p) => { p.body.scale.z *= 1.06; if (guilt) { p.head.rotation.y -= 0.35 * span(t, 4.55, 4.75); p.head.rotation.z += 0.12 * guilt; } } });
    if (!gone) s.who('a').walk(t, [[0, 35.6, 9], [1.7, 35.4, 1.4], [1.95, 35.4, 1.4]], { yaw: 0.4 }, wake ? all(eyes(1.5), hands(0.95, 0.5), tremble(0.12), suck ? (p, r) => { r.position.z -= 1.2 * line(t, 2.2, 2.55); r.position.x += 1.4 * line(t, 2.2, 2.55); r.rotation.x = -0.9 * line(t, 2.2, 2.55); } : null) : all(hands(0.45, 0.5), lean(0.35), (p, r) => { r.position.y += bob(t, 8, 0.25); }));
  },
  cues: [[0.1, 'burp', { gain: 0.5, rate: 0.8 }], [0.5, 'tick'], [0.9, 'tick'], [1.3, 'tick'], [1.95, 'runner:yelp'], [2.1, 'sip', { rate: 0.6 }], [3.1, 'gulp'], [4.7, 'tick', { rate: 1.4 }], [4.95, 'tick', { rate: 1.4 }], [5.2, 'burp', { rate: 1.3, gain: 0.7 }]],
  tune: 'tender 0.3 D4 . F#4 A4 . . . . . . F#5 . D5 A4 . . D4',
};

/** Thirty tiny ones and one large parcel. */
const many = Object.fromEntries(Array.from({ length: 28 }, (_, i) => [`n${i}`, [['runner', 'floater', 'runner', 'floater', 'glider', 'runner', 'floater'][i % 7], i * 0.61]]));
const lost = {
  place: 'glade', seconds: 6, cast: { ...many, boss: 'captain' }, props: ['bonds', 'bow', 'flag'], box: 22,
  shots: [
    { at: 0, eye: [20, 2.6, -8], eyeTo: [20, 2.8, -5], to: [40, 5, -1], fov: 40, open: 0.9 },
    { at: 2.7, eye: [27, 7.4, 3], eyeTo: [27, 7.4, 6], to: [40, 8, 2.6], toTo: [40, 8, 5.6], fov: 36, focus: [38, 8.4, 4], open: 1.4 },
    { at: 4.5, eye: [22, 2.6, 13], to: [38, 5.6, 13], fov: 42, open: 0.9 },
  ],
  act(s, t) {
    const z = -6 + 3.1 * t, beat = bob(t, 7.5, 0.3), drop = t > 5.2 ? 1 : 0;
    s.hero.at(41, z, 0, { y: 3.1 + beat - 2.2 * line(t, 5.2, 5.4), roll: 0.05 * sin(t * 7.5), size: 0.82 }).act({ tip: [5.6, 2.6, 2.8], bend: [4.6, 5, 0.6], guilt: 0.5, laugh: 0, lids: t > 3.6 && t < 4 ? 0.95 : 0.42, eyes: [t < 3.7 ? 0.3 : -0.7, -0.1], look: [0, 0], also: (p) => { p.ears.forEach((x) => { x.rotation.z -= 0.35; }); p.crests.forEach((x) => { x.rotation.z += 0.7; }); } });
    for (let i = 0; i < 28; i++) {
      const row = i % 4, col = Math.floor(i / 4), x = 36.6 + row * 3.6, dz = -7 + col * 2.35 + (row % 2) * 1.1, flat = drop && row === 0;
      const p = s.who(`n${i}`); p.at(x, z + dz, 1.35, { y: 0, d: -t * 5 }, flat ? all(press(0.5 * drop), eyes(1.4)) : all(hands(1, 0.25), head(row === 0 && i % 8 === 0 ? -1.2 : 0, -0.2)));
      if (!drop) p.e.v.set(0, 0, 3.1);
    }
    s.who('boss').walk(t, [[0, 35.5, 3.5], [6, 35.5, 22.1]], {}, all(hands(0.75 + 0.2 * sin(t * 15), 0.1, 1), mouth(max(0, sin(t * 7.5)))));
    s.prop('flag').at(35.5, 3.6 + beat * 0.5, z + 9.3, { yaw: 0.3 });
    s.prop('bonds').at(41, s.hero.root.position.y, z, { yaw: Math.PI, roll: s.hero.root.rotation.x, size: 0.82 }); s.hero.tie(s.prop('bow'), 0.78);
  },
  cues: [[0.1, 'jeer'], [0.4, 'step'], [0.85, 'step'], [1.25, 'step'], [1.7, 'step'], [2.1, 'step'], [2.5, 'step'], [2.9, 'step'], [3.6, 'burp', { rate: 0.6, gain: 0.5 }], [4.2, 'step'], [4.6, 'step'], [5.2, 'land'], [5.4, 'gasp']],
  tune: 'glade 0.21 D4 . A3 . D4 . A3 . F4 E4 D4 . A3 . D4 . . . . . . . . . . D3',
};

export const GLADE = { rim, parcel, airship, 'boss:airship': entrance, 'won:glade': won, 'lost:glade': lost };
