// The one sentence about an evening: only what happened, and the most memorable part of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHighlight } from '../src/app/highlight.js';
import { BONUS } from '../src/sim/chain.js';

const world = (more = {}) => ({ t: 10, health: 6, returnHits: 0, chain: { count: 0 }, ...more }), gone = (by, kind = 'runner') => ({ type: 'gone', by, foe: { kind } });

test('an evening without anything to tell says nothing', () => {
  const h = makeHighlight(), w = world(); h.on(gone('acid'), w); h.on({ type: 'chain', n: 3 }, world({ chain: { count: 3 } })); h.watch(w, 1);
  assert.equal(h.best, null);
});
test('the bigger story wins, whichever came first', () => {
  const h = makeHighlight(); h.on({ type: 'bonus', id: 'nick', foe: { kind: 'glider' } }, world());
  assert.match(h.best.text, /the Glider/);
  h.on(gone('return'), world({ t: 20, returnHits: 24 })); assert.match(h.best.text, /24/); assert.equal(h.best.t, 20);
  h.on({ type: 'bonus', id: 'close', foe: null }, world({ t: 30 })); assert.match(h.best.text, /24/);
});
test('one ball of goop is one ball of goop', () => {
  const h = makeHighlight(); for (let i = 0; i < 4; i++) h.on(gone('goop'), world({ t: 5 })); h.on(gone('goop'), world({ t: 9 })); assert.equal(h.best, null);
  for (let i = 0; i < 6; i++) h.on(gone('goop'), world({ t: 9.1 })); assert.match(h.best.text, /7 of them/);
});
test('a single heart has to be carried for a while', () => {
  const h = makeHighlight(), w = world({ health: 1 }); for (let i = 0; i < 20; i++) h.watch(w, 0.5); assert.equal(h.best, null); for (let i = 0; i < 20; i++) h.watch(w, 0.5); assert.match(h.best.text, /20 seconds/);
});
test('every brave deed of the rules can be talked about', () => {
  for (const id of Object.keys(BONUS)) { const h = makeHighlight(); h.on(id === 'gold' ? { type: 'gold', state: 'caught' } : { type: 'bonus', id, foe: { kind: 'kite' } }, world()); assert.ok(h.best, id); assert.doesNotMatch(h.best.text, /the The|undefined/); }
});
