import test from 'node:test';
import assert from 'node:assert/strict';
import { KIND } from '../src/core/config.js';
import { makeActor, warmCast } from '../src/actors/index.js';

test('The title prepares shared paint and geometry without sharing live bones', () => {
  warmCast();
  for (const kind of Object.keys(KIND)) {
    const a = makeActor({kind}), b = makeActor({kind});
    const skin = actor => actor.root.getObjectByProperty('isSkinnedMesh', true);
    const first = skin(a), next = skin(b);
    assert.equal(first.geometry, next.geometry, kind);
    assert.equal(first.material.map, next.material.map, kind);
    assert.notEqual(first.skeleton, next.skeleton, kind);
    a.dispose(); b.dispose();
  }
});
