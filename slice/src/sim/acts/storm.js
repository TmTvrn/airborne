// The third place. Cold, loud, sideways.

// 7 · Pipers far back, gusts that carry everything light.
export const MUSIC = [
  { name: 'One of them can play', list: [
    [0.5, 'piper', 1, { a: 0.15 }], [6, 'rush', 11, { a: 0.1 }], [6.1, 'clear'], // first the tune, then what the tune does
    [7, 'gust', 1, { dir: 1, time: 5 }], [8, 'floater', 14, { a: -0.7, spread: 0.6, d: 44, y: 24, gap: 0.8 }], [12, 'clear', 2],
    [13, 'piper', 2, { a: 0, spread: 1.5 }], [15, 'rush', 12, { a: -0.6 }], [16, 'rush', 12, { a: 0.6 }], [18, 'brute', 1, { a: 0 }],
  ] },
  { name: 'Weather permitting', list: [
    [0.6, 'glider', 1, { a: -0.3 }], [2, 'gust', 1, { dir: 1, time: 5 }], [5, 'dragon', 2, { a: -0.3, spread: 0.9 }], [10, 'gust', 1, { dir: -1, time: 5 }], [11, 'glider', 2, { a: 0.4, spread: 0.6, gap: 2 }], [16, 'clear', 6],
    [17, 'piper', 1, { a: -0.5 }], [18, 'brute', 2, { a: -0.45, spread: 0.4 }], [18.5, 'packer', 1, { a: -0.45 }], [21, 'rush', 14, { a: 0.5, form: 'snake' }], [24, 'gust', 1, { dir: -1, time: 5 }], [25, 'dragon', 2, { a: 0.3, spread: 0.8 }], [26, 'piper', 1, { a: 0.4 }],
  ] },
  { name: 'Behind the big ones', list: [
    [0.6, 'brute', 4, { a: 0, spread: 1.1 }], [1, 'piper', 1, { a: 0 }], [3, 'packer', 1, { a: 0 }], [10, 'rush', 14, { a: 0.6 }], [14, 'clear', 6],
    [15, 'hauler', 2, { a: 0, spread: 1.3, gap: 9 }], [16, 'piper', 2, { a: 0, spread: 1.6 }], [19, 'rush', 17, { a: 0, form: 'row' }], [22, 'packer', 1, { a: 0.2 }], [24, 'bomb', 1, { a: 0 }], [26, 'rush', 16, { a: -0.6 }],
  ] },
  { name: 'The bridge', list: [
    [0.5, 'hush'], [3.5, 'piper', 1, { a: 0.7 }], [5, 'clear'], // one voice, far to the right, nobody else. Take your time
    [6, 'gust', 1, { dir: -1, time: 7 }], [7, 'dragon', 4, { a: 0.3, spread: 1 }], [10, 'roof', 2, { a: -0.3, spread: 0.6 }], [14, 'piper', 1, { a: -0.6 }], [16, 'digger', 2, { a: 0.3, spread: 0.6 }], [18, 'rush', 14, { a: 0.4 }], [20, 'bomb', 1, { a: 0 }], [22, 'brute', 2, { a: 0, spread: 0.8 }],
  ] },
  { name: 'Wind instruments', list: [ // nothing touches the ground
    [0.6, 'gust', 1, { dir: 1, time: 6 }], [1, 'floater', 17, { a: -0.5, spread: 1, d: 44, y: 24, gap: 0.5 }], [5, 'dragon', 2, { a: -0.4, spread: 0.7 }], [9, 'gust', 1, { dir: -1, time: 6 }], [10, 'dragon', 2, { a: 0.5, spread: 0.7 }], [12, 'glider', 2, { a: 0.4, spread: 0.6, gap: 2 }], [17, 'clear', 4],
    [18, 'piper', 2, { a: 0, spread: 1.6 }], [20, 'hauler', 1, { a: 0 }], [21, 'floater', 14, { a: 0, spread: 1.6, d: 44, y: 22, gap: 0.5 }], [24, 'gust', 1, { dir: 1, time: 5 }], [26, 'rush', 17, { a: -0.3 }],
  ] },
  { name: 'The big band', list: [
    [0.6, 'piper', 4, { a: 0, spread: 1.7 }], [2, 'rush', 14, { a: -0.5, form: 'snake' }], [4, 'rush', 14, { a: 0.5, form: 'snake' }], [8, 'gust', 1, { dir: 1, time: 5 }], [9, 'glider', 1, { a: -0.2 }], [10, 'bomb', 2, { a: 0, spread: 1.2, gap: 6 }], [15, 'clear', 8],
    [16, 'brute', 2, { a: 0.4, spread: 0.4 }], [16.4, 'packer', 1, { a: 0.4 }], [17, 'piper', 1, { a: 0.45 }], [18, 'dragon', 2, { a: -0.5, spread: 0.6 }], [21, 'gust', 1, { dir: 1, time: 5 }], [26, 'clear', 8],
    [27, 'hush'], [30, 'piper', 2, { a: 0, spread: 0.6 }], [31, 'rush', 18, { a: 0, form: 'row' }], [32, 'brute', 2, { a: 0, spread: 1.4 }], [34, 'glider', 2, { a: 0, spread: 1.2, gap: 2.4 }], [35, 'packer', 1, { a: 0 }], [36, 'gust', 1, { dir: -1, time: 6 }], [40, 'bomb', 1, { a: 0 }],
  ] },
];

