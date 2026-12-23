// Static chrome is painted once per device scale into an offscreen canvas and blitted pixel-exact.

// Gradient-framed chrome is painted once per device scale into an offscreen canvas and blitted
// pixel-exact, so the console adds almost nothing to per-frame raster cost.
interface Layer { key: string; canvas: HTMLCanvasElement; dx: number; dy: number; }

export const layers = new Map<string, Layer>();

/** `offsetY` (logical px) slides the baked layer on blit (rounded to whole device pixels), so a plate can
 *  animate in without being re-painted every frame. */
export function cachedLayer(ctx: CanvasRenderingContext2D, id: string, key: string, x0: number, y0: number, x1: number, y1: number, paint: (c: CanvasRenderingContext2D) => void, offsetY = 0) {
  const m = ctx.getTransform();
  if (typeof document === 'undefined' || m.b !== 0 || m.c !== 0) {
    if (offsetY) { ctx.save(); ctx.translate(0, offsetY); paint(ctx); ctx.restore(); } else paint(ctx);
    return;
  }
  const dx = Math.floor(x0 * m.a + m.e), dy = Math.floor(y0 * m.d + m.f);
  const dw = Math.max(1, Math.ceil(x1 * m.a + m.e) - dx), dh = Math.max(1, Math.ceil(y1 * m.d + m.f) - dy);
  const full = `${key}|${m.a}|${m.d}|${m.e}|${m.f}`;
  let layer = layers.get(id);
  if (!layer || layer.key !== full) {
    const canvas = layer?.canvas ?? document.createElement('canvas');
    canvas.width = dw; canvas.height = dh;
    const c = canvas.getContext('2d');
    if (!c) { paint(ctx); return; }
    c.setTransform(m.a, 0, 0, m.d, m.e - dx, m.f - dy);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    paint(c);
    layer = { key: full, canvas, dx, dy };
    layers.set(id, layer);
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer.canvas, layer.dx, layer.dy + Math.round(offsetY * m.d)); ctx.restore();
}

export function resetLayerCache() { layers.clear(); }
