// The mortar's trajectory, landing zone and target brackets, kept clear of hostile telegraphs.
import { clamp } from '../../collision.js';
import { BUNKER, COLORS, GROUND_Y, UNITS, WEAPONS, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import { clock } from '../common.js';
import { TAU } from '../hud/theme.js';

/**
 * Hostile telegraph anchors of this frame: every threat position, the tag zone above ground threats,
 * and points along the telegraph each one draws (an aiming tank's muzzle ring and predicted shell
 * lob, a banzai charge lane to the gun, an inbound round's line to the pit), every ~16 px.
 */
const anchors: number[] = [];

const SHELL_AIM = { x: BUNKER.x + 6, y: BUNKER.y - 4 } as const, SHELL_V = 210, SHELL_G = 70; // mirrors the tank-aim telegraph

function threatAnchors(g: Game) {
  anchors.length = 0;
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.min(40, Math.ceil(d / 16));
    for (let i = 1; i < n; i++) anchors.push(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
  };
  for (const t of g.nextThreats()) {
    anchors.push(t.x, t.y);
    if (t.kind === 'tank' || t.kind === 'banzai' || t.kind === 'commando') anchors.push(t.x, t.y - 30);
    if (t.kind === 'tank') {
      const tk = g.tanks.find(o => o.id === t.id);
      const ang = tk ? tk.barrel : Math.PI + 0.3;
      const mx = t.x + UNITS.tankBarrelOffset.x + Math.cos(ang) * UNITS.tankBarrelLen, my = t.y + UNITS.tankBarrelOffset.y + Math.sin(ang) * UNITS.tankBarrelLen;
      anchors.push(mx, my);
      const T = Math.max(0.25, Math.hypot(SHELL_AIM.x - mx, SHELL_AIM.y - my) / SHELL_V);
      const vx = (SHELL_AIM.x - mx) / T, vy = (SHELL_AIM.y - my - 0.5 * SHELL_G * T * T) / T, n = Math.min(40, Math.ceil(Math.abs(SHELL_AIM.x - mx) / 16));
      for (let i = 1; i < n; i++) { const q = T * i / n; anchors.push(mx + vx * q, my + vy * q + 0.5 * SHELL_G * q * q); }
    } else if (t.kind === 'banzai') {
      for (let x = t.x - 16; x > BUNKER.x + 50; x -= 16) anchors.push(x, groundAt(x) - 8);
    } else if (t.kind === 'shell' || t.kind === 'missile' || t.kind === 'rocket' || t.kind === 'gunship' || t.kind === 'jet') {
      line(t.x, t.y, SHELL_AIM.x, SHELL_AIM.y);
    }
  }
}

/** Distance from a point to the nearest hostile telegraph anchor (Infinity when none). */
function anchorDist(x: number, y: number) {
  let best = Infinity;
  for (let i = 0; i < anchors.length; i += 2) best = Math.min(best, Math.hypot(anchors[i]! - x, anchors[i + 1]! - y));
  return best;
}

/** True while the mortar reticle sits within ~50 px of a hostile telegraph (drawCursor then shows only a pip). */
export let reticleQuiet = false;

const QUIET_R = 50;

/**
 * The player's own mortar preview, in the friendly cyan language: a thin dotted arc, a cyan landing
 * ellipse and corner brackets on targets in the blast. Deliberately quiet (drawn under the enemy
 * telegraphs, which come after), and it gets out of the way of hostile telegraphs entirely: the arc
 * is cut wherever it would cross one, and when the landing zone sits within ~50 px of a threat
 * (an aiming tank's muzzle ring, a banzai lane, an inbound round) the ellipse, stun ring and
 * brackets are hidden, leaving a minimal cyan pip, so the threat is the only thing read there.
 */
export function drawAimAids(ctx: CanvasRenderingContext2D, g: Game) {
  reticleQuiet = false;
  if (g.status !== 'active' || g.weapon !== 'mortar') return;
  const s = g.mortarSolution(g.mortarTargetX), gy = groundAt(g.mortarTargetX), tx = g.mortarTargetX;
  threatAnchors(g);
  const m = g.lastInput.mouse;
  reticleQuiet = anchorDist(m.x, m.y) < QUIET_R;
  // Dotted arc, cut where it crosses a hostile telegraph, and starting ~36 px out from the tube so
  // the pit itself stays clear of aim aids.
  const clear = new Path2D();
  let prev: { x: number; y: number; n: boolean } | null = null;
  for (let i = 0; i <= 28; i++) {
    const t = s.t * i / 28, x = s.x0 + s.vx * t, y = s.y0 + s.vy * t + 0.5 * WEAPONS.mortar.gravity * t * t;
    const n = anchorDist(x, y) < 15 || Math.hypot(x - s.x0, y - s.y0) < 36;
    if (prev && !prev.n && !n) { clear.moveTo(prev.x, prev.y); clear.lineTo(x, y); }
    prev = { x, y, n };
  }
  const hideZone = anchorDist(tx, gy - 8) < QUIET_R;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Dotted arc: dark pips under cyan pips, marching toward the impact point.
  ctx.setLineDash([0.1, 8]); ctx.lineDashOffset = -clock * 22;
  ctx.strokeStyle = 'rgba(4,18,24,0.55)'; ctx.lineWidth = 3.2; ctx.stroke(clear);
  ctx.strokeStyle = 'rgba(127,227,240,0.9)'; ctx.lineWidth = 1.6; ctx.stroke(clear);
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  if (hideZone) {
    // Minimal landing pip only (a hostile telegraph owns this spot).
    ctx.fillStyle = 'rgba(4,18,24,0.7)'; ctx.beginPath(); ctx.ellipse(tx, gy, 3.6, 2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = COLORS.friendly; ctx.beginPath(); ctx.ellipse(tx, gy, 2.2, 1.1, 0, 0, TAU); ctx.fill();
    ctx.restore();
    return;
  }
  // Landing zone: cyan lethal ellipse over a dark underlay, a faint stun ring, a centre pip.
  const pulse = 0.5 + 0.5 * Math.sin(clock * 6);
  const lo = WEAPONS.mortar.lethalOuter, so = WEAPONS.mortar.stunOuter;
  ctx.strokeStyle = 'rgba(4,18,24,0.5)'; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.ellipse(tx, gy, lo, lo * 0.18, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = COLORS.friendly; ctx.globalAlpha = 0.7 + 0.25 * pulse; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.ellipse(tx, gy, lo, lo * 0.18, 0, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 0.3; ctx.lineWidth = 1.2; ctx.setLineDash([5, 6]);
  ctx.beginPath(); ctx.ellipse(tx, gy, so, so * 0.18, 0, 0, TAU); ctx.stroke();
  ctx.setLineDash([]); ctx.globalAlpha = 0.85;
  ctx.fillStyle = 'rgba(4,18,24,0.6)'; ctx.beginPath(); ctx.ellipse(tx, gy, 4.2, 1.9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = COLORS.friendly; ctx.beginPath(); ctx.ellipse(tx, gy, 2.6, 1.1, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  // Corner brackets on targets inside the blast zone (lethal: bright, stun: dim), one path per tone.
  const under = new Path2D(), lethalP = new Path2D(), stunP = new Path2D();
  const bracket = (ux: number, uy: number, rw: number, rh: number, lethal: boolean) => {
    for (const p of [under, lethal ? lethalP : stunP]) {
      p.moveTo(ux - rw, uy - rh + 5); p.lineTo(ux - rw, uy - rh); p.lineTo(ux - rw + 5, uy - rh);
      p.moveTo(ux + rw - 5, uy - rh); p.lineTo(ux + rw, uy - rh); p.lineTo(ux + rw, uy - rh + 5);
      p.moveTo(ux - rw, uy + rh - 5); p.lineTo(ux - rw, uy + rh); p.lineTo(ux - rw + 5, uy + rh);
      p.moveTo(ux + rw - 5, uy + rh); p.lineTo(ux + rw, uy + rh); p.lineTo(ux + rw, uy + rh - 5);
    }
  };
  let any = false;
  for (const t of g.tanks) {
    if (!t.alive || t.state === 'descending' || t.state === 'hardFall') continue;
    const dist = Math.abs(t.x - tx);
    // (Far-lane hulls are drawn ~0.9x: the bracket follows the lane scale.)
    const ls = 1 + clamp(t.y - (GROUND_Y - UNITS.tankH), -12, 8) * 0.01;
    if (dist <= so) { bracket(t.x, t.y - 4 * ls, 34 * ls, 21 * ls, dist <= lo); any = true; }
  }
  for (const tr of g.troopers) {
    if (!tr.alive || tr.state === 'falling' || tr.state === 'parachute' || tr.state === 'hardFall') continue;
    const dist = Math.abs(tr.x - tx);
    // (Sized for the 1.15x infantry; scaled with the soldier's depth lane.)
    const ds = 1 + tr.depth * 0.012;
    if (dist <= so) { bracket(tr.x, tr.y - 4 * ds + tr.depth * 0.4, 14 * ds, 16.5 * ds, dist <= lo); any = true; }
  }
  if (any) {
    const bp = 0.55 + 0.45 * Math.sin(clock * 12);
    ctx.strokeStyle = 'rgba(4,18,24,0.6)'; ctx.lineWidth = 3; ctx.stroke(under);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = `rgba(200,250,255,${0.7 + 0.3 * bp})`; ctx.stroke(lethalP);
    ctx.strokeStyle = `rgba(127,227,240,${0.4 + 0.3 * bp})`; ctx.stroke(stunP);
  }
  ctx.restore();
}
