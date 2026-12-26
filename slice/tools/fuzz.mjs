// Short worlds with nonsense for a player: random levels, difficulties, snacks, checkpoints, gifts and buttons. Nothing may break.
//   node tools/fuzz.mjs [--worlds 500] [--first 1] [--seconds 40]
// test/fuzz.test.mjs plays a few of them every time.
import { MOST } from '../src/core/config.js';
import { makeRandom } from '../src/core/math.js';
import { DOORS } from '../src/sim/doors.js';
import { GIFTS } from '../src/sim/gift.js';
import { SNACKS } from '../src/sim/kit.js';
import { LEVELS, MODES } from '../src/sim/levels.js';
import { makeWorld } from '../src/sim/world.js';
import { cameraFor } from './stage.mjs';

const PLACES = [...LEVELS, ...DOORS], camera = cameraFor(), LIMITS = { foes: MOST, shots: 400, throws: 120, splats: 25, passengers: 80, due: 120, lanes: 4 };
const MANNERS = ['restless', 'holding', 'mashing', 'idle', 'corner']; // what kind of nonsense

/** Every number anywhere in the world. Goes through objects once, and never into functions. */
function broken(x, path = 'w', seen = new Set()) {
  if (typeof x === 'number') return Number.isNaN(x) ? path : null;
  if (!x || typeof x !== 'object' || seen.has(x)) return null; seen.add(x);
  for (const k in x) { const bad = k === 'level' ? null : broken(x[k], `${path}.${k}`, seen); if (bad) return bad; } return null;
}

/** One world. Gives { how, state, t } or throws with everything needed to play it again. */
export function fuzz(seed, seconds = 40) {
  const rnd = makeRandom(seed * 7919), one = (list) => list[Math.floor(rnd(list.length * 0.9999))], level = one(PLACES), endless = rnd() < 0.25, manner = one(MANNERS);
  const how = { seed, level: level.id, mode: one(Object.keys(MODES)), kit: SNACKS.map((s) => s.id).filter(() => rnd() < 0.25), endless, from: Math.floor(endless ? rnd(45) : rnd(level.acts.length * 0.9999)), defeats: Math.floor(rnd(4)), gift: rnd() < 0.3 ? one(Object.keys(GIFTS)) : null };
  const fail = (what) => { throw new Error(`${what} · ${manner} · ${JSON.stringify(how)}`); };
  try {
    const w = makeWorld(how), input = { x: 0, y: 0 }; w.start(); if (rnd() < 0.7) w.maxHealth = w.health = 999; // most of them live long enough to see something
    let next = 0;
    for (let i = 0; w.t < seconds && w.state === 'play' && i < seconds * 90; i++) {
      if ((next -= 1) <= 0) {
        next = manner === 'mashing' ? rnd(1, 6) : manner === 'holding' ? rnd(60, 240) : rnd(5, 70); const edge = manner === 'corner';
        Object.assign(input, { x: edge ? one([-1, 1]) : rnd(-1, 1), y: edge ? one([-1, 1]) : rnd(-1, 1) }); for (const b of ['acid', 'goop', 'suck', 'focus']) input[b] = manner !== 'idle' && rnd() < 0.4;
      }
      w.step(one([1 / 60, 1 / 60, 1 / 30, 1 / 144]), input, camera); if (w.offer && rnd() < 0.05) w.pick(rnd() < 0.8 ? one(w.offer) : 'nonsense');
      for (const k in LIMITS) if (w[k].length > LIMITS[k]) fail(`${w[k].length} ${k}`);
      if (w.belly.list.length > w.belly.max) fail('a belly beyond its limit');
      if (i % 45 === 0) { const bad = broken(w); if (bad) fail(`${bad} is not a number`); } w.events.length = 0;
    }
    if (w.t < 0.5) fail('the clock stands still'); return { how, manner, state: w.state, t: w.t };
  } catch (e) { if (!e.message.includes('"seed"')) e.message += ` · ${manner} · ${JSON.stringify(how)}`; throw e; }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), value = (name, or) => Number(args.includes(name) ? args[args.indexOf(name) + 1] : or), first = value('--first', 1), ends = {}; let bad = 0;
  for (let s = first; s < first + value('--worlds', 500); s++) try { const r = fuzz(s, value('--seconds', 40)); ends[r.state] = (ends[r.state] ?? 0) + 1; } catch (e) { bad++; console.log(s, e.message.slice(0, 400), e.stack.split('\n').find((l) => l.includes('/sim/'))?.trim() ?? ''); }
  console.log(`${JSON.stringify(ends)} · broken ${bad}`); if (bad) process.exitCode = 1;
}
