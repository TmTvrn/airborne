// Bless You. Somebody has emptied the pepper mill. You have one button: hold it and you breathe in, let go and you sneeze.
// Breathing in drags all of them towards you, and nobody can aim while he slides. The longer you hold it, the more the nose tickles and the bigger the sneeze.
// Let go in the last moment and it takes everybody along. One moment later it goes off by itself, straight up, and costs a heart.
// The ones who are close tickle. So the best sneeze of the evening is also the one that is hardest to hold.
//
// w.rules.sneeze  0..1 how much it tickles, 1 to 1 + GRACE is the last moment         w.rules.meter  the same for screens
// Events: sneeze { p, dir, power, n, perfect }, oops (it went off by itself), itch (from here on it counts)
import { FAR, KIND } from '../../core/config.js';
import { V, clamp, max, min } from '../../core/math.js';

const FILL = 2.1, FEW = 0.22, GASP = 0.55; // seconds to hold with nobody close · less than this is only a sniff · seconds of catching breath
export const RIPE = 0.8, GRACE = 0.16; // from here on it takes everybody along · so far beyond full it can be held
const DRAW = 46, WIDE = 0.5, NEAR = 8.5, TICKLE = 0.045; // how far and how wide it drags · where they stop · each one close by, per second
const BLOW = 18, FURTHER = 30; // reach of a small sneeze, and what the largest adds
export const RULES = { name: 'Bless You', line: 'Hold to breathe in. Let go to sneeze. Not too late.', verbs: { acid: false, goop: false, longshot: false }, how: { vacuum: 'Hold, then let go' }, byKind: true, meter: { name: 'Tickle', value: 0, max: 1 } };

export const ACTS = [
  { name: 'Who had the pepper', list: [
    [1.2, 'rush', 7, { a: 0, form: 'row' }], [1.3, 'clear'], [2, 'rush', 9, { a: -0.5 }], [5, 'clear', 3], [6, 'rush', 9, { a: 0.6 }], [8, 'floater', 8, { a: 0, spread: 1, d: 34, y: 14, gap: 0.5 }], [12, 'brute', 1, { a: 0 }]] },
  { name: 'Ah', list: [
    [0.6, 'rush', 10, { a: -0.8 }], [2, 'rush', 10, { a: 0.8 }], [8, 'brute', 2, { a: 0.2, spread: 0.6 }], [10, 'roof', 3, { a: -0.4, spread: 0.8 }], [13, 'rush', 11, { a: 0.3, form: 'snake' }], [15, 'glider', 1, { a: 0 }], [17, 'packer', 2, { a: 0.4, spread: 0.6 }], [18, 'gold', 1], [19, 'rush', 11, { a: -0.5 }]] },
  { name: 'Aah', list: [
    [0.6, 'digger', 4, { a: 0, spread: 1.4 }], [3, 'rush', 12, { a: 0.7 }], [6, 'brute', 3, { a: -0.3, spread: 1 }], [9, 'floater', 10, { a: 0.3, spread: 1.2, d: 34, y: 14, gap: 0.4 }], [12, 'glider', 2, { a: 0, spread: 1.4, gap: 3 }], [15, 'roof', 4, { a: 0.4, spread: 1 }], [18, 'rush', 13, { a: -0.7 }], [21, 'packer', 3, { a: 0, spread: 1 }]] },
  { name: 'Aaah', list: [ // hold it, hold it, hold it
    [0.4, 'hush'], [2, 'rush', 16, { a: -0.35, hold: 30 }], [2.2, 'rush', 16, { a: 0.45, hold: 30 }], [9, 'brute', 4, { a: 0, spread: 1.4 }], [12, 'ram', 1, { a: 0 }], [14, 'roof', 4, { a: -0.3, spread: 1 }], [16, 'rush', 14, { a: 0.6 }], [18, 'glider', 2, { a: 0, spread: 1.4, gap: 3 }], [20, 'dragon', 2, { a: 0, spread: 1.2 }], [23, 'packer', 3, { a: 0.2, spread: 1 }], [25, 'rush', 16, { a: -0.4 }], [27, 'brute', 3, { a: 0.3, spread: 1 }]] },
];

