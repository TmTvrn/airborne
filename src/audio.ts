// Fully procedural Web Audio, no sample files. This class owns the context, the mix and mute/suspend;
// audio/sounds.ts says what each game event sounds like, audio/synth.ts renders the voices and
// audio/loops.ts runs the engines and wind.
import type { Game } from './game.js';
import { EngineLoops } from './audio/loops.js';
import { SOUNDS } from './audio/sounds.js';
import { Synth } from './audio/synth.js';
import type { GameEvent, GameEventType } from './types.js';

const MASTER_LEVEL = 0.5;
const DUCK_LEVEL = 0.55;
const DUCK_HOLD_SECONDS = 0.35;
const MUTE_STORAGE_KEY = 'airborne.muted';

/** Identical events of one frame, merged into a single play. */
interface Pending { count: number; xSum: number; xCount: number; strength: number; }

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  /** Everything but warnings passes through here, so it can dip under them. */
  duck: GainNode;
  synth: Synth;
  loops: EngineLoops;
}

function readMuted() {
  try { return globalThis.localStorage?.getItem(MUTE_STORAGE_KEY) === '1'; } catch { return false; }
}

function buildGraph(): Graph {
  const ctx = new AudioContext();
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16; compressor.knee.value = 10; compressor.ratio.value = 5;
  compressor.attack.value = 0.003; compressor.release.value = 0.2;
  compressor.connect(ctx.destination);
  const master = ctx.createGain(); master.gain.value = 0; master.connect(compressor);
  const duck = ctx.createGain(); duck.connect(master);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return { ctx, master, duck, synth: new Synth(ctx, noise, duck, master), loops: new EngineLoops(ctx, noise, duck) };
}

export class AudioManager {
  muted = readMuted();
  private suspended = false;
  private graph: Graph | null = null;
  private suspendTimer: number | null = null;
  private readonly pending = new Map<GameEventType, Pending>();
  private readonly lastPlayed = new Map<GameEventType, number>();

  /** Must be called from a user gesture; browsers keep audio locked until then. */
  async unlock() {
    if (!this.graph) {
      try { this.graph = buildGraph(); } catch { return; } // no Web Audio: play on in silence
    }
    this.apply();
  }

  toggleMute() {
    this.muted = !this.muted;
    try { globalThis.localStorage?.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0'); } catch { /* storage unavailable */ }
    this.apply();
  }

  setSuspended(suspended: boolean) {
    if (suspended === this.suspended) return;
    this.suspended = suspended;
    this.apply();
  }

  /** Fades the mix in or out; a silent context is suspended so it costs no CPU. */
  private apply() {
    if (!this.graph) return;
    const { ctx, master } = this.graph;
    const audible = !this.muted && !this.suspended;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(audible ? MASTER_LEVEL : 0, ctx.currentTime, 0.04);
    if (this.suspendTimer !== null) window.clearTimeout(this.suspendTimer);
    this.suspendTimer = null;
    if (!audible) this.suspendTimer = window.setTimeout(() => { void ctx.suspend(); }, 200);
    else ctx.resume().catch(() => undefined); // even if 'running': a suspend() may still be in flight. Retried on the next gesture
  }

  private live() {
    return this.graph && !this.muted && !this.suspended && this.graph.ctx.state === 'running' ? this.graph : null;
  }

  updateContinuous(game: Game) { this.live()?.loops.update(game); }

  handle(events: readonly GameEvent[]) {
    const graph = this.live();
    if (!graph || events.length === 0) return;
    for (const e of events) this.collect(e);
    for (const [type, batch] of this.pending) {
      if (batch.count === 0) continue;
      this.playBatch(graph, type, batch);
      batch.count = batch.xSum = batch.xCount = batch.strength = 0;
    }
  }

  private collect(e: GameEvent) {
    let batch = this.pending.get(e.type);
    if (!batch) { batch = { count: 0, xSum: 0, xCount: 0, strength: 0 }; this.pending.set(e.type, batch); }
    batch.count++;
    if (e.x !== undefined) { batch.xSum += e.x; batch.xCount++; }
    batch.strength = Math.max(batch.strength, e.strength ?? 1);
  }

  private playBatch(graph: Graph, type: GameEventType, batch: Pending) {
    const sound = SOUNDS[type];
    const now = graph.ctx.currentTime;
    if (now - (this.lastPlayed.get(type) ?? -Infinity) < sound.minGap) return;
    this.lastPlayed.set(type, now);
    const x = batch.xCount > 0 ? batch.xSum / batch.xCount : undefined;
    const crowdBoost = Math.min(1.4, 1 + 0.15 * (batch.count - 1));
    graph.synth.aim(x, sound.bus, sound.variation, crowdBoost);
    sound.play(graph.synth, batch.strength);
    if (sound.ducks) this.duckUnder(graph);
  }

  private duckUnder({ ctx, duck }: Graph) {
    const now = ctx.currentTime;
    duck.gain.cancelScheduledValues(now);
    duck.gain.setTargetAtTime(DUCK_LEVEL, now, 0.015);
    duck.gain.setTargetAtTime(1, now + DUCK_HOLD_SECONDS, 0.15);
  }
}
