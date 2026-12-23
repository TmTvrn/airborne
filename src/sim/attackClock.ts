// The attack clock. Every attack on the pit (tank shot, gunship salvo, jet missile, banzai charge, commando satchel,
// armed air mine) has a predictable impact time. Wind-ups may overlap, but a new attack only launches when few enough
// are pending and its impact keeps clear of theirs, so hits arrive one answerable beat at a time.
import { GROUND_ASSAULT_GAP, KNOLL_FOOT_X, UNITS } from '../config.js';
import type { Game } from '../game.js';
import { maxAttacks, strain, tuning } from './difficulty.js';
import { ROCKET_POD, chargeEta, commandoFallTime, frontRunner, jetEta, mineEta, rocketFlight, roundEta, shellFlight } from './estimates.js';
import { isSuppressive } from './projectileKinds.js';

export interface Impact {
  /** Mission time of the hit. */
  at: number;
  /** A ground assault (banzai, commando), answered with the mortar. */
  ground: boolean;
}

/** Strike ids already counted: a coordinated strike is one attack, one entry. */
const counted: number[] = [];
function alreadyCounted(strike: number) {
  if (counted.includes(strike)) return true;
  counted.push(strike);
  return false;
}

function add(g: Game, at: number, ground = false) {
  const s = g.scratch;
  const entry = s.impacts[s.impactCount] ?? (s.impacts[s.impactCount] = { at: 0, ground: false });
  entry.at = at; entry.ground = ground;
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
  return g.scratch.impactCount;
}

function addAircraft(g: Game) {
  for (const a of g.aircraft) {
    if (!a.alive || a.state === 'dying') continue;
    if (a.kind === 'jet') {
      if (a.fired || (a.strike !== undefined && alreadyCounted(a.strike))) continue;
      add(g, g.elapsed + jetEta(g, a));
    } else if (a.kind === 'helicopter' && a.variant === 'gunship' && a.state === 'dropTell' && !alreadyCounted(a.strike ?? a.id)) {
      add(g, g.elapsed + a.dropTell + rocketFlight(a.x + ROCKET_POD.x, a.y + ROCKET_POD.y));
    }
  }
}
function addRounds(g: Game) {
  for (const p of g.enemyProjectiles) {
    if (!p.alive || isSuppressive(p) || (p.salvo !== undefined && alreadyCounted(p.salvo))) continue;
    add(g, g.elapsed + roundEta(g, p));
  }
}
function addTanks(g: Game) {
  for (const t of g.tanks) {
    if (!t.alive || t.state !== 'aiming' || (t.strike !== undefined && alreadyCounted(t.strike))) continue;
    add(g, g.elapsed + t.stateTimer + shellFlight(t));
  }
}
function addGroundAssaults(g: Game) {
  const now = g.elapsed;
  for (const group of g.banzai) {
    if (group.resolved) continue;
    const lead = frontRunner(g, group);
    if (lead) add(g, now + (group.committed ? 0 : Math.max(0, group.timer)) + chargeEta(g, lead), true);
  }
  for (const t of g.troopers) {
    if (!t.alive || !t.commando) continue;
    if (t.state === 'ledge') add(g, now + t.stateTimer, true);
    else if (t.state === 'falling' || t.state === 'parachute') add(g, now + commandoFallTime(t) + UNITS.commandoLedgeTime, true);
    else if (t.state === 'stunned' && t.x < KNOLL_FOOT_X - 120) add(g, now + t.stateTimer + UNITS.commandoLedgeTime, true);
  }
}

/** True when an attack landing `lead` seconds from now may launch. */
export function canLaunch(g: Game, lead: number, { groundAssault = false } = {}) {
  if (g.status !== 'active') return false;
  const at = g.elapsed + lead;
  if (at < g.clock.mercyUntil) return false;
  const count = predictImpacts(g);
  if (count >= maxAttacks(g)) return false;
  const gap = tuning(g).impactGap * strain(g), groundGap = Math.max(gap, GROUND_ASSAULT_GAP * strain(g));
  for (let i = 0; i < count; i++) {
    const e = g.scratch.impacts[i]!;
    if (Math.abs(e.at - at) < (groundAssault || e.ground ? groundGap : gap)) return false;
  }
  return true;
}
