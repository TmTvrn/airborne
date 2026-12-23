// Flipbook frames packed into a few large canvases ("sprite sheets"): one texture per family instead
// of hundreds of tiny canvases. Frames are written straight into their cell as they are baked.
import { makeCanvas } from './cache.js';

/** Transparent gap between cells, so scaled blits never sample a neighbouring frame. */
const GUTTER = 2;

/** One frame on a sheet: a source rectangle for drawImage. */
export interface Cell { readonly sheet: HTMLCanvasElement; readonly sx: number; readonly sy: number; readonly w: number; readonly h: number; }

export class SpriteSheet {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly cells: Array<Cell | undefined> = [];

  constructor(private readonly w: number, private readonly h: number, private readonly cols: number, count: number) {
    const made = makeCanvas(cols * (w + GUTTER), Math.ceil(count / cols) * (h + GUTTER));
    this.canvas = made.c; this.ctx = made.x;
  }

  /** The frame at `index`, baked into its cell on first use. */
  cell(index: number, bake: () => ImageData): Cell {
    let cell = this.cells[index];
    if (cell) return cell;
    const sx = (index % this.cols) * (this.w + GUTTER), sy = Math.floor(index / this.cols) * (this.h + GUTTER);
    this.ctx?.putImageData(bake(), sx, sy);
    cell = this.cells[index] = { sheet: this.canvas, sx, sy, w: this.w, h: this.h };
    return cell;
  }
}

export function drawCell(ctx: CanvasRenderingContext2D, c: Cell, x: number, y: number, w: number, h: number) {
  ctx.drawImage(c.sheet, c.sx, c.sy, c.w, c.h, x, y, w, h);
}
