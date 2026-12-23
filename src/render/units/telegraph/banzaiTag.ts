// The banzai squad's tag plate.
import { clamp } from '../../../collision.js';
import { FONT_DISPLAY, TAU } from '../../common.js';
import { AMBER, CREAM, INK, PLATE, TEL, TEL_HOT, blink } from '../palette.js';
import { inked } from './shapes.js';
import { labelWidth } from './textWidth.js';

/** 0 mustering, 1 winding up, 2 charging. */
export type SquadMode = 0 | 1 | 2;

/*
 * One tag style for every state: a dark plate with a red pennant and a word plus a count
 * ("BANZAI 2/4" while the squad musters, "BANZAI! 4/4" for the wind-up and the charge, when the
 * border flashes). It sits above the squad's heads with clearance (a pointer drops toward them).
 */
const BANZAI_FONT = `900 9px ${FONT_DISPLAY}`;
const TAG_H = 14;
const labels = new Map<number, string>();
export function banzaiLabel(n: number, need: number, mode: SquadMode) {
  const key = (n * 64 + need) * 3 + mode;
  let l = labels.get(key);
  if (l === undefined) labels.set(key, l = `${mode === 0 ? 'BANZAI' : 'BANZAI!'} ${n}/${need}`);
  return l;
}
export const banzaiTagWidth = (ctx: CanvasRenderingContext2D, label: string) => 4 + 8 + 3 + labelWidth(ctx, BANZAI_FONT, label) + 5;

/** A thin leader from the plate's pointer down to the lead soldier, when the plate was lifted clear of armour. */
function leader(ctx: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number, color: string) {
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY);
  inked(ctx, color, 1.3, 2.4);
  ctx.beginPath(); ctx.arc(toX, toY, 1.6, 0, TAU); ctx.fillStyle = color; ctx.fill();
}

function pennant(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.strokeStyle = '#E9DCC8'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x, y + 4.4); ctx.lineTo(x, y - 4.4); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + 0.6, y - 4.4); ctx.lineTo(x + 7, y - 2.2); ctx.lineTo(x + 0.6, y); ctx.closePath(); ctx.fill();
}

export function banzaiTag(ctx: CanvasRenderingContext2D, cx: number, y: number, label: string, ptrX: number, mode: SquadMode, headY: number) {
  const hot = mode > 0 && blink(mode === 1 ? 7 : 9, 0.55);
  const w = banzaiTagWidth(ctx, label), h = TAG_H;
  const x0 = cx - w / 2, y0 = y - h / 2;
  const px = clamp(ptrX, x0 + 7, x0 + w - 7);
  const accent = mode === 0 ? AMBER : TEL;
  ctx.lineJoin = 'round';
  if (headY > y0 + h + 12) leader(ctx, px, y0 + h + 3, ptrX, headY - 3, accent);
  // ink outline around plate and pointer, then the fills
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 3);
  ctx.moveTo(px - 3.5, y0 + h); ctx.lineTo(px, y0 + h + 4); ctx.lineTo(px + 3.5, y0 + h);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.fillStyle = PLATE; ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 3); ctx.fill();
  ctx.beginPath(); ctx.moveTo(px - 3.5, y0 + h - 0.5); ctx.lineTo(px, y0 + h + 3.5); ctx.lineTo(px + 3.5, y0 + h - 0.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 3);
  ctx.strokeStyle = mode === 0 ? AMBER : hot ? TEL_HOT : TEL; ctx.lineWidth = 1.4; ctx.stroke();
  pennant(ctx, x0 + 5, y, accent);
  ctx.font = BANZAI_FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = CREAM; ctx.fillText(label, x0 + 4 + 8 + 3, y + 0.5);
}
