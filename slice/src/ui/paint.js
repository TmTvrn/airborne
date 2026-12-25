// Paint once at launch. All cloth, stitching and grain are generated locally.
import { makeRandom } from '../core/math.js';

export function tools(canvas) {
  const c = canvas.getContext('2d', { willReadFrequently: true }),
    rand = makeRandom(818);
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
  return { c, rand, light, dye, paint, oval, at, line, seam, grain };
}
