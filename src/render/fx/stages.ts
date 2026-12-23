// Stages shared by the blast families: white flash, shock ring, dirt fan, smoke column and dust skirt.
import { smoothstep } from '../../collision.js';
import { TAU, reducedMotion } from '../common.js';
import { easeOut, rnd, type Blast } from './blast.js';
import { bBack, bDirt, bFront, blastPuff, flash } from './queues.js';

export const BLAST_SMOKE = 'rgb(50,43,38)', DUST_TONE = 'rgb(208,172,124)';
const BLAST_SMOKE_TOP = 'rgb(100,90,80)';
const DIRT = 'rgb(104,70,42)', DIRT_LIT = 'rgb(192,142,86)';

/** White-flash stage: held at full strength for FLASH_HOLD s, then gone in FLASH_FADE s (about three frames). */
export const FLASH_HOLD = 0.03, FLASH_FADE = 0.035;
/** 1 while the flash is held, falling to 0 over its fade. */
export const flashStrength = (age: number) => age < FLASH_HOLD ? 1 : 1 - (age - FLASH_HOLD) / FLASH_FADE;
/**
 * White-flash stage: an additive starburst no bigger than the victim (<= ~44 px radius), soft
 * edged and gone in about three frames, plus a few thin streaks; never an opaque disc.
 */
export function flashStage(b: Blast, x: number, y: number, fr: number, streaks: number, upward: boolean) {
  const { e, detail } = b, age = e.maxLife - e.life;
  if (age >= FLASH_HOLD + FLASH_FADE) return;
  const f = flashStrength(age) * (reducedMotion?.matches ? 0.45 : 1);
  const r = fr * (0.85 + 0.3 * Math.min(1, age / FLASH_HOLD)) * (detail ? 1 : 0.8);
  flash(x, y, r, f, rnd(b, 150) * TAU);
  if (!detail || streaks <= 0) return;
  const p = bFront.path('#FFF6DC', f * 0.75, 'lighter');
  for (let i = 0; i < streaks; i++) {
    const ang = upward ? -Math.PI * (0.06 + 0.88 * rnd(b, i + 60)) : rnd(b, i + 60) * TAU;
    const r0 = r * 0.35, r1 = r * (1.1 + 0.55 * rnd(b, i + 70)), w = 0.8 + 0.9 * rnd(b, i + 80);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    p.moveTo(x + ca * r0 - sa * w, y + sa * r0 + ca * w); p.lineTo(x + ca * r1, y + sa * r1); p.lineTo(x + ca * r0 + sa * w, y + sa * r0 - ca * w); p.closePath();
  }
}
/** Shock ring: a flat dust ring racing out along the ground, or a broken warm pressure ring in the air. */
export function shockRing(b: Blast, x: number, y: number, k: number, grounded: boolean, reach: number, until: number, weight = 1) {
  if (k >= until) return;
  const { e } = b;
  const kk = k / until, f = (1 - kk) * weight, lw = Math.round((1 + 2 * f) * 2) / 2, R = e.radius;
  if (grounded) {
    // (Capped: a huge blast's ring stays a local shockwave, never a thin ellipse across half the field.)
    const rx = Math.min(150, R * (0.5 + kk * reach)), ry = rx * 0.18;
    let p = bBack.path('rgb(60,30,14)', 0.36 * f, 'source-over', lw + 2); p.moveTo(x + rx, y + 1); p.ellipse(x, y + 1, rx, ry, 0, 0, TAU);
    p = bBack.path('rgb(255,236,204)', 0.8 * f, 'source-over', lw); p.moveTo(x + rx, y); p.ellipse(x, y, rx, ry, 0, 0, TAU);
  } else {
    // Three arcs, never a closed bubble outline.
    const rr = R * (0.4 + kk * reach), p = bBack.path('rgb(255,214,160)', 0.55 * f, 'source-over', Math.max(1, lw - 0.5));
    const a0 = rnd(b, 140) * TAU;
    for (let i = 0; i < 3; i++) {
      const s0 = a0 + i * (TAU / 3), s1 = s0 + TAU / 3 * (0.45 + 0.25 * rnd(b, i + 141));
      p.moveTo(x + Math.cos(s0) * rr, y + Math.sin(s0) * rr); p.arc(x, y, rr, s0, s1);
    }
  }
}
/**
 * Dirt and sand thrown out of a ground impact: a fan of tapering earth jets (narrow at the crater,
 * widening into a clumpy head) that shoot up and outward, droop under gravity and thin out.
 */
