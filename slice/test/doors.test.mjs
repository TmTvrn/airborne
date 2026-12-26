// The side doors: every one changes a rule, and nothing of it stays behind on an ordinary evening.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { CAMERA } from '../src/core/config.js';
import { frameCamera } from '../src/core/framing.js';
import { DOORS } from '../src/sim/doors.js';
import { course } from '../src/sim/feast.js';
import { plain, TWISTS } from '../src/sim/house.js';
import { COMBOS, SNACKS } from '../src/sim/kit.js';
import { LEVELS, levelOf } from '../src/sim/levels.js';
import { makeWorld } from '../src/sim/world.js';
import { play } from '../tools/balance.mjs';

const camera = new PerspectiveCamera(CAMERA.fov, 16 / 9, .5, 260);
camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld(); frameCamera(camera, 16 / 9);
/** A door where nobody arrives by himself. */
function stage(level, options = {}) {
  const w = makeWorld({ seed: 4, level, ...options, ...(levelOf(level).boss ? {} : { acts: [{ name: 'Empty', list: [[999, 'runner', 1]] }] }) }); w.start(); w.actT = -9999; const seen = [];
  const run = (seconds, input = {}, at) => { for (let i = 0; i < seconds * 60; i++) { const q = at ? (at.p ?? at).clone().project(camera) : { x: .2, y: -.1 }; w.step(1 / 60, { x: q.x, y: q.y, ...input }, camera); seen.push(...w.events.splice(0)); } };
  return { w, run, seen, count: (type) => seen.filter((e) => e.type === type).length };
}

