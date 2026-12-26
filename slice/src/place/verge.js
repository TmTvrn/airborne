// What grows where nobody walks: tufts of grass along both sides, and the thicket in the lower right corner.
// It is there to move. Grass shows the wind, and everything near you ducks when you sneeze, shoot or give somebody back.
import { V, cos, makeRandom, sin } from '../core/math.js';
import { border, polar } from './home.js';

const TIPS = ['#b06a9c', '#9a5c96', '#c58aa8', '#86508e'], ROOT = '#5d2f58';

export function verge({ frond, finish }) {
  const rnd = makeRandom(311);
  const tuft = (at, high, blades) => {
    for (let i = 0; i < blades; i++) {
      const a = i * 2.4 + rnd(1), lean = high * rnd(0.25, 0.75), foot = at.clone().add(V(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3)));
      frond(foot, foot.clone().add(V(cos(a) * lean, high * rnd(0.6, 1.15), sin(a) * lean)), high * rnd(0.05, 0.08), i % 4 ? TIPS[Math.floor(rnd(4))] : ROOT);
    }
  };
  // Along the lips. Never inside the cone, where feet and warnings have to be seen.
  for (const side of [-1, 1]) for (let i = 0; i < 46; i++) tuft(border(side, rnd(16, 58), rnd(3.4, 6.2), 0.05), rnd(1.1, 2.5), 7);
  // Below the lower gallery, small and dense.
  for (let i = 0; i < 90; i++) tuft(polar(-0.98 + i * 0.0218 + rnd(0.02), rnd(62.5, 65), 0.1), rnd(1, 2.3), 5);
  // Ferns in the corner: long, light at the tip, and loosely held.
  for (const [d, gap, y, high] of [[12, 8.5, 1.4, 3.4], [16, 8, 1.2, 3], [22, 9, 1, 3.6], [27, 11.5, 1.6, 3.8], [33, 13, 2, 3.6]]) {
    const at = border(1, d, gap, y);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, out = high * rnd(0.55, 1); frond(at, at.clone().add(V(cos(a) * out, high * rnd(0.35, 0.95), sin(a) * out)), rnd(0.3, 0.46), TIPS[i % 4]); }
  }
  finish();
}
