// The first place. Everybody is polite until the third act.

// 1 · Acid on seeds, goop on squads, the first gulp. Every lesson waits until it has been understood.
export const RIM = [
  { name: 'A door, politely open', list: [
    [1.2, 'floater', 1, { a: 0.05, d: 34, y: 15 }], [1.3, 'clear'], // one, slowly, right in front: acid
    [2, 'floater', 5, { a: 0, spread: 1.1, d: 36, y: 17, gap: 1.2 }], [2.1, 'clear'],
    [3, 'rush', 5, { a: 0, form: 'row' }], [3.1, 'clear'], // a tidy row that stands still for a moment: goop
    [4, 'floater', 4, { a: 0.1, spread: 0.7, d: 22, y: 9, gap: 0.6 }], // these land close: breathe in
  ] },
  { name: 'They noticed', list: [
    [1, 'dragon', 1, { a: -0.35 }], [5, 'rush', 5, { a: 0.45 }], [9, 'clear', 2],
    [10, 'dragon', 1, { a: 0.5 }], [12, 'rush', 6, { a: -0.5, form: 'snake' }], [13, 'clear', 2],
    [14, 'hush'], [16.5, 'floater', 9, { a: 0, spread: 1.7, d: 42, y: 24, gap: 0.7 }], // the sky fills up from edge to edge
  ] },
  { name: 'Somebody large', list: [
    [0.8, 'brute', 1, { a: 0 }], [3, 'clear', 1], [5, 'rush', 6, { a: -0.55 }], [6, 'rush', 6, { a: 0.55 }], [10, 'clear', 3],
    [11, 'brute', 1, { a: 0.35 }], [11.5, 'rush', 5, { a: 0.4, form: 'snake' }], [14, 'dragon', 2, { a: -0.3, spread: 0.8 }], [16, 'clear', 2],
    [17, 'floater', 6, { a: 0, spread: 1, d: 24, y: 11, gap: 0.5 }],
  ] },
  { name: 'Bring your friends', list: [ // small ones close by, a full squad behind them: the first Return happens almost by itself
    [1, 'floater', 5, { a: 0, spread: 0.7, d: 20, y: 9, gap: 0.4 }], [2, 'clear', 1], [3, 'rush', 12, { a: 0, form: 'row' }], [4, 'clear', 2],
    [6, 'rush', 7, { a: -0.5 }], [7, 'floater', 4, { a: -0.2, spread: 0.6, d: 21, y: 9, gap: 0.4 }], [13, 'rush', 13, { a: 0.3 }], [16, 'clear', 3],
    [17, 'floater', 8, { a: 0, spread: 1.6, d: 40, y: 22, gap: 0.6 }], [19, 'dragon', 2, { a: 0.2, spread: 1.2 }],
  ] },
  { name: 'All of the first row', list: [
    [0.5, 'rush', 7, { a: 0, form: 'row' }], [3, 'dragon', 2, { a: 0, spread: 1.5 }], [7, 'brute', 1, { a: -0.6 }], [8, 'rush', 6, { a: 0.6 }], [14, 'clear', 4],
    [15, 'hush'], [18, 'brute', 2, { a: 0, spread: 0.7 }], [19, 'rush', 7, { a: 0, form: 'snake' }], [22, 'dragon', 3, { a: 0, spread: 1.6 }], [26, 'rush', 8, { a: -0.1 }], [30, 'clear', 4],
    [31, 'floater', 6, { a: 0, spread: 1, d: 21, y: 10, gap: 0.4 }], [34, 'rush', 13, { a: 0.5 }], [35, 'rush', 13, { a: -0.5 }], [40, 'brute', 2, { a: 0, spread: 1.1 }], [42, 'dragon', 2, { a: 0, spread: 1.4 }], [44, 'rush', 14, { a: 0, form: 'row' }],
  ] },
];

