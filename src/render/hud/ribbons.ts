// Service ribbons in each of their states.
import { clamp } from '../../collision.js';
import { COLORS } from '../../config.js';
import { TAU, UI, rr } from './theme.js';

/** Woven stripe layout for a ribbon bar, symmetric like a real service ribbon: [edge | pin | field
 *  with a centre pin | pin | edge], built from each ribbon's three colours (edge, field, pin). */
export const RIBBON_BANDS: ReadonlyArray<readonly [number, number, 0 | 1 | 2]> = [
  [0, 0.17, 0], [0.17, 0.26, 2], [0.26, 0.45, 1], [0.45, 0.55, 2], [0.55, 0.74, 1], [0.74, 0.83, 2], [0.83, 1, 0]
];

/** A service ribbon on its brass mounting bar: woven stripes, a satin sheen and a small metal clasp at
 *  the centre. Used on the title rack, the victory banner and anywhere a ribbon is awarded. */
export function medalRibbon(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stripes: readonly [string, string, string]) {
  ctx.save();
  // contact shadow + brass mount, 1.5 px proud of the fabric
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x - 1, y, w + 3, h + 3, 2); ctx.fill();
  const mount = ctx.createLinearGradient(0, y - 1.5, 0, y + h + 1.5);
  mount.addColorStop(0, UI.brassHi); mount.addColorStop(0.5, UI.brass); mount.addColorStop(1, UI.brassLo);
  ctx.fillStyle = mount; rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, 2); ctx.fill();
  ctx.fillStyle = UI.edge; ctx.fillRect(x - 0.5, y - 0.5, w + 1, h + 1);
  // fabric
  for (const [a, b, c] of RIBBON_BANDS) {
    const x0 = Math.round((x + w * a) * 2) / 2, x1 = Math.round((x + w * b) * 2) / 2;
    ctx.fillStyle = stripes[c]; ctx.fillRect(x0, y, x1 - x0, h);
  }
  // weave: faint vertical threads, then a satin sheen on the top third and shade along the bottom
  ctx.fillStyle = 'rgba(0,0,0,0.09)';
  for (let tx = x + 1; tx < x + w; tx += 2) ctx.fillRect(tx, y, 0.6, h);
  const sheen = ctx.createLinearGradient(0, y, 0, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.34)'); sheen.addColorStop(0.32, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.62, 'rgba(0,0,0,0)'); sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = sheen; ctx.fillRect(x, y, w, h);
  // metal clasp: a small brass bar across the centre pin, standing just proud of the ribbon
  const cw = Math.max(4, Math.round(w * 0.13)), cx = x + w / 2 - cw / 2, cy = y - 1.5, ch = h + 3;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, cx + 0.6, cy + 0.9, cw, ch, 1.2); ctx.fill();
  const clasp = ctx.createLinearGradient(cx, 0, cx + cw, 0);
  clasp.addColorStop(0, UI.brassLo); clasp.addColorStop(0.35, '#FFF0C8'); clasp.addColorStop(0.7, UI.brass); clasp.addColorStop(1, UI.brassLo);
  ctx.fillStyle = clasp; rr(ctx, cx, cy, cw, ch, 1.2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,18,8,0.75)'; ctx.lineWidth = 0.8; rr(ctx, cx + 0.4, cy + 0.4, cw - 0.8, ch - 0.8, 1); ctx.stroke();
  ctx.fillStyle = 'rgba(60,36,14,0.7)'; ctx.fillRect(cx + 1, y + h / 2 - 0.4, cw - 2, 0.8);
  ctx.restore();
}

/** A small padlock glyph (shackle + body with a keyhole), centred on (cx, cy). */
function lockGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  ctx.save();
  const bw = 6.4 * s, bh = 4.8 * s, by = cy - bh / 2 + 1.4 * s;
  ctx.strokeStyle = color; ctx.lineWidth = 1.3 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 2 * s, by + 0.2); ctx.lineTo(cx - 2 * s, by - 1.4 * s); ctx.arc(cx, by - 1.4 * s, 2 * s, Math.PI, 0); ctx.lineTo(cx + 2 * s, by + 0.2); ctx.stroke();
  ctx.fillStyle = color; rr(ctx, cx - bw / 2, by, bw, bh, 1 * s); ctx.fill();
  ctx.fillStyle = 'rgba(10,6,4,0.85)';
  ctx.beginPath(); ctx.arc(cx, by + bh * 0.42, 0.75 * s, 0, TAU); ctx.fill();
  ctx.fillRect(cx - 0.35 * s, by + bh * 0.42, 0.7 * s, bh * 0.36);
  ctx.restore();
}

