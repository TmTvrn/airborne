// What arrives and when: the authored waves, plus one rule against dead air. When the field has been clear for a
// breather, the phase's next wave arrives early; if the phase has none left, a filler wave does.
import { BREATHER_SECONDS, FILLER, MISSION_SECONDS, WAVES, type UnitSpec } from '../config.js';
import type { Game } from '../game.js';
import type { Rng } from '../rng.js';
import type { SpawnEventState } from '../types.js';
import { canLaunch } from './attackClock.js';
import { announce } from './captions.js';
import { phaseAt, phaseOf } from './difficulty.js';
import { jetSpawnLead } from './estimates.js';
import { atCap, spawnCommandoShip, spawnGunships, spawnJetFlight, spawnSquad, spawnTransport, spawnTroopShips } from './spawn.js';
import { fieldIsClear } from './threats.js';

/** Waves (all but the opener) arrive up to this much early or late, so seeds differ. */
const JITTER = 0.8;
/** A unit held back this long by a full field or a busy attack clock is dropped. */
const MAX_HOLD = 10;
/** No filler this close to the relief: it could never be answered. */
const LAST_FILLER = MISSION_SECONDS - 6;

const event = (unit: UnitSpec, due: number, wave: number, caption?: { title: string; sub: string }): SpawnEventState =>
  ({ unit, due, expires: due + MAX_HOLD, wave, done: false, ...(caption ? { caption } : {}) });

export function buildSchedule(rng: Rng): SpawnEventState[] {
  return WAVES.flatMap((w, wave) => {
    const at = w.at + (wave === 0 ? 0 : rng.range(-JITTER, JITTER));
    return w.units.map((unit, i) => event(unit, at + unit.after, wave, i === 0 ? w.caption : undefined));
  }).sort((a, b) => a.due - b.due);
}

function canArrive(g: Game, unit: UnitSpec) {
  switch (unit.kind) {
    case 'troopship': case 'commando': case 'gunship': return !atCap(g, 'helicopter');
    case 'transport': return !atCap(g, 'transport');
    // Jets only enter when their missile can land in a free slot of the attack clock.
    case 'jet': return !atCap(g, 'jet') && canLaunch(g, jetSpawnLead(g));
    case 'squad': return true;
  }
}

function arrive(g: Game, unit: UnitSpec) {
  switch (unit.kind) {
    case 'troopship': spawnTroopShips(g, unit.count, unit.drops, unit.stick, unit.lane); break;
    case 'commando': spawnCommandoShip(g); break;
    case 'gunship': spawnGunships(g, unit.count); break;
    case 'transport': spawnTransport(g, unit.cargo, unit.mines); break;
    case 'jet': spawnJetFlight(g, unit.count, unit.wingDelay); break;
    case 'squad': spawnSquad(g, unit.count); break;
  }
}

function launchDue(g: Game) {
  for (const s of g.schedule) {
    if (s.done || s.due > g.elapsed) continue;
    if (canArrive(g, s.unit)) {
      arrive(g, s.unit); s.done = true;
      if (s.caption) announce(g, s.caption.title, s.caption.sub, 2.4);
    } else if (g.elapsed > s.expires) s.done = true;
    else s.due = g.elapsed + 0.25;
  }
}

/** Seconds until the earliest unit still to come. */
function nextArrival(g: Game) {
  let next: SpawnEventState | undefined;
  for (const s of g.schedule) if (!s.done && (!next || s.due < next.due)) next = s;
  return next;
}

/** A wave this close may arrive early even though it opens the next phase. */
const PULL_ACROSS = 6;

/** Moves a whole wave up to now: the phase's next one, or one that is nearly due. Returns false when there is none. */
function pullForward(g: Game, next: SpawnEventState | undefined) {
  if (!next || (next.due - g.elapsed > PULL_ACROSS && phaseAt(WAVES[next.wave]!.at) !== phaseOf(g))) return false;
  const by = next.due - g.elapsed;
  for (const s of g.schedule) if (!s.done && s.wave === next.wave) { s.due -= by; s.expires -= by; }
  return true;
}

function sendFiller(g: Game) {
  const options = FILLER[phaseOf(g)]!;
  const unit = options[g.director.fillers++ % options.length]!;
  if (canArrive(g, unit)) arrive(g, unit);
}

function fillDeadAir(g: Game, dt: number) {
  if (!fieldIsClear(g)) { g.director.clearFor = 0; return; }
  g.director.clearFor += dt;
  if (g.director.clearFor < BREATHER_SECONDS) return;
  const next = nextArrival(g);
  // Something is nearly due anyway.
  if (next && next.due - g.elapsed < 1) return;
  g.director.clearFor = 0;
  if (!pullForward(g, next) && g.elapsed < LAST_FILLER) sendFiller(g);
}

export function updateDirector(g: Game, dt: number) {
  launchDue(g);
  fillDeadAir(g, dt);
}
