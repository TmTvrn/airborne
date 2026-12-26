import test from 'node:test';
import assert from 'node:assert/strict';
import { DOORS } from '../src/sim/doors.js';
import { LEVELS } from '../src/sim/levels.js';
import { SNACKS } from '../src/sim/kit.js';
import { STORY, LEAF_BONUS, ahead, bind, buy, dayOf, done, feastOpen, finish, finishFeast, fresh, isNew, isOpen, leaves, mend, pack, record, restart, seedOf, setSetting, slots } from '../src/app/campaign.js';

const win = (state, id, more = {}) => finish(state, { id, won: true, score: 100, crumbs: 40, mode: 'proper', goals: [true, false, false], ...more });
const until = (n) => LEVELS.slice(0, n).reduce((s, l) => win(s, l.id).state, fresh());

test('a first start has one open level and nothing else', () => {
  const s = fresh();
  assert.ok(isNew(s));
  assert.deepEqual(LEVELS.filter((l) => isOpen(s, l.id)).map((l) => l.id), ['rim']);
  assert.equal(leaves(s), 0);
});
test('finishing opens the next level, keeps leaves over runs and never takes one away', () => {
  let { state, gain } = win(fresh(), 'rim', { goals: [true, true, false] });
  assert.deepEqual(gain.leaves, [0, 1]);
  assert.equal(gain.crumbs, 40 + 2 * LEAF_BONUS);
  assert.equal(gain.opened.id, 'parcel');
  assert.ok(isOpen(state, 'parcel') && !isOpen(state, 'airship'));
  ({ state, gain } = win(state, 'rim', { goals: [true, false, true], score: 50, mode: 'ferocious' }));
  assert.deepEqual(gain.leaves, [2]);
  assert.equal(gain.best, false);
  assert.equal(gain.opened, null);
  assert.deepEqual(record(state, 'rim'), { leaves: [true, true, true], best: 100, crown: true });
  assert.equal(ahead(state).id, 'parcel');
});
test('a side door opens with its level, keeps its own leaves and leads nowhere else', () => {
  assert.ok(DOORS.length > 0);
  for (const door of DOORS) {
    const n = LEVELS.findIndex((l) => l.id === door.after); assert.ok(n >= 0, door.id); assert.ok(!isOpen(until(n), door.id)); assert.ok(isOpen(until(n + 1), door.id));
    assert.equal(win(until(n), door.after).gain.door.id, door.id);
    const { state, gain } = win(until(n + 1), door.id, { goals: [true, true, false] });
    assert.deepEqual([gain.opened, gain.door, gain.story], [null, null, null]); assert.equal(leaves(state), n + 3); assert.equal(ahead(state).id, ahead(until(n + 1)).id);
    assert.deepEqual(mend(JSON.parse(JSON.stringify(state))).levels[door.id], state.levels[door.id]);
  }
});
test('losing gives a few crumbs and no progress', () => {
  const { state, gain } = finish(fresh(), { id: 'rim', won: false, score: 900, crumbs: 40, goals: [true, true, true] });
  assert.equal(gain.crumbs, 10);
  assert.equal(leaves(state), 0);
  assert.ok(!isOpen(state, 'parcel'));
});
test('each place ends with its story card, shown once', () => {
  const s = until(2), first = win(s, 'airship');
  assert.equal(first.gain.story, 'follow');
  assert.equal(win({ ...first.state, seen: ['follow'] }, 'airship').gain.story, null);
  for (const card of STORY) assert.ok(!card.after || LEVELS.find((l) => l.id === card.after).boss, card.id);
});
test('snacks cost crumbs, two fit in the bib, three after the windy side', () => {
  let s = { ...until(3), crumbs: 1e4 };
  assert.equal(buy({ ...s, crumbs: 59 }, 'noodle').owned.length, 0);
  for (const id of ['noodle', 'dough', 'mint']) s = buy(s, id);
  assert.equal(s.crumbs, 1e4 - 60 - 60 - 90);
  assert.equal(buy(s, 'mint'), s);
  assert.deepEqual(s.packed, ['noodle', 'dough']);
  assert.deepEqual(pack(s, 'mint').packed, ['dough', 'mint']);
  assert.deepEqual(pack(s, 'noodle').packed, ['dough']);
  assert.equal(pack(s, 'soda'), s);
  assert.equal(slots(s), 2);
  assert.equal(slots(until(9)), 3);
});
test('the feast opens after the second place and keeps its own bests, the daily only for its day', () => {
  assert.ok(!feastOpen(until(5)) && feastOpen(until(6)));
  let s = finishFeast(until(6), { score: 700, courses: 9, crumbs: 20 }).state;
  s = finishFeast(s, { score: 300, courses: 12, crumbs: 0 }).state;
  assert.deepEqual(s.endless, { best: 700, courses: 12 });
  s = finishFeast(s, { score: 500, day: '2026-01-01' }).state;
  assert.equal(finishFeast(s, { score: 400, day: '2026-01-01' }).gain.best, false);
  assert.deepEqual(finishFeast(s, { score: 400, day: '2026-01-02' }).state.daily, { day: '2026-01-02', best: 400 });
  assert.equal(dayOf(new Date(2026, 0, 5)), '2026-01-05');
  assert.notEqual(seedOf('2026-01-05'), seedOf('2026-01-06'));
});
test('any old or broken save becomes a usable state', () => {
  for (const junk of [null, 7, 'x', [], { levels: 3, owned: 'noodle', settings: [], daily: null }, { crumbs: NaN, endless: 4 }, { settings: { keys: { acid: [1, 2] }, master: 'loud', quality: 'ultra' } }]) assert.deepEqual(mend(junk), fresh());
  const s = mend({ v: 1, crumbs: 12.7, levels: { rim: { leaves: 2, best: 90 }, gone: { leaves: 3 } }, owned: ['noodle', 'noodle', 'cheese'], packed: ['noodle', 'mint'], mode: 'gentle', settings: { master: 9, shake: 0 } });
  assert.deepEqual(record(s, 'rim').leaves, [true, true, false]);
  assert.equal(s.levels.gone, undefined);
  assert.deepEqual([s.crumbs, s.owned, s.packed, s.mode, s.settings.master, s.settings.shake], [12, ['noodle'], ['noodle'], 'gentle', 1, 0]);
  const whole = { ...until(12), owned: SNACKS.map((x) => x.id), packed: ['noodle', 'mint', 'soda'] };
  assert.deepEqual(mend(JSON.parse(JSON.stringify(whole))), whole);
  assert.ok(LEVELS.every((l) => done(whole, l.id)));
});
test('a key given twice swaps places instead of leaving somebody without', () => {
  const s = bind(fresh(), 'suck', 0, 'Mouse0');
  assert.equal(s.settings.keys.suck[0], 'Mouse0');
  assert.equal(s.settings.keys.acid[0], 'KeyF');
  assert.equal(setSetting(s, 'aim', 90).settings.aim, 2);
});
test('starting from nothing keeps the house rules and the trophies, and nothing else', () => {
  let state = mend({ levels: { rim: { leaves: [true, true, false], best: 5 } }, crumbs: 90, seen: ['smell'], deeds: ['shoes'], mode: 'gentle' });
  state = bind(setSetting(state, 'music', 0.2), 'suck', 0, 'KeyQ');
  const again = restart(state);
  assert.ok(isNew(again)); assert.equal(again.crumbs, 0); assert.deepEqual(again.deeds, ['shoes']); assert.equal(again.mode, 'gentle');
  assert.deepEqual(again.settings, state.settings);
});
