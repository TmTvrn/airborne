// Lights Out. Somebody has blown out every lantern, and only goop glows. What stands in the light can be aimed at, what does not is only a pair of feet.
// In the dark they are quicker and very brave. Suddenly in the light they stop, blink and hold a hand over their eyes: that is the moment.
//
// w.rules.dark   0..1 how dark it is          foe.lit  0..1 how much of somebody can be seen
// Light comes from: goop on the ground (twice as long as usual) · a ball you are charging, the fuller the wider · the lantern of a floater ·
// whoever winds up (their eyes glow, a blow is always announced) · the nose itself, very close.
import { clamp, hypot, max, abs } from '../../core/math.js';

const GLOW = 6.5, LAMP = 6, NOSE = 11, CHARGED = 20, SEEN = 0.35; // reach of a puddle beyond its edge, a lantern, the nose, a full ball on top of that · from here on the pointer finds somebody
const BLINK = 1.5, BRAVE = 1.45, AWAKE = 5, ONE = 0.6; // seconds of blinking · speed in the dark · seconds until light surprises somebody again · how long one flash of light lasts
export const RULES = { name: 'Lights Out', line: 'Only goop glows. What you cannot see cannot be aimed at.', how: { goop: 'Makes light' }, dark: 1 };

export const ACTS = [
  { name: 'Who was that', list: [
    [1.2, 'floater', 3, { a: 0.1, spread: 1.2, d: 34, y: 14, gap: 2 }], [2, 'clear', 1], [3, 'rush', 7, { a: 0, form: 'row' }], [4, 'clear', 2], [5, 'rush', 8, { a: -0.7 }], [8, 'roof', 2, { a: 0.5, spread: 0.5 }], [12, 'clear', 3],
    [13, 'rush', 10, { a: 0.8, to: 0 }], [15, 'brute', 2, { a: -0.3, spread: 1 }]] },
  { name: 'Feet, many feet', list: [
    [0.6, 'rush', 9, { a: -0.8 }], [1.5, 'rush', 9, { a: 0.8 }], [6, 'floater', 7, { a: 0, spread: 1.6, d: 36, y: 16, gap: 0.8 }], [8, 'brute', 3, { a: 0.3, spread: 1.4 }], [11, 'digger', 2, { a: -0.4, spread: 0.8 }], [14, 'rush', 11, { a: -0.2, form: 'snake' }], [16, 'gold', 1], [17, 'roof', 3, { a: 0.6, spread: 0.6 }], [20, 'glider', 1, { a: 0 }]] },
  { name: 'Something large is breathing', list: [
    [0.6, 'hush'], [2.5, 'brute', 4, { a: 0, spread: 1.7 }], [4, 'packer', 2, { a: 0, spread: 1.2 }], [8, 'rush', 11, { a: 0.8 }], [11, 'floater', 8, { a: -0.5, spread: 1, d: 34, y: 15, gap: 0.6 }], [14, 'digger', 3, { a: 0.3, spread: 1.4 }], [17, 'roof', 4, { a: -0.4, spread: 1 }], [20, 'rush', 12, { a: -0.8, to: 0.2 }], [22, 'glider', 2, { a: 0, spread: 1.4 }]] },
  { name: 'Surprise', list: [ // everybody has been standing there the whole time, and then somebody finds the switch. And then somebody finds it again
    [0.4, 'hush'], [0.5, 'rush', 16, { a: -0.6, form: 'row', hold: 34, wait: 9 }], [0.6, 'rush', 16, { a: 0.6, form: 'row', hold: 34, wait: 9 }], [0.7, 'brute', 3, { a: 0, spread: 1.4, stop: 36 }], [7, 'lights', 1], [9, 'hush'], [14, 'clear', 8],
    [14.4, 'dark', 1], [15, 'rush', 13, { a: 0.7 }], [17, 'roof', 4, { a: -0.4, spread: 1.2 }], [19, 'glider', 3, { a: 0, spread: 1.6 }], [21, 'brute', 4, { a: 0.3, spread: 1.4 }], [22, 'digger', 3, { a: 0, spread: 1.6 }], [23, 'packer', 3, { a: 0, spread: 1.4 }], [24, 'bomb', 2, { a: 0, spread: 1.4, gap: 8 }], [25, 'rush', 14, { a: -0.7 }], [27, 'glider', 3, { a: 0.2, spread: 1.6 }], [28, 'brute', 3, { a: -0.3, spread: 1.2 }]] },
];

export function make(g) {
  const { w } = g, { tell } = w; let dark = 1, flash = 0, caught = 0; // one flash of light, and how many it has caught
  /** How bright it is where somebody stands. */
  function light(e, lamps) {
    if (e.boss || e.gold || e.flash > 0.2 || (e.s === 'tell' && e.wind > 0.1) || e.s === 'dive' || e.kind === 'floater' || e.pull) return 1;
    const n = w.nose; let best = clamp((NOSE + CHARGED * n.charge - e.d) / 5);
    for (const s of w.splats) best = max(best, clamp((s.r + GLOW - hypot(s.p.x - e.p.x, s.p.z - e.p.z)) / 3));
    for (const o of lamps) best = max(best, clamp((LAMP - hypot(o.p.x - e.p.x, o.p.z - e.p.z)) / 3));
    return best;
  }
  return {
    open() { dark = 1; },
    call(what) { if (what === 'dark') { dark = 1; w.shake = 0.6; tell('lights', { on: false }); return true; } if (what !== 'lights') return false; dark = 0; w.shake = 0.6; tell('lights', { on: true }); for (const e of w.foes) if (g.here(e) && !g.flies(e)) { e.daze = 4.5; e.wind = 0; e.lit = 1; w.stats.feat++; } return true; },
    hidden: (e) => !e.foe && w.rules.dark > 0.5 && (e.lit ?? 0) < SEEN,
    haste: (e) => (w.rules.dark > 0.5 && (e.lit ?? 0) < SEEN && !g.flies(e) ? BRAVE : 1),
    step(dt) {
      const r = w.rules; r.dark = clamp(r.dark + clamp(dark - r.dark, -dt * 5, dt * 0.8)); const lamps = w.foes.filter((e) => g.here(e) && e.kind === 'floater');
      for (const e of w.foes) {
        if (!g.here(e)) continue; const was = e.lit ?? 0; e.lit = clamp(was + clamp(1 - r.dark * (1 - light(e, lamps)) - was, -dt * 1.6, dt * 6));
        if (was >= SEEN || e.lit < SEEN || r.dark < 0.5 || (e.seen ?? 0) > w.t || g.flies(e) || e.boss || e.s === 'under' || e.s === 'tell') continue;
        e.seen = w.t + AWAKE; if (abs(e.d) < 9) continue; e.daze = max(e.daze, BLINK); e.wind = 0; w.stats.feat++; if (w.t - flash > ONE) { flash = w.t; caught = 0; } w.stats.peak = max(w.stats.peak, ++caught); tell('blink', { foe: e, p: e.p.clone() });
      }
    },
  };
}
