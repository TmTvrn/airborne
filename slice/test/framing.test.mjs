import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { CAMERA, FAR, HALF, REACH } from '../src/core/config.js';
import { frameCamera } from '../src/core/framing.js';
import { makeWorld } from '../src/sim/world.js';

for (const [width, height] of [[1024, 768], [1600, 900], [2560, 1080], [3840, 1080]]) {
  test(`playable cone and pointer at ${width}×${height}`, () => {
    const camera = new PerspectiveCamera(CAMERA.fov, 1, 0.5, 260);
    camera.position.set(...CAMERA.at);
    camera.lookAt(...CAMERA.to);
    camera.updateMatrixWorld();
    frameCamera(camera, width / height);
    function inFrame(p) {
      const q = p.clone().project(camera);
      assert.ok(Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.98 && Math.abs(q.z) < 1,
        `Out of frame at ${p.toArray()} → ${q.toArray()}`);
      return q;
    }
    for (let i = -20; i <= 20; i++) {
      const a = HALF * i / 20;
      for (const d of [10, REACH, FAR]) {
        for (const y of [0, 2, 12, 21]) inFrame(new Vector3(d * Math.cos(a), y, d * Math.sin(a)));
      }
      // Use the rendered coordinates for a real lock on the outer lanes.
      const w = makeWorld();
      w.start();
      const foe = w.spawn('runner', { a, d: REACH });

      for (let j = 0; j < 12; j++) w.step(1 / 30, inFrame(foe.p), camera, width, height);
      assert.equal(w.nose.locked, foe);
      inFrame(w.nose.base);
      inFrame(w.nose.bend);
      inFrame(w.nose.tip);
    }
  });
}
