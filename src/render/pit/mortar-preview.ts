// The mortar's trajectory, landing zone and target brackets, kept clear of hostile telegraphs.
import { clamp } from '../../collision.js';
import { COLORS, GROUND_Y, UNITS, WEAPONS, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import { TAU, clock } from '../common.js';
import { anchorDist, collectThreatAnchors } from './threat-anchors.js';

/** True while the mortar reticle sits on a hostile telegraph (the cursor then shows only a pip). */
export let reticleQuiet = false;
const QUIET_R = 50;

/** Dotted arc to the impact point, cut where it would cross a telegraph and clear of the pit itself. */
function drawArc(ctx: CanvasRenderingContext2D, s: ReturnType<Game['mortarSolution']>) {
  ctx.beginPath();
  let px = 0, py = 0, prevCut = true;
  for (let i = 0; i <= 28; i++) {
    const t = s.t * i / 28, x = s.x0 + s.vx * t, y = s.y0 + s.vy * t + 0.5 * WEAPONS.mortar.gravity * t * t;
    const cut = anchorDist(x, y) < 15 || Math.hypot(x - s.x0, y - s.y0) < 36;
    if (!prevCut && !cut) { ctx.moveTo(px, py); ctx.lineTo(x, y); }
    px = x; py = y; prevCut = cut;
  }
  // Dark pips under cyan pips, marching toward the impact point.
  ctx.setLineDash(ARC_DASH); ctx.lineDashOffset = -clock * 22;
  ctx.strokeStyle = 'rgba(4,18,24,0.55)'; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.strokeStyle = 'rgba(127,227,240,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.setLineDash(SOLID); ctx.lineDashOffset = 0;
}
const ARC_DASH = [0.1, 8], STUN_DASH = [5, 6], SOLID: number[] = [];

function pip(ctx: CanvasRenderingContext2D, style: string, x: number, y: number, rx: number, ry: number) {
  ctx.fillStyle = style; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
}

/** Cyan lethal ellipse over a dark underlay, a faint stun ring and a centre pip. */
function drawLandingZone(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const pulse = 0.5 + 0.5 * Math.sin(clock * 6);
  const { lethalOuter: lethal, stunOuter: stun } = WEAPONS.mortar;
  ctx.strokeStyle = 'rgba(4,18,24,0.5)'; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.ellipse(x, y, lethal, lethal * 0.18, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = COLORS.friendly; ctx.globalAlpha = 0.7 + 0.25 * pulse; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.ellipse(x, y, lethal, lethal * 0.18, 0, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 0.3; ctx.lineWidth = 1.2; ctx.setLineDash(STUN_DASH);
  ctx.beginPath(); ctx.ellipse(x, y, stun, stun * 0.18, 0, 0, TAU); ctx.stroke();
  ctx.setLineDash(SOLID); ctx.globalAlpha = 0.85;
  pip(ctx, 'rgba(4,18,24,0.6)', x, y, 4.2, 1.9);
  pip(ctx, COLORS.friendly, x, y, 2.6, 1.1);
  ctx.globalAlpha = 1;
}

/** Targets inside the blast, as (x, y, half width, half height, lethal) tuples; reused every frame. */
const targets: number[] = [];

function collectTargets(g: Game, aimX: number) {
  const { lethalOuter: lethal, stunOuter: stun } = WEAPONS.mortar;
  targets.length = 0;
  for (const t of g.tanks) {
    if (!t.alive || t.state === 'descending' || t.state === 'hardFall') continue;
    const dist = Math.abs(t.x - aimX);
    if (dist > stun) continue;
    // Far-lane hulls are drawn ~0.9x: the bracket follows the lane scale.
    const lane = 1 + clamp(t.y - (GROUND_Y - UNITS.tankH), -12, 8) * 0.01;
    targets.push(t.x, t.y - 4 * lane, 34 * lane, 21 * lane, dist <= lethal ? 1 : 0);
  }
  for (const t of g.troopers) {
    if (!t.alive || t.state === 'falling' || t.state === 'parachute' || t.state === 'hardFall') continue;
    const dist = Math.abs(t.x - aimX);
    if (dist > stun) continue;
    // Sized for the 1.15x infantry, scaled with the soldier's depth lane.
    const lane = 1 + t.depth * 0.012;
    targets.push(t.x, t.y - 4 * lane + t.depth * 0.4, 14 * lane, 16.5 * lane, dist <= lethal ? 1 : 0);
  }
}

/** One path of corner brackets round every target, or only the lethal (1) or stunned (0) ones. */
function bracketPath(ctx: CanvasRenderingContext2D, only?: 0 | 1) {
  ctx.beginPath();
  for (let i = 0; i < targets.length; i += 5) {
    if (only !== undefined && targets[i + 4] !== only) continue;
    const x = targets[i]!, y = targets[i + 1]!, w = targets[i + 2]!, h = targets[i + 3]!;
    ctx.moveTo(x - w, y - h + 5); ctx.lineTo(x - w, y - h); ctx.lineTo(x - w + 5, y - h);
    ctx.moveTo(x + w - 5, y - h); ctx.lineTo(x + w, y - h); ctx.lineTo(x + w, y - h + 5);
    ctx.moveTo(x - w, y + h - 5); ctx.lineTo(x - w, y + h); ctx.lineTo(x - w + 5, y + h);
    ctx.moveTo(x + w - 5, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - 5);
  }
}

/** Lethal targets get bright brackets, stunned ones dim. */
function drawBrackets(ctx: CanvasRenderingContext2D) {
  if (targets.length === 0) return;
  const pulse = 0.55 + 0.45 * Math.sin(clock * 12);
  ctx.strokeStyle = 'rgba(4,18,24,0.6)'; ctx.lineWidth = 3; bracketPath(ctx); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#C8FAFF'; ctx.globalAlpha = 0.7 + 0.3 * pulse; bracketPath(ctx, 1); ctx.stroke();
  ctx.strokeStyle = '#7FE3F0'; ctx.globalAlpha = 0.4 + 0.3 * pulse; bracketPath(ctx, 0); ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * The player's mortar preview, deliberately quiet so hostile telegraphs always win: the arc is cut
 * where it would cross one, and on top of a threat the landing zone shrinks to a pip.
 */
export function drawAimAids(ctx: CanvasRenderingContext2D, g: Game) {
  reticleQuiet = false;
  if (g.status !== 'active' || g.weapon !== 'mortar') return;
  const x = g.mortarTargetX, y = groundAt(x);
  collectThreatAnchors(g);
  const mouse = g.lastInput.mouse;
  reticleQuiet = anchorDist(mouse.x, mouse.y) < QUIET_R;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  drawArc(ctx, g.mortarSolution(x));
  if (anchorDist(x, y - 8) < QUIET_R) {
    pip(ctx, 'rgba(4,18,24,0.7)', x, y, 3.6, 2);
    pip(ctx, COLORS.friendly, x, y, 2.2, 1.1);
  } else {
    drawLandingZone(ctx, x, y);
    collectTargets(g, x);
    drawBrackets(ctx);
  }
  ctx.restore();
}
