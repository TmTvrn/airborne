// Console: the two weapon chips with their heat meters.
import { clamp } from '../../collision.js';
import { COLORS, WEAPONS } from '../../config.js';
import type { Game } from '../../game.js';
import type { HeatState, WeaponMode } from '../../types.js';
import { consolePanel, infoTab, well } from './panels.js';
import { MIN_TEXT, TAU, UI, UI_DISPLAY, UI_FONT, UI_NUM, blink, measure, rr, text } from './theme.js';
import { isTouch } from '../common.js';

function lamp(ctx: CanvasRenderingContext2D, x: number, y: number, color: string | null) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill();
  if (color) {
    ctx.globalAlpha = 0.35; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x - 0.9, y - 0.9, 1, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = '#3A322B'; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
  }
}

interface Tag { label: string; fg: string; bg?: string; bgAlpha?: number; line?: string; }

function tag(ctx: CanvasRenderingContext2D, rightX: number, cy: number, t: Tag) {
  const w = measure(ctx, t.label, MIN_TEXT, 800, UI_FONT, 0.6) + 9, h = 12, x = rightX - w;
  if (t.bg) { ctx.globalAlpha = Math.min(1, t.bgAlpha ?? 1); ctx.fillStyle = t.bg; rr(ctx, x, cy - h / 2, w, h, 2.5); ctx.fill(); ctx.globalAlpha = 1; }
  if (t.line) { ctx.strokeStyle = t.line; ctx.lineWidth = 1; rr(ctx, x + 0.5, cy - h / 2 + 0.5, w - 1, h - 1, 2.5); ctx.stroke(); }
  text(ctx, t.label, x + w / 2, cy + 0.5, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: t.fg, align: 'center' });
}

function heatMeter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, heat: HeatState, warn: number, color: string, active: boolean) {
  const n = 12, gap = 1.5, sw = (w - gap * (n - 1)) / n, v = clamp(heat.value, 0, 1);
  const flash = heat.overheated ? blink(16) : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 2, y - 2, w + 4, h + 4, 2.5); ctx.fill();
  for (let i = 0; i < n; i++) {
    const t0 = i / n, f = clamp((v - t0) * n, 0, 1), bx = x + i * (sw + gap);
    ctx.fillStyle = 'rgba(255,236,205,0.09)'; ctx.fillRect(bx, y, sw, h);
    if (f <= 0) continue;
    let c = t0 >= 0.86 ? COLORS.heatHot : t0 >= warn ? COLORS.warning : color;
    if (heat.overheated) c = flash > 0.5 ? '#FFFFFF' : COLORS.heatHot;
    ctx.globalAlpha = active || heat.overheated ? 1 : 0.6;
    ctx.fillStyle = c; ctx.fillRect(bx, y, sw * f, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(bx, y, sw * f, 1.5);
    ctx.globalAlpha = 1;
  }
  // warn threshold notch
  const wx = x + w * warn;
  ctx.fillStyle = UI.brassHi;
  ctx.beginPath(); ctx.moveTo(wx - 2.5, y - 4.5); ctx.lineTo(wx + 2.5, y - 4.5); ctx.lineTo(wx, y - 1.5); ctx.closePath(); ctx.fill();
}

export const CHIP = { y: 12, h: 38 } as const;

/** The status tag of a weapon chip. */
function chipTag(g: Game, heat: HeatState, warn: number, color: string, active: boolean, vent: number): Tag {
  if (g.status === 'relief') return { label: 'SAFE', fg: COLORS.relief, line: 'rgba(125,240,200,0.6)' };
  if (g.status === 'lost') return { label: 'OFFLINE', fg: COLORS.critical, line: 'rgba(255,61,110,0.6)' };
  if (heat.overheated) {
    return blink(16) > 0.5 ? { label: 'VENTING', fg: '#FFFFFF', bg: COLORS.heatHot }
      : { label: 'VENTING', fg: COLORS.heatHot, bg: 'rgba(255,79,56,0.18)', line: COLORS.heatHot };
  }
  if (vent > 0.08) return { label: 'VENTED', fg: UI.ink, bg: '#EBF8FF', bgAlpha: 0.5 + vent * 0.5 };
  if (active) return heat.value > warn ? { label: 'HOT', fg: UI.ink, bg: COLORS.warning } : { label: 'ARMED', fg: UI.ink, bg: color };
  return heat.value > 0.03 ? { label: 'COOLING', fg: UI.label, line: 'rgba(220,202,170,0.55)' } : { label: 'READY', fg: UI.label, line: 'rgba(220,202,170,0.4)' };
}

