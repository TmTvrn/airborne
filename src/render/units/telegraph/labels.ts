// In-world labels: queued during the telegraph pass, placed clear of each other and drawn last.
import { clamp } from '../../../collision.js';
import { W } from '../../../config.js';
import { FONT_DISPLAY } from '../../common.js';
import { tag } from '../glyphs.js';
import { HUD_TOP, frame } from '../hud.js';

// Every in-world label (AIR MINE, COMMANDO, SATCHEL CHARGE, BANZAI n/m) is queued and drawn LAST,
// on its own dark plate, after every line and bracket: nothing can ever be drawn over its letters.
// Each label is nudged clear of the pit bracket corners, the icon row and the labels already placed.
export type Box = [number, number, number, number];
interface LabelReq { x: number; y: number; w: number; h: number; a: number; pin: boolean; draw: (x: number, y: number) => void; }
const labelQ: LabelReq[] = [];
export const keepOut: Box[] = [], placed: Box[] = [];
/** Labels stay above the bottom HUD. */
const LABEL_MAX_Y = 512;
const NUDGE: ReadonlyArray<readonly [number, number]> = [[0, 0], [0, -1], [1, 0], [-1, 0], [0, 1], [0, -2], [1, -1], [-1, -1], [0, 2], [0, -3]];
export const hits = (b: Box, list: Box[]) => list.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);

export function queueLabel(x: number, y: number, w: number, h: number, a: number, draw: (x: number, y: number) => void, pin = false) {
  if (a > 0.03) labelQ.push({ x, y, w, h, a, pin, draw });
}
/** Queue a stencilled label plate (see `tag`). */
export function queueTag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, edge: string, a: number, size = 10) {
  ctx.font = `900 ${size}px ${FONT_DISPLAY}`;
  const w = ctx.measureText(text).width + 10, h = size + 6;
  queueLabel(x, y, w, h, a, (lx, ly) => tag(ctx, lx, ly, text, edge, size));
}
export function flushLabels(ctx: CanvasRenderingContext2D) {
  placed.length = 0;
  // the attract demo behind the title shows the fight, never its labels
  if (frame.demo) { labelQ.length = 0; return; }
  labelQ.sort((p, q) => Number(q.pin) - Number(p.pin));
  for (const L of labelQ) {
    const fx = (x: number) => clamp(x, 6 + L.w / 2, W - 6 - L.w / 2), fy = (y: number) => clamp(y, HUD_TOP + L.h / 2, LABEL_MAX_Y - L.h / 2);
    let bx = fx(L.x), by = fy(L.y);
    if (!L.pin) {
      for (const [dx, dy] of NUDGE) {
        const x = fx(L.x + dx * (L.w / 2 + 10)), y = fy(L.y + dy * (L.h + 4));
        const b: Box = [x - L.w / 2 - 2, y - L.h / 2 - 2, x + L.w / 2 + 2, y + L.h / 2 + 2];
        if (!hits(b, keepOut) && !hits(b, placed)) { bx = x; by = y; break; }
      }
    }
    placed.push([bx - L.w / 2 - 2, by - L.h / 2 - 2, bx + L.w / 2 + 2, by + L.h / 2 + 2]);
    ctx.globalAlpha = L.a;
    L.draw(bx, by);
  }
  ctx.globalAlpha = 1;
  labelQ.length = 0;
}