test('eight doors, two in every place, each opened by a level of that place and none of them on the way to the end', () => {
  assert.equal(DOORS.length, 8); assert.equal(new Set(DOORS.map((d) => d.twist)).size, 8);
  for (const place of ['glade', 'lantern', 'storm', 'heart']) assert.equal(DOORS.filter((d) => d.place === place).length, 2);
  for (const d of DOORS) {
    d.acts.forEach((a) => a.list?.forEach(([at], i, all) => assert.ok(!i || at >= all[i - 1][0], `${d.id}: ${a.name}`))); assert.ok(d.door && d.rule && d.line && d.idea && d.goals.length === 3 && d.goals[0].id === 'done' && d.acts.length >= 3, d.id); const l = LEVELS.find((x) => x.id === d.after);
    assert.equal(l.place, d.place); assert.equal(l.n, d.n); assert.ok(!LEVELS.some((x) => x.id === d.id)); assert.equal(levelOf(d.id), d); assert.ok(TWISTS[d.twist]);
  }
});
test('every door can be won, in one and a half to four minutes', () => { for (const d of DOORS) { const r = play({ level: d.id, skill: 'ace', seed: 33 }); assert.ok(r.won, d.id); assert.ok(r.w.t > 85 && r.w.t < 240, `${d.id} ${r.w.t}`); } });
test('an ordinary evening has the ordinary rules', () => { const w = makeWorld({ level: 'rim' }); w.start(); assert.deepEqual(w.rules, plain()); assert.ok(!w.events.some((e) => e.type === 'rules')); });
test('All You Can Eat: nothing but the nose works, and a brute fits once you are big enough', () => {
  const { w, run, count } = stage('buffet'), e = w.spawn('brute', { a: 0, d: 24, stop: 24 }); run(1, { acid: true, goop: true }, e); assert.equal(w.shots.length, 0); assert.equal(w.nose.charge, 0);
  run(1.5, { suck: true }, e); assert.ok(!e.dead && !e.pull); for (let i = 0; i < 70; i++) { w.spawn('runner', { a: 0, d: 14 }); run(.2, { suck: true }, e); } assert.ok(w.rules.size >= 3, `size ${w.rules.size}`); run(3, { suck: true }, e); assert.ok(e.dead); assert.ok(count('grow') >= 3);
});
test('All You Can Eat: the pink ones make you cough', () => { const { w, run, count } = stage('buffet'); w.spawn('captain', { a: 0, d: 14 }); run(1, { suck: true }, w.foes[0]); assert.equal(count('cough'), 1); const e = w.spawn('runner', { a: 0, d: 13, daze: 9 }); run(.2, { suck: true }, e); assert.ok(!e.pull); });
test('Boing: the ball goes where you point, on the beat it goes wide, and left alone it is gone and costs a heart', () => {
  const { w, run, count } = stage('boing'); run(2.2); const b = w.rules.ball; assert.ok(b && w.shots.includes(b)); while (b.left > .1) run(1 / 60); run(1 / 60, { goop: true }); run(.4); assert.equal(count('beat'), 1); assert.ok(b.super);
  run(2, {}, { p: b.p.clone().set(20, 0, 14) }); assert.ok(b.p.z > 6, `${b.p.z}`); run(12); assert.ok(w.health < w.maxHealth); assert.ok(count('bounce') > 4);
});
test('Lights Out: who stands in the dark cannot be aimed at, and light makes them blink', () => {
  const { w, run, count } = stage('lights'), e = w.spawn('brute', { a: 0, d: 32, stop: 32, timer: -99 }); run(1, {}, e); assert.ok(e.lit < .3); assert.equal(w.nose.locked, null);
  w.splats.push({ p: e.p.clone().setY(.1), r: 5, t: 0 }); run(.4, {}, e); assert.ok(e.lit > .8); assert.equal(w.nose.locked, e); assert.equal(count('blink'), 1);
});
test('Snowball: it picks up whoever stands in the way, acid peels, a full Return bowls it apart', () => {
  const { w, run, count } = stage('snowball'); w.call('snowball', 8, { a: 0 }); run(.1); const b = w.rules.snow[0]; assert.equal(b.n, 8); for (let i = 0; i < 4; i++) w.spawn('runner', { a: b.a, d: b.d, daze: 9 }); run(.4); assert.ok(b.n >= 11, `${b.n}`); assert.equal(w.foes.filter((e) => e.ball === b).length, b.n);
  const e = w.foes.find((x) => x.ball === b); for (let i = 0; i < 4; i++) w.harm(e, .34, 'acid'); assert.equal(e.ball, null); assert.ok(!e.dead); b.d = 24; run(.1); w.belly.list.push('runner', 'runner', 'runner', 'runner'); w.belly.ready = true; run(1.05, { goop: true }, { p: b.p.clone().setY(0) }); run(2.5, {}, b); assert.ok(b.dead && count('thaw') === 1);
});
test('Pass It On: goop does no harm, one match lights one, and the rest is up to them', () => {
  const { w, run, seen } = stage('fuse'), row = Array.from({ length: 10 }, (_, i) => w.spawn('runner', { a: (i - 5) * .13, d: 30, daze: 9 })); assert.ok(w.harm(row[0], 9, 'goop')); assert.ok(!row[0].dead); assert.equal(w.rules.meter.value, 3);
  w.harm(row[0], .3, 'acid'); assert.ok(row[0].fuse > 0); assert.equal(w.rules.meter.value, 2); run(5); assert.ok(row.every((e) => e.dead)); assert.equal(seen.find((e) => e.type === 'blast').n, 10); assert.equal(w.stats.hits, 0);
});
test('Match Point: a ball breathed in can be sent back, and a point needs a place where nobody stands', () => {
  const { w, run, count } = stage('tennis'); const e = w.boss.foe; for (let i = 0; i < 60 * 9 && !w.nose.borrowed; i++) { const x = w.throws.find((t) => t.goop); run(1 / 60, { suck: !!x && x.p.x < 26 }, x ?? e); } assert.ok(w.nose.borrowed); assert.ok(!e.dead);
  e.a = -.6; const at = { p: e.p.clone().set(28, 0, 18) }; run(.1, {}, at); e.a = -.6; while (w.nose.charge < 1) { e.a = -.6; run(1 / 60, { goop: true }, at); } run(2.5, {}, at); assert.equal(count('point'), 1); assert.equal(w.rules.tennis.you, 1);
});
test('Bless You: the longer you hold it the more it takes along, and held too long it costs a heart', () => {
  const blow = (seconds) => { const { w, run } = stage('bless'); for (let i = 0; i < 12; i++) w.spawn('runner', { a: (i - 6) * .1, d: 40 + i % 3, daze: 99 }); run(seconds, { suck: true }, w.foes[6]); run(.3); return w; };
  assert.ok(blow(.6).stats.splat < blow(1.7).stats.splat); const late = blow(3.4); assert.equal(late.stats.splat, 0); assert.equal(late.stats.hits, 1);
});
test('Mind the Smallest One: nobody aims next to him, no pointer finds him, and touching him costs a heart', () => {
  const { w, run } = stage('cake'); w.call('small', 1, { side: -1, d: 24 }); const he = w.rules.cake.foe; run(4, {}, he); assert.notEqual(w.nose.locked, he); const e = w.spawn('brute', { a: he.a, d: he.d + 4, stop: he.d + 4, timer: 9 }); run(.5); assert.ok(!e.wind); assert.ok(w.stats.hellos >= 1);
  const before = w.health; w.harm(he, 9, 'goop'); assert.equal(w.health, before - 1); assert.ok(!he.dead); assert.equal(w.stats.slips, 1); w.harm(he, 9, 'goop'); assert.equal(w.health, before - 1);
});
test('the feast borrows rules for one course and gives them back', () => {
  const list = Array.from({ length: 30 }, (_, n) => course(n, 5)); assert.equal(list.filter((c) => c.rules).length, 6); assert.equal(new Set(list.slice(0, 20).filter((c) => c.rules).map((c) => c.rules)).size, 4); assert.ok(!list.some((c) => c.rules === 'tennis'));
  const w = makeWorld({ seed: 5, endless: true, from: 2 }); w.start(); assert.equal(w.rules.id, course(2, 5).rules); const v = makeWorld({ seed: 5, endless: true, from: 3 }); v.start(); assert.equal(v.rules.id, null);
});
test('every snack has somebody it was made for, and each pair does what it says', () => {
  for (const s of SNACKS) assert.ok(COMBOS.some((c) => c.of.includes(s.id)), s.id); const kit = (id) => COMBOS.find((c) => c.id === id).of, one = (id, options) => stage('rim', { kit: kit(id), ...options });
  { const { w, run } = one('fireworks'); w.belly.list.push('runner', 'runner', 'runner'); w.belly.ready = true; run(1.05, { goop: true }); let most = 0; for (let i = 0; i < 90; i++) { run(1 / 60); most = Math.max(most, w.shots.filter((s) => s.child).length); } assert.equal(most, 6); }
  { const { w, run } = one('pinball'); const row = [0, 1, 2, 3].map((i) => w.spawn('runner', { a: i * .3 - .3, d: 48, daze: 9 })); run(.75, { focus: true }, row[0]); run(.1, {}, row[0]); assert.equal(row.filter((e) => e.dead).length, 4); }
  { const { w, run } = one('revenge'); w.belly.list.push('runner', 'runner'); w.belly.ready = true; const e = w.spawn('runner', { a: 0, d: 10 }); run(4, {}, e); assert.equal(w.health, w.maxHealth); assert.ok(w.stats.returned > 0); }
  { const { w, run } = one('flypaper'); const e = w.spawn('runner', { a: 0, d: 30, daze: 9 }); w.splats.push({ p: e.p.clone().setY(.1).add({ x: 0, y: 0, z: 9 }), r: 4, t: 0 }); run(1.5); assert.ok(Math.abs(e.p.z - 9) < 5, `${e.p.z}`); }
});
