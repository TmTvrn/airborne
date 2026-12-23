// Banzai charges: soldiers at the cactus form a squad, wind up (the telegraph), then rush the knoll.
import { BANZAI_FORM, GROUND_Y, RALLY_X } from '../config.js';
import type { Game } from '../game.js';
import type { BanzaiGroup, Trooper } from '../types.js';
import { canLaunch, spendThreat } from './attackClock.js';
import { showOnce } from './captions.js';
import { enemies, phaseOf, strain, tuning } from './difficulty.js';
import { fastestRun, findTrooper } from './estimates.js';
import { isAirborneTank } from './tankParking.js';

export const isFormingUp = (b: BanzaiGroup) => !b.committed && !b.resolved;
/** Officers lead, then whoever is closest to the ridge. */
export const byChargeOrder = (a: Trooper, b: Trooper) => Number(b.officer) - Number(a.officer) || a.x - b.x;

/** Wind-up (s) of the raised-rifles telegraph: long enough to read in a crowded frame. */
export function banzaiWindup(g: Game, officer: boolean) {
  return Math.max(0.6, enemies(g).banzaiWindup - (officer ? 0.15 : 0));
}

export function formBanzai(g: Game, members: Trooper[], windup: number) {
  const group: BanzaiGroup = { id: g.takeId(), members: members.map(t => t.id), timer: windup, committed: false, resolved: false };
  g.banzai.push(group);
  if (g.status === 'active') { spendThreat(g); g.clock.banzaiReadyAt = g.elapsed + tuning(g).banzaiGap * strain(g); }
  // The squad steps out of the crowd onto the jump-off line, spread across the depth lanes.
  const spots = jumpOffSpots(g, members.length);
  [...members].sort((a, b) => a.x - b.x).forEach((t, i) => {
    t.chargeGroup = group.id; t.formX = spots[i]!; t.lane = BANZAI_FORM.lanes[i % BANZAI_FORM.lanes.length]!; t.slot = -1;
    if (t.state === 'rallied' || t.state === 'windup') t.state = Math.abs(t.x - t.formX) > 2 ? 'walking' : 'windup';
  });
  g.events.push({ type: 'banzaiWarning', x: RALLY_X, y: GROUND_Y }); showOnce(g, 'banzai', 'BANZAI CHARGE!', 'Mortar them before they reach the ridge.', 2);
}

/** Jump-off x for each of n soldiers, left to right, stepping past any parked hull. */
function jumpOffSpots(g: Game, n: number) {
  const hulls = g.tanks.filter(t => t.alive && !isAirborneTank(t)).map(t => t.x);
  const out: number[] = [];
  let x: number = BANZAI_FORM.x;
  for (let i = 0; i < n; i++) {
    while (hulls.some(h => Math.abs(h - x) < BANZAI_FORM.tankClear) && x < BANZAI_FORM.x + 160) x += 8;
    out.push(x + ((i * 0.6180339) % 1 - 0.5) * 4);
    x += BANZAI_FORM.gap;
  }
  return out;
}

/** Soldiers ready at the cactus form a charge when the attack clock allows it. */
function tryFormCharge(g: Game) {
  // In HEAVY DROP a squad doubling in may form up on the move.
  const marching = phaseOf(g) === 1;
  const ready = g.troopers.filter(t => t.alive && t.chargeGroup === null && (t.state === 'rallied' || (marching && t.march && t.state === 'walking'))).sort(byChargeOrder);
  const officer = ready.some(t => t.officer);
  const size = officer ? Math.max(2, g.banzaiSize() - 1) : g.banzaiSize();
  if (ready.length < size) return;
  const members = ready.slice(0, size), windup = banzaiWindup(g, officer);
  const open = g.status !== 'active' || (g.elapsed >= g.clock.banzaiReadyAt && canLaunch(g, windup + fastestRun(g, members), { groundAssault: true }));
  if (open) formBanzai(g, members, windup);
}

const members: Trooper[] = [];

export function updateBanzai(g: Game, dt: number) {
  if (!g.banzai.some(isFormingUp)) tryFormCharge(g);
  for (const group of g.banzai) {
    if (group.resolved) continue;
    members.length = 0;
    for (const id of group.members) { const t = findTrooper(g, id); if (t) members.push(t); }
    if (!group.committed && members.length < 2) { disband(group); continue; }
    // The wind-up holds until everyone has reached the jump-off line.
    if (!group.committed && !members.some(t => t.state === 'walking')) {
      group.timer -= dt;
      if (group.timer <= 0) charge(group);
    }
    if (group.committed && members.length === 0) group.resolved = true;
  }
}
function disband(group: BanzaiGroup) {
  for (const t of members) { t.chargeGroup = null; delete t.formX; t.slot = -1; if (t.state === 'windup') t.state = 'walking'; }
  group.resolved = true;
}
function charge(group: BanzaiGroup) {
  group.committed = true;
  for (const t of members) { t.slot = -1; delete t.formX; if (t.state === 'windup') t.state = 'charging'; }
}
