// A tank whose chute was shot away: the torn canopy flutters off above it, its snapped risers whip from
// the lift points, and speed streaks trail the falling hull.
import { clamp, smoothstep } from '../../collision.js';
import type { Tank } from '../../types.js';
import { TAU, clock } from '../common.js';
import { INK, INSIGNIA, still } from './palette.js';

/** Speed streaks: x offset from the lift point, relative length, raised start. */
const STREAKS = [[-22, 0.8, 0], [-9, 1, 4], [7, 0.9, 4], [20, 0.7, 0]] as const;
/** The streaks taper in three pieces: bright and thick at the hull, thin and faint at the tail. */
const STREAK_PIECES = [0, 1, 2].map(i => ({
  under: `rgba(40,20,12,${0.3 - i * 0.09})`, underWidth: 3.4 - i * 0.8,
  core: `rgba(255,248,232,${0.85 - i * 0.27})`, coreWidth: 1.7 - i * 0.45
}));
const RIGGING = [-0.95, -0.45, 0.05, 0.55, 0.95] as const;
const GORES = [-0.5, 0.5] as const;

function speedStreaks(ctx: CanvasRenderingContext2D, x: number, y: number, len: number) {
  for (let i = 0; i < STREAK_PIECES.length; i++) {
    const piece = STREAK_PIECES[i]!;
    ctx.beginPath();
    for (const [dx, k, raise] of STREAKS) {
      const top = y - 6 - raise;
      ctx.moveTo(x + dx, top - len * k * i / 3); ctx.lineTo(x + dx, top - len * k * (i + 1) / 3);
    }
    ctx.strokeStyle = piece.under; ctx.lineWidth = piece.underWidth; ctx.stroke();
    ctx.strokeStyle = piece.core; ctx.lineWidth = piece.coreWidth; ctx.stroke();
  }
}

/** Snapped riser stubs whipping on the hull's lift points. */
function riserStubs(ctx: CanvasRenderingContext2D, x: number, y: number, flutter: number) {
  ctx.beginPath();
  for (let side = -1; side <= 1; side += 2) {
    const w = Math.sin(flutter * 1.3 + side) * 3;
    ctx.moveTo(x + side * 9, y + 2); ctx.quadraticCurveTo(x + side * 11 + w, y - 5, x + side * 8 - w, y - 11);
  }
  ctx.strokeStyle = 'rgba(26,18,14,0.9)'; ctx.lineWidth = 1.3; ctx.stroke();
}

const R = 19, HH = 11;
const ripple = (flutter: number, k: number) => Math.sin(flutter + k) * 2.2;

/** The canopy outline: a dome over a scalloped hem with a ragged rip torn up into the right side. */
function tornDome(ctx: CanvasRenderingContext2D, flutter: number) {
  ctx.beginPath(); ctx.moveTo(-R, 0); ctx.bezierCurveTo(-R, -HH * 1.3, R, -HH * 1.3, R, 0);
  ctx.quadraticCurveTo(R * 0.85, -HH * 0.2, R * 0.66, 0);
  ctx.lineTo(R * 0.55, -HH * 0.55 + ripple(flutter, 2) * 0.3); ctx.lineTo(R * 0.42, -HH * 0.2); ctx.lineTo(R * 0.3, -HH * 0.75); ctx.lineTo(R * 0.2, 0);
  for (let k = 0; k < 4; k++) { const x0 = R * 0.2 - k * R * 0.3, x1 = x0 - R * 0.3; ctx.quadraticCurveTo((x0 + x1) / 2, -HH * 0.2, Math.max(-R, x1), 0); }
  ctx.closePath();
}

/** The same olive cargo chute (so it reads as the tank's own), ripped, its severed rigging trailing below. */
function cutCanopy(ctx: CanvasRenderingContext2D, flutter: number) {
  // loose rigging: from the hem toward where the load hung, snapped short and whipping
  ctx.beginPath();
  for (const f of RIGGING) {
    const ex = f * 5 + ripple(flutter, f * 4) * 1.5, ey = 15 + (1 - Math.abs(f)) * 5;
    ctx.moveTo(R * f, 0); ctx.quadraticCurveTo(R * f * 0.6 + ripple(flutter, f * 4 + 1), ey * 0.5, ex, ey);
  }
  ctx.strokeStyle = 'rgba(26,18,14,0.85)'; ctx.lineWidth = 1; ctx.stroke();
  tornDome(ctx, flutter); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2.3; ctx.stroke();
  ctx.fillStyle = '#7C6B45'; ctx.fill();
  ctx.save(); tornDome(ctx, flutter); ctx.clip();
  ctx.fillStyle = '#5C4F33'; ctx.fillRect(-R, -HH * 0.32, R * 2, HH);
  ctx.fillStyle = INSIGNIA;
  for (const c of GORES) { const gx = R * c, gw = R * 0.2; ctx.beginPath(); ctx.moveTo(gx - gw, 0); ctx.bezierCurveTo(gx - gw * 0.9, -HH * 1.1, gx + gw * 0.9, -HH * 1.1, gx + gw, 0); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(-R * 0.28, -HH * 0.78, R * 0.36, HH * 0.16, -0.2, 0, TAU); ctx.fill();
  ctx.restore();
}

/** (x, y) is the hull's lift point. The canopy lags further behind the faster the tank drops. */
export function drawSnappedChute(ctx: CanvasRenderingContext2D, t: Tank, x: number, y: number) {
  const fallen = Math.max(0, t.y - t.fallStartY), fade = 1 - smoothstep(170, 300, fallen);
  const flutter = still() ? 0 : clock * 9 + t.id;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  speedStreaks(ctx, x, y, clamp(12 + Math.abs(t.vy) * 0.09, 12, 42));
  riserStubs(ctx, x, y, flutter);
  if (fade > 0.02) {
    ctx.globalAlpha = fade;
    ctx.translate(x + 6 + Math.min(18, fallen * 0.08), y - 50 - Math.min(48, fallen * 0.3));
    ctx.rotate(0.42 + Math.sin(flutter * 0.6) * 0.16);
    cutCanopy(ctx, flutter);
  }
  ctx.restore();
}
