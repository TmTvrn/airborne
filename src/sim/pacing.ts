// Difficulty tuning: how hard each phase presses, how enemies scale, and how the pit's condition eases the pressure.
import { SETPIECE, SURGE, type UnitCaps } from './timeline.js';

export interface Tempo {
  readonly caps: UnitCaps;
  /** Attacks on the pit in flight at once, and the minimum seconds between their predicted impacts. */
  readonly maxAttacks: number; readonly impactGap: number;
  /** Per-tank reload and aiming wind-up (s); rockets per gunship salvo. */
  readonly tankGap: number; readonly aim: number; readonly salvo: number;
  /** Suppressive fire (cosmetic). strafe / strafeGap: tracers per gunship burst and seconds between bursts. */
  readonly strafe: number; readonly strafeGap: number;
  /** The same for troop ships' door guns. */
  readonly doorBurst: number; readonly doorGun: number;
  /** Machine-gun rounds allowed in flight. */
  readonly tracers: number;
  /** Machine guns hold fire while an aimed impact is this close (s); `assaultHold`: also during a ground assault. */
  readonly strafeClear: number; readonly assaultHold: boolean;
  /** Heavy suppressive rounds in flight while the pit is quiet / under attack; seconds between a tank's ranging shots. */
  readonly suppress: number; readonly suppressBusy: number; readonly rangeGap: readonly [number, number];
}

/** One row per phase (indexed like PHASES). */
const PHASE_TEMPO: readonly Tempo[] = [
  { caps: { helicopters: 3, transports: 1, jets: 2, infantry: 8 }, maxAttacks: 1, impactGap: 4.5, tankGap: 7, aim: 2.0, salvo: 1,
    strafe: 2, strafeGap: 3.0, doorBurst: 4, doorGun: 3.6, tracers: 5, strafeClear: 4.2, assaultHold: true, suppress: 2, suppressBusy: 1, rangeGap: [2.2, 3.8] },
  { caps: { helicopters: 4, transports: 2, jets: 2, infantry: 10 }, maxAttacks: 2, impactGap: 3.4, tankGap: 6, aim: 2.0, salvo: 2,
    strafe: 6, strafeGap: 2.8, doorBurst: 3, doorGun: 3.6, tracers: 8, strafeClear: 3.2, assaultHold: true, suppress: 2, suppressBusy: 1, rangeGap: [2.0, 3.4] },
  { caps: { helicopters: 5, transports: 2, jets: 2, infantry: 12 }, maxAttacks: 3, impactGap: 2.6, tankGap: 5.5, aim: 1.8, salvo: 2,
    strafe: 7, strafeGap: 2.4, doorBurst: 3, doorGun: 4.0, tracers: 11, strafeClear: 2.4, assaultHold: true, suppress: 3, suppressBusy: 1, rangeGap: [1.8, 3.0] },
  { caps: { helicopters: 6, transports: 2, jets: 2, infantry: 14 }, maxAttacks: 3, impactGap: 2.6, tankGap: 5.0, aim: 1.8, salvo: 2,
    strafe: 7, strafeGap: 2.2, doorBurst: 4, doorGun: 4.0, tracers: 11, strafeClear: 1.4, assaultHold: false, suppress: 3, suppressBusy: 2, rangeGap: [1.5, 2.6] },
  { caps: { helicopters: 7, transports: 3, jets: 3, infantry: 15 }, maxAttacks: 4, impactGap: 1.5, tankGap: 4.0, aim: 1.8, salvo: 3,
    strafe: 10, strafeGap: 1.6, doorBurst: 4, doorGun: 3.2, tracers: 22, strafeClear: 0.5, assaultHold: false, suppress: 5, suppressBusy: 4, rangeGap: [1.0, 1.9] }
];

/** The set piece widens the field; the final crescendo also fills the sky with harmless fire. */
export function tempoAt(phase: number, time: number): Tempo {
  const base = PHASE_TEMPO[phase]!;
  if (time >= SURGE.start) return SURGE_TEMPO;
  return time >= SETPIECE.start && time < SETPIECE.end ? { ...base, caps: SETPIECE.caps } : base;
}
const SURGE_TEMPO: Tempo = {
  ...PHASE_TEMPO[PHASE_TEMPO.length - 1]!, caps: SURGE.caps, impactGap: 1.3, salvo: 4, strafe: 12, strafeGap: 1.1, doorBurst: 5, doorGun: 2.2, tracers: 32,
  suppress: 6, suppressBusy: 5, rangeGap: [0.7, 1.4]
};

/** How enemies scale per phase (indexed like PHASES). */
export interface PhaseEnemies {
  readonly heliSpeed: readonly [number, number];
  readonly gunshipHp: number; readonly transportHp: number; readonly tankHp: number;
  readonly missileSpeed: number; readonly tankRecovery: number;
  readonly walkSpeed: number; readonly chargeSpeed: number;
  /** Speed up the knoll: the answerable last stretch of a charge. */
  readonly climbSpeed: number;
  /** Banzai telegraph (raised rifles at the cactus) in seconds, and squad size. */
  readonly banzaiWindup: number; readonly banzaiSize: number;
}
export const PHASE_ENEMIES: readonly PhaseEnemies[] = [
  { heliSpeed: [86, 98], gunshipHp: 2, transportHp: 4, tankHp: 2, missileSpeed: 200, tankRecovery: 1.5,
    walkSpeed: 66, chargeSpeed: 115, climbSpeed: 66, banzaiWindup: 3.0, banzaiSize: 3 },
  { heliSpeed: [92, 106], gunshipHp: 2, transportHp: 4, tankHp: 4, missileSpeed: 200, tankRecovery: 1.5,
    walkSpeed: 70, chargeSpeed: 120, climbSpeed: 68, banzaiWindup: 2.4, banzaiSize: 3 },
  { heliSpeed: [98, 112], gunshipHp: 2, transportHp: 5, tankHp: 4, missileSpeed: 215, tankRecovery: 1.6,
    walkSpeed: 70, chargeSpeed: 126, climbSpeed: 69, banzaiWindup: 2.0, banzaiSize: 4 },
  { heliSpeed: [104, 118], gunshipHp: 3, transportHp: 6, tankHp: 4, missileSpeed: 225, tankRecovery: 1.3,
    walkSpeed: 76, chargeSpeed: 132, climbSpeed: 72, banzaiWindup: 1.85, banzaiSize: 4 },
  { heliSpeed: [108, 122], gunshipHp: 3, transportHp: 6, tankHp: 4, missileSpeed: 225, tankRecovery: 1.15,
    walkSpeed: 76, chargeSpeed: 140, climbSpeed: 76, banzaiWindup: 1.75, banzaiSize: 4 }
];

/** After the pit takes a hit no attack may land for this long (also the sandbags' damage grace). */
export const MERCY_AFTER_HIT = 10;

/**
 * The pit's condition eases the attack spacing and reloads: untouched, damaged, last sandbag. It only ever helps a
 * struggling gunner; playing well is never punished.
 */
export const PRESSURE_BY_SANDBAGS: Readonly<Record<1 | 2 | 3, number>> = { 3: 1, 2: 1.3, 1: 5.5 };

/** A ground assault is answered with the mortar, so it keeps at least this far (s) from any other impact. */
export const GROUND_ASSAULT_GAP = 4.2;

/** The one dead-air rule: after the field has been clear this long, the next wave (or a filler wave) arrives. */
export const BREATHER_SECONDS = 2.2;
