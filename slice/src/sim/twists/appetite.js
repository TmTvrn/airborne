// All You Can Eat. Nothing but the vacuum works, and everybody you eat makes room for somebody bigger: runners first, then gliders, whole leaf roofs,
// brutes, in the end a dragon with everything it carries. Hunger never sleeps: stop eating and you shrink, get hit and you shrink a whole size.
//
// Captains are hot. One of them, and you cough: a moment without a nose, and everybody has seen it (event 'cough').
//
// w.rules.size   0..5, what fits by now, see MENU      w.rules.meter  how far it is to the next size
// Whoever does not fit yet is at least held up by the draught: nobody aims while a hat is flying off.
import { V, clamp, floor, max, min } from '../../core/math.js';

export const MENU = [['runner', 'floater', 'captain'], ['glider', 'digger', 'piper'], ['roof', 'netter'], ['brute', 'packer'], ['ram', 'dragon'], ['hauler']];
const NAMES = ['Peckish', 'Hungry', 'Ravenous', 'Enormous', 'Unreasonable', 'A Natural Disaster'], TOP = MENU.length - 1;
const FOOD = [0.05, 0.1, 0.15, 0.2, 0.25, 0.4], HUNGER = 0.028, SLACK = 0.15; // sizes gained per guest · lost per second · so far below a size it still counts
const COUGH = 1.3, CLOSE = 27; // seconds · how far away somebody may stay
const LEAST = [0, 1, 2, 3, 4]; // an act never begins smaller than this, or a second try would be hopeless
const ALONE = 1.4, PLATE = 8; // seconds without anything that fits before somebody sends up a plate, and how many are on it
export const RULES = { name: 'All You Can Eat', line: 'Only the nose works. Eat, grow, eat something bigger.', verbs: { acid: false, goop: false, longshot: false }, how: { vacuum: 'Eat whatever fits. Pink is hot' }, byKind: true, sips: true, meter: { name: NAMES[0], value: 0, max: 1 } };

// The last act has teeth: they hold on to their hats now (only straight in front of the nose the draught still stops them, and a ram not even there), bombs that have to be eaten before they fall, and between all the big ones the pink ones, who make you cough at the worst moment.
export const ACTS = [
  { name: 'Finger food', list: [
    [0.6, 'floater', 8, { a: 0.1, spread: 1.2, d: 30, y: 12, gap: 0.6 }], [3, 'rush', 8, { a: -0.4 }], [6, 'rush', 8, { a: 0.7, form: 'row' }], [8, 'brute', 1, { a: 0.1 }], // too big, for now
    [9, 'floater', 8, { a: -0.6, spread: 0.8, d: 30, y: 12, gap: 0.6 }], [12, 'rush', 10, { a: 0.3 }], [15, 'glider', 2, { a: 0, spread: 1.4 }]] },
  { name: 'Something with wings', list: [
    [0.6, 'glider', 3, { a: 0, spread: 1.6 }], [3, 'digger', 3, { a: 0.3, spread: 1.2 }], [6, 'rush', 10, { a: -0.8, to: 0 }], [9, 'roof', 2, { a: 0.6, spread: 0.6 }], [11, 'gold', 1], [12, 'floater', 9, { a: -0.4, spread: 1, d: 32, y: 14, gap: 0.5 }], [15, 'digger', 3, { a: -0.5, spread: 0.8 }], [18, 'rush', 10, { a: 0.8 }]] },
  { name: 'The leaf is edible', list: [
    [0.6, 'roof', 4, { a: 0, spread: 1.6 }], [4, 'rush', 10, { a: 0.8, form: 'snake' }], [7, 'netter', 2, { a: 0.1, spread: 1.2 }], [9, 'packer', 1, { a: -0.5 }], [10, 'roof', 4, { a: -0.4, spread: 1.2 }], [14, 'digger', 4, { a: 0.4, spread: 1.2 }], [17, 'rush', 10, { a: -0.7 }], [19, 'brute', 2, { a: 0.5, spread: 0.6 }]] },
  { name: 'Mains', list: [
    [0.6, 'brute', 3, { a: 0, spread: 1.4 }], [3, 'rush', 10, { a: 0.8 }], [6, 'packer', 3, { a: -0.3, spread: 1.4 }], [10, 'brute', 3, { a: 0.5, spread: 0.9 }], [12, 'roof', 3, { a: -0.7, spread: 0.6 }], [14, 'ram', 1, { a: 0 }], [15, 'packer', 3, { a: 0.7, spread: 0.7 }], [16, 'rush', 8, { a: 0.1 }], [18, 'glider', 3, { a: 0, spread: 1.6 }], [21, 'rush', 12, { a: -0.4 }]] },
  { name: 'The whole buffet', list: [
    [0.6, 'dragon', 2, { a: 0, spread: 1.2 }], [4, 'ram', 3, { a: 0, spread: 1.6 }], [8, 'rush', 12, { a: -0.8, to: 0 }], [9, 'brute', 5, { a: 0.3, spread: 1.4 }], [11, 'packer', 4, { a: -0.2, spread: 1.5 }], [14, 'hauler', 2, { a: 0, spread: 1.2, gap: 6 }], [16, 'bomb', 2, { a: 0, spread: 1.6, gap: 9 }], [18, 'captain', 4, { a: 0.1, spread: 1 }], [20, 'rush', 12, { a: 0.7 }], [21, 'packer', 5, { a: 0, spread: 1.6 }], [23, 'bomb', 3, { a: 0, spread: 1.8, gap: 8 }], [24, 'glider', 3, { a: 0, spread: 1.7 }], [25, 'captain', 5, { a: -0.2, spread: 1.4 }], [27, 'ram', 3, { a: -0.2, spread: 1.4 }], [30, 'hauler', 3, { a: 0, spread: 1.6, gap: 5 }], [33, 'brute', 4, { a: 0, spread: 1.7 }], [34, 'bomb', 3, { a: 0, spread: 1.8, gap: 8 }], [35, 'captain', 5, { a: 0.2, spread: 1.4 }], [36, 'glider', 3, { a: 0, spread: 1.8 }], [37, 'ram', 3, { a: 0, spread: 1.8 }]] },
];

