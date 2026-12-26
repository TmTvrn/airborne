import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { HALF } from '../src/core/config.js';
import { V, abs, atan2, hypot } from '../src/core/math.js';
import { twos } from '../src/sim/world.js';
import { LEVELS } from '../src/sim/levels.js';
import { makePlace } from '../src/place/index.js';

const scene = new T.Scene(), place = makePlace({ scene }), folk = scene.getObjectByName('Neighbours on foot');
const world = (id) => ({ state: 'play', t: 0, act: 0, hurt: 0, gust: 0, wind: { x: 0, z: 0 }, foes: [], passengers: [], nose: { tip: V(8, 6), charge: 0 }, level: LEVELS.find((l) => l.place === id) });
const at = new T.Matrix4(), feet = () => { const out = []; for (let i = 0; i < folk.count - 1; i++) { folk.getMatrixAt(i, at); if (at.elements[5]) out.push(V().setFromMatrixPosition(at)); } return out; }; // all but the vendor
const run = (w, seconds, look) => { for (let i = 0; i < seconds * 12; i++) { w.t += 1 / 12; place.tick(w, twos(w.t), 1 / 12); look?.(feet()); } };

test('Every place tells its story act by act, and nobody on foot ever comes where feet and warnings are', () => {
  for (const id of ['glade', 'lantern', 'storm', 'heart']) {
    const w = world(id); place.on({ type: 'start' }, w); let most = 0;
    for (let act = 0; act < 6; act++) {
      w.act = act; place.on({ type: 'act', act }, w); let here = 0;
      run(w, 26, (list) => { here = Math.max(here, list.length); for (const p of list) { assert.ok([p.x, p.y, p.z].every(Number.isFinite)); if (abs(atan2(p.z, p.x)) < HALF * 0.98) assert.ok(hypot(p.x, p.z) > 34, `${id} act ${act}: ${p.toArray().map(Math.round)}`); } });
      assert.ok(here > 0, `${id} act ${act}: somebody was there`); most = Math.max(most, here);
    }
    assert.ok(most >= 3, id);
  }
});
test('When it gets loud they run, and come back when it is over', () => {
  const w = world('heart'); place.on({ type: 'start' }, w); run(w, 6); assert.ok(feet().length > 0);
  w.foes = Array.from({ length: 8 }, () => ({ t: 1, s: 'in', p: V(40, 2, 0) })); run(w, 5); assert.equal(feet().length, 0);
  w.foes = []; run(w, 9); assert.ok(feet().length > 0);
});
test('Somebody sweeps up what your goop left behind', () => {
  const w = world('lantern'); place.on({ type: 'start' }, w); run(w, 30);
  place.on({ type: 'splash', p: V(44, 0.2, 5), r: 6, big: 0.8 }, w); const life = scene.userData.place.life; assert.equal(life.stains.length, 1);
  run(w, 60); assert.equal(life.stains.length, 0);
});
