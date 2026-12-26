// Twelve jars. Each one is painted once and then used wherever its snack is shown.
import { SNACKS } from '../sim/kit.js';
import { tools } from './paint.js';

const INK = '#2a1526';
const LID = { nose: ['#ffcf8f', '#d9743f', '#7b2f2c'], paws: ['#cfe6a4', '#7c9a4c', '#3c4f2a'], belly: ['#f4b8d4', '#b85a94', '#5a2456'] };

// What is inside. Drawn between x -58..58 and y -112..-8, the glass goes over it.
const FILL = {
  noodle: ({ line }) => { for (let i = 0; i < 9; i++) for (const [ink, w] of [['#7a4a22', 12], ['#ffdf93', 8], ['#fff3cc', 2.5]]) line(`M${-52 + i * 5} -14Q${-70 + i * 22} -52 ${-34 + i * 9} -66T${50 - i * 9} -100`, ink, w); },
  pepper: ({ paint, at, line, rand }) => { for (let i = 0; i < 9; i++) at(-38 + (i % 3) * 38, -92 + Math.floor(i / 3) * 34, rand(-1, 1), 1, () => { paint('M-4 -14Q24 -20 20 6Q12 34 -10 30Q8 12 -4 -14', '#e0432f', INK, 2.4); line('M2 -8Q14 2 6 18', '#ffb09a', 3); line('M0 -14q-4 -10 -12 -9', '#6f9e34', 5); }); },
  skewer: ({ line, oval, light }) => { for (const [x, a] of [[-30, -6], [2, 2], [32, 8]]) { line(`M${x} -8L${x + a} -136`, INK, 7); line(`M${x} -8L${x + a} -136`, '#e5bd7c', 4); for (let i = 0; i < 4; i++) oval(x + a * (i / 4), -26 - i * 25, 15, 12, light(x - 4, -32 - i * 25, 20, ...(i % 2 ? ['#ffd1a0', '#e8823f', '#8f3b1f'] : ['#f3f0b0', '#a9b547', '#55611f'])), INK, 2.4); } },
  fizz: ({ paint, oval, dye, rand }) => { paint('M-58 -92Q-30 -104 0 -92T58 -92V-8H-58Z', dye(0, -100, 0, 0, '#ffe37a', '#ff9d3c', '#d1482f')); for (let i = 0; i < 34; i++) { const r = rand(2, 8); oval(rand(-50, 50), rand(-104, -14), r, r, '#fff6cc77', '#fff6ccbb', 1.5); } },
  dumpling: ({ paint, at, line, dye }) => { for (const [x, y] of [[-32, -26], [8, -22], [38, -34], [-26, -66], [18, -68], [-4, -102]]) at(x, y, x / 90, 1, () => { paint('M-26 10Q-30 -14 -6 -20Q0 -30 7 -20Q30 -14 26 10Q0 22 -26 10', dye(-20, -20, 18, 14, '#fffbe8', '#ecd7b4', '#a98058'), INK, 2.6); line('M-14 -8Q-6 -16 0 -20M14 -8Q8 -16 0 -20M0 -6V-20', '#a98058', 2.4); }); },
  honey: ({ paint, dye, oval, line }) => { paint('M-58 -96Q0 -86 58 -96V-8H-58Z', dye(-40, -90, 40, -10, '#ffdc6e', '#e9971f', '#8f4a10')); oval(-20, -52, 8, 13, '#ffe99b88'); line('M14 -150L2 -40', INK, 10); line('M14 -150L2 -40', '#d79a5a', 6); for (let i = 0; i < 4; i++) oval(1 + i, -36 - i * 9, 17 - i, 6, '#c98a4d', INK, 2); },
  onion: ({ paint, at, line, dye }) => { for (const [x, y, s] of [[-28, -32, 1], [28, -30, 0.95], [0, -78, 1.05]]) at(x, y, x / 70, s, () => { line('M0 -26Q-6 -44 -16 -46M0 -26Q4 -46 14 -48', '#8fae3c', 5); paint('M0 -34Q8 -22 24 -12Q36 14 0 26Q-36 14 -24 -12Q-8 -22 0 -34', dye(-24, 0, 26, 0, '#f8d4ef', '#c274b4', '#6b2c66'), INK, 2.6); line('M0 -30Q-20 0 -4 24M0 -30Q18 -2 6 24M0 -30V25', '#7b3a76aa', 2.2); }); },
  popcorn: ({ oval, light, rand, at }) => { for (let i = 0; i < 26; i++) at(rand(-46, 46), rand(-116, -18), rand(3), rand(0.8, 1.15), () => { for (const [x, y] of [[-8, 0], [8, -2], [0, -9], [1, 7]]) oval(x, y, 10, 9, light(x - 3, y - 4, 14, '#fffef2', '#ffe9b0', '#e3ac58'), '#9a6233', 1.6); }); },
  dough: ({ oval, light, line }) => { oval(0, -46, 60, 42, light(-20, -70, 90, '#fff8e2', '#f0d6aa', '#b98a5a'), INK, 2.6); oval(4, -100, 50, 36, light(-14, -120, 76, '#fffaf0', '#f3dcb4', '#c39a6b'), INK, 2.6); line('M-22 -100q8 7 16 0M14 -100q8 7 16 0', INK, 3.4); line('M-2 -88q6 5 12 0', INK, 2.6); },
  mint: ({ paint, at, line, dye, rand }) => { for (let i = 0; i < 13; i++) at(rand(-40, 40), -20 - i * 7, rand(-1.3, 1.3), 1, () => { paint('M0 0Q-24 -14 -10 -36Q0 -48 10 -36Q24 -14 0 0', dye(-14, -20, 14, -20, '#d9fff0', '#79e0bb', '#2c8368'), INK, 2); line('M0 -2V-38', '#1f6a53', 1.8); }); },
  bib: ({ paint, seam, line, dye }) => { paint('M-44 -108Q0 -70 44 -108L52 -20Q0 6 -52 -20Z', dye(-40, -100, 40, 0, '#ffffff', '#f4e3ea', '#c79fb6'), INK, 3); seam('M-38 -96Q0 -58 38 -96L44 -26Q0 -4 -44 -26Z', 2.4, '#e2574d'); line('M-10 -46q-10 -12 -14 0t14 16q18 -4 14 -16t-14 0', '#e2574d', 4); line('M-44 -108q-10 -12 0 -16M44 -108q10 -12 0 -16', '#e2574d', 5); },
  soda: ({ paint, oval, dye, rand, line }) => { paint('M-58 -84H58V-8H-58Z', dye(0, -90, 0, 0, '#ffc3dc', '#e85f9c', '#7f2560')); for (let i = 0; i < 9; i++) oval(-48 + i * 12, -88 - (i % 3) * 5, 14, 12, '#fff2f6', '#c98aa8', 1.6); for (let i = 0; i < 14; i++) oval(rand(-48, 48), rand(-74, -16), 3, 3, '#ffe3ee99'); line('M26 -156L4 -30', INK, 12); line('M26 -156L4 -30', '#fff0c4', 8); line('M26 -156L4 -30', '#e2574d', 8, [10, 12]); },
};

