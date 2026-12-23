// Jets: an edge warning, a level run-in, a shallow dive through the lock, one missile and a hard pull-up.
import { SKY } from '../config.js';
import { clamp, lerp } from '../collision.js';
import type { Game } from '../game.js';
import type { Jet } from '../types.js';
import { spendThreat } from './attackClock.js';
import { spawnMissile } from './enemyFire.js';
import { JET_ENTRY_X, JET_LOCK_SECONDS, JET_LOCK_X } from './estimates.js';

export function updateJet(g: Game, j: Jet, dt: number) {
  if (j.state === 'warning') {
    if (g.status !== 'active') { j.alive = false; return; }
    j.warning -= dt;
    if (j.warning <= 0) { j.state = 'flying'; j.x = JET_ENTRY_X; j.px = j.x; }
    return;
  }
  j.x += j.vx * dt;
  if (g.status === 'active' && !j.fired) lockAndFire(g, j, dt);
  steerProfile(g, j, dt);
  if (j.x < -130 || j.y < -50) j.alive = false;
}

/** Locks well out so the missile's whole approach reads. A twin pair spends the launch spacing once. */
function lockAndFire(g: Game, j: Jet, dt: number) {
  if (!j.lockStarted && j.x < JET_LOCK_X) {
    const mateLocked = j.strike !== undefined && g.aircraft.some(o => o !== j && o.alive && o.kind === 'jet' && o.strike === j.strike && o.lockStarted);
    j.lockStarted = true; j.lock = JET_LOCK_SECONDS; if (!mateLocked) spendThreat(g, 0.6);
  }
  if (!j.lockStarted) return;
  j.lock -= dt;
  if (j.lock > 0) return;
  spawnMissile(g, j.x - 20, j.y + 8, j.strike); j.fired = true; g.events.push({ type: 'missileRelease', x: j.x, y: j.y });
}

/** Level, dive on the lock, pull up after release. Position lost: they break off low and streak out. */
function steerProfile(g: Game, j: Jet, dt: number) {
  const lost = g.status === 'lost';
  // The dive stays shallow over a transport, so the jet never cuts through its fin.
  const overTransport = j.lockStarted && !j.fired && g.aircraft.some(a => a.alive && a.kind === 'transport' && a.state !== 'dying' && a.x < j.x + 60 && a.x > j.x - 360 && a.y - j.y < 70);
  const want = lost ? Math.max(0, 106 - j.altitude) : j.fired ? -14 : j.lockStarted ? (overTransport ? 2 : 16) : 0;
  j.dive = lerp(j.dive ?? 0, want, Math.min(1, dt * (lost ? 1.5 : j.fired ? 1.6 : 3.2)));
  const previousY = j.y;
  j.y = Math.max(SKY.jetCeiling, j.altitude + j.dive);
  j.tilt = lerp(j.tilt, clamp((previousY - j.y) / Math.max(1e-3, dt) / Math.max(1, -j.vx), -0.25, 0.25), Math.min(1, dt * 6));
}
