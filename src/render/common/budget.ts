// Per-frame cap on FX sprite draws. Real GPUs handle hundreds of small blits cheaply; the cap only
// bounds a pathological frame, past which further FX sprites are skipped.
import { startPrewarm } from './prewarm.js';

const SPRITE_CAP = 700;
let spent = 0;

export type BudgetKey = 'decal' | 'proj' | 'expl' | 'part' | 'pit' | 'glow' | 'fire' | 'flame' | 'pool' | 'none';

/** Called at the start of every frame. */
export function resetFxBudget(_ctx?: CanvasRenderingContext2D) { spent = 0; startPrewarm(); }
/** Takes one sprite draw from the frame's cap. The key only documents the caller. */
export function spend(_key: BudgetKey) {
  if (spent >= SPRITE_CAP) return false;
  spent++;
  return true;
}
/** No-op: the cap is frame-wide. */
export function ruinFxBudget() {}
/** No-op: the cap is frame-wide. */
export function extendFxBudget(_key: BudgetKey, _n: number) {}
