// The last place. Warm light, honey, and the end of their patience.

// 10 · A parade. Wall in front, shooters behind, music at the back. Pull out the right piece and it falls into itself.
export const PARADE = [
  { name: 'The drum majors', list: [
    [0.8, 'brute', 4, { a: 0, spread: 1, gap: 0 }], [1.2, 'packer', 2, { a: 0, spread: 0.6 }], [2, 'hush'], [4, 'clear', 2],
    [5, 'floater', 14, { a: 0, spread: 1.4, d: 40, y: 20, gap: 0.6 }], [8, 'brute', 2, { a: -0.6, spread: 0.3 }], [8.4, 'piper', 1, { a: -0.6 }], [11, 'rush', 14, { a: 0.5, form: 'snake' }],
  ] },
  { name: 'Floats', list: [
    [0.6, 'hauler', 2, { a: 0, spread: 1.4, gap: 8 }], [2, 'roof', 4, { a: 0, spread: 1 }], [8, 'brute', 2, { a: 0.5, spread: 0.4 }], [8.5, 'packer', 2, { a: 0.5, spread: 0.3 }], [13, 'clear', 6],
    [14, 'hauler', 1, { a: 0 }], [15, 'roof', 2, { a: -0.5, spread: 0.4 }], [16, 'dragon', 2, { a: 0.3, spread: 1 }],
  ] },
  { name: 'Side streets', list: [
    [0.6, 'brute', 2, { a: 0, spread: 0.4 }], [1, 'packer', 1, { a: 0 }], [4, 'glider', 2, { a: -0.7, spread: 0.3, gap: 1.6 }], [6, 'digger', 2, { a: 0.7, spread: 0.3 }], [10, 'glider', 2, { a: 0.7, spread: 0.3, gap: 1.6 }], [13, 'digger', 2, { a: -0.7, spread: 0.3 }], [17, 'clear', 6],
    [18, 'netter', 1, { a: 0 }], [19, 'brute', 2, { a: 0, spread: 1.3 }], [25, 'rush', 17, { a: 0 }],
  ] },
  { name: 'Confetti', list: [
    [0.6, 'brute', 5, { a: 0, spread: 1.5, gap: 0 }], [2, 'bomb', 1, { a: -0.5 }], [5, 'bomb', 1, { a: 0.5 }], [8, 'bomb', 1, { a: 0 }], [14, 'clear', 5], // it is their own fault for flying over it
    [15, 'floater', 22, { a: 0, spread: 1.6, d: 34, y: 18, gap: 0.5 }], [18, 'packer', 4, { a: 0, spread: 1.4 }],
  ] },
  { name: 'The very end of the parade', list: [
    [0.5, 'hush'], [2.5, 'piper', 2, { a: 0, spread: 0.8 }], [3.5, 'brute', 4, { a: 0, spread: 1.2, gap: 0 }], [4, 'packer', 1, { a: 0 }], [11, 'rush', 17, { a: 0.6 }], [14, 'glider', 3, { a: 0, spread: 1.6, gap: 2 }], [20, 'clear', 5],
    [21, 'hauler', 2, { a: 0, spread: 1.2, gap: 12 }], [23, 'roof', 2, { a: 0, spread: 1 }], [27, 'brute', 3, { a: 0.4, spread: 0.6 }], [29, 'rush', 18, { a: 0, form: 'row' }], [33, 'clear', 7],
    [34, 'brute', 4, { a: 0, spread: 1.3, gap: 0 }], [34.5, 'packer', 1, { a: 0 }], [35, 'piper', 1, { a: 0 }], [37, 'bomb', 2, { a: 0, spread: 1, gap: 7 }], [44, 'digger', 2, { a: 0, spread: 1.4 }], [46, 'packer', 2, { a: 0, spread: 1.4 }], [47, 'glider', 2, { a: 0, spread: 1.4, gap: 2.4 }], [49, 'rush', 17, { a: -0.3 }], [50, 'brute', 3, { a: 0.3, spread: 0.7 }],
  ] },
];

