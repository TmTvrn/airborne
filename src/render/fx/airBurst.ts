// An airframe torn apart in flight.
import { smoothstep } from '../../collision.js';
import { fireBallR } from '../common.js';
import { easeOut, rnd, type Blast } from './blast.js';
import { flameLick, tongueInto } from './licks.js';
import { bFire, bFront, bSmoke, blastLight, blastPuff, fireball } from './queues.js';
import { FLASH_FADE, FLASH_HOLD, flashStage, flashStrength, shockRing } from './stages.js';

const AIR_SMOKE = 'rgb(72,63,56)', STREAK_SMOKE = 'rgb(38,33,31)';

/**
 * Trailing black smoke streak: billows dragged back along the tear axis, growing and thinning as
 * they lag and curling up at the tail (fire-lit next to the burst).
 */
function smokeStreak(b: Blast, cx: number, cy: number, ax: number, ay: number, dir: number, th: number) {
  const { k } = b, R = b.e.radius, ease = easeOut(k), vb = Math.floor(b.seed * 89);
  if (k <= 0.05) return;
  const sk = smoothstep(0.05, 0.28, k) * (1 - 0.45 * smoothstep(0.72, 1, k));
  const Ls = R * (0.55 + 1.5 * ease) * (0.85 + 0.3 * rnd(b, 4)), n = b.detail ? 3 : 2;
  for (let j = 0; j < n; j++) {
    const tt = 0.3 + 0.7 * (j + 0.5) / n, w = R * (0.24 + 0.2 * tt) * (0.6 + 0.6 * k);
    const px = cx + ax * Ls * tt + (rnd(b, j + 40) - 0.5) * w * 0.3, py = cy + ay * Ls * tt - R * 0.3 * tt * tt * (0.4 + k);
    blastPuff(tt > 0.72 ? AIR_SMOKE : STREAK_SMOKE, vb + j * 2, px, py, w * (1 + 0.2 * rnd(b, j + 41)),
      sk * (1 - 0.35 * tt), tt < 0.5 && k < 0.6, th + (rnd(b, j + 42) - 0.5) * 1.4 + k * 1.2 * dir, 0.12 + 0.6 * k + 0.2 * tt);
  }
}
const FRAG_GRAVITY = 400;
/** Launch state of the fragment last set up by launch(). */
const frag = { x: 0, y: 0, vx: 0, vy: 0 };
function launch(b: Blast, i: number) {
  const ang = i === 2 ? Math.PI * (0.25 + 0.5 * rnd(b, i + 30)) : -Math.PI / 2 + (rnd(b, i + 30) - 0.5) * 2.7;
  const sp = b.e.radius * (2.4 + 2.6 * rnd(b, i + 33));
  frag.x = b.e.x; frag.y = b.e.y; frag.vx = Math.cos(ang) * sp; frag.vy = Math.sin(ang) * sp;
}
const fragX = (t: number) => frag.x + frag.vx * t;
const fragY = (t: number) => frag.y + frag.vy * t + 0.5 * FRAG_GRAVITY * t * t;
/** Burning fragments arcing out on ballistic paths, each trailing flame and a thin smoke line. */
function burningFragments(b: Blast) {
  const { k } = b, age = b.e.maxLife - b.e.life;
  const tq = age + 0.02, fade = 1 - smoothstep(0.75, 0.95, k);
  const trail = bSmoke.path('rgb(78,70,66)', 0.5 * fade, 'source-over', 2.4), tail = bSmoke.path('rgb(96,88,82)', 0.22 * fade, 'source-over', 3.2);
  for (let i = 0; i < 3; i++) {
    launch(b, i);
    const x = fragX(tq), y = fragY(tq), vx = frag.vx, vy = frag.vy + FRAG_GRAVITY * tq;
    const q1 = Math.max(0, tq - 0.035), q2 = Math.max(0, tq - 0.07), q3 = Math.max(0, tq - 0.11);
    const x1 = fragX(q1), y1 = fragY(q1), x2 = fragX(q2), y2 = fragY(q2), x3 = fragX(q3), y3 = fragY(q3);
    trail.moveTo(x, y); trail.quadraticCurveTo(x1, y1 - 1.5, x2, y2 - 3);
    tail.moveTo(x2, y2 - 3); tail.quadraticCurveTo((x2 + x3) / 2 + 2, (y2 + y3) / 2 - 6, x3, y3 - 9);
    flameLick(bFront, x, y, Math.atan2(-vy, -vx), (11 + 7 * rnd(b, i + 36)) * (1 - 0.4 * k), 6, (rnd(b, i + 37) - 0.5) * 4, 0.3 + 1.6 * k, fade);
  }
  const chunk = bFront.path('#1E1814', fade);
  for (let i = 0; i < 3; i++) {
    launch(b, i);
    const x = fragX(tq), y = fragY(tq);
    const sz = 1.8 + 1.2 * rnd(b, i + 38), rot = tq * (9 + 6 * rnd(b, i + 39)), c = Math.cos(rot) * sz, sn = Math.sin(rot) * sz;
    chunk.moveTo(x + c, y + sn); chunk.lineTo(x - sn * 0.7, y + c * 0.7); chunk.lineTo(x - c, y - sn); chunk.lineTo(x + sn * 0.5, y - c * 0.5); chunk.closePath();
  }
}
/**
 * Airframe torn apart in flight. Enemy aircraft fly in from the right, so the burst is torn back to
 * the right of the kill (mostly): a ragged flipbook fireball stretched and turned along that axis, a
 * cooler second ball dragged back behind it, flame tongues licking back, a rolling black smoke
 * streak, burning fragments on ballistic arcs.
 */
