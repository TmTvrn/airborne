// The authored six-minute mission as data: phases, set pieces and the waves. Everything enters from the right.
// A wave is a few units arriving together; phases introduce one new idea at a time and then combine them.
// How hard enemies push once they are on the field lives in pacing.ts.

export const MISSION_SECONDS = 360;

export const PHASE_TIME = { heavyDrop: 36, airAlarm: 85, combinedArms: 150, holdLine: 255 } as const;

export const PHASES = [
  { start: 0, name: 'CONTACT', subtitle: 'Hold the ridge. Relief in six minutes.' },
  { start: PHASE_TIME.heavyDrop, name: 'HEAVY DROP', subtitle: 'Transports and gunships inbound.' },
  { start: PHASE_TIME.airAlarm, name: 'AIR ALARM', subtitle: 'Enemy jets and air-mines in the sky.' },
  { start: PHASE_TIME.combinedArms, name: 'COMBINED ARMS', subtitle: 'Armor, commandos, and air strikes.' },
  { start: PHASE_TIME.holdLine, name: 'HOLD THE LINE', subtitle: 'Everything they have left.' }
] as const;

/** No charge forms before this: the opening teaches the guns, and early landers wait at the cactus. */
export const FIRST_CHARGE_AT = PHASE_TIME.heavyDrop + 8;

/** Countdown call-outs near the end, latest first (only the latest one reached is shown). */
export const COUNTDOWN = [
  { at: 350, key: 'cd10', title: '10 SECONDS', sub: "Final push\u2014don't give an inch!" },
  { at: 330, key: 'cd30', title: '30 SECONDS', sub: 'Relief wing inbound\u2014hold the ridge!' }
] as const;

/** Most live units of each class at once. */
export interface UnitCaps { readonly helicopters: number; readonly transports: number; readonly jets: number; readonly infantry: number; }

/** Mid-mission set piece: everything they have at once, with room on the field for it. */
export const SETPIECE = { start: 196, end: 222, caps: { helicopters: 9, transports: 3, jets: 3, infantry: 17 } } as const;
/** The final crescendo. */
export const SURGE = { start: 322, caps: { helicopters: 10, transports: 4, jets: 4, infantry: 19 } } as const;

/** One entry of a wave, `after` seconds behind the wave's start. */
export type UnitSpec = { readonly after: number } & (
  /** Troop ships in echelon: each drops `drops` sticks of `stick` paratroopers. */
  | { readonly kind: 'troopship'; readonly count: 1 | 2 | 3; readonly drops: 1 | 2 | 3; readonly stick: 1 | 2 | 3; readonly lane?: 0 | 1 | 2 }
  | { readonly kind: 'commando' }
  | { readonly kind: 'gunship'; readonly count: 1 | 2 }
  | { readonly kind: 'transport'; readonly cargo: 1 | 2; readonly mines: number }
  /** A pair is one coordinated strike; `wingDelay` is how far the wingman trails. */
  | { readonly kind: 'jet'; readonly count: 1 | 2; readonly wingDelay: number }
  /** Soldiers doubling in from beyond the right edge, to rally and charge. */
  | { readonly kind: 'squad'; readonly count: 3 | 4 | 5 }
);

export interface Wave {
  readonly at: number;
  readonly units: readonly UnitSpec[];
  /** Announcement shown as the wave arrives. */
  readonly caption?: { readonly title: string; readonly sub: string };
}

const troops = (count: 1 | 2 | 3, drops: 1 | 2 | 3, stick: 1 | 2 | 3, after = 0, lane?: 0 | 1 | 2): UnitSpec =>
  ({ kind: 'troopship', count, drops, stick, after, ...(lane === undefined ? {} : { lane }) });
const commando = (after = 0): UnitSpec => ({ kind: 'commando', after });
const gunships = (count: 1 | 2, after = 0): UnitSpec => ({ kind: 'gunship', count, after });
const transport = (cargo: 1 | 2, after = 0, mines = 0): UnitSpec => ({ kind: 'transport', cargo, mines, after });
const jets = (count: 1 | 2, after = 0, wingDelay = 0.32): UnitSpec => ({ kind: 'jet', count, wingDelay, after });
const squad = (count: 3 | 4 | 5, after = 0): UnitSpec => ({ kind: 'squad', count, after });
const wave = (at: number, ...units: UnitSpec[]): Wave => ({ at, units });

