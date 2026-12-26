// The words of the play screen: one place, one at a time, readable, the important ones first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RANK, READ, makeNotices } from '../src/app/notices.js';
import { threat } from '../src/app/threats.js';
import { STAGES, VERBS, makeStreak, stageOf } from '../src/app/streak.js';
import { GAP, LESSONS, makeLessons } from '../src/app/lessons.js';
import { STEPS, makePractice } from '../src/app/practice.js';
import { BOSSES } from '../src/sim/boss/index.js';
import { STAGES as RULES, TOP } from '../src/sim/chain.js';
import { makeWorld } from '../src/sim/world.js';

const DT = 1 / 30, danger = (id) => ({ id, kind: 'danger', text: id }), lesson = { id: 'suck', kind: 'lesson', text: 'suck' };
const run = (n, seconds, states = []) => { let m; for (let t = 0; t < seconds; t += DT) m = n.draw(DT, states); return m; };

test('danger speaks at once, and what it interrupted gets a second try', () => {
  const n = makeNotices();
  n.say('Bless you', 'event', 2);
  assert.equal(run(n, 0.2).text, 'Bless you');
  assert.equal(n.draw(DT, [danger('bomb')]).id, 'bomb');
  assert.equal(run(n, READ + 0.6).text, 'Bless you');
});
test('everything can be read: whoever is shown stays long enough, unless there is danger', () => {
  const n = makeNotices(), seen = [];
  let last = null, age = 0, clock = 0;
  const lessons = [null, lesson], rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < 9000; i++) {
    clock += DT; if (rnd() < 0.03) n.say('said ' + i, rnd() < 0.5 ? 'event' : 'flavor', 1 + rnd());
    const m = n.draw(DT, [rnd() < 0.02 ? danger('d' + (i % 3)) : null, lessons[Math.floor(clock / 7) % 2]]);
    if (m?.id !== last?.id) { if (last && m?.kind !== 'danger') seen.push(age); age = 0; }
    age += DT; last = m;
  }
  assert.ok(seen.length > 50 && Math.min(...seen) >= READ - 0.05, String(Math.min(...seen)));
});
test('a joke that comes too late is not told', () => {
  const n = makeNotices();
  n.draw(DT, [lesson]); n.say('Return to sender', 'flavor', 1.5);
  run(n, 2, [lesson]);
  assert.equal(run(n, READ + 0.2), null);
});
test('the order is danger, lesson, care, event, flavor', () => {
  const n = makeNotices(); n.say('e', 'event'); n.say('f', 'flavor');
  assert.equal(n.draw(DT, [lesson, danger('x')]).kind, 'danger');
  assert.deepEqual(Object.entries(RANK).sort((a, b) => b[1] - a[1]).map(([k]) => k), ['danger', 'lesson', 'care', 'event', 'flavor']);
});

test('the dragon is not a glider, and every attack of a boss has its own words', () => {
  const w = makeWorld({ level: 'kite' }); w.start();
  Object.assign(w.boss.foe, { s: 'dive', mode: 'dive' });
  assert.equal(threat(w).id, 'swoop'); assert.doesNotMatch(threat(w).text, /[Gg]lider/);
  for (const [kind, volleys] of [['airship', ['pods', 'ballast', 'hatch', 'chairs']], ['tower', ['stomp', 'bomb', 'run']], ['double', ['goop', 'snipe', 'return']]]) {
    assert.ok(BOSSES[kind]);
    const b = makeWorld({ level: kind }); b.start();
    for (const volley of volleys) { Object.assign(b.boss.foe, { volley, wind: 0.5 }); assert.notEqual(threat(b).id, 'boss', volley); }
  }
});
test('lessons only cover threats that exist', () => {
  const known = ['drop', 'cannon', 'bomb', 'net', 'dive', 'goop', 'final', 'swoop', 'knot', 'foot', 'run', 'hatch', 'ballast', 'pods', 'chairs', 'snipe', 'back', 'carrier', 'line', 'lane', 'dirt', 'grab', 'plug', 'music', 'dry', 'gust'];
  for (const l of LESSONS) for (const c of l.covers ?? []) assert.ok(known.includes(c), `${l.id} covers ${c}`);
});

test('never two lessons within ten seconds, whoever walks in', () => {
  for (const level of ['rim', 'parcel']) {
    const learned = [], lessons = makeLessons({ known: () => learned, learn: (id) => learned.push(id) }), w = makeWorld({ level, seed: 3 }), starts = [];
    let last = null, t = 0;
    w.start(); // and somebody new walks in every three seconds
    for (let i = 0; i < 3000; i++) {
      t += DT; if (i % 90 === 0) w.foes.push({ id: i, kind: ['runner', 'brute', 'piper', 'digger'][(i / 90) % 4], t: 1, d: 12, a: 0, p: { x: 12, y: 1, z: 0 }, wind: 0.5, s: ['in', 'in', 'play', 'under'][(i / 90) % 4] });
      if (i % 400 === 399) { w.foes.length = 0; if (last) learned.push(last); }
      lessons.draw(w, DT); const now = lessons.now?.id ?? null;
      if (now && now !== last) starts.push(t); last = now;
    }
    assert.ok(starts.length >= 4, String(starts.length));
    for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= GAP - 0.05, `${starts}`);
  }
});

test('the chain has six words, each harder to earn, and remembers which verbs are in it', () => {
  assert.equal(STAGES.length, 6); assert.equal(stageOf(2), -1); assert.equal(stageOf(1000), 5);
  STAGES.forEach((s, i) => { assert.equal(stageOf(s.from), i); if (i) assert.ok(s.from > STAGES[i - 1].from); });
  // The word on the screen and the multiplier of the rules rise together.
  for (let n = 3; n <= TOP; n++) assert.equal(stageOf(n), RULES.filter((from) => n >= from).length);
  const s = makeStreak(); s.on({ type: 'chain', n: 1, verb: 'acid' }); s.on({ type: 'chain', n: 3, verb: 'goop' });
  assert.deepEqual([...s.used], ['acid', 'goop']); assert.ok([...s.used].every((v) => VERBS.includes(v)));
  s.on({ type: 'chain', n: 1, verb: 'bomb' }); assert.deepEqual([...s.used], ['bomb']);
});

test('the practice corner asks for every verb once, waits for the right answer and cannot be lost', () => {
  const p = makePractice({ level: 'kite', kit: [] }), { world } = p; world.start();
  assert.equal(world.boss, null);
  const answers = { acid: { type: 'snip' }, suck: { type: 'gulp' }, return: { type: 'return', burst: true }, goop: { type: 'gone', by: 'goop' }, focus: { type: 'snipe', foe: {} } };
  assert.deepEqual(STEPS.map((s) => s.id).sort(), Object.keys(answers).sort());
  for (const step of STEPS) {
    for (let i = 0; i < 40; i++) p.draw(0.1);
    assert.equal(p.line.id, 'try-' + step.id); assert.ok(world.foes.length, step.id);
    p.on({ type: 'splash' }); assert.ok(!p.line.done);
    world.health = 1; p.draw(0.1); assert.equal(world.health, world.maxHealth);
    if (step.id === 'suck') world.belly.list = ['runner', 'runner', 'runner'];
    p.on(answers[step.id]); assert.ok(p.line.done, step.id);
  }
  for (let i = 0; i < 60; i++) p.draw(0.1);
  assert.ok(p.finished);
});
