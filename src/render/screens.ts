// Full-screen overlays over the live battlefield: the pause plate, and the title card (hud/title.ts).
import { COLORS, GROUND_Y, W } from '../config.js';
import { pressVerb } from './common.js';
import { cachedLayer } from './hud/layer-cache.js';
import { controlRows, keyRow } from './hud/controls.js';
import { consolePanel, drawCtaPill, floatingCard } from './hud/panels.js';
import { CONSOLE_TOP, UI, UI_DISPLAY, rr, text } from './hud/theme.js';

export { drawTitle } from './hud/title.js';

const CARD = { w: 380, h: 166, y: 150 } as const;

/** The pause card (baked): heading and a controls reminder. */
function paintPauseCard(ctx: CanvasRenderingContext2D) {
  ctx.textBaseline = 'middle';
  const { w: pw, h: ph, y: py } = CARD, px = W / 2 - pw / 2;
  floatingCard(ctx, px, py, pw, ph, 6);
  consolePanel(ctx, px, py, pw, ph, 'STANDBY');
  text(ctx, 'PAUSED', W / 2, py + 34, { size: 32, weight: 900, family: UI_DISPLAY, spacing: 2, color: UI.text, align: 'center', outline: 'rgba(10,5,3,0.85)', outlineW: 4 });
  text(ctx, 'The battle waits for you.', W / 2, py + 59, { size: 11, weight: 600, color: UI.label, align: 'center' });
  // Controls reminder: two columns of keycaps in a recessed well.
  const wx = px + 12, ww = pw - 24, wy = py + 72, wh = 44;
  ctx.fillStyle = UI.well; rr(ctx, wx, wy, ww, wh, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,205,0.13)'; ctx.lineWidth = 1; rr(ctx, wx + 0.5, wy + 0.5, ww - 1, wh - 1, 3.5); ctx.stroke();
  controlRows().forEach((r, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const cx = wx + 10 + col * (ww / 2), cy = wy + 13 + row * 18;
    keyRow(ctx, col === 0 ? cx : cx + 4, cy, { keys: r.keys, action: r.action, done: null }, cx + ww / 2 - 18);
  });
}

let dim: CanvasGradient | null = null;

export function drawPaused(ctx: CanvasRenderingContext2D) {
  ctx.save();
  // Dim the battlefield only (fading out over the bedrock); the console stays readable underneath.
  if (!dim) {
    dim = ctx.createLinearGradient(0, GROUND_Y, 0, CONSOLE_TOP);
    dim.addColorStop(0, 'rgba(14,9,6,0.55)'); dim.addColorStop(1, 'rgba(14,9,6,0)');
  }
  ctx.fillStyle = 'rgba(14,9,6,0.55)'; ctx.fillRect(0, 0, W, GROUND_Y);
  ctx.fillStyle = dim; ctx.fillRect(0, GROUND_Y, W, CONSOLE_TOP - GROUND_Y);
  const x = W / 2 - CARD.w / 2;
  cachedLayer(ctx, 'paused', 'card', x - 10, CARD.y - 10, x + CARD.w + 10, CARD.y + CARD.h + 14, paintPauseCard);
  ctx.textBaseline = 'middle';
  drawCtaPill(ctx, `${pressVerb()} TO RESUME`, W / 2, CARD.y + 138, COLORS.friendly, 1, 1, 200);
  ctx.restore();
}
