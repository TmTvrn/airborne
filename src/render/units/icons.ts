// Threat-type pictograms and the chips that carry them.
import type { ThreatKind } from '../../game.js';
import { TAU } from '../common.js';
import { CREAM, INK, PLATE, TEL, TEL_HOT } from './palette.js';

// Threat-type pictograms for the pit indicator, so the player sees *what* is coming.
export type IconId = 'jet' | 'tank' | 'banzai' | 'commando' | 'mine' | 'gunship' | 'heli' | 'transport';
export const ICON_OF: Record<ThreatKind, IconId> = {
  jet: 'jet', missile: 'jet', tank: 'tank', shell: 'tank', gunship: 'gunship', rocket: 'gunship', banzai: 'banzai', commando: 'commando', mine: 'mine'
};
/** Fills the current path (and, for an outline pass, strokes it `grow` wide). */
function solid(ctx: CanvasRenderingContext2D, grow: number) { ctx.fill(); if (grow > 0) { ctx.lineWidth = grow; ctx.stroke(); } }
function line(ctx: CanvasRenderingContext2D, width: number, grow: number) { ctx.lineWidth = width + grow; ctx.stroke(); }

type Painter = (ctx: CanvasRenderingContext2D, grow: number) => void;
const PAINTERS: Record<IconId, Painter> = {
  jet: (ctx, grow) => {
    ctx.beginPath();
    ctx.moveTo(-8, 0.4); ctx.lineTo(1, -1.8); ctx.lineTo(4.4, -6.4); ctx.lineTo(6.8, -6.4); ctx.lineTo(6, -1.4); ctx.lineTo(8, -0.6); ctx.lineTo(8, 1.4);
    ctx.lineTo(1.6, 1.8); ctx.lineTo(4.6, 6.4); ctx.lineTo(2, 6.4); ctx.lineTo(-2.4, 1.6); ctx.closePath(); solid(ctx, grow);
  },
  tank: (ctx, grow) => {
    ctx.beginPath(); ctx.roundRect(-7, 0.4, 14, 5, 2); ctx.roundRect(-2.6, -3.8, 7.6, 4.6, 1.6); solid(ctx, grow);
    ctx.beginPath(); ctx.moveTo(-1.6, -2); ctx.lineTo(-8.4, -4.4); line(ctx, 1.8, grow);
  },
  banzai: (ctx, grow) => {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) { const x = -5 + i * 5; ctx.moveTo(x + 3.2, -4.6); ctx.lineTo(x - 1, 0); ctx.lineTo(x + 3.2, 4.6); }
    line(ctx, 2.2, grow);
  },
  commando: (ctx, grow) => {
    // dagger
    ctx.beginPath(); ctx.moveTo(-7.5, 3.8); ctx.lineTo(3, -6.2); ctx.lineTo(4.2, -5); ctx.lineTo(-5.8, 5.4); ctx.closePath(); solid(ctx, grow);
    ctx.beginPath(); ctx.moveTo(1.4, -0.6); ctx.lineTo(5.6, 3.6); ctx.moveTo(3.6, 1.6); ctx.lineTo(7, 5); line(ctx, 2, grow);
  },
  mine: (ctx, grow) => {
    ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, TAU); solid(ctx, grow);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.moveTo(Math.cos(a) * 3.4, Math.sin(a) * 3.4); ctx.lineTo(Math.cos(a) * 6.6, Math.sin(a) * 6.6); }
    line(ctx, 1.5, grow);
  },
  heli: (ctx, grow) => {
    // troop helicopter: round cabin, tail boom, rotor bar, skids
    ctx.beginPath(); ctx.ellipse(-2.4, 0.6, 5.8, 3.8, 0, 0, TAU); solid(ctx, grow);
    ctx.beginPath(); ctx.moveTo(2, -1.2); ctx.lineTo(8, -2.6); ctx.lineTo(8, 0.4); ctx.lineTo(2, 1.6); ctx.closePath(); solid(ctx, grow);
    ctx.beginPath(); ctx.moveTo(-8.4, -5.2); ctx.lineTo(5, -5.2); ctx.moveTo(-2, -5.2); ctx.lineTo(-2, -3); ctx.moveTo(-7, 6); ctx.lineTo(2.4, 6); line(ctx, 1.6, grow);
  },
  transport: (ctx, grow) => {
    // cargo transport: long body, high wing, tall fin
    ctx.beginPath(); ctx.moveTo(-8.4, 1.6); ctx.quadraticCurveTo(-8, -1.6, -4.6, -1.8); ctx.lineTo(4.6, -1.6); ctx.lineTo(7, -6.6); ctx.lineTo(8.6, -6.6); ctx.lineTo(8.4, 0.6); ctx.lineTo(-6, 3.2); ctx.closePath(); solid(ctx, grow);
    ctx.beginPath(); ctx.moveTo(-5.6, -3.4); ctx.lineTo(3.6, -3.4); line(ctx, 1.8, grow);
  },
  gunship: (ctx, grow) => {
    // gunship: slim body, stub wing with a pod, rotor bar
    ctx.beginPath(); ctx.moveTo(-8, 1.8); ctx.quadraticCurveTo(-6, -2.2, -1, -2.2); ctx.lineTo(3, -1); ctx.lineTo(8, -0.4); ctx.lineTo(8, 1.2); ctx.lineTo(1, 2.4); ctx.lineTo(-6, 3); ctx.closePath(); solid(ctx, grow);
    ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(6, -5); ctx.moveTo(-1.5, -5); ctx.lineTo(-1.5, -2.2); line(ctx, 1.7, grow);
    ctx.beginPath(); ctx.roundRect(-4.5, 3.6, 7, 2.6, 1.2); solid(ctx, grow);
  },
};

/**
 * Pictogram in a 16x16 box centred at the origin; fill and stroke are preset by the caller. `grow` > 0 draws
 * its silhouette grown by grow/2 px instead (every fill also stroked, every stroke widened): an outline pass.
 */
export function iconGlyph(ctx: CanvasRenderingContext2D, id: IconId, grow = 0) { PAINTERS[id](ctx, grow); }

/** One pictogram chip: dark plate, coloured frame, cream glyph. `size` is the chip's edge in px. */
function iconChip(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, id: IconId, edge: string) {
  const h = size / 2;
  ctx.fillStyle = PLATE; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(x - h, y - h, size, size, 4); ctx.stroke(); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = size > 20 ? 2.2 : 1.6; ctx.stroke();
  ctx.save(); ctx.translate(x, y); const k = size / 22; ctx.scale(k, k);
  ctx.fillStyle = CREAM; ctx.strokeStyle = CREAM; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  iconGlyph(ctx, id);
  ctx.restore();
}

/** Commando: the dagger chip (the small form of the COMMANDO plate). */
export function daggerChip(ctx: CanvasRenderingContext2D, x: number, y: number, hot: boolean) {
  iconChip(ctx, x, y, 17, 'commando', hot ? TEL_HOT : TEL);
}
