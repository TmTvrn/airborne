// Damage pips on ONE airframe at a time: the damaged heavy airframe under the player's crosshair (or
// just hit), else the most damaged one.
import { assets } from '../../assets.js';
import { W } from '../../config.js';
import type { Game } from '../../game.js';
import type { Aircraft, Vec } from '../../types.js';
import { pos } from '../common.js';
import { TRANSPORT_SCALE, airHalf } from './airGeometry.js';
import { GUNSHIP_H } from './airframeArt.js';
import { HUD_TOP } from './frameFlags.js';
import { AMBER, TEL } from './palette.js';

/** Compact pips (no word) on a small dark bar. */
function pipBar(ctx: CanvasRenderingContext2D, x: number, y: number, hp: number, maxHp: number) {
  const pw = 5, ph = 4, gap = 1.6;
  const w = maxHp * pw + (maxHp - 1) * gap + 5, h = ph + 4, x0 = x - w / 2, y0 = y - h / 2;
  ctx.fillStyle = 'rgba(18,9,7,0.9)';
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.6)'; ctx.lineWidth = 1; ctx.stroke();
  for (let i = 0; i < maxHp; i++) {
    ctx.fillStyle = i < hp ? (hp <= 1 ? TEL : AMBER) : 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0 + 2.5 + i * (pw + gap), y0 + 2, pw, ph);
  }
}

const isHeavy = (c: Aircraft) => c.kind === 'transport' || (c.kind === 'helicopter' && c.variant === 'gunship');
/** Pip position relative to the airframe: over the forward fuselage below the tall fin, or just above the rotor. */
function pipOffsetX(c: Aircraft) { return c.kind === 'transport' ? -0.2 * (assets.sprites.transport?.w ?? 168) * TRANSPORT_SCALE : -4; }
function pipOffsetY(c: Aircraft) { return c.kind === 'transport' ? -0.3 * (assets.sprites.transport?.h ?? 74) * TRANSPORT_SCALE : -GUNSHIP_H * 0.5 - 8; }

/** Lower is better: targeted airframes first (nearest the crosshair), then the most damaged. */
function priority(c: Aircraft, x: number, y: number, mouse: Vec) {
  const [hw, hh] = airHalf(c);
  const aimed = c.hitFlash > 0.02 || (Math.abs(mouse.x - x) < hw + 24 && Math.abs(mouse.y - y) < hh + 24);
  return aimed ? Math.hypot(mouse.x - x, mouse.y - y) - 1e4 : (c.hp / c.maxHp) * 100 + c.hp;
}

/**
 * Drawn over every airframe so a passing heli never hides them, only while the airframe is on screen (no
 * orphan bar at an edge) and never in the caption strip.
 */
export function drawDamagePips(ctx: CanvasRenderingContext2D, g: Game, airframes: readonly Aircraft[], a: number) {
  let best: Aircraft | null = null, bestKey = Infinity, bx = 0, by = 0;
  for (const c of airframes) {
    if (c.state === 'dying' || c.hp >= c.maxHp || c.maxHp < 2 || !isHeavy(c)) continue;
    const p = pos(c, a);
    if (p.x < 30 || p.x > W - 30 || p.y + pipOffsetY(c) - 4 < HUD_TOP) continue;
    const key = priority(c, p.x, p.y, g.lastInput.mouse);
    if (key < bestKey) { bestKey = key; best = c; bx = p.x + pipOffsetX(c); by = p.y + pipOffsetY(c); }
  }
  if (best) pipBar(ctx, bx, by, best.hp, best.maxHp);
}