/** Highlight of the selected weapon, and the frost flash of one that has just vented. */
function chipFrame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, edge: string | null, fill: string, vent: number) {
  if (edge) {
    ctx.globalAlpha = 0.1; ctx.fillStyle = fill; rr(ctx, x, y, w, h, 4); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = edge; ctx.lineWidth = 1.5; rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 3.5); ctx.stroke();
  }
  if (vent > 0.02) {
    ctx.fillStyle = ctx.strokeStyle = '#EBF8FF';
    ctx.globalAlpha = vent * 0.2; rr(ctx, x, y, w, h, 4); ctx.fill();
    ctx.globalAlpha = Math.min(1, vent); ctx.lineWidth = 1.5; rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 3.5); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** Row 2 reads "HEAT [meter] 37%": the small-caps label names the gauge and its number. */
function chipHeatRow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, heat: HeatState, warn: number, color: string, active: boolean) {
  const pct = Math.round(clamp(heat.value, 0, 1) * 100);
  const numberColor = heat.overheated || heat.value > 0.86 ? COLORS.heatHot : heat.value > warn ? COLORS.warning : active ? UI.text : UI.muted;
  text(ctx, 'HEAT', x + 9, y + 0.5, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: active ? UI.label : UI.muted });
  const mx = x + 9 + measure(ctx, 'HEAT', MIN_TEXT, 800, UI_FONT, 0.6) + 6, pctW = measure(ctx, '100%', 10.5, 800, UI_NUM);
  heatMeter(ctx, mx, y - 3, x + w - 7 - pctW - 6 - mx, 6, heat, warn, color, active);
  text(ctx, `${pct}%`, x + w - 7, y + 0.5, { size: 10.5, weight: 800, family: UI_NUM, color: numberColor, align: 'right' });
}

function weaponChip(ctx: CanvasRenderingContext2D, g: Game, which: WeaponMode, x: number, y: number, w: number, h: number) {
  const selected = g.weapon === which, active = selected && g.status === 'active';
  const heat = which === 'aa' ? g.aaHeat : g.mortarHeat;
  const warn = WEAPONS[which].warn;
  const color = which === 'aa' ? COLORS.friendly : COLORS.mortar;
  const vent = selected ? 0 : g.ventFlash;
  const hot = heat.overheated ? COLORS.heatHot : color;
  chipFrame(ctx, x, y, w, h, active ? hot : null, color, vent);
  lamp(ctx, x + 10, y + 11, active ? hot : null);
  text(ctx, which === 'aa' ? 'AA GUN' : 'MORTAR', x + 19, y + 11.5, { size: 11.5, weight: 800, spacing: 0.6, color: active ? UI.text : UI.label, family: UI_DISPLAY });
  tag(ctx, x + w - 6, y + 11, chipTag(g, heat, warn, color, active, vent));
  chipHeatRow(ctx, x, y + 27, w, heat, warn, color, active);
}

export function armsChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  consolePanel(c, x, y, w, h, 'ARMAMENT');
  c.textBaseline = 'middle';
  infoTab(c, x + w - 9, y, [[isTouch() ? 'SWAP BUTTON' : 'SPACE', UI.text], [isTouch() ? '' : ' · SWAP', UI.label]]);
  const cw = (w - 22) / 2;
  for (const cx of [x + 8, x + 14 + cw]) well(c, cx, y + CHIP.y, cw, CHIP.h);
}

export function armsModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number) {
  ctx.textBaseline = 'middle';
  const cw = (w - 22) / 2;
  weaponChip(ctx, g, 'aa', x + 8, y + CHIP.y, cw, CHIP.h);
  weaponChip(ctx, g, 'mortar', x + 14 + cw, y + CHIP.y, cw, CHIP.h);
}
