// node --test src/actors/small/verify.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeActor } from '../index.js';
import { makeWorld } from '../../sim/world.js';

test('snip releases stems in sequence, vacuum release never reopens them', () => {
  const foe = makeWorld().spawn('floater', {y:10});
  const actor = makeActor({kind:foe.kind});
  const seed = i => actor.root.getObjectByName('seed'+i).scale.x;
  const step = changes => actor.pose(Object.assign(foe, changes), 2);
  step({});
  assert.equal(seed(0),1);
  step({sail:false,s:'fall',vy:-10});
  assert.ok(seed(0) < seed(3));
  step({s:'in',pull:.3});
  step({s:'fall',kind:'runner',pull:0,vy:0});
  for(let i=0;i<5;i++) assert.ok(seed(i)<.001);
  step({s:'in',y:2});
  assert.equal(actor.root.getObjectByName('pack').scale.x,1);
  actor.dispose();
});

test('one shared sheet, two shared cuts per kind, independent poses', () => {
  const world=makeWorld();
  let sheet;
  for(const kind of ['captain','runner','glider','floater']) {
    const foe=world.spawn(kind);
    const a=makeActor({kind}), b=makeActor({kind});
    sheet ??= a.root.material.map;
    assert.equal(b.root.material.map,sheet);
    assert.notEqual(a.root.skeleton,b.root.skeleton);
    for(const d of [10,54]) {
      foe.d=d;
      for(const s of ['in','aim','tell','fall','dive']) {
        Object.assign(foe,{s,wind:.8,flash:.3});
        a.pose(foe,2); b.pose(foe,2);
        assert.equal(a.root.geometry,b.root.geometry);
        assert.ok(a.root.geometry.index.count/3 <= (d===10?4000:1000));
        a.tick(1/30,foe);
        a.pose(foe,2);
        for(const [i,bone] of a.root.skeleton.bones.entries()) {
          bone.updateMatrix();
          assert.ok(bone.matrix.elements.every(Number.isFinite));
          const other=b.root.skeleton.bones[i];
          other.updateMatrix();
          assert.ok(bone.matrix.equals(other.matrix));
        }
      }
    }
    a.dispose(); b.dispose();
  }
});

test('glider flaps on approach and tucks for impact', () => {
  const a=makeActor({kind:'glider'}), e=makeWorld().spawn('glider');
  e.s='dive';
  const wing=a.root.getObjectByName('wing1');
  function span(d) {
    e.d=d;
    const poses=Array.from({length:12},(_,i)=>{
      a.pose(e,i/12);
      return wing.rotation.x;
    });
    return Math.max(...poses)-Math.min(...poses);
  }
  assert.ok(span(54)>.7);
  assert.ok(span(4)<.16);
  a.dispose();
});
