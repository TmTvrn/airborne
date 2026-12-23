// Edge markers for hostiles that are about to enter from the right.
import { clamp } from '../../../collision.js';
import { W } from '../../../config.js';
import type { Game } from '../../../game.js';
import type { Aircraft, Jet } from '../../../types.js';
import { FONT_DISPLAY, clock } from '../../common.js';
import { JET_HALF, airHalf } from '../airGeometry.js';
import { hazard } from '../glyphs.js';
import { GUN_GEO } from '../helicopter.js';
import { HUD_TOP, frame } from '../frameFlags.js';
import { type IconId, iconGlyph } from '../icons.js';
import { AMBER, INK, PLATE, TEL, TEL_HOT, blink, still } from '../palette.js';
import { markerAlpha, telA, telW } from './ranking.js';
import { candy, chevron, inked } from './shapes.js';

/** Colour per inbound type: jet red, gunship orange, troop helicopter amber, transport sand (a commando carrier: red dagger). */
type Inbound = 'jet' | 'gunship' | 'heli' | 'transport';
const EDGE_COL: Record<Inbound, string> = { jet: TEL, gunship: '#FF8A2A', heli: AMBER, transport: '#F2DDB0' };
/** Altitude bands (flat y0, y1 pairs) already taken at the right edge this frame. */
const taken: number[] = [];
const edgeList: Aircraft[] = [];

/** Small pointed chip on the right edge at an inbound hostile's altitude: chevron + type glyph. */
function edgeChip(ctx: CanvasRenderingContext2D, y: number, id: IconId, col: string, a: number, x = W - 24) {
  ctx.globalAlpha = a;
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - 19, y); ctx.lineTo(x - 11, y - 9); ctx.lineTo(x + 12, y - 9); ctx.lineTo(x + 12, y + 9); ctx.lineTo(x - 11, y + 9); ctx.closePath();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.stroke();
  ctx.fillStyle = PLATE; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.save(); ctx.translate(x + 1.5, y); ctx.scale(0.66, 0.66);
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round';
  iconGlyph(ctx, id);
  ctx.restore();
  const slide = still() ? 0 : (clock * 18) % 5;
  chevron(ctx, x - 25 - slide, y, 7, Math.PI); inked(ctx, col, 2, 2.6);
}

function bandFree(y0: number, y1: number) {
  for (let i = 0; i < taken.length; i += 2) if (y1 > taken[i]! && y0 < taken[i + 1]!) return false;
  return true;
}
/** The nearest free chip altitude to `y0` (above or below anything already at the edge), or NaN. */
function freeAltitude(y0: number) {
  for (let d = 0; d <= 60; d += 4) {
    if (bandFree(y0 - d - 11, y0 - d + 11) && y0 - d >= 20) return y0 - d;
    if (bandFree(y0 + d - 11, y0 + d + 11) && y0 + d <= 486) return y0 + d;
  }
  return NaN;
}

/** Reserves the bands of what already shows at the edge and collects the airframes still to enter. */
function surveyEdge(g: Game) {
  taken.length = 0; edgeList.length = 0;
  for (const c of g.aircraft) {
    if (!c.alive) continue;
    // a jet's own warning (hazard plate, lane, JET label) owns its altitude band
    if (c.kind === 'jet' && c.state === 'warning') { taken.push(c.altitude - 26, c.altitude + 30); continue; }
    const [hw, hh] = airHalf(c);
    const nose = c.x - hw;
    // an airframe already on screen at the edge keeps its own altitude band clear of chips
    if (nose <= W - 8) { if (c.x + hw > W - 50) taken.push(c.y - hh - 4, c.y + hh + 4); continue; }
    if (c.state !== 'dying' && nose < W + 240) edgeList.push(c);
  }
}

function inboundChip(ctx: CanvasRenderingContext2D, c: Aircraft, y: number) {
  const commando = c.kind === 'helicopter' && c.commando && !c.commandoDone;
  const type: Inbound = c.kind === 'transport' ? 'transport' : c.kind === 'jet' ? 'jet' : c.variant === 'gunship' ? 'gunship' : 'heli';
  const half = c.kind === 'transport' ? 92 : c.kind === 'jet' ? JET_HALF : 42;
  const near = 1 - clamp((c.x - half - W) / 240, 0, 1);
  edgeChip(ctx, y, commando ? 'commando' : type, commando ? TEL : EDGE_COL[type], 0.62 + 0.38 * near);
}

