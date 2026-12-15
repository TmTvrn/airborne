// Node-only pacing report: plays full missions with the QA autopilot (no DOM)
// and prints on-screen hostile density per phase, using the same metric as the
// capture harness (peak hostiles in each 5 s window, sampled every 0.5 s).
//   npm run build && node scripts/pacing.mjs [seed ...]
import { Game } from '../dist/src/game.js';
import { FIXED_DT, PHASES } from '../dist/src/config.js';
import { autopilot, resetAutopilot } from '../dist/src/qa.js';

// A threat with a visible wind-up is on screen: tank aiming, jet lock, live
// (non-suppressive) round inbound, banzai forming/charging, commando on the ledge, air mine.
export function telegraphed(g) {
  return g.tanks.some(t => t.alive && t.state === 'aiming')
    || g.aircraft.some(a => a.kind === 'jet' && a.alive && a.lockStarted && !a.fired)
    || g.enemyProjectiles.some(p => p.alive && !g.isSuppressive(p))
    || g.banzai.some(b => !b.resolved)
    || g.troopers.some(t => t.alive && t.commando && t.state === 'ledge')
    || g.mines.some(m => m.alive);
}

const seeds = process.argv.slice(2).map(Number).filter(Number.isFinite);
for (const seed of seeds.length ? seeds : [1984, 7, 424242]) {
  const g = new Game(() => seed);
  const input = { mouse: { x: 560, y: 220 }, fireHeld: false, focused: true };
  resetAutopilot();
  const phases = {};
  let tankSamples = 0, trooperSamples = 0, projSamples = 0, samples = 0;
  const tele = {}; // phase -> [telegraphed samples, samples]
  outer: for (let w = 0; w < 80; w++) {
    let peak = 0;
    for (let s = 0; s < 10; s++) {
      for (let i = 0; i < 30; i++) {
        autopilot(g, input, FIXED_DT); g.update(input, FIXED_DT); g.consumeEvents();
        if (g.status !== 'active') break outer;
      }
      const n = g.aircraft.length + g.troopers.length + g.tanks.length + g.mines.length;
      peak = Math.max(peak, n); samples++;
      if (g.tanks.length) tankSamples++;
      if (g.troopers.length) trooperSamples++;
      if (g.enemyProjectiles.length) projSamples++;
      const ph = PHASES[Math.max(0, g.phaseIndex)].name; const tt = (tele[ph] ??= [0, 0]);
      tt[1]++; if (telegraphed(g)) tt[0]++;
    }
    const name = PHASES[Math.max(0, g.phaseIndex)].name;
    (phases[name] ??= []).push(peak);
  }
  const summary = Object.entries(phases).map(([k, v]) => `${k}: avg ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} max ${Math.max(...v)}`).join(' | ');
  console.log(`seed ${seed}: ${g.status} at ${g.elapsed.toFixed(0)}s integrity ${g.integrity}`);
  console.log(`  ${summary}`);
  console.log(`  telegraphed threat on screen: ${Object.entries(tele).map(([k, [a, b]]) => `${k} ${(a / b * 100).toFixed(0)}%`).join(' | ')}`);
  console.log(`  share of samples with tanks ${(tankSamples / samples * 100).toFixed(0)}%, troopers ${(trooperSamples / samples * 100).toFixed(0)}%, enemy fire ${(projSamples / samples * 100).toFixed(0)}%`);
}
