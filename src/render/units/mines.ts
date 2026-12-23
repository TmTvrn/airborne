// Air mines: parachute, spiked body and blinking lamp.
import { lerp } from '../../collision.js';
import type { Game } from '../../game.js';
import { TAU, clock, duskAmount, getPuff, pos } from '../common.js';
import { frame } from './hud.js';
import { HAIRLINE, HAIR_DAY, HAIR_DUSK, HOSTILE_RIM, INK, INSIGNIA, blink, still } from './palette.js';
import { LOST_RIM } from './spriteLayers.js';

/**
 * Air mines: dark parachute, spiked body and a blinking lamp, in the hostile rim language (pale
 * hairline, red-orange rim, ink). Every mine's telegraph (drop line, landing ring, blast radius)
 * is drawn with the warnings.
 */
export function drawMines(_ctx: CanvasRenderingContext2D, _g: Game, _a: number) {
  // Drawn with the aircraft layer instead (drawMinesNow, right after the airframes), so a mine is always on top.
}
const GAP_INK = 'rgba(14,6,6,0.62)';
export function drawMinesNow(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  const hair = frame.lost ? 0 : lerp(HAIR_DAY, HAIR_DUSK, duskAmount(g));
  const rimCol = frame.lost ? LOST_RIM : HOSTILE_RIM;
  for (const m of g.mines) {
    if (!m.alive) continue;
    const p = pos(m, a);
    const swing = still() ? 0 : Math.sin(clock * 2.1 + m.id) * 0.14;
    const lit = blink(2.6, 0.45, m.id * 0.21);

    // dark charcoal parachute with crimson gore, inside a thin dark gap outline that parts it from any airframe behind
    ctx.save(); ctx.translate(p.x, p.y - 11); ctx.rotate(swing);
    const r = 21, hh = 12, lines = 17;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.9, -lines); ctx.lineTo(0, 0); ctx.lineTo(r * 0.9, -lines); ctx.moveTo(-r * 0.35, -lines - hh * 0.15); ctx.lineTo(0, 0); ctx.lineTo(r * 0.35, -lines - hh * 0.15);
    ctx.strokeStyle = GAP_INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(26,20,20,0.9)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.translate(0, -lines);
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.closePath();
    ctx.strokeStyle = GAP_INK; ctx.lineWidth = 6.4; ctx.stroke();
    if (frame.lost) { ctx.strokeStyle = LOST_RIM; ctx.lineWidth = 4; ctx.stroke(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#2B282C'; ctx.fill();
    ctx.fillStyle = '#B8263A'; ctx.beginPath(); ctx.moveTo(-r * 0.28, 0); ctx.bezierCurveTo(-r * 0.28, -hh * 1.15, r * 0.28, -hh * 1.15, r * 0.28, 0); ctx.closePath(); ctx.fill();
    ctx.restore();

    // bold spiked black mine: ink-outlined spikes, rim-lit body, hazard band and a blinking red lamp
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(swing * 0.5);
    ctx.lineCap = 'round';
    ctx.fillStyle = GAP_INK; ctx.beginPath(); ctx.arc(0, 0, 15.4, 0, TAU); ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const ang = i * (TAU / 8) + 0.2; ctx.moveTo(Math.cos(ang) * 9, Math.sin(ang) * 9); ctx.lineTo(Math.cos(ang) * 16.5, Math.sin(ang) * 16.5); }
    ctx.strokeStyle = GAP_INK; ctx.lineWidth = 10.6; ctx.stroke();
    if (hair > 0) { ctx.globalAlpha = hair; ctx.strokeStyle = HAIRLINE; ctx.lineWidth = 8.4; ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.strokeStyle = rimCol; ctx.lineWidth = 6.6; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.stroke();
    ctx.strokeStyle = '#575160'; ctx.lineWidth = 2; ctx.stroke();
    ctx.lineCap = 'butt';
    if (hair > 0) { ctx.globalAlpha = hair; ctx.fillStyle = HAIRLINE; ctx.beginPath(); ctx.arc(0, 0, 13.8, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.beginPath(); ctx.arc(0, 0, 12.6, 0, TAU);
    ctx.fillStyle = rimCol; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, TAU);
    ctx.fillStyle = '#242228'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.fillStyle = INSIGNIA; ctx.fillRect(-11, 3.2, 22, 3.4);
    ctx.fillStyle = INK; for (let i = -3; i < 3; i++) { ctx.beginPath(); ctx.moveTo(i * 4.4, 6.6); ctx.lineTo(i * 4.4 + 2.2, 6.6); ctx.lineTo(i * 4.4 + 4.4, 3.2); ctx.lineTo(i * 4.4 + 2.2, 3.2); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-1.5, -1.5, 7, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, -2.4, 4.2, 0, TAU); ctx.fill();
    ctx.fillStyle = lit ? '#FFF1F4' : '#9E1830'; ctx.beginPath(); ctx.arc(0, -2.4, 3, 0, TAU); ctx.fill();
    if (lit) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(getPuff('rgba(255,50,80,0.95)'), -15, -17.4, 30, 30);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }
}
