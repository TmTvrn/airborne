// Projectiles. Colour language: friendly fire is cyan-white (AA) and lavender (mortar); hostile fire
// is a hot red body with a white-hot core inside a near-black outline, so it pops off blue day sky,
// pink dusk and the red defeat wash alike. Embers and sparks never use that look.
import { COLORS } from '../../config.js';
import type { Game } from '../../game.js';
import type { EnemyProjectile } from '../../types.js';
import { TAU, FillBatch, clock, drawGlow, pos } from '../common.js';
import { drawTracers } from './tracers.js';
import { DUD_TRAIL, MISSILE_TRAIL, MORTAR_TRAIL, ROCKET_TRAIL, SHELL_TRAIL, trailInto } from './trails.js';

/** Hostile-round palette: ink outline, hot red body, white-hot core (never used by embers or sparks). */
const HOSTILE_INK = '#14060A', HOSTILE_RED = '#FF2234', HOSTILE_CORE = '#FFF6F0';
const trailBatch = new FillBatch();
const strafeBatch = new FillBatch();

/**
 * Suppressive ordnance (ranging tank shells, rockets walked into the slope: they never hit the
 * pit and carry no telegraph): visibly lesser than lethal fire. Smaller, a dull gunmetal-olive
 * body in an ink outline, a weak short exhaust flicker on rockets, and none of the hot red body,
 * white core or bright plume that marks a round that can hurt the position.
 */