let shelf = null;
/** id → picture address. Painted when the first screen asks for it. */
export function jars() {
  if (shelf) return shelf;
  shelf = {};
  for (const { id, shelf: row } of SNACKS) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 400 }), brush = tools(canvas, { seed: id.length * 77 + id.charCodeAt(0) }), { c, paint, oval, light, dye, line, seam } = brush;
    c.translate(160, 372); c.scale(1.9, 1.9);
    const glass = 'M-50 -128Q-66 -118 -66 -98V-16Q-66 0 -48 0H48Q66 0 66 -16V-98Q66 -118 50 -128Z';
    oval(4, 1, 74, 9, '#12061a77');
    paint(glass, dye(-60, 0, 60, 0, '#6b4a7c', '#3c2150', '#241034'));
    c.save(); c.clip(new Path2D(glass)); FILL[id]?.(brush); paint('M-66 -20H66V4H-66Z', '#1b0b2255'); c.restore();
    paint(glass, dye(-66, 0, 66, 0, '#ffffff55', '#ffffff08', '#ffffff14', '#ffffff3a'), INK, 4);
    line('M-52 -104Q-56 -60 -52 -22', '#ffffffbb', 6); line('M-40 -108V-90', '#ffffff99', 5); line('M54 -96V-40', '#ffffff55', 4);
    // Cloth over the lid, tied with a string. Its colour tells the shelf.
    const cloth = LID[row];
    paint('M-60 -118Q-66 -106 -52 -108Q-44 -98 -32 -107Q-18 -97 -4 -107Q12 -97 24 -107Q38 -98 48 -108Q66 -106 60 -118Q56 -154 0 -156Q-56 -154 -60 -118', light(-20, -146, 90, ...cloth), INK, 3.6);
    seam('M-50 -113Q0 -104 50 -113', 2); line('M-56 -124Q0 -112 56 -124', INK, 6); line('M-56 -124Q0 -112 56 -124', '#fff0c4', 3);
    for (const [x, y] of [[-30, -140], [2, -146], [32, -138], [-8, -130], [20, -126]]) oval(x, y, 3.2, 3.2, '#fff0c477');
    brush.grain(16);
    shelf[id] = canvas.toDataURL();
  }
  return shelf;
}
