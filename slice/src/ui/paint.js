// Paint once at launch. All cloth, stitching and grain are generated locally.
import { makeRandom } from '../core/math.js';

/** `live` canvases are redrawn all the time and never read back, so the browser may keep them on the graphics card. */
export function tools(canvas, { seed = 818, live = false } = {}) {
  const c = canvas.getContext('2d', { willReadFrequently: !live }),
    rand = makeRandom(seed);
  c.lineJoin = c.lineCap = 'round';
  function stops(g, colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  const light = (x, y, r, ...colors) => stops(c.createRadialGradient(x, y, 0, x, y, r), colors);
  const dye = (x, y, u, v, ...colors) => stops(c.createLinearGradient(x, y, u, v), colors);
  function paint(d, fill, edge, width = 1) {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) {
      c.fillStyle = fill;
      c.fill(p, 'evenodd');
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke(p);
    }
    return p;
  }
  function oval(x, y, w, h, ...inks) {
    const p = new Path2D();
    p.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    return paint(p, ...inks);
  }
  function at(x, y, angle, scale, draw) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(scale, scale);
    draw();
    c.restore();
  }
  function line(d, edge, width, dash = []) {
    c.setLineDash(dash);
    paint(d, null, edge, width);
    c.setLineDash([]);
  }
  function seam(d, w = 3, ink = '#ffdea1') {
    line(d, '#270d24aa', w + 2, [w * 1.6, w * 2.2]);
    line(d, ink, w, [w * 1.6, w * 2.2]);
  }
  function grain(amount) {
    const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
    const a = pixels.data;
    for (let i = 0; i < a.length; i += 4) {
      const g = (rand() + rand() - 1) * amount;
      a[i] += g;
      a[i + 1] += g;
      a[i + 2] += g;
    }
    c.putImageData(pixels, 0, 0);
  }
  /** The same grain as one small tile laid over everything. Much cheaper on a very wide picture, and it keeps empty parts empty. */
  function speckle(amount) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const t = tile.getContext('2d'), pixels = t.createImageData(256, 256);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const g = rand() + rand() - 1;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = g > 0 ? 255 : 0;
      pixels.data[i + 3] = Math.abs(g) * amount;
    }
    t.putImageData(pixels, 0, 0);
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = c.createPattern(tile, 'repeat');
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();
  }
  return { c, rand, light, dye, paint, oval, at, line, seam, grain, speckle };
}
