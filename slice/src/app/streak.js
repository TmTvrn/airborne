// The chain as people see it: how hungry it has made you, and which verbs are in it. Pure.
import { STAGES as RULES } from '../sim/chain.js';

export const VERBS = ['acid', 'goop', 'vacuum', 'longshot', 'return', 'bomb'];
// Six words, each a little less welcome than the one before. The first one comes a little earlier than the first stage of the rules.
const WORDS = ['Nibbling', 'Peckish', 'Greedy', 'Shameless', 'Insufferable', 'Local Legend'];
export const STAGES = [3, ...RULES].map((from, i) => ({ from, word: WORDS[i] }));
/** -1 before anything worth mentioning, then 0..5. */
export const stageOf = (n) => STAGES.findLastIndex((s) => n >= s.from);

export function makeStreak() {
  const used = new Set();
  return { used, on(e) { if (e.type === 'start') used.clear(); if (e.type === 'chain') { if (e.n === 1) used.clear(); used.add(e.verb); } } };
}
