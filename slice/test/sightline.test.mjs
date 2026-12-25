import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { CAMERA } from '../src/core/config.js';
import { frameCamera } from '../src/core/framing.js';
import { makeHero } from '../src/hero/index.js';
import { makeWorld, twos } from '../src/sim/world.js';

test('A close left runner stays visible behind the crest while the player looks away', () => {
  const camera = new PerspectiveCamera(CAMERA.fov, 16/9, .5, 260);
  camera.position.set(...CAMERA.at);
  camera.lookAt(...CAMERA.to);
  camera.updateMatrixWorld();
  frameCamera(camera, 16/9);
  const hero = makeHero(), ray = new Raycaster(), direction = new Vector3();
  for (const a of [-1, -.85, -.7, -.6, -.5, -.4]) {
    const w = makeWorld({seed:3});
    w.start();
    w.actT = -999;
    const e = w.spawn('runner', {a,d:10});
    for (let j = 0; j < 35; ++j) w.step(1/30, {x:.3,y:.15}, camera, 1280, 720);
    hero.pose(w, twos(w.t));
    hero.tick(1/30, w);
    hero.root.updateMatrixWorld(true);
    // Changing instance matrices and bending the trunk invalidate cached bounds.
    hero.root.traverse(o => {
      if (o.isInstancedMesh) o.computeBoundingSphere();
      else if (o.isMesh) o.geometry.computeBoundingSphere();
    });
    direction.subVectors(e.p, camera.position);
    ray.far = direction.length();
    ray.set(camera.position, direction.normalize());
    const hit = ray.intersectObject(hero.root, true).find(x => !x.object.material.transparent);
    assert.ok(!hit, 'Occluded at angle ' + a);
  }
});
