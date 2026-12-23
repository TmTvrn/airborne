// What every game event sounds like, and how often it may retrigger.
import type { GameEventType } from '../types.js';
import type { Bus, Synth } from './synth.js';

export interface Sound {
  bus: Bus;
  /** Shortest time between two plays, in seconds. */
  minGap: number;
  /** Random pitch spread (level spreads twice as far); 0 for tuned signals. */
  variation: number;
  /** Warnings dip the rest of the mix so they cut through. */
  ducks: boolean;
  play(synth: Synth, strength: number): void;
}

const effect = (minGap: number, variation: number, play: Sound['play']): Sound => ({ bus: 'sfx', minGap, variation, ducks: false, play });
const warning = (minGap: number, play: Sound['play']): Sound => ({ bus: 'alert', minGap, variation: 0, ducks: true, play });
/** Player feedback that must not be voice-capped but should not duck the battle. */
const cue = (minGap: number, play: Sound['play']): Sound => ({ bus: 'alert', minGap, variation: 0.03, ducks: false, play });

/** Filtered noise plus a sub drop; big blasts add a rolling tail. */
function explosion(s: Synth, size: number, delay = 0) {
  s.noise({ filter: 'lowpass', from: 2400 * Math.min(1.4, size), to: 90, q: 0.7, level: 0.5 * Math.min(1.3, 0.6 + size * 0.3), duration: 0.35 + size * 0.28, delay });
  s.tone({ wave: 'sine', from: 120, to: 30, level: 0.5 * Math.min(1.2, 0.5 + size * 0.35), duration: 0.3 + size * 0.2, delay });
  if (size > 1.2) s.noise({ filter: 'bandpass', from: 600, to: 180, q: 1.4, level: 0.18, duration: 0.9, delay: delay + 0.06 });
}

/** A row of identical square-wave pips. */
function beeps(s: Synth, hz: number, count: number, spacing: number, duration: number, level: number) {
  for (let i = 0; i < count; i++) s.tone({ wave: 'square', from: hz, level, duration, delay: i * spacing });
}

