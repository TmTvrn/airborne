// Console: mission clock and phase pips.
import { clamp } from '../../collision.js';
import { COLORS, MISSION_SECONDS, PHASES } from '../../config.js';
import type { Game } from '../../game.js';
import { clockDigits } from './clock.js';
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

/** Status lines beside the clock: (label, headline, note) and the colours of the last two. */
function missionReadout(g: Game, finalPush: boolean): readonly [string, string, string, string, string] {
  if (g.status === 'relief') {
    return g.reliefPhase >= 2 ? ['STATUS', 'MISSION COMPLETE', 'ALL CLEAR', COLORS.relief, COLORS.relief]
      : ['STATUS', 'RELIEF INBOUND', 'STRIKE WING', UI.amber, UI.label];
  }
  if (g.status === 'lost') return ['STATUS', 'POSITION LOST', `${fmt(Math.ceil(MISSION_SECONDS - g.heldFor))} SHORT`, COLORS.critical, '#FF8FA8'];
  const i = Math.max(0, g.phaseIndex), next = PHASES[i + 1];
  const note = next ? `NEXT ${fmt(next.start - g.elapsed)}` : 'FINAL STAND';
  return [`PHASE ${i + 1}/${PHASES.length}`, PHASES[i]!.name, note, UI.text, next ? UI.label : finalPush ? COLORS.relief : UI.amber];
}

function drawClock(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, remain: number, finalPush: boolean) {
  const sx = x + MIS.lcdX, sy = y + MIS.lcdY;
  let seconds = remain, color: string = UI.amber;
  if (g.status === 'relief') { seconds = MISSION_SECONDS; color = COLORS.relief; }
  else if (g.status === 'lost') { seconds = g.heldFor; color = COLORS.critical; }
  else if (finalPush) color = blink(7) > 0.5 ? COLORS.relief : UI.text;
  clockDigits(ctx, fmt(seconds), sx + MIS.lcdW / 2, sy + MIS.lcdH / 2 + 5, 23, color);
  text(ctx, g.status === 'active' ? 'T-MINUS' : 'TIME HELD', sx + 6, sy + 7, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: UI.lcdLabel });
}

/** Skewed armour segments, one per phase (their wells are in the cached chrome). */
function drawPips(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number) {
  const { n, px, segW } = pipGeometry(x, w), py = y + MIS.pipY;
  const relief = g.status === 'relief', lost = g.status === 'lost', current = Math.max(0, g.phaseIndex);
  for (let i = 0; i < n; i++) {
    const k = relief ? 1 : phaseProgress(g, i), bx = px + i * (segW + PIPS.gap);
    if (k <= 0) continue;
    ctx.fillStyle = relief ? COLORS.relief : i === current ? (lost ? COLORS.critical : UI.amber) : lost ? 'rgba(195,154,86,0.55)' : UI.brass;
    pipPath(ctx, bx, py, 0, Math.max(PIPS.skew, segW * k)); ctx.fill();
    if (i === current && !relief && !lost && k < 1) {
      ctx.globalAlpha = 0.55 + 0.45 * blink(8);
      ctx.fillStyle = '#FFFAE6'; ctx.fillRect(bx + segW * k + PIPS.skew * 0.5 - 1, py - 1, 2, PIPS.h + 2);
      ctx.globalAlpha = 1;
    }
  }
}

export function missionModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  const remain = Math.max(0, Math.ceil(MISSION_SECONDS - g.elapsed));
  const finalPush = g.status === 'active' && remain <= 30;
  if (g.status === 'lost') panelAlert(ctx, x, y, w, h, 0.55, 'MISSION');
  ctx.textBaseline = 'middle';
  drawClock(ctx, g, x, y, remain, finalPush);
  const rx = x + MIS.colX, rw = x + w - 9 - rx;
  const [label, headline, note, headlineColor, noteColor] = missionReadout(g, finalPush);
  const labelW = measure(ctx, label, 8, 800, UI_FONT, 0.6);
  text(ctx, label, rx, y + 16, { size: 8, weight: 800, spacing: 0.6, color: UI.label });
  text(ctx, note, x + w - 9, y + 16, { size: 8, weight: 800, spacing: 0.6, color: noteColor, align: 'right', maxW: rw - labelW - 6 });
  text(ctx, headline, rx, y + 29.5, { size: 13, weight: 800, spacing: 0.3, color: headlineColor, maxW: rw, family: UI_DISPLAY });
  drawPips(ctx, g, x, y, w);
}
