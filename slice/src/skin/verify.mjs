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
    assert.equal(a.aoMap, b.roughnessMap);
    assert.equal(a.normalMap, b.normalMap);
    assert.equal(a.normalMap.colorSpace, T.NoColorSpace);
    assert.equal(a.map.colorSpace, T.SRGBColorSpace);
    assert.equal(a.roughnessMap.colorSpace, T.NoColorSpace);
    assert.equal(a.metalness, 0);
    assert.equal(a.transparent, name === 'resin');
    sheets.add(a.map);
    sheets.add(a.aoMap);
    sheets.add(a.normalMap);
  }
  assert.equal(sheets.size, 30);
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

test('Every surface has unit normals, directional relief and roughness variation', () => {
  for (const name of surfaces) {
    const { normalMap, aoMap } = skin(name);
    const normals = normalMap.image.data, finish = aoMap.image.data;
    let tilted = 0, occluded = 0, polished = 255, matte = 0;
    for (let i = 0; i < normals.length; i += 4) {
      const x = normals[i]/127.5-1, y = normals[i+1]/127.5-1, z = normals[i+2]/127.5-1;
      assert.ok(z > 0 && Math.abs(x*x + y*y + z*z - 1) < .015, name);
      if (Math.abs(x) + Math.abs(y) > .02) tilted++;
      if (finish[i] < 254) occluded++;
      polished = Math.min(finish[i+1], polished);
      matte = Math.max(finish[i+1], matte);
    }
    assert.ok(tilted && occluded && matte > polished, name);
    assert.equal(normalMap.wrapT, T.RepeatWrapping);
    assert.ok(normalMap.generateMipmaps);
  }
});
