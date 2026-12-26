// The four places. One purple family, dark near and pale far, told apart by light, weather and what hangs there.
//
// sun     [color, strength, from]: the light that throws shadows     fill, sky  the soft ones
// fog     [color, near, far]       tint, gray  repaint the bark and leaves (white and 0: as built)
// glow    color of the small lanterns that hang everywhere           floor  see floor.js, ink see canopy.js
// beams   how strong the shafts of light are, beam their color
// calm    the wind that always blows, swing how much bridges give    crowd  its coats and what it wears
import { PI, cos, sin } from '../core/math.js';

const oval = (c, x, y, a, b, tilt = 0) => { c.beginPath(); c.ellipse(x, y, a, b, tilt, 0, PI * 2); c.fill(); };
function shine(c, x, y, r, inner, outer) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner); g.addColorStop(1, outer); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// A moon much too large, resting where the far bridge sags.
const MOON = [-21, 32];
function moon(c, rnd) {
  shine(c, MOON[0], MOON[1], 40, '#d9d6ffcc', '#8f86e000');
  c.fillStyle = '#eeeaff'; oval(c, ...MOON, 11.5, 11.5);
  c.fillStyle = '#cfc8f2';
  for (let i = 0; i < 16; i++) { const a = rnd(PI * 2), r = rnd(10.5); oval(c, MOON[0] + cos(a) * r, MOON[1] + sin(a) * r, rnd(0.4, 2.2) * (1.1 - r / 14), rnd(0.4, 1.7) * (1.1 - r / 14)); }
}
function lights(c, rnd, height) {
  const tones = ['#ffbfd0', '#e9c4ff', '#c3ceff'];
  for (let row = 0; row < 5; row++) for (let x = -150; x < 150; x += rnd(1.5, 3.4)) {
    const s = 9 + row * 3, y = (row === 0 ? height(x) - 1.6 : 9 + row * 8.2 + 5 * sin(x * (0.05 + row * 0.013) + row * 2) + 1.6 * Math.abs(sin((x * PI) / s))) - rnd(0.6), r = rnd(0.16, 0.42), tone = tones[Math.floor(rnd(3))];
    shine(c, x, y, r * 5.5, tone + '70', tone + '00');
    c.fillStyle = tone; oval(c, x, y, r * 0.8, r);
  }
}
// Torn banks of cloud, and rain that falls in curtains.
function clouds(c, rnd) {
  for (let i = 0; i < 90; i++) {
    const x = rnd(-160, 150), y = 22 + rnd(30), w = rnd(9, 34);
    c.fillStyle = y < 27 ? ['#a6ecf23a', '#e2b6f636', '#6fc4e238'][i % 3] : ['#3a236e58', '#a06ed63c', '#2b1a5a5c'][i % 3];
    oval(c, x, y, w, rnd(0.9, 3.4), -0.1 + rnd(0.08)); oval(c, x + w * 0.4, y + 1.6, w * 0.5, rnd(1, 3), -0.1);
  }
}
function curtains(c, rnd) {
  for (let i = 0; i < 1500; i++) {
    const x = rnd(-160, 150), y = rnd(2, 60), l = rnd(1.5, 6);
    c.strokeStyle = i % 4 ? '#eef0ff1c' : '#ffffff30'; c.lineWidth = rnd(0.05, 0.16);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * 0.42, y - l); c.stroke();
  }
}
// The inside of a trunk: long grain from floor to sky, windows in it, and in the middle of everything what smells so good.
function grain(c, rnd) {
  for (let i = 0; i < 250; i++) {
    const x = rnd(-155, 155), sway = rnd(-5, 5);
    c.strokeStyle = ['#7c2f4a3c', '#ffd9c42e', '#5a1d3a3a'][i % 3]; c.lineWidth = rnd(0.2, 1.7);
    c.beginPath(); c.moveTo(x, -8); c.bezierCurveTo(x + sway, 14, x - sway, 34, x + sway * 0.6, 72); c.stroke();
  }
  for (let i = 0; i < 30; i++) {
    const x = -146 + i * 10 + rnd(-2, 2); if (x > -16 && x < 34) continue;
    const y = 31 + rnd(-1, 9), w = rnd(1.3, 2.3), h = w * 2.1;
    c.fillStyle = '#6d2a45aa'; oval(c, x, y, w * 1.35, h * 1.2);
    c.fillStyle = '#ffe2c0'; oval(c, x, y, w, h);
    c.fillStyle = '#8a3a50'; c.fillRect(x - 0.13, y - h, 0.26, h * 2); c.fillRect(x - w, y - 0.2, w * 2, 0.26);
    if (i % 2) { oval(c, x + w * 0.4, y - h * 0.5, 0.6, 0.8); oval(c, x + w * 0.4, y - h * 0.5 + 0.9, 0.42, 0.42); }
  }
}
function cake(c, rnd) {
  // A niche as high as a house, dark behind the candle light.
  c.fillStyle = '#8f4058d8'; c.beginPath(); c.moveTo(8, -8); c.lineTo(8, 27); c.bezierCurveTo(10, 52, 58, 52, 60, 27); c.lineTo(60, -8); c.fill();
  shine(c, 34, 31, 25, '#ffdca8d0', '#ffb89000');
  // The table, with its cloth hanging down in folds.
  c.fillStyle = '#b4697c'; c.beginPath(); c.moveTo(12, 21); c.lineTo(56, 21); c.lineTo(58, -8); c.lineTo(10, -8); c.fill();
  for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#a0566d' : '#c98291'; c.beginPath(); c.moveTo(12 + i * 3.7, 21); c.lineTo(14 + i * 3.7, 21); c.lineTo(13.4 + i * 3.9, 2); c.lineTo(10.6 + i * 3.9, 2); c.fill(); }
  c.fillStyle = '#f0c4bb'; oval(c, 34, 21, 23.5, 1.7);
  c.save(); c.translate(26.4, 0.4); c.scale(0.84, 0.84);
  const tier = (y, w, h, icing, side) => {
    c.fillStyle = side; c.beginPath(); c.moveTo(9 - w, y + h); c.lineTo(9 - w, y); c.quadraticCurveTo(9, y - w * 0.13, 9 + w, y); c.lineTo(9 + w, y + h); c.fill();
    c.fillStyle = icing; oval(c, 9, y + h, w, w * 0.14);
    for (let i = 0; i <= 12; i++) { const x = 9 - w + (i / 12) * 2 * w; oval(c, x, y + h - 0.4, w / 9, 0.5 + (i % 3) * 0.55); }
    c.fillStyle = '#a7445f'; for (let i = 0; i < 9; i++) oval(c, 9 - w * 0.86 + i * w * 0.215, y + h * 0.33, 0.26, 0.26);
  };
  c.fillStyle = '#8b3c55'; oval(c, 9, 25.2, 17, 1.5);
  tier(25.6, 11.5, 4.2, '#fff6ec', '#e2909c'); tier(29.9, 8.4, 3.7, '#fff6ec', '#cc6f8c'); tier(33.6, 5.3, 3.1, '#fff6ec', '#e8a2a6');
  for (let i = 0; i < 5; i++) { const x = 5.6 + i * 1.7; c.fillStyle = '#b58ad0'; c.fillRect(x - 0.16, 36.7, 0.32, 2); shine(c, x, 39.4, 2.4, '#fffbe6', '#ffe0b000'); c.fillStyle = '#fffdf0'; oval(c, x, 39.3, 0.24, 0.55); }
  // Steam, which is how the whole trouble started.
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) { const x = -1 + i * 4; c.strokeStyle = '#fff4e650'; c.lineWidth = rnd(0.5, 1.1); c.beginPath(); c.moveTo(x, 36); c.bezierCurveTo(x - 3, 40, x + 4, 43, x + rnd(-2, 2), 50); c.stroke(); }
  c.restore();
}

