// Application state (title, playing, paused) and what each animation frame does in it.
import { FIXED_DT, H, W } from '../config.js';
import type { AudioManager } from '../audio.js';
import type { Game } from '../game.js';
import { render } from '../render.js';
import { drawPaused, drawTitle } from '../render/screens.js';
import type { InputState } from '../types.js';
import { AttractDemo } from './attract.js';
import type { Display } from './display.js';

const MAX_TICKS_PER_FRAME = 5;

export class Session {
  started = false;
  readonly input: InputState = { mouse: { x: 560, y: 220 }, fireHeld: false, focused: true };
  readonly attract: AttractDemo;
  private accumulator = 0;
  private away = false;
  private stale = true;
  private over = false;

  constructor(readonly game: Game, readonly display: Display, private readonly audio: AudioManager) {
    this.attract = new AttractDemo(game);
  }

  /** True while the player is at the gun. */
  get playing() { return this.started && this.input.focused; }
  get paused() { return this.started && !this.input.focused; }

  /** Leaves the title card on a fresh run. */
  start() {
    this.started = true;
    this.attract.end();
    this.game.reset();
    this.accumulator = 0;
    this.setFocused(true);
  }

  restart() {
    if (!this.started) return;
    this.game.reset();
    this.setFocused(true);
  }

  pause() {
    // A finished mission has nothing to hold; leave its debrief uncovered.
    if (!this.started || this.game.canRestart()) return;
    this.setFocused(false);
  }

  resume() {
    this.accumulator = 0;
    this.setFocused(true);
  }

  togglePause() {
    if (this.paused) this.resume(); else this.pause();
  }

  setFocused(focused: boolean) {
    this.input.focused = focused;
    if (!focused) this.input.fireHeld = false;
    this.stale = true;
    this.sync();
  }

  /** The window lost focus or was hidden (`true`), or came back. Coming back stays paused. */
  setAway(away: boolean) {
    this.away = away;
    if (away) { this.input.fireHeld = false; this.pause(); }
    this.sync();
  }

  /** Mirrors the state into the page (cursor, touch controls) and the audio graph. */
  sync() {
    document.body.classList.toggle('playing', this.playing);
    this.audio.setSuspended(this.away || !this.input.focused);
  }

  /** Runs one animation frame. Returns false when the screen is frozen and nothing was drawn. */
  advance(delta: number) {
    if (this.display.applyPendingQuality()) this.stale = true;
    if (!this.started) {
      this.draw(this.attract.advance(delta), delta);
      return true;
    }
    if (this.paused) {
      this.game.consumeEvents();
      if (this.stale) this.draw(Math.min(1, this.accumulator / FIXED_DT), 0);
      return false;
    }
    this.simulate(delta);
    this.markOver(this.game.status !== 'active');
    this.draw(Math.min(1, this.accumulator / FIXED_DT), delta);
    return true;
  }

  private markOver(over: boolean) {
    if (over === this.over) return;
    this.over = over;
    document.body.classList.toggle('over', over);
  }

  private simulate(delta: number) {
    this.accumulator += delta;
    let ticks = 0;
    while (this.accumulator >= FIXED_DT && ticks < MAX_TICKS_PER_FRAME) {
      this.game.update(this.input, FIXED_DT);
      this.accumulator -= FIXED_DT;
      ticks++;
    }
    if (ticks === MAX_TICKS_PER_FRAME && this.accumulator >= FIXED_DT) this.accumulator = 0; // drop time, don't spiral
    this.audio.handle(this.game.consumeEvents());
    this.audio.updateContinuous(this.game);
  }

  draw(alpha = 1, dt = 0) {
    const { ctx, canvas } = this.display;
    render(ctx, this.game, alpha, canvas.width / W, canvas.height / H, dt, this.playing, this.started);
    if (!this.started) {
      const fade = this.attract.fade;
      if (fade > 0) { ctx.fillStyle = `rgba(10,6,4,${fade * 0.9})`; ctx.fillRect(0, 0, W, H); }
      drawTitle(ctx, this.game);
    }
    if (this.paused) drawPaused(ctx);
    this.stale = false;
  }
}
