// Standalone contract check for the puppet, run from slice with node src/hero/verify.mjs.
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { CAMERA } from '../core/config.js';
import { makeWorld, twos } from '../sim/world.js';
import { makeHero } from './index.js';

const hero = makeHero();
// Count the full instance pools, including the state where all the
// swallowed faces and every stud are visible at once.
let triangles = 0, draws = 0;
hero.root.traverse((node) => {
  if (!node.geometry) return;
  const { attributes, index } = node.geometry;
  for (const attribute of Object.values(attributes)) assert.ok(attribute.array.every(Number.isFinite));
  triangles += (index.count / 3) * (node.instanceMatrix?.count ?? 1);
  draws++;
});
assert.ok(triangles <= 120000, `puppet exceeds budget at ${triangles} triangles`);
console.log('Full pools:', triangles, 'triangles in', draws, 'meshes');
const camera = new PerspectiveCamera(CAMERA.fov, 16 / 9, 0.5, 260);
camera.position.set(...CAMERA.at);
camera.lookAt(...CAMERA.to);
camera.updateMatrixWorld();
const w = makeWorld({ seed: 3 });
w.start();
const bellows = hero.root.getObjectByName('Bellows').geometry;
const p = bellows.getAttribute('position');
const glass = hero.root.getObjectByName('Window glass').geometry;
assert.equal(glass.getAttribute('position'), p, 'Each pane must move with the leather rim');
const tip = new Vector3(),
  v = new Vector3();
const segments = 32;
let error = 0;
for (let i = 0; i < 300; i++) {
  const input = {
    x: Math.cos(i * 0.08),
    y: Math.sin(i * 0.047),
    goop: i % 90 < 31,
    acid: i % 90 >= 31 && i % 90 < 65,
    suck: i % 90 >= 65,
  };
  w.step(1 / 30, input, camera);
  if (i % 90 === 70) w.nose.gulps.push({ kind: 'captain', u: 1 });
  hero.pose(w, twos(w.t));
  hero.tick(1 / 30, w);
  hero.root.updateMatrixWorld();
  hero.root.traverse((node) => {
    assert.ok(node.matrixWorld.elements.every(Number.isFinite));
    if (node.isInstancedMesh) {
      assert.ok(node.count <= node.instanceMatrix.count);
      assert.ok(node.instanceMatrix.array.every(Number.isFinite));
    }
  });
  assert.ok(p.array.every(Number.isFinite));
  assert.ok(bellows.getAttribute('normal').array.every(Number.isFinite));
  assert.ok(glass.getAttribute('normal').array.every(Number.isFinite));
  tip.set(0, 0, 0);
  // Opposing petals have the same radius, so their center is the firing point.
  for (let j = p.count - segments; j < p.count; j++) tip.add(v.fromBufferAttribute(p, j));
  error = Math.max(error, tip.divideScalar(segments).distanceTo(w.nose.tip));
}
assert.ok(error < 0.00001, `tip offset ${error}`);
console.log('300 poses. Maximum firing-point offset:', error);
