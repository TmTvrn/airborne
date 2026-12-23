// A strained position spaces attacks far apart, which would leave dead air exactly when the screen is busiest. The
// keeper starts a wind-up when the field has been quiet too long and stretches it so the hit still lands in a free slot.
import { ARMOR_WATCH, BUNKER, KEEPER, KNOLL_FOOT_X, PHASE_TIME, PIVOT, W } from '../config.js';
import { dist2 } from '../collision.js';
import type { Game } from '../game.js';
import type { Tank } from '../types.js';
import { aimTime, layGun, standDown } from './armor.js';
import { attackSlotsInUse, deferPastImpacts, findImpactSlot, spendThreat } from './attackClock.js';
import { banzaiWindup, byChargeOrder, formBanzai, isFormingUp } from './banzai.js';
import { enemies, inSetPiece, phaseOf, surging, unitCap } from './difficulty.js';
import { fastestRun, runTime, shellFlight } from './estimates.js';
import { isSuppressive } from './projectileKinds.js';
import { liveTroopers, spawnSquad } from './spawn.js';
import { isInFiringArea, skidTarget } from './tankParking.js';
import { telegraphing } from './threats.js';

export function keepTelegraph(g: Game, dt: number) {
  const d = g.director;
  if (g.status !== 'active' || telegraphing(g, false)) { d.darkFor = 0; return; }
  d.darkFor += dt;
  const limit = enemies(g).quietLimit;
  if (limit === null || d.darkFor < limit) return;
  // Until COMBINED ARMS a jet on its attack run reads on its own: a mortar job now would pull the gunner off it.
  if (g.elapsed < PHASE_TIME.combinedArms && g.aircraft.some(a => a.alive && a.kind === 'jet' && a.state !== 'dying' && !a.fired)) return;
  // On the last sandbag it stays one attack at a time.
  if (g.integrity <= 1 && attackSlotsInUse(g) > 0) return;
  // Alternate the two long wind-ups when both are possible.
  const banzaiFirst = g.troopers.filter(t => t.alive && t.state === 'rallied' && t.chargeGroup === null).length >= g.banzaiSize();
  const started = banzaiFirst ? forceBanzai(g) || forceTankShot(g) : forceTankShot(g) || forceBanzai(g);
  if (started || (phaseOf(g) > 0 && forceSquad(g))) d.darkFor = 0;
}

/** Extra wind-up once the field has been dark a while, so a far-off pending impact never leaves the screen idle. */
const stretch = (g: Game) => g.director.darkFor > 0.9 ? KEEPER.stretch : 0;
const maxWindup = (g: Game, run: number) => KEEPER.maxWindup + stretch(g) + run;

/** A parked tank, or one settling from its last shot, lays its gun again. */
function forceTankShot(g: Game) {
  const readiness = (t: Tank) => (t.state === 'recovery' ? 100 + t.stateTimer : t.shotCooldown);
  let best: Tank | undefined;
  for (const t of g.tanks) {
    if (!t.alive || (t.state !== 'driving' && t.state !== 'recovery') || !isInFiringArea(t)) continue;
    if (!best || readiness(t) < readiness(best)) best = t;
  }
  if (!best) return false;
  const flight = shellFlight(best);
  const lead = findImpactSlot(g, aimTime(g) + flight, KEEPER.maxAim + stretch(g) + flight, false);
  if (lead < 0) return false;
  layGun(g, best, lead - flight);
  spendThreat(g, 0.3); g.clock.tankFireReadyAt = Math.max(g.clock.tankFireReadyAt, g.elapsed + 0.9);
  return true;
}

/** Soldiers at (or walking in to) the cactus form a charge timed to the next free impact slot. */
function forceBanzai(g: Game) {
  if (g.banzai.some(isFormingUp)) return false;
  const ready = g.troopers.filter(t => t.alive && !t.commando && t.chargeGroup === null && (t.state === 'rallied' || (t.state === 'walking' && t.x > KNOLL_FOOT_X)))
    .sort(byChargeOrder);
  if (ready.length < 2) return false;
  const members = ready.slice(0, g.banzaiSize());
  const run = fastestRun(g, members);
  const lead = findImpactSlot(g, banzaiWindup(g, members.some(t => t.officer)) + run, maxWindup(g, run), true);
  if (lead < 0) return false;
  formBanzai(g, members, lead - run);
  return true;
}

