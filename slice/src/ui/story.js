// Five pictures without words, and one line below each.
import { STORY } from '../app/campaign.js';
import { twos } from '../sim/world.js';
import { critters } from './critters.js';
import { glen, proscenium } from './glen.js';
import { tools } from './paint.js';
import { portrait } from './portrait.js';
import { trunk } from './trunk.js';
import { button, put } from './parts.js';

const INK = '#2a1526';
function smell({ line, at, light, oval }, x0, t, from, to) {
  // The smell is a ribbon. It knows where it is going.
  for (let k = 0; k < 3; k++) { let d = ''; for (let i = 0; i <= 40; i++) { const u = i / 40, x = from[0] + (to[0] - from[0]) * u, y = from[1] + (to[1] - from[1]) * u + Math.sin(u * 9 - t * 2.4 + k * 0.5) * (18 + 22 * u) + k * 16; d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; } line(d, ['#ffd98a66', '#ffb0c455', '#fff0c477'][k], [20, 13, 5][k]); }
}
function cake({ paint, dye, oval, line, light, seam }, t, lit = true) {
  oval(0, 6, 150, 20, '#12061a66');
  paint('M-150 0Q-140 22 0 24Q140 22 150 0Q0 -16 -150 0', dye(-150, 0, 150, 0, '#fff6e6', '#d8b6c6'), INK, 3);
  for (const [w, y, h, a, b] of [[112, 0, 62, '#ffb7d3', '#c65a92'], [80, -58, 54, '#fff0cf', '#e0a860'], [48, -108, 44, '#ffb7d3', '#c65a92']]) {
    paint(`M${-w} ${y}V${y - h}H${w}V${y}Q0 ${y + 18} ${-w} ${y}`, dye(-w, 0, w, 0, a, b), INK, 3.4);
    let d = `M${-w} ${y - h}`; const n = Math.round(w / 12); for (let i = 0; i < n; i++) d += `q${w / n} ${i % 2 ? 34 : 20} ${(2 * w) / n} 0`;
    paint(`${d}Q0 ${y - h - 16} ${-w} ${y - h}`, '#fffaf0', INK, 2.6);
    for (let i = 0; i < n; i++) oval(-w + (w / n) * (2 * i + 1), y - 12, 5, 5, ['#e2574d', '#8fae3c', '#4a86ff', '#f5c338'][i % 4], INK, 1.6);
  }
  line('M0 -152V-196', INK, 11); line('M0 -152V-196', '#a9ceff', 7); line('M0 -152V-196', '#fff', 7, [5, 8]);
  if (lit) { oval(0, -212, 90, 90, light(0, -212, 90, '#ffd98aaa', '#ffb35c00')); oval(0, -210 + Math.sin(t * 13), 8, 13 + Math.sin(t * 17) * 2, light(0, -206, 15, '#fffbe0', '#ffc24d', '#ff7a2f')); }
}
const forest = (b, tint) => { glen(b); if (tint) b.paint('M0 0H1600V900H0Z', tint); };

