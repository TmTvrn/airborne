// Logical composition is 960x600 (16:10). All gameplay geometry is measured
// against the painted battlefield plate in assets/plate_day.jpg.
import type { RibbonId } from './types.js';

export const W = 960;
export const H = 600;
export const FIXED_DT = 1 / 60;
export const MISSION_SECONDS = 360;
export const GAMEPLAY_SEED = 1984;

export const RIBBONS: ReadonlyArray<{ id: RibbonId; label: string; stripes: readonly [string, string, string] }> = [
  { id: 'ironRidge', label: 'IRON RIDGE', stripes: ['#3C5A3E', '#D8B57A', '#8C3A2B'] },
  { id: 'domino', label: 'DOMINO', stripes: ['#2E3A4A', '#F2E7D3', '#C9442E'] },
  { id: 'coldSteel', label: 'COLD STEEL', stripes: ['#294B5C', '#7FE3F0', '#E8F7FA'] },
  { id: 'interceptor', label: 'INTERCEPTOR', stripes: ['#4A2538', '#FF9F43', '#FFD24D'] }
];

// Desert floor: where infantry feet and tank treads sit.
export const GROUND_Y = 478;
// Gun emplacement on the low knoll at the left edge (like the 1984 original).
export const BUNKER = { x: 140, y: 384 } as const;           // centre of the sandbag ring (hitbox)
export const PIVOT = { x: 152, y: 364 } as const;            // AA gun pivot, shared by sim + render
export const MORTAR_ORIGIN = { x: PIVOT.x - 26, y: PIVOT.y + 6 } as const; // mortar tube pivot, shared by sim + render
export const SANDBAG_OVERLAY = { x: 62, y: 376, w: 160, h: 30 } as const;
export const BUNKER_RADIUS = 46;

export const PHASE_TIME = { heavyDrop: 36, airAlarm: 85, combinedArms: 150, holdLine: 255 } as const;

export const UNITS = {
  trooperH: 9,          // trooper (x,y) is the body centre; feet are y+9
  tankH: 13,            // tank (x,y) is hull centre; treads touch y+13
  lethalFall: 80,       // a cut canopy above this height is a fatal fall
  tankCrashFall: 100,
  /** Longest tank aiming wind-up. The live value is per tank (Tank.aimTotal, 1.4-2.0 s, shorter in later phases). */
  tankAimTime: 2.0,
  tankBarrelOffset: { x: -11.5, y: -9.8 },
  tankBarrelLen: 30,
  commandoDropOffset: 115, // drops on right slope of knoll (x ~255), cleanly inside AA arc
  commandoLedgeTime: 2.6,
  crushRadius: 26,
  crushStunRadius: 38,
  airMineRadius: 115,
  banzaiSizeEarly: 3,
  banzaiSizeLate: 4
} as const;

// Knoll profile, left -> right, used for mortar impacts and the banzai climb.
export const KNOLL: ReadonlyArray<{ x: number; y: number }> = [
  { x: 0, y: 378 }, { x: 70, y: 376 }, { x: 214, y: 392 }, { x: 250, y: 412 },
  { x: 300, y: 438 }, { x: 350, y: 455 }, { x: 395, y: 470 }, { x: 420, y: GROUND_Y }
];
export const KNOLL_FOOT_X = 420;
export const CACTUS = { x: 566, y: GROUND_Y } as const;     // landmark + infantry rally point
export const RALLY_X = 600;                                   // troops gather just right of the cactus
// Firing positions for landed armor, spaced wider than a hull so live tanks and wrecks never stack.
// Uneven spacing (plus a small per-tank jitter) so parked armor never reads as a stamped row, and kept
// off the rally grid at the cactus (~x 600-700) so a parked hull never hides the infantry crowd.
export const TANK_SLOTS = [451, 531, 708, 778, 862, 932] as const;
/** Closest a tank hull centre may sit to the knoll (treads stay on the flat). */
export const TANK_MIN_X = 446;
/** Minimum x distance between two ground tanks' hull centres (any depth lane): hulls (barrels included) never overlap. */
export const TANK_SEPARATION = 64;

