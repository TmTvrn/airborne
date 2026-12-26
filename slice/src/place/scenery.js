// What only one place has. Built once, the first time somebody arrives there.
//   lantern  lights on every string they could find           storm  they forgot to take the washing in
//   heart    the kitchen: spoons, pans and paper flags for somebody's birthday
import * as T from 'three';
import { PI, V, cos, makeRandom, sin } from '../core/math.js';
import { polar } from './home.js';
import { ball, lathe, loose, rod, slack, strip } from './loose.js';
import { workshop } from './workshop.js';

// Where strings can be tied: left tree, right tree, and the crowns behind the galleries. [from, to, sag, how much hangs on it]
const LINES = [
  [V(20, 26, -31), V(62, 40, 6), 7, 1], [V(16, 24, -24), V(50, 33, -30), 3, 0.7], [V(62, 40, 6), V(52, 28, 60), 8, 1],
  [V(76, 33, -52), V(88, 41, 0), 6, 0.9], [V(88, 41, 0), V(76, 35, 62), 7, 0.9], [V(70, 27, -60), V(82, 34, -14), 5, 0.8], [V(82, 36, 22), V(64, 26, 70), 5, 0.8],
];
const cord = (tools, line, r, tint) => { const s = slack(line[0], line[1], line[2]); tools.bough(s.points, r, r, tint, 4, 20); return s; };

function lantern(group, breeze) {
  const tools = workshop(group, breeze), { hang, finish } = loose(group, breeze), rnd = makeRandom(404);
  const PAPER = ['#ff9fb4', '#ee95d4', '#b394ff', '#93a8ff', '#ffc4d2'];
  // Paper is brightest around the flame and dark at the ribs.
  const lit = (tone, power = 1) => { const c = new T.Color(tone), hot = new T.Color('#fff4f2'), o = new T.Color(); return (u, v) => { const glow = sin(Math.min(1, v * 0.86 + 0.1) * PI) ** 2; return o.copy(c).lerp(hot, 0.62 * glow ** 2).multiplyScalar(power * (0.16 + 0.84 * glow) * (0.8 + 0.2 * cos(u * PI * 16))); }; };
  const SHAPE = [
    (s) => lathe([[0.12, 0], [0.62, -0.25], [0.82, -0.85], [0.6, -1.45], [0.14, -1.7]].map(([x, y]) => [x * s, y * s]), 10),
    (s) => lathe([[0.1, 0], [0.45, -0.12], [0.5, -1.7], [0.42, -1.95], [0.1, -2]].map(([x, y]) => [x * s, y * s]), 8),
    (s) => lathe([[0.1, 0], [0.95, -0.55], [1, -0.75], [0.6, -1.05], [0.08, -1.5]].map(([x, y]) => [x * s, y * s]), 9),
  ];
  // Far ones get by with six sides.
  const bead = (s) => lathe([[0.1, 0], [0.7, -0.5], [0.65, -1.1], [0.1, -1.6]].map(([x, y]) => [x * s, y * s]), 6);
  function lamp(at, s, tone, drop) {
    const shape = Math.floor(rnd(3)), phase = rnd(9), low = V(0, -drop, 0);
    hang(rod(V(), low, 0.035), { at, tint: '#2a2354', phase });
    tools.bloom(at.clone().add(low).add(V(0, -0.85 * s, 0)), s * 1.15);
    hang(SHAPE[shape](s).translate(0, -drop, 0), { at, tint: lit(tone, 0.95), light: true, phase });
    if (s > 0.8) for (let j = 0; j < 3; j++) hang(rod(V(0, -drop - 1.6 * s, 0), V((j - 1) * 0.2 * s, -drop - 2.5 * s, 0.12 * s * (j - 1)), 0.045 * s), { at, tint: tone, phase, light: true });
  }
  // One of them made a lantern of you. It is quite good.
  function you(at, s) {
    const phase = 3, y = -2.6, skin = lit('#ffb3bd', 1), part = (g) => hang(g, { at, tint: skin, light: true, phase });
    hang(rod(V(), V(0, y + 1, 0), 0.05), { at, tint: '#2a2354', phase });
    part(new T.SphereGeometry(1.25 * s, 14, 9).scale(1, 0.92, 1.15).translate(0, y, 0));
    const nose = new T.TubeGeometry(new T.CatmullRomCurve3([V(0, y, 1 * s), V(0, y - 0.1, 2 * s), V(0, y - 0.8, 2.9 * s), V(0, y - 1.7, 3.1 * s)]), 12, 0.42 * s, 8); part(nose);
    part(new T.TorusGeometry(0.45 * s, 0.14 * s, 5, 10).rotateX(PI / 2).translate(0, y - 1.7, 3.1 * s));
    for (const x of [-1, 1]) { hang(ball(0.2 * s, x * 0.95 * s, y + 0.35 * s, 0.75 * s), { at, tint: '#1b1440', phase }); hang(new T.ConeGeometry(0.34 * s, 1.1 * s, 5).rotateZ(-x * 0.5).translate(x * 0.55 * s, y + 1.4 * s, 0), { at, tint: '#c79af0', light: true, phase }); }
  }
  for (const line of LINES) {
    const s = cord(tools, line, 0.09, '#2c2550'), n = Math.round(line[0].distanceTo(line[1]) / 2.5 * line[3]);
    for (let i = 0; i < n; i++) lamp(s.point((i + 0.5) / n), rnd(0.75, 1.5), PAPER[Math.floor(rnd(PAPER.length))], rnd(0.3, 2.2));
  }
  // Two threads below the galleries, small and dense, so that the arches read as lit streets.
  for (const [r, y, n, sag] of [[74, 12, 84, 2.2], [66.5, 2.2, 66, 1.1]]) for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = -1.3 + t * 2.5; hang(bead(rnd(0.36, 0.6)), { at: polar(a, r, y + sag * Math.abs(cos(t * 40)) + 2 * sin(a * 3)), tint: lit(PAPER[i % 5]), light: true });
  }
  for (const [p, s] of [[V(24, 26, -25), 2.1], [V(33, 28, -22), 1.6], [V(58, 30, 44), 2.4], [V(50, 27, 52), 1.9], [V(66, 34, 30), 2]]) lamp(p, s, PAPER[Math.floor(rnd(5))], 1.2);
  you(V(45, 29.5, 20), 1.5);
  tools.finish(); finish();
}

