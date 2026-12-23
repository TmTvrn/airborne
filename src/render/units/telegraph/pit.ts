// The single alert badge over the gun pit.
import { clamp } from '../../../collision.js';
import { PIVOT } from '../../../config.js';
import { TAU } from '../../common.js';
import { frame } from '../hud.js';
import { ICON_OF, iconGlyph } from '../icons.js';
import { AMBER, CREAM, INK, PLATE, TEL, TEL_HOT, blink, pulse, still } from '../palette.js';
import { keepOut } from './labels.js';
import { PIT_CX, PIT_CY, PIT_RX, PIT_RY } from './pitGeometry.js';
import { ranked } from './ranking.js';
import { brackets, inked } from './shapes.js';

/**
 * ONE indicator for everything aimed at the pit, shown only while the pit is actually targeted (a
 * lethal hit inside ~2.5 s, a jet lock running or a tank laying its gun; see pitVis): lock brackets
 * on the corners of the pit box (clear of the gun and crew) that close in as the next hit approaches
 * (amber, then red, then flashing white), plus a compact docked row of threat icons on the sandbags.
 */
/** The pit alert glyph: one round badge just above the pit, clear of the gun's swing and the crew. */
const ALERT = { x: 116, y: 298, r: 15 } as const;
/** Seconds of warning the pit alert's radial fill spans (full at impact). */
const ALERT_SPAN = 4;
/** In its last moments before an impact the pit corners flash (thin, quick). */
const BRACKET_ETA = 0.8;
export function drawPitIndicator(ctx: CanvasRenderingContext2D) {
  const lead = ranked[0];
  // the attract demo behind the title shows the fight, never this playfield chrome
  if (!lead || frame.pitAlert < 0.02 || frame.demo) return;
  const f = 1 - clamp(lead.eta / ALERT_SPAN, 0, 1);
  const late = lead.eta < BRACKET_ETA, flash = late && blink(12, 0.5);
  const hot = lead.eta < 2.5;
  const col = hot ? TEL : AMBER;
  const { x, y } = ALERT, r = ALERT.r * (1 + (late && !still() ? 0.08 * pulse(24) : 0));
  ctx.save();
  ctx.globalAlpha = frame.pitAlert;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // the last instant: thin corner brackets flash on the pit box (clear of the gun and crew)
  if (late && flash) {
    ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
    brackets(ctx, PIT_CX, PIT_CY, PIT_RX + 2, PIT_RY + 1, 0, 13);
    inked(ctx, TEL_HOT, 1.7, 2.4);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  }
  // pointer from the badge down toward the gun
  const pa = Math.atan2(PIVOT.y - 6 - y, PIVOT.x - x), pc = Math.cos(pa), ps = Math.sin(pa);
  ctx.beginPath();
  ctx.moveTo(x + pc * (r + 9), y + ps * (r + 9));
  ctx.lineTo(x + pc * (r - 2) - ps * 6, y + ps * (r - 2) + pc * 6);
  ctx.lineTo(x + pc * (r - 2) + ps * 6, y + ps * (r - 2) - pc * 6);
  ctx.closePath();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = flash ? TEL_HOT : col; ctx.fill();
  // badge: drop shadow, ink rim, dark plate
  ctx.fillStyle = 'rgba(10,4,4,0.4)'; ctx.beginPath(); ctx.arc(x + 1.5, y + 2.5, r + 2.5, 0, TAU); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, r + 2.6, 0, TAU); ctx.fill();
  ctx.fillStyle = PLATE; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  // radial fill: time to impact of the next hit (fills clockwise from 12 o'clock, full at impact)
  if (f > 0.01) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r - 1, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.closePath();
    ctx.fillStyle = hot ? 'rgba(214,40,24,0.78)' : 'rgba(205,132,32,0.7)'; ctx.fill();
    const ea = -Math.PI / 2 + TAU * f;
    ctx.strokeStyle = TEL_HOT; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ea) * (r - 1), y + Math.sin(ea) * (r - 1)); ctx.stroke();
  }
  // rim: the fill's sweep in signal colour over a dim track
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.strokeStyle = 'rgba(255,214,170,0.28)'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, f));
  ctx.strokeStyle = flash ? TEL_HOT : col; ctx.lineWidth = 2.6; ctx.stroke();
  // class icon of the next hit (cream on an ink outline so it holds over the fill)
  ctx.save(); ctx.translate(x, y); const k = r / 15.5; ctx.scale(k, k);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const id = ICON_OF[lead.kind];
  ctx.fillStyle = INK; ctx.strokeStyle = INK; iconGlyph(ctx, id, 3.4);
  ctx.fillStyle = flash ? TEL : CREAM; ctx.strokeStyle = flash ? TEL : CREAM; iconGlyph(ctx, id);
  ctx.restore();
  ctx.restore();
  // labels keep clear of the badge
  keepOut.push([x - r - 6, y - r - 6, x + r + 6, y + r + 14]);
}
