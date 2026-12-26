// The parts of the desktop shell that need no window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { allowed } from '../fence.js';
import { makePlace, settle } from '../place.js';
import { makeShelf } from '../shelf.js';
import { makeSteam } from '../steam.js';

const folder = (t) => { const at = mkdtempSync(join(tmpdir(), 'airborne-')); t.after(() => rmSync(at, { recursive: true })); return at; };

test('the save comes back, and only its two files can be written', (t) => {
  const at = join(folder(t), 'saves'), shelf = makeShelf(at);
  assert.deepEqual(shelf.load(), {});
  assert.equal(shelf.write('airborne.a', 'one'), true);
  assert.equal(shelf.write('airborne.b', 'two'), true);
  assert.deepEqual(makeShelf(at).load(), { 'airborne.a': 'one', 'airborne.b': 'two' });
  for (const [slot, text] of [['../../etc/passwd', 'x'], ['airborne.c', 'x'], ['airborne.a', { evil: 1 }], ['airborne.a', 'x'.repeat(2 << 20)]]) assert.equal(shelf.write(slot, text), false);
  assert.deepEqual(readdirSync(at).sort(), ['airborne.a.json', 'airborne.b.json']);
});
test('a folder that cannot be written is an answer, not a crash', (t) => {
  const at = join(folder(t), 'file'); writeFileSync(at, '');
  assert.equal(makeShelf(at).write('airborne.a', 'one'), false);
});
test('the window comes back where it was, or to the middle when that screen is gone', () => {
  const one = { x: 0, y: 0, width: 1920, height: 1040 }, two = { x: 1920, y: 0, width: 2560, height: 1400 }, was = { x: 2100, y: 100, width: 1600, height: 900, fullscreen: false };
  assert.deepEqual(settle(was, [one, two]), { ...was, maximized: false });
  const back = settle(was, [one]);
  assert.deepEqual([back.x, back.y, back.width], [160, 70, 1600]);
  for (const raw of [null, 'x', [], { width: 'a', x: NaN }]) { const s = settle(raw, [one]); assert.ok(s.fullscreen && s.width >= 960 && s.x >= 0 && s.y >= 0); }
  const deck = settle({ width: 3000, height: 2000, x: 0, y: 0 }, [{ x: 0, y: 0, width: 1280, height: 800 }]);
  assert.deepEqual([deck.width, deck.height], [1280, 800]);
});
test('a broken window file is a first start', (t) => {
  const file = join(folder(t), 'window.json'); writeFileSync(file, '{"x":');
  const place = makePlace(file), area = { x: 0, y: 0, width: 1920, height: 1080 };
  assert.equal(place.load([area], area).fullscreen, true);
  place.save({ x: 5, y: 6, width: 1000, height: 600, fullscreen: false, maximized: true });
  assert.deepEqual(place.load([area], area), { x: 5, y: 6, width: 1000, height: 600, fullscreen: false, maximized: true });
});
test('nothing but the game itself is let through', () => {
  for (const url of ['airborne://game/', 'data:image/png;base64,xx', 'blob:airborne://game/1']) assert.ok(allowed(url), url);
  for (const url of ['https://example.com/', 'http://localhost:1/', 'file:///etc/passwd', 'airborne://game.evil/', 'ws://x/']) assert.ok(!allowed(url), url);
});
test('without Steam nothing happens, with Steam every trophy arrives once', async () => {
  const none = await makeSteam({ env: {}, fetchLibrary: () => assert.fail('must not even look') });
  assert.equal(none.here, false); assert.equal(none.deed('DEED_SHOES'), false);
  const missing = await makeSteam({ env: { SteamAppId: '480' }, fetchLibrary: async () => { throw new Error('not installed'); } });
  assert.equal(missing.here, false);
  const got = [], library = { init: (id) => { assert.equal(id, 480); return { achievement: { isActivated: (n) => n === 'DEED_SHIP', activate: (n) => got.push(n) } }; } };
  const steam = await makeSteam({ env: { SteamAppId: '480' }, fetchLibrary: async () => library });
  for (const n of ['DEED_SHOES', 'DEED_SHOES', 'DEED_SHIP', 'nonsense']) steam.deed(n);
  assert.deepEqual(got, ['DEED_SHOES']);
});
