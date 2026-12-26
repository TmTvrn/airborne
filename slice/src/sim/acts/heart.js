// The last place. Warm light, honey, and the end of their patience.

// 10 · A parade. Wall in front, shooters behind, music at the back. Pull out the right piece and it falls into itself.
export const PARADE = [
  { name: 'The drum majors', list: [
    [0.8, 'brute', 4, { a: 0.1, spread: 1.4, gap: 0 }], [1.2, 'packer', 2, { a: 0.1, spread: 0.8 }], [2, 'hush'], [4, 'clear', 2],
    [5, 'floater', 14, { a: 0, spread: 1.8, d: 40, y: 20, gap: 0.6 }], [8, 'brute', 2, { a: -0.8, spread: 0.3 }], [8.4, 'piper', 1, { a: -0.8 }], [11, 'rush', 14, { a: 0.8, form: 'snake', to: 0 }],
  ] },
  { name: 'Floats', list: [
    [0.6, 'hauler', 2, { a: 0, spread: 1.7, gap: 8 }], [2, 'roof', 4, { a: 0, spread: 1.5 }], [8, 'brute', 2, { a: 0.7, spread: 0.4 }], [8.5, 'packer', 2, { a: 0.7, spread: 0.3 }], [10, 'gold', 1, { side: -1 }], [13, 'clear', 6],
    [14, 'hauler', 1, { a: 0 }], [15, 'roof', 2, { a: -0.7, spread: 0.4 }], [16, 'dragon', 2, { a: 0.6, spread: 0.8 }],
  ] },
  { name: 'They have not seen you', list: [ // eight of the biggest, in step, from one end to the other, and not one of them looks round. It would be so easy
    [0.5, 'hush'], [1.5, 'brute', 7, { a: -0.5, spread: 1, gap: 0, to: 0.95, lane: 27, band: true }], [2, 'hush'], [10, 'hauler', 1, { a: 1, pass: -1, lane: 30 }], [16, 'clear', 2],
    [17, 'glider', 2, { a: -0.9, spread: 0.3, gap: 1.6 }], [18, 'digger', 2, { a: 0.9, spread: 0.3 }], [22, 'glider', 2, { a: 0.9, spread: 0.3, gap: 1.6 }], [24, 'digger', 2, { a: -0.9, spread: 0.3 }], [26, 'netter', 1, { a: 0, stop: 46 }], [27, 'floater', 9, { a: 0, spread: 0.8, d: 17, y: 18, gap: 0.2, steep: true }], [29, 'rush', 17, { a: 0.1 }],
  ] },
  { name: 'Confetti', list: [
    [0.6, 'brute', 5, { a: 0, spread: 1.8, gap: 0 }], [2, 'bomb', 1, { a: -0.7 }], [5, 'bomb', 1, { a: 0.7 }], [8, 'bomb', 1, { a: 0 }], [14, 'clear', 5], // it is their own fault for flying over it
    [15, 'floater', 22, { a: 0, spread: 1.9, d: 34, y: 18, gap: 0.5 }], [17, 'gold', 1, { side: 1 }], [18, 'packer', 4, { a: 0, spread: 1.7 }],
  ] },
  { name: 'The very end of the parade', list: [
    [0.5, 'hush'], [2.5, 'piper', 2, { a: 0, spread: 1.3 }], [3.5, 'brute', 4, { a: 0, spread: 1.6, gap: 0 }], [4, 'packer', 1, { a: 0 }], [11, 'rush', 17, { a: 0.9, to: 0.1 }], [14, 'glider', 3, { a: 0, spread: 1.8, gap: 2 }], [20, 'clear', 5],
    [21, 'hauler', 2, { a: 0, spread: 1.6, gap: 12 }], [23, 'roof', 2, { a: 0, spread: 1.6 }], [27, 'brute', 3, { a: 0.7, spread: 0.6 }], [29, 'rush', 18, { a: 0, form: 'row' }], [33, 'clear', 7],
    [34, 'brute', 4, { a: 0, spread: 1.7, gap: 0 }], [34.5, 'packer', 1, { a: 0 }], [35, 'piper', 1, { a: 0 }], [37, 'bomb', 2, { a: 0, spread: 1.5, gap: 7 }], [44, 'digger', 2, { a: 0, spread: 1.8 }], [44.5, 'packer', 2, { a: 0, spread: 1.8 }], [45, 'glider', 2, { a: 0, spread: 1.7, gap: 2 }], [47, 'rush', 17, { a: -0.8, to: 0 }], [48, 'brute', 4, { a: 0.6, spread: 1 }], [49, 'packer', 2, { a: 0.6, spread: 0.6 }], [51, 'glider', 2, { a: 0, spread: 1.8, gap: 2 }], [53, 'rush', 17, { a: 0.9, to: 0.2 }],
  ] },
];

