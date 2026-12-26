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
    [0.5, 'hush'], [2.5, 'piper', 2, { a: 0, spread: 1.3 }], [3.5, 'brute', 4, { a: 0, spread: 1.6, gap: 0 }], [4, 'packer', 1, { a: 0 }], [11, 'rush', 17, { a: 0.9, to: 0.1 }], [14, 'glider', 3, { a: 0, spread: 1.8, gap: 2 }], ] },
  { name: 'And once more, for the ones at the back', list: [
    [0.8, 'hauler', 2, { a: 0, spread: 1.6, gap: 12 }], [2.8, 'roof', 2, { a: 0, spread: 1.6 }], [6.8, 'brute', 3, { a: 0.7, spread: 0.6 }], [8.8, 'rush', 18, { a: 0, form: 'row' }], [12.8, 'clear', 7],
    [13.8, 'brute', 4, { a: 0, spread: 1.7, gap: 0 }], [14.3, 'packer', 1, { a: 0 }], [14.8, 'piper', 1, { a: 0 }], [16.8, 'bomb', 2, { a: 0, spread: 1.5, gap: 7 }], [23.8, 'digger', 2, { a: 0, spread: 1.8 }], [24.3, 'packer', 2, { a: 0, spread: 1.8 }], [24.8, 'glider', 2, { a: 0, spread: 1.7, gap: 2 }], [26.8, 'rush', 17, { a: -0.8, to: 0 }], [27.8, 'brute', 4, { a: 0.6, spread: 1 }], [28.8, 'packer', 2, { a: 0.6, spread: 0.6 }], [30.8, 'glider', 2, { a: 0, spread: 1.8, gap: 2 }], [32.8, 'rush', 17, { a: 0.9, to: 0.2 }],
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
    [1, 'hush'], [2.5, 'roof', 4, { a: 0, spread: 1.8 }], [4, 'glider', 3, { a: 0, spread: 1.8, gap: 1.6 }], [5, 'packer', 3, { a: 0, spread: 1.6 }], [7, 'rush', 22, { a: -0.5 }], [8, 'rush', 22, { a: 0.8, form: 'snake', to: 0.2 }], [10, 'digger', 3, { a: -0.8, spread: 0.5 }], ] },
  // Not a course any more. The evening is over, and somebody has to pay for it.
  { name: 'The bill', menu: card('Afterwards', 'The bill', 'Everybody pays'), list: [
    [0.8, 'hush'], [1.6, 'gold', 1, { side: 1 }], [2.1, 'gold', 1, { side: -1 }], [2.6, 'gold', 1, { side: 1 }], [3.1, 'gold', 1, { side: -1 }], [3.6, 'gold', 1, { side: 1 }], [4.1, 'gold', 1, { side: -1 }], [4.2, 'hush'], // the dessert trolley has been let go of
    [7.6, 'piper', 1, { a: 0.2 }], [8.1, 'brute', 4, { a: 0, spread: 1.7, gap: 0 }], [8.4, 'packer', 1, { a: 0 }], [9.6, 'netter', 1, { a: -0.4 }], [11.6, 'dragon', 4, { a: 0, spread: 1.8 }], [14.6, 'bomb', 3, { a: 0, spread: 1.5, gap: 7 }], [15.6, 'packer', 3, { a: 0, spread: 1.7 }], [16.6, 'rush', 22, { a: 0 }], [17.6, 'brute', 3, { a: 0, spread: 1.5 }], [19.6, 'clear', 9], [20.6, 'glider', 3, { a: 0, spread: 1.7, gap: 1.8 }], [21.1, 'floater', 24, { a: 0, spread: 2, d: 36, y: 18, gap: 0.5 }], [22.6, 'brute', 4, { a: 0, spread: 1.8, gap: 0 }], [24.6, 'packer', 4, { a: 0, spread: 1.7 }], [26.6, 'bomb', 2, { a: 0, spread: 1.5, gap: 7 }], [28.6, 'digger', 4, { a: 0, spread: 1.7 }] ] },
];
