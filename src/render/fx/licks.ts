// Vector flame tongues: pointed licks queued into fill batches.
import { clamp } from '../../collision.js';
import type { FillBatch } from '../common.js';

/** Rim / body / bright heart / hottest colours per cooling stage. */
const LICK_FILL: ReadonlyArray<readonly [string, string, string, string]> = [
  ['#F2661E', '#FF9A2C', '#FFD456', '#FFFBE6'], ['#C8401A', '#F27422', '#FFA834', '#FFE07A'], ['#8E2A16', '#C2461C', '#E86A22', '#FFA03A']
];

/** Curved, tapering flame tongue (base width w at x,y; tip len along ang, an S-bend of size curl). */
export function tongueInto(p: Path2D, x: number, y: number, ang: number, len: number, w: number, curl: number) {
  const bx = Math.cos(ang), by = Math.sin(ang), nx = -by, ny = bx, hw = w * 0.5;
  // spine: bends one way low down and the other near the tip
  const m1x = x + bx * len * 0.38 + nx * curl * 0.6, m1y = y + by * len * 0.38 + ny * curl * 0.6;
  const m2x = x + bx * len * 0.72 - nx * curl * 0.4, m2y = y + by * len * 0.72 - ny * curl * 0.4;
  const tx = x + bx * len + nx * curl * 0.3, ty = y + by * len + ny * curl * 0.3;
  p.moveTo(x + nx * hw, y + ny * hw);
  p.quadraticCurveTo(m1x + nx * hw * 1.05, m1y + ny * hw * 1.05, (m1x + m2x) / 2 + nx * hw * 0.62, (m1y + m2y) / 2 + ny * hw * 0.62);
  p.quadraticCurveTo(m2x + nx * hw * 0.3, m2y + ny * hw * 0.3, tx, ty);
  p.quadraticCurveTo(m2x - nx * hw * 0.38, m2y - ny * hw * 0.38, (m1x + m2x) / 2 - nx * hw * 0.62, (m1y + m2y) / 2 - ny * hw * 0.62);
  p.quadraticCurveTo(m1x - nx * hw * 1.05, m1y - ny * hw * 1.05, x - nx * hw, y - ny * hw);
  p.quadraticCurveTo(x - bx * hw * 0.8, y - by * hw * 0.8, x + nx * hw, y + ny * hw);
  p.closePath();
}
/** A flame lick in heat bands (deep rim, body, bright heart while it is young). */
export function flameLick(b: FillBatch, x: number, y: number, ang: number, len: number, w: number, curl: number, heat: number, alpha: number) {
  if (alpha <= 0.04 || len < 2) return;
  const st = clamp(Math.floor(heat), 0, 2), cols = LICK_FILL[st]!, al = Math.min(1, alpha);
  tongueInto(b.path(cols[0], al * 0.9), x, y, ang, len, w, curl);
  tongueInto(b.path(cols[2], al), x, y, ang, len * 0.68, w * 0.56, curl * 0.7);
  if (len > 14 && st < 2) tongueInto(b.path(cols[3], al), x, y, ang, len * 0.34, w * 0.26, curl * 0.35);
}
