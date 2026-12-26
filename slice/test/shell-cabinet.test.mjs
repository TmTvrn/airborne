// The cabinet: who stands in it, who is still a silhouette, and what is counted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXHIBITS, VERBS, debut, met } from '../src/app/cabinet.js';
import { fresh, mend } from '../src/app/campaign.js';
import { mendTally } from '../src/app/tally.js';
import { KIND } from '../src/core/config.js';
import { LEVELS } from '../src/sim/levels.js';

test('everybody in the rules has a place in the cabinet, two sentences and a fear', () => {
  assert.deepEqual(EXHIBITS.map((x) => x.kind).sort(), Object.keys(KIND).sort());
  for (const x of EXHIBITS) { assert.equal(x.lines.length, 2, x.kind); assert.ok(VERBS[x.fears], x.kind); assert.ok(x.why, x.kind); assert.ok(debut(x.kind), `${x.kind} is met nowhere`); }
});
test('a new player knows nobody, an old save knows whoever stood in the finished levels', () => {
  const s = mend(fresh()); assert.ok(EXHIBITS.every((x) => !met(s, x.kind)));
  s.levels[LEVELS[0].id] = { leaves: [true, false, false], best: {} }; const old = mend(s);
  assert.ok(met(old, 'runner')); assert.ok(!met(old, 'double'));
});
test('counted guests survive a save, nonsense does not', () => {
  const t = mendTally({ met: { runner: 3, ghost: 9, ram: -1 }, sent: 'x', ate: { floater: 2 } });
  assert.deepEqual([t.met, t.sent, t.ate], [{ runner: 3 }, {}, { floater: 2 }]);
});
