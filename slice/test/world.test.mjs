import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeWorld, makePilot } from '../src/sim/world.js';
import { CAMERA, HEALTH, KIND, MOST } from '../src/core/config.js';
const camera = new T.PerspectiveCamera(CAMERA.fov, 16 / 9, 0.5, 260); camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld();
const none = () => ({ x: 0, y: 0, acid: false, goop: false, suck: false });
function run(seed, seconds, pilot = makePilot()) {
  const w = makeWorld({ seed }), input = none(), seen = {}; w.start();
  for (let i = 0; i < seconds * 60 && w.state === 'play'; i++) {
    pilot?.(w, input, camera, 1 / 60); w.step(1 / 60, input, camera);
    for (const e of w.events.splice(0)) { const k = e.type === 'ouch' ? 'ouch-' + (e.by.kind ?? (e.by.bomb ? 'bomb' : 'throw')) : e.type; seen[k] = (seen[k] ?? 0) + 1; }
    assert.ok(w.foes.length <= MOST); for (const e of w.foes) assert.ok(Number.isFinite(e.p.x + e.p.y + e.p.z + e.v.x), `${e.kind} lost its place`);
  }
  return { w, seen };
}
test('the pilot can finish a run', () => {
  const runs = [1, 2, 3, 4, 5, 6].map((s) => run(s, 400)); for (const { w, seen } of runs) console.log(w.state, 'act', w.act + 1, Math.round(w.t) + 's', 'health', w.health, JSON.stringify(w.stats), JSON.stringify(seen));
  assert.ok(runs.filter(({ w }) => w.state === 'won').length >= 2);
});
test('the same seed gives the same run', () => { const a = run(7, 60).w, b = run(7, 60).w; assert.equal(a.health, b.health); assert.deepEqual(a.stats, b.stats); assert.deepEqual(a.foes.map((e) => e.p.x), b.foes.map((e) => e.p.x)); });
test('doing nothing loses', () => { const { w } = run(3, 200, null); assert.equal(w.state, 'lost'); assert.equal(w.stats.hits, HEALTH); });
test('the nose swallows whoever is close, and lets go again', () => {
  const w = makeWorld({ acts: [{ name: 'x', list: [[999, 'rush', 1]] }] }), input = { ...none(), suck: true }; w.start(); w.actT = -999;
  const e = w.spawn('runner', { a: 0, d: 18 }), at = e.p.clone().project(camera); Object.assign(input, { x: at.x, y: at.y });
  for (let i = 0; i < 12; i++) w.step(1 / 60, input, camera); assert.ok(e.pull > 0); input.suck = false; w.step(1 / 60, input, camera); assert.equal(e.pull, 0);
  input.suck = true; for (let i = 0; i < 90; i++) w.step(1 / 60, input, camera); assert.equal(w.stats.eaten, 1);
});
test('every kind lives through ten seconds', () => { for (const kind of Object.keys(KIND)) { const w = makeWorld(); w.start(); w.spawn(kind); for (let i = 0; i < 600; i++) w.step(1 / 60, none(), camera); } });
