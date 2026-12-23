// The painted backdrop with every static world grade baked in. A scaled, graded full-canvas draw costs
// milliseconds while a 1:1 blit of a device-resolution canvas is nearly free, so the plate is baked
// per quantised (dusk, relief) level and the two neighbouring levels crossfade.
import { assets } from '../../assets.js';
import { smoothstep } from '../../collision.js';
import { GROUND_Y, H, W, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import { BEDROCK_Y } from '../common.js';
import { PLATE_PAD, devGeom, type DevGeom } from './device.js';

const DUSK_STEPS = 24, RELIEF_STEPS = 4;
/** Only the two levels being crossfaded are ever kept. */
const MAX_BAKES = 2;
interface PlateBake { canvas: HTMLCanvasElement; w: number; h: number; dusk: number; relief: number; used: number; }
const bakes: PlateBake[] = [];
let bakeUse = 0;
/** This frame's blit: level `a` opaque, level `b` crossfaded over it at `mix`. */
const now = { a: null as HTMLCanvasElement | null, b: null as HTMLCanvasElement | null, mix: 0, ox: 0, oy: 0 };

export function resetPlateCache() { bakes.length = 0; now.a = now.b = null; }

/** 0..1: the golden-hour wash of the relief finale. */
export const reliefOf = (g: Game) => (g.status === 'relief' ? smoothstep(0, 1.6, g.statusTimer) : 0);

function plateBake(gm: DevGeom, dusk: number, relief: number): HTMLCanvasElement {
  const w = gm.dw + gm.px * 2, h = gm.dh + gm.py * 2;
  let oldest: PlateBake | undefined;
  for (const bake of bakes) {
    if (bake.w === w && bake.h === h && bake.dusk === dusk && bake.relief === relief) { bake.used = ++bakeUse; return bake.canvas; }
    if (!oldest || bake.used < oldest.used) oldest = bake;
  }
  const reuse = bakes.length >= MAX_BAKES ? oldest : undefined;
  const bake = reuse ?? { canvas: document.createElement('canvas'), w, h, dusk, relief, used: 0 };
  if (!reuse) bakes.push(bake);
  Object.assign(bake, { w, h, dusk, relief, used: ++bakeUse });
  bake.canvas.width = w; bake.canvas.height = h; // (re)sizing also clears it
  const x = bake.canvas.getContext('2d');
  if (x) {
    x.setTransform(gm.sx, 0, 0, gm.sy, gm.px, gm.py);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    paintPlate(x, dusk / DUSK_STEPS);
    paintStaticGrade(x, dusk / DUSK_STEPS, relief / RELIEF_STEPS);
  }
  return bake.canvas;
}

export function drawBackdrop(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const gm = devGeom(ctx), relief = reliefOf(g);
  // At victory dusk has settled, so the crossfade runs along the relief wash instead.
  const victory = relief > 0.001;
  const steps = victory ? RELIEF_STEPS : DUSK_STEPS;
  const q = (victory ? relief : dusk) * steps, level = Math.min(steps, Math.floor(q)), mix = q - level;
  const settled = Math.round(dusk * DUSK_STEPS);
  now.a = victory ? plateBake(gm, settled, level) : plateBake(gm, level, 0);
  now.b = mix > 0.01 && level < steps ? (victory ? plateBake(gm, settled, level + 1) : plateBake(gm, level + 1, 0)) : null;
  now.mix = mix; now.ox = gm.ox - gm.px; now.oy = gm.oy - gm.py;
  blitPlate(ctx);
}

/** Blits the frame's baked plate pixel-aligned (also used to redraw patches of it over the units). */
export function blitPlate(ctx: CanvasRenderingContext2D) {
  if (!now.a) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.drawImage(now.a, now.ox, now.oy);
  if (now.b) { ctx.globalAlpha = now.mix; ctx.drawImage(now.b, now.ox, now.oy); }
  ctx.restore();
}

/** Plate (day/dusk crossfade) with an enlarged copy behind it filling the shake margin. */
function paintPlate(x: CanvasRenderingContext2D, dusk: number) {
  const P = PLATE_PAD, day = assets.plateDay, dk = assets.plateDusk;
  const duskOnly = !!dk && dusk >= 0.97;
  if (day && !duskOnly) { x.drawImage(day, -P, -P, W + P * 2, H + P * 2); x.drawImage(day, 0, 0, W, H); }
  else if (!day) {
    const gr = x.createLinearGradient(0, -P, 0, GROUND_Y); gr.addColorStop(0, '#3C74B5'); gr.addColorStop(1, '#F2D3A0');
    x.fillStyle = gr; x.fillRect(-P, -P, W + P * 2, H + P * 2);
    x.fillStyle = '#D9A86A'; x.fillRect(-P, GROUND_Y - 80, W + P * 2, 90);
    x.fillStyle = '#5A3A28'; x.fillRect(-P, GROUND_Y + 8, W + P * 2, H + P);
    drawKnollFallback(x);
  }
  if (dk && dusk > 0.001) {
    x.globalAlpha = duskOnly ? 1 : dusk;
    x.drawImage(dk, -P, -P, W + P * 2, H + P * 2); x.drawImage(dk, 0, 0, W, H);
    x.globalAlpha = 1;
  }
}

function drawKnollFallback(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#9A6B45'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= 430; x += 10) ctx.lineTo(x, groundAt(x)); ctx.lineTo(430, H); ctx.closePath(); ctx.fill();
}

/** Static world grade (baked into the plate): dusk mute + sky multiply, relief wash, world vignette. */
export function paintStaticGrade(ctx: CanvasRenderingContext2D, dusk: number, relief: number) {
  const X = -PLATE_PAD, Y = -PLATE_PAD, PW = W + PLATE_PAD * 2, PH = H + PLATE_PAD * 2; // covers the shake margin
  ctx.save();
  if (dusk > 0.05 && relief < 1) {
    // Dusk figure-ground: mute and deepen the saturated magenta sky a touch, so red-orange hostile
    // rims and pink telegraphs separate from it. Strongest high in the sky, none on the ground band.
    const k = dusk * (1 - relief);
    ctx.globalCompositeOperation = 'saturation';
    const mute = ctx.createLinearGradient(0, 0, 0, GROUND_Y - 40);
    mute.addColorStop(0, `rgba(128,128,128,${0.32 * k})`); mute.addColorStop(0.75, `rgba(128,128,128,${0.24 * k})`); mute.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = mute; ctx.fillRect(X, Y, PW, GROUND_Y - 40 - Y);
    ctx.globalCompositeOperation = 'multiply';
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, `rgba(176,160,196,${0.42 * k})`); sky.addColorStop(0.7, `rgba(206,186,206,${0.22 * k})`); sky.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sky; ctx.fillRect(X, Y, PW, GROUND_Y - Y);
  }
  if (relief > 0) {
    // Triumphant golden-hour wash over the painted world.
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.32 * relief;
    const wash = ctx.createLinearGradient(0, 0, 0, H);
    wash.addColorStop(0, '#FFB45A'); wash.addColorStop(0.6, '#FFC878'); wash.addColorStop(1, '#E88A3C');
    ctx.fillStyle = wash; ctx.fillRect(X, Y, PW, PH);
    ctx.globalAlpha = 1;
    // Deepen the upper sky so the finale reads as a dramatic sunset: the wing, the fire and the black
    // smoke all need something darker than themselves to stand against.
    ctx.globalCompositeOperation = 'multiply';
    const deep = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    deep.addColorStop(0, `rgba(122,104,168,${0.62 * relief})`); deep.addColorStop(0.55, `rgba(188,128,150,${0.4 * relief})`);
    deep.addColorStop(0.85, `rgba(228,160,120,${0.18 * relief})`); deep.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = deep; ctx.fillRect(X, Y, PW, GROUND_Y - Y);
    ctx.globalCompositeOperation = 'source-over';
    // The relief carpet's fire warms the field from the ground up (baked, no per-frame cost). Kept
    // restrained: a stronger flood bleached the sunset to pastel and swallowed silhouettes and smoke.
    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.beginPath(); ctx.rect(X, Y, PW, BEDROCK_Y - Y); ctx.clip();
    ctx.translate(W * 0.62, GROUND_Y - 16); ctx.scale(1, 0.5);
    const gl = ctx.createRadialGradient(0, 0, 10, 0, 0, W * 0.6);
    gl.addColorStop(0, `rgba(255,190,120,${0.2 * relief})`); gl.addColorStop(0.4, `rgba(255,140,70,${0.09 * relief})`); gl.addColorStop(0.75, `rgba(255,110,50,${0.02 * relief})`); gl.addColorStop(1, 'rgba(255,100,40,0)');
    ctx.fillStyle = gl; ctx.fillRect(-W * 0.62, -W * 0.62, W * 1.24, W * 1.24);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalCompositeOperation = 'source-over';
  // Edge vignette on the world (dusk deepens it; lighter during the victory).
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(25,10,20,${(0.26 + dusk * 0.14) * (1 - relief * 0.15)})`);
  ctx.fillStyle = v; ctx.fillRect(X, Y, PW, PH);
  ctx.restore();
}
