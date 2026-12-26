// The third place. Cold, loud, sideways.

// 7 · Pipers far back, gusts that carry everything light.
export const MUSIC = [
  { name: 'One of them can play', list: [
    [0.5, 'piper', 1, { a: 0.4 }], [6, 'rush', 11, { a: 0.3 }], [6.1, 'clear'], // first the tune, then what the tune does
    [7, 'gust', 1, { dir: 1, time: 5 }], [8, 'floater', 14, { a: -0.9, spread: 0.6, d: 44, y: 24, gap: 0.8 }], [12, 'clear', 2],
    [13, 'piper', 2, { a: 0, spread: 1.8 }], [15, 'rush', 12, { a: -0.8 }], [16, 'rush', 12, { a: 0.8 }], [18, 'brute', 2, { a: 0, spread: 0.6 }], [20, 'glider', 2, { a: -0.5, spread: 0.6, gap: 2 }],
  ] },
  { name: 'Weather permitting', list: [
    [0.6, 'glider', 1, { a: -0.5 }], [2, 'gust', 1, { dir: 1, time: 5 }], [5, 'dragon', 2, { a: -0.6, spread: 0.8 }], [10, 'gust', 1, { dir: -1, time: 5 }], [11, 'glider', 2, { a: 0.7, spread: 0.6, gap: 2 }], [13, 'gold', 1, { side: 1 }], [16, 'clear', 6],
    [17, 'piper', 1, { a: -0.7 }], [18, 'brute', 2, { a: -0.65, spread: 0.4 }], [18.5, 'packer', 1, { a: -0.65 }], [21, 'rush', 14, { a: 0.8, form: 'snake', to: -0.1 }], [24, 'gust', 1, { dir: -1, time: 5 }], [25, 'dragon', 2, { a: 0.6, spread: 0.7 }], [26, 'piper', 1, { a: 0.7 }],
  ] },
  { name: 'Behind the big ones', list: [
    [0.6, 'brute', 4, { a: 0.1, spread: 1.5 }], [1, 'piper', 1, { a: 0.1 }], [3, 'packer', 1, { a: 0 }], [10, 'rush', 14, { a: 0.9, to: 0.2 }], [14, 'clear', 6],
    [15, 'hauler', 1, { a: -0.6 }], [16, 'piper', 2, { a: 0, spread: 1.8 }], [18, 'floater', 9, { a: 0, spread: 0.8, d: 17, y: 18, gap: 0.2, steep: true }], [19, 'rush', 17, { a: 0, form: 'row' }], [22, 'packer', 1, { a: 0.6 }], [24, 'bomb', 1, { a: 0.2 }], [26, 'rush', 16, { a: -0.9, to: -0.2 }],
  ] },
  { name: 'An evening of flute', list: [ // one soloist, forty people who have paid for it, and a very rude longshot
    [0.5, 'hush'], [1, 'piper', 1, { a: 0.1, stop: 52 }], [1.4, 'rush', 13, { a: -0.55, form: 'row', hold: 36, wait: 13, audience: true }], [1.8, 'rush', 13, { a: 0.7, form: 'row', hold: 36, wait: 13.5, audience: true }], [2.2, 'rush', 9, { a: 0.1, form: 'row', hold: 42, wait: 14, audience: true }], [2.4, 'hush'], [7, 'hauler', 1, { a: -1, pass: 1, lane: 40 }], [16, 'clear', 4],
    [17, 'gust', 1, { dir: -1, time: 7 }], [18, 'dragon', 3, { a: 0.6, spread: 0.8 }], [20, 'roof', 2, { a: -0.6, spread: 0.6 }], [23, 'piper', 1, { a: -0.8 }], [25, 'digger', 2, { a: 0.6, spread: 0.6 }], [27, 'rush', 14, { a: 0.8 }], [29, 'brute', 3, { a: 0, spread: 1.4 }], [30, 'glider', 2, { a: 0.4, spread: 0.8, gap: 2 }],
  ] },
  { name: 'Wind instruments', list: [ // nothing touches the ground
    [0.6, 'gust', 1, { dir: 1, time: 6 }], [1, 'floater', 17, { a: -0.6, spread: 1, d: 44, y: 24, gap: 0.5 }], [5, 'dragon', 2, { a: -0.7, spread: 0.6 }], [9, 'gust', 1, { dir: -1, time: 6 }], [10, 'dragon', 2, { a: 0.8, spread: 0.6 }], [12, 'glider', 2, { a: 0.6, spread: 0.7, gap: 2 }], [17, 'clear', 4],
    [18, 'piper', 2, { a: 0, spread: 1.8 }], [20, 'hauler', 1, { a: 0.3 }], [21, 'floater', 14, { a: 0, spread: 1.9, d: 44, y: 22, gap: 0.5 }], [22, 'gold', 1, { side: -1 }], [24, 'gust', 1, { dir: 1, time: 5 }], [25, 'packer', 2, { a: 0.4, spread: 0.8 }], [26, 'rush', 17, { a: -0.5 }], [28, 'glider', 2, { a: -0.3, spread: 1, gap: 2 }],
  ] },
  { name: 'The big band', list: [
    [0.6, 'piper', 4, { a: 0, spread: 1.9 }], [2, 'rush', 14, { a: -0.8, form: 'snake', to: 0 }], [4, 'rush', 14, { a: 0.8, form: 'snake', to: 0.2 }], [8, 'gust', 1, { dir: 1, time: 5 }], [9, 'glider', 1, { a: -0.4 }], [10, 'bomb', 2, { a: 0, spread: 1.6, gap: 6 }], [15, 'clear', 8],
    [16, 'brute', 2, { a: 0.7, spread: 0.4 }], [16.4, 'packer', 1, { a: 0.7 }], [17, 'piper', 1, { a: 0.75 }], [18, 'dragon', 2, { a: -0.7, spread: 0.6 }], [21, 'gust', 1, { dir: 1, time: 5 }], [26, 'clear', 8],
    [27, 'hush'], [30, 'piper', 2, { a: 0, spread: 1 }], [31, 'rush', 18, { a: 0, form: 'row' }], [32, 'brute', 2, { a: 0, spread: 1.8 }], [34, 'glider', 1, { a: 0.6 }], [35, 'packer', 1, { a: 0 }], [36, 'gust', 1, { dir: -1, time: 6 }], [40, 'bomb', 1, { a: 0.4 }],
  ] },
];

