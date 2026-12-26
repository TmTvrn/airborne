import test from 'node:test';
import assert from 'node:assert/strict';
import { choose } from '../src/ui/nav.js';
import { remark } from '../src/ui/remarks.js';
import { glyph, keyName } from '../src/ui/glyphs.js';
import { KEYS } from '../src/app/campaign.js';
import { LEVELS } from '../src/sim/levels.js';
import { SNACKS } from '../src/sim/kit.js';
import { DOORS } from '../src/sim/doors.js';
import { gauge } from '../src/ui/house.js';
import { makeWorld } from '../src/sim/world.js';
import { STOPS, ledges } from '../src/ui/panorama.js';
import { HOST } from '../src/ui/critters.js';

const box = (name, left, top, width = 100, height = 30) => ({ name, box: { left, top, width, height } });
test('focus moves to what lies in the direction pressed, and lists run around', () => {
  const list = [box('a', 0, 0), box('b', 0, 50), box('wide', 0, 100, 400), box('right', 300, 50)];
  const from = (name, way) => choose(list.find((x) => x.name === name).box, list.filter((x) => x.name !== name), way)?.name;
  assert.equal(from('a', 'down'), 'b');
  assert.equal(from('b', 'down'), 'wide');
  assert.equal(from('b', 'right'), 'right');
  assert.equal(from('right', 'down'), 'wide');
  assert.equal(from('wide', 'down'), 'a');
  assert.equal(from('right', 'right'), undefined);
});
test('there is something to say about every way to play', () => {
  const stats = { hits: 2, eaten: 9, bestChain: 5, verbs: {} }, run = { won: true, mode: 'proper', health: 4, stats };
  const said = new Set();
  for (const more of [{}, { won: false }, { won: false, boss: true }, { won: false, stats: { ...stats, eaten: 0 } }, { feast: true, courses: 12 }, { feast: true, courses: 3 }, { health: 1 }, { stats: { ...stats, hits: 0 } }, { stats: { ...stats, verbs: { goop: 40, acid: 2 } } }, { stats: { ...stats, verbs: { vacuum: 40, acid: 2 } } }]) said.add(remark({ ...run, ...more }, 0));
  assert.equal(said.size, 10);
  for (const pick of [0, 0.5, 0.999]) assert.ok(remark(run, pick).length > 10);
});
test('prompts speak the language of the device', () => {
  assert.equal(glyph('acid', 'keys', KEYS), 'Left mouse');
  assert.equal(glyph('suck', 'keys', { ...KEYS, suck: ['', 'KeyQ'] }), 'Q');
  assert.equal(glyph('goop', 'xbox', KEYS), 'LT');
  assert.equal(glyph('ok', 'sony', KEYS), '✕');
  assert.equal(keyName('Digit4'), '4');
});
test('every level has a stop, a host and three goals', () => {
  assert.equal(STOPS.length, LEVELS.length);
  for (const l of LEVELS) { assert.ok(HOST[l.id], l.id); assert.equal(l.goals.length, 3); assert.ok(l.line && l.name); }
  assert.equal(SNACKS.length, 12);
});
test('every side door has a ledge of its own on the map, a rule that fits on its card and three goals', () => {
  const at = ledges(DOORS.map((d) => LEVELS.findIndex((l) => l.id === d.after)));
  assert.equal(new Set(at.map((p) => p.x)).size, DOORS.length);
  for (const d of DOORS) { assert.ok(d.rule.length <= 90, d.id); assert.equal(d.goals.length, 3); assert.ok(d.name && d.line); }
  for (const { x } of at) for (const s of STOPS) assert.ok(Math.abs(x - s) >= 180);
});
test('the number that matters behind a door can always be shown, and an ordinary evening has none', () => {
  assert.equal(gauge(makeWorld({ level: 'rim' })), null);
  for (const d of DOORS) {
    const w = makeWorld({ level: d.id, seed: 2 }); w.start(); const g = gauge(w);
    if (g) { assert.equal(typeof g.name, 'string', d.id); if (g.max) assert.ok(g.value >= 0 && g.value <= g.max, d.id); }
    for (const verb of Object.keys(w.rules.how)) assert.ok(['acid', 'goop', 'vacuum', 'longshot', 'return'].includes(verb), d.id);
  }
});
