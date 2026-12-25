// Run from slice with node --test src/skin/verify.mjs. No WebGL context needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { skin, surfaces } from './index.js';
import { makePlace } from '../place/index.js';

test('Each recipe bakes once across tints, with color and data in their own spaces', () => {
  const sheets = new Set();
  for (const name of surfaces) {
    const a = skin(name), b = skin(name, '#ab8121');
    assert.equal(a, skin(name, 0xffffff));
    assert.equal(a.map, b.map);
    assert.equal(a.bumpMap, b.roughnessMap);
    assert.equal(a.map.colorSpace, T.SRGBColorSpace);
    assert.equal(a.roughnessMap.colorSpace, T.NoColorSpace);
    assert.equal(a.metalness, 0);
    assert.equal(a.transparent, name === 'resin');
    sheets.add(a.map);
    sheets.add(a.bumpMap);
  }
  assert.equal(sheets.size, 20);
  assert.throws(() => skin('missing'), RangeError);
});

test('The balcony responds to a hit, holds between poses and resets on replay', () => {
  const scene = new T.Scene();
  const place = makePlace({ scene });
  const heads = scene.getObjectByName('Balcony');
  const pose = (state, t, hurt = 0) => {
    place.tick({ state, hurt }, t, 1 / 60);
    return heads.instanceMatrix.array.slice();
  };
  const initial = pose('title', 0);
  const cheering = pose('play', 1 / 12, 1);
  assert.notDeepEqual(cheering, initial);
  const frame = heads.instanceMatrix.version;
  assert.deepEqual(pose('play', 1 / 12, 1), cheering);
  assert.equal(heads.instanceMatrix.version, frame);
  assert.ok(pose('lost', 1).every(Number.isFinite));
  assert.ok(pose('won', 2).every(Number.isFinite));
  assert.deepEqual(pose('play', 0), initial);
  assert.notDeepEqual(pose('play', 1 / 12), cheering);

  for (const obj of scene.children) {
    if (!obj.isMesh) continue;
    for (const attr of Object.values(obj.geometry.attributes)) {
      assert.ok(attr.array.every(Number.isFinite), obj.name);
    }
  }
});
