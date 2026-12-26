// The first place. Everybody is polite until the third act.

// 1 · Acid on seeds, goop on squads, the first gulp. Every lesson waits until it has been understood.
export const RIM = [
  { name: 'A door, politely open', list: [
    [1.2, 'floater', 1, { a: 0.05, d: 34, y: 15 }], [1.3, 'clear'], // one, slowly, right in front: acid
    [2, 'floater', 5, { a: 0.1, spread: 1.6, d: 36, y: 17, gap: 1.2 }], [2.1, 'clear'],
    [3, 'rush', 5, { a: 0, form: 'row' }], [3.1, 'clear'], // a tidy row that stands still for a moment: goop
    [4, 'floater', 4, { a: 0.3, spread: 0.7, d: 22, y: 9, gap: 0.6 }], // these land close: breathe in
  ] },
  { name: 'They noticed', list: [ // left, right, and then both ends of the sky
    [1, 'dragon', 1, { a: -0.8, to: 0.3 }], [3.5, 'rush', 6, { a: 0.75 }], [6, 'clear', 2],
    [6.5, 'dragon', 1, { a: 0.9, to: -0.3 }], [8, 'rush', 7, { a: -0.75, form: 'snake' }], [8.5, 'gold', 1, { side: 1 }], [10, 'clear', 2],
    [11, 'hush'], [13, 'floater', 11, { a: 0, spread: 2, d: 42, y: 24, gap: 0.6 }], [17, 'rush', 7, { a: 0.1, form: 'row' }], // the sky fills up from edge to edge, and then somebody walks in underneath
  ] },
  { name: 'Somebody large', list: [
    [0.8, 'brute', 1, { a: 0 }], [3, 'clear', 1], [4, 'rush', 7, { a: -0.95, to: -0.3 }], [5, 'rush', 7, { a: 0.95, to: 0.3 }], [9, 'clear', 4], // the first pincer
    [9.5, 'brute', 2, { a: 0.6, spread: 0.5 }], [10.5, 'rush', 7, { a: -0.6, form: 'snake' }], [12, 'dragon', 2, { a: -0.5, spread: 0.8, to: 0.2 }], [15, 'clear', 3],
    [15.5, 'floater', 8, { a: 0.4, spread: 1, d: 24, y: 11, gap: 0.5 }], [17, 'brute', 1, { a: -0.7 }], [18, 'rush', 8, { a: 0.8 }],
  ] },
  { name: 'Nobody followed him', list: [ // one captain, all alone. He whistles. He looks round. And then they do come, from both ends at once
    [0.6, 'hush'], [2, 'rush', 1, { a: 0.1, hold: 24, wait: 1.5 }], [2.1, 'clear'], [2.6, 'hush'],
    [4, 'rush', 15, { a: -0.95, to: -0.1, hold: 24 }], [4.1, 'rush', 15, { a: 0.95, to: 0.2, hold: 24 }], [7, 'clear', 6],
    [8, 'floater', 8, { a: -0.3, spread: 0.6, d: 17, y: 16, gap: 0.2, steep: true }], [10, 'brute', 2, { a: 0.5, spread: 0.8 }], [11, 'rush', 14, { a: 0.1, form: 'row' }], [11.5, 'gold', 1, { side: -1 }],
  ] },
  { name: 'All of the first row', list: [
    [0.5, 'rush', 9, { a: 0.5, form: 'row' }], [2.5, 'dragon', 2, { a: -0.5, spread: 0.8, to: 0.4 }], [5, 'brute', 2, { a: -0.7, spread: 0.4 }], [7, 'rush', 8, { a: 0.9 }], [11, 'clear', 4],
    [11.5, 'hush'], [14, 'brute', 3, { a: 0.1, spread: 1.6 }], [15.5, 'rush', 8, { a: 0, form: 'snake' }], [18, 'dragon', 3, { a: 0, spread: 1.8 }], [21, 'rush', 9, { a: -0.8, to: 0.2 }], [24, 'clear', 5],
    [24.5, 'floater', 9, { a: 0.1, spread: 0.8, d: 17, y: 17, gap: 0.2, steep: true }], [27, 'rush', 13, { a: 0.9, to: 0.2 }], [28, 'rush', 13, { a: -0.9, to: -0.2 }], [30, 'gold', 1, { side: 1 }], [31, 'brute', 3, { a: 0.1, spread: 1.8 }], [34, 'dragon', 3, { a: 0, spread: 1.8 }], [36, 'rush', 15, { a: 0, form: 'row' }], [40, 'brute', 3, { a: 0.1, spread: 1.4 }], [43, 'rush', 10, { a: 0.9 }], [44, 'rush', 10, { a: -0.9 }],
  ] },
];

