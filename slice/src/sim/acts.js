// What arrives, as [second, what, how many]. `rush` is a squad behind its captain, `bomb` a dragon with a bomb.
export const ACTS = [
  { name: 'They noticed', list: [[.5, 'hauler', 1], [3, 'dragon', 1], [7, 'rush', 5], [12, 'dragon', 2], [19, 'rush', 6]] },
  { name: 'The heavy ones', list: [[1, 'brute', 1], [2, 'hauler', 1], [5, 'dragon', 2], [10, 'bomb', 1], [14, 'rush', 7], [18, 'packer', 1], [23, 'brute', 2]] },
  { name: 'Wings', list: [[1, 'glider', 2], [6, 'dragon', 2], [10, 'glider', 3], [12, 'hauler', 1], [14, 'packer', 2], [18, 'bomb', 2], [22, 'glider', 3]] },
  { name: 'Everybody', list: [[1, 'rush', 8], [4, 'dragon', 3], [6, 'hauler', 2], [8, 'brute', 2], [12, 'bomb', 2], [15, 'glider', 3], [19, 'packer', 2], [22, 'rush', 9], [26, 'dragon', 4], [30, 'brute', 3], [33, 'bomb', 2]] },
];
export const BREATH = 4; // quiet seconds between two acts