// Sky bands (centre y): every aircraft class owns an altitude band so silhouettes do not stack.
// Jets streak high above the transports, troop helicopters below them, gunships lowest. The top strip
// (y 8-53) belongs to caption plates: no jet centre ever climbs above `jetCeiling` (sprite top ~62).
// Transports are drawn 1.15x (the C-130 reads clearly bigger than a helicopter), so their band sits
// well clear of both the jets above and the troop ships below.
export const SKY = {
  jet: [84, 94, 104] as const,
  jetCeiling: 78,
  transport: [134, 152] as const,
  heli: [200, 230, 260] as const,
  gunship: 292
} as const;
/** Render scale of the transport airframe (track B draws it this much larger); its hit radius and cargo doors scale with it. */
export const TRANSPORT_SCALE = 1.15;

// Ground depth lanes (Trooper.depth, px; negative = further back) and the rally grid at the cactus.
export const GROUND_LANES = [-10, -3, 5] as const;
export const RALLY_COLS = 6;
export const RALLY_COL_GAP = 17;

export function groundAt(x: number) {
  if (x <= KNOLL[0]!.x) return KNOLL[0]!.y;
  if (x >= KNOLL_FOOT_X) return GROUND_Y;
  for (let i = 1; i < KNOLL.length; i++) {
    const a = KNOLL[i - 1]!, b = KNOLL[i]!;
    if (x <= b.x) { const t = (x - a.x) / (b.x - a.x); return a.y + (b.y - a.y) * t; }
  }
  return GROUND_Y;
}

export const COLORS = {
  friendly: '#7FE3F0', mortar: '#B9AEFF',
  hostile: '#FF5A3C', warning: '#FFC550', critical: '#FF3D6E', heatWarm: '#FF9B45', heatHot: '#FF4F38',
  relief: '#7DF0C8', text: '#FFF7EA', textMuted: '#E7D3BE', hudBg: 'rgba(28,18,14,0.55)',
  fire: '#FFB347', fireCore: '#FFF3C4', canopy: '#EDE6D6', canopyStripe: '#C9533B',
  infantry: '#5B6B3A', infantryDark: '#2F3A1E'
} as const;

export const LIMITS = {
  // enemyProjectiles caps rockets, shells and missiles; strafing tracers have their own cap (tracers) so
  // suppressive fire can never crowd out an aimed attack. infantry caps every live soldier (chutes included),
  // which keeps the ground crowd at ~15: late escalation comes from the sky instead.
  aaShells: 12, mortarShells: 4, enemyProjectiles: 16, tracers: 22, helicopters: 8, transports: 3, jets: 3, infantry: 15, tanks: 5, particles: 400,
  // Ground scars (craters, scorch) stay on the field for minutes and recycle oldest-first past this many.
  decals: 64,
  // Sprite-particle budgets. Smoke, dust and fire puffs are drawn with drawImage, and Chrome's 2D canvas
  // force-flushes a frame that references more than ~250 images, which multiplies render cost. These caps
  // keep particle images to ~160 per frame, leaving headroom for unit sprites and wreck smoke.
  puffs: 90, fireParticles: 70,
  // Burning tank wrecks kept on the field (each carries a smoke plume of sprite draws).
  wrecks: 2
} as const;

