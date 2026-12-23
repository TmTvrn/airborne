// The single alert badge over the gun pit.
import { clamp } from '../../../collision.js';
import { PIVOT } from '../../../config.js';
import { TAU } from '../../common.js';
import { frame } from '../frameFlags.js';
import { ICON_OF, iconGlyph } from '../icons.js';
import { AMBER, CREAM, INK, PLATE, TEL, TEL_HOT, blink, pulse, still } from '../palette.js';
import { keepOut } from './labels.js';
import { PIT_CX, PIT_CY, PIT_RX, PIT_RY } from './pitGeometry.js';
import { ranked } from './ranking.js';
import { brackets, inked } from './shapes.js';

/**
 * ONE indicator for everything aimed at the pit, shown only while the pit is actually targeted (a
 * lethal hit inside ~2.5 s, a jet lock running or a tank laying its gun; see frame.pitAlert): a badge
 * whose radial fill is the time to the next impact (amber, then red), with thin corner brackets flashing
 * on the pit box in the last instant.
 */

/** The pit alert glyph: one round badge just above the pit, clear of the gun's swing and the crew. */
const ALERT = { x: 116, y: 298, r: 15 } as const;
/** Seconds of warning the pit alert's radial fill spans (full at impact). */
const ALERT_SPAN = 4;
/** In its last moments before an impact the pit corners flash (thin, quick). */
const BRACKET_ETA = 0.8;
/** Pointer from the badge down toward the gun. */
function drawPointer(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const a = Math.atan2(PIVOT.y - 6 - y, PIVOT.x - x), c = Math.cos(a), s = Math.sin(a);
  ctx.beginPath();
  ctx.moveTo(x + c * (r + 9), y + s * (r + 9));
  ctx.lineTo(x + c * (r - 2) - s * 6, y + s * (r - 2) + c * 6);
  ctx.lineTo(x + c * (r - 2) + s * 6, y + s * (r - 2) - c * 6);
  ctx.closePath();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = color; ctx.fill();
}

/** The badge: drop shadow, ink rim, dark plate, and the time to impact `f` as a clockwise fill and rim. */
function drawBadge(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, f: number, hot: boolean, flash: boolean) {
  ctx.fillStyle = 'rgba(10,4,4,0.4)'; ctx.beginPath(); ctx.arc(x + 1.5, y + 2.5, r + 2.5, 0, TAU); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, r + 2.6, 0, TAU); ctx.fill();
  ctx.fillStyle = PLATE; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  // radial fill: fills clockwise from 12 o'clock, full at impact
  if (f > 0.01) {
    const end = -Math.PI / 2 + TAU * f;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r - 1, -Math.PI / 2, end); ctx.closePath();
    ctx.fillStyle = hot ? 'rgba(214,40,24,0.78)' : 'rgba(205,132,32,0.7)'; ctx.fill();
    ctx.strokeStyle = TEL_HOT; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(end) * (r - 1), y + Math.sin(end) * (r - 1)); ctx.stroke();
  }
  // rim: the fill's sweep in signal colour over a dim track
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.strokeStyle = 'rgba(255,214,170,0.28)'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, f));
  ctx.strokeStyle = flash ? TEL_HOT : hot ? TEL : AMBER; ctx.lineWidth = 2.6; ctx.stroke();
}

export function drawPitIndicator(ctx: CanvasRenderingContext2D) {
  const lead = ranked[0];
  // the attract demo behind the title shows the fight, never this playfield chrome
  if (!lead || frame.pitAlert < 0.02 || frame.demo) return;
  const f = 1 - clamp(lead.eta / ALERT_SPAN, 0, 1);
  const late = lead.eta < BRACKET_ETA, flash = late && blink(12, 0.5);
  const hot = lead.eta < 2.5;
  const { x, y } = ALERT, r = ALERT.r * (1 + (late && !still() ? 0.08 * pulse(24) : 0));
  ctx.save();
  ctx.globalAlpha = frame.pitAlert;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // the last instant: thin corner brackets flash on the pit box (clear of the gun and crew)
  if (flash) {
    ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
    brackets(ctx, PIT_CX, PIT_CY, PIT_RX + 2, PIT_RY + 1, 0, 13);
    inked(ctx, TEL_HOT, 1.7, 2.4);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  }
  drawPointer(ctx, x, y, r, flash ? TEL_HOT : hot ? TEL : AMBER);
  drawBadge(ctx, x, y, r, f, hot, flash);
  // class icon of the next hit (cream on an ink outline so it holds over the fill)
  ctx.translate(x, y); ctx.scale(r / 15.5, r / 15.5);
  const id = ICON_OF[lead.kind];
  ctx.fillStyle = INK; ctx.strokeStyle = INK; iconGlyph(ctx, id, 3.4);
  ctx.fillStyle = flash ? TEL : CREAM; ctx.strokeStyle = flash ? TEL : CREAM; iconGlyph(ctx, id);
  ctx.restore();
  // labels keep clear of the badge
  keepOut.add(x - r - 6, y - r - 6, x + r + 6, y + r + 14);
}
