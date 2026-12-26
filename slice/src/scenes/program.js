// Every scene by its id. A scene is a plain description:
//   place, seconds, cast { name: kind | [kind, seed] }, props [names], shots, act(stage, t), cues [[second, sound, options?]], tune
//   shots   [{ at (second), eye, eyeTo?, to, toTo?, fov, fovTo?, focus?, open? (how shallow), tilt?, light?, from? }]: `eye` goes to `eyeTo` until the next shot
//   act     puts everybody where they are at second `t`, twelve times a second. Whoever is not put anywhere is not in the picture
const test = {
  place: 'glade', seconds: 6, cast: { a: 'runner', b: 'captain', c: 'digger', d: 'brute' },
  shots: [{ at: 0, eye: [24, 5, 4], to: [42, 6, 4], fov: 34 }, { at: 1.5, eye: [22, 4, 12], to: [33, 4.5, 4], fov: 26 }, { at: 3, eye: [30, 3.4, 8], to: [38, 3, 6], fov: 24 }, { at: 4.5, eye: [30, 4, -6], to: [44, 6, 4], fov: 40 }],
  act(s, t) { s.hero.at(46, 4).act({ belly: t > 3 ? ['runner', 'captain', 'glider'] : [] }); s.who('a').at(38, 6, 0); s.who('b').at(38, 9, .3); s.who('c').at(38, 12, 0); s.who('d').at(40, -2, .3); },
};
export const SCENES = Object.fromEntries(Object.entries({ test }).map(([id, x]) => [id, { id, ...x }]));