export const MOODS = {
  glade: {
    sun: ['#ffefd9', 5.05, [81, 52, 34]], fill: ['#e6ecff', 1.13, [-0.9, 0.56, -1]], sky: ['#ecdfff', '#b172a9', 0.61], shine: 0.36,
    fog: ['#ab86b8', 53, 126], tint: '#ffffff', gray: 0, glow: '#ffffff', beams: 1,
    floor: { tones: ['#301736', '#885881', '#e89c9e'] },
    ink: { haze: ['#735282', '#b38dbe', '#ecc4dd'], trees: ['#46244e48', '#ac598c55', '#57306840'], bridge: '#532952', rim: '#fcaab2', mist: ['#765480ee', '#a17ab48a', '#d19eb785'], sunAt: [43, 45, 70], sun: ['#ffe9e0', '#ffd0d87a', '#daaad900'], dust: ['#f8b9d42d', '#ffe0c955'] },
    calm: { x: 0, z: 0 }, swing: 0, bend: 0,
    crowd: { coats: ['#a468a2', '#d194a2', '#735495', '#bc79ae', '#825370', '#7c79b0'], wear: null },
  },
  lantern: {
    sun: ['#c3ccff', 4.3, [72, 66, -30]], fill: ['#ffd3e4', 1.25, [-0.9, 0.5, 0.7]], sky: ['#aab2ff', '#6b4fae', 0.72], shine: 0.3,
    fog: ['#6a66b4', 50, 132], tint: [0.5, 0.72, 1.5], gray: 0.42, glow: [0.55, 0.85, 1.7], beams: 0,
    floor: { tones: ['#191440', '#5a50a0', '#b48cc4'], cloth: 'wool', relief: 1 },
    ink: { haze: ['#3b377e', '#5f5cb0', '#46469c'], trees: ['#1d1a5066', '#4d3f9455', '#28246655'], bridge: '#26235e', rim: '#b9b4ff', mist: ['#4f4a9aee', '#5f5bae66', '#4b4aa210'], sunAt: [...MOON, 30], sun: ['#ffffff00', '#c9c4ff30', '#8f86e000'], dust: ['#c9ccff2a', '#ffd6e64a'], behind: moon, more: lights },
    calm: { x: 0, z: 0.5 }, swing: 0.1, bend: 0.7,
    crowd: { coats: ['#7a72c4', '#b08bcf', '#5c55a6', '#9a86d8', '#c49ac6', '#6f86c8'], wear: 'nightcap' },
  },
  // Bruised violet overhead, and low behind the galleries one tear in the clouds that lets lagoon-colored light in.
  storm: {
    sun: ['#c6e2ff', 4.5, [66, 60, -46]], fill: ['#f0a6f0', 1.6, [-0.9, 0.5, 0.6]], sky: ['#b8b2ff', '#7a3a96', 0.86], shine: 0.42,
    fog: ['#866bb8', 48, 126], tint: [0.78, 0.74, 1.42], gray: 0.24, glow: [1.25, 0.8, 1.15], beams: 0.8, beam: '#8fe0ff',
    floor: { tones: ['#1f1038', '#604086', '#9a86d0'], relief: 1.25 },
    ink: { haze: ['#5a3f9c', '#8f7fd6', '#6b4fae'], trees: ['#2c1a5e70', '#7a3f9a5c', '#43287a60'], bridge: '#38246e', rim: '#b9f0f4', mist: ['#5f479fee', '#7d63c07a', '#5b3c9c30'], sunAt: [18, 24, 62], sun: ['#dffcffd8', '#8fd8ee78', '#8f7fd600'], dust: ['#d9e6ff2a', '#ffd0f03a'], slant: 0.34, behind: clouds, more: curtains },
    calm: { x: -1.5, z: 5 }, swing: 0.42, bend: 0.75,
    crowd: { coats: ['#8560b4', '#b47ab0', '#5f58a4', '#9c68bc', '#6786b0', '#a3628f'], wear: 'umbrella' },
  },
  heart: {
    sun: ['#ffd6ae', 4.7, [80, 60, -6]], fill: ['#ffc7d2', 1.3, [-0.9, 0.6, -0.8]], sky: ['#ffdcd6', '#8f3a5e', 0.72], shine: 0.4,
    fog: ['#c08a96', 56, 138], tint: [1.42, 0.86, 0.78], gray: 0.16, glow: '#ffe9cf', beams: 0.9,
    floor: { tones: ['#260c20', '#64304a', '#bd7472'], cloth: 'leather', relief: 0.35 },
    ink: { haze: ['#7c3a55', '#cf8f93', '#f7d2bb'], trees: ['#5a1e3c30', '#b0586430', '#6b2a4830'], bridge: '#6a2a45', rim: '#ffd9bd', mist: ['#8a4660ee', '#c5828a70', '#f0c4b030'], sunAt: [9, 33, 62], sun: ['#fff1dc70', '#ffdfc058', '#e8b0a800'], dust: ['#ffe0c83a', '#fff0d85c'], behind: grain, more: cake },
    calm: { x: 0, z: 0.25 }, swing: 0, bend: 0.4,
    crowd: { coats: ['#b8607c', '#dc9c94', '#8f4468', '#cb7d84', '#a4567e', '#d8a4a0'], wear: 'party' },
  },
};
export const PLACES = Object.keys(MOODS);
