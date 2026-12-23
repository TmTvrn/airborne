// What a soldier looks like: depth grading and uniform palette.
import { clamp } from '../../collision.js';
import type { Trooper } from '../../types.js';
import { INK, mixHex } from './palette.js';

// Ground infantry stand in three depth lanes (Trooper.depth, px: negative = further back). The lanes are
// drawn spread wider than the sim's offsets (laneDepthR) and graded by depth: the far lane smaller, hazier
// and softer-edged, the near lane larger, deeper-toned and bolder-outlined, so a crowd of 10+ is countable.
/**
 * Infantry draw scale: a ground soldier stands about 39 px tall on the middle lane (far lane ~33, near ~44;
 * the friendly crew is drawn ~30 px in pit/crew.ts).
 */
const TROOPER_SCALE = 1.4;
/** Head-top height above the feet, in local (unscaled) units. */
export const HEAD_TOP = 22.4;

export const isAirborne = (t: Trooper) => t.state === 'parachute' || t.state === 'falling' || t.state === 'hardFall';
/** Drawn depth (px) of a ground soldier: the sim's lane offset spread wider (far lane well back, near lane forward). */
export function laneDepthR(d: number) { const c = clamp(d, -14, 10); return c < 0 ? Math.max(-20, c * 1.6) : Math.min(4.6, c * 0.92); }
/** Draw scale of a ground soldier at drawn depth `dR`. */
export const trooperScale = (dR: number) => TROOPER_SCALE * (1 + dR * 0.012);

export interface TrooperPalette { main: string; shade: string; helmet: string; pack: string; rim: string; ink: string; }
// Light khaki-olive fatigues with a dark steel helmet and dark webbing: a strong light/dark value
// break inside a crisp ink outline, so a soldier never melts into the tan sand.
const UNIFORMS: ReadonlyArray<readonly [main: string, shade: string, helmet: string, pack: string]> = [
  ['#AEB06C', '#7D8146', '#363C24', '#4A3A28'], // rifleman
  ['#9CA25F', '#6E743E', '#354022', '#4A3A28'], // officer
  ['#2B3139', '#191D23', '#2B3139', '#202329']  // commando
];

/**
 * Uniform palette per kind (0 rifleman, 1 officer, 2 commando), depth lane (0 back, 1 mid, 2 front),
 * day/dusk and a per-soldier shade (0 as issued, 1 sun-faded, 2 darker): the back lane hazier with a softer
 * outline, the front lane deeper, and neighbours in a crowd never share one flat colour.
 */
export function trooperPalette(kind: number, lane: number, dusk: boolean, shade: number): TrooperPalette {
  const haze = dusk ? '#C48A84' : '#CDB18C';
  const tone = (c: string) => {
    const k = shade === 1 ? mixHex(c, '#E2D6A0', 0.14) : shade === 2 ? mixHex(c, '#1E2414', 0.16) : c;
    return lane === 0 ? mixHex(k, haze, 0.3) : lane === 2 ? mixHex(k, '#0C0906', 0.12) : k;
  };
  const [main, dark, helmet, pack] = UNIFORMS[kind]!;
  return {
    main: tone(main), shade: tone(dark), helmet: tone(helmet), pack: tone(pack),
    rim: dusk ? (lane === 0 ? 'rgba(255,226,166,0.6)' : 'rgba(255,230,170,0.96)') : (lane === 0 ? 'rgba(255,242,214,0.55)' : 'rgba(255,244,218,0.92)'),
    ink: lane === 0 ? mixHex(INK, haze, 0.3) : INK
  };
}
