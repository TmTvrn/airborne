// The five pictures of the story. Each has a still part, painted once, and a part that moves on twos.
// `t` runs from the moment the picture is opened, so a picture can have a beginning as well as a loop.
// The last card has three pictures, because the ending needs a held breath, a sneeze and a plate.
import { clamp, ease, mix } from '../core/math.js';
import { glen, proscenium } from './glen.js';
import { portrait } from './portrait.js';
import { trunk } from './trunk.js';

const INK = '#2a1526', GOOP = ['#fdffbe', '#b8f23c', '#6d8c1a'], sin = Math.sin;
const forest = (b, tint) => { glen(b); if (tint) b.paint('M0 0H1600V900H0Z', tint); };
const cloth = (b, x, y, w, h, ...ink) => { b.oval(x, y + 16, w + 4, h + 2, '#241026'); b.oval(x, y, w, h, b.dye(x - w, 0, x + w, 0, ...ink), INK, 5); };
const between = (t, from, to) => clamp((t - from) / (to - from));

/** The smell is a ribbon. It knows where it is going. */
function smell({ line }, t, from, to) {
  for (let k = 0; k < 3; k++) { let d = ''; for (let i = 0; i <= 40; i++) { const u = i / 40, x = from[0] + (to[0] - from[0]) * u, y = from[1] + (to[1] - from[1]) * u + sin(u * 9 - t * 2.4 + k * 0.5) * (18 + 22 * u) * (1 - u ** 4) + k * 16 * (1 - u); d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; } line(d, ['#ffd98a66', '#ffb0c455', '#fff0c477'][k], [20, 13, 5][k]); }
}
/** Three storeys. `lean` when something large has just gone past it. */
function cake(b, t, { lit = true, lean = 0, cut = false } = {}) {
  const { paint, dye, oval, line, light, at } = b;
  oval(0, 6, 150, 20, '#12061a66');
  paint('M-150 0Q-140 22 0 24Q140 22 150 0Q0 -16 -150 0', dye(-150, 0, 150, 0, '#fff6e6', '#d8b6c6'), INK, 3);
  const storeys = [[112, 0, 62, '#ffb7d3', '#c65a92'], [80, -58, 54, '#fff0cf', '#e0a860'], [48, -108, 44, '#ffb7d3', '#c65a92']];
  storeys.forEach(([w, y, h, a, c], k) => at(0, y, lean * (k + 1) * 0.5, 1, () => {
    paint(`M${-w} 0V${-h}H${w}V0Q0 18 ${-w} 0`, dye(-w, 0, w, 0, a, c), INK, 3.4);
    const n = Math.round(w / 12); let d = `M${-w} ${-h}`; for (let i = 0; i < n; i++) d += `q${w / n} ${i % 2 ? 34 : 20} ${(2 * w) / n} 0`;
    paint(`${d}Q0 ${-h - 16} ${-w} ${-h}`, '#fffaf0', INK, 2.6);
    for (let i = 0; i < n; i++) oval(-w + (w / n) * (2 * i + 1), -12, 5, 5, ['#e2574d', '#8fae3c', '#4a86ff', '#f5c338'][i % 4], INK, 1.6);
    // Where the first slice went.
    if (cut && !k) paint('M40 -58L92 -52V4Q66 12 40 12Z', dye(40, 0, 92, 0, '#8a3a52', '#d98aa8'), INK, 3);
  }));
  at(0, -152, lean * 2, 1, () => {
    line('M0 0V-44', INK, 11); line('M0 0V-44', '#a9ceff', 7); line('M0 0V-44', '#fff', 7, [5, 8]);
    if (lit) { oval(0, -60, 90, 90, light(0, -60, 90, '#ffd98aaa', '#ffb35c00')); oval(sin(t * 9) * 2, -58 + sin(t * 13), 8, 13 + sin(t * 17) * 2, light(0, -54, 15, '#fffbe0', '#ffc24d', '#ff7a2f')); } else for (let i = 0; i < 3; i++) line(`M0 ${-48 - i * 16}q${8 + i * 3} -7 0 -14`, `rgba(240,225,240,${0.5 - i * 0.13})`, 4);
  });
}
const slice = (b) => { b.oval(0, 0, 100, 22, '#fff6e6', INK, 4); b.oval(0, -3, 66, 12, '#e6cfd8', INK, 2); b.paint('M-34 -4L30 -4L34 -50Q0 -66 -28 -46Z', b.dye(-30, 0, 34, 0, '#ffb7d3', '#c65a92'), INK, 3); b.line('M-30 -26H32', '#fffaf0', 7); b.oval(2, -62, 8, 8, '#e2574d', INK, 2.4); };
function confetti(b, t) { for (let i = 0; i < 34; i++) { const x = (i * 137 + sin(t + i) * 30) % 1500, y = (i * 91 + t * 70) % 780; b.at(x, y, t * 2 + i, 1, () => b.paint('M-6 -3H6V3H-6Z', ['#ff4fa8', '#4a86ff', '#ffd23c', '#7ff0c0', '#ff7a33'][i % 5])); } }

