import { isTouch } from '../common.js';
// Static chrome is painted once per device scale into an offscreen canvas and blitted pixel-exact,
// so it adds almost nothing to per-frame raster cost.
interface Layer { key: string; a: number; d: number; e: number; f: number; canvas: HTMLCanvasElement; dx: number; dy: number; }

/** One layer per id; a new key or transform repaints it in place. */
const layers = new Map<string, Layer>();

export function resetLayerCache() { layers.clear(); }

/**
 * Blits the layer \`id\` covering (x0, y0)-(x1, y1), painting it first if \`key\` or the device scale
 * changed. \`offsetY\` (logical px) slides it on blit, so a plate can animate in without repainting.
 */
export function cachedLayer(ctx: CanvasRenderingContext2D, id: string, key: string, x0: number, y0: number, x1: number, y1: number, paint: (c: CanvasRenderingContext2D) => void, offsetY = 0) {
  const m = ctx.getTransform();
  if (isTouch()) key += '|touch'; // prompts and keycaps differ
  let layer = layers.get(id);
  if (!layer || layer.key !== key || layer.a !== m.a || layer.d !== m.d || layer.e !== m.e || layer.f !== m.f) {
    const dx = Math.floor(x0 * m.a + m.e), dy = Math.floor(y0 * m.d + m.f);
    const canvas = layer?.canvas ?? document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(x1 * m.a + m.e) - dx); canvas.height = Math.max(1, Math.ceil(y1 * m.d + m.f) - dy);
    const c = canvas.getContext('2d');
    if (!c) return;
    c.setTransform(m.a, 0, 0, m.d, m.e - dx, m.f - dy);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    paint(c);
    layer = { key, a: m.a, d: m.d, e: m.e, f: m.f, canvas, dx, dy };
    layers.set(id, layer);
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer.canvas, layer.dx, layer.dy + Math.round(offsetY * m.d)); ctx.restore();
}
