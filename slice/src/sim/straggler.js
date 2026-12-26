// The golden one. It has nothing to do with the war, it only wanted the crumbs. It runs across the clearing, over the shoulder of everything
// that matters right now, and is gone after six seconds. It never hurts anybody. Breathing it in saves the crumbs from the goop.
//
// A foe of kind 'runner' with gold: true. Everyone is told as { type: 'gold', state: 'in' | 'caught' | 'away', foe, p, crumbs }.
import { clamp } from '../core/math.js';

const SPEED = 9.5, EDGE = 0.98, NEAR = 21; // units a second · where it comes in and leaves · how close it dares to come
export const LOOT = { vacuum: 6, other: 4 };

export function makeStraggler(g) {
  const { w } = g, { tell } = w, lane = (a) => NEAR + 24 * a * a;
  function gold(side = 1) {
    const a = side * EDGE, e = g.spawn('runner', { gold: true, leaving: true, a, d: lane(a) + 4, way: -side });
    if (e) tell('gold', { state: 'in', foe: e, p: e.p.clone(), crumbs: 0 });
  }
  function flee(e, go) {
    e.a += e.way * go * SPEED / e.d; e.d += clamp(lane(e.a) - e.d, -go * 7, go * 7);
    if (e.a * e.way < EDGE) return; e.dead = true; tell('gold', { state: 'away', foe: e, p: e.p.clone(), crumbs: 0 });
  }
  function caught(e, by) {
    const crumbs = LOOT[by] ?? LOOT.other; w.loot += crumbs; w.stats.golden++; g.bonus('gold', e); tell('gold', { state: 'caught', foe: e, p: e.p.clone(), crumbs });
  }
  Object.assign(g, { gold, flee, caught });
}
