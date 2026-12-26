// What has to stay true however often the numbers are tuned.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { buy, finish, fresh } from '../src/app/campaign.js';
import { CAMERA, KIND, MOST } from '../src/core/config.js';
import { frameCamera } from '../src/core/framing.js';
import { SNACKS } from '../src/sim/kit.js';
import { LEVELS } from '../src/sim/levels.js';
import { ROOM } from '../src/sim/script.js';
import { makeWorld } from '../src/sim/world.js';
import { play } from '../tools/balance.mjs';

const camera = new PerspectiveCamera(CAMERA.fov, 16 / 9, .5, 260);
camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld(); frameCamera(camera, 16 / 9);
const none = { x: 0, y: 0 }, quiet = (options) => { const w = makeWorld({ seed: 2, acts: [{ name: 'Empty', list: [[999, 'rush', 1]] }], ...options }); w.start(); w.actT = -9999; return w; };

test('a quick and exact player gets through every evening, at every difficulty short of Ferocious', () => {
  for (const l of LEVELS) for (const mode of ['gentle', 'proper']) { const r = play({ level: l.id, skill: 'ace', seed: 3, mode }); assert.ok(r.won, `${l.id} ${mode}`); assert.ok(r.w.t > 100 && r.w.t < 230, `${l.id} takes ${Math.round(r.w.t)} s`); }
});
test('a full stage makes the next group wait instead of losing it', () => {
  const w = makeWorld({ seed: 1, acts: [{ name: 'Full', list: [[0, 'rush', 20], [0.1, 'rush', 20], [0.2, 'brute', 4]] }] }); w.start(); let most = 0;
  for (let i = 0; i < 120; i++) { w.step(1 / 60, none, camera); most = Math.max(most, w.foes.length); } assert.equal(most, 20);
  w.foes.length = 0; for (let i = 0; i < 30; i++) w.step(1 / 60, none, camera); assert.ok(w.foes.length >= 20 && w.foes.length <= ROOM); assert.ok(ROOM < MOST);
});
test('big ones make room for each other instead of standing in one heap', () => {
  const w = quiet(); for (let i = 0; i < 4; i++) w.spawn('brute', { a: i * .01, d: 27, stop: 27 });
  w.maxHealth = w.health = 99; for (let i = 0; i < 60 * 3; i++) w.step(1 / 60, none, camera);
  for (const a of w.foes) for (const b of w.foes) if (a !== b && a.kind === 'brute' && b.kind === 'brute') assert.ok(a.p.distanceTo(b.p) > KIND.brute.size, a.p.distanceTo(b.p).toFixed(1));
});
test('the last ones on their way home do not hold up the evening', () => {
  const w = makeWorld({ seed: 1, acts: [{ name: 'One', list: [[0, 'dragon', 1]] }, { name: 'Two', list: [[0, 'rush', 1]] }] }); w.start(); w.step(1 / 60, none, camera); w.foes[0].leaving = true; w.foes[0].drops = 0;
  w.events.length = 0; w.step(1 / 60, none, camera); assert.ok(w.events.some((e) => e.type === 'breath'));
});
test('gliders of one flock leave time to turn from one to the next', () => {
  const w = quiet(); w.call('glider', 3, { a: 0, spread: 1, gap: .2 }); const t = w.foes.map((e) => e.t); assert.ok(t[0] - t[1] >= 1.6 && t[1] - t[2] >= 1.6);
});
test('the bomb of the tower is ripe at the same spot, however fast they run', () => {
  const spots = ['gentle', 'ferocious'].map((mode) => { const w = makeWorld({ seed: 4, level: 'tower', mode, from: 2 }); w.start(); const e = w.boss.foe; w.maxHealth = w.health = 99; let at = 0; for (let i = 0; i < 60 * 20 && !at; i++) { w.step(1 / 60, none, camera); if (e.swell > .55) at = e.d; } return at; });
  assert.ok(Math.abs(spots[0] - spots[1]) < 3 && Math.min(...spots) > 24, spots.join(' '));
});
test('the first evening pays for about two snacks in every place', () => {
  let state = fresh(), seed = 40;
  for (const l of LEVELS) for (let k = 0; k < 4; k++) {
    const r = play({ level: l.id, skill: 'human', seed: seed++ }); state = finish(state, { id: l.id, won: r.won, score: r.w.score, crumbs: r.w.crumbs, mode: 'proper', goals: l.goals.map((g) => r.w.goals.includes(g.id)) }).state;
    for (const s of [...SNACKS].sort((a, b) => a.price - b.price)) state = buy(state, s.id); if (r.won) break;
  }
  assert.ok(state.owned.length >= 6 && state.owned.length <= 10, `${state.owned.length} snacks`);
});
test('the rules cost next to nothing, even with a full stage', () => {
  const w = quiet({ mode: 'gentle' }), kinds = ['runner', 'floater', 'brute', 'packer', 'roof', 'digger', 'piper', 'netter', 'glider', 'dragon']; let n = 0, spent = 0;
  for (let i = 0; i < 1200; i++) {
    while (w.foes.length < MOST) w.spawn(kinds[n++ % kinds.length]); w.health = w.maxHealth; if (i % 120 === 0) w.belly = { list: Array(6).fill('runner'), max: 6, ready: true };
    const input = { x: Math.sin(i / 40) / 2, y: -.1, goop: i % 140 < 62, suck: i % 140 > 80 }, t = performance.now(); w.step(1 / 60, input, camera); if (i > 200) spent += performance.now() - t; w.events.length = 0;
  }
  assert.ok(spent / 1000 < 1, `${(spent / 1000).toFixed(2)} ms a step`);
});