function drawDud(ctx: CanvasRenderingContext2D, rocket: boolean, x: number, y: number, angle: number, id: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(0.8, 0.8);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.92;
  // Outline-free, thin and desaturated: a dull gunmetal body with a darker underside (that is what
  // holds it against pale sand and dark dusk ground), never the ink outline, red body and white-hot
  // core that mark a round that can hurt the position.
  if (rocket) {
    const fl = 2.6 + Math.sin(clock * 60 + id * 2.3) * 0.8;
    ctx.fillStyle = 'rgba(196,170,140,0.5)';
    ctx.beginPath(); ctx.moveTo(-7.5, -1); ctx.lineTo(-7.5 - fl, 0); ctx.lineTo(-7.5, 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4E504A';
    ctx.beginPath(); ctx.moveTo(-7, -1.6); ctx.lineTo(-9.2, -3.8); ctx.lineTo(-4.4, -1.6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-7, 1.6); ctx.lineTo(-9.2, 3.8); ctx.lineTo(-4.4, 1.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8E9088';
    ctx.beginPath(); ctx.roundRect(-7.5, -1.7, 12.5, 3.4, 1.6); ctx.fill();
    ctx.fillStyle = 'rgba(40,40,36,0.75)'; ctx.fillRect(-7, 0.3, 11.5, 1.4);
    ctx.fillStyle = 'rgba(226,228,218,0.6)'; ctx.fillRect(-5.5, -1.2, 8, 0.7);
    ctx.fillStyle = '#44463F';
    ctx.beginPath(); ctx.moveTo(5, -1.7); ctx.quadraticCurveTo(8.4, -1, 9, 0); ctx.quadraticCurveTo(8.4, 1, 5, 1.7); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#93948A';
    ctx.beginPath(); ctx.moveTo(-4.6, -2); ctx.lineTo(2, -2); ctx.quadraticCurveTo(5.8, -1.6, 6.2, 0); ctx.quadraticCurveTo(5.8, 1.6, 2, 2); ctx.lineTo(-4.6, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(44,44,38,0.8)'; ctx.fillRect(-4.6, 0.4, 9.5, 1.6);
    ctx.fillStyle = 'rgba(232,232,222,0.65)'; ctx.fillRect(-3.6, -1.3, 6, 0.7);
  }
  ctx.restore();
}

function drawRocketPlume(ctx: CanvasRenderingContext2D, fl: number) {
  ctx.fillStyle = '#FF5A1E'; ctx.beginPath(); ctx.moveTo(-9, -3.6); ctx.quadraticCurveTo(-9 - fl * 0.5, -3.2, -9 - fl, 0); ctx.quadraticCurveTo(-9 - fl * 0.5, 3.2, -9, 3.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFD45A'; ctx.beginPath(); ctx.moveTo(-9, -2.2); ctx.lineTo(-9 - fl * 0.66, 0); ctx.lineTo(-9, 2.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFFBE6'; ctx.beginPath(); ctx.moveTo(-9, -1.1); ctx.lineTo(-9 - fl * 0.32, 0); ctx.lineTo(-9, 1.1); ctx.closePath(); ctx.fill();
}
function drawRocket(ctx: CanvasRenderingContext2D, pr: EnemyProjectile, x: number, y: number) {
  const heavy = pr.kind === 'missile';
  const sc = heavy ? 1.45 : 1.1;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(pr.angle); ctx.scale(sc, sc);
  // Flame plume (no glow disc around the round: a small hot core at the nozzle, the plume does the rest).
  const fl = (heavy ? 15 : 12) + Math.sin(clock * 83 + pr.id * 3.1) * 3.5 + Math.sin(clock * 41 + pr.id) * 2;
  drawGlow(ctx, 'hot', -10, 0, 5.5, 0.8);
  ctx.globalAlpha = 1;
  drawRocketPlume(ctx, fl);
  ctx.globalCompositeOperation = 'source-over';
  // Fins, body and warhead inside a thick ink outline; a white-hot core stripe down the body.
  ctx.lineWidth = 2.1 / sc + 0.6; ctx.strokeStyle = HOSTILE_INK;
  ctx.fillStyle = '#6E0E14';
  ctx.beginPath(); ctx.moveTo(-9.5, -2.6); ctx.lineTo(-13.5, -7.2); ctx.lineTo(-5, -2.6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-9.5, 2.6); ctx.lineTo(-13.5, 7.2); ctx.lineTo(-5, 2.6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = heavy ? HOSTILE_RED : '#F0302A';
  ctx.beginPath(); ctx.roundRect(-10, -3, 17.5, 6, 2.6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = HOSTILE_CORE; ctx.fillRect(-7.5, -1.6, 12, 1.5);
  ctx.fillStyle = '#FFE070'; ctx.fillRect(1.5, -3, 2, 6);
  ctx.fillStyle = '#24100E';
  ctx.beginPath(); ctx.moveTo(7, -3); ctx.quadraticCurveTo(12.5, -1.8, 13.5, 0); ctx.quadraticCurveTo(12.5, 1.8, 7, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
/** Tank shell: a hot red slug with a white-hot core inside a thick ink outline (no additive glow). */
function drawShell(ctx: CanvasRenderingContext2D, angle: number, x: number, y: number) {
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = HOSTILE_RED; ctx.strokeStyle = HOSTILE_INK; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-7, -3.6); ctx.lineTo(3, -3.6); ctx.quadraticCurveTo(9, -3, 9.6, 0); ctx.quadraticCurveTo(9, 3, 3, 3.6); ctx.lineTo(-7, 3.6); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.fillStyle = '#9C0E16'; ctx.fillRect(-7, 1.2, 10, 2.4);
  ctx.fillStyle = HOSTILE_CORE; ctx.beginPath(); ctx.ellipse(2.6, -0.9, 4.4, 1.35, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/** Mortar shells: a lavender arc trail and a dark round with a lavender band. */
function drawMortarShells(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  for (const m of g.mortarShells) if (m.alive) trailInto(trailBatch, m.trail, pos(m, a), MORTAR_TRAIL);
  trailBatch.flush(ctx);
  for (const m of g.mortarShells) {
    if (!m.alive) continue;
    const p = pos(m, a);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, 'lav', p.x, p.y, 9, 0.55);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(m.vy, m.vx));
    ctx.fillStyle = '#26222E'; ctx.strokeStyle = '#0E0B12'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, 6.8, 3.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.mortar; ctx.fillRect(-8, -2.4, 3.4, 4.8);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-1, -2.6, 4, 1);
    ctx.restore();
  }
}
/**
 * Strafing tracers (harmless rounds raking the slope) never compete with lethal fire: a thin dusty
 * khaki streak with a faint dark edge and a fading tail, no white core, no ink outline.
 */
function drawStrafingFire(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  let any = false;
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive || !g.isTracer(pr)) continue;
    const p = pos(pr, a), sp = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / sp, uy = pr.vy / sp;
    const edge = strafeBatch.path('rgba(44,30,20,0.3)', 1, 'source-over', 2.4), core = strafeBatch.path('rgba(214,182,122,0.85)', 1, 'source-over', 1.3), tail = strafeBatch.path('rgba(214,182,122,0.38)', 1, 'source-over', 1);
    edge.moveTo(p.x, p.y); edge.lineTo(p.x - ux * 7, p.y - uy * 7);
    core.moveTo(p.x, p.y); core.lineTo(p.x - ux * 7, p.y - uy * 7);
    tail.moveTo(p.x - ux * 7, p.y - uy * 7); tail.lineTo(p.x - ux * 15, p.y - uy * 15);
    any = true;
  }
  if (!any) return;
  ctx.lineCap = 'butt';
  strafeBatch.flush(ctx);
  ctx.lineCap = 'round';
}
/** Trails of all hostile rounds first (batched), then their bodies on top. */
function drawHostileRounds(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive || g.isTracer(pr)) continue;
    const trail = g.isSuppressive(pr) ? DUD_TRAIL : pr.kind === 'missile' ? MISSILE_TRAIL : pr.kind === 'rocket' ? ROCKET_TRAIL : SHELL_TRAIL;
    trailInto(trailBatch, pr.trail, pos(pr, a), trail);
  }
  trailBatch.flush(ctx);
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive || g.isTracer(pr)) continue;
    const p = pos(pr, a);
    if (g.isSuppressive(pr)) drawDud(ctx, pr.kind === 'rocket', p.x, p.y, pr.angle, pr.id);
    else if (pr.kind === 'missile' || pr.kind === 'rocket') drawRocket(ctx, pr, p.x, p.y);
    else drawShell(ctx, pr.angle, p.x, p.y);
  }
}

export function drawProjectiles(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  drawTracers(ctx, g, a);
  drawMortarShells(ctx, g, a);
  drawStrafingFire(ctx, g, a);
  drawHostileRounds(ctx, g, a);
  ctx.restore();
}