const cut = {
  shirt: () => [strip(() => -1.1, () => 1.1, 2.6, 5, 6), strip((v) => -0.42 + 0.1 * v, (v) => 0.42 - 0.1 * v, 1.9, 2, 4, -1.05, -0.62), strip((v) => -0.42 + 0.1 * v, (v) => 0.42 - 0.1 * v, 1.9, 2, 4, 1.05, 0.62)],
  johns: () => [strip((v) => -1.5 - 0.1 * v, (v) => 1.5 + 0.1 * v, 1.2, 6, 3), ...[-1.12, 1.12].map((x) => strip((v) => -0.52 + 0.14 * v + 0.1 * x, (v) => 0.52 - 0.14 * v + 0.1 * x, 2.7, 3, 5, x).translate(0, -1.1, 0))],
  sock: () => { const g = strip((v) => -0.36 + (v > 0.7 ? 0.05 : 0), (v) => 0.36 + (v > 0.68 ? 1.05 * sin(Math.min(1, (v - 0.68) / 0.24) * PI * 0.5) * (v > 0.95 ? 0.7 : 1) : 0), 2.4, 3, 12); return [g]; },
  sheet: () => [strip(() => -2.4, () => 2.4, 3.6, 9, 7)],
  bloomers: () => [strip((v) => -1.2 - 0.3 * v, (v) => 1.2 + 0.3 * v, 1.1, 6, 3), strip((v) => -0.8 - 0.25 * sin(v * PI), (v) => 0.55 + 0.25 * sin(v * PI), 1.7, 4, 6, -0.75).translate(0, -1, 0), strip((v) => -0.55 - 0.25 * sin(v * PI), (v) => 0.8 + 0.25 * sin(v * PI), 1.7, 4, 6, 0.75).translate(0, -1, 0)],
};
function storm(group, breeze) {
  const tools = workshop(group, breeze), { hang, finish } = loose(group, breeze, 'leather'), rnd = makeRandom(88);
  const DYE = ['#a77fc0', '#6f6cae', '#d3c6e4', '#8a5a9c', '#c493b4', '#565392'];
  const wash = (at, what, s, dye) => {
    const phase = rnd(9), other = new T.Color(dye).multiplyScalar(0.68), base = new T.Color(dye), kind = Math.floor(rnd(3));
    const tint = (u, v) => (kind === 0 && Math.floor(v * 9) % 2 ? other : kind === 1 && v > 0.86 ? other : base);
    for (const g of cut[what]()) hang(g.scale(s, s, s), { at, tint, flap: 1, give: 1.15, phase });
    for (const z of [-0.8, 0.8]) hang(new T.BoxGeometry(0.12, 0.55, 0.16).translate(0, 0.1, z * s * (what === 'sock' ? 0.2 : 1)), { at, tint: '#4b3c58', phase, give: 0.4 });
  };
  const LOAD = ['shirt', 'sock', 'sock', 'johns', 'shirt', 'sheet', 'bloomers', 'sock', 'shirt'];
  LINES.forEach((line, k) => {
    const s = cord(tools, line, 0.1, '#3a3348'), long = line[0].distanceTo(line[1]), n = Math.floor(long / 5.6 * line[3]);
    for (let i = 0; i < n; i++) if ((i * 5 + k) % 7) { const at = s.point((i + 0.5) / n); wash(at, LOAD[(i * 4 + k * 3) % LOAD.length], 1.15 + 0.006 * at.length() + rnd(0.3), DYE[(i + k * 2) % 6]); }
  });
  // Windsocks on crooked poles along the edge: the first to know where it comes from, and easy to read.
  for (const [p, s] of [[V(24, 0, -31), 1.25], [V(49, 0, -46), 1.5], [V(66, 5, -20), 1.4], [V(68, 5, 25), 1.4], [V(45, 1, 52), 1.6]]) {
    const top = p.clone().add(V(rnd(-1, 1), 9.5 * s, rnd(-1, 1)));
    tools.bough([p.clone().setY(-1), p.clone().lerp(top, 0.5).add(V(0.5, 0, -0.5)), top], 0.34 * s, 0.16 * s, '#40364c', 6, 8);
    const tube = lathe([[0.95, 0], [0.88, -1.4], [0.72, -2.8], [0.56, -4.2], [0.42, -5.4]].map(([x, y]) => [x * s, y * s]), 10);
    hang(tube, { at: top, give: 1.9, flap: 0.5, tint: (u, v) => (Math.floor(v * 4.99) % 2 ? '#e2dcee' : '#8d6aa8') });
  }
  // Ragged cloths tied to the high gallery stream to one side.
  for (let i = 0; i < 26; i++) { const a = -1.25 + i * 0.1; hang(strip((v) => -0.5 * (1 - v), (v) => 0.5 * (1 - v), rnd(2.4, 4.4), 2, 7), { at: polar(a, 76, 13 + 5 * sin(a * 3.1 + 1)), give: 2, flap: 1.4, tint: DYE[i % 6] }); }
  // Two trees have given up standing straight.
  for (const [x, z, s] of [[88, -36, 1], [92, 34, 1.15]]) for (let j = 0; j < 7; j++) tools.bough([V(x, 0, z), V(x, 16 * s, z + 3), V(x + rnd(-6, 2), 26 * s + rnd(8), z + 9 + j * 1.6), V(x + rnd(-9, 3), 34 * s + rnd(9), z + 20 + j * 2.4)], j ? 0.8 : 3.4, 0.15, '#4a3350', j ? 5 : 12, 18);
  tools.finish(); finish();
}

