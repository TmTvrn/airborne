// Banzai charge ground strip and squad tags.
import { clamp, smoothstep } from '../../../collision.js';
import { KNOLL_FOOT_X, UNITS, W, groundAt } from '../../../config.js';
import type { Game } from '../../../game.js';
import type { Tank, Trooper } from '../../../types.js';
import { FONT_DISPLAY, TAU, clock } from '../../common.js';
import { AMBER, CREAM, INK, PLATE, TEL, TEL_HOT, TEL_UNDER, blink, still } from '../palette.js';
import { inFrontOfFarTank, tankScale } from '../tanks.js';
import { HEAD_TOP, laneDepthR, trooperScale } from '../trooperFigure.js';
import { type Box, hits, queueLabel } from './labels.js';
import { scratch } from './layout.js';
import { PIT_BOX, inStandoff } from './pitGeometry.js';
import { telA } from './ranking.js';
import { inked, lineArrow } from './shapes.js';

const ARROW_MIN_X = KNOLL_FOOT_X + 8;

/** Head-top y of a ground trooper (matches drawTrooper's scale and depth lane). */
function trooperHeadY(t: Trooper) {
  const depth = laneDepthR(t.depth);
  return t.y + depth + UNITS.trooperH - HEAD_TOP * trooperScale(depth);
}

/**
 * Ground danger strip: a glowing red chevron band painted on the sand along the charge lane (it
 * follows the knoll slope), from just ahead of the lead soldier toward the pit. While the squad winds
 * up it is short and amber-red; once committed it runs all the way up to the sandbags, red, with
 * white-hot chevrons racing to its tip. Hulls standing nearer than the strip occlude it (it lies on
 * the ground behind them), so it reads as part of the world, not a sign floating over it.
 */
const occl: number[] = [];
/** Strip length by squad size: one trooper gets a short lead, two a longer one, a full squad runs to the pit. */
const STRIP_LEN = [80, 150, 260] as const;
function groundStrip(ctx: CanvasRenderingContext2D, g: Game, lead: Trooper, committed: boolean, alpha0: number, n: number) {
  // on the near strip of sand, just in front of the middle lane (it lies on the ground, below the sky line of every hull)
  const yAt = (x: number) => groundAt(x) + 4;
  // it stops ~40 px short of the pit (where the lane enters the stand-off ellipse)
  let xEnd = PIT_BOX.x1;
  while (xEnd < lead.x && inStandoff(xEnd, yAt(xEnd))) xEnd += 4;
  const x0 = lead.x - 13;
  const reach = committed ? (n >= 3 ? Infinity : STRIP_LEN[Math.max(0, n - 1)]!) : Math.min(175, STRIP_LEN[Math.max(0, Math.min(2, n - 1))]!);
  const x1 = Math.max(xEnd, committed ? x0 - reach : Math.max(ARROW_MIN_X - 60, x0 - reach));
  if (x0 - x1 < 30) return;
  // sized to the threat: a lone trooper's strip is short, thin and softer; a full squad's is the bold band
  const sz = clamp(0.26 + 0.25 * n, 0.5, 1), alpha = alpha0 * clamp(0.45 + 0.2 * n, 0.62, 1);
  // armour standing nearer than the strip hides it: those stretches are simply left out (no clip mask)
  occl.length = 0;
  for (const t of g.tanks) {
    if (!onGround(t) || t.x + 36 < x1 || t.x - 36 > x0 || t.y + UNITS.tankH < yAt(t.x) + 1.5) continue;
    occl.push(t.x - 34 * tankScale(t), t.x + 34 * tankScale(t));
  }
  const hidden = (x: number) => { for (let i = 0; i < occl.length; i += 2) if (x > occl[i]! && x < occl[i + 1]!) return true; return false; };
  ctx.save();
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  // soft red glow on the sand along the lane, fading out at both ends (no hard capsule edge)
  const fadeIn = Math.min(40, (x0 - x1) * 0.3);
  const gr = ctx.createLinearGradient(x1, 0, x0, 0);
  gr.addColorStop(0, 'rgba(255,58,26,0)'); gr.addColorStop(clamp(14 / (x0 - x1), 0, 0.4), 'rgba(255,58,26,0.6)');
  gr.addColorStop(clamp(1 - fadeIn / (x0 - x1), 0.5, 1), 'rgba(255,58,26,0.6)'); gr.addColorStop(1, 'rgba(255,58,26,0)');
  ctx.beginPath();
  let down = false;
  for (let x = x0; ; x -= 4) {
    const xx = Math.max(x, x1);
    if (hidden(xx)) down = false;
    else if (down) ctx.lineTo(xx, yAt(xx)); else { ctx.moveTo(xx, yAt(xx)); down = true; }
    if (xx <= x1) break;
  }
  ctx.globalAlpha = alpha * (committed ? 0.34 : 0.24);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = gr; ctx.lineWidth = 10 * sz; ctx.stroke();
  ctx.globalAlpha = alpha * (committed ? 0.3 : 0.22); ctx.lineWidth = 4 * sz; ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  // flat chevrons (squashed: they lie on the ground), inked so they hold on day sand and dusk ground, marching toward the pit
  const gap = 24 * (0.7 + 0.3 * sz), speed = committed ? 66 : 26, shift = still() ? 0 : (clock * speed) % gap;
  const hot = committed && blink(9, 0.5);
  const col = committed ? TEL : '#FF6A2A';
  const span = x0 - x1;
  ctx.lineJoin = 'miter';
  for (let x = x0 - 8 - shift; x > x1 + 4; x -= gap) {
    if (hidden(x - 4) || hidden(x + 4)) continue;
    const y = yAt(x), ang = Math.atan2(yAt(x - 4) - yAt(x + 4), -8);
    const c = Math.cos(ang), sn = Math.sin(ang);
    const tip = (x - x1) / span;                   // 0 at the head of the strip, 1 at the squad
    ctx.globalAlpha = alpha * (0.5 + 0.5 * smoothstep(1, 0.55, tip)) * smoothstep(0, 0.07, tip) * smoothstep(1, 0.9, tip);
    // chevron pointing along (c, sn): 10 px long, 5 px half-width across the lane
    const L = 4.4 * sz, Hh = 4 * sz, T = 3 * sz;
    ctx.beginPath();
    ctx.moveTo(x + c * L, y + sn * L);
    ctx.lineTo(x - c * L - sn * Hh, y - sn * L + c * Hh);
    ctx.lineTo(x - c * (L - T) - sn * Hh, y - sn * (L - T) + c * Hh);
    ctx.lineTo(x + c * (L - T * 1.1), y + sn * (L - T * 1.1));
    ctx.lineTo(x - c * (L - T) + sn * Hh, y - sn * (L - T) - c * Hh);
    ctx.lineTo(x - c * L + sn * Hh, y - sn * L - c * Hh);
    ctx.closePath();
    ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = hot && tip < 0.3 ? TEL_HOT : col; ctx.fill();
  }
  if (committed) {
    // arrowhead where the charge hits the sandbags
    // notched arrowhead where the strip stops short of the pit (flat on the ground: never a standing warning sign)
    ctx.globalAlpha = alpha;
    scratch.length = 0; scratch.push(x1 + 10, yAt(x1 + 10), x1, yAt(x1));
    lineArrow(ctx, scratch, 13 * sz, hot);
  }
  ctx.restore();
}

