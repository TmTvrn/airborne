// The controls placard and the opening tutorial.
import { COLORS } from '../../config.js';
import { isTouch } from '../common.js';
import type { Game } from '../../game.js';
import { consolePanel, infoTab } from './panels.js';
import { MIN_TEXT, UI, UI_FONT, blink, measure, rr, text } from './theme.js';

/** The controls placard is up only while it teaches: the opening of a mission until every input
 *  has been tried (at least 8 s, at most 25 s), or for 10 s after H. */
export function tutorialActive(g: Game) {
  if (g.status !== 'active') return false;
  if (g.hintReplay && g.hintElapsed < 10) return true;
  const all = g.hintAimed && g.hintFired && g.hintSwitched;
  return g.elapsed < 25 && (g.hintElapsed < 8 || !all);
}

interface KeyRow { keys: string[]; action: string; done: boolean | null; }

/** One keycap row: caps, then the action. `done` false pulses amber (not tried yet), true ticks teal. */
export function keyRow(ctx: CanvasRenderingContext2D, x: number, cy: number, r: KeyRow, rightX: number, size = MIN_TEXT) {
  const pulse = blink(5), hot = r.done === false, done = r.done === true, capH = size + 5;
  let kx = x;
  for (const k of r.keys) {
    const kw = Math.max(capH + 1, measure(ctx, k, size, 800, UI_FONT, 0.4) + 8);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, kx, cy - capH / 2 + 1.2, kw, capH, 2.5); ctx.fill();
    ctx.fillStyle = hot ? `rgba(255,197,80,${0.22 + 0.25 * pulse})` : 'rgba(255,240,215,0.1)'; rr(ctx, kx, cy - capH / 2, kw, capH, 2.5); ctx.fill();
    ctx.strokeStyle = hot ? COLORS.warning : done ? 'rgba(125,240,200,0.7)' : 'rgba(255,240,215,0.32)'; ctx.lineWidth = 1;
    rr(ctx, kx + 0.5, cy - capH / 2 + 0.5, kw - 1, capH - 1, 2.2); ctx.stroke();
    text(ctx, k, kx + kw / 2, cy + 0.5, { size, weight: 800, spacing: 0.4, color: hot ? '#FFE6B0' : UI.text, align: 'center' });
    kx += kw + 3;
  }
  text(ctx, r.action, kx + 3, cy + 0.5, { size: size + 1, weight: 800, spacing: 0.5, color: hot ? COLORS.warning : done ? COLORS.relief : UI.label, maxW: rightX - (kx + 3) - (done ? 12 : 0) });
  if (done) {
    ctx.strokeStyle = COLORS.relief; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(rightX - 9, cy); ctx.lineTo(rightX - 6, cy + 3); ctx.lineTo(rightX - 1, cy - 3); ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

interface ControlRow { keys: string[]; action: string; coach?: 'aimed' | 'fired' | 'switched'; }
const DESK_ROWS: readonly ControlRow[] = [
  { keys: ['MOUSE'], action: 'AIM', coach: 'aimed' },
  { keys: ['CLICK'], action: 'FIRE · HOLD', coach: 'fired' },
  { keys: ['SPACE', 'R-CLICK'], action: 'SWAP', coach: 'switched' },
  { keys: ['P', 'M'], action: 'PAUSE · MUTE' }
];
const TOUCH_ROWS: readonly ControlRow[] = [
  { keys: ['DRAG'], action: 'AIM', coach: 'aimed' },
  { keys: ['HOLD'], action: 'FIRE', coach: 'fired' },
  { keys: ['SWAP'], action: 'CHANGE GUN', coach: 'switched' },
  { keys: ['II'], action: 'PAUSE' }
];
/** The three core actions first, then the housekeeping row. */
export const controlRows = () => isTouch() ? TOUCH_ROWS : DESK_ROWS;

/** Controls placard for the right console slot: the three core actions, with mute / help on the
 *  tab line. `coach` lights the actions a new player has not tried yet (amber) and ticks the rest. */
export function controlsModule(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, coach: { aimed: boolean; fired: boolean; switched: boolean } | null, chrome = true) {
  ctx.save();
  if (chrome) consolePanel(ctx, x, y, w, h, coach ? 'TRAINING' : 'CONTROLS', coach ? UI.amber : UI.brass);
  ctx.textBaseline = 'middle';
  if (!isTouch()) infoTab(ctx, x + w - 9, y, [['P', UI.text], [' PAUSE · ', UI.label], ['M', UI.text], [' MUTE · ', UI.label], ['H', UI.text], [' HELP', UI.label]]);
  let ry = y + 17.5;
  for (const r of controlRows().slice(0, 3)) {
    keyRow(ctx, x + 10, ry, { keys: r.keys, action: r.action, done: coach && r.coach ? coach[r.coach] : null }, x + w - 10);
    ry += 14;
  }
  ctx.restore();
}
