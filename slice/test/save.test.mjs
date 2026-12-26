import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSave } from '../src/app/save.js';
import { fresh } from '../src/app/campaign.js';

const shelf = (data = {}) => ({ data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } });

test('the newest whole copy wins and a broken one costs at most the last step', () => {
  const box = shelf(), save = makeSave(box);
  assert.deepEqual(save.load(), fresh());
  save.write({ ...fresh(), crumbs: 1 });
  save.write({ ...fresh(), crumbs: 2 });
  assert.equal(makeSave(box).load().crumbs, 2);
  const newest = Object.keys(box.data).find((k) => JSON.parse(box.data[k]).n === 2);
  box.data[newest] = box.data[newest].slice(0, 60);
  assert.equal(makeSave(box).load().crumbs, 1);
  // A copy that was edited no longer matches its sum.
  box.data[newest] = JSON.stringify({ n: 9, sum: 1, text: '{"crumbs":999999}' });
  const again = makeSave(box);
  assert.equal(again.load().crumbs, 1);
  again.write({ ...fresh(), crumbs: 3 });
  assert.equal(makeSave(box).load().crumbs, 3);
});
test('without a place to save the game still starts', () => {
  const locked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); } };
  for (const s of [null, locked]) {
    const save = makeSave(s);
    assert.deepEqual(save.load(), fresh());
    assert.equal(save.write(fresh()), false);
  }
});