// 2 · The longshot. A Hauler alone, then with company, then above company, then too many. What is shot down up there lands on somebody.
export const PARCEL = [
  { name: 'One parcel', list: [
    [1.5, 'hauler', 1, { a: 0.05 }], [1.6, 'clear'], // nothing else on stage. What happens if you let it through is a lesson too
    [2.5, 'hauler', 1, { a: -0.8 }], [5.5, 'hauler', 1, { a: 0.8 }], [6, 'rush', 10, { a: 0 }], [8, 'clear'],
    [9, 'rush', 13, { a: 0.5, form: 'row', hold: 44, wait: 3 }], [9.2, 'hauler', 1, { a: 0.5 }], // it flies right over them
  ] },
  { name: 'Handle with care', list: [
    [1, 'bomb', 1, { a: 0.2 }], [1.1, 'clear'],
    [2, 'rush', 13, { a: -0.7, hold: 34, wait: 2 }], [2.6, 'bomb', 1, { a: -0.7 }], // the bomb flies over its own people. It should fall there
    [8.5, 'floater', 8, { a: 0, spread: 0.7, d: 17, y: 17, gap: 0.2, steep: true }], [9, 'brute', 3, { a: 0.7, spread: 0.4 }], [9.5, 'bomb', 1, { a: 0.7 }], [11, 'gold', 1, { side: -1 }], [15, 'clear', 4],
    [16, 'bomb', 3, { a: 0, spread: 1.8 }], [18, 'rush', 13, { a: -0.9, to: -0.2 }], [19, 'rush', 13, { a: 0.9, to: 0.3 }], [21, 'rush', 13, { a: 0.1 }],
  ] },
  { name: 'By air mail', list: [
    [0.8, 'glider', 1, { a: 0.4 }], [1, 'clear'], [2, 'glider', 2, { a: 0, spread: 1.6, gap: 2.4 }], [6, 'clear'],
    [7, 'hush'], [7.2, 'rush', 14, { a: 0.1, form: 'row', hold: 45, wait: 7 }], [8, 'hauler', 1, { a: -1, pass: 1, lane: 45 }], [9, 'hauler', 1, { a: -0.4 }], [10.5, 'glider', 1, { a: 0.8 }], [15, 'packer', 1, { a: -0.7 }], [17, 'clear', 2],
    [18, 'dragon', 3, { a: 0, spread: 1.8 }], [18.5, 'rush', 11, { a: 0.8 }], [19, 'hauler', 1, { a: 0 }], [20, 'rush', 14, { a: -0.9, to: 0 }], [24, 'glider', 1, { a: 0.2 }],
  ] },
  { name: 'Wrong address', list: [ // the whole post office lines up below its own delivery. One good shot, five surprised rows
    [0.8, 'hush'], [1.4, 'rush', 12, { a: -0.75, form: 'row', hold: 45, wait: 9 }], [1.8, 'rush', 12, { a: 0, form: 'row', hold: 45, wait: 9 }], [2.2, 'rush', 12, { a: 0.75, form: 'row', hold: 45, wait: 9 }],
    [4, 'hauler', 1, { a: -0.75 }], [6.2, 'hauler', 1, { a: 0 }], [8.4, 'hauler', 1, { a: 0.75 }], [15, 'clear', 5],
    [16, 'brute', 1, { a: -0.7 }], [16.4, 'packer', 1, { a: -0.7 }], [18, 'bomb', 2, { a: 0.3, spread: 1.2, gap: 8 }], [19, 'rush', 14, { a: 0.9, form: 'row', to: 0.3 }], [21, 'rush', 14, { a: 0, form: 'row' }], [25, 'glider', 1, { a: 0.7 }], [27, 'rush', 13, { a: -0.4 }],
  ] },
  { name: 'Return to sender', list: [ // a belly full of postmen, then something worth throwing them at
    [0.6, 'floater', 17, { a: 0.2, spread: 1.4, d: 26, y: 12, gap: 0.5 }], [3, 'rush', 13, { a: 0.9 }], [9, 'clear', 3],
    [10, 'brute', 4, { a: 0, spread: 0.9, gap: 0 }], [10.5, 'packer', 1, { a: 0 }], [13, 'hush'], [14, 'clear', 2],
    [15, 'hauler', 1, { a: 0.9 }], [17, 'floater', 9, { a: -0.2, spread: 0.8, d: 17, y: 18, gap: 0.2, steep: true }], [18, 'gold', 1, { side: 1 }], [20, 'hauler', 1, { a: -0.9 }], [22, 'rush', 14, { a: 0.3 }], [25, 'glider', 2, { a: 0.2, spread: 1.4, gap: 3 }], [27, 'brute', 3, { a: -0.5, spread: 0.8 }],
  ] },
  { name: 'Everything must go', list: [
    [0.6, 'hauler', 1, { a: -0.9 }], [3.6, 'hauler', 1, { a: 0 }], [6.6, 'hauler', 1, { a: 0.9 }], [7, 'rush', 13, { a: -0.4 }], [11, 'packer', 1, { a: 0 }], [12, 'brute', 3, { a: 0.7, spread: 0.5 }], [14, 'rush', 14, { a: -0.9, to: 0.1 }], [16, 'glider', 1, { a: -0.5 }], [18, 'packer', 1, { a: 0.8 }], [20, 'clear', 5],
    [21, 'hush'], [24, 'bomb', 3, { a: 0, spread: 1.8, gap: 9 }], [25, 'rush', 17, { a: -0.9, form: 'row', to: -0.3 }], [26, 'rush', 17, { a: 0.9, form: 'row', to: 0.3 }], [29, 'hauler', 3, { a: 0, spread: 1.6, gap: 12 }], [31, 'brute', 3, { a: 0, spread: 1.5 }], [32, 'packer', 3, { a: 0, spread: 1.5 }], [34, 'rush', 14, { a: 0.9 }], [36, 'rush', 14, { a: -0.9 }], [40, 'hauler', 4, { a: 0, spread: 1.8, gap: 8 }], [44, 'rush', 14, { a: 0 }],
  ] },
];
