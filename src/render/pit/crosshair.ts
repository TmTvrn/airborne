// The player's reticle with its heat arc, hit marker and off-screen threat tick.
import { clamp } from '../../collision.js';
import { COLORS } from '../../config.js';
import type { Game } from '../../game.js';
import { clock, reducedMotion } from '../common.js';
import { TAU } from '../hud/theme.js';
import { reticleQuiet } from './mortar-preview.js';

/**
 * Player crosshair: about 31 logical px across (~46 px in a 1440 capture), every stroke laid over a
 * solid dark outline so it holds over smoke, fire and bright sky; heat arc just outside it.
 */
export function drawCursor(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'active') return;
  const m = g.lastInput.mouse;
  if (!g.lastInput.focused) return;
  ctx.save(); ctx.translate(m.x, m.y);
  ctx.lineCap = 'round';
  const aa = g.weapon === 'aa';
  // Friendly language: both reticles are cyan (the mortar's is told apart by its shape and kept thin).
  const col = COLORS.friendly;
  const heat = aa ? g.aaHeat : g.mortarHeat;
  if (!aa && reticleQuiet) {
    // On top of a hostile telegraph: only a small cyan pip, so the threat marker stays clean.
    ctx.fillStyle = 'rgba(6,10,12,0.88)'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill();
    ctx.fillStyle = heat.overheated ? COLORS.heatHot : col; ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill();
    ctx.restore();
    return;
  }
  ctx.strokeStyle = 'rgba(6,10,12,0.88)'; ctx.lineWidth = aa ? 4.6 : 3.6; reticle(ctx, aa);
  ctx.strokeStyle = heat.overheated ? COLORS.heatHot : col; ctx.lineWidth = aa ? 2.1 : 1.5; reticle(ctx, aa);
  threatTick(ctx, g, m.x, m.y, aa ? 10.5 : 11);
  // centre pip
  ctx.fillStyle = 'rgba(6,10,12,0.88)'; ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, TAU); ctx.fill();
  ctx.fillStyle = heat.overheated ? COLORS.heatHot : col; ctx.beginPath(); ctx.arc(0, 0, 1.2, 0, TAU); ctx.fill();
  // heat arc around the reticle
  if (heat.value > 0.02) {
    const end = -Math.PI / 2 + TAU * clamp(heat.value, 0, 1);
    ctx.strokeStyle = 'rgba(6,10,12,0.8)'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.arc(0, 0, 19.5, -Math.PI / 2, end); ctx.stroke();
    ctx.strokeStyle = heat.value > 0.85 ? COLORS.heatHot : heat.value > 0.65 ? COLORS.warning : 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 19.5, -Math.PI / 2, end); ctx.stroke();
  }
  if (g.hitMarker > 0) {
    const hm = clamp(g.hitMarker / 0.11, 0, 1);
    ctx.globalAlpha = hm;
    const marks = () => { ctx.beginPath(); for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { ctx.moveTo(dx * 7, dy * 7); ctx.lineTo(dx * 14, dy * 14); } ctx.stroke(); };
    ctx.strokeStyle = 'rgba(6,10,12,0.85)'; ctx.lineWidth = 4.2; marks();
    ctx.strokeStyle = g.hitMarkerColor; ctx.lineWidth = 2.2; marks();
    ctx.globalAlpha = 1;
  }
  ctx.lineCap = 'butt';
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
  if (aa) { ctx.arc(0, 0, 10.5, 0, TAU); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { ctx.moveTo(dx * 6, dy * 6); ctx.lineTo(dx * 15.5, dy * 15.5); } }
  else { ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.moveTo(0, -15); ctx.lineTo(0, 5); ctx.moveTo(-8, -8); ctx.lineTo(0, 0); ctx.lineTo(8, -8); ctx.moveTo(11, 0); ctx.arc(0, 0, 11, 0, TAU); }
  ctx.stroke();
}
