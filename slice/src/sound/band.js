// The band. Renders one layer of a theme into a loop. What still rings at the end is added at the beginning,
// so the seam cannot be heard. It works in small bites: the caller decides how many notes fit into a frame.
import { makeRandom } from '../core/math.js';
import { LAYERS, THEMES, part } from './score.js';
import { hertz, strip } from './tools.js';

export const BAND_RATE = 24000;
const TAU = 2 * Math.PI, { sin, min, exp, max } = Math;
const LEVEL = { strings: 0.3, drums: 0.36, tuba: 0.4, lead: 0.26, fever: 0.22 };

/** One wave of an instrument with the given strengths of its overtones, without those the rate cannot carry. */
const waves = new Map();
function wave(name, strengths, f) {
  const most = Math.floor(BAND_RATE * 0.42 / f), used = min(most, strengths.length), key = name + used; if (waves.has(key)) return waves.get(key);
  const w = new Float32Array(1025); for (let i = 0; i <= 1024; i++) for (let k = 0; k < used; k++) w[i] += strengths[k] * sin(TAU * (k + 1) * i / 1024);
  waves.set(key, w); return w;
}
const REED = [1, 0.04, 0.62, 0.05, 0.36, 0.05, 0.2, 0.04, 0.1, 0.03, 0.06], TUBA_SOFT = [1, 0.5, 0.18, 0.06], TUBA_LOUD = [1, 0.85, 0.65, 0.45, 0.3, 0.2, 0.12, 0.07];
const read = (w, phase) => { const x = phase * 1024, i = x | 0; return w[i] + (w[i + 1] - w[i]) * (x - i); };

/** A clarinet-like reed: hollow, slides into the first notes and gets a little warmer when it may hold one. */
function reed(f, len, rnd) {
  const n = Math.floor((len + 0.05) * BAND_RATE), out = new Float32Array(n), w = wave('reed', REED, f), scoop = rnd() < 0.3 ? 0.035 : 0.008; let phase = 0, breath = 0;
  for (let i = 0; i < n; i++) {
    const t = i / BAND_RATE, bend = 1 - scoop * exp(-t * 28) + 0.006 * min(1, max(0, t - 0.18) * 5) * sin(TAU * 5.2 * t);
    phase += f * bend / BAND_RATE; phase -= phase | 0; breath += (rnd(-1, 1) - breath) * 0.4;
    out[i] = (read(w, phase) * 0.55 + breath * (0.03 + 0.16 * exp(-t * 60))) * min(1, t / 0.022) * min(1, (n - i) / (BAND_RATE * 0.05)) * (0.82 + 0.18 * exp(-t * 5));
  }
  return out;
}
/** Something large and brass with a cushion in it: opens on the blow, then closes. */
function tuba(f, len) {
  const n = Math.floor((len + 0.09) * BAND_RATE), out = new Float32Array(n), soft = wave('soft', TUBA_SOFT, f), loud = wave('loud', TUBA_LOUD, f); let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / BAND_RATE, open = min(1, t / 0.03) * exp(-t * 6); phase += f * (1 - 0.03 * exp(-t * 40)) / BAND_RATE; phase -= phase | 0;
    out[i] = (read(soft, phase) * (1 - open * 0.5) + read(loud, phase) * open * 0.7) * 0.62 * min(1, t / 0.014) * (0.35 + 0.65 * exp(-t * 3.2)) * min(1, (n - i) / (BAND_RATE * 0.09));
  }
  return out;
}
/** One note or stroke. `hand` picks between slightly different hits, so no two strokes in a row are twins. */
export function play(what, note, len, hand = 0) {
  const s = (seconds) => strip(seconds, BAND_RATE, 31 + hand * 17 + (note ?? 0)), f = note ? hertz(note) : 0, rnd = makeRandom(5 + hand + (note ?? 0) * 3);
  switch (what) {
    case 'reed': return reed(f, len * 0.94, rnd);
    case 'tuba': return tuba(f, len);
    case 'string': return s(min(1.9, 0.55 + len * 0.5)).pluck(0, f, min(1.9, 0.55 + len * 0.5), 0.8, 0.5 + hand * 0.05).knock(0, 190, 0.1, 0.05).out;
    case 'glass': return s(1.5).knock(0, f, 0.42, 1.5, [1, 3.98], 5.5).knock(0, f * 2.003, 0.12, 0.7).air(0, 0.02, 5000, 0.12).out;
    case 'box': return s(1.7).knock(0, f, 0.4, 1.7, [1, 4.01], 4.5).knock(0, f * 6.2, 0.05, 0.12).knock(0, 1900, 0.05, 0.03).out; // a small comb and a pin
    case 'k': return s(0.34).tone(0, 0.32, [150, 74, 62, 58], 0.95, { fall: 2.2 }).air(0, 0.03, 900, 0.5).out;
    case 's': return s(0.17).air(0, 0.14, [1500, 1100], 0.85, { fall: 3.2 }).knock(0, 320 + hand * 14, 0.5, 0.1).out;
    case 't': return s(0.12).knock(0, 780 * 2 ** (note / 12) + hand * 9, 0.6, 0.11, [1, 2.4]).out;
    case 'h': return s(0.09).air(0, 0.08, 6200, 0.42, { rise: 0.016, fall: 2 }).out;
    default: return s(0.3).knock(0, 4100 + hand * 60, 0.2, 0.28, [1, 1.37, 1.71, 2.2], 4).air(0, 0.1, 7200, 0.3, { fall: 2.6 }).out; // a hoop full of small jingles
  }
}

export const lengthOf = (theme) => Math.round(theme.unit * theme.bar * theme.chords.split(' ').length * BAND_RATE);
/** Renders a theme note by note. Every `yield` is a good moment to stop for this frame. Returns { layer: samples }. */
export function* record(name) {
  const theme = THEMES[name], total = lengthOf(theme), made = {}, rnd = makeRandom(name.length * 91);
  for (const layer of LAYERS) {
    const out = made[layer] = new Float32Array(total), known = new Map(), level = LEVEL[layer] * (layer === 'tuba' || layer === 'drums' ? theme.low ?? 1 : 1);
    yield;
    for (const x of part(theme, layer)) {
      const hand = Math.floor(rnd(3)), key = `${x.what} ${x.note} ${x.len} ${hand}`; let note = known.get(key);
      if (!note) known.set(key, note = play(x.what, x.note, x.len * theme.unit, hand));
      // Hands are not machines: a few milliseconds late, a little softer.
      const from = Math.round((x.at * theme.unit + (layer === 'drums' ? 0 : rnd(0.007))) * BAND_RATE), gain = level * x.loud * rnd(0.86, 1);
      for (let i = 0, k = from % total; i < note.length; i++) { out[k] += note[i] * gain; if (++k === total) k = 0; }
      yield;
    }
    for (let from = 0; from < total; from += 60000) { for (let i = from, to = min(total, from + 60000); i < to; i++) { const v = out[i]; if (v > 0.5 || v < -0.5) out[i] = Math.sign(v) * (0.5 + 0.35 * Math.tanh((Math.abs(v) - 0.5) / 0.35)); } yield; }
  }
  return made;
}
