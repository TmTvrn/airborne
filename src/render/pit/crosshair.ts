// The player's reticle with its heat arc, hit marker and off-screen threat tick.
import { clamp } from '../../collision.js';
import { COLORS } from '../../config.js';
import type { Game } from '../../game.js';
import { TAU, clock, reducedMotion } from '../common.js';
import { reticleQuiet } from './mortar-preview.js';

const OUTLINE = 'rgba(6,10,12,0.88)';

function dot(ctx: CanvasRenderingContext2D, style: string, r: number) {
  ctx.fillStyle = style; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
}

function drawHeatArc(ctx: CanvasRenderingContext2D, heat: number) {
  if (heat <= 0.02) return;
  const end = -Math.PI / 2 + TAU * clamp(heat, 0, 1);
  ctx.strokeStyle = 'rgba(6,10,12,0.8)'; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.arc(0, 0, 19.5, -Math.PI / 2, end); ctx.stroke();
  ctx.strokeStyle = heat > 0.85 ? COLORS.heatHot : heat > 0.65 ? COLORS.warning : 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, 19.5, -Math.PI / 2, end); ctx.stroke();
}

/** Four diagonal ticks confirming a hit. */
function drawHitMarker(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.hitMarker <= 0) return;
  ctx.globalAlpha = clamp(g.hitMarker / 0.11, 0, 1);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const dx = i & 1 ? -1 : 1, dy = i & 2 ? -1 : 1;
    ctx.moveTo(dx * 7, dy * 7); ctx.lineTo(dx * 14, dy * 14);
  }
  ctx.strokeStyle = 'rgba(6,10,12,0.85)'; ctx.lineWidth = 4.2; ctx.stroke();
  ctx.strokeStyle = g.hitMarkerColor; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * The crosshair: about 31 logical px across, every stroke over a solid dark outline so it holds over
 * smoke, fire and bright sky. Both weapons are cyan; the mortar's differs in shape and is thinner.
 */
export function drawCursor(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'active' || !g.lastInput.focused) return;
  const aa = g.weapon === 'aa';
  const heat = aa ? g.aaHeat : g.mortarHeat;
  const color = heat.overheated ? COLORS.heatHot : COLORS.friendly;
  ctx.save(); ctx.translate(g.lastInput.mouse.x, g.lastInput.mouse.y);
  ctx.lineCap = 'round';
  if (!aa && reticleQuiet) {
    // On top of a hostile telegraph: only a small pip, so the threat marker stays clean.
    dot(ctx, OUTLINE, 3.4);
    dot(ctx, color, 2);
  } else {
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = aa ? 4.6 : 3.6; reticle(ctx, aa);
    ctx.strokeStyle = color; ctx.lineWidth = aa ? 2.1 : 1.5; reticle(ctx, aa);
    threatTick(ctx, g, g.lastInput.mouse.x, g.lastInput.mouse.y, aa ? 10.5 : 11);
    dot(ctx, OUTLINE, 2.3);
    dot(ctx, color, 1.2);
    drawHeatArc(ctx, heat.value);
    drawHitMarker(ctx, g);
  }
  ctx.restore();
}

/**
 * The next attack on the pit, hinted from the crosshair: only when it lands soon (< 4 s) and is far from
 * the cursor (> 220 px), a small chevron sits just outside the reticle pointing its way; red under 2 s.
 */
function threatTick(ctx: CanvasRenderingContext2D, g: Game, mx: number, my: number, ring: number) {
  const th = g.nextThreats()[0];
  if (!th || th.eta >= 4) return;
  const dx = th.x - mx, dy = th.y - my;
  if (Math.hypot(dx, dy) < 220) return;
  const urgent = th.eta < 2;
  const pulse = urgent && !reducedMotion?.matches ? 0.75 + 0.25 * Math.sin(clock * 14) : 1;
  ctx.save();
  ctx.rotate(Math.atan2(dy, dx));
  const at = ring + 13;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(at, -4); ctx.lineTo(at + 4.5, 0); ctx.lineTo(at, 4);
  ctx.strokeStyle = 'rgba(6,10,12,0.85)'; ctx.lineWidth = 4.6; ctx.stroke();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = urgent ? '#FF3B2E' : '#FFC23A'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();
}

function reticle(ctx: CanvasRenderingContext2D, aa: boolean) {
  ctx.beginPath();
  if (aa) {
    ctx.arc(0, 0, 10.5, 0, TAU);
    ctx.moveTo(6, 0); ctx.lineTo(15.5, 0); ctx.moveTo(-6, 0); ctx.lineTo(-15.5, 0); ctx.moveTo(0, 6); ctx.lineTo(0, 15.5); ctx.moveTo(0, -6); ctx.lineTo(0, -15.5);
  }
  else { ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.moveTo(0, -15); ctx.lineTo(0, 5); ctx.moveTo(-8, -8); ctx.lineTo(0, 0); ctx.lineTo(8, -8); ctx.moveTo(11, 0); ctx.arc(0, 0, 11, 0, TAU); }
  ctx.stroke();
}
