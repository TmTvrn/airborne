// The canvas backing store: sized to the element, capped, and lowered if frames stay slow.
import { H, W } from '../config.js';

const MAX_PIXEL_RATIO = 2;
/** The painted plates are 1920 wide, so more pixels than this add cost but no detail. */
const MAX_BACKING_WIDTH = 1920;
const QUALITY_STEPS = [1, 0.85, 0.72, 0.6] as const;
const WINDOW_FRAMES = 90;
const SLOW_FRAME_MS = 22;    // under ~45 fps
const FAST_FRAME_MS = 18.5;
/** Fast windows in a row before trying a sharper step again. */
const RECOVERY_WINDOWS = 8;
/** A step down must shorten frames by this much, or pixels were not the bottleneck. */
const MIN_GAIN = 0.92;

export class Display {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private step = 0;
  private pendingStep: number | null = null;
  private frames = 0;
  private slow = 0;
  private fast = 0;
  private totalMs = 0;
  private fastWindows = 0;
  private recoveryNeeded = RECOVERY_WINDOWS;
  private meanBeforeDrop: number | null = null;
  private adaptive = true;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.canvas = canvas;
    this.ctx = ctx;
  }

  /** Matches the backing store to the element. Returns true if it was resized (and so cleared). */
  resize() {
    const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    const cssWidth = this.canvas.getBoundingClientRect().width;
    const sharp = Math.min(MAX_BACKING_WIDTH, Math.round(cssWidth * ratio));
    const width = Math.max(W, Math.round(sharp * QUALITY_STEPS[this.step]!));
    const height = Math.max(H, Math.round(width * (H / W)));
    if (this.canvas.width === width && this.canvas.height === height) return false;
    this.canvas.width = width;
    this.canvas.height = height;
    return true;
  }

  /** Call before drawing: applies a quality change decided earlier. Returns true if the canvas was cleared by it. */
  applyPendingQuality() {
    if (this.pendingStep === null) return false;
    this.step = this.pendingStep;
    this.pendingStep = null;
    return this.resize();
  }

  /** Feed the interval of each live animation frame. */
  sampleFrame(intervalMs: number) {
    if (!this.adaptive || intervalMs <= 0 || intervalMs > 250) return; // stalls say nothing about fill rate
    this.frames++;
    this.totalMs += intervalMs;
    if (intervalMs > SLOW_FRAME_MS) this.slow++;
    if (intervalMs < FAST_FRAME_MS) this.fast++;
    if (this.frames < WINDOW_FRAMES) return;
    this.adaptQuality(this.totalMs / this.frames);
    this.frames = this.slow = this.fast = this.totalMs = 0;
  }

  private adaptQuality(meanMs: number) {
    const before = this.meanBeforeDrop;
    this.meanBeforeDrop = null;
    if (before !== null && meanMs > before * MIN_GAIN) {
      // e.g. a 30 Hz power-saving display: undo and stop adapting.
      this.pendingStep = this.step - 1;
      this.adaptive = false;
    } else if (this.slow > WINDOW_FRAMES / 2 && this.step < QUALITY_STEPS.length - 1) {
      this.meanBeforeDrop = meanMs;
      this.pendingStep = this.step + 1;
      this.fastWindows = 0;
    } else if (this.fast > WINDOW_FRAMES * 0.9 && this.step > 0) {
      if (++this.fastWindows < this.recoveryNeeded) return;
      this.pendingStep = this.step - 1;
      this.fastWindows = 0;
      this.recoveryNeeded *= 2; // back off if it keeps bouncing
    } else {
      this.fastWindows = 0;
    }
  }
}