/** Inbound hostiles about to enter from the right: an edge chip at their altitude, colour-coded by type. */
export function drawInboundEdge(ctx: CanvasRenderingContext2D, g: Game) {
  surveyEdge(g);
  if (!edgeList.length) return;
  edgeList.sort((p, q) => p.y - q.y);
  ctx.save();
  for (const c of edgeList) {
    const y = freeAltitude(clamp(c.y, 24, 470));
    if (Number.isNaN(y)) continue;
    taken.push(y - 11, y + 11);
    inboundChip(ctx, c, y);
  }
  ctx.restore();
}

/** Off-screen jet: hazard plate at the right edge + its altitude lane (rank 0/1), or a small edge marker. */
export function drawJetInbound(ctx: CanvasRenderingContext2D, j: Jet, s: number) {
  const y = j.altitude;
  const q = 1 - clamp(j.warning / 1.25, 0, 1);
  const on = blink(4 + q * 6, 0.6);
  const a = telA(s);
  ctx.save();
  if (a > 0.04) {
    ctx.globalAlpha = a;
    // altitude lane: candy band growing in from the edge
    const x0 = W - 58, len = 120 + q * 360;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - len, y);
    candy(ctx, telW(s, 2.6), -150, false, 12);
    // lane brackets on the edge
    ctx.beginPath(); ctx.moveTo(W - 6, y - 22); ctx.lineTo(W - 12, y - 22); ctx.lineTo(W - 12, y + 22); ctx.lineTo(W - 6, y + 22);
    inked(ctx, on ? TEL_HOT : TEL, 2.6, 3.4);
    // chevrons sliding in along the lane
    const slide = still() ? 0 : (clock * 46) % 15;
    for (let i = 0; i < 3; i++) {
      const cx = W - 78 - i * 15 - slide;
      chevron(ctx, cx, y, 10, Math.PI); inked(ctx, i === 0 && on ? TEL_HOT : TEL, 3);
    }
    hazard(ctx, W - 38, y - 3, 18 + q * 3, on ? TEL : AMBER, on ? '#FFF8EE' : '#1B110A');
    if (!frame.demo) {
      ctx.font = `900 11px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.strokeText('JET', W - 38, y + 16);
      ctx.fillStyle = '#FFF3EA'; ctx.fillText('JET', W - 38, y + 16);
    }
  }
  const ma = markerAlpha(s);
  if (ma > 0.02) {
    // later jets: a small edge tick at their altitude
    ctx.globalAlpha = ma;
    chevron(ctx, W - 16, y, 9, Math.PI); inked(ctx, on ? TEL_HOT : TEL, 2.6);
    chevron(ctx, W - 24, y, 9, Math.PI); inked(ctx, TEL, 2.6);
  }
  ctx.restore();
}

/**
 * A line's source sits off screen or within 30 px of the right edge: an edge marker (chevron + class
 * glyph) at the clamped point, and the point the line should start from (the marker's tip).
 */
export function edgeSource(ctx: CanvasRenderingContext2D, y: number, id: IconId, hot: boolean, a: number): [number, number] {
  const cy = clamp(y, HUD_TOP + 12, 470);
  ctx.save(); edgeChip(ctx, cy, id, hot ? TEL_HOT : TEL, a); ctx.restore();
  return [W - 43, cy];
}
/** Where a line from (x,y) starts: the point itself, or the edge marker's tip when it sits within 30 px of the right edge. */
function lineSource(x: number, y: number, edgeY: number): [number, number] {
  return x > W - 30 ? [W - 43, clamp(edgeY, HUD_TOP + 12, 470)] : [x, y];
}
export const jetSource = (j: Jet) => lineSource(j.x - JET_HALF + 12, j.y + 6, j.y);
export const gunshipSource = (h: Aircraft) => lineSource(h.x + GUN_GEO.pod[0] - 8, h.y + GUN_GEO.pod[1] + 2, h.y + GUN_GEO.pod[1] + 2);
