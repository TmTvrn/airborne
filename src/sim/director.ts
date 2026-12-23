// What arrives and when: the authored schedule, plus reinforcements that keep the field from going quiet.
import { MISSION_SECONDS, PHASE_TIME, PHASES, W } from '../config.js';
import type { Game } from '../game.js';
import type { Aircraft, SpawnEventState } from '../types.js';
import { countGunships, isFlying } from './airspace.js';
import { canLaunch } from './attackClock.js';
import { banzaiWindup, formBanzai, isFormingUp } from './banzai.js';
import { announce } from './captions.js';
import { enemies, fieldCeiling, fieldFloor, phaseOf, tuning, unitCap } from './difficulty.js';
import { fastestRun, jetSpawnLead } from './estimates.js';
import { atCap, liveTroopers, spawnHeliFormation, spawnJetFlight, spawnSquad, spawnTransport } from './spawn.js';
import { fieldCount, liveHostiles } from './threats.js';

/** Put a blocked scheduled wave back; it is dropped if that pushes it out of its phase. */
function postpone(s: SpawnEventState, by: number) {
  s.due += by;
  if (s.due >= s.phaseEnd) s.done = true;
}

function launch(g: Game, s: SpawnEventState) {
  if (s.kind === 'helicopter') spawnHeliFormation(g, s.count, s.drops, s.commando, s.lane, s.variant);
  else if (s.kind === 'transport') spawnTransport(g, s.cargo, s.mines);
  else spawnJetFlight(g, s.count, s.wingDelay);
  if (s.caption) announce(g, s.caption, s.captionSub, 2.4);
  s.done = true;
}

export function processSchedule(g: Game) {
  for (const s of g.schedule) {
    if (s.done || s.due > g.elapsed) continue;
    if (atCap(g, s.kind)) { postpone(s, 0.5); continue; }
    // Jittered troop formations hold back at the field's ceiling, so the curve climbs instead of saturating early.
    if (s.kind === 'helicopter' && s.variant === 'troop' && !s.commando && !s.caption && s.due !== s.time && fieldCount(g) >= fieldCeiling(g)) { postpone(s, 0.5); continue; }
    // Jets only enter when their missile can land in a free impact slot.
    if (s.kind === 'jet' && !s.force && !canLaunch(g, jetSpawnLead(g))) { postpone(s, 0.25); continue; }
    launch(g, s);
  }
  compressDeadAir(g);
}

/** A clean sky pulls the next wave of this phase forward (the mission clock is unchanged). */
function compressDeadAir(g: Game) {
  if (g.aircraft.length || g.tanks.length || g.mines.length || g.enemyProjectiles.length || g.troopers.some(t => t.state !== 'rallied')) return;
  let next: SpawnEventState | undefined;
  for (const s of g.schedule) if (!s.done && (!next || s.due < next.due)) next = s;
  const lull = g.elapsed < PHASE_TIME.heavyDrop ? 1.8 : 1.4;
  const nextPhaseStart = PHASES[g.phaseIndex + 1]?.start ?? MISSION_SECONDS;
  if (next && next.time < nextPhaseStart && next.due - g.elapsed > lull) next.due = Math.max(g.elapsed + lull, next.time - 6);
}

/** When the live count drops under the phase floor, sends a wave of what the field is missing. */
export function updateDirector(g: Game, dt: number) {
  updateSquads(g, dt);
  g.director.reinforceTimer -= dt;
  if (g.director.reinforceTimer > 0 || g.elapsed > MISSION_SECONDS - 3) return;
  if (liveHostiles(g) >= fieldFloor(g)) { g.director.reinforceTimer = 0.3; return; }
  const gap = tuning(g).gap;
  reinforce(g);
  g.director.reinforceTimer = gap;
}

/** Shares of the reinforcement roll. */
const ROLL_JET = 0.16, ROLL_GUNSHIP_EARLY = 0.28, ROLL_GUNSHIP_LATE = 0.4, ROLL_COMMANDO = 0.48;

const anyFlying = (g: Game, match: (a: Aircraft) => boolean) => g.aircraft.some(a => isFlying(a) && match(a));
const isJet = (a: Aircraft) => a.kind === 'jet';
const isLoadedCarrier = (a: Aircraft) => a.kind === 'helicopter' && a.commando && !a.commandoDone;

