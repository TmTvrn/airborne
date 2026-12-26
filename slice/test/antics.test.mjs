import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTORS, makeActor } from '../src/actors/index.js';
import { KINDS, idle, makeAntics } from '../src/actors/antics.js';
import { KIND } from '../src/core/config.js';
import { V } from '../src/core/math.js';

const foe = (kind, more) => ({ id: 1, kind, p: V(30, 2, 0), v: V(), a: 0, d: 30, y: 2, yaw: 0, s: kind === 'glider' ? 'warn' : 'in', wind: 0, flash: 0, pull: 0, panic: 0, daze: 0, up: 1, roof: 1, timer: 1, t: 5, seed: 2, sail: kind === 'floater', crew: true, ...more });
const world = (foes, more) => ({ t: 1, state: 'play', health: 6, maxHealth: 6, foes, ...more });

test('everybody but the bosses has two gags, a dance and a face for a lost friend, and all of them move real bones', () => {
  assert.deepEqual([...KINDS].sort(), Object.keys(ACTORS).filter((k) => !KIND[k].boss && !['airship', 'tower', 'kite', 'double'].includes(k)).sort());
  for (const kind of KINDS) {
    const body = makeActor({ kind }), seen = new Set(), pose = (t) => { body.root.position.set(0, 0, 0); body.root.rotation.set(0, 0, 0); body.pose(e, t); };
    const e = foe(kind), print = () => JSON.stringify(Object.values(body.parts).concat(body.root).map((b) => [...b.position.toArray(), ...b.rotation.toArray().slice(0, 3), ...b.scale.toArray()].map((x) => +x.toFixed(4))));
    for (const [w, gulp] of [[world([e])], [world([e], { health: 1 })], [world([e]), true]]) {
      const antics = makeAntics();
      for (let t = 0; t < 26; t += 1 / 12) {
        if (gulp && Math.abs(t - 0.5) < 0.04) antics.on({ type: 'gulp', foe: foe('runner') });
        antics.plan(w, t); pose(t); const before = print(); antics.play(e, body, t);
        const m = antics.now.get(1); if (m.what && before !== print()) seen.add(m.what === 'gag' ? 'gag' + m.move : m.what);
        for (const b of Object.values(body.parts)) assert.ok(b.rotation.toArray().slice(0, 3).every(Number.isFinite), `${kind} ${b.name}`);
      }
    }
    assert.equal(seen.size, 4, `${kind}: ${[...seen].map((s) => s.slice(0, 12))}`); body.dispose();
  }
});
test('nobody is silly while they are dangerous, close or in trouble', () => {
  assert.ok(idle(foe('brute')));
  for (const more of [{ s: 'tell', wind: 0.1 }, { wind: 0.2 }, { d: 12 }, { panic: 1 }, { pull: 0.2 }, { s: 'whistle' }, { s: 'fall' }, { boss: true }]) assert.ok(!idle(foe('brute', more)), JSON.stringify(more));
  const e = foe('runner'), antics = makeAntics(), body = { root: { position: V(), rotation: V() }, parts: null };
  for (let t = 0; t < 9 && !antics.now.get(1)?.what; t += 0.1) antics.plan(world([e]), t);
  assert.ok(antics.now.get(1).what); e.s = 'tell'; e.wind = 0.01; antics.play(e, body, 9); assert.equal(antics.now.get(1).what, null, 'it stops in the same picture');
});
