// Difficulty tuning: what the director does per phase, how enemies scale per phase, and the adaptive-pressure rules.

/**
 * Per phase (the last row is the final crescendo, SURGE.start on):
 * - floor / floorEnd: live hostiles the director tops the field up to, climbing through the phase;
 * - cap / capEnd: on-screen hostiles above which scheduled troop formations hold back;
 * - gap: seconds between director reinforcements; tanks: armor the director wants;
 * - threatGap: minimum seconds between attack launches on the pit; maxAttacks: attacks in flight at once;
 * - impactGap: minimum seconds between the predicted impacts of concurrent attacks;
 * - tankGap: per-tank reload; aim: tank aiming wind-up (s); idleReload: reload multiplier while nothing telegraphs;
 * - banzaiGap: seconds between charges; salvo: rockets per gunship attack;
 * - strafe / strafeGap: tracers per gunship burst and seconds between bursts; doorGun / doorBurst: the same for troop
 *   ships; tracers: machine-gun rounds allowed in flight;
 * - strafeClear: machine guns hold fire while an aimed impact is due within this many seconds; assaultHold: they also
 *   hold during a ground assault;
 * - suppress / suppressBusy: heavy suppressive rounds in flight while the pit is quiet / under attack; rangeGap:
 *   seconds between a tank's ranging shots;
 * - pincer: ahead of par, a ground assault may land this close (s) to another attack.
 */
export const DIRECTOR = [
  { floor: 3, floorEnd: 4, cap: 6, capEnd: 7, gap: 2.4, threatGap: 2.5, maxAttacks: 2, impactGap: 3.0, tankGap: 7, banzaiGap: 2.4, aim: 2.0, salvo: 1, tanks: 0,
    strafe: 2, strafeGap: 3.0, doorGun: 3.6, doorBurst: 4, tracers: 5, strafeClear: 4.2, assaultHold: true, suppress: 2, suppressBusy: 1, rangeGap: [2.2, 3.8], pincer: 4.2, idleReload: 1 },
  { floor: 5, floorEnd: 8, cap: 8, capEnd: 12, gap: 1.8, threatGap: 2.4, maxAttacks: 2, impactGap: 2.6, tankGap: 5.0, banzaiGap: 3.2, aim: 2.0, salvo: 2, tanks: 2,
    strafe: 6, strafeGap: 2.8, doorGun: 3.6, doorBurst: 3, tracers: 8, strafeClear: 3.2, assaultHold: true, suppress: 2, suppressBusy: 1, rangeGap: [2.0, 3.4], pincer: 4.2, idleReload: 3 },
  { floor: 9, floorEnd: 12, cap: 13, capEnd: 18, gap: 1.5, threatGap: 2.0, maxAttacks: 2, impactGap: 2.8, tankGap: 6.0, banzaiGap: 5.0, aim: 1.95, salvo: 2, tanks: 3,
    strafe: 7, strafeGap: 2.4, doorGun: 4.0, doorBurst: 3, tracers: 11, strafeClear: 2.4, assaultHold: true, suppress: 3, suppressBusy: 1, rangeGap: [1.8, 3.0], pincer: 2.0, idleReload: 2 },
  { floor: 16, floorEnd: 20, cap: 22, capEnd: 28, gap: 1.1, threatGap: 1.6, maxAttacks: 3, impactGap: 2.5, tankGap: 5.2, banzaiGap: 4.6, aim: 1.9, salvo: 2, tanks: 4,
    strafe: 7, strafeGap: 2.2, doorGun: 4.0, doorBurst: 4, tracers: 11, strafeClear: 1.4, assaultHold: false, suppress: 3, suppressBusy: 2, rangeGap: [1.5, 2.6], pincer: 1.6, idleReload: 2 },
  { floor: 24, floorEnd: 27, cap: 31, capEnd: 36, gap: 0.8, threatGap: 1.3, maxAttacks: 3, impactGap: 2.2, tankGap: 4.6, banzaiGap: 4.2, aim: 1.85, salvo: 3, tanks: 4,
    strafe: 10, strafeGap: 1.6, doorGun: 3.2, doorBurst: 4, tracers: 22, strafeClear: 0.5, assaultHold: false, suppress: 5, suppressBusy: 4, rangeGap: [1.0, 1.9], pincer: 1.4, idleReload: 2 },
  { floor: 21, floorEnd: 21, cap: 36, capEnd: 36, gap: 0.7, threatGap: 1.5, maxAttacks: 3, impactGap: 2.6, tankGap: 4.6, banzaiGap: 4.2, aim: 1.85, salvo: 3, tanks: 4,
    strafe: 12, strafeGap: 1.1, doorGun: 2.2, doorBurst: 5, tracers: 32, strafeClear: 0.4, assaultHold: false, suppress: 6, suppressBusy: 5, rangeGap: [0.7, 1.4], pincer: 1.4, idleReload: 2 }
] as const;

