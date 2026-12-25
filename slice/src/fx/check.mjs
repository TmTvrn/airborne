// node src/fx/check.mjs — exercise real event delivery, including frames skipped by look.cjs.
import assert from 'node:assert/strict';
import * as T from 'three';
import { CAMERA } from '../core/config.js';
import { makePilot, makeWorld } from '../sim/world.js';
import { makeFx } from './index.js';

const scene = new T.Scene(), fx = makeFx({ scene });
const camera = new T.PerspectiveCamera(CAMERA.fov, 16/9, .5, 260);
camera.position.set(...CAMERA.at);
camera.lookAt(...CAMERA.to);
camera.updateMatrixWorld();
const w = makeWorld({ seed: 1 }), pilot = makePilot(), input = { x: .3, y: 0 };
const peak = { triangles: 0, draws: 0 };
const seen = new Set(), dt = 1/60;
w.start();
const step = () => {
  for (const event of w.events.splice(0)) fx.on(event, w);
  fx.draw(w,dt);
  let triangles = 0, draws = 0;
  for (const m of scene.children) {
    if (!m.visible) continue;
    draws++;
    seen.add(m.name);
    const g = m.geometry;
    if (m.isInstancedMesh) {
      assert.ok(m.count > 0 && m.count <= m.instanceMatrix.count);
      const data = m.instanceMatrix.array;
      for (let i = 0; i < 16*m.count; i++) assert.ok(Number.isFinite(data[i]),m.name);
      triangles += (g.index?.count ?? g.attributes.position.count)*m.count/3;
    } else {
      assert.ok(g.drawRange.count <= g.index.count);
      triangles += g.drawRange.count/3;
    }
  }
  peak.triangles = Math.max(peak.triangles, triangles);
  peak.draws = Math.max(peak.draws, draws);
};
for (let i = 0; i < 180*60 && w.state === 'play'; i++) {
  pilot(w,input,camera,dt);
  w.step(dt,input,camera);
  step();
}
assert.equal(w.state, 'won');
assert.equal(seen.size, scene.children.length);
console.log('seed 1 peak FX geometry',peak);
w.start();
step();
assert.ok(scene.children.every(m=>!m.visible), 'restart must clear every emitter');
const e = w.spawn('glider',{ a:0 });
e.wind = .6;
step();
assert.ok(scene.getObjectByName('FX wind and warnings').visible);
w.foes.length = 0;
step();
assert.ok(!scene.getObjectByName('FX wind and warnings').visible);
