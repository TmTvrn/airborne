// After-action report over the console: a gilt citation on a win, a typed paper form on a loss.
import { clamp } from '../../collision.js';
import { COLORS, H, MISSION_SECONDS, W } from '../../config.js';
import type { Game } from '../../game.js';
import { CHIP } from './armament.js';
import { clockDigits, clockWidth } from './clock.js';
import { inkStamp } from './defeat.js';
import { cachedLayer } from './layer-cache.js';
import { brassFrame, paintGrain, paintedFace, rivet } from './paint.js';
import { TAB, infoTab, nameplate, well } from './panels.js';
import { StatIcon, statIcon } from './stat-icons.js';
import { CONSOLE_H, CONSOLE_TOP, ENAMEL, GILT, MIN_TEXT, PAPER, REPORT, UI, UI_NUM, UI_TYPE, ease, fmt, measure, rr, still, text } from './theme.js';
import { VICTORY, victoryTime } from './timeline.js';

// One set of six stats, two documents. On a win the console row becomes a UNIT CITATION: gilt brass on
// teal enamel, gold plaques. On a loss it becomes a typed AFTER-ACTION REPORT: a scorched paper form
// clipped into the brass frame, typewriter entries, red stamp ink.
interface ReportStat {
  icon: StatIcon; label: string; value: (g: Game) => number; format?: (v: number) => string; none?: (g: Game) => boolean; lcd?: boolean;
}

const REPORT_STATS: ReadonlyArray<ReportStat> = [
  { icon: 'clock', label: 'TIME HELD', lcd: true, value: g => g.status === 'relief' ? MISSION_SECONDS : g.heldFor, format: fmt },
  { icon: 'air', label: 'AIRCRAFT DOWNED', value: g => g.stats.aircraftDowned },
  { icon: 'inf', label: 'INFANTRY', value: g => g.stats.troopersKilled },
  { icon: 'armor', label: 'ARMOR', value: g => g.stats.tanksDestroyed },
  { icon: 'missile', label: 'MISSILES STOPPED', value: g => g.stats.missilesIntercepted },
  {
    icon: 'acc', label: 'ACCURACY', format: v => `${Math.round(v)}%`, none: g => g.stats.shotsFired <= 0,
    value: g => g.stats.shotsFired > 0 ? 100 * clamp(g.stats.shotsHit / g.stats.shotsFired, 0, 1) : 0
  }
];

const reportChipW = () => (REPORT.w - 16 - 6 * (REPORT_STATS.length - 1)) / REPORT_STATS.length;

function reportShadow(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.fillStyle = 'rgba(10,5,3,0.32)'; rr(c, x - 1, y + 2, w + 2, h + 3, 7); c.fill();
  c.fillStyle = 'rgba(8,4,2,0.5)'; rr(c, x + 1, y + 2.5, w, h, 6); c.fill();
}

function citationReportChrome(c: CanvasRenderingContext2D, y: number, h: number) {
  const { x, w } = REPORT;
  reportShadow(c, x, y, w, h);
  brassFrame(c, x, y, w, h, 6, UI.brass, 41);
  paintedFace(c, x + 2, y + 2, w - 4, h - 4, 4.5, ENAMEL.top, ENAMEL.bot, 41, 0.26);
  c.strokeStyle = 'rgba(255,226,150,0.22)'; c.lineWidth = 1; rr(c, x + 4.5, y + 4.5, w - 9, h - 9, 3.5); c.stroke();
  rivet(c, x + 5.5, y + h - 5.5, 1.6); rivet(c, x + w - 5.5, y + 5.5, 1.6); rivet(c, x + w - 5.5, y + h - 5.5, 1.6);
  nameplate(c, x + 9, y - TAB.lift, 'AFTER-ACTION REPORT');
  c.textBaseline = 'middle';
  infoTab(c, x + w - 9, y, [['RIDGE HELD', COLORS.relief], [' · RELIEVED AT 6:00', UI.label]]);
  const cw = reportChipW();
  REPORT_STATS.forEach((s, i) => {
    const cx = x + 8 + i * (cw + 6);
    well(c, cx, y + CHIP.y, cw, CHIP.h, 'rgba(235,203,139,0.34)');
    // an engraved gilt rule with a centre lozenge, like a presentation plaque
    c.fillStyle = GILT.mid; c.globalAlpha = 0.8; c.fillRect(cx + 12, y + CHIP.y + 3.5, cw - 24, 1); c.globalAlpha = 1;
    const mx = cx + cw / 2, my = y + CHIP.y + 4;
    c.fillStyle = GILT.hi; c.beginPath(); c.moveTo(mx - 3.5, my); c.lineTo(mx, my - 2); c.lineTo(mx + 3.5, my); c.lineTo(mx, my + 2); c.closePath(); c.fill();
    text(c, s.label, mx, y + CHIP.y + 12, { size: 8, weight: 800, spacing: 0.6, color: GILT.hi, align: 'center', maxW: cw - 10 });
  });
}

