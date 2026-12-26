import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { KIND } from '../src/core/config.js';
import { V } from '../src/core/math.js';
import { ACTORS, makeActor } from '../src/actors/index.js';
import { follow, HOME, remember } from '../src/actors/farewell.js';
import { makeTroupe } from '../src/actors/troupe.js';

const foe = (kind, more = {}) => ({ id: 1, kind, p: V(24, 2, 3), v: V(), old: V(), a: 0.12, d: 24.2, yaw: -0.12, y: 2, s: 'in', wind: 0, flash: 0, pull: 0, up: 1, roof: kind === 'roof' ? 1 : 0, timer: 0, t: 1, seed: 2, ...more });
const world = (foes) => ({ t: 1, foes, shots: [], throws: [], passengers: [], nose: { tip: V(8, 6) } });
const moods = [{}, { s: 'tell', wind: 0.9 }, { flash: 1 }, { pull: 0.5 }, { s: 'flip', up: 1 }, { s: 'under', up: 0 }, { s: 'play', playing: true }, { roof: 0.4, torn: 0.1 }, { daze: 1 }, { s: 'whistle', whistle: 0.7 }, { away: 1, fist: 1, daze: 0.4 }, { v: V(-5, 0, 0) }];

test('the new team players are one light draw each and keep their joints in every mood', () => {
  for (const kind of ['roof', 'digger', 'piper', 'netter']) {
    const a = makeActor({ kind }), meshes = [];
    a.root.traverse((o) => o.isMesh && meshes.push(o));
    assert.equal(meshes.length, 1);
    const { index, drawRange } = meshes[0].geometry; // two skins in one index, only one of them is drawn at a time
    assert.ok(drawRange.count / 3 < 25000, kind); assert.ok(index.count - drawRange.count < drawRange.count, `${kind} has a thriftier skin for shadows`);
    for (const mood of moods) for (const time of [0, 1.7, 4.2, 5.5]) {
      const e = foe(kind, mood);
      a.pose(e, time);
      a.tick(1 / 30, e);
      a.root.updateMatrixWorld(true);
      a.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${kind} ${o.name}`));
    }
    a.dispose();
  }
});

test('a kind nobody has sewn yet still gets a body, with a ball for every part', () => {
  const a = makeActor({ kind: 'surprise' }), at = V(30, 9, -4);
  const e = foe('surprise', { boss: true, parts: [{ id: 'x', p: at, r: 2, open: 1, dead: false }, { id: 'y', p: V(1, 1, 1), r: 1, open: 0, dead: true }] });
  a.root.position.copy(e.p);
  a.root.rotation.y = 0.7;
  a.pose(e, 1);
  a.root.updateMatrixWorld(true);
  const near = a.root.children.filter((o) => o.visible && o.getWorldPosition(V()).distanceTo(at) < 1e-6);
  assert.equal(near.length, 1);
  a.dispose();
});

test('everybody is on the way home and out of sight in time, whatever hit them', () => {
  for (const by of ['goop', 'acid', 'snipe', 'return', 'bomb', 'fall', 'fizz']) for (const kind of Object.keys(KIND)) for (const y of [2, 12]) {
    const f = remember(foe(kind, { p: V(24, y, 3) }), by), root = new T.Object3D();
    let age = 0, stamped = false;
    while (follow(f, 1 / 60, root, 1.45)) {
      age += 1 / 60;
      stamped ||= f.ghost.fist > 0.5;
      assert.ok(root.matrix.elements.every(Number.isFinite) && root.position.y > 0);
      assert.ok(Math.hypot(root.position.x, root.position.z) > 23, 'never comes closer');
    }
    assert.ok(age <= HOME && HOME < 2.3 && stamped, kind);
    assert.ok(root.scale.x < 0.4, 'shrinks away instead of blinking out');
  }
});

test('farewells are capped, bodies go back to the wardrobe, a restart clears the stage', () => {
  const scene = new T.Scene(), troupe = makeTroupe({ scene });
  const crowd = Array.from({ length: 30 }, (_, i) => foe(i % 3 ? 'runner' : 'brute', { id: i + 1 }));
  const w = world(crowd);
  troupe.draw(w, 1, 1 / 60);
  assert.equal(scene.children.length, 30);
  for (const e of crowd) { e.dead = true; troupe.on({ type: 'gone', foe: e, by: 'goop' }); }
  troupe.draw(w, 1, 1 / 60);
  assert.ok(troupe.home.length > 6 && troupe.home.length <= 12);
  w.foes = [foe('runner', { id: 99 })];
  const before = troupe.home[0].body;
  for (let i = 0; i < 140; i++) troupe.draw(w, 1, 1 / 60);
  assert.equal(troupe.home.length, 0);
  assert.equal(scene.children.length, 1);
  assert.equal(before.paints[0].m.color.getHexString(), 'ffffff', 'the dull color washes out');
  troupe.on({ type: 'start' });
  assert.equal(scene.children.length, 0);
});

test('passengers ride in the ball, then bounce on their own', () => {
  const scene = new T.Scene(), troupe = makeTroupe({ scene }), w = world([]);
  w.shots = [{ p: V(20, 9, 0), v: V(), r: 2.8, big: 1, t: 0, riders: ['floater', 'captain', 'digger'] }];
  troupe.draw(w, 1, 1 / 60);
  assert.equal(scene.children.length, 3);
  w.shots = [];
  w.passengers = [{ id: 4, kind: 'captain', p: V(25, 3, 0), v: V(), t: 0.3, spin: 7 }];
  troupe.draw(w, 1, 1 / 60);
  assert.equal(scene.children.length, 1);
  assert.ok(Object.keys(ACTORS).length >= 13);
});
