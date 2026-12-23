// The ashen grade of a lost ridge (world only, under every unit).
import { GROUND_Y, H, W } from '../../config.js';
import type { Game } from '../../game.js';
import { CONSOLE_TOP, ease, still } from '../hud/theme.js';
import { SUN } from './sun.js';

/** The grade's gradients at strength \`k\`; they only change during the short fade-in. */
function buildGrade(ctx: CanvasRenderingContext2D, k: number) {
  const tint = `rgb(${Math.round(255 - 32 * k)},${Math.round(255 - 96 * k)},${Math.round(255 - 84 * k)})`;
  // Sky and ridge: a cool ash-rose multiply (red on red would swallow the hostile rims). The setting
  // sun is held out of it, so it stays a bright disc burning through the pall.
  const sky = ctx.createRadialGradient(SUN.x, SUN.y, SUN.r, SUN.x, SUN.y, SUN.r * 3.2);
  sky.addColorStop(0, `rgb(255,${Math.round(255 - 18 * k)},${Math.round(255 - 60 * k)})`);
  sky.addColorStop(0.35, `rgb(255,${Math.round(255 - 70 * k)},${Math.round(255 - 90 * k)})`);
  sky.addColorStop(1, tint);
  // The tint fades out across the bedrock band so there is no hard seam above the console.
  const bedrock = ctx.createLinearGradient(0, GRADE_Y, 0, CONSOLE_TOP);
  bedrock.addColorStop(0, tint); bedrock.addColorStop(1, '#FFFFFF');
  // An ashen wash, heaviest toward the edges, drains the dusk's colour so figures in the middle pop.
  // (A plain alpha fill: a 'saturation' blend looked similar and cost far more under software raster.)
  const ash = ctx.createRadialGradient(W / 2, 300, 120, W / 2, 300, 640);
  ash.addColorStop(0, `rgba(66,52,60,${0.3 * k})`); ash.addColorStop(0.55, `rgba(50,36,44,${0.4 * k})`); ash.addColorStop(1, `rgba(28,12,20,${0.6 * k})`);
  // Gives the sun disc back the light the edge wash took.
  const glow = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, SUN.r * 2.2);
  glow.addColorStop(0, `rgba(255,206,130,${0.4 * k})`); glow.addColorStop(0.45, `rgba(255,160,96,${0.2 * k})`); glow.addColorStop(1, 'rgba(255,130,80,0)');
  return { k, sky, bedrock, ash, glow };
}
let grade: ReturnType<typeof buildGrade> | null = null;

/** Top of the bedrock fade, and the overscan that covers the camera shake. */
const GRADE_Y = GROUND_Y + 8, OVER = 24;

/**
 * On defeat the painted ridge, sky and bedrock take a dark plum-ash grade, drawn before any unit so
 * tanks, infantry, fire and the HUD keep their full contrast on top.
 */
export function drawStatusUnderlay(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'lost') return;
  const k = still() ? 1 : ease(g.statusTimer / 0.6);
  if (k <= 0.01) return;
  if (grade?.k !== k) grade = buildGrade(ctx, k);
  ctx.save();
  // Multiply keeps the painted light and shadow.
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = grade.sky; ctx.fillRect(-OVER, -OVER, W + OVER * 2, GRADE_Y + OVER);
  ctx.fillStyle = grade.bedrock; ctx.fillRect(-OVER, GRADE_Y, W + OVER * 2, CONSOLE_TOP - GRADE_Y);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = grade.ash; ctx.fillRect(-OVER, -OVER, W + OVER * 2, H + OVER * 2);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = grade.glow; ctx.fillRect(SUN.x - SUN.r * 2.2, SUN.y - SUN.r * 2.2, SUN.r * 4.4, SUN.r * 4.4);
  ctx.restore();
}
