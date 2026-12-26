import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { KIND } from '../src/core/config.js';
import { LEVELS } from '../src/sim/levels.js';
import { MOODS, PLACES } from '../src/place/moods.js';
import { makePlace } from '../src/place/index.js';
import { cell } from '../src/place/signs.js';

const scene = new T.Scene(), place = makePlace({ scene });
const world = (more = {}) => ({ state: 'play', t: 0, hurt: 0, gust: 0, wind: { x: 0, z: 0 }, passengers: [], level: LEVELS[0], ...more });
const run = (w, seconds) => { for (let i = 0; i < seconds * 30; i++) { w.t += 1 / 30; place.tick(w, Math.floor(w.t * 12) / 12, 1 / 30); } };
const parts = () => { const list = []; scene.traverseVisible((o) => o.isMesh && list.push(o)); return list; };
const triangles = (o) => { const g = o.geometry; return ((g.index ?? g.attributes.position).count / 3) * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); };
const heads = scene.getObjectByName('Balcony');
const seat = (i) => new T.Matrix4().fromArray(heads.instanceMatrix.array, i * 16);

test('Every level plays in a place that exists', () => {
  assert.deepEqual(PLACES, ['glade', 'lantern', 'storm', 'heart']);
  for (const l of LEVELS) assert.ok(MOODS[l.place], l.id);
});

test('Each place fits the budget, and going round twice builds nothing new', () => {
  const visit = () => PLACES.map((id) => { place.enter(id); run(world({ level: LEVELS.find((l) => l.place === id), gust: 1, wind: { x: 0, z: 9 } }), 0.2); return parts(); });
  const first = visit();
  first.forEach((list, i) => {
    assert.ok(list.length <= 25, `${PLACES[i]}: ${list.length} draws`);
    const sum = list.reduce((s, o) => s + triangles(o), 0);
    assert.ok(sum <= 300000, `${PLACES[i]}: ${Math.round(sum)} triangles`);
  });
  let before = 0, after = 0; scene.traverse(() => before++);
  visit(); scene.traverse(() => after++);
  assert.equal(after, before);
});

test('Nothing in a place wears a color that means something', () => {
  const hsl = (c) => new T.Color(c).getHSL({}, T.SRGBColorSpace);
  const settled = ['#b8f23c', '#ff2f2f', '#ffae1a'].map((c) => hsl(c));
  for (const [id, m] of Object.entries(MOODS)) for (const c of [...m.crowd.coats, ...m.floor.tones, m.sun[0], m.fog[0]]) {
    const { h, s, l } = hsl(c);
    for (const x of settled) assert.ok(s < 0.7 || Math.abs(h - x.h) > 0.05 || l > 0.8, `${id} ${c}`);
  }
});

test('Grounds stay darker than the people who walk on them', () => {
  const light = (c) => { const { r, g, b } = new T.Color(c); return 0.21 * r + 0.72 * g + 0.07 * b; };
  for (const [id, m] of Object.entries(MOODS)) for (const kind of ['runner', 'brute', 'packer', 'glider', 'captain']) assert.ok(light(KIND[kind].color) > light(m.floor.tones[1]) * 1.4, `${kind} in ${id}`);
});

test('A gust pulls the wrong way for a second before it hits', () => {
  const w = world({ level: LEVELS.find((l) => l.wind) }), lean = () => scene.getObjectByName('Gust').material.uniforms.uLean.value;
  run(w, 3); const still = lean();
  place.on({ type: 'gust', dir: 1 }, w);
  for (let i = 0; i < 27; i++) { w.gust = i / 30; run(w, 1 / 30); }
  assert.ok(lean() < -0.1, 'gathering');
  assert.ok(scene.getObjectByName('Gust').visible);
  w.gust = 1; w.wind.z = 9; run(w, 0.8);
  assert.ok(lean() > 0.6, 'blowing');
  w.gust = 0; w.wind.z = 0; run(w, 4);
  assert.ok(Math.abs(lean() - still) < 0.05, 'calm again');
});

test('The audience ducks under a Return and comes up again', () => {
  const w = world(); place.on({ type: 'start' }, w); run(w, 0.2);
  const high = () => { let y = 0; for (let i = 0; i < heads.count; i++) y += seat(i).elements[13]; return y / heads.count; };
  const before = high();
  w.passengers = [{}]; run(w, 0.6);
  assert.ok(high() < before - 0.3);
  w.passengers = []; run(w, 3);
  assert.ok(high() > before - 0.2);
});

test('For the last boss nearly every seat is empty, and afterwards they are back', () => {
  const w = world({ level: LEVELS.find((l) => l.boss === 'double') }); place.on({ type: 'start' }, w); run(w, 0.3);
  const seated = () => { let n = 0; for (let i = 0; i < heads.count; i++) if (seat(i).elements[5] ** 2 + seat(i).elements[4] ** 2 + seat(i).elements[6] ** 2 > 0.01) n++; return n; };
  assert.ok(seated() > 0 && seated() < heads.count * 0.06);
  w.state = 'won'; run(w, 3);
  assert.equal(seated(), heads.count);
});

test('Every word on a sign is on the sheet', () => { for (const word of ['BACK/SOON', 'DO NOT/SIT', '10', 'DAVE?!', 'nose']) assert.ok(cell(word) >= 0, word); });