export const WEAPONS = {
  stowedCoolMult: 1.6,
  hotSwapVent: 0.18,
  aa: {
    // Denser stream (interval 0.21 -> 0.16 s) with heat per shot scaled so heat per second is unchanged (0.262/s).
    speed: 680, radius: 5, life: 1.7, interval: 0.16, muzzle: 30, nudgeGain: 1.0, maxNudgeDeg: 30, maxNudgeStepDeg: 10,
    heatPerShot: 0.042, coolIdle: 0.34, coolHeld: 0.10, warn: 0.72, lockMin: 0.55, resumeHeat: 0.32, turretDegPerSec: 620,
    minDeg: -14, maxDeg: 102
  },
  mortar: {
    gravity: 760, radius: 5, interval: 0.48, heatPerShot: 0.24, cool: 0.20, warn: 0.65, lockMin: 0.75, resumeHeat: 0.3,
    lethalInner: 34, lethalOuter: 60, stunOuter: 84, tankRadius: 46, minX: 250, maxX: 940, minT: 0.62, maxT: 1.2
  }
} as const;

/**
 * Final crescendo: from `start` (the ALL-OUT ASSAULT set piece rolling into the last 30 s) the sky fills past the
 * HOLD THE LINE ceiling: more airframes at once, chutes everywhere and a wall of harmless suppressive fire. The
 * caps below replace LIMITS for those seconds (DIRECTOR's last row replaces its tuning); lethal attacks stay on the
 * attack clock, never tighter than HOLD THE LINE.
 */
export const SURGE = {
  start: 326,
  helicopters: 11, transports: 4, jets: 4, infantry: 21, tracers: 32
} as const;

/**
 * Telegraph keeper: when no telegraphed wind-up has been on screen for `delay` s, the director starts one at once
 * (a tank lays its gun, troops at the cactus form a charge, early on a squad doubles in already formed up) and
 * stretches its wind-up up to `maxAim` / `maxWindup` s so its impact still lands in a free slot of the attack clock:
 * the climax never goes dark, and the hits themselves stay spaced. Its impact gaps use the pressure strain up to
 * `strainCap` (still wider than a healthy position's spacing).
 */
export const KEEPER = { delay: 0.05, maxAim: 5.0, maxWindup: 7.0, strainCap: 2.0 } as const;

export type SpawnKind = 'helicopter' | 'transport' | 'jet';
export interface SpawnSpec {
  time: number; kind: SpawnKind; drops?: 1 | 2 | 3; exact?: boolean; phaseEnd: number; commando?: boolean; lane?: 0 | 1 | 2; variant?: 'troop' | 'gunship';
  /** Formation size: helicopters fly in echelon (2-3 abreast, staggered), jets in pairs. */
  count?: 1 | 2 | 3;
  /** Tanks carried by a transport (dropped one after another). */
  cargo?: 1 | 2;
  /** Air mines aboard a transport (overrides the phase default; released from AIR ALARM on). */
  mines?: number;
  /** Optional set-piece announcement shown when the wave launches. */
  caption?: string; captionSub?: string;
  /** Set-piece jets launch on time instead of waiting for the previous attack to resolve. */
  force?: boolean;
}

// Authored six-minute mission with rapid threat escalation. Everything enters from the right.
export const PHASES = [
  { start: 0, name: 'CONTACT' }, { start: 36, name: 'HEAVY DROP' }, { start: 85, name: 'AIR ALARM' },
  { start: 150, name: 'COMBINED ARMS' }, { start: 255, name: 'HOLD THE LINE' }
] as const;

