// The long branch behind the map: four places in one picture, from the garden to the oldest kitchen.
// Two layers. The far one moves slower than the near one, which carries the branch itself.
import { mix } from '../core/math.js';
import { twig } from './door.js';
import { tools } from './paint.js';

export const HIGH = 900, WIDE = 6240, DEPTH = 0.55;
const farWide = Math.ceil((WIDE - 1600) * DEPTH + 2300);
/** Where the twelve stops stand. Every place is three stops, with a wider step into the next one. */
export const STOPS = Array.from({ length: 12 }, (_, i) => 640 + i * 400 + Math.floor(i / 3) * 150);
export const branch = (x) => 508 + 38 * Math.sin(x / 330) + 17 * Math.sin(x / 147 + 1);
/** A side door hangs in the gap behind its stop, or before it when that one is taken. Where its ledge is. */
export function ledges(afters) {
  const taken = [];
  return afters.map((i) => { let x = STOPS[i] + 200; if (taken.includes(x)) x = STOPS[i] - 200; taken.push(x); return { x, y: branch(x) + thick(x) + 162 }; });
}
const thick = (x) => 30 + (x / WIDE) * 26;

// sky top, sky glow, far trees, near bark light, bark dark, leaf light, leaf dark
const TONE = {
  glade: ['#4a2468', '#eebfd6', '#6f3b80', '#a7618a', '#33162f', '#a45774', '#3b1733'],
  lantern: ['#171238', '#5c4fb4', '#2b2360', '#6a55a4', '#1b1236', '#5d53a8', '#1f1743'],
  storm: ['#3d3850', '#b9b2cc', '#5a5373', '#85789a', '#28213a', '#7d7295', '#2a2340'],
  heart: ['#4b1532', '#ffc27a', '#7c2b46', '#c06a57', '#3a1226', '#d0695a', '#501a31'],
};
const ORDER = ['glade', 'lantern', 'storm', 'heart'];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** The colour of a place, softly turning into the next one's between two stops. */
function toneAt(x, i, alpha = 1) {
  const edges = [0, 1, 2].map((p) => (STOPS[p * 3 + 2] + STOPS[p * 3 + 3]) / 2);
  let at = 0;
  for (const e of edges) at += Math.min(1, Math.max(0, (x - e) / 340 + 0.5));
  const a = hex(TONE[ORDER[Math.floor(at)]][i]), b = hex(TONE[ORDER[Math.min(3, Math.floor(at) + 1)]][i]), t = at % 1;
  return `rgba(${a.map((v, k) => Math.round(mix(v, b[k], t))).join()},${alpha})`;
}
const placeAt = (x) => ORDER[Math.min(3, [0, 1, 2].filter((p) => x > (STOPS[p * 3 + 2] + STOPS[p * 3 + 3]) / 2).length)];
const sheet = (w) => Object.assign(document.createElement('canvas'), { width: w, height: HIGH });