// 2 · The longshot. A Hauler alone, then with company, then behind company, then too many.
export const PARCEL = [
  { name: 'One parcel', list: [
    [1.5, 'hauler', 1, { a: 0.05 }], [1.6, 'clear'], // nothing else on stage. What happens if you let it through is a lesson too
    [2.5, 'hauler', 1, { a: -0.6 }], [5.5, 'hauler', 1, { a: 0.6 }], [6, 'rush', 10, { a: 0 }], [8, 'clear'],
    [9, 'rush', 13, { a: 0, form: 'row' }], [10, 'hauler', 1, { a: 0 }],
  ] },
  { name: 'Handle with care', list: [
    [1, 'bomb', 1, { a: 0 }], [1.1, 'clear'],
    [2, 'rush', 13, { a: -0.45 }], [2.6, 'bomb', 1, { a: -0.45 }], // the bomb flies over its own people. It should fall there
    [9, 'brute', 3, { a: 0.5, spread: 0.3 }], [9.5, 'bomb', 1, { a: 0.5 }], [15, 'clear', 4],
    [16, 'bomb', 3, { a: 0, spread: 1.2 }], [18, 'rush', 13, { a: -0.6 }], [19, 'rush', 13, { a: 0.6 }], [20, 'rush', 13, { a: 0 }],
  ] },
  { name: 'By air mail', list: [
    [0.8, 'glider', 1, { a: 0.2 }], [1, 'clear'], [2, 'glider', 2, { a: 0, spread: 1.1, gap: 2.4 }], [6, 'clear'],
    [7, 'hush'], [9, 'hauler', 1, { a: -0.2 }], [10.5, 'glider', 1, { a: 0.5 }], [15, 'packer', 1, { a: -0.4 }], [17, 'clear', 2],
    [18, 'dragon', 3, { a: 0, spread: 1.4 }], [18.5, 'rush', 11, { a: 0.5 }], [19, 'hauler', 1, { a: 0 }], [20, 'rush', 14, { a: -0.6 }], [24, 'glider', 1, { a: 0.1 }],
  ] },
  { name: 'Signature required', list: [
    [0.8, 'brute', 1, { a: 0.3 }], [1, 'packer', 1, { a: 0.35 }], [3, 'hauler', 1, { a: -0.7 }], [6, 'rush', 15, { a: -0.5, form: 'snake' }], [10, 'clear', 6],
    [11, 'hauler', 3, { a: 0, spread: 1.4, gap: 14 }], [14, 'floater', 15, { a: 0, spread: 1.4, d: 40, y: 20, gap: 0.8 }], [20, 'clear', 5],
    [21, 'brute', 1, { a: -0.4 }], [21.4, 'packer', 1, { a: -0.4 }], [23, 'bomb', 3, { a: 0, spread: 0.8, gap: 6 }], [24, 'rush', 14, { a: 0.7, form: 'row' }], [25, 'rush', 14, { a: 0.1, form: 'row' }], [29, 'glider', 1, { a: 0.4 }], [31, 'rush', 13, { a: -0.2 }], [32, 'rush', 13, { a: 0.6 }],
  ] },
  { name: 'Return to sender', list: [ // a belly full of postmen, then something worth throwing them at
    [0.6, 'floater', 17, { a: 0, spread: 1.1, d: 26, y: 12, gap: 0.5 }], [3, 'rush', 13, { a: 0.6 }], [9, 'clear', 3],
    [10, 'brute', 4, { a: 0, spread: 0.7, gap: 0 }], [10.5, 'packer', 1, { a: 0 }], [13, 'hush'], [14, 'clear', 2],
    [15, 'hauler', 1, { a: 0.7 }], [17, 'floater', 14, { a: -0.5, spread: 0.7, d: 30, y: 14, gap: 0.5 }], [20, 'hauler', 1, { a: -0.7 }], [22, 'rush', 14, { a: 0 }], [25, 'glider', 2, { a: 0.2, spread: 0.9, gap: 3 }], [27, 'brute', 3, { a: -0.3, spread: 0.8 }],
  ] },
  { name: 'Everything must go', list: [
    [0.6, 'hauler', 1, { a: -0.75 }], [3.6, 'hauler', 1, { a: 0 }], [6.6, 'hauler', 1, { a: 0.75 }], [7, 'rush', 13, { a: -0.2 }], [11, 'packer', 1, { a: 0 }], [12, 'brute', 3, { a: 0.4, spread: 0.5 }], [14, 'rush', 14, { a: -0.6 }], [16, 'glider', 2, { a: -0.3, spread: 0.8, gap: 2.4 }], [18, 'packer', 1, { a: 0.6 }], [20, 'clear', 5],
    [21, 'hush'], [24, 'bomb', 4, { a: 0, spread: 1.5, gap: 8 }], [25, 'rush', 17, { a: -0.5, form: 'row' }], [26, 'rush', 17, { a: 0.5, form: 'row' }], [29, 'hauler', 3, { a: 0, spread: 1, gap: 12 }], [31, 'brute', 3, { a: 0, spread: 1.2 }], [32, 'packer', 3, { a: 0, spread: 1.2 }], [34, 'rush', 14, { a: 0.6 }], [36, 'rush', 14, { a: -0.6 }], [40, 'hauler', 4, { a: 0, spread: 1.5, gap: 8 }], [44, 'rush', 14, { a: 0 }],
  ] },
];