// Every picture has a still part, painted once, and a part that moves on twos.
const SCENES = {
  smell: {
    still(b) { forest(b); portrait(b); proscenium(b); },
    live(b, draw, t) { smell(b, 0, t, [60, 640], [770, 560]); b.at(180, 760, 0, 0.62, () => cake(b, t)); draw('captain', 330, 776, 0.72, { t, glad: true, arms: 'up' }); draw('runner', 420, 792, 0.62, { t, seed: 2, glad: true, arms: 'up' }); draw('runner', 70, 800, 0.6, { t, seed: 5, glad: true, arms: 'up', flip: true }); },
  },
  follow: {
    still(b) { forest(b); for (let i = 0; i < 3; i++) b.at(330 + i * 470, 640 + (i % 2) * 40, 0, 1, () => { b.oval(0, 10, 210, 30, '#4a2149', INK, 4); b.oval(0, 0, 206, 26, b.dye(-200, 0, 200, 0, '#a7618a', '#f0c3a4', '#7c3d68'), INK, 4); }); },
    live(b, draw, t) {
      const body = trunk(b), x = 1210 + Math.sin(t * 0.7) * 60;
      smell(b, 0, t, [1660, 300], [x + 60, 470]);
      draw('roof', 330, 640, 1.1, { t, mad: 1 }); draw('glider', 700, 560 + Math.sin(t * 3) * 10, 0.9, { t, mad: 1, flip: true }); draw('runner', 860, 678, 1.05, { t, seed: 1, mad: 1, flip: true }); draw('piper', 1330, 640, 0.95, { t, mad: 0 });
      body.nose({ x: 300, y: 880 }, { x, y: 480 + Math.sin(t * 2) * 12 }, Math.max(0, Math.sin(t * 8)), t, [(t * 0.4) % 1]); body.face(190, 800, { x, y: 480 }, 0, t);
    },
  },
  alarm: {
    still(b) { forest(b, '#1a123f77'); for (let i = 0; i < 26; i++) { const x = b.rand(1600), y = b.rand(40, 330); b.line(`M${x} -10V${y}`, '#120b26', 3); b.oval(x, y + 20, 90, 90, b.light(x, y + 20, 90, '#ffb35c77', '#ff965b00')); b.oval(x, y + 20, 13, 20, b.light(x, y + 20, 20, '#fff9b2', '#ffac52', '#862039'), '#54222e', 3); } b.oval(800, 742, 640, 60, '#3a1a3f', INK, 5); b.oval(800, 726, 636, 54, b.dye(160, 0, 1440, 0, '#6d3f6e', '#e6b19a', '#5a2f60'), INK, 5); },
    live(b, draw, t) {
      const swing = Math.sin(t * 7) * 0.32;
      b.line('M640 130V726M960 130V726M620 134H980', INK, 24); b.line('M640 130V726M960 130V726M620 134H980', '#a8623f', 16);
      b.at(800, 140, swing, 1, () => { b.paint('M-26 0Q-30 -10 0 -12Q30 -10 26 0Q80 40 92 170Q124 206 118 222H-118Q-124 206 -92 170Q-80 40 -26 0', b.dye(-100, 0, 100, 0, '#ffe391', '#de9033', '#803423'), INK, 6); b.seam('M-96 176Q0 200 96 176', 5); b.oval(Math.sin(t * 7 + 1) * 40, 240, 26, 28, '#803423', INK, 5); });
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const r = 190 + k * 46 + ((t * 90) % 46); b.line(`M${800 + s * r} ${240 - r * 0.3}Q${800 + s * r * 1.16} 300 ${800 + s * r} ${360 + r * 0.3}`, `rgba(255,240,196,${0.5 - k * 0.14})`, 7); }
      draw('captain', 800, 730, 1.2, { t, mad: 1, arms: 'up' }); draw('digger', 430, 742, 1.2, { t, mad: 1 }); draw('brute', 1210, 742, 0.95, { t, mad: 1 }); draw('runner', 300, 720, 1, { t, seed: 3, mad: 1, flip: true }); draw('runner', 590, 756, 0.95, { t, seed: 4, mad: 1 }); draw('floater', 1040, 500, 0.8, { t, mad: 1 }); draw('dragon', 230, 420, 0.8, { t, mad: 1, flip: true });
    },
  },
  build: {
    still(b) { forest(b, '#4a435f88'); b.oval(800, 770, 720, 66, '#2f2440', INK, 5); b.oval(800, 752, 716, 60, b.dye(100, 0, 1500, 0, '#5c5170', '#d6b8b0', '#4b3f60'), INK, 5); },
    live(b, draw, t) {
      draw('double', 900, 752, 2.5, { t, mad: 1 });
      b.line('M1130 750V250M1290 750V250M1110 420H1320M1110 600H1320M1130 600L1290 420', INK, 20); b.line('M1130 750V250M1290 750V250M1110 420H1320M1110 600H1320M1130 600L1290 420', '#b9763f', 12);
      draw('runner', 1200, 416, 1, { t, mad: 0.3, arms: 'up' }); draw('digger', 1210, 596, 0.95, { t, mad: 0.2 }); draw('kitchen', 330, 752, 1.1, { t, mad: 0.6 }); draw('piper', 1420, 760, 1, { t, mad: 0 });
      draw('glider', 640, 300, 0.95, { t, seed: 3, mad: 0.2 });
    },
  },
  cake: {
    still(b) { forest(b, '#7a2a3f66'); b.oval(700, 380, 720, 520, b.light(700, 420, 720, '#ffd98abb', '#ffbf6e44', '#ffbf6e00')); b.at(140, 40, 0, 1, () => portrait(b)); b.paint('M-20 770Q600 700 1230 778V900H-20Z', b.dye(0, 730, 0, 900, '#a8623f', '#54222e', '#2b1020'), INK, 6); b.seam('M-10 796Q600 726 1220 802', 5); },
    live(b, draw, t) {
      b.at(560, 752, 0, 1.15, () => cake(b, t));
      draw('runner', 330, 756, 0.7, { t, glad: true, arms: 'up' }); draw('captain', 220, 768, 1, { t, seed: 2, glad: true, arms: 'up' }); draw('glider', 90, 772, 0.95, { t, seed: 4, glad: true, arms: 'up' }); draw('digger', 795, 762, 0.92, { t, glad: true }); draw('floater', 170, 460, 0.7, { t, glad: true });
      b.at(1010, 790, 0, 1, () => { b.oval(0, 0, 100, 22, '#fff6e6', INK, 4); b.oval(0, -3, 66, 12, '#e6cfd8', INK, 2); b.paint('M-34 -4L30 -4L34 -50Q0 -66 -28 -46Z', b.dye(-30, 0, 34, 0, '#ffb7d3', '#c65a92'), INK, 3); b.line('M-30 -26H32', '#fffaf0', 7); });
      for (let i = 0; i < 26; i++) { const x = (i * 137 + Math.sin(t + i) * 30) % 1500, y = (i * 91 + t * 70) % 760; b.at(x, y, t * 2 + i, 1, () => b.paint('M-6 -3H6V3H-6Z', ['#ff4fa8', '#4a86ff', '#ffd23c', '#7ff0c0', '#ff7a33'][i % 5])); }
    },
  },
};

