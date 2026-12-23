// The authored six-minute mission: phases, set pieces and the spawn schedule. Everything enters from the right.
// How hard the director pushes in between lives in pacing.ts.

export const MISSION_SECONDS = 360;

export const PHASE_TIME = { heavyDrop: 36, airAlarm: 85, combinedArms: 150, holdLine: 255 } as const;

export const PHASES = [
  { start: 0, name: 'CONTACT', subtitle: 'Hold the ridge. Relief in six minutes.' },
  { start: PHASE_TIME.heavyDrop, name: 'HEAVY DROP', subtitle: 'Transports and gunships inbound.' },
  { start: PHASE_TIME.airAlarm, name: 'AIR ALARM', subtitle: 'Enemy jets and air-mines in the sky.' },
  { start: PHASE_TIME.combinedArms, name: 'COMBINED ARMS', subtitle: 'Armor, commandos, and air strikes.' },
  { start: PHASE_TIME.holdLine, name: 'HOLD THE LINE', subtitle: 'Everything they have left.' }
] as const;

/** Countdown call-outs near the end, latest first (only the latest one reached is shown). */
export const COUNTDOWN = [
  { at: 350, key: 'cd10', title: '10 SECONDS', sub: "Final push\u2014don't give an inch!" },
  { at: 330, key: 'cd30', title: '30 SECONDS', sub: 'Relief wing inbound\u2014hold the ridge!' }
] as const;

/**
 * Mid-mission set piece: a gunship pair strike, a heavy transport drop, an armored push and a jet pair land together.
 * The field's ceiling and floor rise and these air caps replace LIMITS; lethal attacks stay on the attack clock.
 */
export const SETPIECE = {
  start: 192, end: 218, cap: 31, floor: 20,
  helicopters: 9, transports: 4, jets: 3, infantry: 17, tracers: 22
} as const;

/** HOLD THE LINE: a little more air and infantry than earlier phases (these replace LIMITS). */
export const HOLD_CAPS = { helicopters: 10, transports: 3, jets: 3, infantry: 17, tracers: 22 } as const;

/**
 * Final crescendo from `start`: more airframes, chutes everywhere and a wall of harmless suppressive fire. These caps
 * replace LIMITS and DIRECTOR's last row replaces its tuning.
 */
export const SURGE = {
  start: 326,
  helicopters: 11, transports: 4, jets: 4, infantry: 21, tracers: 32
} as const;

export type SpawnKind = 'helicopter' | 'transport' | 'jet';
export interface SpawnSpec {
  time: number; kind: SpawnKind; drops?: 1 | 2 | 3; phaseEnd: number; commando?: boolean; lane?: 0 | 1 | 2; variant?: 'troop' | 'gunship';
  /** Launch at exactly `time` (otherwise jittered by up to 1.5 s). */
  exact?: boolean;
  /** Formation size: helicopters fly in echelon (2-3 abreast, staggered), jets in pairs. */
  count?: 1 | 2 | 3;
  /** Tanks carried by a transport (dropped one after another). */
  cargo?: 1 | 2;
  /** Air mines aboard a transport (overrides the phase default; released from AIR ALARM on). */
  mines?: number;
  /** Announcement shown when the wave launches. */
  caption?: string; captionSub?: string;
  /** Set-piece jets launch on time instead of waiting for a free impact slot. */
  force?: boolean;
  /** Jet pair: seconds the wingman enters behind the lead (default 0.32). */
  wingDelay?: number;
}

type RawSpawn = Omit<SpawnSpec, 'phaseEnd'>;
/** Troop helicopters: `count` ships, each dropping `drops` sticks. */
const h = (time: number, count: 1 | 2 | 3, drops: 1 | 2 | 3, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'helicopter', count, drops, ...extra });
/** Gunships. */
const gs = (time: number, count: 1 | 2 = 1, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'helicopter', variant: 'gunship', count, exact: true, ...extra });
/** Transport carrying `cargo` tanks. */
const tr = (time: number, cargo: 1 | 2 = 1, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'transport', cargo, exact: true, ...extra });
const jet = (time: number, count: 1 | 2 = 1, extra: Partial<RawSpawn> = {}): RawSpawn => ({ time, kind: 'jet', count, exact: true, ...extra });
const commando = (time: number): RawSpawn => ({ time, kind: 'helicopter', count: 1, drops: 1, commando: true });

