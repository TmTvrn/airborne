// Small vector glyphs shared by the HUD and the field.
import { COLORS } from '../../config.js';
import { FONT_DISPLAY } from './base.js';

export function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}

export function drawAlertDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, fill: string, symbol = '!', scale = 1) {
  const s = 10.5 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#180E0E';
  ctx.beginPath();
  ctx.moveTo(0, -s - 2.2); ctx.lineTo(s + 2.2, 0); ctx.lineTo(0, s + 2.2); ctx.lineTo(-s - 2.2, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-s * 0.65, -s * 0.25); ctx.lineTo(0, -s * 0.85); ctx.lineTo(s * 0.65, -s * 0.25); ctx.stroke();
  ctx.fillStyle = fill === COLORS.warning ? '#1B110A' : '#FFF8EE';
  ctx.font = `900 ${Math.round(13 * scale)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 0, 0.8);
  ctx.restore();
}export function drawRibbonBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stripes: readonly [string, string, string]) {
  const outer = w * 0.3, mid = w - outer * 2;
  ctx.fillStyle = stripes[0]; ctx.fillRect(x, y, outer, h);
  ctx.fillStyle = stripes[1]; ctx.fillRect(x + outer, y, mid, h);
  ctx.fillStyle = stripes[2]; ctx.fillRect(x + outer + mid, y, outer, h);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, y, w, Math.max(1, h * 0.25));
  ctx.strokeStyle = 'rgba(15,10,8,0.65)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