/** Paper face: aged cream stock with the painted grain as fibre, scorched toward its edges. Fills the
 *  current path (built by the caller); (x, y, w, h) is its bounding box. */
export function paperFace(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, burn = 1, stock: readonly [string, string] = [PAPER.top, PAPER.bot]) {
  const pg = c.createLinearGradient(0, y, 0, y + h);
  pg.addColorStop(0, stock[0]); pg.addColorStop(1, stock[1]);
  c.save();
  c.clip();
  c.fillStyle = pg; c.fillRect(x, y, w, h);
  c.beginPath(); c.rect(x, y, w, h); paintGrain(c, x, y, w, h, 0.34, seed);
  // edge scorch: four short falloffs (top / bottom / left / right), deepest at the corners
  const e = 11 * burn, col = (a: number) => `rgba(96,52,18,${a})`;
  const strip = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
    const gr = c.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, col(0.5 * burn)); gr.addColorStop(0.45, col(0.14 * burn)); gr.addColorStop(1, col(0));
    c.fillStyle = gr; c.fillRect(rx, ry, rw, rh);
  };
  strip(0, y, 0, y + e, x, y, w, e); strip(0, y + h, 0, y + h - e * 1.3, x, y + h - e * 1.3, w, e * 1.3);
  strip(x, 0, x + e * 1.6, 0, x, y, e * 1.6, h); strip(x + w, 0, x + w - e * 1.6, 0, x + w - e * 1.6, y, e * 1.6, h);
  c.restore();
}

export function formReportChrome(c: CanvasRenderingContext2D, y: number, h: number) {
  const { x, w } = REPORT;
  reportShadow(c, x, y, w, h);
  brassFrame(c, x, y, w, h, 6, UI.brass, 23);
  // older, smokier stock than the telegram, so the report sits back and the stamped slip stays the hero
  rr(c, x + 2.5, y + 2.5, w - 5, h - 5, 4); paperFace(c, x + 2.5, y + 2.5, w - 5, h - 5, 23, 1.1, ['#DCCCA6', '#C3AC80']);
  // the frame lip shades the sheet along its top
  c.fillStyle = 'rgba(40,22,8,0.28)'; c.fillRect(x + 6, y + 2.5, w - 12, 1.5);
  rivet(c, x + 5.5, y + h - 5.5, 1.6); rivet(c, x + w - 5.5, y + h - 5.5, 1.6);
  nameplate(c, x + 9, y - TAB.lift, 'AFTER-ACTION REPORT');
  c.textBaseline = 'middle';
  // printed form number beside the tab
  text(c, 'FORM 7-B · RIDGE 412', x + 146, y + 7, { size: 8, weight: 800, family: UI_TYPE, spacing: 0.5, color: PAPER.head });
  const cw = reportChipW();
  REPORT_STATS.forEach((s, i) => {
    const cx = x + 8 + i * (cw + 6), cy = y + CHIP.y + 1;
    // printed field box: a ruled frame, a shaded caption strip and a dotted entry line
    c.strokeStyle = PAPER.rule; c.lineWidth = 1; c.strokeRect(cx + 0.5, cy + 0.5, cw - 1, CHIP.h - 2);
    c.fillStyle = 'rgba(78,54,32,0.12)'; c.fillRect(cx + 1, cy + 1, cw - 2, 10);
    c.fillStyle = PAPER.rule; c.fillRect(cx + 1, cy + 11, cw - 2, 0.8);
    text(c, `${i + 1}. ${s.label}`, cx + 5, cy + 6.5, { size: MIN_TEXT, weight: 800, family: UI_TYPE, spacing: 0.2, color: PAPER.head, maxW: cw - 10 });
    c.fillStyle = 'rgba(78,54,32,0.42)';
    for (let dx = cx + 8; dx < cx + cw - 8; dx += 3) c.fillRect(dx, cy + CHIP.h - 7, 1.4, 0.8);
  });
}