// Pressure director, per phase. It keeps the field from going quiet and keeps attacks readable:
// - floor: live hostiles the director tops the field up to (on top of the authored schedule);
// - cap: on-screen hostiles above which scheduled troop formations hold back (the escalation curve is
//   steep, not tall: each phase peaks ~25-50% higher than the last, and late growth comes from the sky);
// - gap: seconds between director reinforcements;
// - threatGap: minimum seconds between attack launches on the pit (tank aim, gunship salvo,
//   jet missile, banzai charge, armed air mine);
// - maxAttacks: telegraphed attacks allowed in flight at once (wind-ups overlap late in the mission);
// - impactGap: minimum seconds between the predicted *impacts* of concurrent attacks, so however many
//   wind-ups overlap, the hits still arrive one answerable beat at a time;
// - tankGap: per-tank reload between aimed shots; banzaiGap: between banzai charges;
// - aim: tank aiming wind-up (s); salvo: rockets per gunship attack; tanks: armor the director wants;
// - strafe / strafeGap: tracer rounds per gunship strafing burst and seconds between bursts, doorGun /
//   doorBurst: seconds between troop-ship door-gun bursts and rounds per burst, tracers: machine-gun rounds
//   allowed in flight at once (suppressive fire raking the slope, never the pit; it climbs phase by phase
//   up to LIMITS.tracers);
// - strafeClear: machine guns hold fire while an aimed impact on the pit is due within this many seconds,
//   and assaultHold: they also hold for a ground assault (early phases, so the first charges read cleanly;
//   from COMBINED ARMS the slope is raked through everything);
// - suppress / suppressBusy: heavy suppressive rounds (tank ranging shells, slope rockets) allowed in flight
//   while the pit is quiet / while an attack is in progress, and rangeGap: seconds between a tank's ranging shots;
// - pincer: once the position is ahead of par, a ground assault may land this close (s) to another attack,
//   so the gunner needs both weapons at once (chip damage for a skilled player from AIR ALARM on);
// - idleReload: reload speed multiplier for armor while no telegraphed attack is on the field (keeps a
//   readable wind-up going instead of dead air).
export const DIRECTOR = [
  { floor: 3, cap: 6, gap: 2.4, threatGap: 2.5, maxAttacks: 2, impactGap: 3.0, tankGap: 7, banzaiGap: 2.4, aim: 2.0, salvo: 1, tanks: 0,
    strafe: 2, strafeGap: 3.0, doorGun: 3.6, doorBurst: 4, tracers: 5, strafeClear: 4.2, assaultHold: true, suppress: 2, suppressBusy: 1, rangeGap: [2.2, 3.8], pincer: 4.2, idleReload: 1 },
  { floor: 5, cap: 9, gap: 1.8, threatGap: 2.4, maxAttacks: 2, impactGap: 2.6, tankGap: 5.0, banzaiGap: 3.2, aim: 2.0, salvo: 1, tanks: 2,
    strafe: 6, strafeGap: 2.8, doorGun: 3.6, doorBurst: 3, tracers: 8, strafeClear: 3.2, assaultHold: true, suppress: 2, suppressBusy: 1, rangeGap: [2.0, 3.4], pincer: 4.2, idleReload: 3 },
  { floor: 9, cap: 15, gap: 1.5, threatGap: 2.0, maxAttacks: 2, impactGap: 2.8, tankGap: 6.0, banzaiGap: 5.0, aim: 1.95, salvo: 1, tanks: 3,
    strafe: 7, strafeGap: 2.4, doorGun: 4.0, doorBurst: 3, tracers: 11, strafeClear: 2.4, assaultHold: true, suppress: 3, suppressBusy: 1, rangeGap: [1.8, 3.0], pincer: 2.0, idleReload: 2 },
  { floor: 11, cap: 18, gap: 1.3, threatGap: 1.6, maxAttacks: 3, impactGap: 2.5, tankGap: 5.2, banzaiGap: 4.6, aim: 1.9, salvo: 2, tanks: 4,
    strafe: 7, strafeGap: 2.2, doorGun: 4.0, doorBurst: 4, tracers: 11, strafeClear: 1.4, assaultHold: false, suppress: 3, suppressBusy: 2, rangeGap: [1.5, 2.6], pincer: 1.6, idleReload: 2 },
  { floor: 18, cap: 27, gap: 0.9, threatGap: 1.3, maxAttacks: 3, impactGap: 2.2, tankGap: 4.6, banzaiGap: 4.2, aim: 1.85, salvo: 3, tanks: 4,
    strafe: 10, strafeGap: 1.6, doorGun: 3.2, doorBurst: 4, tracers: 22, strafeClear: 0.5, assaultHold: false, suppress: 5, suppressBusy: 4, rangeGap: [1.0, 1.9], pincer: 1.4, idleReload: 2 },
  // Final crescendo (SURGE.start on): the HOLD THE LINE row with a higher ceiling, faster reinforcement and a wall of
  // suppressive fire. The lethal side eases a touch (2-rocket salvos, wider impact gaps): the gunner has a sky full of
  // targets to work through, and every hit still arrives one answerable beat at a time.
  { floor: 21, cap: 36, gap: 0.7, threatGap: 1.5, maxAttacks: 3, impactGap: 2.6, tankGap: 4.6, banzaiGap: 4.2, aim: 1.85, salvo: 2, tanks: 4,
    strafe: 12, strafeGap: 1.1, doorGun: 2.2, doorBurst: 5, tracers: 32, strafeClear: 0.4, assaultHold: false, suppress: 6, suppressBusy: 5, rangeGap: [0.7, 1.4], pincer: 1.4, idleReload: 2 }
] as const;
/** Quiet period on new attack launches after the pit takes a hit. */
export const MERCY_AFTER_HIT = 6;
/**
 * Adaptive pressure. Par: the sandbags are expected to start failing mid-mission (intact until `par[0]` s,
 * one hit by `par[1]` s). strain scales attack spacing (wind-up gaps, impact gaps, reloads) by how far the
 * position is ahead of par (negative deficit) or behind it; behind par the director eases right off so a damaged
 * position can recover, and on its last sandbag it never drops below `lastStand`. At par it is `even` until the
 * first sandbag is due and `evenLate` after (breathing room once a hit has been taken). While the position stays
 * ahead of par the push hardens over `ramp` seconds: strain falls to `rampFloor` x and the pincer gap to
 * `rampPincer` x, so a skilled gunner takes chip damage in the middle phases instead of coasting.
 */
