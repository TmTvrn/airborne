// The one colour language of the unit layer, and its blink/pulse timing.
//
// Live hostiles keep the painted desert camo but wear one rim language: an ink outline, a red-orange rim
// and a thin pale hairline that strengthens at dusk (separation from the magenta sky); once the position
// is lost the rim turns pale cream. Friendlies wear teal/cyan. Wrecks shed the hostile rim.
// Telegraphs: a dark underlay, signal red and a white-hot core; each threat class has its own shape.
import { clamp, lerp } from '../../collision.js';
import { COLORS } from '../../config.js';
import { clock, reducedMotion } from '../common.js';

export const INK = '#120A07';             // outline / underlay ink
export const INSIGNIA = '#D92A1A';        // painted hostile red
export const AMBER = COLORS.warning;      // wind-up amber
export const CREAM = '#FFF4E6';
export const PLATE = 'rgba(22,10,10,0.9)'; // dark telegraph plate
export const HOSTILE_RIM = '#FF4A22';     // the one hostile rim colour, day and dusk
export const HAIRLINE = '#FFEBCB';        // thin pale outer hairline around every hostile (strengthens at dusk)
export const HAIR_DAY = 0.42, HAIR_DUSK = 1;
// Telegraph ink: a hot signal red that leans orange (so it never melts into the magenta dusk sky),
// a white-hot core, and a dark underlay that separates both from any plate, smoke or fireball.
export const TEL = '#FF3A22';
export const TEL_HOT = '#FFF4EC';
export const TEL_UNDER = 'rgba(14,4,6,0.8)';
export const DANGER = TEL;

export const still = () => reducedMotion?.matches === true;
/** Smooth 0..1 pulse; steady when the player prefers reduced motion. */
export function pulse(rate: number, phase = 0) { return still() ? 0.75 : 0.5 + 0.5 * Math.sin(clock * rate + phase); }
/** Hard on/off blink: lit for `duty` of each period. Always lit under reduced motion. */
export function blink(rate: number, duty = 0.5, phase = 0) { if (still()) return true; const t = (clock * rate + phase) % 1; return (t < 0 ? t + 1 : t) < duty; }

function hexRgb(h: string): [number, number, number] { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
/** Mix two #rrggbb colours; the result is #rrggbb too, so mixes can be chained. */
export function mixHex(a: string, b: string, k: number) {
  const A = hexRgb(a), B = hexRgb(b);
  const c = (i: number) => clamp(Math.round(lerp(A[i]!, B[i]!, k)), 0, 255);
  return `#${((1 << 24) | (c(0) << 16) | (c(1) << 8) | c(2)).toString(16).slice(1)}`;
}

/** `rgba(rgb, peak * num / den)` strings, built once each (trail segments reuse them every frame). */
export function alphaRamp(rgb: string, peak: number) {
  const cache = new Map<number, string>();
  return (num: number, den: number) => {
    const key = den * 256 + num;
    let c = cache.get(key);
    if (c === undefined) { c = `rgba(${rgb},${(num / den) * peak})`; cache.set(key, c); }
    return c;
  };
}
