import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENINGS, approach, closest, finishFeast, fresh, inARow, mend, wish } from '../src/app/campaign.js';
import { advice } from '../src/app/advice.js';
import { dishOf } from '../src/app/dish.js';
import { measure, reminder, standing } from '../src/app/goals.js';
import { DOORS } from '../src/sim/doors.js';
import { LEVELS } from '../src/sim/levels.js';

test('every goal but the first can say how far it is, and agrees with the rules', () => {
  for (const l of EVENINGS) l.goals.forEach((g, i) => {
    const m = measure(g); if (!i) return assert.equal(m, null);
    assert.ok(m, `${l.id}: ${g.id}`);
    assert.equal(g.test({ [m.key]: m.of }, {}), true); assert.equal(g.test({ [m.key]: m.of + (m.limit ? 1 : -1) }, {}), false, `${l.id}: ${g.id}`);
  });
});
test('the reminder names the nearest goal, then one that can still be lost', () => {
  const { goals } = LEVELS[0], eat = measure(goals[2]);
  assert.match(reminder(goals, { eaten: eat.of - 1, hits: 0 }), new RegExp(`^Eat .*: ${eat.of - 1} of ${eat.of}$`));
  assert.match(reminder(goals, { eaten: 0, hits: 0 }), /0 so far/); assert.equal(reminder(goals, { eaten: 0, hits: 9 }), '');
  assert.equal(standing(goals[2], { eaten: 999 }).text, `${eat.of} of ${eat.of}`);
});
test('the nearest attempt is kept, also in the save, and never gets worse', () => {
  let s = approach(fresh(), 'rim', { eaten: 9, hits: 3 }); s = approach(s, 'rim', { eaten: 4 });
  assert.match(closest(s, 'rim', 2), /^9 of/); assert.equal(closest(s, 'rim', 1), '');
  assert.deepEqual(mend(JSON.parse(JSON.stringify(s))), s);
});
test('there is always something to look forward to', () => {
  const all = (list, leaves, crown = false) => Object.fromEntries(list.map((l) => [l.id, { leaves, best: 1, crown }])), full = [true, true, true];
  assert.deepEqual(wish(fresh()), { id: 'rim', kind: 'on' });
  assert.deepEqual(wish(mend({ levels: all(LEVELS, full) })), { id: DOORS[0].id, kind: 'door' });
  assert.deepEqual(wish(mend({ levels: { ...all(EVENINGS, full), loom: { leaves: [true, false, true] } } })), { id: 'loom', kind: 'leaf' });
  assert.equal(wish(mend({ levels: all(EVENINGS, full) })).kind, 'crown'); assert.equal(wish(mend({ levels: all(EVENINGS, full, true) })).kind, 'feast');
});
test('the dish of the day: one name for everybody, and days in a row', () => {
  assert.equal(dishOf('2026-01-02'), dishOf('2026-01-02')); assert.ok(new Set(Array.from({ length: 28 }, (_, i) => dishOf(`2026-02-${String(i + 1).padStart(2, '0')}`))).size > 24);
  const eat = (s, day, score = 5) => finishFeast(s, { score, day }).state;
  let s = eat(eat(eat(fresh(), '2026-02-27'), '2026-02-28', 90), '2026-02-28');
  assert.deepEqual(s.regular, { row: 2, best: 90 }); assert.equal(inARow(s, '2026-03-01'), 2); assert.equal(inARow(s, '2026-03-02'), 0);
  assert.equal(eat(s, '2026-03-01').regular.row, 3); assert.equal(eat(s, '2026-03-05').regular.row, 1);
});
test('whoever is carried out hears whose fault it was and what helps', () => {
  assert.match(advice({ Runner: 1, Piper: 3 }), /^Mostly the Piper’s fault\. A longshot/); assert.match(advice({ 'The Long Argument': 1 }), /^Mostly The Long/); assert.equal(advice({}), '');
});