// 8 · Netters. Three seconds without a nose, and what you do with them. A net that is popped comes down on whoever is below.
export const LOOM = [
  { name: 'They have made you something', list: [
    [0.8, 'netter', 1, { a: 0.1 }], [0.9, 'clear'], // alone. If the net lands nothing bad happens, except to your dignity
    [2, 'netter', 1, { a: 0.6 }], [3, 'rush', 13, { a: -0.4, form: 'row' }], [8, 'clear', 2],
    [9, 'netter', 1, { a: -0.7, stop: 46 }], [10, 'brute', 3, { a: 0.5, spread: 0.8 }], [13, 'floater', 11, { a: 0.5, spread: 0.9, d: 42, y: 20, gap: 0.7 }], [14, 'packer', 1, { a: 0.5 }], // the first one that stays far back
  ] },
  { name: 'Cross stitch', list: [
    [0.6, 'netter', 3, { a: 0, spread: 1.8 }], [3, 'rush', 15, { a: 0.1 }], [8, 'glider', 2, { a: 0.5, spread: 1, gap: 2 }], [12, 'clear', 6],
    [13, 'roof', 4, { a: 0, spread: 1.7 }], [14, 'netter', 1, { a: 0.2, stop: 46 }], [17, 'packer', 3, { a: 0, spread: 1.7 }], [18, 'gold', 1, { side: 1 }], [20, 'dragon', 3, { a: 0, spread: 1.6 }], [22, 'rush', 15, { a: -0.8, form: 'snake', to: 0.4 }],
  ] },
  { name: 'Dropped stitches', list: [
    [0.5, 'gust', 1, { dir: 1, time: 6 }], [1, 'dragon', 3, { a: -0.7, spread: 0.6 }], [5, 'netter', 1, { a: 0.4 }], [9, 'gust', 1, { dir: -1, time: 6 }], [10, 'glider', 2, { a: 0.6, spread: 0.8, gap: 2.4 }], [11, 'rush', 15, { a: -0.7 }], [16, 'clear', 6],
    [17, 'hush'], [19.5, 'digger', 5, { a: 0, spread: 1.9 }], [22, 'netter', 1, { a: 0 }], [24, 'rush', 15, { a: 0.4, form: 'row', hold: 44, wait: 8 }], [26, 'hauler', 1, { a: -1, pass: 1, lane: 44 }], [28, 'brute', 3, { a: -0.5, spread: 0.7 }],
  ] },
  { name: 'The sewing circle', list: [
    [0.6, 'piper', 1, { a: -0.1 }], [1.5, 'netter', 2, { a: 0, spread: 1.6 }], [4, 'brute', 3, { a: 0, spread: 1 }], [4.5, 'packer', 1, { a: 0 }], [11, 'rush', 15, { a: 0.9, form: 'snake', to: 0 }], [15, 'clear', 7],
    [16, 'bomb', 3, { a: 0, spread: 1.7, gap: 7 }], [17, 'rush', 15, { a: 0.8 }], [18, 'roof', 3, { a: -0.7, spread: 0.5 }], [20, 'netter', 1, { a: 0.7, stop: 46 }], [22, 'brute', 3, { a: 0.6, spread: 0.5 }], [26, 'rush', 15, { a: -0.5 }], [28, 'glider', 1, { a: 0.5 }], [29, 'roof', 3, { a: 0, spread: 1.4 }],
  ] },
  { name: 'One size fits all', list: [ // a net for the whole clearing, with the whole clearing under it
    [0.5, 'hush'], [1, 'netter', 1, { a: 0.1, grand: true, hp: 62, stop: 43 }], [1.4, 'rush', 15, { a: -0.45, form: 'row', hold: 24, wait: 9 }], [1.8, 'rush', 15, { a: 0.55, form: 'row', hold: 24, wait: 9.5 }], [3, 'brute', 2, { a: 0.1, spread: 0.5, stop: 30 }], [12, 'clear', 5],
    [13, 'gold', 1, { side: -1 }], [14, 'floater', 10, { a: 0, spread: 0.9, d: 17, y: 18, gap: 0.2, steep: true }], [15, 'netter', 2, { a: 0, spread: 1.8 }], [17, 'rush', 16, { a: 0.9, form: 'snake', to: 0.2 }], [19, 'rush', 16, { a: -0.9, form: 'snake', to: -0.2 }], [21, 'bomb', 3, { a: 0.1, spread: 1.6, gap: 7 }], [23, 'digger', 3, { a: 0, spread: 1.4 }],
  ] },
  { name: 'It is a cardigan', list: [
    [0.6, 'netter', 3, { a: 0, spread: 1.8 }], [2, 'digger', 4, { a: 0, spread: 1.6 }], [5, 'glider', 2, { a: 0, spread: 1.7, gap: 1.8 }], [9, 'rush', 18, { a: -0.7 }], [9.5, 'rush', 16, { a: 0.8 }], [10, 'gust', 1, { dir: 1, time: 5 }], [16, 'clear', 8],
    [17, 'hush'], [20, 'brute', 4, { a: 0, spread: 1.7 }], [20.5, 'packer', 1, { a: 0 }], [21, 'rush', 16, { a: 0.9, to: 0.2 }], [22, 'netter', 3, { a: 0, spread: 1.2 }], [25, 'piper', 1, { a: 0.7 }], [28, 'rush', 19, { a: 0, form: 'row' }], [33, 'glider', 1, { a: -0.4 }], [35, 'bomb', 3, { a: 0, spread: 1.5, gap: 6 }], [36, 'netter', 1, { a: 0, stop: 46 }], [38, 'packer', 2, { a: 0, spread: 1.6 }], [40, 'glider', 2, { a: 0.3, spread: 1.2, gap: 2.4 }], [41, 'brute', 3, { a: 0, spread: 1.4 }], [43, 'roof', 4, { a: 0.3, spread: 1.4 }], [44, 'packer', 2, { a: 0, spread: 1.6 }], [46, 'bomb', 2, { a: 0, spread: 1.4, gap: 7 }],
  ] },
];
