// The workbench for every sound: small pure functions that add something to a strip of samples.
// Nothing here knows about the browser, so tests can listen too.
import { makeRandom } from '../core/math.js';

const TAU = 2 * Math.PI, { sin, exp, min, max, floor, tan, abs } = Math;
export const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);
/** Reads a curve given as points at equal distances: [a, b, c] at u = 0, 0.5, 1. */
export function along(points, u) {
  if (typeof points === 'number') return points;
  if (points.length === 1) return points[0];
  const x = min(0.9999, max(0, u)) * (points.length - 1), i = floor(x);
  return points[i] + (points[i + 1] - points[i]) * (x - i);
}

/** Where the mouth resonates, for a grown-up. Tiny people have tiny heads: `head` multiplies it. */
const VOWELS = { a: [800, 1300, 2700], e: [500, 1850, 2600], i: [310, 2300, 3100], o: [480, 880, 2500], u: [330, 700, 2400], n: [260, 1100, 2300] };

/** A strip of `seconds`, to be filled from left to right by the tools below. Times and lengths are in seconds. */
export function strip(seconds, rate, seed = 7) {
  const out = new Float32Array(Math.ceil(seconds * rate)), rnd = makeRandom(seed), step = 1 / rate;
  const span = (at, len) => [max(0, floor(at * rate)), min(out.length, floor((at + len) * rate))];
  // Quick rise, long fall. `hold` keeps it up for that part of its length.
  const swell = (u, len, rise, hold, fall) => min(1, u * len / rise) * (u < hold ? 1 : (1 - (u - hold) / (1 - hold)) ** fall);

  const tools = {
    out, rnd, rate,
    /** A gliding tone. `f` is a curve in hertz. `edge` 0 is a sine, 1 buzzes. */
    tone(at, len, f, gain, { rise = 0.004, hold = 0, fall = 2.4, edge = 0, wob = 0, wobble = 7 } = {}) {
      const [a, b] = span(at, len); let phase = 0;
      for (let i = a; i < b; i++) {
        const u = (i - a) / (b - a), t = (i - a) * step;
        phase += TAU * along(f, u) * (1 + wob * sin(TAU * wobble * t)) * step;
        const s = edge ? Math.tanh(sin(phase) * (1 + edge * 5)) * (1 - 0.35 * edge) : sin(phase);
        out[i] += s * gain * swell(u, len, rise, hold, fall);
      }
      return tools;
    },
    /** Air, cloth, gravel: noise through a gliding window. `q` 0.5 is wide, 6 whistles. */
    air(at, len, f, gain, { rise = 0.003, hold = 0, fall = 2.4, q = 0.8, grain = 0 } = {}) {
      const [a, b] = span(at, len); let g = 0, k = 1 / q, x = 0, y = 0, c = 0, grit = 1;
      for (let i = a; i < b; i++) {
        const u = (i - a) / (b - a);
        if (!((i - a) & 31)) { g = tan(Math.PI * min(0.45, along(f, u) * step)); c = 1 / (1 + g * (g + k)); if (grain) grit = rnd() < grain ? 1 : 0.12; }
        const v3 = rnd(-1, 1) - y, v1 = c * (x + g * v3), v2 = y + g * v1; x = 2 * v1 - x; y = 2 * v2 - y;
        out[i] += v1 * k * 1.7 * gain * grit * swell(u, len, rise, hold, fall);
      }
      return tools;
    },
    /** Struck wood, clay or metal: a few tones that do not quite belong together. */
    knock(at, f, gain, len = 0.12, ratios = [1, 2.76, 5.4], damp = 5) {
      const [a, b] = span(at, len);
      ratios.forEach((r, k) => {
        if (f * r > rate * 0.45) return;
        for (let i = a; i < b; i++) { const t = (i - a) * step, u = (i - a) / (b - a); out[i] += sin(TAU * f * r * t) * gain / (k + 1) * exp(-damp * (1 + k * 0.8) * u) * min(1, t / 0.001) * min(1, (1 - u) * 8); }
      });
      return tools;
    },
    /** A tiny throat. `say` is a row of vowels it slides through, `f` the pitch curve in hertz, `rough` makes it hoarse. */
    voice(at, len, say, f, gain, { head = 1.45, rough = 0, breath = 0.06, rise = 0.012, hold = 0.55, fall = 1.4, shake = 0.012, beat = 0, trill = 9 } = {}) {
      const [a, b] = span(at, len), path = [0, 1, 2].map((k) => [...say].map((v) => VOWELS[v][k])), level = [1, 0.62, 0.3];
      const x = [0, 0, 0], y = [0, 0, 0], g = [0, 0, 0], c = [0, 0, 0], width = [0.13, 0.1, 0.09]; let phase = rnd(), wander = 0, creak = 1;
      for (let i = a; i < b; i++) {
        const u = (i - a) / (b - a), t = (i - a) * step;
        if (!((i - a) & 31)) for (let k = 0; k < 3; k++) { g[k] = tan(Math.PI * min(0.44, along(path[k], u) * head * step)); c[k] = 1 / (1 + g[k] * (g[k] + width[k])); }
        const pitch = along(f, u) * (1 + shake * sin(TAU * 6.3 * t) + wander), d = pitch * step; phase += d;
        if (phase >= 1) { phase -= 1; wander = rnd(-0.01, 0.01) * (1 + rough * 5); creak = 1 - rough * rnd(0.75); }
        // A saw with rounded corners, otherwise small voices ring like a cheap toy.
        let s = 2 * phase - 1; if (phase < d) { const e = phase / d; s -= e + e - e * e - 1; } else if (phase > 1 - d) { const e = (phase - 1) / d; s -= e * e + e + e + 1; }
        s = s * creak + rnd(-1, 1) * breath * 3; let sum = 0;
        for (let k = 0; k < 3; k++) { const v3 = s - y[k], v1 = c[k] * (x[k] + g[k] * v3), v2 = y[k] + g[k] * v1; x[k] = 2 * v1 - x[k]; y[k] = 2 * v2 - y[k]; sum += v1 * level[k] * width[k] * 3; }
        out[i] += sum * gain * swell(u, len, rise, hold, fall) * (beat ? 1 - beat * (0.5 + 0.5 * sin(TAU * trill * t)) : 1);
      }
      return tools;
    },
    /** A plucked string: a burst of noise runs in a circle and gets tired. */
    pluck(at, f, len, gain, bright = 0.5) {
      const [a, b] = span(at, len), loop = rate / f - 0.5, n = floor(loop), part = loop - n, line = new Float32Array(n + 1), keep = exp(-4.6 / (len * f)); let low = 0, last = 0, k = 0;
      for (let i = 0; i <= n; i++) { low += (rnd(-1, 1) - low) * (0.18 + 0.75 * bright); line[i] = low; }
      let mean = 0; for (const v of line) mean += v / (n + 1); for (let i = 0; i <= n; i++) line[i] -= mean;
      for (let i = a; i < b; i++) {
        const j = (k + 1) % (n + 1), v = line[k] * part + line[j] * (1 - part), next = keep * 0.5 * (v + last); last = v;
        out[i] += v * gain * 1.6 * min(1, (b - i) / (rate * 0.03)); line[k] = next; k = j;
      }
      return tools;
    },
    /** Echo of itself, for things that happen in a big hollow tree. */
    echo(time, gain) { const d = floor(time * rate); for (let i = d; i < out.length; i++) out[i] += out[i - d] * gain; return tools; },
  };
  return tools;
}
/** The same bench, but it only writes down what to do. `jobs` can then be done one by one, a little in every frame. */
export function notebook(seconds, rate, seed) {
  const bench = strip(seconds, rate, seed), book = { rnd: bench.rnd, jobs: [], out: bench.out, then(job) { book.jobs.push(job); return book; } };
  for (const name of ['tone', 'air', 'knock', 'voice', 'pluck', 'echo']) book[name] = (...how) => book.then(() => bench[name](...how));
  return book;
}

