// Glyphs of the after-action report.
import { TAU, rr } from './theme.js';

export type StatIcon = 'air' | 'inf' | 'armor' | 'missile' | 'acc' | 'clock';

/** Tiny flat silhouettes for the after-action report (about 18 x 12 px). */
export function statIcon(ctx: CanvasRenderingContext2D, kind: StatIcon, cx: number, cy: number, color: string, s = 1) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (kind) {
    case 'air': // side-view transport: fuselage, tail fin, swept wing
      ctx.beginPath(); ctx.ellipse(0.5, 0, 8.5, 2.4, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-8.5, -6); ctx.lineTo(-5.8, -6); ctx.lineTo(-3, -1.2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2.5, -0.5); ctx.lineTo(-3.5, 5); ctx.lineTo(-1, 5); ctx.lineTo(5, 0.5); ctx.closePath(); ctx.fill();
      break;
    case 'inf': // helmeted trooper bust
      ctx.beginPath(); ctx.arc(0, -2.2, 4, Math.PI, 0); ctx.fill();
      rr(ctx, -5.6, -2.6, 11.2, 1.6, 0.8); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -0.6, 2.4, 0, Math.PI); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-5.5, 6); ctx.quadraticCurveTo(-5.2, 2, 0, 2); ctx.quadraticCurveTo(5.2, 2, 5.5, 6); ctx.closePath(); ctx.fill();
      break;
    case 'armor': // tank: tracks, hull, turret, barrel
      rr(ctx, -8.5, 1, 15, 4.6, 2.3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7.5, 1.5); ctx.lineTo(-6, -1.6); ctx.lineTo(5, -1.6); ctx.lineTo(6.5, 1.5); ctx.closePath(); ctx.fill();
      rr(ctx, -4.5, -5, 7.5, 4, 1.6); ctx.fill();
      ctx.fillRect(2, -4, 7.5, 1.4);
      break;
    case 'missile': // missile, nose down-left, with a strike-through: stopped
      ctx.save(); ctx.rotate(-0.45);
      rr(ctx, -6.5, -1.4, 12, 2.8, 1.4); ctx.fill();
      ctx.beginPath(); ctx.moveTo(5.3, -1.4); ctx.lineTo(8.5, 0); ctx.lineTo(5.3, 1.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6.5, -1.2); ctx.lineTo(-8.8, -3.8); ctx.lineTo(-4.5, -1.2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6.5, 1.2); ctx.lineTo(-8.8, 3.8); ctx.lineTo(-4.5, 1.2); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, 5.5); ctx.lineTo(6, -5.5); ctx.stroke();
      break;
    case 'acc': // gunsight ring
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, TAU); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(0, -3); ctx.moveTo(0, 3); ctx.lineTo(0, 7);
      ctx.moveTo(-7, 0); ctx.lineTo(-3, 0); ctx.moveTo(3, 0); ctx.lineTo(7, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 1.1, 0, TAU); ctx.fill();
      break;
    case 'clock':
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0.5, 5.2, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(0, -2.6); ctx.moveTo(0, 0.5); ctx.lineTo(2.4, 1.8); ctx.stroke();
      break;
  }
  ctx.restore();
}