/** Eyelids for the painted portrait. `shut` 0..1, `glad` turns the closed eye into a smile. */
function lids(b, shut, glad = false) {
  if (shut < 0.05) return;
  for (const [x, y, s] of [[1140, 290, 0.6], [1292, 284, 1]]) b.at(x, y, -0.1, s, () => {
    const low = mix(-40, glad ? 44 : 58, shut);
    b.paint(`M-72 -4Q-28 -96 70 -10Q66 ${low} 0 ${low + 8}Q-62 ${low + 4} -72 -4`, b.dye(0, -60, 0, 60, '#ffe1a3', '#c5844d', '#87422d'), INK, 5);
    if (shut > 0.8) b.line(glad ? 'M-52 34Q-4 -14 52 28' : 'M-54 40Q-4 66 56 34', '#4b2130', 9);
  });
}
/** Whoever was swallowed looks out of the three windows of the painted nose. */
function lodgers(b, draw, t, mad) { [[1108, 440, 'pink', 1.15], [1015, 536, 'green', 1], [916, 582, 'blue', 1]].forEach(([x, y, coat, s], i) => { b.c.save(); b.c.clip(new Path2D(`M${x - 38 * s} ${y}a${38 * s} ${48 * s} 0 1 0 ${76 * s} 0a${38 * s} ${48 * s} 0 1 0 ${-76 * s} 0`)); draw('face', x + sin(t * 3 + i) * 4, y + 12 + Math.abs(sin(t * 4 + i * 2)) * -6, 1.15 * s, { t: t + i, mad, coat }); b.c.restore(); }); }
const DEEP = [140, 40]; // the portrait stands a little further right for the ending

