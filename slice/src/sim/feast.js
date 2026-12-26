// Midnight Feast and the daily: courses without end. The same seed always has the same menu, so a day has one for everybody.
//
// Ten courses are one round of the table, and every round has the same rhythm: two light ones, a chef's surprise, three that mean it, another surprise,
// something heavy, the dessert trolley to breathe, and a guest of honor. Then it all starts over, larger, faster, and with two dishes on one plate.
//
// course(n, seed)  { name, menu, list } like an act, and boss: a guest of honor with hp · rules: a twist from behind a side door, for this course only
// A dish is a small scene with one idea, not a budget: it says who comes from where, `m` says how many of them the evening can take by now.
import { GUESTS } from './boss/index.js';
import { floor, makeRandom, max, min } from '../core/math.js';
import { TWISTS } from './house.js';

export const LATE = 20, CLOSING = 30; // from here on hearts come back only after every fourth course, and everybody hurries · not at all, and there is one less of them after every second course
const BY = 10, SURPRISES = [2, 6], TROLLEY = 8; // of every ten
const FIRST = 1.15, GROW = 0.13, STEEP = 0.03; // how much is on the first plate · more on every course · and that again, squared, once the first guest of honor has left

/** Every dish: from which course on it is served, what it is called, and the scene. s is the side it comes from, -1 or 1. */
const DISHES = [
  { from: 0, name: 'Seed Soup', hint: 'Best eaten before it lands.', make: (m, s) => [
    [0.5, 'floater', m(8), { a: 0.6 * s, spread: 0.8, d: 36, y: 16, gap: 0.5 }], [3, 'dragon', m(1, 3), { a: -0.6 * s, spread: 0.8, to: 0.2 * s }], [7, 'floater', m(9), { a: -0.3 * s, spread: 1.5, d: 40, y: 20, gap: 0.5 }], [9, 'rush', m(7), { a: 0, form: 'row' }], [13, 'dragon', m(1, 3), { a: 0.5 * s, spread: 0.8 }]] },
  { from: 0, name: 'Mixed Feet', hint: 'Left, right, and then the middle.', make: (m, s) => [
    [0.5, 'rush', m(7), { a: 0.8 * s, to: 0.2 * s }], [3, 'rush', m(7), { a: -0.8 * s, to: -0.2 * s }], [8, 'brute', m(1, 4), { a: 0, spread: 1.2 }], [10, 'rush', m(9), { a: 0.1, form: 'snake' }], [13, 'floater', m(6), { a: 0.5 * s, spread: 0.8, d: 32, y: 14, gap: 0.6 }]] },
  { from: 0, name: 'Something Heavy', hint: 'Chew slowly.', make: (m, s) => [
    [0.5, 'brute', m(2, 5), { a: 0, spread: 1.4 }], [3, 'packer', m(1, 4), { a: 0.1 * s, spread: 1.2 }], [7, 'floater', m(7), { a: 0, spread: 1.3, d: 30, y: 14, gap: 0.4 }], [11, 'rush', m(7), { a: -0.7 * s }], [14, 'brute', m(1, 4), { a: 0.6 * s, spread: 0.6 }]] }, // the ones from above ride along on the ones below
  { from: 3, name: 'Flambé', hint: 'Mind the flames. They do not mind you.', make: (m, s) => [
    [0.5, 'roof', m(2, 5), { a: 0.5 * s, spread: 0.8 }], [2.5, 'bomb', m(1, 3), { a: 0.5 * s, spread: 0.8, gap: 8 }], [6, 'rush', m(8), { a: -0.6 * s }], [9, 'bomb', m(1, 3), { a: -0.5 * s, spread: 0.6, gap: 8 }], [12, 'brute', m(2, 4), { a: -0.4 * s, spread: 0.8 }]] },
  { from: 3, name: 'Birds of the House', hint: 'Served from above. Look up.', make: (m, s) => [
    [0.5, 'glider', m(2, 4), { a: 0, spread: 1.7, gap: 2 }], [5, 'rush', m(7), { a: 0.7 * s }], [8, 'dragon', m(1, 3), { a: 0, spread: 1.4 }], [12, 'glider', m(1.5, 4), { a: -0.3 * s, spread: 1, gap: 2 }], [14, 'packer', m(1, 3), { a: 0.3 * s, spread: 1 }]] },
  { from: 3, name: 'Stuffed Leaves', hint: 'Remove the leaf before eating.', make: (m, s) => [
    [0.5, 'roof', m(3, 7), { a: 0, spread: 1.8, gap: 0 }], [6, 'rush', m(7), { a: -0.8 * s, to: 0 }], [9, 'roof', m(2, 5), { a: 0.6 * s, spread: 0.7 }], [12, 'floater', m(8), { a: -0.3 * s, spread: 1.2, d: 34, y: 15, gap: 0.5 }]] },
  { from: 4, name: 'By Express', hint: 'Do not sign for it.', make: (m, s) => [
    [0.5, 'rush', m(8), { a: 0, form: 'row' }], [2, 'hauler', m(1, 4), { a: 0.4 * s, spread: 1.2, gap: 7 }], [8, 'rush', m(8), { a: -0.6 * s }], [12, 'hauler', m(1, 3), { a: -0.4 * s, spread: 0.8, gap: 7 }]] },
  { from: 4, name: 'Collapsed Soufflé', hint: 'It was perfect a moment ago.', make: (m, s) => [
    [0.5, 'digger', m(2, 5), { a: 0, spread: 1.6 }], [2, 'brute', m(3, 6), { a: 0, spread: 1.6 }], [3, 'packer', m(1, 4), { a: 0, spread: 1.2 }], [10, 'cavein', 1], [12, 'rush', m(8), { a: 0.7 * s }], [15, 'digger', m(2, 5), { a: -0.4 * s, spread: 1.2 }]] },
  { from: 5, name: 'Dinner Music', hint: 'They take requests. Request silence.', make: (m, s) => [
    [0.5, 'piper', 1, { a: 0.3 * s }], [1, 'rush', m(8), { a: -0.5 * s, form: 'row' }], [3, 'brute', m(2, 4), { a: 0.3 * s, spread: 1 }], [9, 'rush', m(8), { a: 0.6 * s }], [11, 'piper', m(1, 2), { a: -0.4 * s, spread: 0.8 }], [12, 'glider', m(1, 3), { a: 0, spread: 1.4 }]] },
  { from: 7, name: 'Spun Sugar', hint: 'Sticky. Extremely sticky.', make: (m, s) => [
    [0.5, 'netter', m(1, 3), { a: 0.3 * s, spread: 1.2 }], [2, 'rush', m(9), { a: -0.5 * s }], [7, 'brute', m(2, 5), { a: 0, spread: 1.4 }], [9, 'netter', 1, { a: 0, grand: true }], [13, 'floater', m(8), { a: 0.4 * s, spread: 1, d: 32, y: 14, gap: 0.5 }]] },
  { from: 7, name: 'Leaf Salad, Tossed', hint: 'The chef has opened a window.', make: (m, s) => [
    [0.5, 'roof', m(4, 8), { a: 0, spread: 2, gap: 0, d: 52 }], [2.4, 'gust', 1, { dir: s, time: 5, leaves: true }], [8, 'glider', m(1, 3), { a: 0, spread: 1.5 }], [10, 'roof', m(2, 4), { a: 0.5 * s, spread: 0.8 }], [11, 'packer', m(1, 4), { a: -0.3 * s, spread: 1 }]] },
  { from: 7, name: 'The Marching Roast', hint: 'It has not seen you yet.', make: (m, s) => [
    [0.5, 'brute', m(3, 6), { a: 0.9 * s, spread: 0.3, band: true, to: -0.95 * s, lane: 34 }], [1.2, 'packer', m(2, 4), { a: 0.9 * s, spread: 0.3, band: true, to: -0.95 * s, lane: 42 }], [9, 'rush', m(9), { a: -0.6 * s }], [13, 'ram', m(1, 3), { a: 0.2 * s, spread: 1 }]] },
];
const DESSERT = { name: 'The Dessert Trolley', hint: 'For once, nobody is angry. Quick.', make: (m, s) => [[0.5, 'gold', 1, { side: s }], [1.5, 'gold', 1, { side: -s }], [2, 'floater', m(8), { a: 0, spread: 1.2, d: 24, y: 10, gap: 0.4 }], [3, 'gold', 1, { side: s }], [4.5, 'gold', 1, { side: -s }], [6, 'rush', m(9), { a: 0, form: 'row' }], [7, 'gold', 1, { side: s }]] };
// Which scene of a side door is worth a course of its own, round by round. Match Point is a whole evening and stays at home.
const SCENES = { boing: [0, 1, 2, 3], fuse: [0, 1, 2, 3], dark: [1, 2, 3], snow: [1, 2, 3], bless: [0, 1, 2, 3], appetite: [1, 3, 4], cake: [0, 1, 2, 3] };

