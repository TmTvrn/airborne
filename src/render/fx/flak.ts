// WWII AA airburst: a quick white-orange flash core, then a small dark, ragged, lingering smoke puff
// with a few glints thrown out. 12-22 px whatever radius the sim gives the burst; vector only.
import { clamp, smoothstep } from '../../collision.js';
import type { Explosion } from '../../types.js';
import { TAU, glowInto, hash01, reducedMotion } from '../common.js';
import { bFlash, bFront, bLight, flakSmoke } from './queues.js';

/** Only this many of the newest bursts get the full puff; older ones drop to a single cheap disc. */
export const FLAK_DETAIL = 10;
const FLAK_LOBES: ReadonlyArray<readonly [number, number, number]> = [[-0.42, 0.1, 0.52], [0.36, 0.16, 0.5], [0.04, -0.3, 0.56], [0.5, -0.24, 0.32], [-0.36, -0.3, 0.34]];
/** Soft, see-through smoke: a faint halo, the lobes, a lit cap (no hard knot: that reads as a pellet). */
function flakPuff(cx: number, cy: number, pr: number, al: number, detail: boolean, rnd: (i: number) => number) {
  if (!detail) { flakSmoke.circle('rgb(44,40,40)', al * 0.8, cx, cy, pr * 0.8); return; }
  flakSmoke.circle('rgb(86,80,78)', al * 0.2, cx, cy, pr * 1.2);
  const body = flakSmoke.path('rgb(74,68,68)', al * 0.55), cap = flakSmoke.path('rgb(150,142,134)', al * 0.4);
  const flip = rnd(2) < 0.5 ? -1 : 1;
  for (let i = 0; i < FLAK_LOBES.length; i++) {
    const [ox, oy, rr] = FLAK_LOBES[i]!, lx = cx + ox * pr * flip, ly = cy + oy * pr, lr = rr * pr * (0.85 + 0.3 * rnd(i + 3));
    body.moveTo(lx + lr, ly); body.arc(lx, ly, lr, 0, TAU);
    if (oy < -0.2) { const qx = lx + lr * 0.25, qy = ly - lr * 0.35, qr = lr * 0.42; cap.moveTo(qx + qr, qy); cap.arc(qx, qy, qr, 0, TAU); }
  }
}
export function flakBurst(e: Explosion, seed: number, detail: boolean) {
  // S: the burst's on-screen diameter, 12-22 px for any sim radius (14 for a shell's fuse, ~38 for explode()).
  const S = clamp(12 + (e.radius - 14) * 0.42, 12, 22), R = S * 0.5, age = e.maxLife - e.life, k = clamp(age / e.maxLife, 0, 1);
  const rnd = (i: number) => hash01(seed * 1013 + i * 7.31);
  const flashEnd = Math.min(0.06, e.maxLife * 0.22), coreEnd = Math.min(0.16, e.maxLife * 0.45);
  // Smoke puff: swells and drifts up a little, dense then thinning; ragged lobes, dark heart, lit cap.
  const sk = smoothstep(0, coreEnd * 1.2, age), fade = 1 - smoothstep(0.55, 1, k);
  const pr = R * (0.7 + 0.45 * sk + 0.2 * k), al = 0.92 * sk * fade * (detail ? 1 : 0.8);
  const cx = e.x + (rnd(1) - 0.5) * 3, cy = e.y - k * R * 0.35;
  if (al > 0.05) flakPuff(cx, cy, pr, al, detail, rnd);
  // Flash: white-hot pinpoint inside an orange fire core that shrinks back into the smoke.
  if (age < coreEnd) {
    const ck = age / coreEnd, f = (1 - ck) * (reducedMotion?.matches ? 0.5 : 1);
    if (detail) glowInto(bLight, 'warm', e.x, e.y, R * (2.4 + 0.8 * ck), f * 0.8);
    bFlash.circle('#FF8A24', f, e.x, e.y, R * (0.95 - 0.45 * ck));
    bFlash.circle('#FFD25A', f, e.x, e.y, R * (0.68 - 0.36 * ck));
    if (age < flashEnd) bFlash.circle('#FFFFFF', 1, e.x, e.y, R * 0.46 * (0.8 + 0.4 * age / flashEnd));
  }
  // A few yellow-white glints thrown out of the burst.
  if (detail && age < 0.3 && k < 0.8) {
    const t = age + 0.02, p = bFront.path('#FFF0B8', Math.min(1, 1.3 - age * 3.2), 'lighter', 1.1);
    for (let i = 0; i < 4; i++) {
      const ang = rnd(i + 20) * TAU, sp = R * (9 + 7 * rnd(i + 25)), d = sp * t, l = Math.min(5, sp * 0.02 + 2);
      const sx = e.x + Math.cos(ang) * d, sy = e.y + Math.sin(ang) * d + 60 * t * t;
      p.moveTo(sx, sy); p.lineTo(sx - Math.cos(ang) * l, sy - Math.sin(ang) * l);
    }
  }
}
