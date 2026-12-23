// The attack clock. Every attack on the pit (tank shot, gunship salvo, jet missile, banzai charge, commando satchel,
// armed air mine) has a predictable impact time. Wind-ups may overlap, but a new attack only launches when its impact
// keeps `impactGap` clear of every other pending impact, so hits arrive one answerable beat at a time.
import { KEEPER, KNOLL_FOOT_X, PHASE_TIME, PRESSURE, UNITS } from '../config.js';
import type { Game } from '../game.js';
import { aheadRamp, deficit, maxAttacks, phaseOf, strain, tuning } from './difficulty.js';
import {
  GUNSHIP_TELL, ROCKET_POD, carrierEta, chargeEta, commandoFallTime, frontRunner, jetEta, jetSpawnLead, mineEta,
  rocketFlight, roundEta, shellFlight
} from './estimates.js';
import { isSuppressive } from './projectileKinds.js';

/** Minimum seconds between a ground assault's impact and any other attack's impact (mortar and AA cannot do both). */
const GROUND_ASSAULT_GAP = 4.2;
/** Scheduled attacks this close hold an impact time before they appear. */
const RESERVE_HORIZON = 9;

export interface Impact {
  /** Mission time of the hit. */
  at: number;
  /** A ground assault (banzai, commando), answered with the mortar. */
  ground: boolean;
  /** An armor-watch wind-up: it keeps clear of other attacks by re-timing itself, so launches ignore it. */
  watch: boolean;
  /** Occupies one of the concurrent-attack slots (reservations and armor watch do not). */
  slot: boolean;
}

/** Strike ids already counted: a coordinated strike is one attack, one entry. */
const counted: number[] = [];
const isCounted = (strike: number) => counted.includes(strike);

function add(g: Game, at: number, slot = true, ground = false, watch = false) {
  const s = g.scratch;
  const entry = s.impacts[s.impactCount] ?? (s.impacts[s.impactCount] = { at: 0, ground: false, watch: false, slot: false });
  entry.at = at; entry.ground = ground; entry.watch = watch; entry.slot = slot;
  s.impactCount++;
}

/** Rebuilds the list of predicted impacts, one per attack, and returns how many there are (in g.scratch.impacts). */
export function predictImpacts(g: Game) {
  g.scratch.impactCount = 0; counted.length = 0;
  addAircraft(g);
  addRounds(g);
  addTanks(g);
  addGroundAssaults(g);
  for (const m of g.mines) if (m.alive && m.armed) add(g, g.elapsed + mineEta(m.x, m.y, m.vy));
  addReservations(g);
  return g.scratch.impactCount;
}

function addAircraft(g: Game) {
  const now = g.elapsed, opening = g.status === 'active' && phaseOf(g) <= 1;
  for (const a of g.aircraft) {
    if (!a.alive || a.state === 'dying') continue;
    if (a.kind === 'jet') {
      if (a.fired) continue;
      if (a.strike !== undefined) { if (isCounted(a.strike)) continue; counted.push(a.strike); }
      add(g, now + jetEta(g, a));
    } else if (a.kind === 'helicopter') {
      if (a.variant === 'gunship' && a.state === 'dropTell') {
        const key = a.strike ?? a.id;
        if (isCounted(key)) continue;
        add(g, now + a.dropTell + rocketFlight(a.x + ROCKET_POD.x, a.y + ROCKET_POD.y));
        counted.push(key);
      } else if (a.commando && !a.commandoDone && a.id !== g.clock.checkingCarrier) {
        add(g, now + carrierEta(a.x, a.y, Math.abs(a.vx)), false, true);
      } else if (opening && a.variant === 'gunship' && a.state === 'flying' && a.egress === undefined && a.dropsDone === 0 && a.x > (a.dropXs[0] ?? 0) + 2) {
        // An early gunship strike holds its impact time while it flies in, so it fires the moment it is on station.
        const key = a.strike ?? a.id;
        if (isCounted(key)) continue;
        counted.push(key);
        const runIn = (a.x - (a.dropXs[0] ?? a.x)) / Math.max(40, Math.abs(a.vx), a.speed * 0.8);
        add(g, now + runIn + GUNSHIP_TELL + rocketFlight(a.x + ROCKET_POD.x, a.y + ROCKET_POD.y), false);
      }
    }
  }
}
function addRounds(g: Game) {
  for (const p of g.enemyProjectiles) {
    if (!p.alive || isSuppressive(p)) continue;
    if (p.salvo !== undefined) { if (isCounted(p.salvo)) continue; counted.push(p.salvo); }
    add(g, g.elapsed + roundEta(g, p));
  }
}
function addTanks(g: Game) {
  for (const t of g.tanks) {
    if (!t.alive || t.state !== 'aiming') continue;
    if (t.strike !== undefined) { if (isCounted(t.strike)) continue; counted.push(t.strike); }
    add(g, g.elapsed + t.stateTimer + shellFlight(t), !t.watch, false, t.watch === true);
  }
}
function addGroundAssaults(g: Game) {
  const now = g.elapsed;
  for (const group of g.banzai) {
    if (group.resolved) continue;
    const lead = frontRunner(g, group);
    if (lead) add(g, now + (group.committed ? 0 : Math.max(0, group.timer)) + chargeEta(g, lead), true, true);
  }
  for (const t of g.troopers) {
    if (!t.alive || !t.commando) continue;
    if (t.state === 'ledge') add(g, now + t.stateTimer, true, true);
    else if (t.state === 'falling' || t.state === 'parachute') add(g, now + commandoFallTime(t) + UNITS.commandoLedgeTime, true, true);
    else if (t.state === 'stunned' && t.x < KNOLL_FOOT_X - 120) add(g, now + t.stateTimer + UNITS.commandoLedgeTime, true, true);
  }
}
/** Set-piece jets and early gunship strikes launch on time, so their impact times are held before they appear. */
function addReservations(g: Game) {
  if (g.status !== 'active') return;
  const now = g.elapsed;
  for (const s of g.schedule) {
    if (s.done || s.due - now > RESERVE_HORIZON) continue;
    if (s.force && s.kind === 'jet') add(g, Math.max(now, s.due) + jetSpawnLead(g), false);
    else if (s.kind === 'helicopter' && s.variant === 'gunship' && s.time < PHASE_TIME.airAlarm) {
      // Entry, run-in to station, wind-up and rocket flight.
      add(g, Math.max(now, s.due) + (s.time < PHASE_TIME.heavyDrop ? 1.3 + 0.5 + 3.6 : 3.4 + 1.0 + 3.0), false);
    }
  }
}

