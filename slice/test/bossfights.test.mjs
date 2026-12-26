import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { CAMERA, KIND } from '../src/core/config.js';
import { frameCamera } from '../src/core/framing.js';
import { BOSSES } from '../src/sim/boss/index.js';
import { course } from '../src/sim/feast.js';
import { LEVELS } from '../src/sim/levels.js';
import { makePilot } from '../src/sim/pilot.js';
import { makeWorld } from '../src/sim/world.js';

const camera = new PerspectiveCamera(CAMERA.fov, 16 / 9, .5, 260);
camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld(); frameCamera(camera, 16 / 9);
/** One phase of a boss alone on stage. `run` points at a part, a foe or a place, which may move. */
function meet(level, from = 0, options = {}) {
  const w = makeWorld({ seed: 3, level, from, ...options }), seen = []; w.start();
  const step = (input = {}, at) => { if (!options.company) w.foes = w.foes.filter((e) => e.boss || e.guest); const p = typeof at === 'function' ? at() : at, q = p ? (p.p ?? p).clone().project(camera) : { x: .9, y: -.9 }; w.step(1 / 60, { x: q.x, y: q.y, ...input }, camera); for (const e of w.events.splice(0)) seen.push({ ...e, at: w.t }); };
  const run = (seconds, input, at) => { for (let i = 0; i < seconds * 60; i++) step(input, at); };
  const until = (test, input, at, most = 40) => { for (let i = 0; i < most * 60; i++) { if (test()) return true; w.health = w.maxHealth; step(input, at); } return test(); };
  return { w, e: w.boss.foe, part: (id) => w.boss.foe.parts.find((x) => x.id === id), run, until, seen, count: (type) => seen.filter((x) => x.type === type).length };
}
const feed = (w, n = 5) => { w.belly.list.push(...Array(n).fill('runner')); w.belly.ready = true; };

