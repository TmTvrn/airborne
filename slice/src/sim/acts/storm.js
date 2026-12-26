// The third place. Cold, loud, sideways.

// 7 · Pipers far back, gusts that carry everything light.
export const MUSIC = [
  { name: 'One of them can play', list: [
    [0.5, 'piper', 1, { a: 0.15 }], [6, 'rush', 9, { a: 0.1 }], [6.1, 'clear'], // first the tune, then what the tune does
    [7, 'gust', 1, { dir: 1, time: 5 }], [8, 'floater', 12, { a: -0.7, spread: 0.6, d: 44, y: 24, gap: 0.8 }], [12, 'clear', 1],
    [13, 'piper', 2, { a: 0, spread: 1.5 }], [15, 'rush', 10, { a: -0.6 }], [16, 'rush', 10, { a: 0.6 }],
  ] },
  { name: 'Weather permitting', list: [
    [0.6, 'glider', 2, { a: -0.3, spread: 0.8, gap: 1.3 }], [2, 'gust', 1, { dir: 1, time: 5 }], [5, 'dragon', 2, { a: -0.3, spread: 0.9 }], [10, 'gust', 1, { dir: -1, time: 5 }], [11, 'glider', 3, { a: 0.4, spread: 0.8, gap: 1.2 }], [16, 'clear', 2],
    [17, 'piper', 1, { a: -0.5 }], [18, 'brute', 2, { a: -0.45, spread: 0.4 }], [18.5, 'packer', 1, { a: -0.45 }], [21, 'rush', 12, { a: 0.5, form: 'snake' }], [24, 'gust', 1, { dir: -1, time: 5 }],
  ] },
  { name: 'Behind the big ones', list: [
    [0.6, 'brute', 3, { a: 0, spread: 1.1 }], [1, 'piper', 1, { a: 0 }], [3, 'packer', 2, { a: 0, spread: 1.1 }], [10, 'glider', 2, { a: 0, spread: 1.5, gap: 1.5 }], [14, 'clear', 2],
    [15, 'hauler', 2, { a: 0, spread: 1.3, gap: 9 }], [16, 'piper', 2, { a: 0, spread: 1.6 }], [19, 'rush', 14, { a: 0, form: 'row' }],
  ] },
  { name: 'The bridge', list: [
    [0.5, 'hush'], [3.5, 'piper', 1, { a: 0.7 }], [5, 'clear'], // one voice, far to the right, nobody else. Take your time
    [6, 'gust', 1, { dir: -1, time: 7 }], [7, 'dragon', 3, { a: 0.3, spread: 1 }], [10, 'roof', 2, { a: -0.3, spread: 0.6 }], [14, 'piper', 1, { a: -0.6 }], [16, 'digger', 2, { a: 0.3, spread: 0.6 }], [20, 'bomb', 1, { a: 0 }],
  ] },
  { name: 'The big band', list: [
    [0.6, 'piper', 3, { a: 0, spread: 1.7 }], [2, 'rush', 12, { a: -0.5, form: 'snake' }], [4, 'rush', 12, { a: 0.5, form: 'snake' }], [8, 'gust', 1, { dir: 1, time: 5 }], [9, 'glider', 3, { a: -0.2, spread: 1, gap: 1.2 }], [15, 'clear', 4],
    [16, 'brute', 2, { a: 0.4, spread: 0.4 }], [16.4, 'packer', 2, { a: 0.4, spread: 0.3 }], [17, 'piper', 1, { a: 0.45 }], [18, 'dragon', 2, { a: -0.5, spread: 0.6 }], [21, 'gust', 1, { dir: 1, time: 5 }], [26, 'clear', 4],
    [27, 'hush'], [30, 'piper', 2, { a: 0, spread: 0.6 }], [31, 'rush', 15, { a: 0, form: 'row' }], [32, 'brute', 2, { a: 0, spread: 1.4 }], [34, 'glider', 4, { a: 0, spread: 1.6, gap: 1.1 }], [36, 'gust', 1, { dir: -1, time: 6 }], [38, 'bomb', 2, { a: 0, spread: 0.8, gap: 6 }],
  ] },
];

// 8 · Netters. Three seconds without a nose, and what you do with them.
export const LOOM = [
  { name: 'They have made you something', list: [
    [0.8, 'netter', 1, { a: 0 }], [0.9, 'clear'], // alone. If the net lands nothing bad happens, except to your dignity
    [2, 'netter', 1, { a: 0.4 }], [3, 'rush', 10, { a: -0.3, form: 'row' }], [8, 'clear', 1],
    [9, 'netter', 1, { a: -0.5 }], [10, 'brute', 2, { a: 0.3, spread: 0.6 }], [13, 'floater', 9, { a: 0.3, spread: 0.9, d: 42, y: 20, gap: 0.7 }],
  ] },
  { name: 'Cross stitch', list: [
    [0.6, 'netter', 2, { a: 0, spread: 1.4 }], [3, 'rush', 12, { a: 0 }], [8, 'glider', 2, { a: 0.3, spread: 1, gap: 1.4 }], [12, 'clear', 2],
    [13, 'roof', 3, { a: 0, spread: 1.3 }], [14, 'netter', 1, { a: 0.1 }], [20, 'dragon', 2, { a: 0, spread: 1.3 }],
  ] },
  { name: 'Dropped stitches', list: [
    [0.5, 'gust', 1, { dir: 1, time: 6 }], [1, 'dragon', 2, { a: -0.5, spread: 0.6 }], [5, 'netter', 1, { a: 0.2 }], [9, 'gust', 1, { dir: -1, time: 6 }], [10, 'glider', 3, { a: 0.3, spread: 1, gap: 1.2 }], [16, 'clear', 2],
    [17, 'hush'], [19.5, 'digger', 4, { a: 0, spread: 1.6 }], [22, 'netter', 1, { a: 0 }], [26, 'hauler', 1, { a: 0.5 }],
  ] },
  { name: 'The sewing circle', list: [
    [0.6, 'piper', 1, { a: -0.1 }], [1.5, 'netter', 2, { a: 0, spread: 1 }], [4, 'brute', 2, { a: 0, spread: 0.7 }], [4.5, 'packer', 1, { a: 0 }], [11, 'rush', 12, { a: 0.6, form: 'snake' }], [15, 'clear', 3],
    [16, 'bomb', 2, { a: 0, spread: 1.4, gap: 7 }], [18, 'roof', 2, { a: -0.4, spread: 0.5 }], [20, 'netter', 1, { a: 0.4 }],
  ] },
  { name: 'It is a cardigan', list: [
    [0.6, 'netter', 2, { a: 0, spread: 1.6 }], [2, 'digger', 3, { a: 0, spread: 1.2 }], [5, 'glider', 2, { a: 0, spread: 1.4, gap: 1.4 }], [9, 'rush', 14, { a: -0.4 }], [10, 'gust', 1, { dir: 1, time: 5 }], [16, 'clear', 4],
    [17, 'hush'], [20, 'brute', 3, { a: 0, spread: 1.4 }], [20.5, 'packer', 2, { a: 0, spread: 1 }], [22, 'netter', 2, { a: 0, spread: 0.8 }], [25, 'piper', 1, { a: 0.5 }], [28, 'rush', 15, { a: 0, form: 'row' }], [33, 'glider', 3, { a: -0.1, spread: 1.5, gap: 1.2 }],
  ] },
];
