// In-world labels: queued during the telegraph pass, placed clear of each other and drawn last.
import { clamp } from '../../../collision.js';
import { W } from '../../../config.js';
import { FONT_DISPLAY, drawAlertDiamond } from '../../common.js';
import { tag } from '../glyphs.js';
import { HUD_TOP, frame } from '../frameFlags.js';
import { TEL } from '../palette.js';
import { type SquadMode, banzaiTag } from './banzaiTag.js';
import { BoxList } from './boxList.js';
import { labelWidth } from './textWidth.js';

// Every in-world label (AIR MINE, COMMANDO, SATCHEL CHARGE, BANZAI n/m) is queued and drawn LAST,
// on its own dark plate, after every line and bracket: nothing can ever be drawn over its letters.
// Each label is nudged clear of the pit bracket corners, the icon row and the labels already placed.
interface Label {
  kind: 'tag' | 'diamond' | 'squad';
  x: number; y: number; w: number; h: number; alpha: number;
  /** A pinned label stays where it was asked to be (and is placed first). */
  pinned: boolean;
  text: string; edge: string; size: number; scale: number;
  anchorX: number; headY: number; mode: SquadMode;
}
const pool: Label[] = [];
let queued = 0;
/** Screen areas labels keep clear of (filled by the telegraph pass). */
export const keepOut = new BoxList();
const placed = new BoxList();
/** Labels stay above the bottom HUD. */
const LABEL_MAX_Y = 512;
const NUDGE: ReadonlyArray<readonly [number, number]> = [[0, 0], [0, -1], [1, 0], [-1, 0], [0, 1], [0, -2], [1, -1], [-1, -1], [0, 2], [0, -3]];

function queue(kind: Label['kind'], x: number, y: number, w: number, h: number, alpha: number): Label | null {
  if (alpha <= 0.03) return null;
  const L = pool[queued] ??= { kind, x: 0, y: 0, w: 0, h: 0, alpha: 0, pinned: false, text: '', edge: TEL, size: 0, scale: 1, anchorX: 0, headY: 0, mode: 0 };
  queued++;
  L.kind = kind; L.x = x; L.y = y; L.w = w; L.h = h; L.alpha = alpha; L.pinned = false;
  return L;
}

/** A stencilled label plate (see `tag`). */
export function queueTag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, edge: string, alpha: number, size: number) {
  const L = queue('tag', x, y, labelWidth(ctx, `900 ${size}px ${FONT_DISPLAY}`, text) + 10, size + 6, alpha);
  if (L) { L.text = text; L.edge = edge; L.size = size; }
}
/** The commando carrier's "!" diamond. */
export function queueDiamond(x: number, y: number, alpha: number, scale: number) {
  const L = queue('diamond', x, y, 26, 26, alpha);
  if (L) L.scale = scale;
}
/** A banzai squad tag, pinned at (x, y), pointing down at the soldier at (anchorX, headY). */
export function queueSquadTag(x: number, y: number, w: number, text: string, anchorX: number, headY: number, mode: SquadMode) {
  const L = queue('squad', x, y, w, 14, 1);
  if (L) { L.pinned = true; L.text = text; L.anchorX = anchorX; L.headY = headY; L.mode = mode; }
}

function drawLabel(ctx: CanvasRenderingContext2D, L: Label, x: number, y: number) {
  ctx.globalAlpha = L.alpha;
  if (L.kind === 'tag') tag(ctx, x, y, L.text, L.edge, L.size);
  else if (L.kind === 'diamond') drawAlertDiamond(ctx, x, y, TEL, '!', L.scale);
  else banzaiTag(ctx, x, y, L.text, L.anchorX, L.mode, L.headY);
}

/** Places a label at the first nudged position clear of everything, and draws it. */
function placeLabel(ctx: CanvasRenderingContext2D, L: Label) {
  const hw = L.w / 2, hh = L.h / 2;
  const fitX = (x: number) => clamp(x, 6 + hw, W - 6 - hw), fitY = (y: number) => clamp(y, HUD_TOP + hh, LABEL_MAX_Y - hh);
  let bx = fitX(L.x), by = fitY(L.y);
  if (!L.pinned) {
    for (const [dx, dy] of NUDGE) {
      const x = fitX(L.x + dx * (hw + 10)), y = fitY(L.y + dy * (L.h + 4));
      const x0 = x - hw - 2, y0 = y - hh - 2, x1 = x + hw + 2, y1 = y + hh + 2;
      if (!keepOut.overlaps(x0, y0, x1, y1) && !placed.overlaps(x0, y0, x1, y1)) { bx = x; by = y; break; }
    }
  }
  placed.add(bx - hw - 2, by - hh - 2, bx + hw + 2, by + hh + 2);
  drawLabel(ctx, L, bx, by);
}

export function flushLabels(ctx: CanvasRenderingContext2D) {
  placed.clear();
  // the attract demo behind the title shows the fight, never its labels
  if (!frame.demo) {
    for (let i = 0; i < queued; i++) if (pool[i]!.pinned) placeLabel(ctx, pool[i]!);
    for (let i = 0; i < queued; i++) if (!pool[i]!.pinned) placeLabel(ctx, pool[i]!);
    ctx.globalAlpha = 1;
  }
  queued = 0;
}
