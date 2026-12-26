// What a deed is worth. The chain is an appetite: variety and courage feed it, repetition bores it, waiting and height drain it, a hit ends it.
//
// world.chain  { n      0..50, what the screen counts. The score is multiplied by 1 + n / 10, at most by 5
//                t      1..0 until it falls one stage. On the lowest stage it ends
//                verb   the last one used        verbs  the last four different ones, newest last
//                stage  0..5, see STAGES         times  1..5, the multiplier                      count  everybody in a row, whatever they were worth }
// world.loot   crumbs picked up on the way, on top of what the score pays
import { crumbsOf } from './script.js';
import { KIND } from '../core/config.js';
import { clamp, max, min } from '../core/math.js';

export const POINTS = { runner: 50, floater: 60, captain: 90, glider: 120, brute: 260, packer: 260, hauler: 240, ram: 260, dragon: 240, roof: 260, digger: 160, piper: 220, netter: 220, airship: 40, tower: 40, kite: 40, double: 40, part: 400 };
export const CHAIN_TIME = 2.5; // seconds to find the next one
export const TOP = 50, STAGES = [5, 10, 20, 30, 40]; // from here on the multiplier reads 1.5, 2, 3, 4, 5
const VERB = { acid: 'acid', fall: 'acid', pepper: 'acid', fizz: 'acid', goop: 'goop', snipe: 'longshot', bomb: 'bomb', mishap: 'bomb', vacuum: 'vacuum', sneeze: 'vacuum', return: 'return' };
const NEWS = [1, 2, 3.5]; // links for a verb that was last used one, two or more verbs ago
const NERVE = 18, BRAVE = 1.5; // closer than this everything is worth so much more, in links and in points
const LEAK = 0.21; // links a second at ten, four times that at twenty: the top can be reached, not lived on
/** Brave or clever things. `links` for the chain, `points` before the multiplier. Everyone is told as { type: 'bonus', id, p, foe, points }. */
export const BONUS = {
  nick: { links: 2.5, points: 250 }, // somebody whose blow was more than 80 percent on its way
  close: { links: 2, points: 200 }, // a shot swatted in front of the nose
  bomb: { links: 4, points: 500 }, // the same with a bomb
  intercept: { links: 2.5, points: 300 }, // a carrier shot down before it could deliver
  over: { links: 2, points: 200 }, // a ball held until it trembled, with three or more under it
  mouthful: { links: 2, points: 300 }, // five in one breath, and the tank is full again
  gold: { links: 4, points: 400 }, // the golden one did not get away
};

export function makeChain(g) {
  const { w } = g, { tell } = w; let bored = 0, recent = [];
  const stageOf = (n) => STAGES.filter((from) => n >= from).length;
  function set(heat) {
    const c = w.chain; c.heat = clamp(heat, 0, TOP); c.n = Math.ceil(c.heat - 1e-6); c.stage = stageOf(c.n); c.times = min(5, 1 + c.n / 10);
    w.stats.bestChain = max(w.stats.bestChain, c.n);
  }
  const pay = (points) => { const got = Math.round(points * w.chain.times); w.score += got; w.crumbs = g.crumbs(); return got; };

  /** One for somebody dealt with. The tenth in a row by the same verb is hardly news, a verb nobody expected is. */
  function score(foe, by) {
    const verb = VERB[by]; if (!verb || w.state !== 'play') return;
    const c = w.chain, key = w.rules.byKind ? foe.kind : verb, ago = recent.length - 1 - recent.lastIndexOf(key); let links = 1; // with a single verb it is the menu that has to vary
    if (key === recent.at(-1)) links = 1 / ++bored;
    else { bored = 1; if (recent.length) links = NEWS[min(NEWS.length, ago) - 1]; recent = [...recent.filter((v) => v !== key), key].slice(-4); }
    c.verbs = [...c.verbs.filter((v) => v !== verb), verb].slice(-4);
    const brave = !foe.boss && (foe.d ?? 99) < NERVE ? BRAVE : 1; links *= brave;
    if (KIND[foe.kind]?.boss) links *= 0.6; // there is always more of a boss to hit
    if (verb === 'return' && c.verb !== verb) links += 1.5;
    c.verb = verb; c.t = 1; c.count++; set(c.heat + links); w.stats.verbs[verb]++; w.stats.inARow = max(w.stats.inARow, c.count);
    const points = pay((POINTS[foe.kind] ?? 100) * brave);
    tell('chain', { n: c.n, verb, points, stage: c.stage, times: c.times, foe, p: foe.p.clone() });
  }
  function bonus(id, foe, p = foe.p) {
    if (w.state !== 'play') return;
    const c = w.chain; c.t = 1; set(c.heat + BONUS[id].links); w.stats.bonus[id]++;
    tell('bonus', { id, foe, p: p.clone(), points: pay(BONUS[id].points) });
  }
  function endChain() { Object.assign(w.chain, { n: 0, t: 0, verb: null, verbs: [], heat: 0, stage: 0, times: 1, count: 0 }); bored = 0; recent = []; }
  function cool(dt) {
    const c = w.chain; if (!(c.t > 0) || w.state !== 'play') return;
    if (c.stage === 5) w.stats.topTime += dt;
    if (w.passengers.length) return; // a Return holds its breath as long as it bounces
    set(c.heat - LEAK * (c.heat / 10) ** 2 * dt);
    if ((c.t -= dt / CHAIN_TIME) > 0) return;
    if (c.stage < 2) { endChain(); return; }
    set(STAGES[c.stage - 2]); c.t = 1; tell('chainDrop', { n: c.n, stage: c.stage });
  }
  g.crumbs = () => crumbsOf(w.score) + w.loot;
  Object.assign(g, { score, bonus, endChain, cool });
}
export const freshChain = () => ({ n: 0, t: 0, verb: null, verbs: [], heat: 0, stage: 0, times: 1, count: 0 });