/** Brings samples to an agreed loudness, rounds off what sticks out and lets the last moment fade, unless it goes round. */
export function settle(out, rate, loud, loop = false) {
  let mean = 0; for (const v of out) mean += v / out.length;
  const end = floor(rate * 0.008); if (!loop) for (let i = 0; i < out.length; i++) out[i] = (out[i] - mean * min(1, i / end)) * min(1, (out.length - 1 - i) / end);
  const now = loudness(out, rate), k = now ? loud / now : 0;
  for (let i = 0; i < out.length; i++) { const v = out[i] * k; out[i] = abs(v) < 0.6 ? v : Math.sign(v) * (0.6 + 0.35 * Math.tanh((abs(v) - 0.6) / 0.35)); }
  return out;
}

/** How loud it feels: the strongest 60 milliseconds, with rumble and hiss counting less than the middle where ears live. */
export function loudness(samples, rate) {
  const n = max(1, floor(rate * 0.06)), a = 1 - exp(-TAU * 250 / rate), b = 1 - exp(-TAU * 5200 / rate); let low = 0, high = 0, sum = 0, best = 0;
  const past = new Float32Array(n);
  for (let i = 0; i < samples.length; i++) {
    low += (samples[i] - low) * a; const v = samples[i] - low * 0.75; high += (v - high) * b;
    const e = high * high; sum += e - past[i % n]; past[i % n] = e; if (sum > best) best = sum;
  }
  return Math.sqrt(best / n);
}
