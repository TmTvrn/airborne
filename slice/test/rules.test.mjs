import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { CAMERA, KIND } from '../src/core/config.js';
import { LEAST } from '../src/sim/blows.js';
import { course } from '../src/sim/feast.js';
import { SNACKS } from '../src/sim/kit.js';
import { LEVELS, MODES } from '../src/sim/levels.js';
import { makeWorld } from '../src/sim/world.js';

const camera = new PerspectiveCamera(CAMERA.fov, 16 / 9, .5, 260);
camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld();
/** A world where nobody arrives by himself. `run` points at a foe or at the middle of the ground. */
function stage(options = {}) {
  const w = makeWorld({ seed: 4, acts: [{ name: 'Empty', list: [[999, 'runner', 1]] }], ...options }); w.start(); w.actT = -9999;
  const seen = [];
  const run = (seconds, input = {}, at) => { for (let i = 0; i < seconds * 60; i++) { const q = at ? (at.p ?? at).clone().project(camera) : { x: .2, y: -.1 }; w.step(1 / 60, { x: q.x, y: q.y, ...input }, camera); seen.push(...w.events.splice(0)); } };
  return { w, run, seen, count: (type) => seen.filter((e) => e.type === type).length };
}
const feed = (w, n) => { w.belly.list.push(...Array(n).fill('runner')); w.belly.ready = true; };