function cargoAloft(g: Game) {
  let n = 0;
  for (const a of g.aircraft) if (isFlying(a) && a.kind === 'transport') n += (a.cargo ?? 1) - (a.cargoDropped ?? 0);
  return n;
}
const canSendJet = (g: Game) => !anyFlying(g, isJet) && !atCap(g, 'jet') && canLaunch(g, jetSpawnLead(g));

function reinforce(g: Game) {
  const phase = phaseOf(g), stats = enemies(g);
  let armor = 0;
  for (const t of g.tanks) if (t.alive) armor++;
  const transportEntering = g.aircraft.some(a => a.alive && a.kind === 'transport' && a.x > W - 260);
  // Armor first.
  if (armor + cargoAloft(g) < tuning(g).tanks && !atCap(g, 'transport') && !transportEntering) { spawnTransport(g, stats.reinforceCargo); return; }
  const roll = g.rng.next();
  // Variety from AIR ALARM on: a lone jet, a gunship, a commando drop.
  if (phase >= 2 && roll < ROLL_JET && canSendJet(g)) { spawnJetFlight(g, 1); return; }
  const gunshipRoom = countGunships(g) < stats.maxGunships;
  // With the ground crowd near its cap, reinforcements come from the sky so the ground band stays readable.
  if (phase >= 2 && liveTroopers(g) >= unitCap(g, 'infantry') - 3) {
    if (gunshipRoom && !atCap(g, 'helicopter')) { spawnHeliFormation(g, 1, 1, false, undefined, 'gunship'); return; }
    if (!atCap(g, 'transport') && !transportEntering) { spawnTransport(g, stats.reinforceCargo); return; }
    if (canSendJet(g)) { spawnJetFlight(g, phase >= 4 ? 2 : 1); return; }
  }
  if (phase >= 1 && roll >= ROLL_JET && roll < (phase >= 3 ? ROLL_GUNSHIP_LATE : ROLL_GUNSHIP_EARLY) && gunshipRoom) {
    spawnHeliFormation(g, 1, 1, false, undefined, 'gunship'); return;
  }
  if (phase >= 1 && roll >= ROLL_GUNSHIP_LATE && roll < ROLL_COMMANDO && !anyFlying(g, isLoadedCarrier) && !g.troopers.some(t => t.alive && t.commando)) {
    spawnHeliFormation(g, 1, 1, true, undefined, 'troop'); return;
  }
  if (atCap(g, 'helicopter') || fieldCount(g) >= fieldCeiling(g)) return;
  spawnHeliFormation(g, stats.reinforceShips, stats.reinforceDrops, false, undefined, 'troop');
}

/**
 * HEAVY DROP only: with too few soldiers on the ground to charge (every chute shot down), a squad that landed beyond the
 * edge marches in under helicopter cover. The opening is for learning the gun, and later drops keep the rally busy.
 */
function updateSquads(g: Game, dt: number) {
  if (phaseOf(g) !== 1) return;
  g.director.squadTimer -= dt;
  if (g.director.squadTimer > 0) return;
  let onGround = 0;
  for (const t of g.troopers) if (t.alive && !t.commando && (t.state === 'walking' || t.state === 'rallied')) onGround++;
  const need = g.banzaiSize() - onGround;
  const covered = g.aircraft.some(a => isFlying(a) && a.kind !== 'jet' && a.x < W);
  if (need <= 0 || (!covered && g.elapsed > 5) || g.banzai.some(b => !b.resolved)) { g.director.squadTimer = 0.5; return; }
  const squad = spawnSquad(g, Math.min(Math.max(need + 1, 2), 4));
  // The squad doubles in already formed up: the banzai telegraph rides with it from the edge.
  if (squad.length >= 2 && g.status === 'active' && g.elapsed >= g.clock.banzaiReadyAt && !g.banzai.some(isFormingUp)) {
    const windup = banzaiWindup(g, false);
    if (canLaunch(g, windup + fastestRun(g, squad), { groundAssault: true })) formBanzai(g, squad, windup);
  }
  g.director.squadTimer = g.rng.range(3.2, 5);
}
