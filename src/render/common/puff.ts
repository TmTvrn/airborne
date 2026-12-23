// Soft vector smoke puff, queued into a fill batch: for puffs too small for the flipbook to matter,
// and for plumes drawn as part of a larger batched shape.
import { lerp } from '../../collision.js';
import { TAU, hash01 } from './base.js';
import { toneColors, toneOf } from './color.js';
import type { FillBatch } from './batch.js';

const PUFF_LOBES: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[-0.34, 0.12, 0.5], [0.22, 0.08, 0.56], [-0.02, -0.3, 0.46], [0.46, -0.18, 0.32]],
  [[-0.4, 0.02, 0.42], [0.08, 0.14, 0.58], [0.3, -0.26, 0.44], [-0.18, -0.32, 0.34]],
  [[-0.26, -0.06, 0.52], [0.3, 0.1, 0.48], [0.14, -0.34, 0.38], [-0.5, 0.2, 0.3]],
  [[0.02, 0.06, 0.6], [-0.42, -0.1, 0.36], [0.4, -0.06, 0.4], [-0.06, -0.38, 0.34]]
];
/**
 * Two nested, offset lumpy lobe clusters (a faint wide skirt, a denser body pulled toward the lit
 * top) over a darker underside, so a crowd of them reads as billows rather than stacked discs.
 * Puffs sharing a batch merge into one billow. `_soft` is accepted for call-site compatibility.
 */
export function puffInto(b: FillBatch, color: string, x: number, y: number, r: number, alpha: number, seed: number, fireLit = false, density = 1, _soft = false) {
  if (alpha <= 0.05 || r < 0.6) return;
  // Opacity snaps to sixths so a busy frame's puffs share a handful of union fills per tone.
  const t = toneOf(color), tc = toneColors(t), al = Math.max(1 / 6, Math.min(1, Math.round(alpha * 6) / 6));
  if (r < 6) { b.circle(tc.body, al * 0.55, x, y, r * 0.9); return; }
  const dense = (t < 4 ? 1.2 : 1) * density;
  const lay = PUFF_LOBES[Math.floor(hash01(seed * 0.37) * 4)]!, flip = hash01(seed * 1.91) < 0.5 ? -1 : 1, sq = 0.84 + 0.2 * hash01(seed * 2.7);
  const skirt = b.path(tc.body, Math.min(1, al * 0.3 * dense)), body = b.path(tc.body, Math.min(1, al * 0.42 * dense));
  const top = b.path(fireLit ? tc.fire : tc.lit, al * (fireLit ? 0.4 : 0.22)), under = b.path(tc.core, Math.min(1, al * 0.3 * dense));
  for (let i = 0; i < 4; i++) {
    const [ox, oy, rr] = lay[i]!, lx = x + ox * r * flip, ly = y + oy * r * sq;
    let lr = rr * r * 1.12; skirt.moveTo(lx + lr, ly); skirt.arc(lx, ly, lr, 0, TAU);
    // the body lobes are smaller and pulled up and inward: the lumps, not a disc
    const bx = lerp(lx, x, 0.25), by = lerp(ly, y, 0.25) - r * 0.06; lr = rr * r * 0.72;
    body.moveTo(bx + lr, by); body.arc(bx, by, lr, 0, TAU);
    if (oy < -0.1) { const cx = bx + lr * 0.25, cy = by - lr * 0.4, cr = lr * 0.42; top.moveTo(cx + cr, cy); top.arc(cx, cy, cr, 0, TAU); }
  }
  under.moveTo(x + r * 0.6, y + r * 0.3); under.ellipse(x - r * 0.05 * flip, y + r * 0.3, r * 0.6, r * 0.24, 0, 0, Math.PI);
}