export const story = {
  name: 'story', base: true, solid: true,
  html: `<canvas class="stage" width="1600" height="900"></canvas><canvas class="stage move" width="1600" height="900"></canvas>
    <div class="caption"><p></p>${button('told', 'Go on', 'data-first')}</div>`,
  style: `
#ui .story .stage { object-position:50% 88% }
#ui .story .caption { position:absolute; left:0; right:0; bottom:0; padding:5em 4em 1.6em; display:flex; justify-content:center; align-items:center; gap:2.4em; background:linear-gradient(#1a082600,#1a0826e6 55%) }
#ui .story .caption p { font:900 1.75em/1.25 Georgia,serif; text-shadow:0 .08em #34111c; color:#fff0d2 }
#ui .story .caption button { font-size:1.05em; min-width:7em }
#ui .story .stage { animation:arrive .7s ease-out }
@keyframes arrive { from { opacity:0 } }`,
  make(el, { go }) {
    const [back, front] = el.querySelectorAll('canvas');
    let scene, brush, draw, time = 0, last = -1;
    return {
      enter(id) {
        const card = STORY.find((s) => s.id === id) ?? STORY[0];
        scene = SCENES[card.id];
        const still = tools(back, { seed: 818 });
        still.c.clearRect(0, 0, 1600, 900);
        scene.still(still); still.grain(26);
        brush ??= tools(front, { live: true }); draw ??= critters(brush);
        put(el.querySelector('p'), card.line);
        time = 0; last = -1;
      },
      draw(dt) { const t = twos(time += dt); if (t === last || !scene) return; last = t; brush.c.clearRect(0, 0, 1600, 900); scene.live(brush, draw, t); },
      act(name) { if (name === 'told') { go.told(); return true; } },
      back: () => go.told(),
    };
  },
};
