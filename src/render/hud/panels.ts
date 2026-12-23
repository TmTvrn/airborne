// Panel furniture: console plates, tabs, wells, floating cards and the call-to-action pill.
import { clamp } from '../../collision.js';
import { cachedLayer } from './layer-cache.js';
import { brassFrame, paintGrain, paintedFace, rivet } from './paint.js';
import { MIN_TEXT, UI, UI_FONT, blink, measure, rr, text } from './theme.js';

/** Tab geometry shared by nameplates and info tabs (riveted over a panel's top edge). */
export const TAB = { size: 8, spacing: 0.7, h: 13, lift: 5 } as const;

/** Brass stencil tab riveted over the panel's top edge (it saves a whole text row inside). */
export function nameplate(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, tint: string = UI.brass) {
  const w = measure(ctx, label, TAB.size, 800, UI_FONT, TAB.spacing) + 12, h = TAB.h;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 0.5, y + 1.5, w, h, 2); ctx.fill();
  const gr = ctx.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, tint === UI.brass ? UI.brassHi : tint); gr.addColorStop(1, tint === UI.brass ? UI.brass : tint);
  ctx.fillStyle = gr; rr(ctx, x, y, w, h, 2); ctx.fill();
  rr(ctx, x, y, w, h, 2); paintGrain(ctx, x, y, w, h, 0.35, Math.round(x));
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 2, y + 1, w - 4, 1);
  ctx.fillStyle = 'rgba(40,22,8,0.3)'; ctx.fillRect(x + 2, y + h - 1.2, w - 4, 1);
  ctx.textBaseline = 'middle';
  text(ctx, label, x + 6, y + h / 2 + 0.5, { size: TAB.size, weight: 800, spacing: TAB.spacing, color: UI.stencil });
  return w;
}

/** Small dark tab riveted over a panel's top edge, right-aligned: status words and key hints.
 *  `parts` lets one tab carry several colours; `fill` turns it into a solid alert tab. A part whose
 *  text is `TAB_DIVIDER` draws a hairline rule with even padding instead of text, so grouped hints
 *  ("AA GUN · AIR | MORTAR · GROUND") never rely on runs of spaces for their spacing. */
export const TAB_DIVIDER = '|';

const TAB_DIV_W = 13;

export function infoTab(ctx: CanvasRenderingContext2D, rightX: number, panelY: number, parts: ReadonlyArray<readonly [string, string]>, fill: string | null = null) {
  const size = MIN_TEXT, sp = 0.6, h = TAB.h, y = panelY - TAB.lift;
  const widths = parts.map(([s]) => s === TAB_DIVIDER ? TAB_DIV_W + sp : measure(ctx, s, size, 800, UI_FONT, sp) + sp);
  const w = widths.reduce((a, b) => a + b, 0) - sp + 12, x = rightX - w;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 0.5, y + 1.5, w, h, 2); ctx.fill();
  ctx.fillStyle = fill ?? '#1A130E'; rr(ctx, x, y, w, h, 2); ctx.fill();
  ctx.strokeStyle = fill ? 'rgba(255,255,255,0.35)' : 'rgba(235,203,139,0.7)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 1.6); ctx.stroke();
  ctx.textBaseline = 'middle';
  let tx = x + 6;
  parts.forEach(([s, col], i) => {
    if (s === TAB_DIVIDER) { ctx.fillStyle = col; ctx.fillRect(Math.round(tx + TAB_DIV_W / 2), y + 3, 1, h - 6); }
    else text(ctx, s, tx, y + h / 2 + 0.5, { size, weight: 800, spacing: sp, color: fill ? UI.ink : col });
    tx += widths[i]!;
  });
}

/** A slim gunmetal plate in a thin brass frame, casting a contact shadow onto the rock. */
export function consolePanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title = '', tint: string = UI.brass) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,5,3,0.32)'; rr(ctx, x - 1, y + 2, w + 2, h + 3, 7); ctx.fill();
  ctx.fillStyle = 'rgba(8,4,2,0.5)'; rr(ctx, x + 1, y + 2.5, w, h, 6); ctx.fill();
  const seed = Math.round(x * 0.7 + y * 0.3);
  brassFrame(ctx, x, y, w, h, 6, UI.brass, seed);
  paintedFace(ctx, x + 2, y + 2, w - 4, h - 4, 4.5, UI.plateTop, UI.plateBot, seed);
  rivet(ctx, x + w - 5.5, y + 5.5, 1.6); rivet(ctx, x + 5.5, y + h - 5.5, 1.6); rivet(ctx, x + w - 5.5, y + h - 5.5, 1.6);
  if (title) nameplate(ctx, x + 9, y - TAB.lift, title, tint);
  else rivet(ctx, x + 5.5, y + 5.5, 1.6);
  ctx.restore();
}

