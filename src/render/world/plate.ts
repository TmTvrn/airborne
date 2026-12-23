// The painted backdrop with every static world grade baked in, per quantised dusk / relief level.
import { assets } from '../../assets.js';
import { smoothstep } from '../../collision.js';
import { GROUND_Y, H, W, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import { BEDROCK_Y, duskAmount, puffCache, resetFxBudget } from '../common.js';
import { DevGeom, PLATE_PAD, devGeom } from './device.js';

/** Quantisation of the baked levels; neighbouring levels crossfade, so dusk still falls continuously. */
const DUSK_STEPS = 24, RELIEF_STEPS = 4;
interface PlateBake { key: string; c: HTMLCanvasElement; used: number; }

let plateBakes: PlateBake[] = [];

let bakeUse = 0;

/** Context-loss guard: resetRenderCaches() clears puffCache, which drops this token. */
function bakesValid() {
  if (puffCache.has('plate:token')) return;
  puffCache.set('plate:token', document.createElement('canvas'));
  plateBakes = [];
}

function plateBake(gm: DevGeom, di: number, ri: number): HTMLCanvasElement {
  bakesValid();
  const key = `${gm.dw}x${gm.dh}:${di}:${ri}`;
  const hit = plateBakes.find(p => p.key === key);
  if (hit) { hit.used = ++bakeUse; return hit.c; }
  let c: HTMLCanvasElement;
  if (plateBakes.length >= 2) { plateBakes.sort((a, b) => a.used - b.used); c = plateBakes.shift()!.c; }
  else c = document.createElement('canvas');
  c.width = gm.dw + gm.px * 2; c.height = gm.dh + gm.py * 2; // (re)sizing also clears it
  const x = c.getContext('2d');
  if (x) {
    x.setTransform(gm.sx, 0, 0, gm.sy, gm.px, gm.py);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    paintPlate(x, di / DUSK_STEPS);
    paintStaticGrade(x, di / DUSK_STEPS, ri / RELIEF_STEPS);
  }
  plateBakes.push({ key, c, used: ++bakeUse });
  return c;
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

/** This frame's plate blit: level A opaque, level B crossfaded over it (alpha bF). */
export const plateNow = { a: null as HTMLCanvasElement | null, b: null as HTMLCanvasElement | null, bF: 0, ox: 0, oy: 0, relief: 0 };

let lastRelief = 0;

function blitPlate(ctx: CanvasRenderingContext2D, gm: DevGeom, dusk: number, relief: number) {
  let a: HTMLCanvasElement, b: HTMLCanvasElement | null = null, f = 0;
  if (relief > 0.001) {
    // Victory: dusk has settled; crossfade along the relief wash instead.
    const di = Math.round(dusk * DUSK_STEPS), rq = relief * RELIEF_STEPS, r0 = Math.min(RELIEF_STEPS, Math.floor(rq));
    f = rq - r0;
    a = plateBake(gm, di, r0);
    if (f > 0.01 && r0 < RELIEF_STEPS) b = plateBake(gm, di, r0 + 1);
  } else {
    const dq = dusk * DUSK_STEPS, d0 = Math.min(DUSK_STEPS, Math.floor(dq));
    f = dq - d0;
    a = plateBake(gm, d0, 0);
    if (f > 0.01 && d0 < DUSK_STEPS) b = plateBake(gm, d0 + 1, 0);
  }
  plateNow.a = a; plateNow.b = b; plateNow.bF = b ? f : 0; plateNow.ox = gm.ox - gm.px; plateNow.oy = gm.oy - gm.py; plateNow.relief = relief;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.drawImage(a, plateNow.ox, plateNow.oy);
  if (b) { ctx.globalAlpha = f; ctx.drawImage(b, plateNow.ox, plateNow.oy); }
  ctx.restore();
}

export const reliefOf = (g: Game) => (g.status === 'relief' ? smoothstep(0, 1.6, g.statusTimer) : 0);

function drawPlateWithBleed(ctx: CanvasRenderingContext2D, img: HTMLImageElement, bleed = true) {
  // While the camera shakes, a slightly enlarged copy behind the plate fills the revealed margin
  // (one extra draw instead of four clamped edge strips).
  if (bleed) { const pad = 10; ctx.drawImage(img, -pad, -pad, W + pad * 2, H + pad * 2); }
  ctx.drawImage(img, 0, 0, W, H);
}

export function drawBackdrop(ctx: CanvasRenderingContext2D, dusk: number) {
  resetFxBudget(ctx); // first layer of every frame: refill the FX sprite budget
  plateNow.a = null;
  const gm = devGeom(ctx);
  if (gm && (assets.plateDay || assets.plateDusk)) { blitPlate(ctx, gm, dusk, lastRelief); return; }
  // The edge bleed only matters while the camera shakes; the day plate is hidden at full dusk.
  const t = ctx.getTransform(), sx = t.a || 1, sy = t.d || 1;
  const shaking = Math.abs(t.e / sx) > 0.01 || Math.abs(t.f / sy) > 0.01;
  const duskOnly = !!assets.plateDusk && dusk >= 0.97; // the last 3% of day plate is invisible: skip its draws
  if (assets.plateDay && !duskOnly) drawPlateWithBleed(ctx, assets.plateDay, shaking);
  else if (!assets.plateDay) {
    const pad = 10;
    const gr = ctx.createLinearGradient(0, -pad, 0, GROUND_Y); gr.addColorStop(0, '#3C74B5'); gr.addColorStop(1, '#F2D3A0');
    ctx.fillStyle = gr; ctx.fillRect(-pad, -pad, W + pad * 2, H + pad * 2);
    ctx.fillStyle = '#D9A86A'; ctx.fillRect(-pad, GROUND_Y - 80, W + pad * 2, 90);
    ctx.fillStyle = '#5A3A28'; ctx.fillRect(-pad, GROUND_Y + 8, W + pad * 2, H + pad);
    drawKnollFallback(ctx);
  }
  // A translucent dusk plate must not stack over its own enlarged copy: the day plate bleeds for it.
  if (assets.plateDusk && dusk > 0.001) { ctx.globalAlpha = duskOnly ? 1 : dusk; drawPlateWithBleed(ctx, assets.plateDusk, shaking && (duskOnly || !assets.plateDay)); ctx.globalAlpha = 1; }
}

/** Called first thing by drawDecals (which knows the Game): re-blits the plate if its relief level was stale. */
export function syncPlateRelief(ctx: CanvasRenderingContext2D, g: Game) {
  const relief = reliefOf(g);
  if (plateNow.a && Math.abs(relief - plateNow.relief) > 1e-4) {
    const gm = devGeom(ctx);
    if (gm) blitPlate(ctx, gm, duskAmount(g), relief);
  }
  lastRelief = relief;
}

function drawKnollFallback(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#9A6B45'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= 430; x += 10) ctx.lineTo(x, groundAt(x)); ctx.lineTo(430, H); ctx.closePath(); ctx.fill();
}
