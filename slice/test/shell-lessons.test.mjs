import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, makeLessons } from '../src/app/lessons.js';
import { fresh, learn, mend } from '../src/app/campaign.js';
import { makeWorld } from '../src/sim/world.js';

const book = (learned = []) => ({ learned, lessons: makeLessons({ known: () => learned, learn: (id) => learned.push(id) }) });
const quiet = () => { const w = makeWorld({ level: 'parcel' }); w.start(); w.events.length = 0; w.foes.length = 0; return w; };
const foe = (more) => ({ id: 1, t: 1, d: 30, a: 0, p: { x: 30, y: 1, z: 0 }, wind: 0, s: 'in', ...more });

test('every lesson names real actions, and every kind of trouble finds its line', () => {
  for (const l of LESSONS) for (const [, name] of l.text.matchAll(/\[(\w+)\]/g)) assert.ok(['acid', 'goop', 'suck', 'focus'].includes(name), l.id);
  const { lessons } = book(), w = quiet(), says = (setup) => { const x = Object.assign(quiet(), {}); setup(x); lessons.reset(); lessons.draw(x, 0.1); return lessons.now?.id; };
  assert.equal(says(() => {}), undefined);
  assert.equal(says((x) => x.foes.push(foe({ kind: 'floater', sail: true }))), 'acid');
  assert.equal(says((x) => x.foes.push(foe({ kind: 'runner' }))), 'goop');
  assert.equal(says((x) => x.foes.push(foe({ kind: 'runner', d: 9 }))), 'suck');
  assert.equal(says((x) => x.foes.push(foe({ kind: 'hauler', load: 'ram', d: 60 }))), 'focus');
  assert.equal(says((x) => x.foes.push(foe({ kind: 'roof', roof: 1 }))), 'roof');
  assert.equal(says((x) => x.foes.push(foe({ kind: 'digger', s: 'under' }))), 'digger');
  assert.equal(says((x) => x.foes.push(foe({ kind: 'piper', s: 'play', d: 50 }))), 'piper');
  assert.equal(says((x) => { x.plug = 2; }), 'plug');
  assert.ok(w);
});
test('a lesson is praised once, kept, and never given again', () => {
  const { lessons, learned } = book(), w = quiet();
  w.foes.push(foe({ kind: 'runner', d: 9 }));
  lessons.draw(w, 0.1);
  lessons.on({ type: 'gulp', foe: w.foes[0] }, w);
  assert.ok(lessons.now.done);
  assert.deepEqual(learned, ['suck']);
  for (let i = 0; i < 20; i++) lessons.draw(w, 0.1);
  assert.equal(lessons.now, null);
});
test('whoever can do it already is never told', () => {
  const { lessons, learned } = book(), w = quiet();
  lessons.on({ type: 'strip', foe: foe({ kind: 'roof' }) }, w);
  assert.deepEqual(learned, ['roof']);
  w.foes.push(foe({ kind: 'roof', roof: 1 }));
  lessons.draw(w, 0.1);
  assert.equal(lessons.now, null);
});
test('the save remembers what was learned, and can be asked to forget', () => {
  const s = learn(learn(fresh(), 'suck'), 'suck');
  assert.deepEqual(mend(JSON.parse(JSON.stringify(s))).taught, ['suck']);
  assert.deepEqual(mend({ ...s, taught: ['suck', 'algebra'] }).taught, ['suck']);
  assert.deepEqual(learn(s).taught, []);
});