/** Early phases: the next squad doubles in from the edge already formed up for its charge. */
function forceSquad(g: Game) {
  if (phaseOf(g) > 2 || g.banzai.some(b => !b.resolved) || g.troopers.filter(t => t.alive && t.march).length >= 2) return false;
  if (liveTroopers(g) + 3 > unitCap(g, 'infantry')) return false;
  const run = runTime(g, W - 4);
  const lead = findImpactSlot(g, banzaiWindup(g, false) + run, maxWindup(g, run), true);
  if (lead < 0) return false;
  const squad = spawnSquad(g, g.banzaiSize());
  if (squad.length < 2) return false;
  formBanzai(g, squad, lead - run);
  g.director.squadTimer = Math.max(g.director.squadTimer, 2.4);
  return true;
}

// ---- armor watch -------------------------------------------------------------

/**
 * HOLD THE LINE and the set piece keep a tank's gun laid on the pit, wound up to the latest free impact slot. It takes
 * no concurrent-attack slot, so the climax always shows armor while every hit still lands one beat at a time.
 */
export function keepArmorWatch(g: Game) {
  if (g.status !== 'active' || !(phaseOf(g) >= 4 || inSetPiece(g))) return;
  if (watchMustStandDown(g)) {
    for (const t of g.tanks) if (t.alive && t.state === 'aiming' && t.watch) standDown(t, 0.8);
    return;
  }
  for (const t of g.tanks) if (t.alive && t.state === 'aiming' && t.watch) retime(g, t);
  let aiming = 0;
  for (const t of g.tanks) if (t.alive && t.state === 'aiming') aiming++;
  if (aiming >= (surging(g) && g.integrity >= 2 ? ARMOR_WATCH.wantSurge : ARMOR_WATCH.want)) return;
  startWatch(g);
}

/** Armor holds while a ground assault or the sky is the threat, so the gunner is free to answer those. */
function watchMustStandDown(g: Game) {
  const last = g.integrity <= 1;
  const assault = g.banzai.some(b => !b.resolved && (b.committed || (last && b.timer < 1.2)))
    || g.troopers.some(t => t.alive && t.commando && (t.state === 'ledge' || last))
    || (last && g.aircraft.some(a => a.alive && a.kind === 'helicopter' && a.commando && !a.commandoDone && a.state !== 'dying' && a.x < BUNKER.x + 500));
  return assault
    || g.mines.some(m => m.alive && m.armed)
    || g.aircraft.some(a => a.alive && a.kind === 'jet' && a.state === 'flying' && !a.fired)
    || (last && g.enemyProjectiles.some(p => p.alive && !isSuppressive(p) && p.kind !== 'tankShell' && dist2(p.x, p.y, PIVOT.x, PIVOT.y) > 340 ** 2));
}

/** Holds the aim longer to keep clear of attacks launched since, or gives up if that would be too long. */
function retime(g: Game, t: Tank) {
  const flight = shellFlight(t);
  const hold = deferPastImpacts(g, g.elapsed + t.stateTimer + flight) - g.elapsed - flight;
  if (hold <= t.stateTimer + 1e-6) return;
  if (hold > ARMOR_WATCH.maxAim + 2.5) { standDown(t, 0.6); return; }
  t.stateTimer = hold; t.aimTotal = Math.max(t.aimTotal ?? hold, hold);
}

function startWatch(g: Game) {
  // A parked hull first, then the one that has waited longest.
  const readiness = (t: Tank) => (Math.abs(t.slotX - t.x) > 1 ? 50 : 0) + t.shotCooldown;
  let best: Tank | undefined;
  for (const t of g.tanks) {
    if (!t.alive || t.state !== 'driving' || !isInFiringArea(t) || skidTarget(g, t) !== null) continue;
    if (!best || readiness(t) < readiness(best)) best = t;
  }
  if (!best) return;
  const flight = shellFlight(best);
  const lead = findImpactSlot(g, aimTime(g) + flight, ARMOR_WATCH.maxAim + flight, false, true);
  if (lead >= 0) layGun(g, best, lead - flight, true);
}