// 11 · Seven courses. The card tells you what is coming, so nobody can say they were not warned.
const card = (course, dish, hint) => ({ course, dish, hint });
export const KITCHEN = [
  { name: 'Amuse-bouche', menu: card('First', 'Forty small ones, freshly dropped', 'Open wide'), list: [
    [0.8, 'floater', 26, { a: 0, spread: 2, d: 30, y: 15, gap: 0.7 }], [4, 'rush', 17, { a: -0.8 }], [6, 'rush', 17, { a: 0.8 }], [9, 'floater', 22, { a: 0.3, spread: 1.2, d: 34, y: 18, gap: 0.6 }] ] },
  { name: 'Soup', menu: card('Second', 'Leaf broth with thunder', 'Lift the lids'), list: [
    [0.8, 'roof', 6, { a: 0, spread: 1.9, gap: 0 }], [6, 'bomb', 3, { a: 0, spread: 1.7, gap: 7 }], [8, 'packer', 1, { a: 0.3 }], [9, 'roof', 3, { a: 0, spread: 1 }], [11, 'rush', 17, { a: 0.8, form: 'snake', to: 0 }], [13, 'glider', 2, { a: -0.4, spread: 1, gap: 2 }], [14, 'brute', 3, { a: 0.4, spread: 1 }] ] },
  { name: 'Fish', menu: card('Third', 'Things with wings, in a side wind', 'Lead your shots'), list: [
    [0.6, 'gust', 1, { dir: 1, time: 5 }], [1, 'glider', 3, { a: -0.5, spread: 1, gap: 1.6 }], [6, 'netter', 3, { a: 0, spread: 1.7 }], [7, 'rush', 17, { a: -0.8 }], [9, 'gust', 1, { dir: -1, time: 5 }], [10, 'glider', 3, { a: 0.5, spread: 1, gap: 1.6 }], [13, 'dragon', 3, { a: 0, spread: 1.7 }], [14, 'rush', 17, { a: 0.6 }], [16, 'bomb', 2, { a: 0, spread: 1.6, gap: 7 }] ] },
  { name: 'Sorbet', menu: card('Between', 'Silence, with one flute', 'Breathe. Aim. Breathe'), list: [
    [0.5, 'hush'], [3, 'piper', 3, { a: 0, spread: 1.9 }], [9, 'clear', 2], [10, 'rush', 17, { a: 0, form: 'row', hold: 44, wait: 8 }], [11, 'hauler', 1, { a: -1, pass: 1, lane: 44 }], [14, 'hauler', 2, { a: 0, spread: 1.6, gap: 10 }], [15, 'floater', 9, { a: 0, spread: 0.8, d: 17, y: 18, gap: 0.2, steep: true }] ] },
  { name: 'Roots', menu: card('Fourth', 'Diggers in their own soil', 'Goop from above'), list: [
    [0.6, 'digger', 7, { a: 0, spread: 2, gap: 1 }], [5, 'rush', 20, { a: 0.2, form: 'row' }], [9, 'digger', 4, { a: 0, spread: 1.6 }], [11, 'rush', 19, { a: -0.8, to: 0 }], [12, 'netter', 1, { a: 0.5, stop: 46 }], [13, 'brute', 3, { a: 0.6, spread: 0.7 }], [14, 'glider', 2, { a: 0, spread: 1.7, gap: 1.8 }] ] },
  { name: 'The roast', menu: card('Fifth', 'Brutes in a packer crust, with music', 'Start at the back'), list: [
    [0.6, 'brute', 6, { a: 0, spread: 1.8, gap: 0 }], [1, 'packer', 3, { a: 0, spread: 1.2 }], [2, 'piper', 1, { a: 0 }], [10, 'hauler', 1, { a: 0.9 }], [12, 'packer', 1, { a: 0.6 }], [13, 'rush', 20, { a: -0.8 }], [14, 'glider', 2, { a: 0.4, spread: 1, gap: 2 }] ] },
  { name: 'Dessert', menu: card('Last', 'Everything that was left', 'You asked for it'), list: [
    [1, 'hush'], [2.5, 'roof', 4, { a: 0, spread: 1.8 }], [4, 'glider', 3, { a: 0, spread: 1.8, gap: 1.6 }], [5, 'packer', 3, { a: 0, spread: 1.6 }], [7, 'rush', 22, { a: -0.5 }], [8, 'rush', 22, { a: 0.8, form: 'snake', to: 0.2 }], [10, 'digger', 3, { a: -0.8, spread: 0.5 }], [15, 'clear', 3],
    [15.2, 'hush'], [16, 'gold', 1, { side: 1 }], [16.5, 'gold', 1, { side: -1 }], [17, 'gold', 1, { side: 1 }], [17.5, 'gold', 1, { side: -1 }], [18, 'gold', 1, { side: 1 }], [18.5, 'gold', 1, { side: -1 }], [18.6, 'hush'], // the dessert trolley has been let go of
    [22, 'piper', 1, { a: 0.2 }], [22.5, 'brute', 4, { a: 0, spread: 1.7, gap: 0 }], [22.8, 'packer', 1, { a: 0 }], [24, 'netter', 1, { a: -0.4 }], [26, 'dragon', 4, { a: 0, spread: 1.8 }], [29, 'bomb', 3, { a: 0, spread: 1.5, gap: 7 }], [30, 'packer', 3, { a: 0, spread: 1.7 }], [31, 'rush', 22, { a: 0 }], [32, 'brute', 4, { a: 0, spread: 1.5 }], [34, 'clear', 9], [35, 'glider', 3, { a: 0, spread: 1.7, gap: 1.8 }], [35.5, 'floater', 24, { a: 0, spread: 2, d: 36, y: 18, gap: 0.5 }], [37, 'brute', 6, { a: 0, spread: 1.8, gap: 0 }], [39, 'packer', 4, { a: 0, spread: 1.7 }], [41, 'bomb', 2, { a: 0, spread: 1.5, gap: 7 }], [43, 'digger', 4, { a: 0, spread: 1.7 }] ] },
];