export function airBurst(b: Blast) {
  const { e, k, detail } = b, R = e.radius, age = e.maxLife - e.life, ease = easeOut(k), vb = Math.floor(b.seed * 89);
  const dir = rnd(b, 1) < 0.8 ? 1 : -1, th = (rnd(b, 2) - 0.62) * 0.55;
  const ax = Math.cos(th) * dir, ay = Math.sin(th);
  const rate = 0.95 + 0.3 * rnd(b, 16), t = Math.min(1, k * rate), fa = 1 - smoothstep(0.9, 1, k);
  const s = R * (0.74 + 0.26 * rnd(b, 3)), F = s * fireBallR(t);
  const cx = e.x + ax * R * 0.2 * ease, cy = e.y + ay * R * 0.2 * ease - k * R * 0.12;
  smokeStreak(b, cx, cy, ax, ay, dir, th);
  // Flame tongues licking back along the tear (behind the fireball).
  if (detail && fa > 0.05 && k > 0.02 && k < 0.7) {
    const lk = (0.45 + 0.55 * ease) * (1 - smoothstep(0.4, 0.7, k));
    for (let i = 0; i < 3; i++) {
      const ang = Math.atan2(ay, ax) + (i - 1) * 0.55 + (rnd(b, i + 10) - 0.5) * 0.3, o = F * 0.55;
      flameLick(bFire, cx + Math.cos(ang) * o, cy + Math.sin(ang) * o, ang, R * (0.6 + 0.4 * rnd(b, i + 12)) * lk, F * 0.36, (rnd(b, i + 14) - 0.5) * F * 0.8, t * 2.6, fa);
    }
  }
  // The burst torn in two: a cooler ball dragged back along the tear, then the ragged main ball.
  if (fa > 0.03) {
    if (k > 0.03) {
      const d = R * 0.6 * (0.4 + 0.6 * ease);
      fireball(cx + ax * d, cy + ay * d - R * 0.08 * k, s * 0.6, Math.min(1, t * 1.12 + 0.1), vb + 1, fa, 1.18, 0.9, -dir, th);
    }
    fireball(cx, cy, s, t, vb, fa, 1.2, 0.9, dir, th * 0.8);
  }
  blastLight(cx, cy, R, k, 0.5, 0.42);
  if (detail && k < 0.95) burningFragments(b);
  shockRing(b, e.x, e.y, k, false, 0.85, 0.32);
  flashStage(b, e.x, e.y, Math.min(40, R * 0.7), 4, false);
  // A white tear streak along the axis in the flash frames.
  if (detail && age < FLASH_HOLD + FLASH_FADE) {
    const f = flashStrength(age), L = R * 0.9;
    tongueInto(bFront.path('#FFF8E4', f * 0.85, 'lighter'), e.x - ax * L * 0.3, e.y - ay * L * 0.3, Math.atan2(ay, ax), L, 6, 0);
  }
}
