// Breached sandbags, the front bag row and rising embers.
import { clamp } from '../../collision.js';
import { H, SANDBAG_OVERLAY, W } from '../../config.js';
import { FillBatch, clock, fract, glowInto, hash01, puffCache, sootStain } from '../common.js';
import { TAU } from '../hud/theme.js';

/** Day -> dusk colour mix for pit props that sit on the painted plate (the dusk sand is a darker rose-umber). */
function duskMix(day: readonly [number, number, number], duskC: readonly [number, number, number], dusk: number) {
  const k = clamp(dusk, 0, 1);
  return `rgb(${Math.round(day[0] + (duskC[0] - day[0]) * k)},${Math.round(day[1] + (duskC[1] - day[1]) * k)},${Math.round(day[2] + (duskC[2] - day[2]) * k)})`;
}

/**
 * A blown section of the sandbag ring: a soft soot burn, a ragged dark breach, sand slumped out of
 * it in a lumpy, shaded pile (matched to the plate's sand, day or dusk) and burst bags with frayed
 * ends. Everything is shaded so it sits in the painting (no flat wedges).
 */
export function drawTornBags(ctx: CanvasRenderingContext2D, bx0: number, by0: number, seed: number, dusk = 0) {
  ctx.save();
  // Drawn 1.4x so a breach reads at a glance in a still: the ring visibly holed, scorched and spilled.
  ctx.translate(bx0, by0); ctx.scale(1.4, 1.4);
  const x = 0, y = 0;
  sootStain(ctx, x, y - 1, 30, 10, 0.62, 'burn');
  sootStain(ctx, x, y - 3, 17, 7, 0.7, 'soot');
  // Scorch licked up the neighbouring bags.
  sootStain(ctx, x - 12, y - 5, 7, 5, 0.45, 'soot'); sootStain(ctx, x + 12, y - 6, 6, 5, 0.4, 'soot');
  ctx.globalAlpha = 1;
  // Breach punched into the ring (a small dark notch with a lit lip: a gap in the bags, not a body)
  ctx.fillStyle = '#2A1A10';
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 3.5); ctx.lineTo(x - 4.5, y - 7); ctx.lineTo(x + 1, y - 5); ctx.lineTo(x + 5.5, y - 7.5); ctx.lineTo(x + 9, y - 2.5);
  ctx.lineTo(x + 6.5, y + 1.5); ctx.lineTo(x - 6, y + 2.2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = duskMix([226, 190, 136], [176, 124, 100], dusk); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - 8, y - 3.5); ctx.lineTo(x - 4.5, y - 7); ctx.lineTo(x + 1, y - 5); ctx.lineTo(x + 5.5, y - 7.5); ctx.lineTo(x + 9, y - 2.5); ctx.stroke();
  // Spilled sand: a lumpy pile slumping down the slope, shadowed underneath, lit on top, grainy.
  const sandD = duskMix([150, 112, 72], [112, 68, 58], dusk), sandM = duskMix([186, 146, 98], [140, 92, 76], dusk), sandL = duskMix([214, 178, 128], [168, 116, 94], dusk);
  const lumps: ReadonlyArray<readonly [number, number, number, number]> = [[-3, 4, 8, 3.4], [3, 7, 7, 3], [-6, 8, 5.5, 2.6], [7, 10.5, 5, 2.2], [0, 11, 4.5, 2]];
  ctx.fillStyle = sandD;
  ctx.beginPath();
  for (const [lx, ly, rx, ry] of lumps) { ctx.moveTo(x + lx + rx, y + ly + 0.8); ctx.ellipse(x + lx, y + ly + 0.8, rx, ry, 0, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = sandM;
  ctx.beginPath();
  for (const [lx, ly, rx, ry] of lumps) { ctx.moveTo(x + lx + rx * 0.86, y + ly - 0.3); ctx.ellipse(x + lx, y + ly - 0.3, rx * 0.86, ry * 0.78, 0, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = sandL;
  ctx.beginPath();
  for (const [lx, ly, rx, ry] of lumps) { ctx.moveTo(x + lx + rx * 0.45 - 1, y + ly - ry * 0.45); ctx.ellipse(x + lx - 1, y + ly - ry * 0.45, rx * 0.45, ry * 0.3, 0, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = sandD;
  for (let i = 0; i < 7; i++) ctx.fillRect(x - 8 + hash01(seed + i * 2.1) * 18, y + 3 + hash01(seed + i * 3.7) * 9, 1.1, 1.1);
  // Burst bags with tied ends and a seam, dusk-matched light burlap, lying nearly flat (never limb-like).
  const bagC = duskMix([178, 124, 74], [150, 94, 76], dusk), bagL = duskMix([214, 162, 102], [186, 114, 90], dusk), bagD = duskMix([112, 74, 44], [92, 56, 48], dusk);
  const bags: ReadonlyArray<readonly [number, number, number]> = [[-14, -2.5, -0.22], [14, -3.5, 0.2], [3, 5, 0.06]];
  bags.forEach(([bx, by, rot], i) => {
    ctx.save(); ctx.translate(x + bx, y + by); ctx.rotate(rot + (hash01(seed + i) - 0.5) * 0.12);
    ctx.fillStyle = bagC; ctx.strokeStyle = '#3A2A1C'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-6.5, -3); ctx.quadraticCurveTo(0, -4.4, 5, -3); ctx.lineTo(6.8, -1.2); ctx.lineTo(5.6, 0); ctx.lineTo(6.8, 1.4); ctx.lineTo(5, 3); ctx.quadraticCurveTo(0, 4, -6.5, 3); ctx.quadraticCurveTo(-8, 0, -6.5, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = bagL; ctx.fillRect(-5, -2.6, 8.5, 1.4);
    ctx.fillStyle = bagD; ctx.fillRect(-6, 1.2, 10, 1.2);
    ctx.strokeStyle = bagD; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-4.4, -2.6); ctx.lineTo(-4.4, 2.6); ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}

/** Silhouette of the painted front sandbag stack (logical px): the only part of the plate redrawn over the gun bases and crew. */
const BAG_FRONT: ReadonlyArray<readonly [number, number]> = [
  [66, 401], [70, 394], [80, 388], [92, 381], [104, 377.5], [120, 376.5], [150, 376], [172, 375.5], [190, 375], [201, 376.5], [208, 380],
  [212, 386], [212, 393], [207, 398.5], [192, 401], [165, 403], [135, 404.5], [105, 405], [82, 404.5], [69, 404]
];

let bagPath: Path2D | null = null;

export function bagFrontPath(): Path2D {
  if (!bagPath) {
    const p = new Path2D();
    BAG_FRONT.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    bagPath = p;
  }
  return bagPath;
}

/**
 * The front sandbags of a plate, cut once into a small cached canvas masked to the bag silhouette
 * (so whatever was drawn around the bags stays visible: no rectangular seam). Also avoids a
 * per-frame sub-rect draw of the full-size plate JPEG, which makes headless Chrome pin a fresh
 * image copy each frame and stall on a ~600 ms flush every dozen frames.
 */
export function platePatch(img: HTMLImageElement, i: number): HTMLCanvasElement {
  const key = `bags:${i}:${img.naturalWidth}`;
  let c = puffCache.get(key);
  if (c) return c;
  const { x: fx, y: fy, w: fw, h: fh } = SANDBAG_OVERLAY;
  const sxk = img.naturalWidth / W, syk = img.naturalHeight / H;
  c = document.createElement('canvas'); c.width = Math.max(1, Math.round(fw * sxk)); c.height = Math.max(1, Math.round(fh * syk));
  const x = c.getContext('2d');
  if (x) {
    x.drawImage(img, fx * sxk, fy * syk, fw * sxk, fh * syk, 0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in';
    x.setTransform(c.width / fw, 0, 0, c.height / fh, -fx * c.width / fw, -fy * c.height / fh);
    x.fill(bagFrontPath());
  }
  puffCache.set(key, c);
  return c;
}

const emberBatch = new FillBatch();

/** Rising embers: glow halo + hot speck each, two union fills for the whole swarm. */
export function drawEmbers(ctx: CanvasRenderingContext2D, x: number, y: number, spread: number, height: number, n: number, seed: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const t = fract(clock * (0.45 + 0.3 * hash01(seed + i)) + hash01(seed + i * 3.3));
    const ex = x + (hash01(seed + i * 5.1) - 0.5) * spread + Math.sin(t * 6 + i) * 6 + t * height * 0.25;
    const ey = y - t * height;
    const a = alpha * (1 - t) * (0.6 + 0.4 * Math.sin(clock * 20 + i * 2.1));
    if (a <= 0.05) continue;
    glowInto(emberBatch, 'gold', ex, ey, 4, a * 0.8);
    const sp = emberBatch.path(t < 0.4 ? '#FFF6D0' : '#FFDC80', a, 'lighter');
    sp.rect(ex - 0.9, ey - 0.9, 1.8, 1.8);
  }
  emberBatch.flush(ctx);
}
