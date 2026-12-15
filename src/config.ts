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
  tankAimTime: 1.15,
  tankBarrelOffset: { x: -11.5, y: -9.8 },
  tankBarrelLen: 30,
  commandoDropOffset: 115, // drops on right slope of knoll (x ~255), cleanly inside AA arc
  commandoLedgeTime: 2.1,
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
export const TANK_SLOTS = [474, 548, 622, 696, 770, 844] as const;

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
  aaShells: 8, mortarShells: 4, enemyProjectiles: 14, helicopters: 8, transports: 3, jets: 3, infantry: 18, tanks: 5, particles: 400, decals: 32,
  // Sprite-particle budgets. Smoke, dust and fire puffs are drawn with drawImage, and Chrome's 2D canvas
  // force-flushes a frame that references more than ~250 images, which multiplies render cost. These caps
  // keep particle images to ~160 per frame, leaving headroom for unit sprites and wreck smoke.
  puffs: 90, fireParticles: 70,
  wrecks: 3
} as const;

export const WEAPONS = {
  stowedCoolMult: 1.6,
  hotSwapVent: 0.18,
  aa: {
    speed: 680, radius: 5, life: 1.7, interval: 0.21, muzzle: 30, nudgeGain: 1.0, maxNudgeDeg: 30, maxNudgeStepDeg: 10,
    heatPerShot: 0.055, coolIdle: 0.34, coolHeld: 0.10, warn: 0.72, lockMin: 0.55, resumeHeat: 0.32, turretDegPerSec: 620,
    minDeg: -14, maxDeg: 102
  },
  mortar: {
    gravity: 760, radius: 5, interval: 0.48, heatPerShot: 0.24, cool: 0.20, warn: 0.65, lockMin: 0.75, resumeHeat: 0.3,
    lethalInner: 34, lethalOuter: 60, stunOuter: 84, tankRadius: 46, minX: 250, maxX: 940, minT: 0.62, maxT: 1.2
  }
} as const;

export type SpawnKind = 'helicopter' | 'transport' | 'jet';
export interface SpawnSpec {
  time: number; kind: SpawnKind; drops?: 1 | 2 | 3; exact?: boolean; phaseEnd: number; commando?: boolean; lane?: 0 | 1 | 2; variant?: 'troop' | 'gunship';
  /** Formation size: helicopters fly in echelon (2-3 abreast, staggered), jets in pairs. */
  count?: 1 | 2 | 3;
  /** Tanks carried by a transport (dropped one after another). */
  cargo?: 1 | 2;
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
// - gap: seconds between director reinforcements;
// - threatGap: minimum seconds between attack launches on the pit (tank shot, gunship salvo,
//   jet missile, banzai charge), so threats arrive one readable beat at a time;
// - tankGap: minimum seconds between tank shots; banzaiGap: between banzai charges;
// - tanks: armor the director wants on the field.
export const DIRECTOR = [
  { floor: 2, gap: 3.0, threatGap: 6.0, tankGap: 7, banzaiGap: 9, tanks: 0 },
  { floor: 3, gap: 2.6, threatGap: 6.0, tankGap: 6.5, banzaiGap: 8.5, tanks: 2 },
  { floor: 4, gap: 2.2, threatGap: 6.0, tankGap: 6.2, banzaiGap: 8.5, tanks: 3 },
  { floor: 5, gap: 1.8, threatGap: 6.0, tankGap: 6.0, banzaiGap: 8, tanks: 4 },
  { floor: 6, gap: 1.4, threatGap: 5.8, tankGap: 5.6, banzaiGap: 7.5, tanks: 4 }
] as const;
/** Quiet period on new attack launches after the pit takes a hit. */
export const MERCY_AFTER_HIT = 9;

type RawSpawn = Omit<SpawnSpec, 'phaseEnd'>;
const h = (time: number, count: 1 | 2 | 3, drops: 1 | 2 | 3, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'helicopter', count, drops, ...extra });
const gs = (time: number, count: 1 | 2 = 1, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'helicopter', variant: 'gunship', count, exact: true, ...extra });
const tr = (time: number, cargo: 1 | 2 = 1, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'transport', cargo, exact: true, ...extra });
const jet = (time: number, count: 1 | 2 = 1, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'jet', count, exact: true, ...extra });
const commando = (time: number): RawSpawn => ({ time, kind: 'helicopter', count: 1, drops: 1, commando: true });

const RAW_SCHEDULE: RawSpawn[] = [
  // Phase 0: CONTACT (0:00-0:36) - troop helicopters, chutes in the sky from the first seconds, first pair at 0:11
  h(2, 1, 2, { exact: true, lane: 1 }), h(7, 1, 3), h(11, 2, 2, { exact: true }), h(17, 1, 3), h(22, 1, 3), commando(28), h(31, 2, 2),
  // Phase 1: HEAVY DROP (0:36-1:25) - transports land armor early, first gunships, pairs
  tr(37), h(41, 1, 3), h(46, 2, 2), tr(50), gs(53), h(57, 2, 3), tr(63), h(67, 1, 3), commando(70), gs(74), h(77, 2, 3), tr(81),
  // Phase 2: AIR ALARM (1:25-2:30) - jets, air mines, two-tank transports
  jet(86), h(89, 2, 3), tr(93), gs(98), h(101, 1, 3), jet(105), tr(108, 2), h(112, 2, 3), commando(116), jet(120), h(123, 2, 3), gs(127),
  tr(130, 2), jet(135, 2), h(138, 2, 3), commando(142), gs(145),
  // Phase 3: COMBINED ARMS (2:30-4:15) - sustained multi-threat pressure, formations of three
  h(151, 2, 3, { exact: true }), tr(153, 2), jet(158), gs(162), h(165, 2, 3), commando(169), tr(172, 2), jet(177, 2), h(180, 3, 2), gs(185),
  tr(189, 2), jet(193), h(196, 2, 3), gs(199), tr(201, 2), h(204, 3, 3, { exact: true }), jet(207), commando(212), tr(216, 2), h(219, 2, 3),
  jet(223, 2), gs(227), h(230, 3, 2), tr(234, 2), jet(238), h(242, 3, 3), commando(246), gs(249), tr(252),
  // Phase 4: HOLD THE LINE (4:15-6:00) - weaving missiles, heavy armor, non-stop formations
  jet(256, 2), h(258, 3, 3), tr(261, 2), gs(265, 2), h(269, 3, 3), jet(273), commando(276), tr(278, 2), h(282, 3, 3), gs(286), jet(290, 2),
  tr(293, 2), h(296, 3, 3), gs(300), jet(304), h(307, 3, 3), tr(310, 2), commando(313), gs(315.5),
  // Set-piece: ALL-OUT ASSAULT (5:18-5:33) - formations, heavy transports, a gunship pair and a jet pair at once
  tr(318.5, 2), h(320, 3, 3, { exact: true, caption: 'ALL-OUT ASSAULT', captionSub: 'Everything they have, at once. Hold!' }), tr(322, 2), gs(324, 2),
  h(326, 3, 3, { exact: true }), tr(329, 2), h(330.5, 2, 3, { exact: true }), jet(331.4, 2, { force: true }),
  h(337, 3, 3), gs(340), jet(343, 2), tr(345, 2), commando(347), h(350, 3, 3), jet(353), h(355, 2, 2)
];

const phaseEndFor = (t: number) => PHASES.find(p => p.start > t)?.start ?? MISSION_SECONDS;
export const SCHEDULE: SpawnSpec[] = RAW_SCHEDULE.map(s => ({ ...s, phaseEnd: phaseEndFor(s.time) }));
