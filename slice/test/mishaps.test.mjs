// What they do to each other, what courage pays, and the moments that happen only once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { CAMERA, KIND } from '../src/core/config.js';
import { MODES } from '../src/sim/levels.js';
import { makeWorld } from '../src/sim/world.js';

const camera = new PerspectiveCamera(CAMERA.fov, 16 / 9, .5, 260);
camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld();
function stage(options = {}) {
  const w = makeWorld({ seed: 4, acts: [{ name: 'Empty', list: [[-9999, 'hush'], [999, 'runner', 1]] }], ...options }), seen = []; w.start(); w.actT = -9999;
  const run = (seconds, input = {}, at) => { for (let i = 0; i < seconds * 60; i++) { const q = at ? (at.p ?? at).clone().project(camera) : { x: .9, y: .9 }; w.step(1 / 60, { x: q.x, y: q.y, ...input }, camera); seen.push(...w.events.splice(0)); } };
  return { w, run, seen, count: (type, how) => seen.filter((e) => e.type === type && (!how || e.how === how || e.id === how || e.state === how)).length };
}

test('whatever is shot out of the sky lands on somebody', () => {
  for (const kind of ['hauler', 'dragon', 'glider', 'netter']) {
    const { w, run, count } = stage(), e = w.spawn(kind, { a: 0, d: 44 }), below = w.spawn('brute', { a: 0, d: 44, daze: 9 }), small = w.spawn('runner', { a: 0.03, d: 44, daze: 9 });
    w.harm(e, 99, 'snipe'); run(1.6); assert.equal(count('crash'), 1, kind);
    if (kind === 'netter') assert.ok(!small.dead && small.daze > 1 && count('mishap', 'net') === 2); else { assert.ok(small.dead, kind); assert.ok(below.hp < KIND.brute.hp, kind); }
  }
});
test('a net that is popped comes down on the people below it', () => {
  const { w, run, count } = stage(); w.spawn('netter', { a: 0, d: 30, stop: 30 }); while (!w.throws.length) run(.05);
  const e = w.spawn('packer', { a: 0, d: 22, stop: 22 }); while (w.throws[0].p.x > 23) run(1 / 60); run(1.6, { acid: true }, w.throws[0]);
  assert.equal(w.stats.nets, 1); assert.ok(count('mishap', 'net') >= 1 && e.daze > 0);
});
test('a wall falls backwards, a leaf finds a new head, a hole opens under heavy feet', () => {
  const a = stage(), wall = a.w.spawn('brute', { a: 0, d: 26, stop: 26 }), behind = a.w.spawn('runner', { a: 0, d: 31, daze: 9 }), before = a.w.spawn('runner', { a: 0, d: 20, daze: 9 });
  a.w.harm(wall, 99, 'goop'); a.run(.1); assert.ok(behind.dead && !before.dead); assert.equal(a.count('mishap', 'timber'), 1);
  const b = stage(), roof = b.w.spawn('roof', { a: 0, d: 22, daze: 9 }), next = b.w.spawn('brute', { a: .3, d: 24, stop: 24 });
  b.run(1, { suck: true }, roof); assert.equal(b.count('mishap', 'leaf'), 1); assert.ok(next.blind > 1);
  const c = stage(), mole = c.w.spawn('digger', { a: 0, d: 30 }), heavy = c.w.spawn('brute', { a: .05, d: 30, stop: 30 }); c.w.harm(mole, 5, 'goop'); assert.ok(heavy.sunk > 2); c.run(1); assert.ok(heavy.y < 0 && heavy.wind === 0); c.run(3); assert.equal(heavy.y, 2);
});
test('floaters ride on big backs and get off in front of the nose, or with their horse', () => {
  const { w, run, count } = stage(), horse = w.spawn('brute', { a: 0, d: 34, stop: 13 }), e = w.spawn('floater', { a: 0, d: 34, y: 7 }); run(.1); assert.equal(e.ride, horse); assert.equal(count('mishap', 'ride'), 1); assert.ok(e.p.y > 5);
  w.harm(horse, 99, 'snipe'); run(1.5); assert.equal(e.ride, null); assert.equal(e.y, 2);
});
test('last-moment saves, close swats and carriers pay extra', () => {
  const { w, run, count } = stage(), e = w.spawn('brute', { a: 0, d: 13, stop: 13 }); while (e.wind < .85) run(1 / 60); w.harm(e, 99, 'goop'); run(.05); assert.equal(count('bonus', 'nick'), 1);
  const early = w.spawn('brute', { a: 0, d: 13, stop: 13 }); w.harm(early, 99, 'goop'); run(.05); assert.equal(count('bonus', 'nick'), 1);
  const h = w.spawn('hauler', { a: 0, d: 50 }); run(.75, { focus: true }, h); run(.05, {}, h); assert.equal(count('bonus', 'intercept'), 1);
});
test('a ball held too long grows, trembles and slips, and the next one needs a new press', () => {
  const { w, run, count } = stage(); run(1.1, { goop: true }); assert.equal(count('full'), 1); run(.8, { goop: true }); assert.equal(count('tremble'), 1); assert.ok(w.nose.over >= 1);
  run(1.8, { goop: true }); assert.equal(count('slip'), 1); assert.equal(w.nose.charge, 0); run(.5, { goop: true }); assert.equal(w.nose.charge, 0); run(.05); run(.5, { goop: true }); assert.ok(w.nose.charge > .4);
});
test('the golden one crosses, hurts nobody, holds nothing up, and its crumbs are kept', () => {
  const { w, run, count } = stage(); w.call('gold', 1, { side: 1 }); run(9); assert.equal(count('gold', 'away'), 1); assert.equal(w.stats.hits, 0); assert.equal(w.foes.length, 0);
  w.call('gold', 1, { side: -1 }); w.harm(w.foes[0], 9, 'acid'); run(.05); assert.equal(count('gold', 'caught'), 1); assert.equal(w.loot, 4); assert.ok(w.crumbs >= 4);
});
test('a band marches past until one of them is hurt', () => {
  const { w, run, count } = stage(); w.call('brute', 4, { a: -.9, to: .9, lane: 25, band: true, spread: 0, gap: 8 }); run(12); assert.equal(count('toss'), 0); assert.equal(w.stats.hits, 0);
  w.harm(w.foes[0], 1, 'acid'); run(.1); assert.equal(count('insulted'), 1); assert.ok(w.foes.every((e) => !e.band)); run(9); assert.ok(count('toss') > 0);
  const calm = stage(); calm.w.call('brute', 2, { a: -.9, to: .9, lane: 25, band: true, spread: 0, gap: 8 }); calm.run(40); assert.equal(calm.w.foes.length, 0); assert.equal(calm.w.stats.hits, 0);
});
test('wind under every leaf, a floor that gives way, an audience without a soloist', () => {
  const a = stage(); a.w.call('roof', 5, { a: 0, spread: 1.8, d: 45 }); a.w.call('gust', 1, { dir: 1, leaves: true }); a.run(1.2); assert.equal(a.count('leafstorm'), 1); assert.equal(a.w.foes.filter((e) => e.kind === 'runner').length, 20); assert.equal(a.w.stats.stripped, 0);
  const b = stage(); b.w.call('brute', 4, { a: 0, spread: 1.5, d: 40 }); b.run(.2); b.w.call('cavein'); assert.ok(b.w.foes.every((e) => e.sunk > 5));
  const c = stage(), p = c.w.spawn('piper', { a: 0, d: 47, stop: 47 }); c.w.call('rush', 8, { a: 0, form: 'row', hold: 36, wait: 20, audience: true }); c.run(4); const squad = c.w.foes.find((e) => e.squad).squad; assert.equal(squad.state, 'march'); c.w.harm(p, 99, 'snipe'); assert.equal(squad.state, 'lost');
});
test('Ferocious has a plan, not a bigger crowd', () => {
  assert.equal(MODES.ferocious.crowd, MODES.proper.crowd);
  const swap = stage({ mode: 'ferocious' }); swap.w.level = { ...swap.w.level, swap: 1, flock: 2, plot: ['piper'] }; swap.w.call('rush', 14, { a: 0 }); // six stay at home, two with wings come instead, and somebody else has an idea
  assert.equal(swap.w.foes.filter((e) => e.kind === 'runner' || e.kind === 'captain').length, 8); assert.equal(swap.w.foes.filter((e) => e.kind === 'glider').length, 2); assert.equal(swap.w.foes.filter((e) => e.kind === 'piper').length, 1);
  const { w, run, count } = stage({ mode: 'ferocious' }); w.level = { ...w.level, swap: 0 }; w.call('rush', 6, { a: 0 }); w.call('rush', 6, { a: 0 }); run(9); assert.equal(count('feint'), 1);
  w.foes.length = 0; w.call('brute', 3, { a: 0 }); assert.deepEqual(w.foes.map((e) => e.kind).sort(), ['brute', 'brute', 'roof']);
  w.foes.length = 0; const p = w.spawn('packer', { a: 0, d: 30, stop: 30 }); w.maxHealth = w.health = 99; run(9); assert.ok(count('volley') >= 1 && !p.dead);
});
