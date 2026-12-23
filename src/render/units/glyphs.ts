// Small shared effects drawn on units: strobes, flame cones, warning plates, label plates, damage leaks, muzzle flashes.
import { FONT_DISPLAY, TAU, clock, fract, getPuff } from '../common.js';
import { CREAM, INK, PLATE, TEL, blink, still } from './palette.js';
import { labelWidth } from './telegraph/textWidth.js';

/** Blinking navigation strobe: a solid lamp that flares on a short duty cycle. */
// (A small halo: big ones read as lens flares pasted over every airframe.)
export function strobe(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number, lamp = '#FF2A1C', glow = 'rgba(255,48,28,0.6)') {
  const on = blink(1.35, 0.34, phase);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
  ctx.fillStyle = on ? '#FFF4EA' : lamp; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill();
  if (on) {
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getPuff(glow), x - 6, y - 6, 12, 12);
    ctx.globalCompositeOperation = prev;
  }
}

function cone(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, thick: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x, y - thick);
  ctx.quadraticCurveTo(x + len * 0.55, y - thick * 0.85, x + len, y);
  ctx.quadraticCurveTo(x + len * 0.55, y + thick * 0.85, x, y + thick);
  ctx.closePath(); ctx.fill();
}
/** Crisp layered flame cone pointing along +x (no per-frame gradients). */
export function flameCone(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, thick: number, outer: string, inner: string, core: string) {
  cone(ctx, x, y, len, thick, outer);
  cone(ctx, x, y, len * 0.66, thick * 0.66, inner);
  cone(ctx, x, y, len * 0.34, thick * 0.4, core);
}

/** The warning plate's triangle of radius `r`, offset by (dx, dy). */
function plateTriangle(ctx: CanvasRenderingContext2D, r: number, dx = 0, dy = 0) {
  ctx.beginPath(); ctx.moveTo(dx, dy - r); ctx.lineTo(dx + r * 1.1, dy + r * 0.76); ctx.lineTo(dx - r * 1.1, dy + r * 0.76); ctx.closePath();
}

/** Paint wear, clipped to the plate: lit upper edge, shaded base, chips and scratches. */
function plateWear(ctx: CanvasRenderingContext2D, r: number) {
  ctx.save(); plateTriangle(ctx, r - 1.2); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-r * 1.2, r * 0.42, r * 2.4, r * 0.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-r * 0.92, r * 0.62); ctx.lineTo(0, -r * 0.86); ctx.lineTo(r * 0.5, -r * 0.08); ctx.stroke();
  ctx.fillStyle = 'rgba(70,56,48,0.85)';
  ctx.beginPath();
  ctx.moveTo(r * 0.66, r * 0.4); ctx.lineTo(r * 0.86, r * 0.5); ctx.lineTo(r * 0.7, r * 0.66); ctx.closePath();
  ctx.moveTo(-r * 0.5, -r * 0.1); ctx.lineTo(-r * 0.36, -r * 0.24); ctx.lineTo(-r * 0.32, -r * 0.06); ctx.closePath();
  ctx.moveTo(-r * 0.2, r * 0.62); ctx.lineTo(-r * 0.04, r * 0.58); ctx.lineTo(-r * 0.1, r * 0.72); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,14,10,0.35)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-r * 0.62, r * 0.28); ctx.lineTo(-r * 0.3, r * 0.4); ctx.moveTo(r * 0.3, r * 0.1); ctx.lineTo(r * 0.6, r * 0.02); ctx.stroke();
  ctx.restore();
}

/** Rivet positions as fractions of the plate radius. */
const RIVETS = [[0, -0.58], [0.7, 0.5], [-0.7, 0.5]] as const;

/** Stencil "!": tapered bar with a stencil bridge, then the dot. */
function stencilMark(ctx: CanvasRenderingContext2D, r: number, color: string) {
  const bw = r * 0.26;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-bw / 2, -r * 0.42); ctx.lineTo(bw / 2, -r * 0.42); ctx.lineTo(bw * 0.36, -r * 0.1); ctx.lineTo(-bw * 0.36, -r * 0.1); ctx.closePath();
  ctx.moveTo(-bw * 0.33, -r * 0.03); ctx.lineTo(bw * 0.33, -r * 0.03); ctx.lineTo(bw * 0.2, r * 0.24); ctx.lineTo(-bw * 0.2, r * 0.24); ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.arc(0, r * 0.45, bw * 0.5, 0, TAU); ctx.fill();
}

/**
 * Painted stencil warning plate: a riveted steel triangle in an ink frame with a drop shadow,
 * chipped and scratched paint, and a sprayed stencil "!".
 */
