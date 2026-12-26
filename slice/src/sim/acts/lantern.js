// The second place. Night, lanterns, and people who have thought about you.

// 4 · Leaf roofs. The vacuum becomes a tool, and what it brings in becomes a weapon.
export const ROOFS = [
  { name: 'Umbrellas', list: [
    [0.6, 'roof', 1, { a: 0, d: 44 }], [0.7, 'clear'], // one, near, marching at you. Acid makes a lovely sound and does nothing
    [1.6, 'roof', 3, { a: 0.1, spread: 1.6, d: 48 }], [2, 'clear', 4],
    [3, 'roof', 1, { a: 0.7, d: 46, to: 0 }], [5, 'floater', 11, { a: -0.4, spread: 1.2, d: 40, y: 19, gap: 0.8 }], [10, 'clear', 4],
    [11, 'brute', 3, { a: 0.2, spread: 0.7 }], // fourteen in the air and a belly full of roofers: the first Return
  ] },
  { name: 'Not quite waterproof', list: [
    [0.8, 'roof', 3, { a: -0.8, spread: 0.5 }], [2, 'rush', 13, { a: -0.7, form: 'snake', to: 0.2 }], [9, 'packer', 1, { a: 0.8 }], [10, 'roof', 1, { a: 0.75, d: 50 }], [15, 'clear', 5],
    [16, 'glider', 2, { a: 0, spread: 1.6, gap: 2.2 }], [17, 'roof', 4, { a: 0.1, spread: 1.7 }], [18, 'gold', 1, { side: 1 }], [21, 'brute', 3, { a: 0.2, spread: 1.4 }], [23, 'dragon', 1, { a: -0.8, to: 0.3 }], [24, 'rush', 13, { a: 0.8 }],
  ] },
  { name: 'The neighbours', list: [
    [0.6, 'floater', 18, { a: 0.2, spread: 1.6, d: 30, y: 15, gap: 0.5 }], [4, 'rush', 15, { a: 0.9 }], [8, 'clear', 6], // eat
    [9, 'brute', 4, { a: 0, spread: 1 }], [9.6, 'packer', 3, { a: 0, spread: 0.8 }], [12, 'hush'], [14, 'clear', 5], // and give back
    [16, 'roof', 3, { a: 0.8, spread: 0.4 }], [17, 'hauler', 1, { a: -0.8 }], [18, 'glider', 1, { a: 0 }], [19, 'floater', 9, { a: 0.1, spread: 0.7, d: 17, y: 18, gap: 0.2, steep: true }], [20, 'rush', 15, { a: -0.3 }],
  ] },
  { name: 'Rain from above', list: [
    [0.6, 'bomb', 1, { a: -0.6 }], [1, 'roof', 3, { a: -0.65, spread: 0.5 }], [7, 'bomb', 1, { a: 0.7 }], [7.4, 'roof', 3, { a: 0.7, spread: 0.5 }], [13, 'clear', 5], // a bomb does not care about leaves
    [13.5, 'rush', 13, { a: 0.2, form: 'row', hold: 44, wait: 9 }], [14, 'glider', 2, { a: 0, spread: 1.8, gap: 2.2 }], [15, 'hauler', 1, { a: 1, pass: -1, lane: 44 }], [16, 'rush', 15, { a: -0.9, to: -0.1 }], [17, 'roof', 3, { a: 0.8, spread: 0.4 }], [18, 'brute', 2, { a: 0, spread: 1 }], [20, 'packer', 2, { a: 0, spread: 1 }], [21, 'rush', 15, { a: 0.3 }],
  ] },
  { name: 'Sudden weather', list: [
    [0.5, 'hush'], [3, 'roof', 1, { a: 0.9, to: 0.4 }], [3.2, 'clear'], // somebody is late, and very much alone
    [4, 'hush'], [5, 'roof', 7, { a: 0, spread: 2, gap: 0, d: 52 }], [6.4, 'gust', 1, { dir: 1, time: 5, leaves: true }], [12, 'clear', 8], // from edge to edge, shoulder to shoulder, unbeatable. And then it gets windy
    [13, 'floater', 15, { a: 0.3, spread: 1.6, d: 38, y: 19, gap: 0.5 }], [15, 'brute', 3, { a: 0.7, spread: 0.6 }], [15.5, 'gold', 1, { side: -1 }], [16, 'roof', 3, { a: -0.8, spread: 0.4 }], [18, 'glider', 1, { a: 0 }], [19, 'packer', 2, { a: 0.7, spread: 0.5 }],
  ] },
  { name: 'The whole street', list: [
    [0.8, 'hush'], [2.2, 'roof', 6, { a: 0, spread: 2, gap: 0 }], [7, 'rush', 13, { a: -0.9, to: -0.2 }], [8, 'rush', 13, { a: 0.9, to: 0.3 }], [8.5, 'dragon', 3, { a: 0, spread: 1.5 }], [13, 'clear', 9],
    [14, 'brute', 3, { a: -0.7, spread: 0.5 }], [14.4, 'packer', 2, { a: -0.7, spread: 0.4 }], [16, 'roof', 3, { a: 0.7, spread: 0.6 }], [20, 'glider', 2, { a: 0.4, spread: 0.8, gap: 2.6 }], [24, 'clear', 7],
    [25, 'roof', 4, { a: 0, spread: 1.6 }], [26, 'rush', 16, { a: 0, form: 'row' }], [29, 'brute', 4, { a: 0.4, spread: 1 }], [30, 'packer', 3, { a: 0.4, spread: 0.7 }], [31, 'bomb', 2, { a: -0.3, spread: 1, gap: 8 }], [33, 'rush', 14, { a: -0.9 }], [34, 'rush', 14, { a: 0.9 }], [35, 'roof', 3, { a: 0, spread: 0.9 }], [37, 'hauler', 3, { a: 0, spread: 1.6, gap: 9 }], [39, 'brute', 4, { a: -0.5, spread: 1 }], [40, 'packer', 3, { a: -0.5, spread: 0.7 }], [41, 'glider', 1, { a: 0.7 }], [42, 'floater', 15, { a: 0.4, spread: 1.3, d: 38, y: 19, gap: 0.5 }],
  ] },
];

