// Final grade over everything: relief god rays, blast flash, hit vignette and the last-sandbag edge pulse.
import { H, W } from '../../config.js';
import type { Game } from '../../game.js';
import { clock, hash01, puffCache, reducedMotion } from '../common.js';
import { DevGeom, PLATE_PAD, devGeom } from './device.js';
import { reliefOf } from './plate.js';
import { SUN } from './sun.js';

// Full-canvas vignettes and the relief sun bloom, baked once per canvas size at device resolution
// and blitted pixel-aligned with globalAlpha (a full-canvas radial gradient costs ~1 ms of raster
// per frame; the blit is nearly free).
type OverlayKind = 'vig' | 'alarm' | 'hurt' | 'bloom' | 'crit';

function overlay(gm: DevGeom, kind: OverlayKind): HTMLCanvasElement {
  const key = `ovl:${kind}:${gm.dw}x${gm.dh}`;
  let c = puffCache.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = gm.dw + gm.px * 2; c.height = gm.dh + gm.py * 2;
  const x = c.getContext('2d');
  if (x) {
    x.setTransform(gm.sx, 0, 0, gm.sy, gm.px, gm.py);
    const P = PLATE_PAD;
    if (kind === 'crit') {
      // Critical-state frame: a deep red band hugging the screen edges, gone ~70 px in (the play
      // area stays clean); corners a touch stronger where two bands meet.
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
    } else if (kind === 'bloom') {
      // Golden-hour sun bloom and god rays (drawn additive at the relief strength).
      const bloom = x.createRadialGradient(SUN.x, SUN.y, 10, SUN.x, SUN.y, W * 0.7);
      bloom.addColorStop(0, 'rgba(255,214,130,0.2)'); bloom.addColorStop(0.25, 'rgba(255,160,76,0.06)'); bloom.addColorStop(1, 'rgba(255,120,50,0)');
      x.fillStyle = bloom; x.fillRect(-P, -P, W + P * 2, H + P * 2);
    } else {
      const [cx, cy0, cy1, r0, r1, col] = kind === 'vig' ? [W / 2, H * 0.45, H * 0.5, H * 0.4, H * 0.95, '25,10,20'] as const
        : kind === 'alarm' ? [W / 2, H / 2, H / 2, H * 0.45, H * 0.9, '255,40,70'] as const : [W / 2, H / 2, H / 2, H * 0.3, H * 0.85, '255,40,70'] as const;
      const v = x.createRadialGradient(cx, cy0, r0, cx, cy1, r1);
      v.addColorStop(0, `rgba(${col},0)`); v.addColorStop(1, `rgba(${col},1)`);
      x.fillStyle = v; x.fillRect(-P, -P, W + P * 2, H + P * 2);
    }
  }
  puffCache.set(key, c);
  return c;
}

const CRIT_BAND = 72;

/** The critical-state edge band: four pixel-aligned strips of the baked 'crit' overlay (not the empty middle). */
function blitCrit(ctx: CanvasRenderingContext2D, alpha: number) {
  const gm = devGeom(ctx);
  if (!gm || alpha <= 0.004) return;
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

/** Blits an overlay pixel-aligned under the current transform (falls back to nothing if skewed). */
export function blitOverlay(ctx: CanvasRenderingContext2D, kind: OverlayKind, alpha: number, op: GlobalCompositeOperation = 'source-over') {
  if (alpha <= 0.004) return;
  const gm = devGeom(ctx);
  if (!gm) return;
  const c = overlay(gm, kind);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = op; ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(c, gm.ox - gm.px, gm.oy - gm.py);
  ctx.restore();
}

/**
 * Final grade, drawn over everything (sprites included). Only light that adds to the frame without
 * flattening sprite contrast lives here: the relief sun bloom and god rays, a very light vignette,
 * a short top-level share of the blast flash and the bunker hit flash. Every world-wide tint and
 * wash lives in the baked plate / drawPlateGrade, under the units.
 */
export function drawGrade(ctx: CanvasRenderingContext2D, g: Game, _dusk: number) {
  const relief = reliefOf(g);
  if (relief > 0) {
    // Slow god rays (additive light; the sun bloom and warm wash are drawn under the units).
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,200,120,${0.04 * relief})`;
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
  // (No second full-canvas vignette over the units: the world vignette is baked into the plate.)
  // A short top-level kick of the blast flash (most of it lights the plate behind the units).
  // (In the relief strike the kick is a touch stronger: the carpet landing is the brightest frame.)
  const fl = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (fl > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl * (relief > 0 ? 0.07 : 0.1); ctx.fillStyle = g.flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (g.damageVignette > 0) blitOverlay(ctx, 'hurt', g.damageVignette * 0.5);
  // Last sandbag: the screen edges pulse red (a slow heartbeat), over the world but under the HUD.
  if (g.status === 'active' && g.integrity === 1) {
    const beat = reducedMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 4.2);
    blitCrit(ctx, 0.3 + 0.2 * beat);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
