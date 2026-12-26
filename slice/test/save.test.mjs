import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSave } from '../src/app/save.js';
import { fresh } from '../src/app/campaign.js';

const shelf = (data = {}) => ({ data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } });

test('the newest whole copy wins and a broken one costs at most the last step', () => {
  const box = shelf(), save = makeSave([box]);
  assert.deepEqual(save.load(), fresh());
  save.write({ ...fresh(), crumbs: 1 });
  save.write({ ...fresh(), crumbs: 2 });
  assert.equal(makeSave([box]).load().crumbs, 2);
  const newest = Object.keys(box.data).find((k) => JSON.parse(box.data[k]).n === 2);
  box.data[newest] = box.data[newest].slice(0, 60);
  assert.equal(makeSave([box]).load().crumbs, 1);
  // A copy that was edited no longer matches its sum.
  box.data[newest] = JSON.stringify({ n: 9, sum: 1, text: '{"crumbs":999999}' });
  const again = makeSave([box]);
  assert.equal(again.load().crumbs, 1);
  again.write({ ...fresh(), crumbs: 3 });
  assert.equal(makeSave([box]).load().crumbs, 3);
});
test('without a place to save the game still starts', () => {
  const locked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); } };
  for (const places of [[], [null], [locked]]) {
    const save = makeSave(places);
    assert.deepEqual(save.load(), fresh());
    assert.equal(save.write(fresh()), false);
  }
});
test('the file on disk is believed first, the browser copy only when no file is whole', () => {
  const disk = shelf(), browser = shelf(), save = makeSave([disk, browser]);
  save.write({ ...fresh(), crumbs: 1 }); save.write({ ...fresh(), crumbs: 2 });
  // The cloud brought an older evening from another computer. It is a file, so it counts.
  const elsewhere = shelf(); makeSave([elsewhere]).write({ ...fresh(), crumbs: 7 });
  assert.equal(makeSave([elsewhere, browser]).load().crumbs, 7);
  for (const k of Object.keys(disk.data)) disk.data[k] = '{broken';
  const again = makeSave([disk, browser]);
  assert.equal(again.load().crumbs, 2);
  again.write({ ...fresh(), crumbs: 3 });
  assert.equal(makeSave([disk]).load().crumbs, 3);
  // A disk that refuses costs nothing as long as the browser remembers.
  const full = { getItem: () => null, setItem() { throw new Error('full'); } };
  const spare = makeSave([full, browser]); spare.load();
  assert.equal(spare.write({ ...fresh(), crumbs: 4 }), true);
  assert.equal(makeSave([full, browser]).load().crumbs, 4);
});
