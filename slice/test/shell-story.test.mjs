// The story: every card has its picture, every line has a moment, and nobody has to hunt for the ending.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STORY } from '../src/app/campaign.js';
import { SCENES } from '../src/ui/scenes.js';
import { HOST } from '../src/ui/critters.js';
import { LEVELS } from '../src/sim/levels.js';

test('every story card has a picture and there is no picture without a card', () => {
  assert.deepEqual(Object.keys(SCENES).sort(), STORY.map((s) => s.id).sort());
});

test('a card waits for a level that exists, and the last one for the last level', () => {
  const ids = LEVELS.map((l) => l.id);
  for (const s of STORY) if (s.after) assert.ok(ids.includes(s.after), s.id);
  assert.equal(STORY.at(-1).after, ids.at(-1));
});

test('every level has somebody waiting on its disc of the map', () => {
  for (const { id } of LEVELS) assert.ok(HOST[id], id);
});
