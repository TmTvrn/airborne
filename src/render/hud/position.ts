// Console: the three sandbag slots that are the player's health.
import { clamp } from '../../collision.js';
import { COLORS } from '../../config.js';
import type { Game } from '../../game.js';
import { CHIP } from './armament.js';
import { infoTab, panelAlert } from './panels.js';
import { MIN_TEXT, TAU, UI, blink, rr, text } from './theme.js';

function sandbag(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, rot = 0) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); if (rot) ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, -w / 2, -h / 2 + 1, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fill; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,245,220,0.28)'; rr(ctx, -w / 2 + 1.5, -h / 2 + 0.8, w - 3, h * 0.34, h * 0.2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.55)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(0, -h / 2 + 1); ctx.lineTo(0, h / 2 - 1); ctx.stroke();
  ctx.restore();
}

export function positionModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  const crit = g.integrity === 1 && g.status === 'active';
  const hitFlash = clamp(g.damageVignette, 0, 1);
  panelAlert(ctx, x, y, w, h, crit ? 0.4 + 0.6 * blink(6) : hitFlash * 0.9, 'POSITION');
  ctx.textBaseline = 'middle';
  let status = 'INTACT', sc: string = COLORS.relief, fill: string | null = null;
  if (g.status === 'relief') status = g.integrity >= 3 ? 'INTACT' : 'HELD';
  else if (g.status === 'lost' || g.integrity <= 0) { status = 'OVERRUN'; sc = COLORS.critical; fill = COLORS.critical; }
  else if (g.integrity === 1) { status = 'CRITICAL'; sc = COLORS.critical; fill = blink(6) > 0.5 ? COLORS.critical : null; }
  else if (g.integrity === 2) { status = 'DAMAGED'; sc = COLORS.warning; }
  infoTab(ctx, x + w - 9, y, [[status, sc]], fill);

  const slots = 3, gap = 5, sw = (w - 16 - gap * (slots - 1)) / slots, sh = CHIP.h, sy = y + CHIP.y;
  for (let i = 0; i < slots; i++) {
    const sx = x + 8 + i * (sw + gap), up = i < g.integrity;
    ctx.fillStyle = up ? UI.well : 'rgba(70,10,22,0.55)'; rr(ctx, sx, sy, sw, sh, 4); ctx.fill();
    ctx.strokeStyle = up ? (crit ? `rgba(255,61,110,${0.35 + 0.5 * blink(6)})` : 'rgba(255,236,205,0.13)') : 'rgba(255,61,110,0.55)';
    ctx.lineWidth = 1; rr(ctx, sx + 0.5, sy + 0.5, sw - 1, sh - 1, 3.5); ctx.stroke();
    const bw = 10, bh = 7, cx = sx + sw / 2, base = sy + sh - 9;
    if (up) {
      // three-row sandbag emplacement
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, base + bh / 2 + 1.5, 16, 2.5, 0, 0, TAU); ctx.fill();
      for (let c = 0; c < 3; c++) sandbag(ctx, cx - 1.5 * bw - 1 + c * (bw + 1), base - bh / 2, bw, bh, c === 1 ? UI.bag : '#D0AE6E');
      for (let c = 0; c < 2; c++) sandbag(ctx, cx - bw - 0.5 + c * (bw + 1), base - bh * 1.5 - 0.5, bw, bh, UI.bag);
      sandbag(ctx, cx - bw / 2, base - bh * 2.5 - 1, bw, bh, '#E3C487');
    } else {
      // blown emplacement: scorched crater, charred bags slumped and scattered, a red strike-through
      text(ctx, 'LOST', cx, sy + 8, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: COLORS.critical, align: 'center' });
      ctx.fillStyle = 'rgba(12,4,3,0.75)'; ctx.beginPath(); ctx.ellipse(cx, base + 2, sw * 0.42, 4, 0, 0, TAU); ctx.fill();
      sandbag(ctx, cx - 14, base - 2, bw, bh - 1.5, UI.charred, -0.28);
      sandbag(ctx, cx - 3, base, bw, bh - 2, '#5B4734', 0.1);
      sandbag(ctx, cx + 5, base - 4, bw - 1.5, bh - 2, UI.charred, 0.7);
      ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx + 7, sy + 15); ctx.lineTo(sx + sw - 7, sy + sh - 6); ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
}
