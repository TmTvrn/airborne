// Per-frame cap on FX sprite draws. Real GPUs handle hundreds of small blits cheaply; the cap only
// bounds a pathological frame, past which further FX sprites are skipped.
import { startPrewarm } from './prewarm.js';

const SPRITE_CAP = 700;
let spent = 0;

/** Called at the start of every frame. */
export function beginFxFrame() { spent = 0; startPrewarm(); }
/** Takes one sprite draw from the frame's cap. */
export function spend() {
  if (spent >= SPRITE_CAP) return false;
  spent++;
  return true;
}
