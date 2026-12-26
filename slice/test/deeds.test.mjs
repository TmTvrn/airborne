// Trophies and the numbers behind them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEEDS, earned, progress, steam } from '../src/app/deeds.js';
import { count, favorite, mendTally, nemesis } from '../src/app/tally.js';
import { award, fresh, mend } from '../src/app/campaign.js';
import { DOORS } from '../src/sim/doors.js';
import { LEVELS } from '../src/sim/levels.js';
import { SNACKS } from '../src/sim/kit.js';
import { makeWorld } from '../src/sim/world.js';

const moment = (state = fresh(), more = {}) => ({ state, tally: state.tally, evening: '', streak: new Set(), ...more });
const stats = (more = {}) => ({ ...makeWorld().stats, ...more });

test('twenty-four trophies with names, lines and Steam names of their own', () => {
  assert.equal(DEEDS.length, 24);
  for (const key of ['id', 'name', 'line']) assert.equal(new Set(DEEDS.map((d) => d[key])).size, 24, key);
  for (const d of DEEDS) { assert.match(steam(d.id), /^DEED_[A-Z]+$/); assert.ok(!!d.when !== !!d.count, d.id); assert.ok(d.name.length <= 24 && d.line.length <= 60, d.id); }
});
test('a first start has earned nothing', () => assert.deepEqual(earned(moment()), []));
test('every trophy can be earned, and only once', () => {
  const levels = Object.fromEntries([...LEVELS, ...DOORS].map((l) => [l.id, { leaves: [true, true, true], best: 1, crown: true }]));
  let state = mend({ levels, owned: SNACKS.map((s) => s.id) });
  const much = Object.fromEntries(Object.keys(state.tally).filter((k) => typeof state.tally[k] === 'number').map((k) => [k, 999]));
  state = { ...state, tally: { ...state.tally, ...much } };
  const all = moment(state, { daily: true, evening: 'lost', practice: true, streak: new Set(['acid', 'goop', 'vacuum', 'longshot', 'return']) });
  assert.deepEqual(earned(all).sort(), DEEDS.map((d) => d.id).sort());
  state = award(state, earned(all));
  assert.deepEqual(earned({ ...all, state }), []);
  assert.deepEqual(mend(JSON.parse(JSON.stringify(state))).deeds, state.deeds);
});
test('progress is shown as far as it goes and never beyond', () => {
  const d = DEEDS.find((x) => x.id === 'buffet'), state = fresh();
  assert.deepEqual(progress(d, moment(state)), { u: 0, text: '0 of 500' });
  assert.equal(progress(d, moment({ ...state, tally: { ...state.tally, eaten: 9000 } })).text, '500 of 500');
});
test('an evening is counted once, and a checkpoint does not count it again', () => {
  const won = count(mendTally(), { stats: stats({ eaten: 20, hits: 0, bestChain: 30, verbs: { acid: 9 } }), state: 'won', score: 500, health: 1, blame: { Glider: 2 } });
  assert.equal(won.runs, 1); assert.equal(won.wins, 1); assert.equal(won.eaten, 20); assert.equal(won.untouched, 1); assert.equal(won.whiskers, 1); assert.equal(won.fasts, 0);
  const again = count(won, { stats: stats({ eaten: 26, hits: 3, bestChain: 12, verbs: { acid: 10 } }), since: stats({ eaten: 20, verbs: { acid: 9 } }), state: 'lost', blame: { Glider: 1, Brute: 1 } });
  assert.equal(again.eaten, 26); assert.equal(again.losses, 1); assert.equal(again.bestChain, 30); assert.equal(again.verbs.acid, 10);
  assert.equal(nemesis(again), 'Glider'); assert.equal(favorite(again), 'acid'); assert.equal(favorite(mendTally()), null);
});
test('a broken tally becomes a whole one', () => {
  const t = mendTally({ eaten: 'many', hits: -4, time: 60, verbs: [], blame: { Brute: 3, Ghost: NaN } });
  assert.equal(t.eaten, 0); assert.equal(t.hits, 0); assert.equal(t.time, 60); assert.deepEqual(t.blame, { Brute: 3 }); assert.equal(t.verbs.acid, 0);
});