const shuffled = (list, rnd) => { const from = [...list], out = []; while (from.length) out.push(from.splice(floor(rnd(from.length * 0.9999)), 1)[0]); return out; };
const plate = (n, name, hint) => ({ course: `Course ${n + 1}`, dish: name, hint });

export function course(n, seed = 1) {
  const round = floor(n / BY), place = n % BY, rnd = makeRandom(seed * 131 + n * 7919), table = makeRandom(seed * 977 + round * 31), size = FIRST + n * GROW + STEEP * max(0, n - BY) ** 1.6, s = rnd() < 0.5 ? -1 : 1;
  const m = (many, most = 16) => max(1, min(most, Math.round(many * size)));
  if (place === BY - 1) { const name = 'A Guest of Honor'; return { name, boss: GUESTS[round % GUESTS.length], hp: min(1.6, 0.45 + round * 0.16), menu: plate(n, name, 'It has not been invited either.'), list: [] }; }
  if (SURPRISES.includes(place)) {
    const all = shuffled(Object.keys(SCENES), makeRandom(seed * 53 + 7)), id = all[(round * SURPRISES.length + SURPRISES.indexOf(place)) % all.length], { RULES, ACTS } = TWISTS[id], scenes = SCENES[id];
    return { name: RULES.name, rules: id, menu: plate(n, `Chef's Surprise: ${RULES.name}`, RULES.line), list: ACTS[scenes[min(scenes.length - 1, round)]].list };
  }
  if (place === TROLLEY) return { name: DESSERT.name, menu: plate(n, DESSERT.name, DESSERT.hint), list: DESSERT.make(m, s) };
  // Everything on the card once before anything comes twice in a round.
  const open = DISHES.filter((x) => x.from <= n), light = open.filter((x) => x.from < 3), early = place < SURPRISES[0], card = shuffled(early ? light : open.filter((x) => n < 5 || x.from >= 3), table);
  const at = early ? place : place - SURPRISES[0] - 1 - (place > SURPRISES[1] ? 1 : 0), dish = card[at % card.length];
  if (n < BY + SURPRISES[0] + 1) return { name: dish.name, menu: plate(n, dish.name, dish.hint), list: dish.make(m, s) };
  // Once the second round means it there are two on one plate.
  const other = card[(at + 4) % card.length], first = dish.make(m, s), gap = first.at(-1)[0] + 3, both = `${dish.name} with ${other.name}`;
  return { name: both, menu: plate(n, both, n % 5 === 4 ? 'The kitchen is getting impatient.' : other.hint), list: [...first, [gap, 'clear', 6 + round * 2], ...(other === dish ? [] : other.make(m, -s).map(([t, ...rest]) => [t + gap, ...rest]))] };
}
/** How much less patient the kitchen is by now, on top of the difficulty. From LATE on they fight as on Ferocious: feints, second volleys, mixed teams.
    `crowd` only counts for the surprises, whose scenes are written for one evening. */
export const hurry = (n) => ({ warn: max(0.55, 1 - n * 0.016), speed: min(2.6, 1 + n * 0.02 + max(0, n - LATE) * 0.06), pace: min(2.4, 1 + n * 0.03), rest: max(0.15, 1 - n * 0.03), sly: n >= LATE, crowd: min(1.8, 0.9 + n * 0.03) });
