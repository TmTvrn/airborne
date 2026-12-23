// The painted finish: brush-grain texture, brass frames, enamel faces and rivets.
import { clamp } from '../../collision.js';
import { TAU, UI, rr } from './theme.js';

// The HUD sits on hand-painted plates, so its metal and enamel carry the same brushwork: one small
// tileable texture (soft mottling, horizontal brush drag and fine grain, warm light / umber dark) baked
// once, then laid over plate faces and brass frames as a pattern. Console chrome is cached, so there the
// texture costs nothing per frame; floating plates (captions, debrief) add one small pattern fill.
const GRAIN_N = 128;

export let grainSrc: HTMLCanvasElement | null | undefined;

export function grainTexture(): HTMLCanvasElement | null {
  if (grainSrc !== undefined) return grainSrc;
  grainSrc = null;
  if (typeof document === 'undefined') return null;
  const N = GRAIN_N, c = document.createElement('canvas');
  c.width = N; c.height = N;
  const x = c.getContext('2d');
  if (!x) return null;
  let s = 0x2f6b1d3;
  const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  // Tileable value noise on a gx x gy lattice (smoothstep-interpolated, wrapped at the edges).
  const lattice = (gx: number, gy: number) => {
    const v = Array.from({ length: gx * gy }, rnd);
    return (px: number, py: number) => {
      const fx = px / N * gx, fy = py / N * gy, i = Math.floor(fx), j = Math.floor(fy);
      const tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (a: number, b: number) => v[((b % gy) + gy) % gy * gx + ((a % gx) + gx) % gx]!;
      const top = at(i, j) + (at(i + 1, j) - at(i, j)) * sx, bot = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
      return (top + (bot - top) * sy) * 2 - 1;
    };
  };
  const mottle = lattice(5, 5), drag = lattice(3, 22), fine = lattice(32, 32);
  const img = x.createImageData(N, N), d = img.data;
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const v = clamp(mottle(px, py) * 0.55 + drag(px, py) * 0.5 + fine(px, py) * 0.18 + (rnd() * 2 - 1) * 0.1, -1, 1);
    const o = (py * N + px) * 4;
    // warm ochre light and umber dark: reads as paint, never as grey dust
    if (v >= 0) { d[o] = 232; d[o + 1] = 186; d[o + 2] = 122; } else { d[o] = 14; d[o + 1] = 7; d[o + 2] = 3; }
    d[o + 3] = Math.round(Math.abs(v) * 120);
  }
  x.putImageData(img, 0, 0);
  grainSrc = c;
  return c;
}

export let grainPatterns = new WeakMap<CanvasRenderingContext2D, CanvasPattern | null>();

/** Lay the painted texture over the current path (already built by the caller) at `alpha`. `seed`
 *  shifts the tile so neighbouring plates never show the same brushwork. */
export function paintGrain(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha: number, seed = 0) {
  const src = grainTexture();
  if (!src || alpha <= 0) return;
  let pat = grainPatterns.get(ctx);
  if (pat === undefined) { pat = ctx.createPattern(src, 'repeat'); grainPatterns.set(ctx, pat); }
  if (!pat) return;
  ctx.save();
  ctx.clip();
  if (typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix([1, 0, 0, 1, (seed * 37) % GRAIN_N, (seed * 61) % GRAIN_N]));
  ctx.globalAlpha *= alpha; ctx.fillStyle = pat; ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Warm worn brass frame: the gradient body, brushed with the painted texture, rubbed bright along the
 *  top lip and darkened (patina) toward the bottom. Fills the rounded rect (x, y, w, h, r). */
export function brassFrame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, tint: string = UI.brass, seed = 0) {
  const fr = ctx.createLinearGradient(0, y, 0, y + h);
  if (tint === UI.brass) { fr.addColorStop(0, UI.brassHi); fr.addColorStop(0.4, UI.brass); fr.addColorStop(1, UI.brassLo); }
  else { fr.addColorStop(0, tint); fr.addColorStop(1, tint); }
  ctx.fillStyle = fr; rr(ctx, x, y, w, h, r); ctx.fill();
  rr(ctx, x, y, w, h, r); paintGrain(ctx, x, y, w, h, 0.5, seed);
  // patina pooling at the bottom corners, rubbed-bright lip along the top
  const pat = ctx.createLinearGradient(0, y + h * 0.5, 0, y + h);
  pat.addColorStop(0, 'rgba(60,36,14,0)'); pat.addColorStop(1, 'rgba(60,36,14,0.35)');
  ctx.fillStyle = pat; rr(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,214,0.55)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x + r, y + 0.6); ctx.lineTo(x + w - r, y + 0.6); ctx.stroke();
}

/** Enamel plate face inside a frame: gradient body, painted texture, a soft warm light pooled toward the
 *  upper middle, and an inset bevel (the frame lip's shadow along the top, caught light along the bottom). */
export function paintedFace(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, top: string, bot: string, seed = 0, grain = 0.45) {
  const pl = ctx.createLinearGradient(0, y, 0, y + h);
  pl.addColorStop(0, top); pl.addColorStop(1, bot);
  ctx.fillStyle = pl; rr(ctx, x, y, w, h, r); ctx.fill();
  const lit = ctx.createRadialGradient(x + w * 0.42, y - h * 0.2, 4, x + w * 0.42, y - h * 0.2, Math.max(w * 0.75, h * 1.6));
  lit.addColorStop(0, 'rgba(255,214,150,0.12)'); lit.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = lit; rr(ctx, x, y, w, h, r); ctx.fill();
  rr(ctx, x, y, w, h, r); paintGrain(ctx, x, y, w, h, grain, seed + 3);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, Math.max(0, r - 0.5)); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.moveTo(x + r, y + 1.6); ctx.lineTo(x + w - r, y + 1.6); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,226,170,0.13)';
  ctx.beginPath(); ctx.moveTo(x + r, y + h - 1.4); ctx.lineTo(x + w - r, y + h - 1.4); ctx.stroke();
}

export function rivet(ctx: CanvasRenderingContext2D, x: number, y: number, r = 2) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(x + 0.4, y + 0.6, r + 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = UI.brass; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.75)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); ctx.fill();
}

export function resetPaintCache() { grainSrc = undefined; grainPatterns = new WeakMap(); }