const RAW_SCHEDULE: RawSpawn[] = [
  // CONTACT (0:00): single troop ships, a pair at 0:11, a commando at 0:22. No gunships, armor or charges yet.
  h(2, 1, 2, { exact: true, lane: 1 }), h(6.5, 1, 2), h(11.2, 2, 2, { exact: true }), h(18, 1, 2), commando(22), h(25, 1, 2),
  h(29.5, 2, 2), h(34, 1, 2),
  // HEAVY DROP (0:36): transports so armor rolls by 0:50, first gunships, troop-ship pairs; a mine-layer closes it so
  // air mines are drifting down as AIR ALARM opens.
  tr(36.2, 2), h(38.6, 2, 2, { exact: true, lane: 0 }), h(40, 1, 3), h(42.8, 2, 2, { exact: true, lane: 2 }), h(44, 2, 2), tr(47), gs(49),
  h(50.2, 2, 2, { exact: true, lane: 0 }), tr(51.4), h(54, 1, 3), tr(59), commando(62), h(64, 2, 2), h(66.6, 2, 2, { exact: true, lane: 2 }), gs(68),
  h(70.5, 2, 2, { exact: true, lane: 0 }), h(73, 1, 3), tr(76, 2),
  gs(79), tr(80.4, 1, { mines: 2 }), h(82, 2, 2),
  // AIR ALARM (1:25): the opening jet pair runs in on time, the wingman well behind the lead (a clean lock-on read),
  // air mines, gunships on station; from 1:51 gunship pair strikes and twin-missile jet pairs.
  jet(85.1, 2, { force: true, wingDelay: 0.5 }), h(89, 1, 3), tr(93), gs(98), h(101, 2, 2), jet(105), tr(108, 2), gs(111, 2), h(113, 1, 3), commando(116), jet(120, 2), h(123, 2, 2), gs(127),
  tr(130, 2), jet(135, 2), h(138, 2, 2), commando(142), gs(145, 2),
  // COMBINED ARMS (2:30): sustained multi-threat pressure, gunship pairs and heavier transports.
  h(151, 2, 3, { exact: true }), tr(153, 2), jet(158), gs(162), h(165, 2, 2), commando(169), tr(172, 2), jet(177, 2), gs(180, 2), h(183, 2, 2),
  tr(187, 2), h(189.5, 2, 2),
  // Set piece COMBINED ASSAULT (3:12): everything at once (SETPIECE lifts the field's ceiling).
  gs(192, 2, { caption: 'COMBINED ASSAULT', captionSub: 'Armor, gunships and jets together. Hold!' }), tr(193.5, 2), h(195, 3, 3, { exact: true }),
  tr(197.5, 2), h(200, 2, 2, { exact: true }), jet(203, 2, { force: true }), gs(202.5, 2), h(205.5, 2, 3, { exact: true }), commando(208), h(210.5, 2, 3),
  gs(214, 2), tr(217, 2), h(220, 2, 3),
  jet(223, 2), gs(227), h(230, 3, 2), tr(234, 2), jet(238), gs(240, 2), h(242, 3, 2), commando(246), gs(249), tr(252),
  // HOLD THE LINE (4:15): the sky fills.
  jet(256, 2), h(258, 3, 3), tr(261, 2), gs(265, 2), h(269, 3, 2), jet(273), gs(275, 2), commando(276), tr(278, 2), h(282, 3, 3), gs(286, 2), jet(290, 2),
  tr(293, 2), h(296, 3, 2), gs(300, 2), jet(304), h(307, 3, 3), tr(310, 2), commando(313), gs(315.5, 2),
  // Set piece ALL-OUT ASSAULT (5:18).
  tr(318.5, 2), h(320, 3, 3, { exact: true, caption: 'ALL-OUT ASSAULT', captionSub: 'Everything they have, at once. Hold!' }), tr(322, 2), gs(324, 2),
  // Final crescendo (SURGE, 5:26).
  h(326, 3, 3, { exact: true }), h(327.6, 3, 3, { exact: true }), jet(328.6, 2, { force: true }), tr(329, 2), h(330.4, 3, 3, { exact: true }),
  h(332, 3, 3, { exact: true }), gs(333, 2), tr(334.4, 2), h(335.8, 3, 3, { exact: true }), h(337.4, 3, 3, { exact: true }), gs(340, 2), jet(341, 2),
  h(341.6, 3, 3, { exact: true }), tr(343, 2), h(344.6, 3, 3, { exact: true }), tr(346, 2), commando(347), h(347.6, 3, 3, { exact: true }), jet(349, 2),
  h(350.2, 3, 3, { exact: true }), gs(351, 2), h(352.6, 3, 3, { exact: true }), tr(353.6, 2), jet(354.6, 2), h(355.2, 3, 3, { exact: true }), h(357, 2, 3, { exact: true })
];

const phaseEndFor = (t: number) => PHASES.find(p => p.start > t)?.start ?? MISSION_SECONDS;
export const SCHEDULE: SpawnSpec[] = RAW_SCHEDULE.map(s => ({ ...s, phaseEnd: phaseEndFor(s.time) }));