// 8 · Netters. Three seconds without a nose, and what you do with them.
export const LOOM = [
  { name: 'They have made you something', list: [
    [0.8, 'netter', 1, { a: 0 }], [0.9, 'clear'], // alone. If the net lands nothing bad happens, except to your dignity
    [2, 'netter', 1, { a: 0.4 }], [3, 'rush', 13, { a: -0.3, form: 'row' }], [8, 'clear', 2],
    [9, 'netter', 1, { a: -0.5 }], [10, 'brute', 3, { a: 0.3, spread: 0.6 }], [13, 'floater', 11, { a: 0.3, spread: 0.9, d: 42, y: 20, gap: 0.7 }], [14, 'packer', 1, { a: 0.3 }],
  ] },
  { name: 'Cross stitch', list: [
    [0.6, 'netter', 3, { a: 0, spread: 1.4 }], [3, 'rush', 15, { a: 0 }], [8, 'glider', 2, { a: 0.3, spread: 1, gap: 2 }], [12, 'clear', 6],
    [13, 'roof', 4, { a: 0, spread: 1.3 }], [14, 'netter', 1, { a: 0.1 }], [17, 'packer', 3, { a: 0, spread: 1.4 }], [20, 'dragon', 3, { a: 0, spread: 1.3 }], [22, 'rush', 15, { a: -0.4, form: 'snake' }],
  ] },
  { name: 'Dropped stitches', list: [
    [0.5, 'gust', 1, { dir: 1, time: 6 }], [1, 'dragon', 3, { a: -0.5, spread: 0.6 }], [5, 'netter', 1, { a: 0.2 }], [9, 'gust', 1, { dir: -1, time: 6 }], [10, 'glider', 2, { a: 0.3, spread: 0.8, gap: 2.4 }], [11, 'rush', 15, { a: -0.4 }], [16, 'clear', 6],
    [17, 'hush'], [19.5, 'digger', 5, { a: 0, spread: 1.6 }], [22, 'netter', 1, { a: 0 }], [24, 'rush', 15, { a: 0.3 }], [26, 'hauler', 1, { a: 0.5 }], [28, 'brute', 3, { a: -0.2, spread: 0.6 }],
  ] },
  { name: 'The sewing circle', list: [
    [0.6, 'piper', 1, { a: -0.1 }], [1.5, 'netter', 2, { a: 0, spread: 1 }], [4, 'brute', 3, { a: 0, spread: 0.7 }], [4.5, 'packer', 1, { a: 0 }], [11, 'rush', 15, { a: 0.6, form: 'snake' }], [15, 'clear', 7],
    [16, 'bomb', 3, { a: 0, spread: 1.4, gap: 7 }], [17, 'rush', 15, { a: 0.5 }], [18, 'roof', 3, { a: -0.4, spread: 0.5 }], [20, 'netter', 1, { a: 0.4 }], [22, 'brute', 3, { a: 0.4, spread: 0.4 }], [26, 'rush', 15, { a: -0.3 }], [28, 'glider', 1, { a: 0.3 }], [29, 'roof', 3, { a: 0, spread: 1.2 }],
  ] },
  { name: 'Loose threads', list: [ // only small ones, but a great many, and two looms that would like your nose shut
    [0.6, 'netter', 1, { a: 0.6 }], [1, 'rush', 15, { a: -0.6 }], [3, 'rush', 15, { a: 0 }], [6, 'floater', 15, { a: 0, spread: 1.5, d: 36, y: 18, gap: 0.5 }], [12, 'clear', 5],
    [13, 'hush'], [15, 'netter', 3, { a: 0, spread: 1.5 }], [17, 'rush', 16, { a: 0.6, form: 'snake' }], [19, 'rush', 16, { a: -0.6, form: 'snake' }], [21, 'bomb', 3, { a: 0.1, spread: 1.2, gap: 7 }], [23, 'digger', 3, { a: 0, spread: 0.8 }],
  ] },
  { name: 'It is a cardigan', list: [
    [0.6, 'netter', 3, { a: 0, spread: 1.6 }], [2, 'digger', 4, { a: 0, spread: 1.2 }], [5, 'glider', 2, { a: 0, spread: 1.4, gap: 1.8 }], [9, 'rush', 18, { a: -0.4 }], [9.5, 'rush', 16, { a: 0.5 }], [10, 'gust', 1, { dir: 1, time: 5 }], [16, 'clear', 8],
    [17, 'hush'], [20, 'brute', 4, { a: 0, spread: 1.4 }], [20.5, 'packer', 1, { a: 0 }], [21, 'rush', 16, { a: 0.7 }], [22, 'netter', 3, { a: 0, spread: 0.8 }], [25, 'piper', 1, { a: 0.5 }], [28, 'rush', 19, { a: 0, form: 'row' }], [33, 'glider', 1, { a: -0.1 }], [35, 'bomb', 3, { a: 0, spread: 1.2, gap: 6 }], [36, 'netter', 1, { a: 0 }], [38, 'packer', 3, { a: 0, spread: 1.3 }], [40, 'glider', 2, { a: 0.2, spread: 1, gap: 2.4 }], [41, 'brute', 4, { a: 0, spread: 1 }], [43, 'roof', 4, { a: 0.2, spread: 1.2 }], [44, 'packer', 4, { a: 0, spread: 1.2 }], [46, 'bomb', 2, { a: 0, spread: 1, gap: 7 }],
  ] },
];
