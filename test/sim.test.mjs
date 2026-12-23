// Headless simulation tests: run the real fixed-timestep Game (no DOM) through
// the full six-minute mission and check invariants. Runs against the tsc output (`npm test`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../build/tsc/game.js';
import { FIRST_CHARGE_AT, FIXED_DT, LIMITS, MISSION_SECONDS } from '../build/tsc/config.js';
import { autopilot, resetAutopilot } from '../build/tsc/autopilot.js';

/** The largest headroom any must-show particle asks of addParticle. */
const PARTICLE_RESERVE = 24;

const finite = g => {
  const v = [g.elapsed, g.aaHeat.value, g.mortarHeat.value, g.aimAngle, g.shake];
  for (const list of [g.aircraft, g.troopers, g.tanks, g.mines, g.enemyProjectiles, g.aaShells, g.mortarShells, g.particles, g.friendlies, g.rockets])
    for (const e of list) v.push(e.x, e.y);
  return v.every(Number.isFinite);
};

function run(seed, drive, maxSeconds = MISSION_SECONDS + 20) {
  const g = new Game(() => seed);
  const input = { mouse: { x: 560, y: 220 }, fireHeld: false, focused: true };
  resetAutopilot();
  let ticks = 0, sawRelief = false, maxHostiles = 0;
  const n = Math.round(maxSeconds / FIXED_DT);
  for (let i = 0; i < n; i++) {
    drive(g, input, FIXED_DT);
    g.update(input, FIXED_DT);
    g.consumeEvents();
    ticks++;
    if (g.status === 'relief') sawRelief = true;
    maxHostiles = Math.max(maxHostiles, g.aircraft.length + g.troopers.length + g.tanks.length);
    if (i % 60 === 0) assert.ok(finite(g), `non-finite state at t=${g.elapsed.toFixed(2)} seed=${seed}`);
    if (g.status === 'lost' || (g.status === 'relief' && g.reliefPhase >= 3)) break;
    assert.ok(g.particles.length <= LIMITS.particles + PARTICLE_RESERVE, 'particle cap exceeded');
  }
  return { g, ticks, sawRelief, maxHostiles };
}

for (const seed of [1984, 7, 424242]) {
  test(`autopilot plays the full mission without NaN or exceptions (seed ${seed})`, () => {
    const { g, sawRelief } = run(seed, autopilot);
    assert.ok(g.status === 'relief' || g.status === 'lost', `mission must end, got ${g.status}`);
    if (g.status === 'relief') assert.ok(sawRelief);
  });
}

test('an idle gunner is overrun before relief arrives', () => {
  const { g } = run(1984, (_g, input) => { input.fireHeld = false; });
  assert.equal(g.status, 'lost');
  assert.ok(g.elapsed < MISSION_SECONDS);
});

test('same seed + same input yields identical simulation', () => {
  const a = run(99, autopilot, 90).g, b = run(99, autopilot, 90).g;
  const sig = g => JSON.stringify([g.elapsed.toFixed(4), g.integrity, g.aircraft.map(x => [x.kind, x.x.toFixed(3), x.y.toFixed(3)]), g.troopers.map(t => [t.state, t.x.toFixed(3)]), g.tanks.map(t => t.x.toFixed(3))]);
  assert.equal(sig(a), sig(b));
});

test('relief finale reaches the victory banner and awards ribbons array', () => {
  const g = new Game(() => 5);
  const input = { mouse: { x: 560, y: 220 }, fireHeld: false, focused: true };
  g.elapsed = MISSION_SECONDS - 0.05;
  for (const s of g.schedule) s.done = true;
  for (let i = 0; i < 60 * 8 && !(g.status === 'relief' && g.reliefPhase >= 2); i++) { g.update(input, FIXED_DT); g.consumeEvents(); }
  assert.equal(g.status, 'relief');
  assert.ok(g.reliefPhase >= 2);
  assert.ok(Array.isArray(g.earnedRibbons));
});

test('the victory debrief stays until the player starts another run', () => {
  const g = new Game(() => 5);
  const input = { mouse: { x: 560, y: 220 }, fireHeld: false, focused: true };
  g.elapsed = MISSION_SECONDS - 0.05;
  for (const s of g.schedule) s.done = true;
  for (let i = 0; i < 60 * 60; i++) { g.update(input, FIXED_DT); g.consumeEvents(); }
  assert.equal(g.status, 'relief');
  assert.ok(g.canRestart());
});

test('a stick of paratroopers opens side by side, not in one column', () => {
  const g = new Game(() => 1984);
  const input = { mouse: { x: 560, y: 220 }, fireHeld: false, focused: true };
  for (let i = 0; i < 60 * 12 && g.troopers.length < 2; i++) { g.update(input, FIXED_DT); g.consumeEvents(); }
  assert.ok(g.troopers.length >= 2);
  const [a, b] = g.troopers;
  assert.equal(a.carrier, b.carrier);
  assert.ok(Math.abs(a.x - b.x) > 16, `stick spread was only ${Math.abs(a.x - b.x).toFixed(1)} px`);
});

test('nobody charges the ridge while the player is still learning the guns', () => {
  const input = { mouse: { x: 560, y: 120 }, fireHeld: false, focused: true };
  for (const seed of [1, 7, 1984, 424242]) {
    const g = new Game(() => seed);
    let firstCharge = Infinity;
    for (let i = 0; i < 60 * 90 && firstCharge === Infinity && g.status === 'active'; i++) {
      g.update(input, FIXED_DT); g.consumeEvents();
      if (g.banzai.length) firstCharge = g.elapsed;
    }
    assert.ok(firstCharge >= FIRST_CHARGE_AT, `seed ${seed}: a charge formed at ${firstCharge.toFixed(1)} s`);
  }
});
