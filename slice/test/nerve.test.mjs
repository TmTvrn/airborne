// Letting them come close, shooting at what matters, and what the house does for somebody who fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { CAMERA } from '../src/core/config.js';
import { GIFTS } from '../src/sim/gift.js';
import { LEVELS } from '../src/sim/levels.js';
import { makeWorld } from '../src/sim/world.js';
import { persist } from '../tools/balance.mjs';

const camera = new PerspectiveCamera(CAMERA.fov, 16 / 9, .5, 260);
camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld();
function stage(options = {}) {
  const w = makeWorld({ seed: 4, acts: [{ name: 'Empty', list: [[999, 'runner', 1]] }], ...options }), seen = []; w.start(); w.actT = -9999;
  const run = (seconds, input = {}, at) => { for (let i = 0; i < seconds * 60; i++) { const q = at ? (at.p ?? at).clone().project(camera) : { x: .2, y: -.1 }; w.step(1 / 60, { x: q.x, y: q.y, ...input }, camera); seen.push(...w.events.splice(0)); } };
  return { w, run, seen, count: (type) => seen.filter((e) => e.type === type).length };
}
/** Stands there until it is over. */
const lose = (options) => { const w = makeWorld({ seed: 3, level: 'parade', ...options }); w.start(); const told = []; for (let i = 0; i < 60 * 200 && w.state === 'play'; i++) { w.step(1 / 60, { x: 0, y: 0 }, camera); told.push(...w.events.splice(0)); } assert.equal(w.state, 'lost'); return { w, told }; };

test('small ones stop to look up before the last few steps, but not on Ferocious', () => {
  const near = (mode) => { const { w, run, count } = stage({ mode }), e = w.spawn('runner', { a: 0, d: 20 }); run(1.5); return { d: e.d, awe: count('awe') }; };
  const proper = near('proper'), wild = near('ferocious'); assert.equal(proper.awe, 1); assert.equal(wild.awe, 0); assert.ok(proper.d > wild.d + 2, `${proper.d} ${wild.d}`);
});
test('a ball that bursts close by is wider than the same ball far away', () => {
  const wide = (d) => { const { run, seen } = stage(), at = { p: { clone: () => camera.position.clone().set(d, 0, 0) } }; run(1, { goop: true }, at); run(2.5, {}, at); return seen.find((e) => e.type === 'splash').r; };
  assert.ok(wide(20) > wide(48) * 1.3);
});
test('whoever is dealt with under your nose is worth more', () => {
  const worth = (d) => { const { w } = stage(); w.harm(w.spawn('runner', { d }), 9, 'acid'); return w.score; }; assert.ok(worth(14) > worth(30) * 1.3);
});
test('five in one breath fill the tank', () => {
  const { w, run, seen } = stage(); for (let i = 0; i < 6; i++) w.spawn('runner', { a: (i - 3) * .06, d: 14, daze: 9 }); w.nose.wet = 0; run(3, { suck: true }, w.foes[3]);
  assert.ok(seen.some((e) => e.type === 'bonus' && e.id === 'mouthful')); assert.equal(w.nose.wet, 1);
});
test('a parcel that only passes by hurts nobody, and shot down it lands on whoever waits below', () => {
  const cross = (shoot) => {
    const { w, run, count } = stage(); w.call('hauler', 1, { a: -0.3, pass: 1, lane: 45 }); const e = w.foes[0]; Object.assign(e, { s: 'in', d: 45, y: 14 }); const crowd = Array.from({ length: 7 }, (_, i) => w.spawn('runner', { a: e.a + .12 + (i - 3) * .03, d: 45, daze: 99 }));
    if (shoot) { run(.8, { focus: true }, e); run(.1, {}, e); assert.ok(e.dead); run(2); return crowd.filter((x) => x.dead).length; } run(16); assert.equal(count('passed'), 1); assert.equal(count('drop'), 0); assert.equal(w.health, w.maxHealth); return crowd.filter((x) => x.dead).length;
  };
  assert.equal(cross(false), 0); assert.ok(cross(true) >= 5);
});
test('a captain sniped before his whistle leaves a huddle, not a charge', () => {
  const { w, run, count } = stage(); w.call('rush', 8, { a: 0, form: 'row', hold: 45, wait: 9 }); run(2.5); const chief = w.foes.find((e) => e.kind === 'captain'), rest = w.foes.filter((e) => e !== chief), spread = () => Math.max(...rest.map((e) => e.p.z)) - Math.min(...rest.map((e) => e.p.z)), before = spread();
  run(.8, { focus: true }, chief); run(.6, {}, chief); assert.ok(chief.dead); assert.equal(count('headless'), 1); assert.ok(rest.every((e) => e.daze > 1)); assert.ok(spread() < before * .6);
});
test('a boss admires its own hit, and one heart before the end everybody aims longer', () => {
  const { w, count, run } = stage({ level: 'airship', acts: undefined }); const e = w.boss.foe; for (let i = 0; i < 60 * 40 && !count('ouch'); i++) run(1 / 60); assert.equal(count('gloat'), 1); assert.ok(e.dizzy > 1);
  const wait = (health) => { const s = stage({ mode: 'gentle' }); s.w.health = health; s.w.spawn('packer', { a: 0, d: 25, stop: 25 }); let t = 0; while (!s.count('toss') && t < 20) { s.run(.1); t += .1; } return t; }; assert.ok(wait(1) > wait(5) * 1.5);
});
test('the second defeat in one place brings a gift, the first does not, and Ferocious gives none', () => {
  assert.equal(lose({}).w.gift, null); assert.equal(lose({ defeats: 1, mode: 'ferocious' }).w.gift, null);
  const { w } = lose({ defeats: 1 }); assert.ok(GIFTS[w.gift.id] === w.gift.line && w.gift.taken === false);
});
test('a gift is told when it is taken, and it does what it says', () => {
  const open = (gift) => { const w = makeWorld({ seed: 3, level: 'parade', defeats: 2, gift }); w.start(); return w; }, plain = open(null); assert.equal(plain.gift, null);
  const heart = open('heart'); assert.equal(heart.health, plain.health + 1); assert.deepEqual(heart.gift, { id: 'heart', line: GIFTS.heart, taken: true }); assert.equal(heart.events.filter((e) => e.type === 'gift').length, 1);
  const belly = open('belly'); assert.equal(belly.belly.list.length, 6); assert.ok(belly.belly.ready);
  const throwAt = (gift) => { const { w, run, count } = stage({ gift }); w.spawn('packer', { a: 0, d: 25, stop: 25 }); let t = 0; while (!count('toss')) { run(.05); t += .05; } return t; }; assert.ok(throwAt('patience') > throwAt(null) + .2);
  assert.equal(open('cheese').gift, null);
});
test('a weak player gets through the first six levels within four attempts', () => {
  for (const l of LEVELS.slice(0, 6)) { let won = 0; for (const seed of [31, 32, 33]) won += persist({ level: l.id, skill: 'clumsy', seed }).won; assert.ok(won >= 2, `${l.id}: ${won} of 3`); }
});