// 11 · Seven courses. The card tells you what is coming, so nobody can say they were not warned.
const card = (course, dish, hint) => ({ course, dish, hint });
export const KITCHEN = [
  { name: 'Amuse-bouche', menu: card('First', 'Forty small ones, freshly dropped', 'Open wide'), list: [
    [0.8, 'floater', 26, { a: 0, spread: 1.6, d: 30, y: 15, gap: 0.7 }], [4, 'rush', 17, { a: -0.5 }], [6, 'rush', 17, { a: 0.5 }], [9, 'floater', 22, { a: 0, spread: 1, d: 34, y: 18, gap: 0.6 }] ] },
  { name: 'Soup', menu: card('Second', 'Leaf broth with thunder', 'Lift the lids'), list: [
    [0.8, 'roof', 6, { a: 0, spread: 1.5, gap: 0 }], [6, 'bomb', 3, { a: 0, spread: 1.2, gap: 7 }], [8, 'packer', 1, { a: 0.1 }], [9, 'roof', 3, { a: 0, spread: 0.6 }], [11, 'rush', 17, { a: 0.4, form: 'snake' }], [13, 'glider', 2, { a: -0.2, spread: 1, gap: 2 }], [14, 'brute', 3, { a: 0.2, spread: 0.8 }] ] },
  { name: 'Fish', menu: card('Third', 'Things with wings, in a side wind', 'Lead your shots'), list: [
    [0.6, 'gust', 1, { dir: 1, time: 5 }], [1, 'glider', 3, { a: -0.3, spread: 1, gap: 1.6 }], [6, 'netter', 3, { a: 0, spread: 1.2 }], [7, 'rush', 17, { a: -0.5 }], [9, 'gust', 1, { dir: -1, time: 5 }], [10, 'glider', 3, { a: 0.3, spread: 1, gap: 1.6 }], [13, 'dragon', 3, { a: 0, spread: 1.4 }], [14, 'rush', 17, { a: 0.3 }], [16, 'bomb', 2, { a: 0, spread: 1.2, gap: 7 }] ] },
  { name: 'Sorbet', menu: card('Between', 'Silence, with one flute', 'Breathe. Aim. Breathe'), list: [
    [0.5, 'hush'], [3, 'piper', 3, { a: 0, spread: 1.7 }], [9, 'clear', 2], [10, 'hauler', 3, { a: 0, spread: 1.2, gap: 10 }], [11, 'rush', 17, { a: 0, form: 'row' }] ] },
  { name: 'Roots', menu: card('Fourth', 'Diggers in their own soil', 'Goop from above'), list: [
    [0.6, 'digger', 7, { a: 0, spread: 1.7, gap: 1 }], [5, 'rush', 20, { a: 0, form: 'row' }], [9, 'digger', 4, { a: 0, spread: 1.2 }], [11, 'rush', 19, { a: -0.5 }], [12, 'netter', 1, { a: 0.2 }], [13, 'brute', 3, { a: 0.3, spread: 0.6 }], [14, 'glider', 2, { a: 0, spread: 1.5, gap: 1.8 }] ] },
  { name: 'The roast', menu: card('Fifth', 'Brutes in a packer crust, with music', 'Start at the back'), list: [
    [0.6, 'brute', 6, { a: 0, spread: 1.4, gap: 0 }], [1, 'packer', 3, { a: 0, spread: 0.8 }], [2, 'piper', 1, { a: 0 }], [10, 'hauler', 1, { a: 0.7 }], [12, 'packer', 1, { a: 0.4 }], [13, 'rush', 20, { a: -0.5 }], [14, 'glider', 2, { a: 0.3, spread: 0.9, gap: 2 }] ] },
  { name: 'Dessert', menu: card('Last', 'Everything that was left', 'You asked for it'), list: [
    [1, 'hush'], [2.5, 'roof', 4, { a: 0, spread: 1.4 }], [4, 'glider', 3, { a: 0, spread: 1.6, gap: 1.6 }], [5, 'packer', 3, { a: 0, spread: 1.2 }], [7, 'rush', 22, { a: -0.1 }], [8, 'rush', 22, { a: 0.5, form: 'snake' }], [10, 'digger', 3, { a: -0.5, spread: 0.5 }], [15, 'clear', 8],
    [16, 'piper', 1, { a: 0.1 }], [17, 'brute', 4, { a: 0, spread: 1.3, gap: 0 }], [17.4, 'packer', 1, { a: 0 }], [20, 'netter', 1, { a: -0.2 }], [22, 'dragon', 4, { a: 0, spread: 1.5 }], [26, 'bomb', 3, { a: 0, spread: 1, gap: 7 }], [27, 'packer', 3, { a: 0, spread: 1.4 }], [28, 'rush', 22, { a: 0 }], [29, 'brute', 4, { a: 0, spread: 1 }], [32, 'clear', 9], [33, 'glider', 3, { a: 0, spread: 1.4, gap: 1.8 }], [33.5, 'floater', 24, { a: 0, spread: 1.7, d: 36, y: 18, gap: 0.5 }], [35, 'brute', 6, { a: 0, spread: 1.5, gap: 0 }], [37, 'packer', 4, { a: 0, spread: 1.3 }], [39, 'bomb', 2, { a: 0, spread: 1, gap: 7 }], [41, 'digger', 4, { a: 0, spread: 1.4 }] ] },
];
