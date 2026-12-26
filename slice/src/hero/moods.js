// How the intruder feels about what it just did. Numbers only, 0 to 1, no meshes.
// The rules say what happened, this decides how long it shows on the face.
import { clamp, exp, max, min, PI, sin } from '../core/math.js';

const QUIET = 3.2; // seconds without anybody and without a finger on a button before it nods off
export function makeMoods() {
  const m = { guilt: 0, pride: 0, wince: 0, doze: 0, nod: 0, heave: 0, strain: 0, stuff: 0, sneeze: 0, bubble: 0, strut: 0 };
  let guilty = 9, proud = 9, heaved = 9, sneezed = 9, quiet = 0, meal = 0, lastTime = -1, praised = 0, sleep = 0;
  function reset() {
    guilty = proud = heaved = sneezed = 9;
    quiet = meal = praised = sleep = 0;
    for (const k of Object.keys(m)) m[k] = 0;
  }
  // Up quickly, held, and down again.
  const wave = (age, length) => clamp(age * 7) * clamp((length - age) * 4);
  return {
    now: m, reset,
    on(e, w) {
      if (e.type === 'start') reset();
      if (e.type === 'gulp') {
        meal += 1;
        // The third one in a row, a full belly, or somebody's boss: too much, and it knows.
        if (meal >= 3 || e.foe?.kind === 'captain' || w.belly?.list.length === w.belly?.max) { guilty = 0; meal = 0; }
      }
      if (e.type === 'chain') {
        if (e.n < praised) praised = 0;
        if (e.n >= praised + 8) { praised = e.n; proud = 0; }
      }
      if (e.type === 'ouch' || e.type === 'spill') { proud = guilty = 9; praised = 0; }
      if (e.type === 'return' && !e.burst) heaved = 0;
      if (e.type === 'unplug' && e.blown) sneezed = 0;
    },
    tick(dt, w) {
      if (w.t < lastTime) reset();
      lastTime = w.t;
      const n = w.nose, busy = n.spray || n.suck > 0 || n.charge > 0 || n.focus > 0 || w.hurt > 0 || w.plug > 0;
      guilty += dt; proud += dt; heaved += dt; sneezed += dt;
      meal = max(0, meal - dt * 0.7);
      m.guilt = busy && guilty > 0.4 ? m.guilt * exp(-dt * 9) : wave(guilty, 1.35);
      m.pride = busy && n.charge > 0 ? 0 : wave(proud, 1.15);
      m.wince = max(clamp(w.hurt * 1.6), 0);
      m.heave = heaved < 0.75 ? exp(-heaved * 5) : 0;
      m.sneeze = sneezed < 0.6 ? exp(-sneezed * 7) : 0;
      m.strain = max(w.belly?.ready ? n.charge : 0, clamp(w.rules?.sneeze ?? 0)); // a sneeze is held in like a ball of goop
      m.stuff += (clamp((w.belly?.list.length ?? 0) / 6) + 0.42 * (w.rules?.size ?? 0) - m.stuff) * (1 - exp(-dt * 8));
      quiet = busy || w.state === 'title' || w.foes.some((e) => e.t >= 0) || w.throws.length ? 0 : quiet + dt;
      const rest = w.state === 'won' ? 1 : clamp((quiet - QUIET) / 1.2);
      m.doze = rest ? max(m.doze, rest) : m.doze * exp(-dt * 12);
      // The head sinks slowly, then jerks up as if nothing had happened.
      sleep = m.doze > 0.1 ? sleep + dt : 0;
      const u = (sleep % 3.6) / 3.6;
      m.nod = m.doze * (u < 0.82 ? (u / 0.82) ** 2 : max(0, 1 - (u - 0.82) / 0.05));
      m.bubble = m.doze > 0.5 ? (0.5 - 0.5 * Math.cos(u * PI * 4)) * min(1, sleep) * (u < 0.82 ? 1 : 0) : 0;
      m.strut = m.pride * sin(proud * 21);
      return m;
    },
  };
}
