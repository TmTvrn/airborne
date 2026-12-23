// Logical composition is 960x600 (16:10). All gameplay geometry is measured
// against the painted battlefield plate in assets/plate_day.jpg.
import type { RibbonId } from './types.js';

export * from './sim/timeline.js';
export * from './sim/pacing.js';

export const W = 960;
export const H = 600;
export const FIXED_DT = 1 / 60;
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
  airMineRadius: 115
} as const;

// Knoll profile, left -> right, used for mortar impacts and the banzai climb.
export const KNOLL: ReadonlyArray<{ x: number; y: number }> = [
  { x: 0, y: 378 }, { x: 70, y: 376 }, { x: 214, y: 392 }, { x: 250, y: 412 },
  { x: 300, y: 438 }, { x: 350, y: 455 }, { x: 395, y: 470 }, { x: 420, y: GROUND_Y }
];
export const KNOLL_FOOT_X = 420;
export const CACTUS = { x: 566, y: GROUND_Y } as const;     // landmark + infantry rally point
export const RALLY_X = 664;                                   // troops gather right of the cactus, behind the jump-off line
/**
 * Banzai jump-off line: a squad forming a charge steps out of the crowd to stand in the open between the cactus and the
 * rally crowd (x from `x`, a man every `gap` px, cycling depth lanes `lanes`), clear of any parked hull, so every member
 * can be counted and nothing hides the wind-up.
 */
export const BANZAI_FORM = { x: 596, gap: 23, lanes: [2, 0, 1, 2] as const, tankClear: 42 } as const;
// Armor parks on two ground depth lanes (Tank.lane / Tank.depth, px; negative = further back): the far lane sits
// higher on screen (drawn slightly smaller and hazier), the near lane lower. Firing positions per lane are staggered
// (far between near), so a group reads as a formation in depth instead of hulls nose to tail, and a near hull never
// fully hides a far one. Every slot is off the banzai jump-off line and the rally grid (~x 590-765), so a parked hull
// never hides a squad forming its charge or the infantry crowd.
export const TANK_LANES = [-10, 6] as const;
export const TANK_LANE_SLOTS: readonly [readonly number[], readonly number[]] = [[497, 780, 853, 926], [452, 541, 816, 889]];
/** Every firing position (both lanes), left to right. */
export const TANK_SLOTS = [452, 497, 541, 780, 816, 853, 889, 926] as const;
/** Closest a tank hull centre may sit to the knoll (treads stay on the flat). */
export const TANK_MIN_X = 446;
/** Minimum x distance between two ground tanks' hull centres on the same depth lane: hulls (barrels included) never overlap. */
export const TANK_SEPARATION = 64;
/** Minimum x distance between parked hulls on different depth lanes: the near hull covers at most ~half of the far one. */
export const TANK_CROSS_GAP = 36;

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
/** Render scale of the transport airframe (renderers draw it this much larger); its hit radius and cargo doors scale with it. */
export const TRANSPORT_SCALE = 1.15;
/**
 * Airspace separation (px): half extents of each airframe's silhouette as drawn (rotor, fin and a small margin
 * included). Newer airframes yield to older ones (altitude first, then speed), so hostile silhouettes overlap by
 * at most a sliver even at 40 hostiles. Helicopters keep inside `heliBand` (top, bottom) while they manoeuvre.
 */
export const AIRSPACE = {
  heli: [42, 18] as const, gunship: [50, 19] as const, transport: [96, 36] as const, jet: [52, 13] as const,
  heliBand: [178, 322] as const, steps: [0, -17, 17, -34, 34, -51, 51] as const,
  /** Lowest altitude (y) a gunship manoeuvres down to (below the troop ships' band: a stepped-down wingman lives there). */
  gunshipFloor: 352,
  /** A gunship strike pair's wingman flies this far (px) below the lead: a stepped echelon, never two hulls overlapping. */
  gunshipPairStep: 44,
  /** Half extents of a paratrooper under his canopy and of an air mine under its drogue (centred 14 px above the body). */
  chute: [17, 25] as const, mine: [18, 28] as const,
  /** Extra clearance (px) an air mine swings its drogue to keep from any airframe below or beside it. */
  mineClear: 16
};
/**
 * Egress: once its job is done (every stick dropped, the salvo fired, the commando out, the cargo and mines away), a
 * helicopter climbs away off the top of the frame before it reaches the left third of the sky, so nothing but an attack
 * crosses low over the gun pit. A transport never climbs into the caption strip: it opens the throttle and runs out to
 * the left at its cruise altitude, its tail fin always below `transportFinTop` (y), far above the pit.
 * `heliX` / `gunshipX` / `transportX`: x at (or left of) which a finished airframe starts its egress; `heliClimb`: climb
 * rate (px/s; `transportClimb` for a transport already cruising in the caption strip, as in the attract demo);
 * `heliSpeed` / `transportSpeed`: forward speed on the way out (px/s); `gone`: y above which it has left the frame.
 */
export const EGRESS = { heliX: 610, gunshipX: 700, transportX: 700, heliClimb: 118, transportClimb: 92, heliSpeed: 96, transportSpeed: 104, gone: -64, transportFinTop: 64 } as const;

// Ground depth lanes (Trooper.depth, px; negative = further back) and the rally grid right of the cactus. The lanes sit
// ~10 px apart (soldiers draw ~33 / 39 / 44 px tall far to near), and the spacing below is sized for those figures: a
// crowd of ten stands as three staggered ranks, never one band.
export const GROUND_LANES = [-12, -3, 7] as const;
export const RALLY_COLS = 5;
export const RALLY_COL_GAP = 23;
/** x offset of each depth lane inside a rally column (back, middle, near): the ranks stagger instead of stacking. */
export const RALLY_LANE_DX = [0, 13, 6.5] as const;
/** Closest two soldiers on one depth lane walk (`walk`) or charge (`charge`), px; the overrun spreads wider (`overrun`). */
export const INFANTRY_GAP = { walk: 15, charge: 17, overrun: 28, squad: [22, 28] as const } as const;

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
    speed: 680, radius: 5, life: 1.7, interval: 0.16, muzzle: 30, nudgeGain: 1.0, maxNudgeDeg: 30, maxNudgeStepDeg: 10,
    heatPerShot: 0.042, coolIdle: 0.34, coolHeld: 0.10, warn: 0.72, lockMin: 0.55, resumeHeat: 0.32, turretDegPerSec: 620,
    minDeg: -14, maxDeg: 102
  },
  mortar: {
    gravity: 760, radius: 5, interval: 0.48, heatPerShot: 0.24, cool: 0.20, warn: 0.65, lockMin: 0.75, resumeHeat: 0.3,
    lethalInner: 34, lethalOuter: 60, stunOuter: 84, tankRadius: 46, minX: 250, maxX: 940, minT: 0.62, maxT: 1.2
  }
} as const;