export const SCENES = {
  smell: [{
    still(b) { forest(b); portrait(b); proscenium(b); },
    live(b, draw, t) {
      // Breathe in, lose yourself for a moment, open one eye to see whether it is still there.
      const breath = (t * 0.55) % 2, dream = breath < 1 ? ease(clamp(breath * 1.6)) : ease(clamp((1.7 - breath) * 2.4));
      smell(b, t, [205, 560], [800, 574]);
      lids(b, dream * 0.95, true);
      const drop = (t * 0.42) % 1; b.at(1226, 560 + drop ** 3 * 240, 0, 1, () => b.paint(`M0 ${-16 - drop * 14}Q13 6 0 13Q-13 6 0 ${-16 - drop * 14}`, b.light(-3, 0, 20, ...GOOP), '#33471a', 2.4));
      b.at(205, 742, 0, 0.8, () => cake(b, t));
      draw('captain', 388, 752, 0.86, { t, glad: true, arms: 'up' }); draw('runner', 478, 764, 0.72, { t, seed: 2, glad: true, arms: 'up' }); draw('runner', 50, 768, 0.72, { t, seed: 5, glad: true, arms: 'up', flip: true });
    },
  }],
  follow: [{
    still(b) { forest(b); for (let i = 0; i < 3; i++) cloth(b, 330 + i * 470, 610 + (i % 2) * 40, 206, 26, '#a7618a', '#f0c3a4', '#7c3d68'); },
    live(b, draw, t) {
      const body = trunk(b), x = 1210 + sin(t * 0.7) * 60;
      smell(b, t, [1660, 270], [x + 60, 440]);
      draw('roof', 330, 610, 1.1, { t, mad: 1 }); draw('glider', 700, 520 + sin(t * 3) * 10, 0.95, { t, mad: 1, flip: true }); draw('runner', 830, 648, 1.05, { t, seed: 1, mad: 1, flip: true }); draw('piper', 1330, 612, 0.98, { t, mad: 0 });
      body.nose({ x: 300, y: 800 }, { x, y: 450 + sin(t * 2) * 12 }, Math.max(0, sin(t * 8)), t, [(t * 0.4) % 1]); body.face(190, 690, { x, y: 450 }, Math.max(0, 1 - Math.abs((t % 3.1) - 0.1) * 9), t);
    },
  }],
  alarm: [{
    still(b) { forest(b, '#1a123f77'); for (let i = 0; i < 26; i++) { const x = b.rand(1600), y = b.rand(180, 380); b.line(`M${x} -10V${y}`, '#120b26', 3); b.oval(x, y + 20, 90, 90, b.light(x, y + 20, 90, '#ffb35c77', '#ff965b00')); b.oval(x, y + 20, 13, 20, b.light(x, y + 20, 20, '#fff9b2', '#ffac52', '#862039'), '#54222e', 3); } cloth(b, 800, 726, 636, 54, '#6d3f6e', '#e6b19a', '#5a2f60'); },
    live(b, draw, t) {
      const swing = sin(t * 7) * 0.32, frame = 'M640 180V726M960 180V726M620 184H980';
      b.line(frame, INK, 24); b.line(frame, '#a8623f', 16);
      b.at(800, 190, swing, 1, () => { b.paint('M-26 0Q-30 -10 0 -12Q30 -10 26 0Q80 40 92 170Q124 206 118 222H-118Q-124 206 -92 170Q-80 40 -26 0', b.dye(-100, 0, 100, 0, '#ffe391', '#de9033', '#803423'), INK, 6); b.seam('M-96 176Q0 200 96 176', 5); b.oval(sin(t * 7 + 1) * 40, 240, 26, 28, '#803423', INK, 5); });
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const r = 190 + k * 46 + ((t * 90) % 46); b.line(`M${800 + s * r} ${290 - r * 0.3}Q${800 + s * r * 1.16} 350 ${800 + s * r} ${410 + r * 0.3}`, `rgba(255,240,196,${0.5 - k * 0.14})`, 7); }
      draw('captain', 800, 730, 1.2, { t, mad: 1, arms: 'up' }); draw('digger', 430, 742, 1.2, { t, mad: 1 }); draw('brute', 1210, 742, 0.95, { t, mad: 1 }); draw('runner', 300, 720, 1, { t, seed: 3, mad: 1, flip: true }); draw('floater', 1080, 520, 0.8, { t, mad: 1 }); draw('dragon', 230, 440, 0.8, { t, mad: 1, flip: true });
      // The other alarm: the smallest one, with the smallest bell, taking it just as seriously.
      draw('runner', 590, 768, 0.62, { t, seed: 4, mad: 1, arms: 'none', hat: true, hold: () => { const w = sin(t * 21) * 0.6; b.line('M-14 -56Q-38 -70 -38 -100', INK, 12); b.line('M-14 -56Q-38 -70 -38 -100', '#8fae3c', 8); b.at(-38, -104, w, 1, () => { b.line('M0 0V-22', INK, 9); b.paint('M-9 -20Q-12 -44 0 -46Q12 -44 9 -20L20 -4H-20Z', b.dye(-16, 0, 16, 0, '#ffe391', '#de9033'), INK, 3); }); } });
      for (let k = 0; k < 2; k++) b.line(`M${548 - k * 14} ${676 - k * 6}q-9 11 -2 24`, `rgba(255,240,196,${sin(t * 21 + k) * 0.4 + 0.4})`, 4);
    },
  }],
  build: [{
    still(b) { forest(b, '#4a435f88'); cloth(b, 800, 742, 716, 60, '#5c5170', '#d6b8b0', '#4b3f60'); },
    live(b, draw, t) {
      draw('double', 900, 742, 2.4, { t, mad: 1 });
      const ladder = 'M1130 740V250M1290 740V250M1110 420H1320M1110 600H1320M1130 600L1290 420';
      b.line(ladder, INK, 20); b.line(ladder, '#b9763f', 12);
      // It has manners: a flower in the nose, held out to nobody yet.
      b.at(512, 604 + sin(t * 2.4) * 17, sin(t * 2.4) * 0.12 - 0.12, 1.5, () => { b.line('M22 22Q4 10 -2 -20', INK, 9); b.line('M22 22Q4 10 -2 -20', '#8fae3c', 5); for (let i = 0; i < 7; i++) b.at(-2, -26, i * 0.9, 1, () => b.oval(0, -15, 8, 12, '#fff6e6', INK, 2)); b.oval(-2, -26, 9, 9, '#f5c338', INK, 2.4); });
      draw('runner', 1200, 416, 1, { t, mad: 0.3, arms: 'up' }); draw('digger', 1210, 596, 0.95, { t, mad: 0.2 }); draw('kitchen', 300, 742, 1.1, { t, mad: 0.6 }); draw('piper', 1420, 750, 1, { t, mad: 0 });
      draw('glider', 690, 330, 0.95, { t, seed: 3, mad: 0.2 });
    },
  }],
  cake: [
    { // Everybody else is in the nose. One is left, and it is standing in front of the cake.
      line: 'It was a birthday. Somebody very small was not going to share.',
      still(b) { forest(b, '#12081edd'); b.oval(560, 700, 520, 420, b.light(560, 640, 520, '#ffd98a99', '#ffbf6e2e', '#ffbf6e00')); b.at(...DEEP, 0, 1, () => portrait(b)); b.paint('M0 0H1600V900H0Z', b.light(560, 620, 1150, '#12081e00', '#12081e55', '#12081ed0')); cloth(b, 470, 742, 450, 44, '#5a2f4c', '#f0b98a', '#4a2140'); },
      live(b, draw, t) {
        b.at(...DEEP, 0, 1, () => { lodgers(b, draw, t, 1); lids(b, Math.max(0, 1 - Math.abs((t % 2.9) - 1.4) * 10)); });
        b.at(330, 736, 0, 1.1, () => cake(b, t));
        const push = sin(t * 9) * 3; draw('runner', 610 + push, 752, 0.95, { t, mad: 0.5, arms: 'wide', hat: true });
        // A shadow of the nose, very close.
        b.oval(770, 760, 120 + sin(t * 2) * 8, 16, '#12081e66');
      },
    },
    { // Held breath, tremble, everybody out.
      line: 'So the nose thought about it. Then it had to sneeze.',
      still(b) { forest(b, '#5a243f88'); b.oval(620, 520, 620, 460, b.light(620, 520, 620, '#ffd98a88', '#ffbf6e33', '#ffbf6e00')); cloth(b, 470, 742, 450, 44, '#6d3f5e', '#f0c3a4', '#5a2f50'); },
      hero(b) { b.at(...DEEP, 0, 1, () => portrait(b)); },
      live(b, draw, t, hero) {
        const ah = ease(between(t, 0.5, 1.7)), choo = between(t, 1.8, 2.05), after = Math.max(0, t - 2.05), shake = (t > 1 && t < 1.8 ? 3 : 0) + (after > 0 ? 16 * Math.exp(-after * 4) : 0);
        b.c.save(); b.c.translate(sin(t * 61) * shake, sin(t * 47) * shake * 0.6);
        b.at(330, 736, 0, 1.1, () => cake(b, t, { lit: choo < 0.5, lean: after > 0 ? -0.16 * Math.exp(-after * 1.7) * Math.cos(after * 9) : 0 }));
        const back = ah * 34 - choo * 74 + ease(between(after, 0, 0.7)) * 40;
        b.at(back, -ah * 22 + choo * 22, 0, 1, () => { hero(); b.at(...DEEP, 0, 1, () => { if (choo < 0.5) lodgers(b, draw, t, 0.4); lids(b, after > 1.3 ? 0 : ah); }); });
        draw('runner', 610 - 50 * choo, 752, 0.95, { t, mad: 0, arms: after > 0 ? 'up' : 'wide', glad: after > 1.2, hat: true });
        if (after > 0) {
          const spray = Math.exp(-after * 2.2);
          for (let i = 0; i < 26; i++) { const a = 2.75 + ((i * 0.618) % 1) * 0.85, far = (1 - Math.exp(-after * (2 + (i % 5) * 0.5))) * (420 + (i % 7) * 130), x = 880 + Math.cos(a) * far, y = 600 - sin(a) * far * 0.9 + after ** 2 * 120; b.oval(x, y, 9 + (i % 4) * 7, 8 + (i % 4) * 6, b.light(x - 4, y - 5, 30, ...GOOP), '#33471a', 2.4); }
          for (let i = 0; i < 9; i++) b.line(`M${850 - i * 6} ${520 + i * 16}Q${620 - i * 30} ${470 + i * 26} ${300 - i * 50} ${330 + i * 62}`, `rgba(255,248,214,${0.5 * spray})`, 10, [60, 26]);
          // They come out in the order they went in, and land wherever it suits them.
          ['captain', 'glider', 'digger', 'brute', 'netter', 'piper', 'runner', 'packer'].forEach((kind, i) => {
            const u = between(after, i * 0.1, i * 0.1 + 1.05), to = [150, 60, 660, 745, 860, 455, 235, 40][i]; if (u <= 0) return;
            const x = mix(860, to, u), y = mix(590, 742 + (i % 3) * 14, u) - sin(u * Math.PI) * (330 + (i % 4) * 70), big = kind === 'brute' || kind === 'packer';
            b.at(x, y - 40, u < 1 ? u * 9 : 0, 1, () => draw(kind, 0, 40, big ? 0.55 : 0.8, { t: t + i, mad: u < 1 ? 1 : 0, arms: 'up' }));
          });
        }
        b.c.restore();
      },
    },
    { // One more plate. The smallest one brings it over in person.
      still(b) { forest(b, '#7a2a3f66'); b.oval(700, 380, 720, 520, b.light(700, 420, 720, '#ffd98abb', '#ffbf6e44', '#ffbf6e00')); b.at(...DEEP, 0, 1, () => portrait(b)); for (let i = 0; i < 9; i++) { const x = 60 + i * 130, y = 236 + 46 * sin((i / 8) * Math.PI); b.at(x, y, 0, 1, () => b.paint('M-34 0H34L0 62Z', ['#e2574d', '#f5c338', '#4a86ff', '#8fae3c', '#f0479c'][i % 5], INK, 3)); } b.line('M20 232Q590 320 1150 232', '#fff0c4', 4); b.paint('M-20 760Q600 690 1230 768V900H-20Z', b.dye(0, 720, 0, 900, '#a8623f', '#54222e', '#2b1020'), INK, 6); b.seam('M-10 786Q600 716 1220 792', 5); },
      live(b, draw, t) {
        const come = ease(between(t, 0.6, 3)), happy = ease(between(t, 3, 3.5)), x = mix(660, 960, come);
        b.at(...DEEP, 0, 1, () => {
          b.at(1268, 176, -0.24, 1.5, () => { b.paint('M-44 26L4 -84L46 20Q0 40 -44 26', b.dye(-40, 0, 44, 0, '#8fd8ff', '#4a86ff', '#243b96'), INK, 4); for (let i = 0; i < 5; i++) b.oval(-20 + (i % 3) * 20, 12 - Math.floor(i / 3) * 34, 6, 6, '#ffe391', INK, 1.6); b.oval(4, -86, 13, 13, '#ff8bb8', INK, 3); });
          lids(b, happy || Math.max(0, 1 - Math.abs((t % 2.3) - 0.2) * 9), true);
        });
        draw('piper', 505, 742, 0.86, { t, mad: 0 }); draw('brute', 700, 742, 0.62, { t, mad: 0, glad: true });
        b.at(330, 742, 0, 1.12, () => cake(b, t, { cut: true }));
        draw('captain', 130, 754, 1, { t, seed: 2, glad: true, arms: 'up' }); draw('glider', 40, 764, 0.95, { t, seed: 4, glad: true, arms: 'up' }); draw('digger', 594, 768, 0.86, { t, glad: true }); draw('floater', 190, 470, 0.7, { t, glad: true }); draw('netter', 760, 470, 0.62, { t, glad: true });
        draw('runner', x - 118, 772, 0.8, { t, glad: true, arms: come < 1 ? 'push' : 'up', hat: true, flip: true });
        b.at(x, 774, 0, 0.92, () => slice(b));
        if (happy > 0) for (let i = 0; i < 4; i++) { const u = (t * 0.45 + i / 4) % 1; b.c.globalAlpha = happy * (1 - u); b.at(1130 + sin(u * 7 + i) * 30, 300 - u * 230, sin(i) * 0.3, 0.5 + u * 0.7, () => b.paint('M0 22C-34 -2 -22 -30 0 -14C22 -30 34 -2 0 22', '#ff8bb8', INK, 4)); b.c.globalAlpha = 1; }
        confetti(b, t);
      },
    },
  ],
};
