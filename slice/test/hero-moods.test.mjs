import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMoods } from '../src/hero/moods.js';

const world = (o = {}) => ({ t: 1, state: 'play', hurt: 0, plug: 0, foes: [], throws: [], belly: { list: [], max: 6, ready: false }, nose: { charge: 0, suck: 0, focus: 0, spray: false }, ...o });
const run = (m, w, s) => { for (let i = 0; i < s * 60; i++) { w.t += 1 / 60; m.tick(1 / 60, w); } return m.now; };

test('a big gulp is regretted, but never while there is work to do', () => {
  const m = makeMoods(), w = world({ foes: [{ t: 1 }] });
  m.on({ type: 'gulp', foe: { kind: 'captain' } }, w);
  assert.ok(run(m, w, 0.5).guilt > 0.9);
  assert.ok(run(m, w, 1.5).guilt < 0.01);
  m.on({ type: 'gulp', foe: { kind: 'captain' } }, w);
  run(m, w, 0.5);
  w.nose.charge = 0.4;
  assert.ok(run(m, w, 0.4).guilt < 0.1, 'the head is back on the target at once');
});

test('only a chain makes it proud, a hit ends that', () => {
  const m = makeMoods(), w = world();
  for (let n = 1; n < 8; n++) m.on({ type: 'chain', n }, w);
  assert.equal(run(m, w, 0.3).pride, 0);
  m.on({ type: 'chain', n: 8 }, w);
  assert.ok(run(m, w, 0.4).pride > 0.9);
  m.on({ type: 'ouch' }, w);
  assert.equal(run(m, w, 0.1).pride, 0);
});

test('it nods off only when nobody is around and wakes at a touch', () => {
  const m = makeMoods(), w = world({ foes: [{ t: 1 }] });
  assert.equal(run(m, w, 8).doze, 0);
  w.foes.length = 0;
  assert.ok(run(m, w, 6).doze > 0.9);
  w.nose.spray = true;
  assert.ok(run(m, w, 0.4).doze < 0.05);
});
