import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeFx } from '../src/fx/index.js';
import { makeWorld } from '../src/sim/world.js';

test('Occlusion follows the feet and fades out on lift, leaving a soft altitude cue', () => {
  const scene = new T.Scene(), fx = makeFx({scene}), w = makeWorld();
  const foot = scene.getObjectByName('FX foot contact'), cast = scene.getObjectByName('FX shadows');
  const runner = w.spawn('runner', {a: .31, d: 14});
  w.spawn('glider', {a: 0}); // Marked lane. No contact patch on the ground yet.
  const m = new T.Matrix4();
  function footprint(y) {
    runner.p.y = y;
    fx.draw(w, 0);
    assert.equal(cast.count, 1);
    if (!foot.count) return 0;
    foot.getMatrixAt(0, m);
    assert.ok(Math.abs(m.elements[12] - runner.p.x) < .00001);
    return m.getMaxScaleOnAxis();
  }
  assert.ok(footprint(2) > footprint(3));
  assert.equal(footprint(5), 0);
  assert.equal(cast.material.map, foot.material.map);
  const { data, width } = cast.material.map.image;
  const alpha = x => data[4 * (width * width / 2 + x) + 3];
  assert.ok(alpha(0) === 0 && alpha(width/4) > 0 && alpha(width/4) < alpha(width/2));
  w.start();
  fx.draw(w, 0);
  assert.ok(!cast.visible && !foot.visible);
});

test('The gel surface has no folded or zero-area triangles', () => {
  const scene = new T.Scene();
  makeFx({scene});
  const { index, attributes } = scene.getObjectByName('FX puddles').geometry;
  const tri = new T.Triangle(), normal = new T.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    tri.setFromAttributeAndIndices(attributes.position, index.getX(i), index.getX(i+1), index.getX(i+2));
    assert.ok(tri.getNormal(normal).y > 0);
  }
});