export function dirtFan(b: Blast, x: number, y: number, n: number, spread: number, lenK: number) {
  const { k } = b;
  if (k > 0.86) return;
  const R = b.e.radius, ek = 1 - (1 - Math.min(1, k / 0.3)) ** 2, al = 0.85 * (1 - smoothstep(0.38, 0.86, k));
  const body = bDirt.path(DIRT, al * 0.92), lit = bDirt.path(DIRT_LIT, al * 0.75), clod = bDirt.path(DIRT, al);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * spread * 2 + (rnd(b, i + 200) - 0.5) * 0.3;
    const L = R * lenK * (0.55 + 0.65 * rnd(b, i + 210)) * ek, ca = Math.cos(a), sa = Math.sin(a);
    if (L < 3) continue;
    const w = R * (0.045 + 0.035 * rnd(b, i + 220)) * (1 + 0.8 * k), drop = R * 1.5 * k * k;
    const tx = x + ca * L, ty = y + sa * L + drop, mx = x + ca * L * 0.55, my = y + sa * L * 0.55 + drop * 0.3;
    const nx = -sa, ny = ca;
    // a tapering jet of earth, widest just short of its head, thinning to a frayed tip
    body.moveTo(x + nx * w * 0.3, y + ny * w * 0.3);
    body.quadraticCurveTo(mx + nx * w, my + ny * w, tx + nx * w * 0.5, ty + ny * w * 0.5);
    body.lineTo(tx + ca * w * 1.6, ty + sa * w * 1.6);
    body.lineTo(tx - nx * w * 0.5, ty - ny * w * 0.5);
    body.quadraticCurveTo(mx - nx * w, my - ny * w, x - nx * w * 0.3, y - ny * w * 0.3);
    body.closePath();
    const side = ca > 0 ? -1 : 1;
    lit.moveTo(x, y); lit.quadraticCurveTo(mx + side * nx * w * 0.75, my + side * ny * w * 0.75, tx + ca * w, ty + sa * w);
    lit.quadraticCurveTo(mx + side * nx * w * 0.2, my + side * ny * w * 0.2, x, y); lit.closePath();
    // a few small clods flung off the head
    for (let q = 0; q < 2; q++) {
      const d = L * (1.05 + 0.15 * q) + w * 2, cr = w * (0.55 + 0.35 * rnd(b, i * 3 + q + 240));
      const qx = x + Math.cos(a + (q - 0.5) * 0.18) * d, qy = y + Math.sin(a + (q - 0.5) * 0.18) * d + drop * 1.15;
      clod.moveTo(qx + cr, qy); clod.arc(qx, qy, cr, 0, TAU);
    }
  }
}
/**
 * Black smoke boiling up from (x, y0): volumetric flipbook puffs that swell, roll (each turns as it
 * climbs) and drift downwind, dense low and thinning up top, further along their flipbook the
 * higher they sit (dense billow -> wisps). Fire-lit from below while the blast is young.
 */
export function smokeColumn(b: Blast, x: number, y0: number, n: number, tall: number, width: number) {
  const { e, k } = b, R = e.radius, age = e.maxLife - e.life, ease = easeOut(k), vb = Math.floor(b.seed * 97), dir = rnd(b, 70) < 0.5 ? -1 : 1;
  const smokeK = smoothstep(0.06, 0.34, k), fade = 1 - smoothstep(0.72, 1, k) * 0.5;
  for (let j = 0; j < n; j++) {
    const hj = n > 1 ? j / (n - 1) : 0;
    const rise = R * (0.25 + hj * tall) * (0.3 + 0.7 * ease) + age * 34 * hj;
    const r = R * width * (0.28 + 0.18 * hj) * (0.55 + 0.75 * k) * (j % 3 === 1 ? 0.8 : 1.08);
    const low = 0.5 + 0.5 * smoothstep(12, 70, rise); // thin near the ground, thick once it has risen
    blastPuff(hj > 0.6 ? BLAST_SMOKE_TOP : BLAST_SMOKE, vb + j, x + (rnd(b, j) - 0.5) * R * 0.45 + k * R * 0.4 * hj, y0 - rise, r,
      smokeK * fade * (0.98 - 0.3 * hj) * low, k < 0.55 && hj < 0.5, (rnd(b, j + 50) - 0.5) * 1.6 + k * 1.3 * dir, 0.08 + 0.55 * k + 0.25 * hj);
  }
}
/** Rolling dust skirt low along the sand (thin, so it never buries the ground band). */
export function dustSkirt(b: Blast, x: number, y: number, reach: number, n = 4) {
  const { k } = b;
  if (k >= 0.95) return;
  const R = b.e.radius, ease = easeOut(k), vb = Math.floor(b.seed * 97);
  for (let j = 0; j < n; j++) {
    const side = j % 2 ? 1 : -1, tier = j >> 1;
    const d = R * (0.3 + (0.35 + 0.65 * tier / 2) * ease * reach) * (0.85 + 0.3 * rnd(b, j + 30));
    const r = R * (0.2 + 0.24 * k) * (0.8 + 0.4 * rnd(b, j + 40)) * (1 - tier * 0.15);
    blastPuff(DUST_TONE, vb + j + 11, x + side * d, y - r * 0.45, r, (1 - k) * 0.5);
  }
}
