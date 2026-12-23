// A trooper or small hit: a quick flipbook pop, plus dust on the ground or a dark puff in the air.
import { groundAt } from '../../config.js';
import { smoothstep } from '../../collision.js';
import { TAU, fireBallR } from '../common.js';
import { baseOf, easeOut, rnd, type Blast } from './blast.js';
import { bFront, blastPuff, fireball } from './queues.js';
import { DUST_TONE, dirtFan, flashStage, shockRing } from './stages.js';

const AIR_SMOKE = 'rgb(72,63,56)';

/** Dust burst: low tan puffs kicked sideways and up, a short spray of grit. */
function groundPop(b: Blast, y0: number) {
  const { e, k, detail } = b, R = e.radius, ease = easeOut(k), vb = Math.floor(b.seed * 89);
  const n = detail ? 5 : 3;
  for (let j = 0; j < n; j++) {
    const a = -Math.PI * (0.08 + 0.84 * (j + 0.5) / n) + (rnd(b, j + 20) - 0.5) * 0.3;
    const d = R * (0.18 + 0.55 * ease) * (0.8 + 0.4 * rnd(b, j + 21));
    const r = R * (0.14 + 0.2 * k) * (0.8 + 0.4 * rnd(b, j + 22));
    blastPuff(DUST_TONE, vb + j, e.x + Math.cos(a) * d * 1.3, y0 + Math.sin(a) * d * 0.7 - r * 0.3, r, (1 - k) * 0.75);
  }
  if (detail) dirtFan(b, e.x, y0, 4, 0.95, 0.62);
  shockRing(b, e.x, y0, k, true, 1.1, 0.4, 0.75);
}
/** A dark flak-like puff and a few glints. */
function airPop(b: Blast) {
  const { e, k } = b, R = e.radius, vb = Math.floor(b.seed * 89);
  const sk = smoothstep(0.08, 0.35, k), fade = 1 - smoothstep(0.6, 1, k);
  blastPuff(AIR_SMOKE, vb + 3, e.x, e.y - k * R * 0.2, R * (0.22 + 0.2 * k), sk * fade * 0.8, k < 0.5);
  if (!b.detail || k >= 0.4) return;
  const f = 1 - k / 0.4, p = bFront.path('#FFF2C0', f * 0.85, 'lighter', 1.1);
  for (let i = 0; i < 5; i++) {
    const ang = rnd(b, i + 80) * TAU, r0 = R * (0.3 + k * 1.3), r1 = r0 + R * (0.08 + 0.1 * rnd(b, i + 90)) * f;
    p.moveTo(e.x + Math.cos(ang) * r0, e.y + Math.sin(ang) * r0); p.lineTo(e.x + Math.cos(ang) * r1, e.y + Math.sin(ang) * r1);
  }
}

/** Trooper or small hit: a quick flipbook pop and a dust burst on the ground, a dark flak-like puff in the air. */
export function popBlast(b: Blast) {
  const { e, k } = b, R = e.radius, vb = Math.floor(b.seed * 89);
  const grounded = e.kind !== 'air' && groundAt(e.x) - e.y < 44, y0 = grounded ? baseOf(e) : e.y;
  const fa = 1 - smoothstep(0.55, 0.85, k), t = Math.min(1, k * 1.45), s = R * 0.46 * (0.9 + 0.2 * rnd(b, 5));
  if (fa > 0.04) {
    const fy = grounded ? y0 - s * fireBallR(t) * 0.8 - R * 0.15 * k : e.y;
    fireball(e.x, fy, s, t, vb + 1, fa, 1.06, grounded ? 0.96 : 0.88, rnd(b, 6) < 0.5 ? -1 : 1, (rnd(b, 7) - 0.5) * 0.6);
  }
  if (grounded) groundPop(b, y0);
  else airPop(b);
  flashStage(b, e.x, grounded ? y0 - R * 0.2 : e.y, Math.min(26, R * 0.46), grounded ? 3 : 2, grounded);
}