// 5 · Diggers. Ground and sky never let you look at only one of them.
export const CELLAR = [
  { name: 'A bump', list: [
    [2, 'digger', 1, { a: 0, d: 46 }], [2.1, 'clear'],
    [3, 'digger', 3, { a: 0.1, spread: 1.6, d: 50, gap: 7 }], [3.1, 'clear', 2],
    [5, 'digger', 1, { a: -0.6, d: 50 }], [5.5, 'floater', 12, { a: 0.6, spread: 0.9, d: 42, y: 22, gap: 0.8 }], [10, 'clear', 2],
    [11, 'rush', 13, { a: 0, form: 'row' }], [12, 'digger', 3, { a: 0.1, spread: 1.8, d: 54, gap: 5 }], [14, 'brute', 1, { a: 0.5 }],
  ] },
  { name: 'Floor and ceiling', list: [
    [0.6, 'glider', 1, { a: -0.7 }], [1.5, 'digger', 1, { a: 0.6 }], [6, 'glider', 1, { a: 0.8 }], [8, 'digger', 3, { a: -0.5, spread: 0.7 }], [12, 'clear', 2],
    [13, 'bomb', 1, { a: 0.3 }], [14, 'digger', 3, { a: 0, spread: 1.7 }], [18, 'dragon', 3, { a: -0.3, spread: 1.4, to: 0.5 }], [19, 'gold', 1, { side: -1 }], [22, 'glider', 1, { a: 0.3 }],
  ] },
  { name: 'It has gone quiet', list: [
    [0.5, 'hush'], [4, 'digger', 5, { a: 0, spread: 2, d: 48, gap: 0 }], [11, 'clear', 2], // all of them at once, in a ring
    [12, 'rush', 16, { a: -0.9, form: 'snake', to: 0.3 }], [13, 'digger', 1, { a: 0.7 }], [15, 'floater', 9, { a: 0.1, spread: 0.7, d: 17, y: 18, gap: 0.2, steep: true }], [17, 'hauler', 1, { a: 0.6 }], [18, 'glider', 2, { a: -0.5, spread: 0.7, gap: 2.2 }], [21, 'rush', 15, { a: 0.7 }],
  ] },
  { name: 'The heavy furniture', list: [ // six big ones that nothing could stop, and a floor that has been dug through for three acts
    [0.6, 'brute', 6, { a: 0.1, spread: 1.7, gap: 0 }], [1.2, 'packer', 2, { a: 0.1, spread: 1 }], [7.4, 'cavein'], [12, 'clear', 4],
    [13, 'digger', 3, { a: -0.7, spread: 0.6 }], [14, 'roof', 3, { a: 0.7, spread: 0.6 }], [18, 'rush', 16, { a: 0.2 }], [19, 'packer', 3, { a: -0.7, spread: 0.4 }], [21, 'bomb', 1, { a: -0.7 }], [23, 'glider', 1, { a: 0.6 }],
  ] },
  { name: 'Excuse me, is this seat taken', list: [ // they come up between the feet of a waiting squad
    [0.6, 'rush', 16, { a: 0.4, form: 'row', wait: 2 }], [1, 'digger', 3, { a: 0.4, spread: 0.7, d: 44, gap: 4 }], [7, 'rush', 16, { a: -0.5, form: 'row', hold: 44, wait: 9 }], [8, 'digger', 3, { a: -0.7, spread: 0.4 }], [9, 'hauler', 1, { a: 1, pass: -1, lane: 44 }], [14, 'clear', 3],
    [15, 'floater', 16, { a: 0.3, spread: 1.7, d: 36, y: 18, gap: 0.5 }], [16, 'gold', 1, { side: 1 }], [17, 'digger', 4, { a: 0, spread: 1.7 }], [20, 'bomb', 1, { a: 0.8 }], [21, 'brute', 3, { a: 0.7, spread: 0.6 }], [22, 'glider', 1, { a: -0.4 }], [25, 'dragon', 3, { a: -0.6, spread: 0.7 }],
  ] },
  { name: 'Everybody downstairs', list: [
    [0.6, 'digger', 3, { a: 0, spread: 1.7 }], [3, 'glider', 1, { a: 0.6 }], [8, 'rush', 16, { a: 0.9, to: 0.1 }], [11, 'hauler', 1, { a: -0.7 }], [15, 'clear', 5],
    [16, 'hush'], [19, 'digger', 7, { a: 0, spread: 2, gap: 1 }], [21, 'dragon', 3, { a: 0, spread: 1.7 }], [22, 'rush', 14, { a: 0.9 }], [23, 'brute', 3, { a: 0, spread: 1.4 }], [24, 'packer', 2, { a: 0.5, spread: 0.6 }], [27, 'rush', 17, { a: -0.7, to: 0 }], [30, 'glider', 1, { a: 0.1 }], [32, 'brute', 4, { a: 0, spread: 1.4 }], [34, 'packer', 3, { a: 0, spread: 1.4 }], [36, 'rush', 16, { a: 0.9 }], [38, 'digger', 4, { a: 0, spread: 1.6 }], [40, 'hauler', 2, { a: 0, spread: 1.6, gap: 8 }], [42, 'digger', 4, { a: 0, spread: 1.8 }], [42.5, 'brute', 3, { a: 0, spread: 1.4 }], [43, 'glider', 2, { a: 0, spread: 1.2, gap: 2.6 }], [45, 'packer', 2, { a: 0, spread: 1.6 }], [46, 'rush', 16, { a: -0.8 }], [48, 'glider', 1, { a: 0.3 }],
  ] },
];
