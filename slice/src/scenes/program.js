// Every scene by its id. A scene is a plain description:
//   place, seconds, cast { name: kind | [kind, seed] }, props [names], shots, act(stage, t), cues [[second, sound, options?]], tune
//   shots   [{ at (second), eye, eyeTo?, to, toTo?, fov, fovTo?, focus?, open? (how shallow), tilt?, light?, from? }]: `eye` goes to `eyeTo` until the next shot
//   act     puts everybody where they are at second `t`, twelve times a second. Whoever is not put anywhere is not in the picture
const test = {
  place: 'glade', seconds: 6, cast: { a: 'runner', b: 'captain' },
  shots: [{ at: 0, eye: [24, 5, 4], to: [42, 6, 0], fov: 38, open: .6 }, { at: 1.5, eye: [30, 7, -8], to: [42, 6, 0], fov: 40, open: .6 }, { at: 3, eye: [28, 6.6, 3], to: [40, 6.4, 0], fov: 30, open: .6 }, { at: 4.5, eye: [32, 5, 12], to: [44, 5, 0], fov: 50, open: .6 }],
  act(s, t) { s.hero.at(44, 0).act({ tip: [5, 3.4, 5.5], bend: [5, 4.5, .8], laugh: t > 1.5 ? 1 : .2, lids: t > 3 ? .2 : t > 1.5 ? .6 : 1, belly: t > 3 ? [{kind:'runner'}, {kind:'captain'}] : [], look: [0, 0] }); s.who('a').at(37, 5, 0); s.who('b').at(37, 8, .3); },
};
export const SCENES = Object.fromEntries(Object.entries({ test }).map(([id, x]) => [id, { id, ...x }]));