export function make(g) {
  const { w } = g, { tell } = w, q = V(), n = w.nose; let itch = 0, gasp = 0, locked = false;
  const inside = (p, reach, wide) => { q.copy(p).sub(n.tip); const far = q.length(); return far < 7 || (far < reach && q.divideScalar(far).dot(n.aim) > wide) ? far : -1; };
  function draw(dt) {
    let close = 0;
    for (const e of w.foes) {
      if (!g.here(e) || e.boss || e.gold) continue; if (inside(e.p, DRAW, WIDE) < 0) continue; if (e.kind === 'digger' && e.s === 'under') { if (e.d < 30) g.flip(e); continue; }
      const heavy = KIND[e.kind].size > 2 && !g.flies(e); if (e.band) g.insult(e); if (e.s === 'dive') { e.wind = 0; continue; }
      if (e.d > NEAR) e.d = max(NEAR, e.d - dt * (heavy ? 4 : 11)); if (g.flies(e)) { if (e.kind === 'floater') e.y = max(3, e.y - dt * 3); continue; }
      e.wind = 0; e.timer = min(e.timer, 0); if (e.s === 'tell') e.s = 'in'; e.daze = max(e.daze, 0.3); if (e.squad?.state === 'march') e.squad.state = 'lost'; if (e.d < 14) close++;
    }
    return close;
  }
  function sneeze() {
    const power = min(1, itch), perfect = itch >= RIPE, reach = BLOW + FURTHER * power, wide = perfect ? 0.1 : 0.86 - 0.5 * power; let hit = 0;
    for (const e of [...w.foes]) {
      if (!g.here(e) || e.boss) continue; const far = inside(e.p, reach, wide); if (far < 0) continue; if (e.kind === 'digger' && e.s === 'under') { g.flip(e); continue; }
      hit++; if (e.roof > 0) { e.roof = 0.001; g.strip(e); continue; } e.ward = 0; g.harm(e, (4 + 14 * power * power) * (1.15 - 0.5 * far / reach), 'sneeze'); if (!e.dead) { e.d = min(FAR, e.d + 4 + 12 * power); if (!g.flies(e)) e.panic = max(e.panic, 0.5 + power); }
    }
    for (const x of w.throws) if (!x.dead && !x.back && !x.goop && inside(x.p, reach, 0) >= 0) { x.hp = 1; g.swat(x); }
    w.stats.peak = max(w.stats.peak, hit); if (perfect) w.stats.feat++; n.kick = 0.6 + power; n.fired = 0; n.last = power; w.shake = max(w.shake, 0.3 + 0.7 * power); w.stop = max(w.stop, 0.09 * power);
    tell('sneeze', { p: n.tip.clone(), dir: n.aim.clone(), power, n: hit, perfect }); tell('unplug', { p: n.tip.clone(), blown: true }); w.plug = 0; itch = 0; gasp = GASP;
  }
  return {
    open(act) { n.itchy = 1 + act * 0.1; },
    eats: () => false, allow: () => ({ vacuum: !locked && gasp <= 0 }),
    step(dt, input) {
      gasp = max(0, gasp - dt); if (!input.suck) locked = false; const r = w.rules, before = itch;
      if (input.suck && !locked && gasp <= 0 && w.state === 'play') {
        itch += dt / FILL * n.itchy + draw(dt) * TICKLE * dt; if (before < RIPE && itch >= RIPE) tell('itch', { p: n.tip.clone() });
        if (itch > 1 + GRACE) { itch = 0; gasp = GASP * 2; locked = true; tell('oops', { p: n.tip.clone() }); for (const e of w.foes) if (g.here(e) && !g.flies(e) && e.d < 16) { e.d += 7; e.panic = 0.8; } g.hurtYou(n.tip, { kind: 'runner', sneeze: true }); }
      } else if (itch > 0) { if (itch >= FEW) sneeze(); else itch = max(0, itch - dt * 2); }
      r.sneeze = itch; r.meter.value = clamp(itch);
    },
  };
}