/** The live alarm rim round a console plate; \`title\` keeps the brass tab riveted on top of it. */
export function panelAlert(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha: number, title: string) {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.strokeStyle = '#FF3D6E'; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, w - 2, h - 2, 5.5); ctx.stroke();
  ctx.globalAlpha = 1;
  const top = y - TAB.lift;
  cachedLayer(ctx, `tab:${title}`, title, x + 7, top - 2, x + w, top + TAB.h + 4, c => { nameplate(c, x + 9, top, title); });
}

/** Recessed well (weapon chips, sandbag slots, stat chips). */
export function well(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, edge = 'rgba(255,236,205,0.13)') {
  ctx.fillStyle = UI.well; rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 3.5); ctx.stroke();
  // pressed into the plate: the upper lip shades the floor, the lower lip catches the light
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.moveTo(x + 4, y + 1.5); ctx.lineTo(x + w - 4, y + 1.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,232,190,0.1)';
  ctx.beginPath(); ctx.moveTo(x + 4, y + h + 0.5); ctx.lineTo(x + w - 4, y + h + 0.5); ctx.stroke();
}

/** Recessed LCD well used for the clock. */
export function lcd(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = UI.screen; rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.16)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 3.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.035)'; ctx.fillRect(x + 3, y + 3, w - 6, h * 0.38);
}

/** Soft stacked drop shadow (no shadowBlur) plus a crisp dark keyline just outside the card's edge.
 *  Live aircraft always pass near cards; this makes every overlap read as a deliberate layer. */
export function floatingCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, depth = 1) {
  // depth < 1 keeps the shadow tight under plates pinned to the top edge, so it never spills into the jet lanes
  for (let i = 4; i >= 1; i--) {
    ctx.fillStyle = 'rgba(6,3,2,0.1)'; rr(ctx, x - i * 1.2, y + 1 + i * 1.1 * depth, w + i * 2.4, h + i * 1.6 * depth, r + i * 1.2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(4,2,1,0.45)'; rr(ctx, x, y + 3 * depth, w, h, r); ctx.fill();
  ctx.fillStyle = UI.edge; rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, r + 1.5); ctx.fill();
}

/** Shared call-to-action pill (title, pause, victory and defeat all use it). While `progress`
 *  is below 1 the button is still arming: its fill sweeps across and the label is dimmed. */
export function drawCtaPill(ctx: CanvasRenderingContext2D, label: string, cx: number, cy: number, accent: string, alpha: number, progress = 1, minW = 210, ph = 32) {
  ctx.save();
  ctx.globalAlpha = alpha; ctx.textBaseline = 'middle';
  const fs = ph >= 32 ? 12.5 : 11.5;
  const tw = measure(ctx, label, fs, 800, UI_FONT, 1.6);
  const pw = Math.max(minW, tw + 64), x = cx - pw / 2, y = cy - ph / 2;
  const ready = progress >= 1;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 1, y + 3, pw, ph, ph / 2); ctx.fill();
  ctx.fillStyle = '#1B130E'; rr(ctx, x, y, pw, ph, ph / 2); ctx.fill();
  ctx.save(); rr(ctx, x, y, pw, ph, ph / 2); ctx.clip();
  if (ready) { ctx.globalAlpha = alpha * (0.16 + 0.1 * blink(3.5)); ctx.fillStyle = accent; ctx.fillRect(x, y, pw, ph); }
  ctx.globalAlpha = alpha; ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x, y, pw, ph * 0.45);
  ctx.restore();
  ctx.strokeStyle = ready ? accent : 'rgba(255,247,234,0.3)'; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, pw - 2, ph - 2, ph / 2 - 1); ctx.stroke();
  if (!ready) {
    // arming: a charge bar fills along the pill's lower lip until the click is live
    const bx = x + ph / 2, bw = pw - ph;
    ctx.fillStyle = 'rgba(255,247,234,0.12)'; rr(ctx, bx, y + ph - 6.5, bw, 2.5, 1.25); ctx.fill();
    ctx.fillStyle = accent; rr(ctx, bx, y + ph - 6.5, Math.max(2.5, bw * clamp(progress, 0, 1)), 2.5, 1.25); ctx.fill();
  }
  const chev = ready ? accent : 'rgba(255,247,234,0.3)';
  ctx.fillStyle = chev;
  for (const side of [-1, 1] as const) {
    const ex = side < 0 ? x + 17 : x + pw - 17;
    ctx.beginPath(); ctx.moveTo(ex - side * 3, cy - 4.5); ctx.lineTo(ex + side * 2, cy); ctx.lineTo(ex - side * 3, cy + 4.5); ctx.closePath(); ctx.fill();
  }
  text(ctx, label, cx, cy + (ready ? 0.5 : -0.5), { size: fs, weight: 800, spacing: 1.6, color: ready ? UI.cta : 'rgba(255,247,234,0.72)', align: 'center' });
  ctx.restore();
}
