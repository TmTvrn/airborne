// Union-fill batcher: geometry is accumulated into one Path2D per style / opacity / composite key and
// drawn with a single fill or stroke per key, in the order the keys were first used.
import { TAU } from './base.js';
import { GLOW_CSS, type GlowKind } from './color.js';

interface VBatch { path: Path2D; style: string; alpha: number; op: GlobalCompositeOperation; lw: number; }
export class FillBatch {
  // op -> line width -> style -> paths by alpha level (nested maps: no per-call key strings).
  private groups = new Map<GlobalCompositeOperation, Map<number, Map<string, Array<VBatch | undefined>>>>();
  private order: VBatch[] = [];
  /** Path for (style, alpha quantised to eighths, composite op, line width: 0 = fill). */
  path(style: string, alpha: number, op: GlobalCompositeOperation = 'source-over', lw = 0): Path2D {
    const lvl = alpha >= 1 ? 8 : alpha <= 0 ? 0 : Math.round(alpha * 8);
    let byLw = this.groups.get(op);
    if (!byLw) { byLw = new Map(); this.groups.set(op, byLw); }
    let byStyle = byLw.get(lw);
    if (!byStyle) { byStyle = new Map(); byLw.set(lw, byStyle); }
    let grp = byStyle.get(style);
    if (!grp) { grp = new Array<VBatch | undefined>(9); byStyle.set(style, grp); }
    let b = grp[lvl];
    if (!b) { b = { path: new Path2D(), style, alpha: lvl / 8, op, lw }; grp[lvl] = b; this.order.push(b); }
    return b.path;
  }
  ellipse(style: string, alpha: number, x: number, y: number, rx: number, ry: number, op: GlobalCompositeOperation = 'source-over') {
    if (alpha < 0.05 || rx < 0.2 || ry < 0.2) return;
    const p = this.path(style, alpha, op);
    p.moveTo(x + rx, y); p.ellipse(x, y, rx, ry, 0, 0, TAU);
  }
  circle(style: string, alpha: number, x: number, y: number, r: number, op: GlobalCompositeOperation = 'source-over') {
    if (alpha < 0.05 || r < 0.2) return;
    const p = this.path(style, alpha, op);
    p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU);
  }
  get size() { return this.order.length; }
  flush(ctx: CanvasRenderingContext2D) {
    // Context state setters parse their values (colour strings especially), so only set what changes.
    let op: GlobalCompositeOperation | '' = '', al = -1, fs = '', ss = '', lw = -1;
    for (const b of this.order) {
      if (b.alpha <= 0) continue;
      if (b.op !== op) { ctx.globalCompositeOperation = op = b.op; }
      if (b.alpha !== al) { ctx.globalAlpha = al = b.alpha; }
      if (b.lw) {
        if (b.style !== ss) { ctx.strokeStyle = ss = b.style; }
        if (b.lw !== lw) { ctx.lineWidth = lw = b.lw; }
        ctx.stroke(b.path);
      } else {
        if (b.style !== fs) { ctx.fillStyle = fs = b.style; }
        ctx.fill(b.path);
      }
    }
    for (const byLw of this.groups.values()) for (const byStyle of byLw.values()) for (const grp of byStyle.values()) grp.fill(undefined);
    this.order.length = 0;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
}
const GLOW_BANDS: ReadonlyArray<readonly [number, number]> = [[1, 0.07], [0.64, 0.16], [0.36, 0.45]];
/** Additive glow as three soft bands queued into a batch (no sprite, no per-glow fill). */
export function glowInto(b: FillBatch, kind: GlowKind, x: number, y: number, r: number, alpha: number, sy = 1) {
  if (alpha <= 0.02 || r < 0.5) return;
  const col = GLOW_CSS[kind];
  for (const [f, a] of GLOW_BANDS) { if (sy === 1) b.circle(col, alpha * a, x, y, r * f, 'lighter'); else b.ellipse(col, alpha * a, x, y, r * f, r * f * sy, 'lighter'); }
}
