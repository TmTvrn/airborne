// The second place. Night, lanterns, and people who have thought about you.

// 4 · Leaf roofs. The vacuum becomes a tool, and what it brings in becomes a weapon.
export const ROOFS = [
  { name: 'Umbrellas', list: [
    [0.6, 'roof', 1, { a: 0, d: 44 }], [0.7, 'clear'], // one, near, marching at you. Acid makes a lovely sound and does nothing
    [1.6, 'roof', 3, { a: 0, spread: 1, d: 48 }], [2, 'clear', 4],
    [3, 'roof', 1, { a: 0.2, d: 46 }], [5, 'floater', 11, { a: -0.2, spread: 1.4, d: 40, y: 19, gap: 0.8 }], [10, 'clear', 4],
    [11, 'brute', 3, { a: 0, spread: 0.5 }], // fourteen in the air and a belly full of roofers: the first Return
  ] },
  { name: 'Not quite waterproof', list: [
    [0.8, 'roof', 3, { a: -0.5, spread: 0.5 }], [2, 'rush', 13, { a: -0.5, form: 'snake' }], [9, 'packer', 1, { a: 0.6 }], [10, 'roof', 1, { a: 0.55, d: 50 }], [15, 'clear', 5],
    [16, 'glider', 2, { a: 0, spread: 1.2, gap: 2.2 }], [17, 'roof', 4, { a: 0, spread: 1.4 }], [21, 'brute', 3, { a: 0, spread: 0.9 }], [23, 'dragon', 1, { a: 0.1 }], [24, 'rush', 11, { a: 0.4 }],
  ] },
  { name: 'The neighbours', list: [
    [0.6, 'floater', 18, { a: 0, spread: 1.2, d: 30, y: 15, gap: 0.5 }], [4, 'rush', 15, { a: 0.5 }], [8, 'clear', 6], // eat
    [9, 'brute', 4, { a: 0, spread: 0.8 }], [9.6, 'packer', 3, { a: 0, spread: 0.6 }], [12, 'hush'], [14, 'clear', 5], // and give back
    [16, 'roof', 3, { a: 0.6, spread: 0.4 }], [17, 'hauler', 1, { a: -0.6 }], [18, 'glider', 2, { a: 0, spread: 0.8, gap: 2.2 }], [20, 'rush', 13, { a: 0 }],
  ] },
  { name: 'Rain from above', list: [
    [0.6, 'bomb', 1, { a: -0.3 }], [1, 'roof', 3, { a: -0.35, spread: 0.5 }], [7, 'bomb', 1, { a: 0.4 }], [7.4, 'roof', 3, { a: 0.4, spread: 0.5 }], [13, 'clear', 5], // a bomb does not care about leaves
    [14, 'glider', 2, { a: 0, spread: 1.5, gap: 2.2 }], [16, 'rush', 15, { a: -0.5 }], [17, 'roof', 3, { a: 0.5, spread: 0.4 }], [18, 'brute', 1, { a: 0 }], [20, 'packer', 1, { a: 0 }], [21, 'rush', 14, { a: 0.1 }],
  ] },
  { name: 'Lost property', list: [
    [0.5, 'hush'], [3, 'roof', 1, { a: 0.8 }], [3.2, 'clear'], // somebody is late, and very much alone
    [4, 'roof', 1, { a: -0.9 }], [5, 'roof', 1, { a: 0.9 }], [6, 'rush', 14, { a: 0 }], [9, 'bomb', 3, { a: 0, spread: 0.9, gap: 7 }], [13, 'roof', 3, { a: 0, spread: 0.3, gap: 5 }], [16, 'clear', 4],
    [17, 'floater', 15, { a: 0, spread: 1.6, d: 38, y: 19, gap: 0.5 }], [19, 'brute', 3, { a: 0.5, spread: 0.4 }], [20, 'roof', 3, { a: -0.5, spread: 0.4 }], [22, 'glider', 2, { a: 0, spread: 1.2, gap: 2.2 }], [23, 'packer', 1, { a: 0.5 }],
  ] },
  { name: 'The whole street', list: [
    [0.8, 'hush'], [2.2, 'roof', 6, { a: 0, spread: 1.7, gap: 0 }], [7, 'rush', 13, { a: -0.5 }], [8, 'rush', 13, { a: 0.5 }], [8.5, 'dragon', 3, { a: 0, spread: 1 }], [13, 'clear', 9],
    [14, 'brute', 3, { a: -0.5, spread: 0.4 }], [14.4, 'packer', 1, { a: -0.5 }], [16, 'roof', 3, { a: 0.4, spread: 0.6 }], [20, 'glider', 3, { a: 0.4, spread: 0.7, gap: 2.2 }], [24, 'clear', 7],
    [25, 'roof', 4, { a: 0, spread: 1.2 }], [26, 'rush', 16, { a: 0, form: 'row' }], [29, 'brute', 4, { a: 0.1, spread: 1 }], [30, 'packer', 3, { a: 0.1, spread: 0.7 }], [31, 'bomb', 1, { a: 0.1 }], [33, 'glider', 1, { a: 0.4 }], [33, 'rush', 14, { a: -0.7 }], [34, 'rush', 14, { a: 0.7 }], [35, 'roof', 3, { a: 0, spread: 0.6 }], [37, 'hauler', 3, { a: 0, spread: 1.2, gap: 9 }], [39, 'brute', 3, { a: -0.5, spread: 0.4 }], [40, 'packer', 1, { a: -0.5 }], [42, 'floater', 15, { a: 0.2, spread: 1.4, d: 38, y: 19, gap: 0.5 }],
  ] },
];