export function paintFar() {
  const canvas = sheet(farWide), brush = tools(canvas, { seed: 44 }), { c, rand, light, paint, oval, at, line } = brush;
  const near = (x) => (x - 800) / DEPTH + 800; // which part of the branch stands in front of this
  for (let x = 0; x < farWide; x += 8) {
    const g = c.createLinearGradient(0, 0, 0, HIGH), n = near(x);
    g.addColorStop(0, toneAt(n, 0)); g.addColorStop(0.46, toneAt(n, 1)); g.addColorStop(0.7, toneAt(n, 2)); g.addColorStop(1, toneAt(n, 0));
    c.fillStyle = g; c.fillRect(x, 0, 9, HIGH);
  }
  // Openings in the crowns, where the light comes from.
  for (let i = 0; i < 9; i++) { const x = 260 + (i * farWide) / 9; oval(x, 330 + rand(-60, 60), 380, 320, light(x, 330, 380, toneAt(near(x), 1, 0.75), toneAt(near(x), 1, 0))); }
  // Three rows of trees with bridges between them, each row darker than the one behind.
  for (let row = 0; row < 3; row++) {
    const alpha = 0.26 + row * 0.2;
    for (let i = 0; i < 26 + row * 5; i++) {
      const x = rand(farWide), w = rand(18, 40) * (1 + row * 0.5), top = rand(-0.2, 0.2);
      at(x, 0, top * 0.3, 1, () => {
        paint(`M${-w} 900Q${w * 0.2} 420 ${-w * 1.4} -20H${w * 1.5}Q${-w * 0.1} 420 ${w * 1.2} 900Z`, toneAt(near(x), 2, alpha));
        // Mushrooms grow out of both sides of the bark.
        for (let k = 0; k < 4; k++) { const y = rand(170, 640), side = k % 2 ? 1 : -1, r = rand(26, 58); paint(`M${side * w * 0.2} ${y - 9}Q${side * (w * 0.6 + r)} ${y - 24} ${side * (w * 0.7 + r)} ${y + 3}Q${side * w} ${y + 13} ${side * w * 0.2} ${y + 11}Z`, toneAt(near(x), 2, Math.min(1, alpha + 0.12))); }
      });
    }
    // One bridge per row, all the way through, on arches.
    const y = (x) => 262 + row * 112 + 26 * Math.sin(x / (210 + row * 40) + row * 2) + 12 * Math.sin(x / 71), tone = (x) => toneAt(near(x), 2, Math.min(1, alpha + 0.2)), beam = 13 + row * 6, step = 170 + row * 26;
    for (let x = -10; x < farWide; x += 10) paint(`M${x} ${y(x)}L${x + 10.6} ${y(x + 10)}V${y(x + 10) + beam}L${x} ${y(x) + beam}Z`, tone(x));
    for (let x = rand(20, 90); x < farWide; x += step) {
      const t = y(x) + beam - 2;
      paint(`M${x - step * 0.42} ${y(x - step * 0.42) + beam - 1}Q${x - 14} ${t + 6} ${x - 9 - row * 3} ${t + 118}L${x - 14 - row * 4} 900H${x + 14 + row * 4}L${x + 9 + row * 3} ${t + 118}Q${x + 14} ${t + 6} ${x + step * 0.42} ${y(x + step * 0.42) + beam - 1}Z`, tone(x));
    }
    // The neighbours are out. They are always out.
    for (let i = 0; i < 190; i++) { const x = rand(farWide), py = y(x) - 5; oval(x, py, 5 + row, 7 + row, tone(x)); line(`M${x - 4} ${py - 5}l-3 -8m9 8l4 -7`, tone(x), 2.4); }
  }
  for (let i = 0; i < 520; i++) {
    const x = rand(farWide), n = near(x), place = placeAt(n), y = rand(60, 640);
    if (place === 'lantern' || (place !== 'storm' && i % 7 === 0)) {
      const r = rand(2, place === 'lantern' ? 9 : 6), warm = i % 5 ? '#ffc46b' : '#ff9fb0';
      line(`M${x} ${y - r * 6}V${y}`, '#1a103055', 1);
      oval(x, y, r * 5, r * 5, light(x, y, r * 5, warm + '66', warm + '00')); oval(x, y, r * 0.8, r * 1.2, '#fff0b8');
    } else if (place === 'storm') at(x, y, 0.35 + rand(-0.3, 0.3), 1, () => (i % 3 ? line(`M0 0h${rand(30, 150)}`, '#e8e2f526', rand(1, 3)) : paint('M0 0Q9 -9 20 0Q9 7 0 0', '#4b405f88')));
    else if (place === 'heart' && i % 3 === 0) line(`M${x} ${y - 120}Q${x + 4} ${y - 40} ${x} ${y}`, '#ffd98a55', rand(2, 7));
  }
  // The heart is the inside of a tree. Its rings close around the kitchen light.
  const hx = farWide - 620;
  for (let i = 9; i > 0; i--) line(`M${hx - i * 92} 900Q${hx - i * 112} ${330 - i * 34} ${hx} ${300 - i * 34}Q${hx + i * 112} ${330 - i * 34} ${hx + i * 92} 900`, i % 2 ? '#6d233c55' : '#ffb87126', 20 + i * 5);
  oval(hx, 430, 330, 330, light(hx, 430, 330, '#fff3c0cc', '#ffbf6e66', '#ffbf6e00'));
  brush.speckle(17);
  return canvas;
}

