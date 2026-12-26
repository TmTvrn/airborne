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
      const whole = (g.index ?? g.attributes.position).count, { count } = g.drawRange;
      assert.ok(count === Infinity || count <= whole,m.name);
      triangles += Math.min(count,whole)/3;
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
// The first level has no nets, no clods. Everything the kit can draw must still come up once.
w.throws.push({ p:new T.Vector3(20,8,0), v:new T.Vector3(), t:.2, net:true, r:2.4 }, { p:new T.Vector3(22,8,0), v:new T.Vector3(), t:.2, dirt:true, r:1.9 }, { p:new T.Vector3(24,8,0), v:new T.Vector3(), t:.2, r:1.1 });
step();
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

// Exercise charge, cancellation, a far hit and a restart mid-burst in isolation.
const wind = scene.getObjectByName('FX wind and warnings');
w.nose.focus = 1;
step();
assert.ok(wind.visible);
w.nose.focus = 0;
step();
assert.ok(!wind.visible);
const shot = { type:'snipe', from:w.nose.tip, p:new T.Vector3(86,10,0), foe:e, far:true };
fx.on(shot);
step();
assert.ok(wind.visible);
for (let i = 0; i < 14; i++) step();
assert.ok(!wind.visible);
fx.on({ type:'land', foe:{kind:'ram'}, p:new T.Vector3(34,0,0) });
fx.on(shot);
step();
assert.equal(scene.getObjectByName('FX wool').count,32);
assert.ok(wind.visible);
w.start();
step();
assert.ok(scene.children.every(m=>!m.visible));

// Maximal overlap must fit the shared impact buffer, even with skipped frames.
const blast = scene.getObjectByName('FX impacts');
for (let i = 0; i < 40; i++) fx.on({type:'boom',p:shot.p});
step();
assert.ok(blast.visible);
for (const attr of Object.values(blast.geometry.attributes)) {
  assert.ok(attr.array.every(Number.isFinite));
}
fx.draw(w,.6);
step();
assert.ok(!blast.visible);
for (const type of ['gone','hit','splash','swat','snip']) {
  fx.on({type,p:shot.p,foe:e,big:1});
  step();
  assert.ok(blast.visible,type);
  w.start();
  step();
  assert.ok(!blast.visible);
}