export const WAVES: readonly Wave[] = [
  // CONTACT: troop ships only. Learn to lead a target and cut chutes.
  wave(1, troops(1, 2, 2, 0, 1)),
  wave(7, troops(2, 2, 1)),
  wave(14, troops(1, 3, 2), troops(1, 2, 1, 2.5)),
  wave(22, troops(2, 2, 2)),
  wave(29, troops(3, 2, 1)),
  // HEAVY DROP: first armor (the mortar), then a charge, then the first gunship.
  wave(37, transport(1), troops(1, 2, 1, 4)),
  wave(49, squad(3), troops(1, 2, 2, 2)),
  wave(60, transport(2), troops(2, 2, 2, 3)),
  wave(71, gunships(1), troops(1, 2, 2, 3)),
  wave(79, squad(4), troops(1, 2, 1, 2)),
  // AIR ALARM: a slow-wingman jet pair to read the lock-on, then drifting mines.
  wave(86, jets(2, 0, 0.6), troops(2, 2, 2, 4)),
  wave(97, transport(1, 0, 2), troops(3, 2, 2, 2)),
  wave(110, gunships(1), troops(2, 2, 2, 1), jets(1, 5)),
  wave(122, transport(2, 0, 1), troops(3, 2, 2, 3), jets(1, 6)),
  wave(135, gunships(2), squad(4, 2), troops(2, 2, 2, 4), jets(1, 6)),
  // COMBINED ARMS: commandos join, then everything in combination.
  wave(150, troops(3, 2, 2), commando(5)),
  wave(162, transport(2, 0, 1), jets(1, 3), troops(2, 2, 2, 2)),
  wave(173, gunships(2), troops(3, 2, 2, 3), jets(1, 7)),
  wave(184, squad(4), transport(2, 1), troops(2, 2, 2, 3), commando(5)),
  {
    at: SETPIECE.start, caption: { title: 'COMBINED ASSAULT', sub: 'Armor, gunships and jets together. Hold!' },
    units: [gunships(2), transport(2, 1.5), troops(3, 2, 2, 3), jets(2, 8), troops(3, 2, 2, 10), gunships(1, 14), jets(1, 17), troops(3, 2, 2, 18)]
  },
  wave(222, jets(1), troops(3, 2, 2, 2)),
  wave(233, transport(2, 0, 1), gunships(2, 2), troops(2, 2, 2, 3), commando(5)),
  wave(244, troops(3, 3, 2), squad(4, 3), jets(1, 5)),
  // HOLD THE LINE: the same ideas, bigger and closer together.
  wave(256, jets(2), troops(3, 3, 2, 1), gunships(2, 5)),
  wave(267, transport(2), gunships(2, 2), troops(3, 2, 2, 3), squad(4, 5), jets(2, 6)),
  wave(278, troops(3, 3, 2), jets(2, 3), commando(5), gunships(2, 6), jets(2, 9)),
  wave(289, transport(2, 0, 2), jets(2, 2), gunships(2, 4), troops(3, 2, 2, 5), jets(2, 8)),
  wave(300, troops(3, 3, 3), transport(2, 2), jets(2, 5), gunships(2, 7)),
  wave(311, squad(5), gunships(2, 1), troops(3, 2, 2, 3), jets(2, 5), commando(7)),
  {
    at: SURGE.start, caption: { title: 'ALL-OUT ASSAULT', sub: 'Everything they have, at once. Hold!' },
    units: [troops(3, 3, 2), transport(2, 2), jets(2, 3), gunships(2, 5), troops(3, 3, 3, 7), transport(2, 9), commando(10), jets(2, 11), troops(3, 3, 2, 13)]
  },
  wave(342, jets(2), gunships(2, 2), troops(3, 3, 3, 3), transport(2, 4), jets(2, 7), gunships(2, 8)),
  wave(351, troops(3, 2, 3), jets(2, 2), gunships(2, 3), troops(3, 2, 2, 5))
];

/** Sent, in turn, when the field is clear and the current phase has no authored wave left (indexed like PHASES). */
export const FILLER: readonly (readonly UnitSpec[])[] = [
  [troops(1, 2, 1)],
  [troops(2, 2, 2)],
  [troops(2, 2, 2), gunships(1), jets(1)],
  [troops(3, 2, 2), gunships(2), jets(2)],
  [troops(3, 2, 2), jets(2), gunships(2), troops(3, 3, 2)]
];
