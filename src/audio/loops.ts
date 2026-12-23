// Continuous beds: engine sounds that follow their units across the stereo field, and desert wind.
import { W } from '../config.js';
import type { Game } from '../game.js';
import { panFor } from './pan.js';

type Engine = 'heli' | 'transport' | 'jet' | 'tank';
type LoopName = Engine | 'wind';

const ENGINE_LEVEL: Record<Engine, number> = { heli: 0.16, transport: 0.07, jet: 0.22, tank: 0.12 };
const WIND_LEVEL = 0.05;
const RELIEF_WIND_LEVEL = 0.02;
/** Smallest change worth scheduling; keeps the automation timelines short. */
const EPSILON = 0.01;

interface Loop { gain: GainNode; pan: StereoPannerNode; level: number; position: number; count: number; xSum: number; }

export class EngineLoops {
  private readonly loops: Record<LoopName, Loop>;

  constructor(private readonly ctx: AudioContext, private readonly noise: AudioBuffer, out: AudioNode) {
    const loop = (build: (into: AudioNode) => void): Loop => {
      const gain = ctx.createGain(), pan = ctx.createStereoPanner();
      gain.gain.value = 0;
      gain.connect(pan);
      pan.connect(out);
      build(gain);
      return { gain, pan, level: 0, position: 0, count: 0, xSum: 0 };
    };
    this.loops = {
      heli: loop(into => this.buildHelicopter(into)),
      transport: loop(into => this.buildTransport(into)),
      jet: loop(into => this.noiseSource().connect(this.filter('bandpass', 1500, 0.6)).connect(into)),
      tank: loop(into => this.buildTank(into)),
      wind: loop(into => this.buildWind(into))
    };
  }

  update(game: Game) {
    const { heli, transport, jet, tank, wind } = this.loops;
    for (const loop of [heli, transport, jet, tank]) loop.count = loop.xSum = 0;
    for (const a of game.aircraft) {
      if (!a.alive) continue;
      if (a.kind === 'helicopter' && a.state !== 'dying') this.count(heli, a.x);
      else if (a.kind === 'transport' && a.state !== 'dying') this.count(transport, a.x);
      else if (a.kind === 'jet' && a.state === 'flying') this.count(jet, a.x);
    }
    for (const t of game.tanks) if (t.alive && t.state === 'driving' && Math.abs(t.vx) > 1) this.count(tank, t.x);
    this.followUnits('heli');
    this.followUnits('transport');
    this.followUnits('jet');
    this.followUnits('tank');
    this.set(wind, game.status === 'relief' ? RELIEF_WIND_LEVEL : WIND_LEVEL, panFor(W / 2));
  }

  private count(loop: Loop, x: number) { loop.count++; loop.xSum += x; }

  private followUnits(name: Engine) {
    const loop = this.loops[name];
    const n = loop.count;
    const level = n === 0 ? 0 : ENGINE_LEVEL[name] * Math.min(1.6, 0.8 + n * 0.25);
    this.set(loop, level, n === 0 ? loop.position : panFor(loop.xSum / n)); // fade out where last heard
  }

  private set(loop: Loop, level: number, position: number) {
    const now = this.ctx.currentTime;
    if (level !== loop.level) { loop.level = level; loop.gain.gain.setTargetAtTime(level, now, 0.12); }
    if (Math.abs(position - loop.position) > EPSILON) { loop.position = position; loop.pan.pan.setTargetAtTime(position, now, 0.15); }
  }

  private noiseSource() {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    source.start(0, Math.random() * this.noise.duration); // decorrelate the beds sharing one buffer
    return source;
  }

  private oscillator(type: OscillatorType, hz: number) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = hz;
    osc.start();
    return osc;
  }

  private filter(type: BiquadFilterType, hz: number, q = 1) {
    const biquad = this.ctx.createBiquadFilter();
    biquad.type = type;
    biquad.frequency.value = hz;
    biquad.Q.value = q;
    return biquad;
  }

  private level(value: number) {
    const gain = this.ctx.createGain();
    gain.gain.value = value;
    return gain;
  }

  /** Band-passed noise chopped by a 13 Hz LFO (whop-whop) over a low thump. */
  private buildHelicopter(into: AudioNode) {
    const chop = this.level(0.5);
    const depth = this.level(0.5);
    this.oscillator('sine', 13).connect(depth);
    depth.connect(chop.gain);
    this.oscillator('sine', 52).connect(this.level(0.35)).connect(chop);
    this.noiseSource().connect(this.filter('bandpass', 340, 1.2)).connect(chop);
    chop.connect(into);
  }

  /** Twin droning props, slightly detuned. */
  private buildTransport(into: AudioNode) {
    const lowpass = this.filter('lowpass', 420);
    for (const hz of [74, 77.5]) this.oscillator('sawtooth', hz).connect(lowpass);
    lowpass.connect(into);
  }

  /** Low rumble and tread clatter. */
  private buildTank(into: AudioNode) {
    const lowpass = this.filter('lowpass', 160);
    this.oscillator('square', 34).connect(lowpass);
    this.noiseSource().connect(this.filter('lowpass', 220)).connect(lowpass);
    lowpass.connect(into);
  }

  /** A slowly breathing bed, so silence never feels dead. */
  private buildWind(into: AudioNode) {
    const lowpass = this.filter('lowpass', 500, 0.4);
    const depth = this.level(260);
    this.oscillator('sine', 0.07).connect(depth);
    depth.connect(lowpass.frequency);
    this.noiseSource().connect(lowpass).connect(into);
  }
}
