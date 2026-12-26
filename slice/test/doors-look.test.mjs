import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { CAMERA } from '../src/core/config.js';
import { DOORS } from '../src/sim/doors.js';
import { makeWorld } from '../src/sim/world.js';
import { makePilot } from '../src/sim/pilot.js';
import { makeFx } from '../src/fx/index.js';
import { makePlace } from '../src/place/index.js';

const camera = new T.PerspectiveCamera(CAMERA.fov, 16 / 9, 0.5, 260); camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld();
const scene = new T.Scene(), fx = makeFx({ scene }), place = makePlace({ scene });
const OWN = { appetite: ['FX rings on the floor'], bless: ['FX pepper'], boing: ['FX rings on the floor', 'FX glints'], cake: ['FX birthday cake', 'FX round cloth'], dark: ['FX glints'], fuse: ['FX their own bombs'], snow: ['FX snowballs'], tennis: ['Court'] };
test('Every side door shows its own things, everything it draws has a place, and it takes them away again', () => {
  for (const door of DOORS) {
    const w = makeWorld({ level: door.id, seed: 3 }), pilot = makePilot({ skill: 'human' }), seen = new Set(), input = { x: 0, y: 0 }; w.start();
    for (let i = 0; i < 120 * 30 && w.state === 'play' && (i < 600 || seen.size < OWN[door.twist].length); i++) {
      pilot(w, input, camera, 1 / 30); w.step(1 / 30, input, camera); for (const e of w.events) { fx.on(e, w); place.on(e, w); } w.events.length = 0; if (i % 2) continue;
      place.tick(w, w.t, 1 / 15); fx.draw(w, 1 / 15);
      for (const o of scene.children) if (o.visible && (o.count ?? 1) > 0) { if (OWN[door.twist].includes(o.name)) seen.add(o.name); if (o.isInstancedMesh && o.name.startsWith('FX')) assert.ok(Number.isFinite(o.instanceMatrix.array[12]), `${door.id}: ${o.name}`); }
    }
    assert.deepEqual([...seen].sort(), [...OWN[door.twist]].sort(), door.id);
    assert.ok(fx.light > 0.3 && fx.light < 1.7, door.id);
  }
  const w = makeWorld({ level: 'roofs', seed: 1 }); place.tick(w, 0, 1 / 60); fx.draw(w, 1 / 60);
  for (const name of Object.values(OWN).flat()) { const o = scene.getObjectByName(name); assert.ok(!o || !o.visible || o.count === 0, name); }
});