test('every boss level is its boss: three phases, a line each, one checkpoint each, a bar that only goes down', () => {
  for (const l of LEVELS.filter((l) => l.boss)) {
    assert.equal(l.acts.length, 3); assert.ok(BOSSES[l.boss].PHASES.every((p) => p.line && p.list.length));
    const w = makeWorld({ level: l.id, seed: 5 }), pilot = makePilot({ skill: 'ace', seed: 2 }), input = { x: 0, y: 0 }, marks = [], phases = []; w.start(); let bar = 3;
    assert.equal(w.boss.name, KIND[l.boss].name); assert.ok(w.events.some((e) => e.type === 'bossIn' && e.line));
    for (let i = 0; i < 60 * 400 && w.state === 'play'; i++) {
      pilot(w, input, camera, 1 / 60); w.step(1 / 60, input, camera);
      if (l.boss !== 'double') assert.ok(w.boss.hp <= bar + 1e-6, `${l.id}: ${w.boss.hp} after ${bar}`); bar = w.boss.hp; // the double heals a little, that is its trick
      for (const e of w.events.splice(0)) { if (e.type === 'checkpoint') marks.push(e.act); if (e.type === 'phase') phases.push(e.phase); if (e.type === 'bossDown') assert.equal(w.boss.hp, 0); }
    }
    assert.equal(w.state, 'won', l.id); assert.deepEqual(marks, [1, 2]); assert.deepEqual(phases, [2, 3]); assert.ok(w.goals.includes('done')); assert.ok(w.t > 70 && w.t < 260, `${l.id} ${w.t.toFixed(0)} s`);
  }
});
test('a checkpoint starts in the middle of the argument', () => {
  for (const [level, dead] of [['airship', [0, 7, 10]], ['tower', [0, 2, 4]], ['kite', [0, 2, 5]], ['double', [0, 2, 0]]]) for (const act of [0, 1, 2]) {
    const { w, e, run } = meet(level, act); assert.equal(e.phase, act + 1); assert.equal(w.boss.phase, act + 1); assert.equal(e.parts.filter((x) => x.dead).length, dead[act], `${level} ${act}`);
    assert.ok(Math.abs(w.boss.hp - (3 - act)) < 1e-6); run(8); assert.ok(e.parts.every((x) => [x.p.x, x.p.y, x.p.z, x.open].every(Number.isFinite)));
  }
});
test('the ship: balloons pop, goop keeps a hatch open, a hatch hurt while it aims chokes, the crew holds up the trousers', () => {
  const one = meet('airship'); one.run(3); one.w.harm(one.part('b2'), 99, 'snipe'); assert.ok(one.part('b2').dead); assert.equal(one.w.boss.hp > 2.8, true); assert.ok(one.w.foes.some((o) => o.kind === 'runner'), 'somebody fell off');
  const two = meet('airship', 1); assert.ok(two.until(() => two.e.s === 'tell')); const h = two.e.want, before = h.hp;
  two.w.harm(two.e.parts.find((x) => x.id[0] === 'h' && x !== h), 11, 'goop'); assert.ok(two.e.parts.some((x) => x !== h && x.goo > 4));
  two.w.harm(h, 20, 'acid'); assert.ok(two.e.dizzy > 0 && h.hp < before - 20);
  const three = meet('airship', 2, { company: true }); assert.ok(three.until(() => three.e.d < 25)); const j = three.part('johns'), hurt = () => { const hp = j.hp; three.w.harm(j, 10, 'acid'); return hp - j.hp; }, held = hurt();
  three.run(4, { suck: true }, () => three.part('rail')); assert.ok(three.w.stats.eaten >= 3, `${three.w.stats.eaten} eaten off the deck`); three.e.aboard = 0; assert.ok(hurt() > held * 2);
});
test('the tower: only the lowest one counts, a lifted foot is the moment, a bomb on their own heads is worth more', () => {
  const { w, e, part, until } = meet('tower'); assert.ok(until(() => e.lift > .9 && e.s === 'tell'));
  assert.ok(part('s0').open > .9 && part('s0').p.y < 4); const top = part('s1').hp; assert.equal(w.harm(part('s1'), 11, 'goop'), false); assert.equal(part('s1').hp, top);
  w.harm(part('s0'), 16, 'goop'); assert.ok(e.dizzy > 0, 'it staggers'); assert.equal(e.lift < 1 || e.wind === 0, true);
  const run = meet('tower', 2), bomb = run.part('bomb'); run.run(3); let hp = bomb.hp; run.w.harm(bomb, 1, 'acid'); assert.ok(hp - bomb.hp < .5, 'not ripe yet');
  assert.ok(run.until(() => run.e.swell > .6)); hp = bomb.hp; run.w.harm(bomb, 6, 'snipe'); assert.ok(hp - bomb.hp > 30, 'ripe');
  assert.ok(run.until(() => run.e.s === 'tell' && run.e.d < 22)); run.until(() => run.e.dizzy > 0, { suck: true }, bomb, 3); assert.equal(run.count('deflate'), 1);
});
test('the kite: two quarrel, one glows, and enough on the nose turns a swoop aside', () => {
  const { w, e, until, part, count } = meet('kite'); assert.ok(until(() => e.mode === 'aim' && e.s === 'tell')); assert.equal(count('argue'), 1); const x = e.parts[e.want]; assert.equal(x.open, 1);
  w.harm(x, 16, 'acid'); assert.ok(e.dizzy > 0); assert.equal(count('toss'), 0);
  assert.ok(until(() => e.mode === 'line', {}, null, 60)); until(() => false, {}, null, .05); assert.equal(w.lanes.length, 1); assert.ok(until(() => e.mode === 'dive')); w.harm(part('head'), 6, 'snipe'); until(() => e.mode !== 'dive', {}, null, 1); assert.equal(count('veer'), 1);
});
test('the double: its goop goes down your nose and back at it, a full ball stops its breath, a hit on the bell spoils its aim', () => {
  const { w, e, part, until } = meet('double'); assert.ok(until(() => w.throws.some((x) => x.goop)));
  assert.ok(until(() => w.nose.borrowed, { suck: true }, () => w.throws.find((x) => x.goop) ?? part('nose'), 3)); const hp = w.boss.hp;
  let i = 0; until(() => w.nose.borrowed === 0, {}, part('p1'), .1); while (w.nose.borrowed && i++ < 60) until(() => false, { goop: w.nose.charge < 1 }, part('p1'), 1 / 60); until(() => false, {}, part('p1'), 2); assert.ok(hp - w.boss.hp > .1, 'with interest');
  assert.ok(until(() => e.glint > .3, {}, null, 60)); w.harm(part('nose'), 6, 'snipe'); assert.ok(e.dizzy > 0 && e.glint === 0);
  const two = meet('double', 1); assert.ok(two.until(() => two.e.inhale > .8)); assert.equal(two.w.harm(two.part('nose'), 1, 'acid'), false); two.w.harm(two.part('nose'), 11, 'goop'); assert.ok(two.e.dizzy > 3);
});
test('the last breath ends with a full ball, or with three hiccups', () => {
  for (const [by, n, times] of [['goop', 11, 1], ['return', 14, 1], ['snipe', 6, 3]]) {
    const { w, e, until, count } = meet('double', 2); until(() => !e.limp); e.parts.slice(0, 3).forEach((x) => w.harm(x, 900, 'return')); w.harm(e.parts[3], 100, 'return'); assert.equal(e.final, 1); assert.equal(count('bossDown'), 0);
    until(() => e.breath > 1); w.harm(e.parts[4], n, by); assert.ok(!e.dead, 'too early'); until(() => e.breath > 2.3); for (let i = 0; i < times; i++) { assert.ok(!e.dead); w.harm(e.parts[4], n, by); } assert.ok(e.dead, by); assert.equal(w.boss.hp, 0); assert.ok(until(() => w.state === 'won', {}, null, 5));
  }
});
test('a Return reaches a boss through closed doors', () => {
  for (const [level, act] of [['airship', 1], ['kite', 0], ['double', 0]]) {
    const { w, e, until } = meet(level, act); until(() => !e.limp && e.s === 'in'); const hp = w.boss.hp, x = e.parts.find((o) => !o.dead && !o.idle); feed(w); until(() => w.nose.charge >= 1, { goop: true }, x, 2); until(() => false, {}, x, 3); assert.ok(w.boss.hp < hp - .08, `${level} ${(hp - w.boss.hp).toFixed(2)}`);
  }
});
test('nobody is hit without a warning, never twice at once, and what hits at once can always be stopped', () => {
  for (const mode of ['gentle', 'proper', 'ferocious']) for (const level of ['airship', 'tower', 'kite', 'double']) for (const from of [0, 2]) {
    const w = makeWorld({ seed: 8, level, mode, from }); w.start(); let last = -9, told = 0; w.maxHealth = w.health = 99;
    for (let i = 0; i < 60 * 45; i++) {
      w.step(1 / 60, { x: 0, y: 0 }, camera); const e = w.boss.foe; told = e.s === 'tell' || e.s === 'dive' ? told + 1 / 60 : told; 
      for (const x of w.events.splice(0)) if (x.type === 'ouch') { assert.ok(w.t - last >= .78, `${mode} ${level}`); last = w.t; if (x.by === e) { assert.ok(told >= .85, `${mode} ${level} after ${told.toFixed(2)} s`); assert.ok(['tower', 'kite', 'double'].includes(level)); } }
      if (e.s === 'in' || e.s === 'aim') told = 0;
    }
  }
});
test('the feast invites a guest of honor every tenth course, in turn, and the night goes on after him', () => {
  assert.deepEqual([9, 19, 29, 39, 49].map((n) => course(n, 4).boss), ['airship', 'tower', 'kite', 'double', 'airship']); assert.equal(course(8, 4).boss, undefined);
  const w = makeWorld({ seed: 6, endless: true, from: 9 }), pilot = makePilot({ skill: 'ace' }), input = { x: 0, y: 0 }; w.start(); assert.equal(w.boss.foe.kind, 'airship');
  for (let i = 0; i < 60 * 240 && !w.offer; i++) { pilot(w, input, camera, 1 / 60); w.health = w.maxHealth; w.step(1 / 60, input, camera); w.events.length = 0; }
  assert.equal(w.act, 9); assert.equal(w.boss, null); assert.equal(w.offer.length, 3); w.pick(w.offer[0]); for (let i = 0; i < 60 * 6; i++) w.step(1 / 60, input, camera); assert.equal(w.act, 10); assert.equal(w.state, 'play');
});