function heart(group, breeze) {
  const tools = workshop(group, breeze), { hang, finish } = loose(group, breeze, 'wax'), rnd = makeRandom(12);
  const COPPER = '#c98a78', IRON = '#5d2b45', TIN = '#c9a3b0', WOOD = '#8a4a4e';
  const hook = (at, drop, phase) => hang(rod(V(0, 0.2, 0), V(0, -drop, 0), 0.07), { at, tint: IRON, phase });
  // Everything turns its good side to the front: flat things face the camera, which looks along x.
  const pan = (at, s, tone) => {
    const phase = rnd(9); hook(at, 0.6, phase);
    const add = (g, tint = tone) => hang(g.scale(s, s, s).translate(0, -0.6, 0), { at, tint, phase, give: 0.7 });
    add(rod(V(0, 0, 0), V(0, -2.6, 0), 0.17, 0.17, 6), IRON); add(new T.TorusGeometry(0.24, 0.08, 4, 8).rotateY(PI / 2));
    add(lathe([[0, 0], [1.55, 0], [1.75, 0.12], [1.9, 0.72], [2, 0.74], [1.82, -0.06], [0, -0.14]], 18).rotateZ(PI / 2).translate(0, -4.3, 0), (u, v) => new T.Color(tone).multiplyScalar(v < 0.34 ? 0.75 + 0.7 * v : 1.18));
  };
  const spoon = (at, s, tone, bowl = 0.85) => {
    const phase = rnd(9); hook(at, 0.4, phase);
    const add = (g, tint = tone) => hang(g.scale(s, s, s).translate(0, -0.4, 0), { at, tint, phase, give: 0.8 });
    add(rod(V(), V(0, -4, 0), 0.13, 0.13, 6)); add(new T.SphereGeometry(bowl, 10, 6).scale(0.42, 1.25, 0.95).translate(0.1, -4.9, 0), (u, v) => new T.Color(tone).multiplyScalar(0.7 + 0.6 * v)); add(ball(0.22, 0, 0, 0));
  };
  const whisk = (at, s) => {
    const phase = rnd(9); hook(at, 0.4, phase);
    const add = (g, tint) => hang(g.scale(s, s, s).translate(0, -0.4, 0), { at, tint, phase, give: 0.8 });
    add(rod(V(), V(0, -2, 0), 0.24, 0.24, 7), WOOD);
    for (let i = 0; i < 4; i++) add(new T.TubeGeometry(new T.CatmullRomCurve3([V(0, -2, 0), V(0, -3.4, 0.85), V(0, -4.9, 0.62), V(0, -5.3, 0), V(0, -4.9, -0.62), V(0, -3.4, -0.85), V(0, -2, 0)]), 22, 0.05, 4).rotateY((i * PI) / 4), TIN);
  };
  const cup = (at, s, tone) => {
    const phase = rnd(9); hook(at, 0.4, phase);
    const add = (g, tint = tone) => hang(g.scale(s, s, s).translate(0, -0.9, 0), { at, tint, phase, give: 0.9 });
    add(new T.TorusGeometry(0.5, 0.12, 5, 12).rotateY(PI / 2)); add(lathe([[0, -0.45], [0.62, -0.5], [0.9, -0.9], [1, -1.9], [0.9, -1.9], [0.8, -0.95], [0, -0.6]], 14).rotateX(0.5).translate(0, 0.2, 0.2), (u, v) => (v > 0.4 && v < 0.55 ? '#a9566f' : tone));
  };
  const TOOLS = [(p, s) => pan(p, s, COPPER), (p, s) => spoon(p, s, WOOD), (p, s) => cup(p, s, '#e6c3bd'), (p, s) => whisk(p, s), (p, s) => spoon(p, s, TIN, 1.05), (p, s) => pan(p, s * 0.72, TIN), (p, s) => cup(p, s * 0.9, '#c78fa4'), (p, s) => spoon(p, s * 0.9, COPPER)];
  // Beams with a rack each. Near the sides large, in the middle high above everybody.
  const racks = [[V(24, 27, -27), V(62, 35, -12), 7, 0.95], [V(62, 36, 30), V(48, 27, 56), 6, 1], [V(84, 40, -48), V(92, 44, -6), 9, 1], [V(92, 44, 14), V(80, 38, 62), 9, 1]];
  racks.forEach(([a, b, n, s], k) => {
    tools.bough([a.clone().lerp(b, -0.3), a.clone().lerp(b, 0.5).add(V(0, 0.8, 0)), b.clone().lerp(a, -0.3)], 0.7, 0.5, '#5a2438', 8, 16);
    for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, (i + 0.5) / n); TOOLS[(i * 3 + k * 2) % 8](p, s * (0.75 + p.x * 0.006 + rnd(0.2))); }
  });
  // Paper flags, one row per birthday so far.
  const FLAG = ['#e7a9b6', '#b88fd0', '#f0cdbb', '#a8577c', '#cf8fae'];
  for (const line of [[V(20, 24, -28), V(70, 31, -34), 4], [V(66, 24, -58), V(86, 31, -6), 6], [V(86, 31, 4), V(66, 25, 62), 6], [V(62, 33, 26), V(38, 25, 60), 5], [V(88, 26, -30), V(88, 26, 34), 5]]) {
    const s = cord(tools, line, 0.07, '#6d2c48'), n = Math.round(line[0].distanceTo(line[1]) / 1.9);
    for (let i = 0; i < n; i++) hang(strip((v) => -0.75 * (1 - v), (v) => 0.75 * (1 - v), 1.75, 2, 4), { at: s.point((i + 0.5) / n), tint: FLAG[i % 5], flap: 0.7, give: 1.3 });
  }
  // The walls of the tree: ribs that rise behind the galleries and close high above.
  for (let i = 0; i < 11; i++) {
    const a = -1.42 + i * 0.28, foot = polar(a, 98 + rnd(-3, 3), -3);
    if (i === 5) continue; // leaves the view free to the table in the middle
    tools.bough([foot, polar(a + rnd(-0.04, 0.04), 99, 20), polar(a, 92, 42), polar(a, 66, 60)], 4.4, 2.6, i % 2 ? '#5c2239' : '#6d2c45', 9, 13);
    for (let j = 0; j < 3; j++) tools.bough([polar(a + 0.05 * (j - 1), 95, -3), polar(a + 0.09 * (j - 1), 95.5, 18 + 5 * j), polar(a + 0.03 * (j - 1), 89, 42)], 1.1, 0.7, '#7c3a50', 5, 10);
  }
  // Honey runs out of the old wood in slow drops, paler than any warning.
  for (let i = 0; i < 26; i++) {
    const a = -1.36 + rnd(2.72), high = rnd(24, 40), long = rnd(2, 7), at = polar(a, 90, high);
    hang(lathe([[0.02, 0], [0.5, -0.3], [0.3, -long * 0.6], [0.85, -long], [0.65, -long - 0.95], [0, -long - 1.4]], 7), { at, tint: (u, v) => (v < 0.35 ? '#ffe9cf' : '#eec0a6'), light: true, give: 0 });
  }
  tools.finish(); finish();
}

export const SCENERY = { lantern, storm, heart };
