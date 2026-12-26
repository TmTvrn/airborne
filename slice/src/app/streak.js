// The chain as people see it: how hungry it has made you, and which verbs are in it. Pure.
export const VERBS = ['acid', 'goop', 'vacuum', 'longshot', 'return', 'bomb'];
// Six words, each a little less welcome than the one before.
export const STAGES = [
  { from: 3, word: 'Nibbling' }, { from: 8, word: 'Peckish' }, { from: 16, word: 'Greedy' },
  { from: 28, word: 'Shameless' }, { from: 45, word: 'Insufferable' }, { from: 75, word: 'Local Legend' },
];
/** -1 before anything worth mentioning, then 0..5. */
export const stageOf = (n) => STAGES.findLastIndex((s) => n >= s.from);
export const factor = (n) => Math.min(5, 1 + n / 10);

export function makeStreak() {
  const used = new Set();
  return { used, on(e) { if (e.type === 'start') used.clear(); if (e.type === 'chain') { if (e.n === 1) used.clear(); used.add(e.verb); } } };
}
