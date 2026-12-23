// Blasts on the ground, from a shell impact up to the pit going up.
import { clamp, lerp, smoothstep } from '../../collision.js';
import { fireBallR } from '../common.js';
import { baseDust } from './baseDust.js';
import { baseOf, easeOut, rnd, type Blast } from './blast.js';
import { blastLight, blastPuff, fireball, groundGlow } from './queues.js';
import { BLAST_SMOKE, dirtFan, dustSkirt, flashStage, shockRing, smokeColumn } from './stages.js';

/**
 * Shell / mortar / bomb impact: a flipbook fireball erupting out of the ground, a lobe torn off low
 * to one side and a cooler billow boiling off the top (layout, lean, mirror, scale and playback rate
 * vary per blast), black smoke rolling off it, a dirt fan, a ragged dust base and the ground ring.
 */
export function groundBlast(b: Blast) {
  const { e, k, detail } = b, R = e.radius, vb = Math.floor(b.seed * 89), y0 = baseOf(e);
  const flip = rnd(b, 9) < 0.5 ? -1 : 1, sc = 0.85 + 0.3 * rnd(b, 3), rate = 0.88 + 0.3 * rnd(b, 15), t = Math.min(1, k * rate);
  if (detail) dirtFan(b, e.x, y0, 6, 0.85 + 0.3 * rnd(b, 10), 0.85 + 0.35 * rnd(b, 11));
  if (detail) dustSkirt(b, e.x, y0, 1.3);
  smokeColumn(b, e.x + flip * R * 0.08, y0 - R * 0.55, detail ? 3 : 2, 1.5, 1.0);
  if (k < 0.97) {
    const a = 1 - smoothstep(0.9, 1, k), s = R * 0.8 * sc, F = s * fireBallR(t);
    const lean = (rnd(b, 5) - 0.5) * 0.5, cx = e.x + lean * R * 0.3 * k, cy = y0 - F * 0.8 - R * 0.2 * k;
    if (detail) fireball(e.x - flip * F * 0.85, y0 - F * 0.42, s * 0.6, Math.min(1, t * 1.15 + 0.06), vb + 3, a, 1.15, 0.9, -flip, -flip * 0.2);
    fireball(cx, cy, s, t, vb, a, 0.96 + 0.14 * rnd(b, 6), 1.02 + 0.12 * rnd(b, 7), flip, lean * 0.5);
    if (detail && rnd(b, 8) < 0.7) fireball(cx + flip * F * 0.3, cy - F * 0.9, s * 0.52, Math.min(1, t * 1.2 + 0.12), vb + 5, a * smoothstep(0.03, 0.1, k), 1, 1, -flip, (rnd(b, 12) - 0.5) * 0.8);
    blastLight(cx, cy, R, k);
  }
  if (detail) {
    baseDust(b, e.x, y0, 0.8, 4);
    shockRing(b, e.x, y0, k, true, 1.5, 0.45);
  }
  flashStage(b, e.x, y0 - R * 0.3, Math.min(34, R * 0.56), 3, true);
}
/**
 * Tank kill, heavy crash, carpet bomb, pit hit: a stacked pair of flipbook fireballs (the upper one
 * lighting a beat later and cooling first) in one of three silhouettes (a broad low eruption, a
 * leaning tower, a lopsided twin), mirrored, scaled and played at its own rate, so a barrage rolls
 * instead of stamping clones; a rolling black smoke column climbs off the top. A wide dirt fan, a
 * ragged dust base, a double ground ring and a warm ground flash.
 */