test('three in the belly make the next full ball a Return that bowls on', () => {
  const { w, run, count } = stage();
  for (let i = 0; i < 3; i++) w.spawn('runner', { a: i * .05, d: 16 });
  run(1.6, { suck: true }, w.foes[0]);
  assert.equal(w.belly.list.length, 3); assert.ok(w.belly.ready); assert.equal(count('feast'), 1);
  const crowd = Array.from({ length: 9 }, (_, i) => w.spawn('runner', { a: (i - 4) * .12, d: 27, daze: 9 }));
  run(1.1, { goop: true }, crowd[4]); run(6, {}, crowd[4]);
  assert.equal(w.belly.list.length, 0); assert.equal(w.belly.ready, false);
  assert.ok(w.stats.returned >= 7, `${w.stats.returned} knocked over`); assert.ok(count('passenger') > 3); assert.equal(w.passengers.length, 0);
});
test('a half charged ball leaves the passengers where they are', () => {
  const { w, run } = stage(); feed(w, 4); run(.5, { goop: true }); run(1.5); assert.equal(w.belly.list.length, 4);
});
test('a new verb is worth more, the same one less every time, waiting and hits cost the chain', () => {
  const { w, run } = stage(), hit = (by) => w.harm(w.spawn('runner', { d: 30 }), 9, by);
  hit('acid'); assert.equal(w.chain.n, 1); hit('acid'); assert.equal(w.chain.heat, 1.5); hit('goop'); hit('snipe'); assert.deepEqual(w.chain.verbs, ['acid', 'goop', 'longshot']);
  const before = w.chain.heat; for (let i = 0; i < 20; i++) hit('snipe'); assert.ok(w.chain.heat < before + 3, 'twenty times the same'); assert.equal(w.chain.count, 24);
  run(2.7); assert.equal(w.chain.n, 0); assert.ok(w.stats.bestChain >= 6);
  for (const by of ['acid', 'goop', 'vacuum', 'snipe', 'return', 'bomb', 'acid', 'goop', 'vacuum', 'snipe', 'return', 'bomb', 'acid', 'goop']) hit(by); assert.equal(w.chain.stage, 5); assert.equal(w.chain.times, 5);
  run(2.6); assert.ok(w.chain.stage > 0 && w.chain.stage < 5, 'it falls in steps'); w.spawn('runner', { d: 9 }); run(2); assert.equal(w.chain.n, 0);
});
test('a leaf roof laughs at acid and gives way to the vacuum', () => {
  const { w, run, count } = stage(), e = w.spawn('roof', { a: 0, d: 24, daze: 9 });
  run(1, { acid: true }, e); assert.equal(e.hp, KIND.roof.hp); assert.ok(count('shed') > 5);
  run(1, { suck: true }, e); assert.equal(count('strip'), 1); assert.equal(w.foes.filter((x) => x.kind === 'runner').length + w.stats.eaten, 4);
});
test('a digger is out of reach below, and goop throws it out', () => {
  const { w, run, count } = stage(), e = w.spawn('digger', { a: 0, d: 30 });
  run(.4, { acid: true }, e); assert.equal(e.hp, KIND.digger.hp); assert.equal(w.harm(e, 20, 'snipe'), false);
  w.harm(e, 5, 'goop'); assert.equal(count('flip') + w.events.filter((x) => x.type === 'flip').length, 1); assert.equal(e.s, 'flip'); assert.ok(!e.dead);
  run(.5); assert.ok(e.y > 2); w.harm(e, 9, 'acid'); assert.ok(e.dead);
});
test('a piper wards the others once, and its silence takes everything back', () => {
  const { w, run } = stage(), piper = w.spawn('piper', { a: 0, d: 47, stop: 47 }), e = w.spawn('brute', { a: .1, d: 40, stop: 40 });
  run(1); assert.equal(e.ward, 1); assert.ok(e.tune > 0);
  assert.equal(w.harm(e, 5, 'goop'), false); assert.equal(e.hp, KIND.brute.hp); run(.6); assert.equal(e.ward, 0); assert.ok(w.harm(e, 5, 'goop'));
  w.harm(piper, 20, 'snipe'); assert.equal(e.tune, 0); assert.ok(e.daze > 0);
});
test('a net plugs the nose without costing a heart, and a full ball blows it out', () => {
  const { w, run, count } = stage(); w.spawn('netter', { a: 0, d: 27, stop: 27 });
  run(5.2); assert.equal(count('plug'), 1); assert.equal(w.health, w.maxHealth); assert.ok(w.plug > 0);
  const wet = w.nose.wet; run(.2, { acid: true }); assert.equal(w.nose.wet, wet); assert.equal(w.nose.spray, false);
  run(1.1, { goop: true }); run(.1); assert.equal(w.plug, 0); assert.equal(w.stats.sneezed, 1);
});
test('a gust is announced a second ahead and pushes seeds aside', () => {
  const { w, run, count } = stage(); w.call('gust', 1, { dir: 1, time: 3 });
  const e = w.spawn('floater', { a: 0, d: 44, y: 24 });
  run(.9); assert.equal(w.wind.z, 0); assert.ok(w.gust > .8); assert.equal(count('gust'), 1); assert.ok(Math.abs(e.a) < 1e-6);
  run(1.5); assert.ok(w.wind.z > 5 && e.a > .1);
});
test('hits never come closer together than the mercy, and every warning is long enough, in every mode', () => {
  for (const mode of Object.keys(MODES)) for (const level of ['parade', 'music', 'cellar']) {
    const w = makeWorld({ seed: 9, level, mode }); w.start(); let last = -9; const began = new Map();
    for (let i = 0; i < 60 * 90 && w.state === 'play'; i++) {
      w.step(1 / 60, { x: 0, y: 0 }, camera);
      for (const e of w.foes) if (e.s === 'tell' && e.wind > 0) { if (!began.has(e)) began.set(e, w.t); } else began.delete(e);
      for (const e of w.events.splice(0)) {
        if (e.type === 'ouch') { assert.ok(w.t - last >= .78, `${mode} ${level}: ${(w.t - last).toFixed(2)} s between hits`); last = w.t; }
        if (e.type === 'toss' && began.has(e.foe)) assert.ok(w.t - began.get(e.foe) >= LEAST - .08, `${mode} ${e.foe.kind} warned ${(w.t - began.get(e.foe)).toFixed(2)} s`);
      }
    }
    assert.equal(w.state, 'lost');
  }
});
test('an act can be started again with the score it began with', () => {
  const a = makeWorld({ seed: 2, level: 'rim' }); a.start(); a.score = 700; a.stats.eaten = 4; a.actT = 9999; a.next = 999; a.foes.length = 0; for (let i = 0; i < 60 * 5; i++) a.step(1 / 60, { x: 0, y: 0 }, camera);
  assert.equal(a.act, 1); assert.equal(a.saved.score, 700);
  const b = makeWorld({ seed: 2, level: 'rim', from: a.saved }); b.start(); assert.equal(b.act, 1); assert.equal(b.score, 700); assert.equal(b.stats.eaten, 4); assert.equal(b.health, b.maxHealth);
});
test('every level names people who exist, in order of time, and has three goals', () => {
  assert.equal(LEVELS.length, 12); const stageWords = ['rush', 'bomb', 'gust', 'clear', 'hush', 'gold', 'cavein'];
  for (const l of LEVELS) {
    assert.equal(l.goals.length, 3); assert.equal(l.goals[0].id, 'done');
    for (const act of l.acts) act.list.forEach(([at, what], i, all) => { assert.ok(KIND[what] || stageWords.includes(what), what); assert.ok(!i || at >= all[i - 1][0], `${l.id}, ${act.name}: ${what} at ${at} comes too late in the list`); });
  }
});
test('every snack changes the world it is packed for', () => {
  const trial = { noodle: 'acid', skewer: 'line', fizz: 'dry', pepper: 'swat', dumpling: 'goop', honey: 'goop', onion: 'goop', popcorn: 'goop', dough: 'belly', mint: 'stone', bib: 'hit', soda: 'soda' };
  assert.deepEqual(Object.keys(trial).sort(), SNACKS.map((s) => s.id).sort());
  const facts = (kit, how) => {
    const { w, run, seen } = stage({ kit }), foes = [-.3, -.15, 0, .15, .3].map((a) => w.spawn('runner', { a, d: 26, daze: 30 }));
    if (how === 'acid') run(.6, { acid: true }, foes[2]);
    if (how === 'line') { w.foes.length = 0; const a = w.spawn('ram', { a: 0, d: 45, daze: 9 }), b = w.spawn('ram', { a: 0, d: 52, daze: 9 }); run(.8, { focus: true }, a); run(.1, {}, a); return [a.dead, b.dead]; }
    if (how === 'dry') { foes.forEach((e) => { e.d = 14; }); w.nose.wet = .01; run(.3, { acid: true }, { p: foes[2].p.clone().setY(30) }); }
    if (how === 'swat') { w.foes.length = 0; const e = w.spawn('packer', { a: 0, d: 30, stop: 30 }); while (!w.throws.length) run(.1); run(2, { acid: true }, w.throws[0]); return [Math.round(e.hp)]; }
    if (how === 'goop') { run(1, { goop: true }, foes[2]); run(9); }
    if (how === 'belly') { w.nose.wet = .5; foes[0].d = 14; foes[1].d = 14; w.foes.length = 2; run(1.2, { suck: true }, foes[1]); return [w.belly.ready]; }
    if (how === 'stone') { w.foes.length = 0; w.spawn('packer', { a: 0, d: 30, stop: 30 }); while (!w.throws.length) run(.1); run(2, { suck: true }, { p: w.throws[0].p.clone().set(20, 6, 0) }); return [w.health]; }
    if (how === 'hit') { feed(w, 3); foes[2].d = 9; foes[2].daze = 0; run(2.5); return [w.health]; }
    if (how === 'soda') { w.health = 2; feed(w, 6); for (let i = 0; i < 12; i++) w.spawn('runner', { a: (i - 6) * .06, d: 29, daze: 30 }); run(1.1, { goop: true }, foes[2]); run(3); return [w.health]; }
    return [w.stats.splat, w.splats.length, seen.filter((e) => e.type === 'splash').length, foes.map((e) => Math.round(e.p.x * 10))];
  };
  for (const [id, how] of Object.entries(trial)) assert.notDeepEqual(facts([id], how), facts([], how), id);
});
test('the feast cooks the same course for the same day, starts small and never runs out', () => {
  assert.deepEqual(course(7, 20261224), course(7, 20261224)); assert.notDeepEqual(course(7, 1).list, course(7, 2).list);
  const heads = (n) => { let sum = 0; for (let s = 1; s < 20; s++) sum += course(n, s).list.reduce((a, [, what, many]) => a + (what === 'clear' || !many ? 0 : many), 0); return sum / 19; };
  assert.ok(heads(20) > heads(0) * 2);
  for (let n = 0; n < 60; n++) course(n, 3).list.forEach(([at, what], i, all) => { assert.ok(KIND[what] || ['rush', 'bomb', 'clear', 'hush', 'gust', 'gold', 'cavein', 'snowball', 'small', 'crowd', 'lights', 'dark', 'brave'].includes(what), what); assert.ok(!i || at >= all[i - 1][0]); });
  const w = makeWorld({ seed: 3, endless: true }); w.start();
  for (let i = 0; i < 60 * 60 && w.act < 2; i++) { w.foes.length = w.throws.length = 0; w.step(1 / 60, { x: 0, y: 0 }, camera); }
  assert.equal(w.act, 1); assert.equal(w.offer.length, 3); w.pick('nothing'); assert.ok(w.offer);
  const id = w.offer[1]; w.pick(id); assert.equal(w.offer, null); assert.deepEqual(w.kit, [id]);
  for (let i = 0; i < 60 * 9 && w.act < 2; i++) w.step(1 / 60, { x: 0, y: 0 }, camera);
  assert.equal(w.act, 2); assert.equal(w.state, 'play');
});