/** How enemies scale per phase (indexed like PHASES). */
export interface PhaseEnemies {
  readonly heliSpeed: readonly [number, number];
  /** Chance a troop ship drops sticks of two instead of one; null: always two (no roll). */
  readonly doubleStickChance: number | null;
  /** Helicopters per director reinforcement, and drop points on each. */
  readonly reinforceShips: 1 | 2 | 3; readonly reinforceDrops: 1 | 2 | 3;
  readonly reinforceCargo: 1 | 2; readonly maxGunships: number;
  readonly gunshipHp: number; readonly transportHp: number; readonly transportMines: number; readonly tankHp: number;
  readonly missileSpeed: number; readonly tankRecovery: number;
  readonly walkSpeed: number; readonly chargeSpeed: number;
  /** Speed up the knoll: the answerable last stretch of a charge. */
  readonly climbSpeed: number;
  /** Banzai telegraph (raised rifles at the cactus) in seconds, and squad size. */
  readonly banzaiWindup: number; readonly banzaiSize: number;
  /** Seconds without a telegraphed wind-up before one is forced (null: never). See telegraphKeeper.ts. */
  readonly quietLimit: number | null;
}
export const PHASE_ENEMIES: readonly PhaseEnemies[] = [
  { heliSpeed: [86, 98], doubleStickChance: 0.25, reinforceShips: 1, reinforceDrops: 1, reinforceCargo: 1, maxGunships: 0, gunshipHp: 2, transportHp: 4, transportMines: 0, tankHp: 2,
    missileSpeed: 200, tankRecovery: 1.5, walkSpeed: 66, chargeSpeed: 120, climbSpeed: 68, banzaiWindup: 3.0, banzaiSize: 3, quietLimit: null },
  { heliSpeed: [92, 106], doubleStickChance: 0.5, reinforceShips: 1, reinforceDrops: 2, reinforceCargo: 1, maxGunships: 1, gunshipHp: 2, transportHp: 4, transportMines: 0, tankHp: 4,
    missileSpeed: 200, tankRecovery: 1.5, walkSpeed: 70, chargeSpeed: 122, climbSpeed: 68, banzaiWindup: 1.9, banzaiSize: 3, quietLimit: null },
  { heliSpeed: [98, 112], doubleStickChance: 0.65, reinforceShips: 2, reinforceDrops: 2, reinforceCargo: 1, maxGunships: 1, gunshipHp: 2, transportHp: 5, transportMines: 1, tankHp: 4,
    missileSpeed: 200, tankRecovery: 1.5, walkSpeed: 70, chargeSpeed: 128, climbSpeed: 70, banzaiWindup: 1.8, banzaiSize: 4, quietLimit: 5 },
  { heliSpeed: [104, 118], doubleStickChance: null, reinforceShips: 2, reinforceDrops: 3, reinforceCargo: 2, maxGunships: 2, gunshipHp: 3, transportHp: 6, transportMines: 1, tankHp: 4,
    missileSpeed: 208, tankRecovery: 1.3, walkSpeed: 76, chargeSpeed: 135, climbSpeed: 73, banzaiWindup: 1.75, banzaiSize: 4, quietLimit: 4 },
  { heliSpeed: [108, 122], doubleStickChance: null, reinforceShips: 3, reinforceDrops: 3, reinforceCargo: 2, maxGunships: 3, gunshipHp: 3, transportHp: 6, transportMines: 2, tankHp: 4,
    missileSpeed: 214, tankRecovery: 1.15, walkSpeed: 76, chargeSpeed: 142, climbSpeed: 77, banzaiWindup: 1.7, banzaiSize: 4, quietLimit: 2 }
];

/** Quiet period on new attack impacts after the pit takes a hit; also the sandbags' damage grace. */
export const MERCY_AFTER_HIT = 6;

/**
 * Adaptive pressure. Par: sandbags intact until `par[0]` s, one hit by `par[1]` s. "Strain" scales attack spacing by
 * how far the position is ahead of or behind par; on the last sandbag it never drops below `lastStand`. While the
 * position stays ahead of par the push hardens over `ramp` seconds (strain to `rampFloor` x, pincer to `rampPincer` x).
 */
export const PRESSURE = {
  par: [150, 320] as const,
  ahead2: 0.9, ahead1: 0.95, even: 1.08, evenLate: 1.3, behind1: 1.55, behind2: 2.1, lastStand: 3.4,
  ramp: 25, rampFloor: 0.92, rampPincer: 0.85,
  /** For `recover` seconds after a sandbag is lost, strain is at least `recoverStrain`. */
  recover: 30, recoverStrain: 1.5
};

/**
 * Telegraph keeper: when the field has been quiet past the phase's quietLimit, a wind-up is started and stretched (up
 * to `maxAim` / `maxWindup` s, plus `stretch` s after ~0.9 s of dark) so its impact lands in a free slot of the attack
 * clock. Its impact gaps use the pressure strain capped at `strainCap`.
 */
export const KEEPER = { maxAim: 3.2, maxWindup: 4.5, strainCap: 2.0, stretch: 1.5 } as const;

/**
 * Armor watch (HOLD THE LINE and the set piece): `want` tanks (`wantSurge` in the final crescendo with two sandbags)
 * keep a gun laid on the pit, wound up to the next free impact slot (at most `maxAim` s).
 */
export const ARMOR_WATCH = { want: 1, wantSurge: 2, maxAim: 6.5 } as const;