export function heavyBlast(b: Blast) {
  const { e, k, detail } = b, R = e.radius, ease = easeOut(k), vb = Math.floor(b.seed * 89), y0 = baseOf(e);
  const flip = rnd(b, 9) < 0.5 ? -1 : 1, sc = 0.86 + 0.28 * rnd(b, 3), shape = Math.floor(rnd(b, 12) * 3) % 3;
  // The upper ball starts past the flipbook's white flash frames: on its own, high above the blast, a
  // flash frame read as a detached white-and-orange donut.
  const rate = 0.85 + 0.3 * rnd(b, 15), t1 = Math.min(1, k * rate), t2 = 0.34 + 0.66 * clamp((k - 0.05) * rate * 1.12, 0, 1);
  const a = 1 - smoothstep(0.9, 1, k), late = a * smoothstep(0.03, 0.1, k);
  const s1 = R * 0.76 * sc, F1 = s1 * fireBallR(t1), s2 = R * 0.6 * sc, F2 = s2 * fireBallR(t2);
  const ln = flip * (shape === 1 ? 0.35 + 0.3 * rnd(b, 13) : (rnd(b, 13) - 0.5) * 0.3);
  const lowY = y0 - F1 * 0.78, topX = e.x + ln * R * (0.2 + 0.25 * ease), topY = lowY - F1 * 0.55 - F2 * 0.5 - R * (shape === 1 ? 0.26 : 0.14) * ease;
  if (detail) dirtFan(b, e.x, y0, 8, 1.0 + 0.2 * rnd(b, 10), 1.0 + 0.25 * rnd(b, 11));
  if (detail) dustSkirt(b, e.x, y0, 1.7, 4);
  // Black smoke column rolling up off the top of the stack, drifting downwind as it climbs.
  smokeColumn(b, topX + flip * R * 0.1, topY - F2 * 0.3, detail ? 4 : 2, 1.45, 1.15);
  if (k < 0.97) {
    if (shape === 2 && detail) {
      // Lopsided twin: a second low ball beside the first.
      fireball(e.x + flip * F1 * 1.1, y0 - F1 * 0.62, s1 * 0.7, Math.min(1, t1 * 1.1 + 0.05), vb + 4, a, 1.1, 0.95, -flip, flip * 0.25);
    } else if (shape === 0 && detail) {
      // Broad eruption: a flat side lobe torn off low.
      fireball(e.x - flip * F1 * 1.05, y0 - F1 * 0.5, s1 * 0.64, Math.min(1, t1 * 1.15 + 0.08), vb + 2, a, 1.25, 0.86, -flip, -flip * 0.15);
    }
    fireball(e.x, lowY, s1, t1, vb, a, shape === 0 ? 1.2 : 1.05, shape === 0 ? 0.92 : 1, flip, (rnd(b, 14) - 0.5) * 0.4);
    fireball(topX, topY, s2, t2, vb + 1, late, 1, 1.04, -flip, ln * 0.4);
    blastLight(e.x, lowY, R * 1.15, k, 0.6, 0.55);
  }
  // Ground flash: a hot, flat pool of light under the blast for its first instant.
  if (detail && k < 0.25) groundGlow(e.x, y0 - R * 0.25, Math.min(66, R * 1.05), (1 - k / 0.25) * 0.5);
  if (detail) {
    baseDust(b, e.x, y0, 1.0, 5);
    shockRing(b, e.x, y0, k, true, 2.0, 0.5);
    shockRing(b, e.x, y0, Math.max(0, k - 0.12), true, 1.2, 0.5, 0.6);
  }
  flashStage(b, e.x, y0 - R * 0.35, Math.min(56, R * 0.72), 5, true);
}
/**
 * The very largest blast (the pit going up): the heavy stack plus one irregular, smoky mushroom:
 * a rising cap of flattened flipbook fireballs over a ragged column of rolling dark billows.
 */
export function heroBlast(b: Blast) {
  heavyBlast(b);
  const { e, k } = b, R = e.radius, ease = easeOut(k), y0 = baseOf(e), vb = Math.floor(b.seed * 71);
  const capY = y0 - R * (0.7 + 1.1 * ease), capX = e.x + R * 0.12 * k, capS = R * (0.34 + 0.2 * ease);
  if (k > 0.08) {
    const sk = smoothstep(0.08, 0.3, k);
    for (let j = 0; j < 4; j++) {
      const tt = (j + 0.5) / 4, px = lerp(e.x, capX, tt) + (rnd(b, j + 400) - 0.5) * R * 0.22, py = lerp(y0 - R * 0.2, capY + capS * 0.3, tt);
      blastPuff(BLAST_SMOKE, vb + j * 3, px, py, R * (0.17 - 0.04 * tt) * (0.8 + 0.5 * rnd(b, j + 410)), sk * 0.92, tt < 0.5 && k < 0.6, (rnd(b, j + 420) - 0.5) * 2, 0.2 + 0.5 * k);
    }
  }
  if (k < 0.97) {
    const t = clamp((k - 0.04) * 1.05, 0, 1), a = 1 - smoothstep(0.86, 0.99, k);
    fireball(capX - capS * 0.5, capY + capS * 0.08, capS * 0.8, Math.min(1, t + 0.08), vb + 1, a, 1.3, 0.8, 1, 0.1);
    fireball(capX + capS * 0.52, capY + capS * 0.04, capS * 0.76, Math.min(1, t + 0.12), vb + 4, a, 1.3, 0.82, -1, -0.1);
    fireball(capX, capY - capS * 0.14, capS, t, vb + 2, a, 1.45, 0.86, 1, 0);
  }
}