/** `doors`: where the side doors hang, see ledges(). */
export function paintNear(doors) {
  const canvas = sheet(WIDE), brush = tools(canvas, { seed: 91 }), { rand, light, dye, paint, oval, at, line, c } = brush;
  const run = (from, to, y) => { let d = ''; for (let x = from; x <= to; x += 40) d += `${d ? 'L' : 'M'}${x} ${y(x).toFixed(1)}`; return d; };
  const leaf = (x, y, angle, size, shade = 0) => at(x, y, angle, size, () => {
    paint('M0 0Q-62 18 3 98Q56 18 0 0', dye(-31, 22, 26, 26, toneAt(x, 6), toneAt(x, 5), toneAt(x, 6)), toneAt(x, 4), 2.4);
    line('M0 0Q-13 28 3 98M-24 26L-6 50L18 22', '#ffd9b255', 2.4);
    if (shade) paint('M0 0Q-62 18 3 98Q56 18 0 0', `rgba(20,8,28,${shade})`);
  });
  function lantern(x, y, size) {
    const storm = placeAt(x) === 'storm';
    at(x, y, storm ? -0.22 : 0, size, () => {
      line('M0 -90V0', toneAt(x, 4), 4);
      oval(0, 40, 104, 104, light(0, 40, 104, '#ffb35caa', '#ff965b00'));
      oval(0, 40, 25, 40, light(0, 40, 41, '#fff9b2', '#ffac52', '#862039'), '#54222e', 4);
      for (let j = -1; j <= 1; j++) line(`M0 2q${j * 33} 35 0 78`, '#773533', 3);
      for (const r of [-0.9, 0, 0.9]) at(0, -2, r, 0.24, () => paint('M0 0Q-62 18 3 98Q56 18 0 0', toneAt(x, 5), toneAt(x, 4), 4));
    });
  }
  // Roots and twigs that carry the branch, drawn first so that they come from behind it.
  for (let x = 90; x < WIDE; x += 230) {
    const top = branch(x) + 10, lean = rand(-70, 70), w = rand(12, 26);
    paint(`M${x - w} ${top}Q${x + lean * 0.3} ${top + 150} ${x + lean - w * 1.6} 910H${x + lean + w * 1.6}Q${x + lean * 0.5 + w} ${top + 150} ${x + w} ${top}Z`, dye(x - w, 0, x + w * 1.4, 0, toneAt(x, 3), toneAt(x, 4)), toneAt(x, 4), 3);
  }
  for (const { x, y } of doors) twig(brush, x, y, branch(x), { bark: toneAt(x, 3), dark: toneAt(x, 4), leaf: toneAt(x, 5) });
  // The branch, in slices so that it can change its colour on the way.
  const top = (x) => branch(x) - thick(x), low = (x) => branch(x) + thick(x);
  for (let x = -40; x < WIDE; x += 20) {
    const g = c.createLinearGradient(0, top(x), 0, low(x));
    g.addColorStop(0, toneAt(x, 3)); g.addColorStop(0.32, toneAt(x, 3)); g.addColorStop(1, toneAt(x, 4));
    paint(`M${x} ${top(x)}L${x + 21} ${top(x + 21)}L${x + 21} ${low(x + 21)}L${x} ${low(x)}Z`, g);
  }
  line(run(-40, WIDE, top), '#24102b', 6); line(run(-40, WIDE, low), '#1b0b22', 8);
  for (let k = 0; k < 9; k++) { const u = rand(-0.8, 0.85); line(run(-40, WIDE, (x) => branch(x) + thick(x) * (u + 0.13 * Math.sin(x / 97 + k))), k % 3 ? '#1a0b2440' : '#ffd2a033', rand(1.5, 5), [rand(30, 170), rand(18, 90)]); }
  for (let i = 0; i < 46; i++) { const x = rand(WIDE), y = branch(x) + rand(-10, 16); oval(x, y, rand(9, 20), rand(5, 10), toneAt(x, 4, 0.55), '#ffcf9d2e', 2); }
  // Moss on the lit edge, a few things growing on it.
  for (let x = 0; x < WIDE; x += 13) at(x, top(x) + 5, rand(-0.5, 0.5), 1, () => line(`M0 0Q${rand(-5, 5)} -8 ${rand(-8, 8)} ${-rand(7, 17)}`, toneAt(x, x % 3 ? 5 : 3), rand(2.4, 4.6)));
  for (const x of STOPS) {
    // A bracket mushroom for every stop. It holds a brute, so it holds everybody.
    const y = top(x);
    oval(x, y + 9, 158, 24, toneAt(x, 4), '#1b0b22', 4);
    oval(x, y + 1, 156, 21, dye(x - 150, 0, x + 150, 0, toneAt(x, 5), '#f0c3a4', toneAt(x, 5)), '#24102b', 3.4);
    line(`M${x - 128} ${y + 1}Q${x} ${y + 16} ${x + 128} ${y + 1}M${x - 90} ${y - 5}Q${x} ${y + 6} ${x + 90} ${y - 5}`, toneAt(x, 4, 0.5), 3);
    for (const s of [-1, 1]) lantern(x + s * rand(176, 200), top(x + s * 190) - rand(118, 190), 0.42);
  }
  for (let i = 0; i < 74; i++) { const x = rand(WIDE), under = i % 3; leaf(x, under ? low(x) - 5 : top(x) + 4, under ? rand(-0.7, 0.7) : 3.14 + rand(-0.8, 0.8), rand(0.35, 0.72)); }
  // The kitchen door at the end of everything.
  at(WIDE - 330, top(WIDE - 330), 0, 1, () => {
    oval(0, -170, 340, 340, light(0, -170, 340, '#ffd98a99', '#ffbf6e00'));
    paint('M-120 8V-150Q-112 -290 0 -300Q112 -290 120 -150V8Z', dye(0, -300, 0, 0, '#8a3a3c', '#451528'), '#24102b', 6);
    paint('M-88 6V-146Q-82 -258 0 -266Q82 -258 88 -146V6Z', light(0, -90, 190, '#fff6c9', '#ffc766', '#d9743f'), '#5a2230', 5);
    line('M0 -262V4M-86 -120H86', '#8a3a3c', 7);
  });
  // Hanging crowns above and dark hills in front.
  for (let i = 0; i < 74; i++) { const x = (i * WIDE) / 74 + rand(-30, 30); leaf(x, -34 + rand(-14, 20), rand(-0.6, 0.6), rand(0.9, 1.9), 0.42); }
  for (let i = 0; i < 24; i++) { const x = rand(WIDE); lantern(x, rand(60, 160), rand(0.3, 0.7)); }
  const hill = (x) => 838 + 26 * Math.sin(x / 240 + 2) + 12 * Math.sin(x / 83);
  for (let x = -20; x < WIDE; x += 20) paint(`M${x} ${hill(x)}L${x + 21} ${hill(x + 21)}V901H${x}Z`, dye(0, 800, 0, 900, toneAt(x, 4), '#12061a'));
  for (let i = 0; i < 90; i++) { const x = rand(WIDE); leaf(x, hill(x) + 14, 3.14 + rand(-0.9, 0.9), rand(0.35, 0.8), 0.45); }
  brush.speckle(20);
  return canvas;
}
