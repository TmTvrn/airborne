// The silent demo behind the title card: the autopilot fights a mid-mission wave at fixed 60 Hz
// steps, so the battlefield is alive before the first click. It drives its own InputState, drops
// every sim event (no audio) and hides captions.
import { FIXED_DT, GAMEPLAY_SEED, MISSION_SECONDS, W } from '../config.js';
import type { Game } from '../game.js';
import { autopilot, resetAutopilot } from '../autopilot.js';
import type { InputState } from '../types.js';
import { jumpToMissionTime } from './missionJump.js';

/**
 * Mission times the demo cycles through, each just before a wave. It opens on AIR ALARM: lively and readable, with the
 * action clear of the title cartouche and cheap to draw. The busier segments come later in the loop.
 */
const SEGMENT_STARTS = [119, 194, 298, 308] as const;
const SEGMENT_SECONDS = 30;
const PREROLL_SECONDS = 7;   // simulated up front so the sky is already busy
const FADE_IN_SECONDS = 0.6; // fade up from black on each cut

// The title cartouche covers the top-centre sky (to y 154), so in the demo transports and helicopters
// fly below it: no airframe is ever cut in half by the plate. Only fast jets streak behind it.
const TRANSPORT_ALTITUDE = 208;
const HELICOPTER_DROP = 44;

export class AttractDemo {
  active = false;
  private readonly input: InputState = { mouse: { x: 600, y: 200 }, fireHeld: false, focused: true };
  private readonly retuned = new WeakSet<object>();
  private seed = GAMEPLAY_SEED;
  private segment = 0;
  private segmentTime = 0;
  private accumulator = 0;

  constructor(private readonly game: Game) {}

  /** Opacity of the black cut-in fade, 0 once the segment is established. */
  get fade() { return this.active ? Math.max(0, 1 - this.segmentTime / FADE_IN_SECONDS) : 0; }

  begin(from: number = SEGMENT_STARTS[this.segment % SEGMENT_STARTS.length]!) {
    this.game.reset(this.seed);
    this.game.christmas = false;
    resetAutopilot();
    this.input.mouse.x = 600; this.input.mouse.y = 200; this.input.fireHeld = false;
    jumpToMissionTime(this.game, from, true);
    this.active = true; this.accumulator = 0;
    for (let i = 0, n = Math.round(PREROLL_SECONDS / FIXED_DT); i < n; i++) this.step(false);
    this.segmentTime = 0;
  }

  /** Restarts the segment cycle with a fixed seed (deterministic captures). */
  rewind(seed: number) { this.end(); this.seed = seed; this.segment = 0; }

  end() { this.active = false; this.accumulator = 0; }

  /** Runs the demo for `delta` wall seconds and returns the render interpolation alpha. */
  advance(delta: number) {
    if (!this.active) this.begin();
    this.accumulator = Math.min(this.accumulator + delta, FIXED_DT * 5);
    while (this.accumulator >= FIXED_DT) { this.step(); this.accumulator -= FIXED_DT; }
    return Math.min(1, this.accumulator / FIXED_DT);
  }

  step(allowCut = true) {
    this.retuneAirspace();
    autopilot(this.game, this.input, FIXED_DT);
    this.game.update(this.input, FIXED_DT);
    this.retuneAirspace();
    this.game.consumeEvents();
    this.game.caption = ''; this.game.captionSub = ''; this.game.captionTimer = 0;
    this.segmentTime += FIXED_DT;
    // Cut before the demo can reach the relief finale (which awards ribbons) or linger on a loss.
    const spent = this.game.status !== 'active' || this.game.elapsed > MISSION_SECONDS - 8 || this.segmentTime > SEGMENT_SECONDS;
    if (allowCut && spent) { this.segment++; this.begin(); }
  }

  /** Applied once per airframe, before it enters the screen. */
  private retuneAirspace() {
    for (const a of this.game.aircraft) {
      if (this.retuned.has(a)) continue;
      this.retuned.add(a);
      if (a.x < W || a.state === 'dying') continue;
      if (a.kind === 'transport') {
        a.alt = TRANSPORT_ALTITUDE; a.y = TRANSPORT_ALTITUDE; a.py = TRANSPORT_ALTITUDE;
      } else if (a.kind === 'helicopter') {
        a.lane += HELICOPTER_DROP; a.y += HELICOPTER_DROP; a.py += HELICOPTER_DROP;
      }
    }
  }
}