/** A ribbon not yet earned: its outline pressed into the plate (dark upper lip, lit lower lip, the edge
 *  bands' seams) on a faintly lit brass floor, with a padlock stamped where the clasp would sit. Reads as
 *  an empty medal slot waiting for its ribbon, never as a missing asset. */
export function lockedRibbon(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, padlock = true) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x - 1, y - 1, w + 2, h + 2, 2); ctx.fill();
  const floor = ctx.createLinearGradient(0, y, 0, y + h);
  floor.addColorStop(0, 'rgba(235,203,139,0.1)'); floor.addColorStop(1, 'rgba(235,203,139,0.27)');
  ctx.fillStyle = floor; ctx.fillRect(x, y, w, h);
  // seams where the edge bands would meet the field
  for (const a of [0.17, 0.83]) {
    const sx = Math.round((x + w * a) * 2) / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(sx, y + 1, 0.8, h - 1.5);
    ctx.fillStyle = 'rgba(255,232,190,0.16)'; ctx.fillRect(sx + 0.8, y + 1, 0.6, h - 1.5);
  }
  // embossed lips: shadow along the top and left, light along the bottom and right
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.beginPath(); ctx.moveTo(x + 0.5, y + h - 0.5); ctx.lineTo(x + 0.5, y + 0.5); ctx.lineTo(x + w - 0.5, y + 0.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,232,190,0.38)';
  ctx.beginPath(); ctx.moveTo(x + 1, y + h + 0.5); ctx.lineTo(x + w + 0.5, y + h + 0.5); ctx.lineTo(x + w + 0.5, y + 1); ctx.stroke();
  // padlock where the clasp would sit, with a crisp cast shadow
  if (padlock) {
    const s = Math.min(1.15, h / 10.5);
    lockGlyph(ctx, x + w / 2 + 0.6, y + h / 2 + 0.8, s, 'rgba(0,0,0,0.7)');
    lockGlyph(ctx, x + w / 2, y + h / 2, s, 'rgba(232,204,150,0.95)');
  }
  ctx.restore();
}

/** A citation forfeited this run: the slot's ribbon scorched to a dark char, struck through in red. */
export function forfeitRibbon(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 1, y - 1, w + 2, h + 2, 2); ctx.fill();
  ctx.fillStyle = '#2E241D'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,120,80,0.12)';
  for (const a of [0.17, 0.45, 0.55, 0.83]) ctx.fillRect(Math.round((x + w * a) * 2) / 2, y + 1, 0.8, h - 2);
  ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 2, y + h - 1.5); ctx.lineTo(x + w - 2, y + 1.5); ctx.stroke();
  ctx.restore();
}

/** A provisional ribbon: an empty slot with its stripes ghosted in (dimmed, up to `p` of its width) and a
 *  dashed outline, so it reads as pencilled in, not yet pinned. */
export function provisionalRibbon(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stripes: readonly [string, string, string], p: number, line: string) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 1, y - 1, w + 2, h + 2, 2); ctx.fill();
  ctx.fillStyle = 'rgba(235,203,139,0.08)'; ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w * clamp(p, 0, 1), h); ctx.clip();
  ctx.globalAlpha *= 0.42;
  for (const [a, b, c] of RIBBON_BANDS) {
    const x0 = Math.round((x + w * a) * 2) / 2, x1 = Math.round((x + w * b) * 2) / 2;
    ctx.fillStyle = stripes[c]; ctx.fillRect(x0, y, x1 - x0, h);
  }
  ctx.restore();
  ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.setLineDash([2.5, 1.5]);
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  ctx.restore();
}

/** Earned: a small enamel check badge pinned on the ribbon's corner. */
export function checkBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r = 4.4) {
  ctx.fillStyle = UI.edge; ctx.beginPath(); ctx.arc(cx, cy, r + 1.2, 0, TAU); ctx.fill();
  ctx.fillStyle = COLORS.relief; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = UI.ink; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy + 0.1); ctx.lineTo(cx - r * 0.12, cy + r * 0.42); ctx.lineTo(cx + r * 0.52, cy - r * 0.4); ctx.stroke();
  ctx.lineCap = 'butt';
}