/**
 * Squad tag, one style for every state: a dark plate with a red pennant and a word plus a count
 * ("BANZAI 2/4" while the squad musters, "BANZAI! 4/4" for the wind-up and the charge, when the
 * border flashes). It sits above the squad's heads with clearance (a pointer drops toward them).
 */
const BANZAI_FONT = `900 9px ${FONT_DISPLAY}`;
function banzaiLabel(n: number, need: number, mode: 0 | 1 | 2) { return `${mode === 0 ? 'BANZAI' : 'BANZAI!'} ${n}/${need}`; }
function banzaiTagWidth(ctx: CanvasRenderingContext2D, label: string) { ctx.font = BANZAI_FONT; return 4 + 8 + 3 + ctx.measureText(label).width + 5; }
function banzaiTag(ctx: CanvasRenderingContext2D, cx: number, y: number, label: string, ptrX: number, mode: 0 | 1 | 2, headY = -1) {
  const hot = mode > 0 && blink(mode === 1 ? 7 : 9, 0.55);
  const w = banzaiTagWidth(ctx, label), h = 14;
  const x0 = cx - w / 2, y0 = y - h / 2;
  const px = clamp(ptrX, x0 + 7, x0 + w - 7);
  ctx.lineJoin = 'round';
  if (headY > y0 + h + 12) {
    // the plate was lifted clear of armour: a thin leader runs from its pointer down to the lead soldier
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, y0 + h + 3); ctx.lineTo(ptrX, headY - 3);
    inked(ctx, mode === 0 ? AMBER : TEL, 1.3, 2.4);
    ctx.beginPath(); ctx.arc(ptrX, headY - 3, 1.6, 0, TAU); ctx.fillStyle = mode === 0 ? AMBER : TEL; ctx.fill();
  }
  const shape = () => {
    ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 3);
    ctx.moveTo(px - 3.5, y0 + h); ctx.lineTo(px, y0 + h + 4); ctx.lineTo(px + 3.5, y0 + h);
  };
  shape(); ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.fillStyle = PLATE; ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 3); ctx.fill();
  ctx.beginPath(); ctx.moveTo(px - 3.5, y0 + h - 0.5); ctx.lineTo(px, y0 + h + 3.5); ctx.lineTo(px + 3.5, y0 + h - 0.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 3);
  ctx.strokeStyle = mode === 0 ? AMBER : hot ? TEL_HOT : TEL; ctx.lineWidth = 1.4; ctx.stroke();
  // pennant
  const fx = x0 + 5;
  ctx.strokeStyle = '#E9DCC8'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(fx, y + 4.4); ctx.lineTo(fx, y - 4.4); ctx.stroke();
  ctx.fillStyle = mode === 0 ? AMBER : TEL; ctx.beginPath(); ctx.moveTo(fx + 0.6, y - 4.4); ctx.lineTo(fx + 7, y - 2.2); ctx.lineTo(fx + 0.6, y); ctx.closePath(); ctx.fill();
  ctx.font = BANZAI_FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = CREAM; ctx.fillText(label, x0 + 4 + 8 + 3, y + 0.5);
}

