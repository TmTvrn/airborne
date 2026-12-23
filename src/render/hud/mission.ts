// Console: mission clock and phase pips.
import { clamp } from '../../collision.js';
import { COLORS, MISSION_SECONDS, PHASES } from '../../config.js';
import type { Game } from '../../game.js';
import { lcdDigits } from './clock.js';
import { consolePanel, lcd, panelAlert } from './panels.js';
import { MIN_TEXT, UI, UI_DISPLAY, UI_FONT, blink, fmt, measure, text } from './theme.js';

function phaseProgress(g: Game, i: number) {
  const s = PHASES[i]!.start, e = PHASES[i + 1]?.start ?? MISSION_SECONDS;
  return clamp((g.elapsed - s) / (e - s), 0, 1);
}

const PIPS = { gap: 3, h: 6, skew: 2.5 } as const;

const MIS = { lcdX: 8, lcdY: 12, lcdW: 84, lcdH: 38, colX: 101, pipY: 40 } as const;

function pipPath(ctx: CanvasRenderingContext2D, bx: number, py: number, fx0: number, fx1: number) {
  const { skew, h } = PIPS;
  ctx.beginPath();
  ctx.moveTo(bx + fx0 + skew, py); ctx.lineTo(bx + fx1 + skew, py); ctx.lineTo(bx + fx1, py + h); ctx.lineTo(bx + fx0, py + h); ctx.closePath();
}

function pipGeometry(x: number, w: number) {
  const n = PHASES.length, px = x + MIS.colX, segW = (x + w - 9 - px - PIPS.skew - PIPS.gap * (n - 1)) / n;
  return { n, px, segW };
}

export function missionChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
  consolePanel(c, x, y, w, h, title);
  lcd(c, x + MIS.lcdX, y + MIS.lcdY, MIS.lcdW, MIS.lcdH);
  const { n, px, segW } = pipGeometry(x, w), py = y + MIS.pipY;
  for (let i = 0; i < n; i++) {
    const bx = px + i * (segW + PIPS.gap);
    c.fillStyle = 'rgba(0,0,0,0.5)'; pipPath(c, bx, py, 0, segW); c.fill();
    c.strokeStyle = 'rgba(255,230,190,0.16)'; c.lineWidth = 1; pipPath(c, bx, py, 0, segW); c.stroke();
  }
}

export function missionModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  const lost = g.status === 'lost', relief = g.status === 'relief', won = relief && g.reliefPhase >= 2;
  const remain = Math.max(0, Math.ceil(MISSION_SECONDS - g.elapsed));
  const finalPush = g.status === 'active' && remain <= 30;
  if (lost) panelAlert(ctx, x, y, w, h, 0.55, 'MISSION');
  ctx.textBaseline = 'middle';
  const sx = x + MIS.lcdX, sy = y + MIS.lcdY, sw = MIS.lcdW, sh = MIS.lcdH;
  let digits = fmt(remain), col: string = UI.amber;
  if (relief) { digits = fmt(MISSION_SECONDS); col = COLORS.relief; }
  else if (lost) { digits = fmt(g.heldFor); col = COLORS.critical; }
  else if (finalPush) col = blink(7) > 0.5 ? COLORS.relief : UI.text;
  lcdDigits(ctx, digits, sx + sw / 2, sy + sh / 2 + 5, 23, col);
  text(ctx, relief || lost ? 'TIME HELD' : 'T-MINUS', sx + 6, sy + 7, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: UI.lcdLabel });

  const rx = x + MIS.colX, rw = x + w - 9 - rx;
  let l1: string, l2: string, l3: string, c2: string = UI.text, c3: string = UI.label;
  if (relief) {
    l1 = 'STATUS'; l2 = won ? 'MISSION COMPLETE' : 'RELIEF INBOUND'; c2 = won ? COLORS.relief : UI.amber;
    l3 = won ? 'ALL CLEAR' : 'STRIKE WING'; c3 = won ? COLORS.relief : UI.label;
  } else if (lost) {
    l1 = 'STATUS'; l2 = 'POSITION LOST'; c2 = COLORS.critical; l3 = `${fmt(Math.ceil(MISSION_SECONDS - g.heldFor))} SHORT`; c3 = '#FF8FA8';
  } else {
    const idx = Math.max(0, g.phaseIndex), next = PHASES[idx + 1];
    l1 = `PHASE ${idx + 1}/${PHASES.length}`; l2 = PHASES[idx]!.name;
    l3 = next ? `NEXT ${fmt(next.start - g.elapsed)}` : 'FINAL STAND';
    if (!next) c3 = finalPush ? COLORS.relief : UI.amber;
  }
  const l1w = measure(ctx, l1, 8, 800, UI_FONT, 0.6);
  text(ctx, l1, rx, y + 16, { size: 8, weight: 800, spacing: 0.6, color: UI.label });
  text(ctx, l3, x + w - 9, y + 16, { size: 8, weight: 800, spacing: 0.6, color: c3, align: 'right', maxW: rw - l1w - 6 });
  text(ctx, l2, rx, y + 29.5, { size: 13, weight: 800, spacing: 0.3, color: c2, maxW: rw, family: UI_DISPLAY });

  // Phase pips: skewed armour segments, one per phase (wells are in the cached chrome).
  const { n, px, segW } = pipGeometry(x, w), py = y + MIS.pipY, skew = PIPS.skew;
  const cur = Math.max(0, g.phaseIndex);
  for (let i = 0; i < n; i++) {
    const k = relief ? 1 : phaseProgress(g, i), bx = px + i * (segW + PIPS.gap);
    let fill: string = UI.brass;
    if (relief) fill = COLORS.relief;
    else if (lost && i === cur) fill = COLORS.critical;
    else if (i === cur) fill = UI.amber;
    else if (lost) fill = 'rgba(195,154,86,0.55)';
    if (k > 0) { ctx.fillStyle = fill; pipPath(ctx, bx, py, 0, Math.max(skew, segW * k)); ctx.fill(); }
    if (i === cur && !relief && !lost && k > 0 && k < 1) {
      ctx.fillStyle = `rgba(255,250,230,${0.55 + 0.45 * blink(8)})`; ctx.fillRect(bx + segW * k + skew * 0.5 - 1, py - 1, 2, PIPS.h + 2);
    }
  }
}
