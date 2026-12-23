// Breached sandbags, the front bag row and rising embers.
import { clamp } from '../../collision.js';
import { TAU, FillBatch, clock, fract, glowInto, hash01, sootStain } from '../common.js';

type Rgb = readonly [number, number, number];
/** Day and dusk colour of each tone; the dusk plate's sand is a darker rose-umber. */
const TONES = {
  lip: [[226, 190, 136], [176, 124, 100]], sandDark: [[150, 112, 72], [112, 68, 58]], sandMid: [[186, 146, 98], [140, 92, 76]],
  sandLight: [[214, 178, 128], [168, 116, 94]], bag: [[178, 124, 74], [150, 94, 76]], bagLight: [[214, 162, 102], [186, 114, 90]],
  bagDark: [[112, 74, 44], [92, 56, 48]]
} as const satisfies Record<string, readonly [Rgb, Rgb]>;
type Palette = Record<keyof typeof TONES, string>;
const palette: Palette = { lip: '', sandDark: '', sandMid: '', sandLight: '', bag: '', bagLight: '', bagDark: '' };
let paletteStep = -1;
/** The breach colours at this dusk level, rebuilt only when the level moves a visible step. */
function duskPalette(dusk: number): Palette {
  const step = Math.round(clamp(dusk, 0, 1) * 128);
  if (step === paletteStep) return palette;
  paletteStep = step;
  const k = step / 128;
  for (const name of Object.keys(TONES) as (keyof typeof TONES)[]) {
    const [day, night] = TONES[name];
    palette[name] = `rgb(${Math.round(day[0] + (night[0] - day[0]) * k)},${Math.round(day[1] + (night[1] - day[1]) * k)},${Math.round(day[2] + (night[2] - day[2]) * k)})`;
  }
  return palette;
}

/** Spilled-sand lumps as (x, y, rx, ry). */
const LUMPS = [[-3, 4, 8, 3.4], [3, 7, 7, 3], [-6, 8, 5.5, 2.6], [7, 10.5, 5, 2.2], [0, 11, 4.5, 2]] as const;
/** Burst bags as (x, y, rotation). */
const BURST_BAGS = [[-14, -2.5, -0.22], [14, -3.5, 0.2], [3, 5, 0.06]] as const;

/** The dark notch punched into the ring, with a lit lip: a gap in the bags, not a body. */
function breach(ctx: CanvasRenderingContext2D, lip: string) {
  ctx.fillStyle = '#2A1A10';
  ctx.beginPath();
  ctx.moveTo(-8, -3.5); ctx.lineTo(-4.5, -7); ctx.lineTo(1, -5); ctx.lineTo(5.5, -7.5); ctx.lineTo(9, -2.5);
  ctx.lineTo(6.5, 1.5); ctx.lineTo(-6, 2.2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = lip; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-8, -3.5); ctx.lineTo(-4.5, -7); ctx.lineTo(1, -5); ctx.lineTo(5.5, -7.5); ctx.lineTo(9, -2.5); ctx.stroke();
}

/** A lumpy pile of sand slumping down the slope: shadowed underneath, lit on top, grainy. */
function spilledSand(ctx: CanvasRenderingContext2D, seed: number, c: Palette) {
  ctx.fillStyle = c.sandDark;
  ctx.beginPath();
  for (const [x, y, rx, ry] of LUMPS) { ctx.moveTo(x + rx, y + 0.8); ctx.ellipse(x, y + 0.8, rx, ry, 0, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = c.sandMid;
  ctx.beginPath();
  for (const [x, y, rx, ry] of LUMPS) { ctx.moveTo(x + rx * 0.86, y - 0.3); ctx.ellipse(x, y - 0.3, rx * 0.86, ry * 0.78, 0, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = c.sandLight;
  ctx.beginPath();
  for (const [x, y, rx, ry] of LUMPS) { ctx.moveTo(x + rx * 0.45 - 1, y - ry * 0.45); ctx.ellipse(x - 1, y - ry * 0.45, rx * 0.45, ry * 0.3, 0, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = c.sandDark;
  for (let i = 0; i < 7; i++) ctx.fillRect(-8 + hash01(seed + i * 2.1) * 18, 3 + hash01(seed + i * 3.7) * 9, 1.1, 1.1);
}

/** A split burlap bag with tied ends and a seam, lying nearly flat (never limb-like). */
function burstBag(ctx: CanvasRenderingContext2D, c: Palette) {
  ctx.fillStyle = c.bag; ctx.strokeStyle = '#3A2A1C'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-6.5, -3); ctx.quadraticCurveTo(0, -4.4, 5, -3); ctx.lineTo(6.8, -1.2); ctx.lineTo(5.6, 0); ctx.lineTo(6.8, 1.4); ctx.lineTo(5, 3); ctx.quadraticCurveTo(0, 4, -6.5, 3); ctx.quadraticCurveTo(-8, 0, -6.5, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.bagLight; ctx.fillRect(-5, -2.6, 8.5, 1.4);
  ctx.fillStyle = c.bagDark; ctx.fillRect(-6, 1.2, 10, 1.2);
  ctx.strokeStyle = c.bagDark; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-4.4, -2.6); ctx.lineTo(-4.4, 2.6); ctx.stroke();
}

/** A blown section of the ring: soot burn, ragged breach, slumped sand and burst bags. */
export function drawTornBags(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, dusk: number) {
  const colors = duskPalette(dusk);
  ctx.save();
  // Drawn 1.4x so a breach reads at a glance.
  ctx.translate(x, y); ctx.scale(1.4, 1.4);
  sootStain(ctx, 0, -1, 30, 10, 0.62, 'burn');
  sootStain(ctx, 0, -3, 17, 7, 0.7, 'soot');
  // Scorch licked up the neighbouring bags.
  sootStain(ctx, -12, -5, 7, 5, 0.45, 'soot'); sootStain(ctx, 12, -6, 6, 5, 0.4, 'soot');
  ctx.globalAlpha = 1;
  breach(ctx, colors.lip);
  spilledSand(ctx, seed, colors);
  for (let i = 0; i < BURST_BAGS.length; i++) {
    const [bx, by, rot] = BURST_BAGS[i]!;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(rot + (hash01(seed + i) - 0.5) * 0.12);
    burstBag(ctx, colors);
    ctx.restore();
  }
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
