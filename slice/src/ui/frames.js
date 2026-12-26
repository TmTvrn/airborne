// Frames for the photographs. Each is painted by the same hand twice: over the screen while one is looking for the picture, and into the file.
//
// window(w, h) → { out: what of the screen ends up in the file, hole: where the picture shows, u: one hundredth of the height }
// paint(g, window)
import { makeRandom } from '../core/math.js';

const middle = (w, h, ow, oh) => ({ x: Math.round((w - ow) / 2), y: Math.round((h - oh) / 2), w: Math.round(ow), h: Math.round(oh) });
const inset = (r, left, top = left, right = left, bottom = top) => ({ x: r.x + left, y: r.y + top, w: r.w - left - right, h: r.h - top - bottom });
const whole = (w, h) => { const out = { x: 0, y: 0, w, h }; return { out, hole: out, u: h / 100 }; };
/** Everything of `out` that is not `hole`. */
function around(g, { out, hole }, fill, round = 0) { g.beginPath(); g.rect(out.x, out.y, out.w, out.h); g.roundRect(hole.x, hole.y, hole.w, hole.h, round); g.fillStyle = fill; g.fill('evenodd'); }
/** Fibres, so that no card is just a colour. */
function fibres(g, { out, hole, u }, light, dark, many = 2600) {
  const rand = makeRandom(11); g.save(); g.beginPath(); g.rect(out.x, out.y, out.w, out.h); g.rect(hole.x, hole.y, hole.w, hole.h); g.clip('evenodd'); g.lineWidth = u * 0.07;
  for (let i = 0; i < many; i++) { const x = out.x + rand(out.w), y = out.y + rand(out.h), a = rand(6.3), l = u * (0.4 + rand(0.9)); g.strokeStyle = i % 2 ? light : dark; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.restore();
}
function shade(g, { hole, u }, round = 0) { g.save(); g.beginPath(); g.roundRect(hole.x, hole.y, hole.w, hole.h, round); g.clip(); g.shadowColor = '#12061ac0'; g.shadowBlur = u * 2; g.shadowOffsetY = u * 0.6; g.lineWidth = u; g.strokeStyle = '#12061a'; g.beginPath(); g.roundRect(hole.x - u / 2, hole.y - u / 2, hole.w + u, hole.h + u, round); g.stroke(); g.restore(); }

export const FRAMES = {
  none: { name: 'None', window: whole, paint() {} },
  felt: {
    name: 'Stitched felt',
    window(w, h) { const v = whole(w, h); return { ...v, hole: inset(v.out, v.u * 6) }; },
    paint(g, v) {
      const { hole, u } = v; around(g, v, '#7a3a6c', u * 3); fibres(g, v, '#ffd9f01c', '#2a0a2430', 5200); shade(g, v, u * 3);
      const seam = inset(hole, -u * 2.2); g.setLineDash([u * 1.7, u * 1.15]); g.lineCap = 'round'; g.lineWidth = u * 0.5;
      for (const [dy, color] of [[u * 0.22, '#2a0a24a0'], [0, '#f7cf94']]) { g.strokeStyle = color; g.beginPath(); g.roundRect(seam.x, seam.y + dy, seam.w, seam.h, u * 4.6); g.stroke(); }
      g.setLineDash([]);
    },
  },
  instant: {
    name: 'Instant',
    window(w, h) { const u = h / 100, out = middle(w, h, u * 83, u * 98); return { out, hole: inset(out, u * 5, u * 5, u * 5, u * 20), u }; },
    paint(g, v) {
      const { out, hole, u } = v; around(g, v, '#f6ecd9', u * 0.6); fibres(g, v, '#ffffff50', '#a2866428', 1800); shade(g, v, u * 0.6);
      g.fillStyle = '#5b3a4c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 700 ${u * 5.6}px ${getComputedStyle(document.documentElement).getPropertyValue('--head') || 'serif'}`;
      g.fillText('Uninvited guests', out.x + out.w / 2, hole.y + hole.h + u * 10);
    },
  },
  film: {
    name: 'Film strip',
    window(w, h) { const v = whole(w, h); return { ...v, hole: inset(v.out, v.u * 1.5, v.u * 11, v.u * 1.5, v.u * 11) }; },
    paint(g, v) {
      const { out, hole, u } = v; around(g, v, '#1b0f1c', u * 1.2);
      const n = Math.round(out.w / (u * 8)), step = out.w / n; g.fillStyle = '#f3e3c8';
      for (let i = 0; i < n; i++) for (const y of [out.y + u * 3, hole.y + hole.h + u * 3]) { g.beginPath(); g.roundRect(out.x + step * (i + 0.5) - u * 1.8, y, u * 3.6, u * 5, u * 0.9); g.fill(); }
    },
  },
  square: { name: 'Square', window(w, h) { const out = middle(w, h, h, h); return { out, hole: out, u: h / 100 }; }, paint() {} },
};