/** Screen box a landed tank covers (hull, turret, commander and, while aiming, its charge meter). */
export function tankBox(t: Tank): Box { return [t.x - 38, t.y - (t.state === 'aiming' ? 44 : 31), t.x + 37, t.y + 16]; }
export const onGround = (t: Tank) => t.alive && t.state !== 'descending' && t.state !== 'hardFall';
/** True if a ground soldier stands hidden behind a tank hull (infantry draw before armour). */
function hiddenByTank(g: Game, s: Trooper) { return g.tanks.some(t => onGround(t) && Math.abs(t.x - s.x) < 30) && !inFrontOfFarTank(s); }
/** The soldier a squad tag points at: the one nearest the pit that is not hidden behind a hull. */
function squadAnchor(g: Game, list: Trooper[]): Trooper | null {
  let best: Trooper | null = null;
  for (const t of list) if (!hiddenByTank(g, t) && (!best || t.x < best.x)) best = t;
  return best;
}
/**
 * Where a squad tag sits: just above its lead soldier's head, the plate mostly to his right (the lane
 * banner runs left from it), nudged sideways and then up until it is clear of every tank hull.
 */
function placeSquadTag(g: Game, ax: number, headY: number, w: number): [number, number] {
  const base = Math.min(headY, 452) - 14;
  const fx = (x: number) => clamp(x, 6 + w / 2, W - 6 - w / 2);
  const tanks = g.tanks.filter(onGround).map(tankBox);
  for (const dy of [0, -10, -20, -32, -44]) {
    for (const dx of [0.12, 0.34, -0.2]) {
      const x = fx(ax + w * dx), y = base + dy;
      const b: Box = [x - w / 2 - 2, y - 9, x + w / 2 + 2, y + 11];
      if (!hits(b, tanks)) return [x, y];
    }
  }
  return [fx(ax + w * 0.12), base - 44];
}

/** One banzai group: the ground danger strip along its charge lane and a small squad tag over the lead soldier. */
export function drawBanzaiGroup(ctx: CanvasRenderingContext2D, g: Game, id: number, s: number) {
  const b = g.banzai.find(o => o.id === id);
  if (!b || b.resolved) return;
  squad.length = 0;
  let lead: Trooper | null = null;
  for (const mid of b.members) {
    const t = g.troopers.find(o => o.id === mid && o.alive);
    if (!t) continue;
    if (b.committed && t.state !== 'charging' && t.state !== 'climbing') continue;
    squad.push(t);
    if (!lead || t.x < lead.x) lead = t;
  }
  if (!squad.length || !lead) return;
  const anchor = squadAnchor(g, squad) ?? lead, headY = trooperHeadY(anchor);
  const mode = b.committed ? 2 : 1;
  const label = banzaiLabel(squad.length, b.members.length, mode);
  const w = banzaiTagWidth(ctx, label);
  const [tx, y] = placeSquadTag(g, anchor.x, headY, w);
  // the ground strip is the charge's identity: it stays (barely softened) even when other attacks rank first
  groundStrip(ctx, g, lead, b.committed, Math.max(telA(s), 0.85), squad.length);
  const ax = anchor.x;
  queueLabel(tx, y, w, 14, 1, (lx, ly) => banzaiTag(ctx, lx, ly, label, ax, mode, headY), true);
}
const squad: Trooper[] = [];

/** Squad still mustering at the rally point (no charge yet): its tag only, pointing at a soldier you can see. */
export function drawRallyTag(ctx: CanvasRenderingContext2D, g: Game) {
  // a wind-up squad carries the tag
  for (const b of g.banzai) if (!b.resolved && !b.committed && b.members.some(id => g.troopers.some(t => t.id === id && t.alive))) return;
  squad.length = 0;
  let officer = false;
  for (const t of g.troopers) {
    if (!t.alive || t.commando || t.state !== 'rallied' || t.chargeGroup !== null) continue;
    squad.push(t); officer = officer || t.officer;
  }
  // every mustering soldier is hidden behind armour: no tag pointing at a tank
  const anchor = squadAnchor(g, squad);
  if (!anchor) return;
  const need = officer ? Math.max(2, g.banzaiSize() - 1) : g.banzaiSize();
  // a squad still far from charge strength carries no tag (the signal appears once a charge is near)
  if (squad.length < Math.max(2, need - 1)) return;
  const label = banzaiLabel(Math.min(squad.length, need), need, 0);
  const w = banzaiTagWidth(ctx, label), headY = trooperHeadY(anchor), ax = anchor.x;
  const [tx, y] = placeSquadTag(g, ax, headY, w);
  queueLabel(tx, y, w, 14, 1, (lx, ly) => banzaiTag(ctx, lx, ly, label, ax, 0, headY), true);
}
