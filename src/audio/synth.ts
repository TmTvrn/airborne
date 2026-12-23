// One-shot voices: an oscillator or filtered noise with an envelope, on a shared set of panners.
import { panFor } from './pan.js';

export type Bus = 'sfx' | 'alert';

interface Envelope { level: number; duration: number; delay?: number; }
export interface Tone extends Envelope { wave: OscillatorType; from: number; to?: number; }
export interface Noise extends Envelope { filter: BiquadFilterType; from: number; to?: number; q: number; }

/** Cap on simultaneous effect sources. Warnings are rate-limited instead, so they always sound. */
const MAX_SFX_VOICES = 32;
const PAN_POSITIONS = 9;
const SILENCE = 0.001;

export class Synth {
  private sfxVoices = 0;
  private readonly panners: Record<Bus, StereoPannerNode[]>;
  private bus: Bus = 'sfx';
  private output: AudioNode;
  private pitch = 1;
  private gain = 1;
  private variation = 0;
  private boost = 1;

  constructor(private readonly ctx: AudioContext, private readonly noiseBuffer: AudioBuffer, sfxOut: AudioNode, alertOut: AudioNode) {
    const bank = (out: AudioNode) => Array.from({ length: PAN_POSITIONS }, (_, i) => {
      const panner = ctx.createStereoPanner();
      panner.pan.value = (i / (PAN_POSITIONS - 1)) * 1.8 - 0.9;
      panner.connect(out);
      return panner;
    });
    this.panners = { sfx: bank(sfxOut), alert: bank(alertOut) };
    this.output = this.panners.sfx[0]!;
  }

  /** Sets where the following voices play and how much each may vary in pitch and level. */
  aim(x: number | undefined, bus: Bus, variation: number, boost: number) {
    const index = Math.round(((panFor(x) + 0.9) / 1.8) * (PAN_POSITIONS - 1));
    this.bus = bus;
    this.output = this.panners[bus][index]!;
    this.variation = variation;
    this.boost = boost;
    this.pitch = 1 + (Math.random() * 2 - 1) * variation;
    this.gain = boost * (1 + (Math.random() * 2 - 1) * variation * 2);
  }

  tone({ wave, from, to = from, level, duration, delay = 0 }: Tone) {
    if (this.full()) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    this.sweep(osc.frequency, from, to, start, duration);
    const amp = this.envelope(level, 0.005, start, duration);
    osc.connect(amp);
    osc.start(start);
    this.finish(osc, start + duration + 0.03, [amp]);
  }

  noise({ filter, from, to = from, q, level, duration, delay = 0 }: Noise) {
    if (this.full()) return;
    const start = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const biquad = this.ctx.createBiquadFilter();
    biquad.type = filter;
    biquad.Q.value = q;
    this.sweep(biquad.frequency, from, to, start, duration);
    const amp = this.envelope(level, 0.003, start, duration);
    source.connect(biquad);
    biquad.connect(amp);
    source.start(start, Math.random());
    this.finish(source, start + duration + 0.03, [biquad, amp]);
  }

  private full() { return this.bus === 'sfx' && this.sfxVoices >= MAX_SFX_VOICES; }

  private sweep(frequency: AudioParam, from: number, to: number, start: number, duration: number) {
    frequency.setValueAtTime(from * this.pitch, start);
    if (to !== from) frequency.exponentialRampToValueAtTime(Math.max(20, to * this.pitch), start + duration);
  }

  /** Click-free attack and decay, ending at true zero. */
  private envelope(level: number, attack: number, start: number, duration: number) {
    const amp = this.ctx.createGain();
    const end = start + attack + duration;
    amp.gain.value = 0;
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(level * (this.variation > 0 ? this.gain : this.boost), start + attack);
    amp.gain.exponentialRampToValueAtTime(SILENCE, end);
    amp.gain.linearRampToValueAtTime(0, end + 0.01);
    amp.connect(this.output);
    return amp;
  }

  private finish(source: AudioScheduledSourceNode, stopAt: number, nodes: AudioNode[]) {
    const counted = this.bus === 'sfx';
    if (counted) this.sfxVoices++;
    source.onended = () => {
      source.disconnect();
      for (const node of nodes) node.disconnect();
      if (counted) this.sfxVoices--;
    };
    source.stop(stopAt);
  }
}
