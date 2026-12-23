// Frame clock, interpolation and small maths shared by every render layer.
import { MISSION_SECONDS } from '../../config.js';
import { lerp, smoothstep } from '../../collision.js';
import type { Game } from '../../game.js';
import type { Kinematic } from '../../types.js';

export const TAU = Math.PI * 2;
/** Top of the painted bedrock strip: world FX light stays above this line (HUD lives below). */
export const BEDROCK_Y = 488;

export let clock = 0;
export function advanceClock(dt: number) { clock += dt; }

export const pos = (k: Kinematic, a: number) => ({ x: lerp(k.px, k.x, a), y: lerp(k.py, k.y, a) });

export const FONT_DISPLAY = '"Impact", "Arial Narrow", "Franklin Gothic Heavy", system-ui, sans-serif';

export const reducedMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

export function duskAmount(g: Game) { return smoothstep(0.18, 1, g.elapsed / MISSION_SECONDS); }

export function duskFilter(dusk: number, extra = ''): string {
  if (dusk <= 0.05) return extra;
  const warm = `sepia(${(dusk * 0.28).toFixed(2)}) saturate(${(1 + dusk * 0.34).toFixed(2)}) hue-rotate(${(-dusk * 9).toFixed(1)}deg) brightness(${(1 - dusk * 0.08).toFixed(2)})`;
  return extra ? `${extra} ${warm}` : warm;
}

/** Deterministic hash of a number to [0,1). */
export function hash01(n: number) { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }
export const fract = (v: number) => v - Math.floor(v);

/** The player is on a touch screen (set by the input bindings on the first touch): hints and prompts follow. */
export const isTouch = () => typeof document !== 'undefined' && document.body?.classList.contains('touch') === true;
/** The verb of every "press to continue" prompt. */
export const pressVerb = () => isTouch() ? 'TAP' : 'CLICK';