/**
 * Gap a ground assault keeps from other attacks. Ahead of par it may close to `pincer` (both weapons needed at once).
 * `maxStrain` limits how far a strained position widens it.
 */
function groundGap(g: Game, gap: number, maxStrain = Infinity) {
  return deficit(g) < 0
    ? Math.min(tuning(g).pincer * (1 - aheadRamp(g) * (1 - PRESSURE.rampPincer)), GROUND_ASSAULT_GAP * strain(g))
    : Math.max(gap, GROUND_ASSAULT_GAP * Math.min(strain(g), maxStrain));
}

/**
 * True when an attack landing `lead` seconds from now may launch. `reserved`: a gunship strike that held its slot on
 * the way in needs only the plain impact gaps, not the launch spacing.
 */
export function canLaunch(g: Game, lead: number, { groundAssault = false, reserved = false } = {}) {
  if (g.status !== 'active' || (g.elapsed < g.clock.threatReadyAt && !reserved)) return false;
  const count = predictImpacts(g), impacts = g.scratch.impacts;
  let slots = 0;
  for (let i = 0; i < count; i++) if (impacts[i]!.slot) slots++;
  if (slots >= maxAttacks(g)) return false;
  const at = g.elapsed + lead, gap = tuning(g).impactGap * strain(g);
  if (at < g.clock.mercyUntil) return false;
  const wide = groundGap(g, gap);
  for (let i = 0; i < count; i++) {
    const e = impacts[i]!;
    if (e.watch) continue;
    if (Math.abs(e.at - at) < ((groundAssault || e.ground) && !reserved ? wide : gap)) return false;
  }
  return true;
}

export function spendThreat(g: Game, scale = 1) {
  g.clock.threatReadyAt = Math.max(g.clock.threatReadyAt, g.elapsed) + tuning(g).threatGap * scale * strain(g);
}

export function attackSlotsInUse(g: Game) {
  const count = predictImpacts(g);
  let slots = 0;
  for (let i = 0; i < count; i++) if (g.scratch.impacts[i]!.slot) slots++;
  return slots;
}

const cappedStrain = (g: Game) => Math.min(strain(g), KEEPER.strainCap);

/**
 * Lead (s from now) in [minLead, maxLead] at which a forced wind-up's impact keeps the clock's gaps and clears the
 * mercy window; -1 if none. Early phases and a strained position get the latest such slot (longest read).
 */
export function findImpactSlot(g: Game, minLead: number, maxLead: number, groundAssault: boolean, preferLate = false) {
  const now = g.elapsed;
  const count = predictImpacts(g), impacts = g.scratch.impacts;
  const gap = tuning(g).impactGap * cappedStrain(g);
  // A stretched wind-up is answered at leisure, so ground assaults keep no more than the unstrained assault gap.
  const ground = Math.min(groundGap(g, gap, KEEPER.strainCap), Math.max(gap, GROUND_ASSAULT_GAP));
  const need = (e: Impact) => (groundAssault || e.ground ? ground : gap);
  const late = preferLate || g.elapsed < PHASE_TIME.combinedArms || g.integrity <= 1 || deficit(g) > 0;
  const candidates = [maxLead, minLead, g.clock.mercyUntil - now + 0.02];
  for (let i = 0; i < count; i++) {
    const e = impacts[i]!;
    candidates.push(e.at - now + need(e) + 0.02, e.at - now - need(e) - 0.02);
  }
  candidates.sort((a, b) => (late ? b - a : a - b));
  for (const c of candidates) {
    if (c < minLead || c > maxLead) continue;
    const at = now + c;
    if (at < g.clock.mercyUntil) continue;
    let ok = true;
    for (let i = 0; i < count; i++) if (Math.abs(impacts[i]!.at - at) < need(impacts[i]!)) { ok = false; break; }
    if (ok) return c;
  }
  return -1;
}

/** Where an armor-watch shot wanted at `at` must move to keep clear of every other attack. */
export function deferPastImpacts(g: Game, at: number) {
  const count = predictImpacts(g), impacts = g.scratch.impacts;
  const gap = tuning(g).impactGap * cappedStrain(g);
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let i = 0; i < count; i++) {
      const e = impacts[i]!;
      if (e.watch) continue;
      const need = e.ground ? Math.max(gap, GROUND_ASSAULT_GAP) : gap;
      if (Math.abs(e.at - at) < need) { at = e.at + need + 0.05; moved = true; }
    }
    if (!moved) break;
  }
  return at;
}