/** Gilt plaque entry: cream numerals (TIME HELD on its teal clock face) beside a gold glyph. */
function giltEntry(ctx: CanvasRenderingContext2D, s: ReportStat, num: string, zero: boolean, mid: number, y: number) {
  const cy = y + CHIP.y + 26;
  const color = s.lcd ? COLORS.relief : zero ? 'rgba(191,169,140,0.55)' : UI.cta;
  const size = s.lcd ? 20 : num.length > 4 ? 18 : 21;
  const width = s.lcd ? clockWidth(ctx, num, size) : measure(ctx, num, size, 800, UI_NUM), x = mid - (18 + 7 + width) / 2;
  statIcon(ctx, s.icon, x + 9, cy, s.lcd ? COLORS.relief : zero ? 'rgba(195,154,86,0.6)' : GILT.mid, 1.08);
  if (s.lcd) clockDigits(ctx, num, x + 25, cy + 1.5, size, color, 'left', 'rgba(4,14,12,0.6)');
  else text(ctx, num, x + 25, cy + 1.5, { size, weight: 800, family: UI_NUM, color, outline: 'rgba(4,14,12,0.6)', outlineW: 2.5 });
}

/** Typewriter entry on the dotted line: ink numerals, the time held in red. */
function typedEntry(ctx: CanvasRenderingContext2D, s: ReportStat, num: string, zero: boolean, mid: number, y: number) {
  const cy = y + CHIP.y + 25.5;
  const size = num.length > 4 ? 17 : 19, color = s.lcd ? PAPER.stamp : zero ? 'rgba(42,30,21,0.45)' : PAPER.ink;
  const x = mid - (18 + 6 + measure(ctx, num, size, 800, UI_TYPE)) / 2;
  statIcon(ctx, s.icon, x + 9, cy, s.lcd ? PAPER.stamp : 'rgba(42,30,21,0.62)', 1.02);
  text(ctx, num, x + 24, cy + 1, { size, weight: 800, family: UI_TYPE, color });
}

export function reportModule(ctx: CanvasRenderingContext2D, g: Game, won: boolean, y: number) {
  ctx.textBaseline = 'middle';
  // The tally counts up as the verdict lands.
  const t = won ? victoryTime(g) - VICTORY.tally + 0.1 : g.statusTimer;
  const k = still() ? 1 : ease((t - 0.1) / 0.6);
  const cw = reportChipW();
  for (let i = 0; i < REPORT_STATS.length; i++) {
    const s = REPORT_STATS[i]!, mid = REPORT.x + 8 + i * (cw + 6) + cw / 2;
    const none = s.none?.(g) ?? false, total = s.value(g), shown = total * k;
    const num = none ? '—' : s.format ? s.format(shown) : String(Math.round(shown));
    const zero = none || Math.round(total) === 0;
    (won ? giltEntry : typedEntry)(ctx, s, num, zero, mid, y);
  }
  if (won) return;
  // The clerk's stamp, struck once the tally has landed.
  const struck = still() ? 1 : clamp((t - 0.55) / 0.18, 0, 1);
  if (struck > 0) inkStamp(ctx, 'OVERRUN', REPORT.x + REPORT.w - 52, y + 8, 7.5, -0.05, PAPER.stamp, struck, 1 + 0.6 * (1 - struck));
}

/** The victory after-action report (gilt on teal enamel), `dy` px below its seat on the console row. */
export function citationReport(ctx: CanvasRenderingContext2D, g: Game, dy: number) {
  const y = CONSOLE_TOP, h = CONSOLE_H;
  cachedLayer(ctx, 'report', 'won', 0, y - 8, W, H, c => citationReportChrome(c, y, h), dy);
  reportModule(ctx, g, true, y + dy);
}
