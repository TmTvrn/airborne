// The ashen grade of a lost ridge (world only, under every unit).
import { GROUND_Y, H, W } from '../../config.js';
import type { Game } from '../../game.js';
import { CONSOLE_TOP, ease, still } from '../hud/theme.js';
import { SUN } from './sun.js';

/**
 * Status tint for the world only, drawn by the compositor right after drawPlateGrade and BEFORE any
 * unit (inside the shake transform, hence the overscan). On defeat the painted ridge, sky and bedrock
 * take a dark plum-ash grade while tanks, infantry, fire and the HUD keep their full contrast on top.
 */
export function drawStatusUnderlay(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'lost') return;
  const k = still() ? 1 : ease(g.statusTimer / 0.6);
  if (k <= 0.01) return;
  ctx.save();
  const o = 24, gy = GROUND_Y + 8;
  // Multiply keeps the painted light and shadow; the tint fades out across the bedrock band so there
  // is no hard seam above the console.
  const r1 = Math.round(255 - 32 * k), g1 = Math.round(255 - 96 * k), b1 = Math.round(255 - 84 * k), tint = `rgb(${r1},${g1},${b1})`;
  ctx.globalCompositeOperation = 'multiply';
  // Sky and ridge: a cool ash-rose multiply (not a red one: red-on-red would swallow the hostile rims). The
  // setting sun is held out of the grade (identity at the disc, full tint by its halo) so it stays a bright,
  // readable disc burning through the pall.
  const sky = ctx.createRadialGradient(SUN.x, SUN.y, SUN.r, SUN.x, SUN.y, SUN.r * 3.2);
  sky.addColorStop(0, `rgb(255,${Math.round(255 - 18 * k)},${Math.round(255 - 60 * k)})`);
  sky.addColorStop(0.35, `rgb(255,${Math.round(255 - 70 * k)},${Math.round(255 - 90 * k)})`);
  sky.addColorStop(1, tint);
  ctx.fillStyle = sky; ctx.fillRect(-o, -o, W + o * 2, gy + o);
  const grade = ctx.createLinearGradient(0, gy, 0, CONSOLE_TOP);
  grade.addColorStop(0, tint); grade.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = grade; ctx.fillRect(-o, gy, W + o * 2, CONSOLE_TOP - gy);
  ctx.globalCompositeOperation = 'source-over';
  // An ashen wash, heaviest toward the edges: it drains the dusk's colour so the grade reads as a still,
  // sombre plum-ash pall rather than a vivid red (hostile red rims and dark gunships must still separate
  // from it), and the figures in the middle ground pop forward. (One
  // plain alpha fill: a 'saturation' blend pass looked similar but cost ~4 fps under software raster.)
  const v = ctx.createRadialGradient(W / 2, 300, 120, W / 2, 300, 640);
  v.addColorStop(0, `rgba(66,52,60,${0.3 * k})`); v.addColorStop(0.55, `rgba(50,36,44,${0.4 * k})`); v.addColorStop(1, `rgba(28,12,20,${0.6 * k})`);
  ctx.fillStyle = v; ctx.fillRect(-o, -o, W + o * 2, H + o * 2);
  // Give the disc back the light the edge vignette took (a soft screen glow, no hard rim).
  const sun = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, SUN.r * 2.2);
  sun.addColorStop(0, `rgba(255,206,130,${0.4 * k})`); sun.addColorStop(0.45, `rgba(255,160,96,${0.2 * k})`); sun.addColorStop(1, 'rgba(255,130,80,0)');
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = sun; ctx.fillRect(SUN.x - SUN.r * 2.2, SUN.y - SUN.r * 2.2, SUN.r * 4.4, SUN.r * 4.4);
  ctx.restore();
}
