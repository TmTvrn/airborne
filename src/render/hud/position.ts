// Console: the three sandbag slots that are the player's health.
import { clamp } from '../../collision.js';
import { COLORS } from '../../config.js';
import type { Game } from '../../game.js';
import { CHIP } from './armament.js';
import { cachedLayer } from './layer-cache.js';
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

const SLOTS = 3, GAP = 5, BAG_W = 10, BAG_H = 7;
const QUIET_EDGE = 'rgba(255,236,205,0.13)';

/** A standing three-row emplacement. */
function emplacement(ctx: CanvasRenderingContext2D, cx: number, base: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, base + BAG_H / 2 + 1.5, 16, 2.5, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 3; i++) sandbag(ctx, cx - 1.5 * BAG_W - 1 + i * (BAG_W + 1), base - BAG_H / 2, BAG_W, BAG_H, i === 1 ? UI.bag : '#D0AE6E');
  for (let i = 0; i < 2; i++) sandbag(ctx, cx - BAG_W - 0.5 + i * (BAG_W + 1), base - BAG_H * 1.5 - 0.5, BAG_W, BAG_H, UI.bag);
  sandbag(ctx, cx - BAG_W / 2, base - BAG_H * 2.5 - 1, BAG_W, BAG_H, '#E3C487');
}

/** A blown one: scorched crater, charred bags slumped and scattered, a red strike-through. */
function crater(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const cx = x + w / 2, base = y + h - 9;
  text(ctx, 'LOST', cx, y + 8, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: COLORS.critical, align: 'center' });
  ctx.fillStyle = 'rgba(12,4,3,0.75)'; ctx.beginPath(); ctx.ellipse(cx, base + 2, w * 0.42, 4, 0, 0, TAU); ctx.fill();
  sandbag(ctx, cx - 14, base - 2, BAG_W, BAG_H - 1.5, UI.charred, -0.28);
  sandbag(ctx, cx - 3, base, BAG_W, BAG_H - 2, '#5B4734', 0.1);
  sandbag(ctx, cx + 5, base - 4, BAG_W - 1.5, BAG_H - 2, UI.charred, 0.7);
  ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 7, y + 15); ctx.lineTo(x + w - 7, y + h - 6); ctx.stroke();
  ctx.lineCap = 'butt';
}

const slotWidth = (w: number) => (w - 16 - GAP * (SLOTS - 1)) / SLOTS;

function slotEdge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, style: string) {
  ctx.strokeStyle = style; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, CHIP.h - 1, 3.5); ctx.stroke();
}

/** The three slots. On the last sandbag the standing slot's edge pulses, so it is drawn live instead. */
function paintSlots(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, integrity: number, pulsing: boolean) {
  ctx.textBaseline = 'middle';
  const sw = slotWidth(w);
  for (let i = 0; i < SLOTS; i++) {
    const sx = x + 8 + i * (sw + GAP), up = i < integrity;
    ctx.fillStyle = up ? UI.well : 'rgba(70,10,22,0.55)'; rr(ctx, sx, y, sw, CHIP.h, 4); ctx.fill();
    if (!up) slotEdge(ctx, sx, y, sw, 'rgba(255,61,110,0.55)');
    else if (!pulsing) slotEdge(ctx, sx, y, sw, QUIET_EDGE);
    if (up) emplacement(ctx, sx + sw / 2, y + CHIP.h - 9);
    else crater(ctx, sx, y, sw, CHIP.h);
  }
}

/** The status word on the panel's tab. */
function drawStatusTab(ctx: CanvasRenderingContext2D, g: Game, right: number, y: number) {
  let status = 'INTACT', color: string = COLORS.relief, fill: string | null = null;
  if (g.status === 'relief') status = g.integrity >= 3 ? 'INTACT' : 'HELD';
  else if (g.status === 'lost' || g.integrity <= 0) { status = 'OVERRUN'; color = COLORS.critical; fill = COLORS.critical; }
  else if (g.integrity === 1) { status = 'CRITICAL'; color = COLORS.critical; fill = blink(6) > 0.5 ? COLORS.critical : null; }
  else if (g.integrity === 2) { status = 'DAMAGED'; color = COLORS.warning; }
  infoTab(ctx, right, y, [[status, color]], fill);
}

export function positionModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  const critical = g.integrity === 1 && g.status === 'active';
  panelAlert(ctx, x, y, w, h, critical ? 0.4 + 0.6 * blink(6) : clamp(g.damageVignette, 0, 1) * 0.9, 'POSITION');
  ctx.textBaseline = 'middle';
  drawStatusTab(ctx, g, x + w - 9, y);
  const top = y + CHIP.y, integrity = g.integrity;
  cachedLayer(ctx, 'sandbags', `${integrity}|${critical}`, x + 6, top - 2, x + w - 6, top + CHIP.h + 3, c => paintSlots(c, x, top, w, integrity, critical));
  if (!critical) return;
  ctx.globalAlpha = 0.35 + 0.5 * blink(6);
  slotEdge(ctx, x + 8, top, slotWidth(w), '#FF3D6E');
  ctx.globalAlpha = 1;
}
