// A few bars for every scene. The scenes write them down themselves, one sign per step, so that a wrong note falls together
// with the foot that slips: 'storm 0.21 D4 A3 . F4' is the band of the storm, 0.21 seconds a step, and a dot holds the note.
import { midi } from './score.js';
import { hertz } from './tools.js';

/** Who plays: the same people as in the play, but only two of them, and close by. */
const BANDS = {
  glade: { root: 38, high: (s, at, n, len) => { s.pluck(at, hertz(n), len + 0.35, 0.55, 0.7); reed(s, at, n, len, 0.22); } },
  lantern: { root: 43, high: (s, at, n, len) => { s.knock(at, hertz(n + 12), 0.3, 0.9, [1, 2.01, 3.9], 4); s.pluck(at, hertz(n), len + 0.4, 0.45, 0.5); } },
  storm: { root: 38, high: (s, at, n, len) => { reed(s, at, n, len, 0.42); s.pluck(at, hertz(n), len + 0.2, 0.3, 0.8); } },
  heart: { root: 36, high: (s, at, n, len) => { horn(s, at, n, len, 0.4); s.pluck(at, hertz(n + 12), len + 0.2, 0.3, 0.8); } },
  tender: { root: 36, high: (s, at, n, len) => { s.knock(at, hertz(n + 12), 0.4, 1.3, [1, 2.005, 4.1], 4); } },
};
const reed = (s, at, n, len, gain) => { const f = hertz(n); s.tone(at, len * 0.92, [f * 0.97, f, f], gain, { edge: 0.35, rise: 0.02, hold: 0.6, fall: 1.4, wob: 0.006, wobble: 6 }); };
const horn = (s, at, n, len, gain) => { const f = hertz(n); s.tone(at, len * 0.9, [f * 0.95, f, f, f], gain, { edge: 0.45, rise: 0.025, hold: 0.45, fall: 1.6 }); };
const LOW = 52; // from here down it is the tuba, whoever wrote it
const LONGEST = 4; // steps one note is held

/** 'glade 0.2 D4 . F4' → { band, step, notes: [{ at, len, note }], seconds } */
export function read(tune) {
  const [band, step, ...signs] = tune.split(' '), unit = Number(step), notes = [];
  signs.forEach((sign, i) => { if (sign === '.') return; let len = 1; while (signs[i + len] === '.') len++; notes.push({ at: i * unit, len: Math.min(len, LONGEST) * unit, note: midi(sign) }); });
  return { band, step: unit, notes, seconds: signs.length * unit };
}

export function phrase(s, tune) {
  const { band, step, notes, seconds } = read(tune), { root, high } = BANDS[band];
  for (const { at, len, note } of notes) if (note <= LOW) horn(s, at, note, Math.max(len, 0.3), 0.7); else high(s, at, note, len);
  // Somebody plucks the bass under it, on tiptoe, and stops before the joke.
  for (let at = 0, i = 0; at < seconds * 0.45; at += step * 2, i++) s.pluck(at, hertz(root + (i % 2 ? 7 : 0)), 0.5, 0.4, 0.3);
}
export const secondsOf = (tune) => read(tune).seconds + 1.2;