export const PRESSURE = {
  par: [105, 285] as const,
  ahead2: 0.65, ahead1: 0.75, even: 1.08, evenLate: 1.3, behind1: 1.55, behind2: 2.1, lastStand: 2.6,
  ramp: 40, rampFloor: 0.65, rampPincer: 0.5,
  /** For `recover` seconds after a sandbag is lost, strain is at least `recoverStrain`. */
  recover: 30, recoverStrain: 1.5
};

type RawSpawn = Omit<SpawnSpec, 'phaseEnd'>;
const h = (time: number, count: 1 | 2 | 3, drops: 1 | 2 | 3, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'helicopter', count, drops, ...extra });
const gs = (time: number, count: 1 | 2 = 1, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'helicopter', variant: 'gunship', count, exact: true, ...extra });
const tr = (time: number, cargo: 1 | 2 = 1, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'transport', cargo, exact: true, ...extra });
const jet = (time: number, count: 1 | 2 = 1, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'jet', count, exact: true, ...extra });
const commando = (time: number): RawSpawn => ({ time, kind: 'helicopter', count: 1, drops: 1, commando: true });

const RAW_SCHEDULE: RawSpawn[] = [
  // Phase 0: CONTACT (0:00-0:36) - a light opening: single troop ships, a pair over the field at 0:14, a commando run at 0:22
  h(2, 1, 2, { exact: true, lane: 1 }), h(6.5, 1, 2), h(11.2, 2, 2, { exact: true }), h(18, 1, 2), commando(22), h(25, 1, 2),
  h(29.5, 2, 2), h(34, 1, 2),
  // Phase 1: HEAVY DROP (0:36-1:25) - transports open it so armor is rolling by 0:50, first gunships, and troop-ship
  // pairs crossing the upper sky; a mine-layer closes it so air mines are drifting down as AIR ALARM opens
  tr(36.2, 2), h(38.6, 2, 2, { exact: true, lane: 0 }), h(40, 1, 3), h(42.8, 2, 2, { exact: true, lane: 2 }), h(44, 2, 2), tr(47), gs(49),
  h(50.2, 2, 2, { exact: true, lane: 0 }), tr(51.4), h(54, 1, 3), tr(59), commando(62), h(64, 2, 2), h(66.6, 2, 2, { exact: true, lane: 2 }), gs(68),
  h(70.5, 2, 2, { exact: true, lane: 0 }), h(73, 1, 3), tr(76, 2),
  gs(79), tr(80.4, 1, { mines: 2 }), h(82, 2, 2),
  // Phase 2: AIR ALARM (1:25-2:30) - the opening jet runs in on time (a clean lock-on read), air mines, gunships on station
  jet(85.4, 1, { force: true }), h(89, 1, 3), tr(93), gs(98), h(101, 2, 2), jet(105), tr(108, 2), gs(111), h(113, 1, 3), commando(116), jet(120), h(123, 2, 2), gs(127),
  tr(130, 2), jet(135, 2), h(138, 2, 2), commando(142), gs(145),
  // Phase 3: COMBINED ARMS (2:30-4:15) - sustained multi-threat pressure, gunship pairs and heavier transports
  h(151, 2, 3, { exact: true }), tr(153, 2), jet(158), gs(162), h(165, 2, 2), commando(169), tr(172, 2), jet(177, 2), gs(180, 2), h(183, 2, 2),
  tr(189, 2), jet(193), h(196, 2, 3), gs(199), tr(201, 2), h(204, 3, 2, { exact: true }), jet(207), commando(212), gs(214, 2), tr(216, 2), h(219, 2, 3),
  jet(223, 2), gs(227), h(230, 3, 2), tr(234, 2), jet(238), gs(240, 2), h(242, 3, 2), commando(246), gs(249), tr(252),
  // Phase 4: HOLD THE LINE (4:15-6:00) - the sky fills: gunship pairs strafing, heavy transports, jet pairs, formations
  jet(256, 2), h(258, 3, 3), tr(261, 2), gs(265, 2), h(269, 3, 2), jet(273), gs(275, 2), commando(276), tr(278, 2), h(282, 3, 3), gs(286, 2), jet(290, 2),
  tr(293, 2), h(296, 3, 2), gs(300, 2), jet(304), h(307, 3, 3), tr(310, 2), commando(313), gs(315.5, 2),
  // Set-piece: ALL-OUT ASSAULT (5:18-5:33) - formations, heavy transports, a gunship pair and a jet pair at once
  tr(318.5, 2), h(320, 3, 3, { exact: true, caption: 'ALL-OUT ASSAULT', captionSub: 'Everything they have, at once. Hold!' }), tr(322, 2), gs(324, 2),
  // Final crescendo (SURGE, 5:26-6:00): formation after formation, chutes everywhere, transports stacked up, jet pairs
  h(326, 3, 3, { exact: true }), h(327.6, 3, 3, { exact: true }), jet(328.6, 2, { force: true }), tr(329, 2), h(330.4, 3, 3, { exact: true }),
  h(332, 3, 3, { exact: true }), gs(333, 2), tr(334.4, 2), h(335.8, 3, 3, { exact: true }), h(337.4, 3, 3, { exact: true }), gs(340, 2), jet(341, 2),
  h(341.6, 3, 3, { exact: true }), tr(343, 2), h(344.6, 3, 3, { exact: true }), tr(346, 2), commando(347), h(347.6, 3, 3, { exact: true }), jet(349, 2),
  h(350.2, 3, 3, { exact: true }), gs(351, 2), h(352.6, 3, 3, { exact: true }), tr(353.6, 2), jet(354.6, 2), h(355.2, 3, 3, { exact: true }), h(357, 2, 3, { exact: true })
];

const phaseEndFor = (t: number) => PHASES.find(p => p.start > t)?.start ?? MISSION_SECONDS;
export const SCHEDULE: SpawnSpec[] = RAW_SCHEDULE.map(s => ({ ...s, phaseEnd: phaseEndFor(s.time) }));
