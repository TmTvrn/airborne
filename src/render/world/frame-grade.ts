// Final grade over everything: relief god rays, blast flash, hit vignette and the last-sandbag edge
// pulse. World-wide tints live under the units (plate.ts, live-grade.ts) so sprites keep contrast.
import { H, W } from '../../config.js';
import type { Game } from '../../game.js';
import { clock, hash01, reducedMotion } from '../common.js';
import { PLATE_PAD, devGeom, type DevGeom } from './device.js';
import { reliefOf } from './plate.js';
import { SUN } from './sun.js';

type OverlayKind = 'hurt' | 'bloom' | 'crit';
/** Width of the critical-state edge band. */
const CRIT_BAND = 72;
/** One canvas per kind, re-baked in place when the frame size changes. */
const overlays = new Map<OverlayKind, HTMLCanvasElement>();

export function resetOverlayCache() { overlays.clear(); }

function paintOverlay(x: CanvasRenderingContext2D, kind: OverlayKind) {
  const P = PLATE_PAD;
  if (kind === 'crit') {
    // A deep red band hugging the screen edges; the play area stays clean.
    const B = CRIT_BAND, col = '214,22,34';
    const band = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const gr = x.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, `rgba(${col},0.95)`); gr.addColorStop(0.3, `rgba(${col},0.5)`); gr.addColorStop(0.65, `rgba(${col},0.14)`); gr.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = gr; x.fillRect(rx, ry, rw, rh);
    };
    band(0, 0, 0, B, -P, -P, W + P * 2, B + P);
    band(0, H, 0, H - B, -P, H - B, W + P * 2, B + P);
    band(0, 0, B, 0, -P, -P, B + P, H + P * 2);
    band(W, 0, W - B, 0, W - B, -P, B + P, H + P * 2);
    return;
  }
  let gr: CanvasGradient;
  if (kind === 'bloom') {
    gr = x.createRadialGradient(SUN.x, SUN.y, 10, SUN.x, SUN.y, W * 0.7);
    gr.addColorStop(0, 'rgba(255,214,130,0.2)'); gr.addColorStop(0.25, 'rgba(255,160,76,0.06)'); gr.addColorStop(1, 'rgba(255,120,50,0)');
  } else {
    gr = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
    gr.addColorStop(0, 'rgba(255,40,70,0)'); gr.addColorStop(1, 'rgba(255,40,70,1)');
  }
  x.fillStyle = gr; x.fillRect(-P, -P, W + P * 2, H + P * 2);
}

function overlay(gm: DevGeom, kind: OverlayKind): HTMLCanvasElement {
  const w = gm.dw + gm.px * 2, h = gm.dh + gm.py * 2;
  let c = overlays.get(kind);
  if (c && c.width === w && c.height === h) return c;
  c ??= document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (x) { x.setTransform(gm.sx, 0, 0, gm.sy, gm.px, gm.py); paintOverlay(x, kind); }
  overlays.set(kind, c);
  return c;
}

/** The critical-state edge band: four pixel-aligned strips of the baked 'crit' overlay (not the empty middle). */
function blitCrit(ctx: CanvasRenderingContext2D, alpha: number) {
  const gm = devGeom(ctx);
  if (alpha <= 0.004) return;
  const c = overlay(gm, 'crit'), bw = Math.ceil(CRIT_BAND * gm.sx) + gm.px, bh = Math.ceil(CRIT_BAND * gm.sy) + gm.py;
  const ox = gm.ox - gm.px, oy = gm.oy - gm.py, cw = c.width, ch = c.height;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(c, 0, 0, cw, bh, ox, oy, cw, bh);
  ctx.drawImage(c, 0, ch - bh, cw, bh, ox, oy + ch - bh, cw, bh);
  ctx.drawImage(c, 0, bh, bw, ch - bh * 2, ox, oy + bh, bw, ch - bh * 2);
  ctx.drawImage(c, cw - bw, bh, bw, ch - bh * 2, ox + cw - bw, oy + bh, bw, ch - bh * 2);
  ctx.restore();
}

/** Blits an overlay pixel-aligned under the current transform. */
export function blitOverlay(ctx: CanvasRenderingContext2D, kind: OverlayKind, alpha: number, op: GlobalCompositeOperation = 'source-over') {
  if (alpha <= 0.004) return;
  const gm = devGeom(ctx);
  const c = overlay(gm, kind);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = op; ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(c, gm.ox - gm.px, gm.oy - gm.py);
  ctx.restore();
}

/** Slow god rays fanning from the setting sun (additive). */
function drawGodRays(ctx: CanvasRenderingContext2D, relief: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.04 * relief;
  ctx.fillStyle = '#FFC878';
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a0 = Math.PI * (0.98 + i * 0.075) + Math.sin(clock * 0.21 + i * 1.3) * 0.02;
    const a1 = a0 + 0.028 + 0.02 * hash01(i * 3.7);
    ctx.moveTo(SUN.x, SUN.y);
    ctx.lineTo(SUN.x + Math.cos(a0) * 1300, SUN.y + Math.sin(a0) * 1300);
    ctx.lineTo(SUN.x + Math.cos(a1) * 1300, SUN.y + Math.sin(a1) * 1300);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

/** Drawn over everything but the HUD: only light that does not flatten sprite contrast. */
export function drawGrade(ctx: CanvasRenderingContext2D, g: Game) {
  const relief = reliefOf(g);
  if (relief > 0) drawGodRays(ctx, relief);
  // A short kick of the blast flash (most of it lights the plate behind the units). Damped in the
  // relief strike so the carpet does not bleach the frame.
  const flash = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (flash > 0.01) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = flash * (relief > 0 ? 0.07 : 0.1);
    ctx.fillStyle = g.flashColor; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  if (g.damageVignette > 0) blitOverlay(ctx, 'hurt', g.damageVignette * 0.5);
  // Last sandbag: the screen edges pulse red like a slow heartbeat.
  if (g.status === 'active' && g.integrity === 1) {
    const beat = reducedMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 4.2);
    blitCrit(ctx, 0.2 + 0.18 * beat);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