// 5 · Diggers. Ground and sky never let you look at only one of them.
export const CELLAR = [
  { name: 'A bump', list: [
    [2, 'digger', 1, { a: 0, d: 46 }], [2.1, 'clear'],
    [3, 'digger', 3, { a: 0, spread: 1.3, d: 50, gap: 7 }], [3.1, 'clear', 2],
    [5, 'digger', 1, { a: -0.3, d: 50 }], [5.5, 'floater', 12, { a: 0.4, spread: 0.9, d: 42, y: 22, gap: 0.8 }], [10, 'clear', 2],
    [11, 'rush', 13, { a: 0, form: 'row' }], [12, 'digger', 3, { a: 0, spread: 1.5, d: 54, gap: 5 }], [14, 'brute', 1, { a: 0 }],
  ] },
  { name: 'Floor and ceiling', list: [
    [0.6, 'glider', 1, { a: -0.4 }], [1.5, 'digger', 1, { a: 0.3 }], [6, 'glider', 1, { a: 0.5 }], [8, 'digger', 3, { a: -0.3, spread: 0.7 }], [12, 'clear', 2],
    [13, 'bomb', 1, { a: 0.1 }], [14, 'digger', 3, { a: 0, spread: 1.3 }], [18, 'dragon', 3, { a: -0.2, spread: 1.2 }], [22, 'glider', 2, { a: 0, spread: 1.5, gap: 2.2 }],
  ] },
  { name: 'It has gone quiet', list: [
    [0.5, 'hush'], [4, 'digger', 5, { a: 0, spread: 1.7, d: 48, gap: 0 }], [11, 'clear', 2], // all of them at once, in a ring
    [12, 'rush', 16, { a: -0.6, form: 'snake' }], [13, 'digger', 1, { a: 0.4 }], [17, 'hauler', 1, { a: 0.3 }], [18, 'glider', 2, { a: -0.3, spread: 0.7, gap: 2.2 }], [21, 'rush', 13, { a: 0.3 }],
  ] },
  { name: 'The heavy furniture', list: [
    [0.6, 'brute', 3, { a: 0.4, spread: 0.4 }], [1, 'packer', 1, { a: 0.4 }], [3, 'digger', 3, { a: -0.4, spread: 0.7 }], [9, 'roof', 3, { a: -0.3, spread: 0.7 }], [14, 'clear', 5],
    [15, 'brute', 1, { a: -0.5 }], [15.3, 'packer', 3, { a: -0.5, spread: 0.3 }], [16, 'digger', 4, { a: 0.2, spread: 1.2 }], [18, 'rush', 14, { a: 0.5 }], [21, 'bomb', 1, { a: -0.5 }], [23, 'glider', 1, { a: 0.4 }],
  ] },
  { name: 'Excuse me, is this seat taken', list: [ // they come up between the feet of a waiting squad
    [0.6, 'rush', 16, { a: 0, form: 'row' }], [1, 'digger', 3, { a: 0, spread: 0.7, d: 44, gap: 4 }], [7, 'rush', 16, { a: -0.6 }], [8, 'digger', 3, { a: -0.5, spread: 0.4 }], [14, 'clear', 3],
    [15, 'floater', 16, { a: 0.2, spread: 1.4, d: 36, y: 18, gap: 0.5 }], [17, 'digger', 4, { a: 0, spread: 1.4 }], [20, 'bomb', 1, { a: 0.5 }], [21, 'brute', 3, { a: 0.5, spread: 0.4 }], [22, 'glider', 2, { a: -0.2, spread: 0.8, gap: 2.2 }], [25, 'dragon', 3, { a: -0.4, spread: 0.7 }],
  ] },
  { name: 'Everybody downstairs', list: [
    [0.6, 'digger', 3, { a: 0, spread: 1.3 }], [3, 'glider', 2, { a: 0, spread: 1.3, gap: 2.2 }], [8, 'rush', 16, { a: 0.5 }], [11, 'hauler', 1, { a: -0.4 }], [15, 'clear', 5],
    [16, 'hush'], [19, 'digger', 7, { a: 0, spread: 1.7, gap: 1 }], [21, 'dragon', 3, { a: 0, spread: 1.4 }], [22, 'rush', 14, { a: 0.6 }], [23, 'brute', 3, { a: 0, spread: 1 }], [24, 'packer', 1, { a: 0.3 }], [27, 'rush', 17, { a: -0.3 }], [31, 'glider', 3, { a: 0.1, spread: 1.2, gap: 2.2 }], [32, 'brute', 3, { a: 0, spread: 0.8 }], [34, 'packer', 3, { a: 0, spread: 1.2 }], [36, 'rush', 16, { a: 0.6 }], [38, 'digger', 3, { a: 0, spread: 1 }], [40, 'hauler', 1, { a: 0.2 }], [43, 'glider', 3, { a: 0, spread: 1.4, gap: 2.2 }], [46, 'rush', 14, { a: -0.5 }],
  ] },
];
