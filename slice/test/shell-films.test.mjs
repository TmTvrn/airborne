// Little films, parcels and pairs: what is shown when, and that nobody ever has to wait for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, mend, setSetting, watched } from '../src/app/campaign.js';
import { makeFalls } from '../src/app/falls.js';
import { ending, overture, wanted } from '../src/app/films.js';
import { pairsIn, pairsOf } from '../src/app/pairs.js';
import { eveningOf } from '../src/app/campaign.js';
import { COMBOS, SNACKS } from '../src/sim/kit.js';

const all = () => true;
test('a film is shown once, always, or never', () => {
  const seen = watched(fresh(), 'rim');
  assert.deepEqual(wanted(fresh(), overture('rim'), all), ['rim']);
  assert.deepEqual(wanted(seen, overture('rim'), all), []);
  assert.deepEqual(wanted(setSetting(seen, 'films', 'always'), overture('rim'), all), ['rim']);
  assert.deepEqual(wanted(setSetting(fresh(), 'films', 'never'), overture('rim'), all), []);
  assert.deepEqual(wanted(fresh(), overture('rim'), () => false), [], 'a film nobody has made yet is no film');
});
test('a boss makes an entrance, the last evening has two, and every place ends in its own way', () => {
  assert.deepEqual(overture('airship'), ['boss:airship']);
  assert.deepEqual(overture('double'), ['finale', 'boss:double']);
  assert.deepEqual([ending(eveningOf('rim'), true), ending(eveningOf('kite'), false)], [['won:glade'], ['lost:storm']]);
});
test('what has been seen survives the save, nonsense does not', () => {
  assert.deepEqual(mend(JSON.parse(JSON.stringify(watched(fresh(), 'won:glade')))).films, ['won:glade']);
  assert.deepEqual(mend({ films: ['rim', 'rim', 3, '<b>', null] }).films, ['rim']);
  assert.equal(mend({ settings: { films: 'sometimes' } }).settings.films, 'new');
});
test('defeats are counted by the place they happened, and forgotten when it is won', () => {
  const f = makeFalls();
  assert.equal(f.lost('rim', 0), 1); assert.equal(f.lost('rim', { act: 2 }), 1); assert.equal(f.lost('rim', { act: 2 }), 2);
  assert.deepEqual([f.at('rim', 0), f.at('rim', 2), f.row], [1, 2, 3]);
  assert.equal(f.at('parcel', 2), 0); assert.equal(f.row, 0);
  f.lost('parcel', 0); f.won(); assert.equal(f.at('parcel', 0), 0);
});
test('every pair is told from both sides, the one at hand first', () => {
  for (const c of COMBOS) for (const id of c.of) assert.ok(pairsOf(id).some((p) => p.name === c.name));
  for (const s of SNACKS) assert.ok(pairsOf(s.id).length, s.id);
  assert.equal(pairsOf('popcorn', ['soda'])[0].name, 'Fireworks');
  assert.deepEqual(pairsIn(['noodle', 'mint', 'fizz']).map((c) => c.id), ['burps']);
});