export function make(g) {
  const { w } = g, { tell } = w, q = V(), sizeOf = (e) => MENU.findIndex((list) => list.includes(e.kind)); let last = false, full = 0, least = 0, bare = 0, cough = 0;
  function show() {
    const r = w.rules, size = min(TOP, floor(full + (floor(full) < r.size && r.size - full < SLACK ? SLACK : 0))); r.throat = size; r.reach = size * 2.0;
    r.meter = { name: NAMES[size], value: size === TOP ? 1 : clamp(full - size), max: 1 };
    if (size > r.size) { w.shake = 1; w.stop = max(w.stop, 0.08); for (const e of w.foes) if (g.here(e) && !g.flies(e)) { e.wind = 0; e.panic = max(e.panic, 0.7); } }
    if (size !== r.size) tell('grow', { size, up: size > r.size, name: NAMES[size], fits: MENU[size], p: w.nose.tip.clone() }); if (size < r.size) w.stats.slips++; r.size = size;
  }
  const fits = (e) => !e.boss && sizeOf(e) <= w.rules.size && !(e.kind === 'digger' && e.s === 'under' && e.up < 0.3);
  return {
    open(act) { last = act === ACTS.length - 1; least = min(TOP - 1, LEAST[act] ?? 2); full = max(full, least); bare = 0; show(); },
    eats: fits, allow: () => ({ vacuum: cough <= 0 }),
    swallow(e) {
      const size = sizeOf(e); full = min(TOP + 1, full + FOOD[size]); w.belly.list.push(e.kind); if (w.belly.list.length > w.belly.max) w.belly.list.shift(); w.nose.gulps.push({ u: 1, kind: e.kind });
      if (e.kind === 'captain') { cough = COUGH; tell('cough', { p: w.nose.tip.clone(), seconds: COUGH }); w.shake = max(w.shake, 0.5); }
      if (size >= 3) { w.stats.feat++; w.stop = max(w.stop, 0.07); w.shake = max(w.shake, 0.6); } show(); return true;
    },
    hurt() { full = max(least, min(full, w.rules.size) - 1 + SLACK); show(); },
    close() { w.belly.ready = w.belly.list.length >= 3; }, // whoever still sits there may go home the usual way
    step(dt, input) {
      cough = max(0, cough - dt);
      if (!bare && w.foes.length) full = max(least, full - HUNGER * dt); show(); w.stats.peak = max(w.stats.peak, w.foes.reduce((s, e) => s + (e.pull > 0 && sizeOf(e) >= 3), 0));
      for (const e of w.foes) if (e.stop > CLOSE) e.stop = CLOSE; // nobody shoots from where he cannot be eaten one day
      if (input.suck && !cough) for (const e of w.foes) {
        if (!g.here(e) || fits(e) || e.pull || g.flies(e) || e.s === 'under') continue; q.copy(e.p).sub(w.nose.tip); const far = q.length();
        if (far < 24 && q.divideScalar(far).dot(w.nose.aim) > (last ? 0.95 : 0.86) && !(last && e.kind === 'ram')) { e.wind = 0; e.daze = max(e.daze, 0.15); e.torn = 0.15; }
      }
      const here = w.foes.filter((e) => g.here(e) && !e.leaving); bare = here.length && !here.some((e) => fits(e)) ? bare + dt : 0;
      if (bare > ALONE) { bare = 0; for (let i = 0; i < PLATE; i++) g.spawn('floater', { a: clamp((i - (PLATE - 1) / 2) * 0.11, -1, 1), d: 24 + i % 2 * 3, y: 11 }); tell('plate', { p: V(24, 11) }); }
    },
  };
}
