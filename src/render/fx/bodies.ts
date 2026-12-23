// A killed soldier tumbling and lying where he lands: ink-outlined, enemy kit and red helmet band, so
// he reads as the man who was just hit (and, lying still and fading, as harmless).
import type { Particle } from '../../types.js';
import { TAU, type FillBatch } from '../common.js';

const INK = '#14080A', UNIFORM = '#66663C', SKIN = '#D9A67E', HELMET = '#4A4A2C', BAND = '#C8323A';
/** Limbs as [from u, v, to u, v], v down, hips at (0, 2). */
const LIMBS = [[0, -2, -5, -5], [0, -2, 5, 0], [0, 2, -3.5, 7.5], [0, 2, 4.5, 6]] as const;

export function bodyInto(b: FillBatch, p: Particle, x: number, ground: number, life: number) {
  const y = ground - 4; // the particle rests on the sand; the figure's middle sits just above it
  const alpha = Math.min(1, life * 3), c = Math.cos(p.angle), s = Math.sin(p.angle);
  const px = (u: number, v: number) => x + u * c - v * s, py = (u: number, v: number) => y + u * s + v * c;
  const ink = b.path(INK, alpha, 'source-over', 4.6), kit = b.path(UNIFORM, alpha, 'source-over', 2.4);
  for (const [u0, v0, u1, v1] of LIMBS) {
    ink.moveTo(px(u0, v0), py(u0, v0)); ink.lineTo(px(u1, v1), py(u1, v1));
    kit.moveTo(px(u0, v0), py(u0, v0)); kit.lineTo(px(u1, v1), py(u1, v1));
  }
  const torsoInk = b.path(INK, alpha, 'source-over', 7.4), torso = b.path(UNIFORM, alpha, 'source-over', 5);
  for (const path of [torsoInk, torso]) { path.moveTo(px(0, -3), py(0, -3)); path.lineTo(px(0, 2), py(0, 2)); }
  b.circle(INK, alpha, px(0, -7), py(0, -7), 4.2);
  b.circle(SKIN, alpha, px(0, -6.6), py(0, -6.6), 2.6);
  const helmet = b.path(HELMET, alpha), hx = px(0, -7.8), hy = py(0, -7.8);
  helmet.moveTo(hx, hy); helmet.arc(hx, hy, 3.4, p.angle + Math.PI, p.angle + TAU);
  const band = b.path(BAND, alpha, 'source-over', 1.2);
  band.moveTo(px(-3.2, -7.8), py(-3.2, -7.8)); band.lineTo(px(3.2, -7.8), py(3.2, -7.8));
}
