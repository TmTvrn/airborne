// Midnight Feast and the daily: courses without end, each cooked from a budget that grows.
// The same seed and number always give the same course, so a day has one menu for everybody.
import { GUESTS } from './boss/index.js';
import { floor, makeRandom, max, min } from '../core/math.js';

// what it costs · from which course it may be served · the most in one helping · what comes with it
const PANTRY = {
  floater: { cost: 0.35, from: 0, most: 14, more: { d: 38, y: 19, gap: 0.6 } },
  rush: { cost: 0.4, from: 0, most: 16 },
  dragon: { cost: 1.6, from: 0, most: 3 },
  brute: { cost: 2, from: 0, most: 4 },
  packer: { cost: 2.2, from: 2, most: 3 },
  bomb: { cost: 2.4, from: 2, most: 4, more: { gap: 7 } },
  glider: { cost: 2.6, from: 3, most: 3, more: { gap: 2 } },
  roof: { cost: 2, from: 4, most: 5 },
  hauler: { cost: 3, from: 4, most: 3, more: { gap: 10 } },
  digger: { cost: 1.8, from: 5, most: 6 },
  piper: { cost: 3, from: 6, most: 1 },
  netter: { cost: 2.6, from: 7, most: 3 },
};
// A dish has one idea, like the acts of the levels: these lead, the rest of the budget is side orders.
const DISHES = [
  ['Seed soup', ['floater', 'dragon']], ['Mixed feet', ['rush']], ['Something heavy', ['brute', 'packer']], ['Flambé', ['bomb', 'rush']],
  ['Birds of the house', ['glider', 'dragon']], ['Stuffed leaves', ['roof', 'floater']], ['By express', ['hauler', 'rush']], ['Root vegetables', ['digger', 'brute']],
  ['Dinner music', ['piper', 'brute']], ['Spun sugar', ['netter', 'glider']],
];
const HELPINGS = 3, SECONDS = 9; // a course comes in three helpings, one entry lands at least every few seconds of each

export const LATE = 20; // from here on hearts come back only after every fourth course, ten courses later not at all, and everybody hurries
const BY = 10; // every tenth course has a guest of honor
export function course(n, seed = 1) {
  if (n % BY === BY - 1) { const i = floor(n / BY); return { name: 'A guest of honor', boss: GUESTS[i % GUESTS.length], hp: min(1.6, 0.55 + i * 0.12), menu: { course: `Course ${n + 1}`, dish: 'A guest of honor', hint: 'It has not been invited either.' }, list: [] }; }
  const rnd = makeRandom(seed * 131 + n * 7919), open = Object.keys(PANTRY).filter((k) => PANTRY[k].from <= n), pick = (list) => list[floor(rnd(list.length * 0.9999))];
  const [name, leads] = pick(DISHES.filter(([, need]) => need.every((k) => open.includes(k)))), list = [];
  const budget = 9 + n * 2.8 + 0.42 * max(0, n - 12) ** 2; // from course 13 on nobody is meant to get away
  let side = rnd() < 0.5 ? -1 : 1, at = 0.6;
  for (let h = 0; h < HELPINGS; h++) {
    let left = (budget * (0.7 + h * 0.3)) / HELPINGS;
    for (let i = 0; left > 0.8 && i < 24; i++) {
      const what = i === 0 ? leads[0] : rnd() < 0.45 ? pick(leads) : pick(open), { cost, most, more } = PANTRY[what];
      const many = max(1, min(most, floor(min(left, budget * 0.25 + 2) / cost))), group = what === 'rush' ? {} : { spread: 0.4 + many * 0.22, ...more };
      list.push([at, what, many, { a: side * rnd(0.1, 0.6), ...group }]); left -= many * cost; side = -side; at += rnd(0.4, 1) * min(3, SECONDS / (left / 3 + 1));
    }
    if (h < HELPINGS - 1) { list.push([at, 'clear', 2 + floor(n / 3)]); at += 1.5; }
  }
  return { name, menu: { course: `Course ${n + 1}`, dish: name, hint: n % 5 === 4 ? 'The kitchen is getting impatient.' : 'Compliments of the forest.' }, list };
}
/** How much less patient the kitchen is by now, on top of the difficulty. */
export const hurry = (n) => ({ warn: max(0.6, 1 - n * 0.016), speed: min(2.4, 1 + n * 0.02 + max(0, n - LATE) * 0.05) });