export function hazard(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, mark: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  // drop shadow + iron frame
  plateTriangle(ctx, r, 2.2, 3.2); ctx.fillStyle = 'rgba(10,4,4,0.42)'; ctx.fill(); ctx.strokeStyle = 'rgba(10,4,4,0.42)'; ctx.lineWidth = 6; ctx.stroke();
  plateTriangle(ctx, r); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#5B4D45'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.fillStyle = fill; ctx.fill();
  plateWear(ctx, r);
  ctx.fillStyle = '#D9CBB4'; ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
  for (const [u, v] of RIVETS) { ctx.beginPath(); ctx.arc(u * r, v * r, Math.max(1.2, r * 0.075), 0, TAU); ctx.fill(); ctx.stroke(); }
  stencilMark(ctx, r, mark);
  ctx.restore();
}

/** Small stencilled label on a dark plate (telegraph captions such as "AIR MINE"). */
export function tag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, edge: string = TEL, size = 10, ink: string = CREAM) {
  const font = `900 ${size}px ${FONT_DISPLAY}`;
  const w = labelWidth(ctx, font, text) + 10, h = size + 6;
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PLATE;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 3); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = ink; ctx.fillText(text, x, y + 0.5);
}

/** Sparks + smoke wisp leaking from a damaged hull (local coordinates). */
export function damageLeak(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  const prev = ctx.globalCompositeOperation;
  const f = still() ? 0.6 : 0.5 + 0.5 * Math.sin(clock * 31 + seed * 3.1);
  ctx.globalAlpha = 0.55;
  const smoke = getPuff('rgba(38,32,30,0.8)');
  const rise = still() ? 0.4 : (clock * 1.7 + seed * 0.37) % 1;
  ctx.drawImage(smoke, x - 6 + rise * 7, y - 9 - rise * 12, 12 + rise * 8, 12 + rise * 8);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  const s = 7 + f * 5;
  ctx.drawImage(getPuff('', true), x - s / 2, y - s / 2, s, s);
  ctx.fillStyle = '#FFF1C4';
  for (let i = 0; i < 3; i++) {
    const a = seed * 1.7 + i * 2.1 + Math.floor(clock * 14) * 0.9;
    const d = 3 + ((i * 3 + Math.floor(clock * 14)) % 5);
    ctx.fillRect(x + Math.cos(a) * d - 0.6, y + Math.sin(a) * d - 1.6, 1.2, 1.2);
  }
  ctx.globalCompositeOperation = prev;
}

// An eight-point star with a long forward flare (perpendicular side spikes: it never reads as an arrowhead).
const Q = Math.PI / 4;
const SPIKES: ReadonlyArray<readonly [angle: number, length: number]> = [[-3 * Q, 0.24], [-2 * Q, 0.52], [-Q, 0.3], [0, 1], [Q, 0.3], [2 * Q, 0.52], [3 * Q, 0.24], [4 * Q, 0.3]];

function starPath(ctx: CanvasRenderingContext2D, length: number, waist: number) {
  ctx.beginPath();
  for (let i = 0; i < SPIKES.length; i++) {
    const [a0, l] = SPIKES[i]!, a1 = SPIKES[(i + 1) % SPIKES.length]![0];
    const mid = i === SPIKES.length - 1 ? (a0 + a1 + TAU) / 2 : (a0 + a1) / 2;
    ctx.lineTo(Math.cos(a0) * length * l, Math.sin(a0) * length * l);
    ctx.lineTo(Math.cos(mid) * waist, Math.sin(mid) * waist);
  }
  ctx.closePath();
}

/** Star-shaped muzzle bloom along `ang` (local coordinates): ink edge, orange, yellow, white-hot core. */
export function muzzleFlash(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, k: number, seed: number) {
  const f = still() ? 0.8 : 0.6 + 0.4 * fract(Math.sin(Math.floor(clock * 60) * 12.9898 + seed * 78.233) * 43758.5453);
  const L = (13 + 8 * f) * (0.7 + 0.3 * k), r0 = 2.4 + 1.2 * k;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.85 * k;
  ctx.drawImage(getPuff('rgba(255,160,60,0.9)'), -L * 0.55, -L * 0.75, L * 1.5, L * 1.5);
  ctx.globalCompositeOperation = prev; ctx.globalAlpha = 1;
  ctx.lineJoin = 'round';
  starPath(ctx, L, r0); ctx.strokeStyle = 'rgba(30,10,6,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#FF7A22'; ctx.fill();
  starPath(ctx, L * 0.68, r0 * 0.68); ctx.fillStyle = '#FFD860'; ctx.fill();
  starPath(ctx, L * 0.38, r0 * 0.38); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.restore();
}