export const SOUNDS: Record<GameEventType, Sound> = {
  aaShot: effect(0.04, 0.06, (s, heat) => {
    s.noise({ filter: 'highpass', from: 2600, to: 900, q: 0.8, level: 0.2, duration: 0.07 });
    s.tone({ wave: 'square', from: 240, to: 90, level: 0.075, duration: 0.06 });
    if (heat > 0.72) s.tone({ wave: 'triangle', from: 1900, to: 1700, level: 0.05, duration: 0.03, delay: 0.02 }); // heat warning tick
  }),
  mortarShot: effect(0.08, 0.05, s => {
    s.tone({ wave: 'sine', from: 160, to: 48, level: 0.55, duration: 0.22 });
    s.noise({ filter: 'lowpass', from: 900, to: 200, q: 0.8, level: 0.3, duration: 0.16 });
  }),
  mortarWhistle: effect(0.15, 0.04, s => s.tone({ wave: 'sine', from: 1400, to: 520, level: 0.035, duration: 0.5 })),
  overheat: cue(0.3, s => {
    s.noise({ filter: 'highpass', from: 4000, to: 2500, q: 0.5, level: 0.14, duration: 0.6 });
    s.tone({ wave: 'sawtooth', from: 220, to: 110, level: 0.1, duration: 0.3 });
  }),
  vented: cue(0.2, s => s.tone({ wave: 'triangle', from: 660, to: 990, level: 0.07, duration: 0.09 })),
  hotSwapVent: cue(0.1, s => {
    s.noise({ filter: 'highpass', from: 3200, to: 1600, q: 0.7, level: 0.18, duration: 0.14 });
    s.tone({ wave: 'triangle', from: 1100, to: 1500, level: 0.07, duration: 0.04 });
  }),
  ricochet: effect(0.07, 0.15, s => s.tone({ wave: 'triangle', from: 2200, to: 900, level: 0.055, duration: 0.12 })),
  canopyCut: effect(0.05, 0.1, s => {
    s.noise({ filter: 'bandpass', from: 2400, to: 1200, q: 3, level: 0.18, duration: 0.08 });
    s.tone({ wave: 'triangle', from: 700, to: 300, level: 0.06, duration: 0.12 });
  }),
  trooperDown: effect(0.06, 0.18, s => s.tone({ wave: 'square', from: 300, to: 140, level: 0.035, duration: 0.06 })),
  splat: effect(0.08, 0.12, s => s.noise({ filter: 'lowpass', from: 600, to: 120, q: 0.8, level: 0.22, duration: 0.12 })),
  crush: effect(0.1, 0.08, s => {
    s.tone({ wave: 'sine', from: 95, to: 34, level: 0.45, duration: 0.18 });
    s.noise({ filter: 'lowpass', from: 480, to: 110, q: 0.9, level: 0.28, duration: 0.14 });
  }),
  officerWhistle: warning(1, s => {
    s.tone({ wave: 'triangle', from: 2300, to: 2600, level: 0.14, duration: 0.09 });
    s.tone({ wave: 'triangle', from: 2500, to: 2100, level: 0.14, duration: 0.11, delay: 0.09 });
  }),
  airMineDrop: warning(0.4, s => {
    s.tone({ wave: 'sine', from: 1320, to: 1240, level: 0.17, duration: 0.16 });
    s.tone({ wave: 'sine', from: 880, to: 820, level: 0.12, duration: 0.22, delay: 0.18 });
  }),
  vehicleHit: effect(0.05, 0.12, s => {
    s.noise({ filter: 'bandpass', from: 1800, to: 700, q: 2, level: 0.18, duration: 0.1 });
    s.tone({ wave: 'square', from: 180, to: 120, level: 0.055, duration: 0.08 });
  }),
  vehicleDestroyed: effect(0.06, 0.1, (s, size) => explosion(s, size)),
  impact: effect(0.05, 0.15, (s, size) => explosion(s, size * 0.7)),
  tankLock: warning(0.4, s => {
    s.tone({ wave: 'triangle', from: 760, to: 920, level: 0.17, duration: 0.09 });
    s.tone({ wave: 'triangle', from: 920, to: 1140, level: 0.2, duration: 0.1, delay: 0.18 });
  }),
  tankFire: effect(0.1, 0.06, s => {
    s.tone({ wave: 'sine', from: 130, to: 40, level: 0.5, duration: 0.25 });
    s.noise({ filter: 'lowpass', from: 1800, to: 150, q: 0.8, level: 0.35, duration: 0.22 });
  }),
  transportDrop: effect(0.3, 0.05, s => {
    s.tone({ wave: 'sine', from: 110, to: 80, level: 0.12, duration: 0.3 });
    s.noise({ filter: 'bandpass', from: 500, to: 300, q: 2, level: 0.06, duration: 0.4 });
  }),
  jetWarning: warning(0.5, s => beeps(s, 1046, 3, 0.14, 0.08, 0.17)),
  missileRelease: warning(0.25, s => s.noise({ filter: 'bandpass', from: 900, to: 3000, q: 1.2, level: 0.35, duration: 0.5 })),
  banzaiWarning: warning(1, s => beeps(s, 392, 2, 0.16, 0.1, 0.2)),
  commandoWarning: warning(1, s => beeps(s, 587, 4, 0.1, 0.06, 0.17)),
  bunkerHit: effect(0, 0.04, s => {
    explosion(s, 2);
    s.tone({ wave: 'sawtooth', from: 90, to: 40, level: 0.18, duration: 0.5 });
  }),
  bunkerDestroyed: effect(0, 0.04, s => { explosion(s, 3); explosion(s, 2.5, 0.14); }),
  friendlyJet: effect(0.5, 0.05, s => s.noise({ filter: 'bandpass', from: 600, to: 2400, q: 0.8, level: 0.3, duration: 1.2 })),
  // Brass-like arpeggio, C E G C, over a low pedal.
  relief: cue(0, s => {
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
      s.tone({ wave: 'sawtooth', from: hz, level: 0.05, duration: 0.5, delay: i * 0.16 });
      s.tone({ wave: 'triangle', from: hz, level: 0.08, duration: 0.6, delay: i * 0.16 });
    });
    s.tone({ wave: 'triangle', from: 130.8, level: 0.12, duration: 1.6 });
  }),
  lost: cue(0, s => s.tone({ wave: 'sawtooth', from: 220, to: 55, level: 0.1, duration: 1.4 }))
};
