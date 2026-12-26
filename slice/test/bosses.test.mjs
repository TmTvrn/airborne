import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { V } from '../src/core/math.js';
import { KIND } from '../src/core/config.js';
import { makeActor } from '../src/actors/index.js';
import { makeTroupe } from '../src/actors/troupe.js';
import { FALL } from '../src/fx/fall.js';

const BOSSES = Object.keys(KIND).filter((k) => KIND[k].boss);
const boss = (kind, more = {}) => ({ id: 7, kind, boss: true, p: V(30, KIND[kind].fly ? 11 : 2, 4), v: V(), a: 0.13, d: 30, yaw: -0.13, y: 2, s: 'in', wind: 0, flash: 0, pull: 0, timer: 0, t: 1, seed: 1, phase: 1, parts: null, ...more });
const parts = (dead = 0) => Array.from({ length: 7 }, (_, i) => ({ id: 'part' + i, p: V(30 + i, 4 + i, 2 * i - 6), r: 2, hp: i < dead ? 0 : 3, max: 3, open: i % 2, dead: i < dead }));

test('every boss is one skinned draw inside the budget and keeps its joints in every phase and in its fall', () => {
  for (const kind of BOSSES) {
    const a = makeActor({ kind }), meshes = [];
    a.root.traverse((o) => o.isMesh && meshes.push(o));
    assert.ok(meshes.length === 1 && meshes[0].isSkinnedMesh, kind + ' has a body of its own');
    const drawn = meshes[0].geometry.drawRange.count / 3; assert.ok(drawn <= 60000, `${kind} ${drawn}`); // one of its two skins
    const moods = [{}, { parts: parts() }, { s: 'tell', wind: 0.8, parts: parts(2) }, { phase: 2, flash: 1, parts: parts(3) }, { phase: 3, v: V(-4), parts: parts(6), timer: -0.3 }, ...[0, 0.4, 0.9, 1.4, 2.2, 3.4].map((down) => ({ phase: 3, down, parts: parts(7) }))];
    for (const mood of moods) for (const time of [0.2, 5.6]) {
      const e = boss(kind, mood);
      a.root.position.copy(e.p); a.root.rotation.y = e.yaw;
      a.pose(e, time); a.tick(1 / 30, e); a.pose(e, time);
      a.root.updateMatrixWorld(true);
      a.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${kind} ${o.name} ${JSON.stringify(mood.down ?? mood.phase)}`));
    }
    a.dispose();
  }
});

test('a beaten boss takes its time, stays for a win and leaves an endless night', () => {
  const scene = new T.Scene(), troupe = makeTroupe({ scene }), e = boss('tower', { parts: parts() });
  const w = { t: 1, state: 'play', foes: [e], shots: [], throws: [], passengers: [], nose: { tip: V(8, 6) } };
  const seconds = (s) => { for (let i = 0; i < s * 30; i++) troupe.draw(w, 1 + i / 30, 1 / 30); };
  seconds(0.1);
  e.dead = true; troupe.on({ type: 'gone', foe: e, by: 'goop' }); w.foes = [];
  seconds(3);
  assert.equal(troupe.wrecks.length, 1);
  assert.equal(troupe.home.length, 0, 'it does not run home like the others');
  assert.ok(troupe.wrecks[0].ghost.down > 2.9 && e.down === undefined, 'the rules never see the fall');
  seconds(4);
  assert.equal(troupe.wrecks.length + scene.children.length, 0);
  w.state = 'won'; w.foes = [{ ...e, id: 8, dead: false }];
  seconds(0.1);
  troupe.on({ type: 'bossDown', foe: w.foes[0] }); w.foes = [];
  seconds(9);
  assert.equal(troupe.wrecks.length, 1);
  troupe.on({ type: 'start' });
  assert.equal(scene.children.length, 0);
});

test('every boss falls apart to a clock of its own that ends before it is cleared away', () => {
  assert.deepEqual(Object.keys(FALL).sort(), [...BOSSES].sort());
  for (const beats of Object.values(FALL)) assert.ok(beats.every(([at], i) => at < 3.2 && (!i || at > beats[i - 1][0])));
});
