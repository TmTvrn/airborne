// World layer: painted plate, decals, cactus, contact shadows and the final colour grade.
import { assets } from '../assets.js';
import { BUNKER, CACTUS, GROUND_Y, H, W, groundAt } from '../config.js';
import { clamp, smoothstep } from '../collision.js';
import type { Game } from '../game.js';
import type { Decal } from '../types.js';
import {
  TAU, BEDROCK_Y, clock, pos, star, duskAmount, puffCache, reducedMotion, hash01, sootHalo, sootStain, bakedSprite, resetFxBudget, drawGlow, drawFlame, drawSmokeColumn, SMOKE,
  drawLightPool, poolSprite, ruinFxBudget, FillBatch, spend, getGlow, extendFxBudget
} from './common.js';

export function drawPlateWithBleed(ctx: CanvasRenderingContext2D, img: HTMLImageElement, bleed = true) {
  // While the camera shakes, a slightly enlarged copy behind the plate fills the revealed margin
  // (one extra draw instead of four clamped edge strips).
  if (bleed) { const pad = 10; ctx.drawImage(img, -pad, -pad, W + pad * 2, H + pad * 2); }
  ctx.drawImage(img, 0, 0, W, H);
}

// ---- Baked, graded plate -------------------------------------------------------------------------
// Measured (Round 4, headless CPU raster at 1402x876): a scaled, filtered full-canvas draw costs
// 3-8 ms (the 1920x1200 plate downscaled, twice while dusk crossfades), a 'saturation' composite
// ~3 ms and a full-canvas gradient ~1 ms, while a 1:1 blit of a device-resolution canvas at an
// integer offset is nearly free. So the plate and every static world grade (dusk mute + sky
// multiply, relief wash, world vignette) are baked per quantised (dusk, relief) level into
// device-resolution canvases (with a bleed margin for the camera shake) and blitted pixel-aligned;
// the two neighbouring levels crossfade, so dusk still falls continuously.
const PLATE_PAD = 16, DUSK_STEPS = 24, RELIEF_STEPS = 4;
interface DevGeom { sx: number; sy: number; dw: number; dh: number; px: number; py: number; ox: number; oy: number; }
/** Device geometry of the current (scale + translate) transform, or null if it is rotated/skewed. */
function devGeom(ctx: CanvasRenderingContext2D): DevGeom | null {
  const t = ctx.getTransform();
  if (Math.abs(t.b) > 1e-6 || Math.abs(t.c) > 1e-6 || t.a <= 0 || t.d <= 0) return null;
  return { sx: t.a, sy: t.d, dw: Math.round(W * t.a), dh: Math.round(H * t.d), px: Math.ceil(PLATE_PAD * t.a), py: Math.ceil(PLATE_PAD * t.d), ox: Math.round(t.e), oy: Math.round(t.f) };
}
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
/** This frame's plate blit: level A opaque, level B crossfaded over it (alpha bF). */
const plateNow = { a: null as HTMLCanvasElement | null, b: null as HTMLCanvasElement | null, bF: 0, ox: 0, oy: 0, relief: 0 };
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
const reliefOf = (g: Game) => (g.status === 'relief' ? smoothstep(0, 1.6, g.statusTimer) : 0);
/**
 * The front sandbags of the pit, redrawn over the gun bases and crew: the same baked, graded
 * plate pixels inside `clip`, plus this frame's live world light (fire light, alarm pulse, flash).
 * Returns false when no baked plate is available (caller falls back to its own patch).
 */
export function drawPlateClip(ctx: CanvasRenderingContext2D, clip: Path2D): boolean {
  const a = plateNow.a;
  if (!a) return false;
  ctx.save();
  ctx.clip(clip);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.drawImage(a, plateNow.ox, plateNow.oy);
  if (plateNow.b) { ctx.globalAlpha = plateNow.bF; ctx.drawImage(plateNow.b, plateNow.ox, plateNow.oy); }
  ctx.restore();
  if (gradeG) { fireReplay = true; applyLiveGrade(ctx, gradeG, gradeDusk); fireReplay = false; }
  ctx.restore();
  return true;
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
function syncPlateRelief(ctx: CanvasRenderingContext2D, g: Game) {
  const relief = reliefOf(g);
  if (plateNow.a && Math.abs(relief - plateNow.relief) > 1e-4) {
    const gm = devGeom(ctx);
    if (gm) blitPlate(ctx, gm, duskAmount(g), relief);
  }
  lastRelief = relief;
}

export function drawKnollFallback(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#9A6B45'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= 430; x += 10) ctx.lineTo(x, groundAt(x)); ctx.lineTo(430, H); ctx.closePath(); ctx.fill();
}

// ---- Decals: craters, scorch marks and burning wrecks ------------------------------------------

type WreckKind = 'tank' | 'heli' | 'transport';
const wreckKind = (r: number): WreckKind => (r >= 36 ? 'transport' : r >= 28 && r <= 34 ? 'tank' : 'heli');
const WRECK_LIFE = 45, MARK_LIFE = 30;

const filterOK = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;

/**
 * Burnt-out copy of (part of) a sprite: the painted camo kept but scorched about half as dark and
 * desaturated, soot-streaked from below, torn open (dark ragged holes with bright torn-metal lips),
 * speckled with embers, inside a thin neutral ink outline (never the hostile red rim), so a hulk
 * reads as wrecked scenery, not a live threat and not a black cut-out. Cached.
 */
const CHAR_PAD = 5;
function charred(name: 'tank' | 'heli' | 'transport', part: 'hull' | 'turret' | 'all'): { c: HTMLCanvasElement; w: number; h: number } | null {
  const s = assets.sprites[name];
  if (!s) return null;
  const key = `char2:${name}:${part}`;
  const iw = s.img.naturalWidth, ih = s.img.naturalHeight;
  // Tank sprite: turret block is the top ~38% (middle 60% of the width), hull + tracks below.
  const rx = part === 'turret' ? 0.2 : 0, rw = part === 'turret' ? 0.6 : 1;
  const ry = part === 'hull' ? 0.35 : 0, rh = part === 'hull' ? 0.65 : part === 'turret' ? 0.4 : 1;
  const sx = Math.round(iw * rx), sy = Math.round(ih * ry), sw = Math.max(1, Math.round(iw * rw)), sh = Math.max(1, Math.round(ih * rh));
  const scale = s.w / iw, P = CHAR_PAD, cw = sw + P * 2, chh = sh + P * 2;
  let c = puffCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = cw; c.height = chh;
    const x = c.getContext('2d');
    const tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = chh;
    const t = tmp.getContext('2d');
    if (x && t) {
      // Neutral ink outline: the silhouette in dark umber, stamped round the body.
      t.drawImage(s.img, sx, sy, sw, sh, P, P, sw, sh);
      t.globalCompositeOperation = 'source-in'; t.fillStyle = '#1B130E'; t.fillRect(0, 0, cw, chh);
      for (let a = 0; a < 8; a++) x.drawImage(tmp, Math.cos(a * Math.PI / 4) * 2.6, Math.sin(a * Math.PI / 4) * 2.6);
      // The scorched body: camo kept, darkened ~50% and desaturated toward ash and rust.
      if (filterOK) x.filter = 'saturate(0.5) brightness(0.5) contrast(1.18) sepia(0.32)';
      x.drawImage(s.img, sx, sy, sw, sh, P, P, sw, sh);
      x.filter = 'none';
      x.globalCompositeOperation = 'source-atop';
      if (!filterOK) { x.fillStyle = 'rgba(30,22,16,0.5)'; x.fillRect(0, 0, cw, chh); }
      // Soot climbing from the bottom, and blotches of burn and heat-rust.
      const up = x.createLinearGradient(0, chh, 0, chh * 0.25);
      up.addColorStop(0, 'rgba(14,10,8,0.72)'); up.addColorStop(1, 'rgba(14,10,8,0)');
      x.fillStyle = up; x.fillRect(0, 0, cw, chh);
      for (let i = 0; i < 7; i++) {
        const bx = hash01(i * 3.1 + sw) * cw, by = hash01(i * 5.7 + sh) * chh, br = (0.1 + 0.16 * hash01(i * 9.3)) * Math.max(cw, chh) * 0.5;
        const gr = x.createRadialGradient(bx, by, 0, bx, by, br), rust = i % 3 === 0;
        gr.addColorStop(0, rust ? 'rgba(132,58,24,0.42)' : 'rgba(10,7,5,0.55)'); gr.addColorStop(1, rust ? 'rgba(132,58,24,0)' : 'rgba(10,7,5,0)');
        x.fillStyle = gr; x.fillRect(0, 0, cw, chh);
      }
      // Torn panels: ragged dark holes punched into the upper body, each with a lit torn-metal lip.
      const holes = part === 'turret' ? 1 : 3;
      for (let i = 0; i < holes; i++) {
        const hx = P + sw * (0.18 + 0.64 * hash01(i * 7.7 + sw * 0.13)), hy = P + sh * (0.28 + 0.3 * hash01(i * 4.1 + sh * 0.7)), hr = Math.min(sw, sh) * (0.1 + 0.06 * hash01(i * 2.3));
        x.beginPath();
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2, rr = hr * (0.55 + 0.6 * hash01(i * 13 + k * 1.7));
          if (k) x.lineTo(hx + Math.cos(a) * rr * 1.3, hy + Math.sin(a) * rr * 0.8); else x.moveTo(hx + Math.cos(a) * rr * 1.3, hy + Math.sin(a) * rr * 0.8);
        }
        x.closePath();
        x.fillStyle = '#120C09'; x.fill();
        x.strokeStyle = 'rgba(206,176,140,0.7)'; x.lineWidth = 1.6; x.stroke();
        // the fire inside glowing through the hole
        const eg = x.createRadialGradient(hx, hy + hr * 0.3, 0, hx, hy + hr * 0.3, hr * 0.9);
        eg.addColorStop(0, 'rgba(255,128,40,0.85)'); eg.addColorStop(1, 'rgba(255,90,20,0)');
        x.fillStyle = eg; x.fillRect(hx - hr * 1.4, hy - hr, hr * 2.8, hr * 2);
      }
      // Ember speckles: hot flecks in the scorched paint.
      for (let i = 0; i < 26; i++) {
        const ex = P + hash01(i * 1.93 + sw * 0.37) * sw, ey = P + sh * (0.3 + 0.65 * hash01(i * 3.71 + sh * 0.11)), er = 1 + 1.6 * hash01(i * 5.3);
        x.fillStyle = i % 3 ? 'rgba(255,118,36,0.85)' : 'rgba(255,214,120,0.9)';
        x.fillRect(ex, ey, er, er * 0.8);
      }
      // A thin ash highlight along the top edges so the shape holds against dark smoke.
      const hl = x.createLinearGradient(0, 0, 0, chh * 0.3);
      hl.addColorStop(0, 'rgba(196,172,146,0.4)'); hl.addColorStop(1, 'rgba(180,156,130,0)');
      x.fillStyle = hl; x.fillRect(0, 0, cw, chh);
      x.globalCompositeOperation = 'source-over';
    }
    puffCache.set(key, c);
  }
  return { c, w: cw * scale, h: chh * scale };
}

/** Irregular filled ellipse (optionally only its upper half) for organic ground marks. */
function blob(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed: number, jag: number, color: string, upper = false) {
  ctx.fillStyle = color;
  ctx.beginPath();
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = upper ? Math.PI + (i / n) * Math.PI : (i / n) * TAU;
    const j = 1 + (hash01(seed * 3.1 + (i % n) * 1.93) - 0.5) * 2 * jag;
    const px = cx + Math.cos(t) * rx * j, py = cy + Math.sin(t) * ry * j;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  if (upper) ctx.quadraticCurveTo(cx, cy + ry * 0.35, cx - rx, cy);
  ctx.closePath(); ctx.fill();
}

/** Sand slumps back into a crater in two steps (at these ages, in seconds); each step is an incremental overlay. */
const SLUMP_AGES = [6, 13] as const;
const slumpSteps = (age: number) => (age >= SLUMP_AGES[1] ? 2 : age >= SLUMP_AGES[0] ? 1 : 0);

// Ground-mark palette, day -> dusk (the dusk plate's sand is a darker rose-umber).
const MARK_DAY = { berm: [168, 122, 72], lit: [217, 174, 116], wall: [82, 54, 36], lip: [242, 210, 158] } as const;
const MARK_DUSK = { berm: [122, 72, 60], lit: [160, 104, 86], wall: [62, 36, 32], lip: [190, 128, 104] } as const;
let markCol = { berm: '', lit: '', wall: '', lip: '' };
function setMarkPalette(dusk: number) {
  const mix = (k: keyof typeof MARK_DAY) => { const a = MARK_DAY[k], b = MARK_DUSK[k]; return `rgb(${Math.round(a[0] + (b[0] - a[0]) * dusk)},${Math.round(a[1] + (b[1] - a[1]) * dusk)},${Math.round(a[2] + (b[2] - a[2]) * dusk)})`; };
  markCol = { berm: mix('berm'), lit: mix('lit'), wall: mix('wall'), lip: mix('lip') };
}

/** Soft scorch burn centred at (x, y) (in the mark's local frame): brown halo, sooty heart, short streaks. */
function scorchBurn(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, s: number, fade: number) {
  sootStain(ctx, x, y, r * 2.3, r * 0.56, 0.7 * fade, 'burn');
  sootStain(ctx, x + (hash01(s * 2.3) - 0.5) * r * 0.3, y - r * 0.02, r * 1.15, r * 0.3, 0.62 * fade, 'soot');
  // A few short, irregular soot streaks thrown out along the ground (tapered, faint).
  ctx.globalAlpha = 0.3 * fade;
  ctx.fillStyle = 'rgb(44,28,18)';
  ctx.beginPath();
  const n = 5 + Math.floor(hash01(s * 7.9) * 3);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + (hash01(s + i * 1.7) - 0.5) * 0.7, ca = Math.cos(ang), sa = Math.sin(ang);
    const r0 = r * 0.55, r1 = r * (1 + 0.7 * hash01(s + i * 2.9)), w = r * (0.05 + 0.05 * hash01(s + i * 3.1));
    const ax = x + ca * r0 * 1.15, ay = y + sa * r0 * 0.27, bx = x + ca * r1 * 1.15, by = y + sa * r1 * 0.27;
    ctx.moveTo(ax - sa * w, ay + ca * w * 0.3); ctx.quadraticCurveTo((ax + bx) / 2 + sa * w * 0.5, (ay + by) / 2, bx, by); ctx.lineTo(ax + sa * w, ay - ca * w * 0.3); ctx.closePath();
  }
  ctx.fill();
  ctx.globalAlpha = fade;
}

/** Craters render in passes (0 halo, 1 berm, 2 bowl) so overlapping impacts merge into one trench. */
function drawGroundMark(ctx: CanvasRenderingContext2D, d: Decal, pass = 2, slump = 0) {
  const fade = 1;
  const r = d.r, s = d.seed;
  ctx.save();
  ctx.translate(d.x, d.y + 1);
  if (d.kind === 'crater') {
    // Every crater is its own shape: size, aspect, tilt (following the slope it sits on), bowl
    // offset, berm raggedness and thrown-sand spray all come from the seed, so a series of hits
    // never reads as a stamped row of identical ovals.
    const sz = 0.72 + 0.62 * hash01(s * 1.37), asp = 0.78 + 0.5 * hash01(s * 2.11);
    const slope = Math.atan2(groundAt(d.x + 8) - groundAt(d.x - 8), 16);
    ctx.rotate(slope * 0.85 + (hash01(s * 3.3) - 0.5) * 0.14);
    const rr = r * sz, off = (hash01(s * 4.4) - 0.5) * rr * 0.36, jag = 0.12 + 0.16 * hash01(s * 5.9);
    const side = slope > 0.05 ? 1 : slope < -0.05 ? -1 : hash01(s * 6.6) < 0.5 ? -1 : 1;
    if (pass === 0) {
      // Soft brown blast stain around the crater (feathered into the sand), sootier near the hole.
      sootStain(ctx, off * 0.5, 0, rr * (2.1 + 0.8 * hash01(s * 7.7)), rr * 0.62 * asp, 0.6 * fade, 'burn');
      sootStain(ctx, off * 0.6, 0, rr * 1.3, rr * 0.36 * asp, 0.32 * fade, 'soot');
      ctx.restore(); return;
    }
    ctx.globalAlpha = fade;
    if (pass === 1) {
      blob(ctx, side * rr * 0.12, -rr * 0.08, rr * (1.28 + 0.2 * hash01(s * 8.1)), rr * 0.44 * asp, s, jag, markCol.berm);
      ctx.globalAlpha = fade * 0.8;
      blob(ctx, side * rr * 0.08, -rr * 0.16, rr * 1.12, rr * 0.3 * asp, s + 2, jag * 0.9, markCol.lit, true);
      // Sand thrown downhill / to one side in a ragged spray.
      ctx.globalAlpha = fade * 0.55;
      ctx.fillStyle = markCol.berm;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a0 = (hash01(s + i * 2.9) - 0.5) * 0.9, len = rr * (1.5 + 1.1 * hash01(s + i * 3.7)), w = rr * (0.08 + 0.08 * hash01(s + i * 4.3));
        const ex = side * Math.cos(a0) * len, ey = Math.sin(a0) * len * 0.22 * asp;
        ctx.moveTo(side * rr * 0.8, -w); ctx.quadraticCurveTo(ex * 0.7, ey - w * 2, ex, ey); ctx.quadraticCurveTo(ex * 0.7, ey + w, side * rr * 0.8, w);
      }
      ctx.fill();
      ctx.restore(); return;
    }
    // Bowl: three kinds (deep hole, shallow scoop, scorched scar), and sand slumps back in as the
    // crater ages, so an old walking barrage fades into a ragged scar instead of a row of ovals.
    const type = hash01(s * 11.7), settle = slump * 0.5;
    const bowlA = fade * (1 - 0.62 * settle);
    if (type < 0.72) {
      const deep = type < 0.4, bw = deep ? 0.92 : 0.66;
      ctx.globalAlpha = bowlA;
      blob(ctx, off, -rr * 0.03, rr * (bw + 0.16 * hash01(s * 9.2)), rr * (deep ? 0.25 : 0.18) * asp, s + 4, jag * 0.8, '#24170F');
      blob(ctx, off, -rr * 0.1, rr * bw * 0.84, rr * 0.14 * asp, s + 6, 0.1, markCol.wall, true);
      ctx.globalAlpha = bowlA * 0.8;
      if (deep) blob(ctx, off + rr * 0.1, -rr * 0.02, rr * 0.52, rr * 0.12 * asp, s + 8, 0.1, '#0E0907');
      if (settle < 0.6) {
        ctx.globalAlpha = fade * 0.3 * (1 - settle);
        ctx.strokeStyle = markCol.lip; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.ellipse(off, -rr * 0.02, rr * bw, rr * 0.27 * asp, 0, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
      }
    } else {
      // Scorched scar: a soft burn with a shallow scoop, no bowl.
      scorchBurn(ctx, off, 0, rr * 0.8, s + 3, bowlA);
      ctx.globalAlpha = bowlA * 0.45;
      blob(ctx, off, -rr * 0.04, rr * 0.55, rr * 0.1 * asp, s + 4, 0.12, markCol.wall);
    }
    // Thrown clods: sand-dark (not black), so a run of craters reads as churned ground, not noise.
    ctx.globalAlpha = fade * 0.75;
    ctx.fillStyle = markCol.wall;
    const clods = 3 + Math.floor(hash01(s * 10.3) * 5);
    for (let i = 0; i < clods; i++) {
      const ang = hash01(s + i * 1.7) * TAU, dd = rr * (1.3 + hash01(s + i * 2.3) * 1.4), cs = 1 + hash01(s + i * 4.1) * 2.4;
      ctx.fillRect(Math.cos(ang) * dd - cs / 2 + side * rr * 0.2, Math.sin(ang) * dd * 0.28 * asp - cs / 2, cs, cs * 0.75);
    }
  } else if (d.kind === 'scorch') {
    // Blast burn: a soft, sooty radial stain that is brown and feathered into the sand at the edge,
    // darker at the heart, with a few short irregular soot streaks (no black spikes).
    scorchBurn(ctx, 0, 0, r, s, fade);
  } else {
    // Wreck bed: wide soot stain the hulk sits in.
    const w = wreckKind(r) === 'transport' ? r * 2.6 : r * 2.2;
    sootHalo(ctx, 0, 0, w, r * 0.42, fade * 1.2);
  }
  ctx.restore();
}

/**
 * Incremental "sand slumps back in" step for a crater already baked into its layer: the berm colour
 * washed over the bowl lightens it toward a settled scar without re-rendering the layer.
 */
function slumpMark(ctx: CanvasRenderingContext2D, d: Decal) {
  if (d.kind !== 'crater') return;
  const s = d.seed, sz = 0.72 + 0.62 * hash01(s * 1.37), asp = 0.78 + 0.5 * hash01(s * 2.11);
  const slope = Math.atan2(groundAt(d.x + 8) - groundAt(d.x - 8), 16);
  const rr = d.r * sz, off = (hash01(s * 4.4) - 0.5) * rr * 0.36, jag = 0.12 + 0.16 * hash01(s * 5.9);
  const type = hash01(s * 11.7), bw = type < 0.4 ? 0.92 : type < 0.72 ? 0.66 : 0.9;
  ctx.save();
  ctx.translate(d.x, d.y + 1);
  ctx.rotate(slope * 0.85 + (hash01(s * 3.3) - 0.5) * 0.14);
  ctx.globalAlpha = 0.34;
  blob(ctx, off, -rr * 0.04, rr * (bw + 0.12), rr * 0.27 * asp, s + 4, jag * 0.8, markCol.berm);
  ctx.globalAlpha = 0.18;
  blob(ctx, off, -rr * 0.1, rr * bw * 0.8, rr * 0.13 * asp, s + 6, 0.1, markCol.lit, true);
  ctx.restore();
}

function drawBentBarrel(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>, w: number) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0E0A08'; ctx.lineWidth = w + 2;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  ctx.strokeStyle = '#3A302A'; ctx.lineWidth = w;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  ctx.strokeStyle = 'rgba(150,128,108,0.55)'; ctx.lineWidth = Math.max(0.8, w * 0.3);
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - w * 0.25) : ctx.moveTo(x, y - w * 0.25))); ctx.stroke();
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}

/**
 * A killed tank: the turret is gone (the sim throws it as a burning 'turret' chunk), the charred,
 * blackened hull is broken-backed (both halves sag into the sand about a glowing tear), a fender
 * plate is peeled up and a track run lies unspooled beside it. Once the thrown turret has come
 * down and vanished from the sim, it lies upside-down in the sand nearby.
 */
function drawTankWreck(ctx: CanvasRenderingContext2D, d: Decal, burn: number, remnant: boolean) {
  const s = d.seed;
  const flip = hash01(s * 1.3) < 0.5 ? 1 : -1;
  const hull = charred('tank', 'hull'), turret = charred('tank', 'turret');
  ctx.save();
  ctx.scale(flip, 1);
  if (remnant) {
    // An older hulk under a newer one: just scattered plates and track links, never a second hull.
    ctx.fillStyle = '#30271F';
    for (let i = 0; i < 6; i++) {
      const px = -30 + hash01(s + i * 3.3) * 60, w = 4 + hash01(s + i * 5.1) * 7;
      ctx.save(); ctx.translate(px, -1.5); ctx.rotate((hash01(s + i) - 0.5) * 1.2);
      ctx.fillRect(-w / 2, -1.6, w, 3.2); ctx.restore();
    }
    ctx.restore();
    return;
  }
  const age = WRECK_LIFE - d.life;
  const hw = hull ? hull.w : 60, hh = hull ? hull.h : 18;
  const split = (hash01(s * 6.3) - 0.5) * hw * 0.2, bend = 0.1 + 0.06 * hash01(s * 7.1), tilt = (hash01(s * 3.9) - 0.5) * 0.08;
  // Unspooled track run lying on the sand off one end (drawn first: under the hull; one path, no clips).
  const tside = hash01(s * 4.1) < 0.5 ? -1 : 1, links = new Path2D();
  for (let i = 0; i < 6; i++) {
    const lx = tside * (hw * 0.42 + i * 5.2), ly = 1.5 - Math.sin(i * 0.9) * 1.2, r = (hash01(s + i * 2.7) - 0.5) * 0.5, c = Math.cos(r), sn = Math.sin(r);
    links.moveTo(lx - 2.4 * c + 1.4 * sn, ly - 2.4 * sn - 1.4 * c); links.lineTo(lx + 2.4 * c + 1.4 * sn, ly + 2.4 * sn - 1.4 * c);
    links.lineTo(lx + 2.4 * c - 1.4 * sn, ly + 2.4 * sn + 1.4 * c); links.lineTo(lx - 2.4 * c - 1.4 * sn, ly - 2.4 * sn + 1.4 * c); links.closePath();
  }
  ctx.fillStyle = '#30281F'; ctx.strokeStyle = '#120C09'; ctx.lineWidth = 0.8; ctx.fill(links); ctx.stroke(links);
  ctx.save();
  ctx.rotate(tilt);
  // Broken back: each half of the hull pivots on its outer foot, so the ends stay in the sand and
  // the middle buckles up over a torn gap. (Sub-rect blits: no clip masks, which are costly here.)
  const top = -hh + 4, sw = hull ? hull.c.width : 1, cut = (split + hw / 2) / hw;
  for (const side of [-1, 1] as const) {
    const px = side * hw / 2, u0 = side < 0 ? 0 : cut, u1 = side < 0 ? cut : 1;
    ctx.save();
    ctx.translate(px, 3); ctx.rotate(-side * bend); ctx.translate(-px, -3);
    if (hull) ctx.drawImage(hull.c, u0 * sw, 0, (u1 - u0) * sw, hull.c.height, -hw / 2 + u0 * hw, top, (u1 - u0) * hw, hh);
    else { ctx.fillStyle = '#1C1512'; ctx.fillRect(-hw / 2 + u0 * hw, -12, (u1 - u0) * hw, 14); }
    ctx.restore();
  }
  // The tear where the hull broke: a dark gash glowing from the fire inside.
  const ringY = -hh + 5, ep = 0.6 + 0.4 * Math.sin(clock * 11 + s * 5);
  ctx.fillStyle = '#0A0605';
  ctx.beginPath(); ctx.moveTo(split - 6, ringY - 2); ctx.lineTo(split + 6, ringY - 2); ctx.lineTo(split + 1.5, 2); ctx.lineTo(split - 1.5, 2); ctx.closePath(); ctx.fill();
  // The open turret ring (the turret was blown off): a black hole with a molten rim.
  ctx.beginPath(); ctx.ellipse(split * 0.4 + 2, ringY + 1, 11, 3, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'ember', split * 0.4 + 2, ringY + 1, 14, (0.35 + 0.65 * burn) * ep, 0.5);
  ctx.globalAlpha = (0.4 + 0.6 * burn) * ep;
  ctx.strokeStyle = '#FF8A2A'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(split * 0.4 + 2, ringY + 1, 9, 2.2, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-hw * 0.3, ringY + 8); ctx.lineTo(-hw * 0.22, ringY + 10); ctx.lineTo(-hw * 0.14, ringY + 9); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  // A fender plate peeled up off the front, buckled.
  ctx.fillStyle = '#4A3B2E'; ctx.strokeStyle = '#140D09'; ctx.lineWidth = 1;
  const fx = -hw * 0.38;
  ctx.beginPath(); ctx.moveTo(fx, ringY + 6); ctx.lineTo(fx - 5, ringY - 3); ctx.lineTo(fx - 2, ringY - 6); ctx.lineTo(fx + 5, ringY + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // The thrown turret, once it has landed (the sim's flying chunk is gone by then): upside down,
  // half buried in the sand beside the hull, its gun bent.
  if (turret && age > 2.4) {
    const side = hash01(s * 5.3) < 0.5 ? 1 : -1;
    ctx.save();
    ctx.translate(side * (42 + hash01(s * 6.1) * 12), -turret.h * 0.22);
    ctx.rotate(side * (2.75 + hash01(s * 7.7) * 0.3));
    ctx.drawImage(turret.c, -turret.w / 2, -turret.h / 2, turret.w, turret.h);
    drawBentBarrel(ctx, [[-turret.w * 0.42, turret.h * 0.05], [-turret.w * 0.42 - 9, turret.h * 0.1], [-turret.w * 0.42 - 15, turret.h * 0.1 - 7 * side]], 3);
    ctx.restore();
  }
  ctx.restore();
}

function drawAirWreck(ctx: CanvasRenderingContext2D, d: Decal, kind: 'heli' | 'transport', burn: number) {
  const s = d.seed;
  const img = charred(kind, 'all');
  const flip = hash01(s * 1.9) < 0.5 ? 1 : -1;
  ctx.save();
  ctx.scale(flip, 1);
  if (img) {
    const sc = kind === 'transport' ? 0.82 : 0.86;
    const w = img.w * sc, h = img.h * sc;
    // Nose dug into the sand: rotate and bury the lower part under the ground line.
    ctx.save();
    ctx.beginPath(); ctx.rect(-w, -h * 2, w * 2, h * 2 + 3); ctx.clip();
    ctx.rotate(kind === 'transport' ? -0.16 : -0.42 - hash01(s * 2.2) * 0.2);
    ctx.drawImage(img.c, -w / 2, -h * 0.72, w, h);
    ctx.restore();
    // Broken rotor blade / snapped wing jutting up
    drawBentBarrel(ctx, kind === 'transport' ? [[w * 0.1, -h * 0.45], [w * 0.22, -h * 0.75], [w * 0.36, -h * 0.82]] : [[2, -h * 0.55], [12, -h * 0.9], [24, -h * 0.95]], 2.4);
  } else {
    ctx.fillStyle = '#211814';
    ctx.beginPath(); ctx.ellipse(0, -6, d.r * 0.9, 8, -0.2, 0, TAU); ctx.fill();
  }
  // Sand mound swallowing the impact end
  ctx.fillStyle = '#B68A58';
  ctx.beginPath(); ctx.ellipse(-d.r * 0.55, 1, d.r * 0.5, 4.5, 0, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(236,200,146,0.8)';
  ctx.beginPath(); ctx.ellipse(-d.r * 0.55, -0.5, d.r * 0.36, 2, 0, Math.PI, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'ember', 0, -6, d.r * 0.8, (0.3 + 0.6 * burn) * (0.7 + 0.3 * Math.sin(clock * 9 + s)), 0.5);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.restore();
}

/** Hulk anchor y: its depth lane, clamped so the art (which reaches ~4 px below the anchor) never sinks under the ground line. */
const wreckY = (d: Decal) => Math.min(d.y + 2, groundAt(d.x) - 1);
/** Draw scale of a tank hulk by its depth lane (the decal's bed y against the base line), as for live tanks. */
const wreckLane = (d: Decal) => 1 + clamp(d.y - GROUND_Y, -12, 8) * 0.01;
function wreckFlames(ctx: CanvasRenderingContext2D, d: Decal, kind: WreckKind, burn: number) {
  if (burn <= 0.02) return;
  const ls = kind === 'tank' ? wreckLane(d) : 1;
  const s = d.seed, span = (kind === 'transport' ? 46 : kind === 'tank' ? 26 : 22) * ls;
  const n = kind === 'transport' ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const fx = (i / (n - 1) - 0.5) * span + (hash01(s + i * 4.4) - 0.5) * 6;
    const base = (kind === 'tank' ? -14 - hash01(s + i) * 4 : -6 - hash01(s + i) * 6) * ls;
    const h = (16 + 16 * hash01(s + i * 2.9)) * (0.45 + 0.75 * burn) * (kind === 'transport' ? 1.3 : 1) * ls;
    drawFlame(ctx, d.x + fx, wreckY(d) - 2 + base, h * (0.62 + 0.2 * hash01(s + i * 6.1)), h, s + i * 1.7, Math.min(1, 0.3 + burn));
  }
  ctx.globalAlpha = 1;
}

// ---- Ground-mark generations ------------------------------------------------------------------
// Static marks (craters, scorch, soot beds) are baked into a few cached layers, one per expiry
// bucket ("generation"). A new mark is drawn incrementally into its bucket's layer, sand slumping
// back into a crater is an incremental overlay, and a whole generation fades out as one draw
// (globalAlpha), so the field carries 60+ scars for a handful of drawImages and no full
// re-render per frame. Marks linger up to GEN_SPAN s past their sim life and fade gracefully as a
// group instead of popping when the decal cap evicts them. Full rebuilds happen only on a time
// jump (QA stepping, restart), a status change or a dusk-palette step.
const MARKS = { x0: -40, y0: 330, w: 1040, h: 176, s: 1.5 } as const;
const GEN_SPAN = 15, GEN_FADE = 5, GEN_MAX = 4;
/** One mark layer; (x0, y0)-(x1, y1) bounds what was baked into it (logical px), so its blit covers only that. */
interface MarkGen { slot: number; c: HTMLCanvasElement; bucket: number; expiry: number; x0: number; y0: number; x1: number; y1: number; }
function growGen(gen: MarkGen, d: Decal) {
  const ex = d.r * 4.4 + 3, up = d.r * 1.2 + 3, dn = d.r * 0.9 + 3;
  gen.x0 = Math.min(gen.x0, d.x - ex); gen.x1 = Math.max(gen.x1, d.x + ex);
  gen.y0 = Math.min(gen.y0, d.y - up); gen.y1 = Math.max(gen.y1, d.y + dn);
}
interface MarkInfo { gen: MarkGen; born: number; expiry: number; r: number; slump: number; }
let gens: MarkGen[] = [];
let markInfo = new WeakMap<Decal, MarkInfo>();
let marksEpoch = '', marksT = -1e9;
/** Monotonic sim time (elapsed freezes once the mission ends; statusTimer runs on). */
const markClock = (g: Game) => g.elapsed + (g.status === 'active' ? 0 : g.statusTimer);
/** Age of a mark in seconds (tracked from first sight; falls back to the sim's default life). */
function markAge(g: Game, d: Decal) { const m = markInfo.get(d); return m ? markClock(g) - m.born : MARK_LIFE - d.life; }

/** Device scale the mark layers are baked at (so they blit pixel-aligned; see the plate bake). */
const markScale: { sx: number; sy: number } = { sx: MARKS.s, sy: MARKS.s };
function genCanvas(slot: number): HTMLCanvasElement {
  const key = `marks:gen${slot}`;
  let c = puffCache.get(key);
  if (!c) { c = document.createElement('canvas'); puffCache.set(key, c); }
  const w = Math.ceil(MARKS.w * markScale.sx), h = Math.ceil(MARKS.h * markScale.sy);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}
function genCtx(gen: MarkGen) {
  const x = gen.c.getContext('2d');
  if (x) {
    x.restore(); x.save(); // (drops the previous bake's clip; a no-op the first time)
    x.setTransform(markScale.sx, 0, 0, markScale.sy, -MARKS.x0 * markScale.sx, -MARKS.y0 * markScale.sy);
    // Ground marks stay on the ground: nothing is painted more than a few px below the ground line.
    x.clip(markClip());
  }
  return x;
}
let markClipPath: Path2D | null = null;
function markClip(): Path2D {
  if (!markClipPath) {
    const p = new Path2D();
    p.moveTo(MARKS.x0, MARKS.y0); p.lineTo(MARKS.x0 + MARKS.w, MARKS.y0);
    for (let x = MARKS.x0 + MARKS.w; x >= MARKS.x0; x -= 6) p.lineTo(x, groundAt(x) + 4);
    p.closePath();
    markClipPath = p;
  }
  return markClipPath;
}
function genFor(bucket: number, expiry: number): MarkGen {
  let gen = gens.find(q => q.bucket === bucket);
  if (!gen && gens.length >= GEN_MAX) {
    // Out of layers: fold into the generation with the nearest expiry bucket.
    gen = gens.reduce((a, b) => (Math.abs(b.bucket - bucket) < Math.abs(a.bucket - bucket) ? b : a));
  }
  if (!gen) {
    let slot = 0;
    while (gens.some(q => q.slot === slot)) slot++;
    gen = { slot, c: genCanvas(slot), bucket, expiry, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const x = gen.c.getContext('2d');
    if (x) { x.restore(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, gen.c.width, gen.c.height); }
    gens.push(gen);
    gens.sort((a, b) => a.bucket - b.bucket);
  }
  gen.expiry = Math.max(gen.expiry, expiry);
  return gen;
}
const markVisible = (g: Game, d: Decal) => !(g.status === 'lost' && d.kind === 'scorch' && d.r > 30);
/** Bakes one mark (all passes) into its generation layer. */
function appendMark(g: Game, d: Decal, now: number, born: number) {
  const expiry = now + d.life, gen = genFor(Math.floor(expiry / GEN_SPAN), expiry);
  const slump = slumpSteps(now - born);
  markInfo.set(d, { gen, born, expiry, r: d.r, slump });
  if (!markVisible(g, d)) return;
  growGen(gen, d);
  const x = genCtx(gen);
  if (!x) return;
  if (d.kind === 'crater') { drawGroundMark(x, d, 0); drawGroundMark(x, d, 1); }
  drawGroundMark(x, d, 2, slump);
  x.globalAlpha = 1;
}
function rebuildMarks(g: Game, now: number) {
  for (const gen of gens) { const x = gen.c.getContext('2d'); if (x) { x.restore(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, gen.c.width, gen.c.height); } }
  gens = []; markInfo = new WeakMap();
  // Group by expiry bucket, then bake each layer pass by pass so overlapping impacts merge into one trench.
  const groups = new Map<MarkGen, Decal[]>();
  for (const d of g.decals) {
    const expiry = now + d.life, gen = genFor(Math.floor(expiry / GEN_SPAN), expiry);
    const born = now - Math.max(0, MARK_LIFE - d.life);
    markInfo.set(d, { gen, born, expiry, r: d.r, slump: slumpSteps(now - born) });
    let list = groups.get(gen);
    if (!list) { list = []; groups.set(gen, list); }
    list.push(d);
  }
  for (const [gen, list] of groups) {
    const x = genCtx(gen);
    if (!x) continue;
    for (const d of list) if (d.kind === 'crater') drawGroundMark(x, d, 0);
    for (const d of list) if (d.kind === 'crater') drawGroundMark(x, d, 1);
    for (const d of list) if (markVisible(g, d)) { drawGroundMark(x, d, 2, markInfo.get(d)!.slump); growGen(gen, d); }
    x.globalAlpha = 1;
  }
}
function drawGroundMarks(ctx: CanvasRenderingContext2D, g: Game) {
  const now = markClock(g), dq = Math.round(duskAmount(g) * 4) / 4;
  const gm = devGeom(ctx);
  if (gm) { markScale.sx = gm.sx; markScale.sy = gm.sy; } else { markScale.sx = markScale.sy = MARKS.s; }
  const epoch = (g.status === 'lost' ? 'L' : 'A') + dq + ':' + markScale.sx.toFixed(4) + 'x' + markScale.sy.toFixed(4);
  const jumped = now < marksT - 0.01 || now > marksT + 2.5;
  setMarkPalette(dq);
  if (!puffCache.has('marks:token') || epoch !== marksEpoch || jumped) {
    puffCache.set('marks:token', document.createElement('canvas'));
    marksEpoch = epoch;
    rebuildMarks(g, now);
  } else {
    for (const d of g.decals) {
      const m = markInfo.get(d);
      // New mark, or an old one deepened by a repeat hit (bigger radius / refreshed life): bake it (again).
      if (!m || d.r > m.r + 0.9 || now + d.life > m.expiry + 2) { appendMark(g, d, now, m && d.r <= m.r + 0.9 ? m.born : now); continue; }
      const st = slumpSteps(now - m.born);
      if (st > m.slump) {
        m.slump = st;
        const x = genCtx(m.gen);
        if (x && markVisible(g, d)) { slumpMark(x, d); x.globalAlpha = 1; }
      }
    }
  }
  marksT = now;
  if (gens.some(q => q.expiry <= now)) gens = gens.filter(q => q.expiry > now);
  // Each generation is one pixel-aligned blit of its device-resolution layer.
  ctx.save();
  if (gm) ctx.setTransform(1, 0, 0, 1, 0, 0);
  const bx = gm ? Math.round(gm.ox + MARKS.x0 * gm.sx) : 0, by = gm ? Math.round(gm.oy + MARKS.y0 * gm.sy) : 0;
  for (const gen of gens) {
    const a = clamp((gen.expiry - now) / GEN_FADE, 0, 1);
    if (a <= 0.01) continue;
    ctx.globalAlpha = a;
    if (gm) {
      // Only the part of the layer that holds marks (a full-width strip would blend ~0.4 MP per layer).
      if (gen.x1 <= gen.x0) continue;
      const sx0 = clamp(Math.floor((gen.x0 - MARKS.x0) * gm.sx), 0, gen.c.width), sy0 = clamp(Math.floor((gen.y0 - MARKS.y0) * gm.sy), 0, gen.c.height);
      const sx1 = clamp(Math.ceil((gen.x1 - MARKS.x0) * gm.sx), 0, gen.c.width), sy1 = clamp(Math.ceil((gen.y1 - MARKS.y0) * gm.sy), 0, gen.c.height);
      if (sx1 - sx0 < 1 || sy1 - sy0 < 1) continue;
      ctx.drawImage(gen.c, sx0, sy0, sx1 - sx0, sy1 - sy0, bx + sx0, by + sy0, sx1 - sx0, sy1 - sy0);
    } else ctx.drawImage(gen.c, MARKS.x0, MARKS.y0, MARKS.w, MARKS.h);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

let wrecksWarm = false;
export function drawDecals(ctx: CanvasRenderingContext2D, g: Game) {
  syncPlateRelief(ctx, g);
  // Bake the burnt-out hulks with the rest of the FX on the first frame, never mid-fight.
  if (!wrecksWarm && assets.sprites.tank) { wrecksWarm = true; charred('tank', 'hull'); charred('tank', 'turret'); }
  ctx.imageSmoothingQuality = 'medium'; // soft FX sprites (glows, flames, smoke) raster at half the bicubic cost
  const ds = g.decals;
  if (g.status === 'lost') ruinFxBudget();
  // A sky crowded with airframes (each several image draws) leaves fewer sprites for the smoke plumes.
  else if (g.aircraft.length > 12) extendFxBudget('decal', -6);
  const crowded = g.status !== 'lost' && g.aircraft.length > 12;
  // 1. Ground marks (craters, scorch, soot beds under wrecks) from the cached layer + live embers.
  drawGroundMarks(ctx, g);
  let embers = 0;
  for (let i = ds.length - 1; i >= 0 && embers < 8; i--) {
    const d = ds[i]!;
    if (d.kind === 'wreck') continue;
    embers++;
    const age = markAge(g, d), ember = 1 - smoothstep(d.kind === 'crater' ? 2 : 1.5, d.kind === 'crater' ? 9 : 7, age);
    if (ember <= 0.02) continue;
    // Glowing flecks scattered in the fresh crater (the warm light itself is the ground pool): no flat glow disc.
    const fl = ember * (0.7 + 0.3 * Math.sin(clock * 8 + d.seed * 3.1));
    for (let k = 0; k < 6; k++) {
      const u = (hash01(d.seed * 3.7 + k * 1.9) - 0.5) * 1.6, ex = d.x + u * d.r, ey = d.y - 1 + (hash01(d.seed * 5.3 + k * 2.3) - 0.6) * d.r * 0.22;
      lightBatch.circle(k % 3 ? '#FF7A26' : '#FFD27A', fl * (0.55 + 0.45 * hash01(d.seed + k)), ex, ey, 0.9 + 0.9 * hash01(d.seed * 7.1 + k), 'lighter');
    }
  }
  drawGroundLight(ctx, g);
  // 2. Wreck hulks. An older wreck buried under a newer one is drawn as scattered debris only.
  for (let i = 0; i < ds.length; i++) {
    const d = ds[i]!;
    if (d.kind !== 'wreck') continue;
    const kind = wreckKind(d.r);
    let remnant = false;
    for (let j = i + 1; j < ds.length; j++) { const o = ds[j]!; if (o.kind === 'wreck' && Math.abs(o.x - d.x) < (kind === 'transport' ? 50 : 30)) { remnant = true; break; } }
    const age = WRECK_LIFE - d.life, burn = 1 - smoothstep(4, 20, age);
    ctx.save();
    ctx.globalAlpha = Math.min(1, d.life / 6);
    // Sat on the ground line, never sunk below it into the dirt band.
    ctx.translate(d.x + (hash01(d.seed * 4.7) - 0.5) * 6, wreckY(d));
    // A hulk on the far depth lane (its bed above the base line) is drawn ~0.9x, like the live tanks.
    if (kind === 'tank') { const ls = wreckLane(d); if (ls !== 1) ctx.scale(ls, ls); drawTankWreck(ctx, d, burn, remnant); }
    else if (!remnant) drawAirWreck(ctx, d, kind, burn);
    ctx.restore();
    if (!remnant) wreckFlames(ctx, d, kind, burn);
  }
  // 3. Smoke: dense black columns off burning hulks, short-lived plumes off the newest craters.
  // The newest burning hulk gets the full rolling column; older ones the cached plume with a few
  // young puffs; fresh craters a short plume only while sprites remain (never vector stand-ins).
  let plumes = 0, columns = 0;
  for (let i = ds.length - 1; i >= 0; i--) {
    const d = ds[i]!;
    const fade = Math.min(1, d.life / 6);
    if (d.kind === 'wreck') {
      const age = WRECK_LIFE - d.life, kind = wreckKind(d.r);
      const dense = 1 - smoothstep(22, 40, age);
      const w = kind === 'transport' ? 20 : 14;
      drawSmokeColumn(ctx, d.x + 3, wreckY(d) - 2 - (kind === 'tank' ? 20 : 12), d.seed, {
        height: 130 + 100 * dense, width: w * (0.55 + 0.45 * dense), count: 7, color: SMOKE.black, topColor: SMOKE.dark,
        alpha: (0.35 + 0.6 * dense) * fade, speed: 0.22, drift: 0.32, fireLit: age < 20, cheap: crowded || columns++ > 0
      });
    } else if (plumes < 3 && (d.kind === 'crater' || (d.kind === 'scorch' && d.r <= 30))) {
      const age = markAge(g, d), k = 1 - smoothstep(0.5, 4.5, age);
      if (k > 0.02 && ++plumes) drawSmokeColumn(ctx, d.x, d.y - 4, d.seed, { height: 60 + d.r * 2.4, width: 7 + d.r * 0.45, count: 3, color: SMOKE.dark, topColor: SMOKE.grey, alpha: 0.8 * k, speed: 0.45, drift: 0.3, optional: true }, 'decal');
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingQuality = 'high';
}

const lightBins = new Float32Array(24);
const lightBatch = new FillBatch(); // crater embers
/**
 * Fire lights the terrain: a warm additive pool on the sand under every live blast, burning
 * wreck, burning crater, napalm fire and low burning aircraft (stronger at dusk). The two
 * strongest get the smooth sprite, the rest are batched bands. Kept above the bedrock strip.
 */
function drawGroundLight(ctx: CanvasRenderingContext2D, g: Game) {
  const dusk = duskAmount(g), gain = 0.62 + 0.5 * dusk;
  ctx.save();
  ctx.beginPath(); ctx.rect(-20, 0, W + 40, BEDROCK_Y); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  // Every pool is the soft sprite (no hard-edged bands), at most POOL_MAX of them, strongest sources first.
  let n = 0, pools = 0;
  const pool = (x: number, y: number, rx: number, a: number, sy: number, hot = false) => {
    if (pools >= POOL_MAX || a <= 0.02) return;
    pools++;
    if (hot) drawLightPool(ctx, x, y, rx, a, sy); else poolSprite(ctx, x, y, rx, a, sy);
  };
  for (let i = g.explosions.length - 1; i >= 0 && n < 6; i--) {
    const e = g.explosions[i]!;
    if (e.life <= 0 || e.kind === 'flak') continue;
    const gy = groundAt(e.x), h = gy - e.y;
    if (h > 180) continue;
    n++;
    const k = Math.min(1, Math.max(0, 1 - e.life / e.maxLife));
    const a = (1 - k) ** 1.1 * gain * (e.kind === 'big' ? 1.1 : 1) * (1 - h / 180);
    pool(e.x, gy + 1, e.radius * (2.3 + 1.2 * k), a, 0.22, n <= 2 && a > 0.25);
  }
  let hulks = 0;
  for (let i = g.decals.length - 1; i >= 0 && hulks < 4; i--) {
    const d = g.decals[i]!;
    if (d.kind !== 'wreck') continue;
    const burn = 1 - smoothstep(6, 26, WRECK_LIFE - d.life);
    if (burn <= 0.02) continue;
    hulks++;
    const fl = 0.82 + 0.18 * Math.sin(clock * 13 + d.seed * 3) * Math.sin(clock * 5.3 + d.seed);
    pool(d.x, d.y + 1, 56 + d.r * 1.3, burn * gain * 0.85 * fl, 0.24, hulks <= 1);
  }
  for (const c of g.aircraft) {
    if (c.state !== 'dying') continue;
    const gy = groundAt(c.x), h = gy - c.y;
    if (h < 160 && h > -10) pool(c.x, gy + 1, 50 + (160 - h) * 0.3, gain * 0.6 * (1 - h / 160), 0.22);
  }
  // Napalm and ground fires: bin the fire particles hugging the ground and light each burning stretch.
  lightBins.fill(0);
  for (const p of g.particles) {
    if (!p.alive || p.kind !== 'fire' || p.x < 0 || p.x >= W) continue;
    if (groundAt(p.x) - p.y < 40) lightBins[Math.floor(p.x / 40)]! += p.size * 0.05;
  }
  for (let i = 0; i < lightBins.length; i++) {
    const v = Math.min(1, lightBins[i]!);
    if (v > 0.12) { const x = i * 40 + 20; pool(x, groundAt(x) + 1, 46 + 30 * v, v * gain * 0.7, 0.24); }
  }
  let craters = 0;
  for (let i = g.decals.length - 1; i >= 0 && craters < 5; i--) {
    const d = g.decals[i]!;
    if (d.kind === 'wreck') continue;
    // Fresh craters keep burning for a few seconds.
    const ember = 1 - smoothstep(1.5, 7, markAge(g, d));
    if (ember > 0.05 && ++craters) pool(d.x, d.y + 1, d.r * 2.6, ember * gain * 0.34 * (0.8 + 0.2 * Math.sin(clock * 9 + d.seed)), 0.24);
  }
  lightBatch.flush(ctx); // the small ember glows in fresh craters (queued by drawDecals)
  ctx.restore();
}
const POOL_MAX = 7;

export function drawCactus(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const s = assets.sprites.cactus;
  const x = CACTUS.x, y = CACTUS.y + 2;
  const ch = s ? s.h : 58;

  // Grounded soft directional cast shadow stretching across the desert sand
  ctx.save();
  const shadowLen = 28 + dusk * 22;
  ctx.fillStyle = `rgba(42,22,12,${0.26 + dusk * 0.08})`;
  ctx.beginPath();
  ctx.ellipse(x - shadowLen * 0.42, y + 1.5, shadowLen * 0.65, 5.2, -0.05, 0, TAU);
  ctx.fill();
  // Tight root ambient occlusion contact shadow
  ctx.fillStyle = 'rgba(34,18,10,0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 11, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  if (s) {
    // Pre-baked dusk grade (no per-draw ctx.filter).
    ctx.drawImage(bakedSprite(s, dusk), x - s.w / 2, y - s.h, s.w, s.h);
  } else {
    ctx.save();
    ctx.fillStyle = dusk > 0.35 ? '#486836' : '#3F7A3A';
    ctx.strokeStyle = '#1E3A1C'; ctx.lineWidth = 2;
    const part = (px: number, py: number, w: number, h: number) => { ctx.beginPath(); ctx.roundRect(px, py, w, h, w / 2); ctx.fill(); ctx.stroke(); };
    part(x - 6, y - 58, 12, 58); part(x - 22, y - 40, 9, 22); part(x - 22, y - 24, 18, 8); part(x + 12, y - 48, 9, 24); part(x + 4, y - 30, 17, 8);
    ctx.restore();
  }

  // Subtle warm sunset rim highlight when dusk sets in
  if (dusk > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rimGrad = ctx.createLinearGradient(x - 14, y - ch, x + 16, y);
    rimGrad.addColorStop(0, `rgba(255,165,85,${0.22 * dusk})`);
    rimGrad.addColorStop(0.5, `rgba(255,115,90,${0.12 * dusk})`);
    rimGrad.addColorStop(1, 'rgba(255,115,90,0)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath(); ctx.ellipse(x + 2, y - ch * 0.52, 13, ch * 0.44, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  if (g.christmas) {
    const h = ch, cols = ['#FF4040', '#FFD040', '#40C0FF', '#FF80FF'];
    for (let i = 0; i < 9; i++) {
      const tw = 0.5 + 0.5 * Math.sin(clock * 4 + i * 1.7);
      ctx.fillStyle = cols[i % 4]!; ctx.globalAlpha = 0.6 + tw * 0.4;
      ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.3) * 9, y - 8 - (i / 9) * (h - 14), 2.4, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = '#FFE070'; star(ctx, x, y - h - 4, 6);
  }
}

export function drawShadows(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  ctx.fillStyle = 'rgba(40,20,10,0.22)';
  const shadow = (x: number, y: number, w: number) => {
    const gy = groundAt(x), h = gy - y; if (h < 0) return;
    const k = clamp(1 - h / 420, 0.15, 1);
    ctx.globalAlpha = k; ctx.beginPath(); ctx.ellipse(x - h * 0.12, gy + 1, w * (0.6 + 0.4 * k), 2.5 + 2 * k, 0, 0, TAU); ctx.fill();
  };
  for (const c of g.aircraft) { if (c.kind === 'jet' && c.state === 'warning') continue; const p = pos(c, a); shadow(p.x, p.y, c.kind === 'transport' ? 70 : 34); }
  for (const t of g.troopers) if (t.state === 'parachute' || t.state === 'hardFall' || t.state === 'falling') { const p = pos(t, a); shadow(p.x, p.y, 8); }
  for (const m of g.mines) if (m.alive) { const p = pos(m, a); shadow(p.x, p.y, 12); }
  for (const t of g.tanks) if (t.state === 'descending' || t.state === 'hardFall') { const p = pos(t, a); shadow(p.x, p.y, 24); }
  ctx.globalAlpha = 1;
}

/** Sun disc position on the dusk plate (low on the right horizon). */
const SUN = { x: 872, y: 336 } as const;

// True while the live grade is replayed inside a clip (drawPlateClip / regradePlateRect): the replay
// redraws the same fire-light sprites without spending the frame's sprite budget again.
let fireReplay = false;
function fireGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.004) return;
  // Always the soft sprite: big banded discs would show hard edges on the sky.
  if (!fireReplay) spend('glow');
  ctx.globalAlpha = Math.min(1, alpha); ctx.drawImage(getGlow('warm'), x - r, y - r, r * 2, r * 2);
}

/**
 * Warm additive fire light on the painted world: explosions, burning hulks and a burning pit light
 * the scene behind the units (ground pools: drawGroundLight). Kept compact (raster cost is area):
 * the three newest blasts and the burning hulks, each a ~2.5x-radius glow.
 */
function drawFireLight(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const gain = (0.16 + 0.28 * dusk) * (g.status === 'relief' ? 0.85 : 1);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, BEDROCK_Y); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingQuality = 'medium';
  // Budget the summed light so a carpet of blasts warms the scene without blowing it out. (The blast
  // layer throws each young fireball's light over the units; this is the sky and the far field lit
  // behind them.) In the relief strike every bomb that lands flashes a wide warm light across the
  // field and the sky above it, so the light walks with the carpet: the finale's sky lighting change.
  const relief = g.status === 'relief';
  let budget = relief ? 1.5 : 1.1, lights = 0;
  for (let i = g.explosions.length - 1; i >= 0; i--) {
    const e = g.explosions[i]!;
    if (e.kind === 'flak' || e.life <= 0 || budget <= 0 || lights >= 1) continue;
    const k = clamp(1 - e.life / e.maxLife, 0, 1);
    if (relief && (e.kind !== 'big' || k > 0.6)) continue;
    lights++;
    const a = Math.min(budget, (1 - k) ** 1.2 * gain * (e.kind === 'big' ? 1.25 : e.kind === 'air' ? 0.8 : 1) * (relief ? 1.15 : 1));
    budget -= a;
    fireGlow(ctx, e.x, e.y - e.radius * (relief ? 0.8 : 0.3), relief ? Math.min(120, e.radius * 1.7) : Math.min(124, e.radius * 2.25), a * 1.12);
  }
  let hulks = 0;
  for (let i = g.decals.length - 1; i >= 0 && hulks < 3; i--) {
    const d = g.decals[i]!;
    if (d.kind !== 'wreck') continue;
    const age = WRECK_LIFE - d.life, burn = 1 - smoothstep(6, 26, age);
    if (burn <= 0.02) continue;
    hulks++;
    const fl = 0.8 + 0.2 * Math.sin(clock * 13 + d.seed * 3) * Math.sin(clock * 5.3 + d.seed);
    fireGlow(ctx, d.x, d.y - 18, 46 + d.r * 0.8, gain * 0.8 * burn * fl);
  }
  // The pit burns on its last sandbag (or once lost); in the relief it is down to embers.
  const pit = g.status === 'lost' ? 0.6 : g.status === 'active' && g.integrity <= 1 ? 0.55 : 0;
  if (pit > 0) {
    const fl = 0.82 + 0.18 * Math.sin(clock * 11) * Math.sin(clock * 4.1 + 1);
    fireGlow(ctx, BUNKER.x + 4, BUNKER.y - 18, 96 * (0.6 + 0.4 * pit), (0.16 + 0.26 * dusk) * pit * fl);
  }
  ctx.restore();
}

// ---- Device-resolution overlays ------------------------------------------------------------------
// Full-canvas vignettes and the relief sun bloom, baked once per canvas size at device resolution
// and blitted pixel-aligned with globalAlpha (a full-canvas radial gradient costs ~1 ms of raster
// per frame; the blit is nearly free).
type OverlayKind = 'vig' | 'alarm' | 'hurt' | 'bloom' | 'crit';
function overlay(gm: DevGeom, kind: OverlayKind): HTMLCanvasElement {
  const key = `ovl:${kind}:${gm.dw}x${gm.dh}`;
  let c = puffCache.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = gm.dw + gm.px * 2; c.height = gm.dh + gm.py * 2;
  const x = c.getContext('2d');
  if (x) {
    x.setTransform(gm.sx, 0, 0, gm.sy, gm.px, gm.py);
    const P = PLATE_PAD;
    if (kind === 'crit') {
      // Critical-state frame: a deep red band hugging the screen edges, gone ~70 px in (the play
      // area stays clean); corners a touch stronger where two bands meet.
      const B = CRIT_BAND, col = '214,22,34';
      const band = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
        const gr = x.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, `rgba(${col},0.95)`); gr.addColorStop(0.3, `rgba(${col},0.5)`); gr.addColorStop(0.65, `rgba(${col},0.14)`); gr.addColorStop(1, `rgba(${col},0)`);
        x.fillStyle = gr; x.fillRect(rx, ry, rw, rh);
      };
      band(0, 0, 0, B, -P, -P, W + P * 2, B + P);
      band(0, H, 0, H - B, -P, H - B, W + P * 2, B + P);
      band(0, 0, B, 0, -P, -P, B + P, H + P * 2);
      band(W, 0, W - B, 0, W - B, -P, B + P, H + P * 2);
    } else if (kind === 'bloom') {
      // Golden-hour sun bloom and god rays (drawn additive at the relief strength).
      const bloom = x.createRadialGradient(SUN.x, SUN.y, 10, SUN.x, SUN.y, W * 0.7);
      bloom.addColorStop(0, 'rgba(255,214,130,0.2)'); bloom.addColorStop(0.25, 'rgba(255,160,76,0.06)'); bloom.addColorStop(1, 'rgba(255,120,50,0)');
      x.fillStyle = bloom; x.fillRect(-P, -P, W + P * 2, H + P * 2);
    } else {
      const [cx, cy0, cy1, r0, r1, col] = kind === 'vig' ? [W / 2, H * 0.45, H * 0.5, H * 0.4, H * 0.95, '25,10,20'] as const
        : kind === 'alarm' ? [W / 2, H / 2, H / 2, H * 0.45, H * 0.9, '255,40,70'] as const : [W / 2, H / 2, H / 2, H * 0.3, H * 0.85, '255,40,70'] as const;
      const v = x.createRadialGradient(cx, cy0, r0, cx, cy1, r1);
      v.addColorStop(0, `rgba(${col},0)`); v.addColorStop(1, `rgba(${col},1)`);
      x.fillStyle = v; x.fillRect(-P, -P, W + P * 2, H + P * 2);
    }
  }
  puffCache.set(key, c);
  return c;
}
const CRIT_BAND = 72;
/** The critical-state edge band: four pixel-aligned strips of the baked 'crit' overlay (not the empty middle). */
function blitCrit(ctx: CanvasRenderingContext2D, alpha: number) {
  const gm = devGeom(ctx);
  if (!gm || alpha <= 0.004) return;
  const c = overlay(gm, 'crit'), bw = Math.ceil(CRIT_BAND * gm.sx) + gm.px, bh = Math.ceil(CRIT_BAND * gm.sy) + gm.py;
  const ox = gm.ox - gm.px, oy = gm.oy - gm.py, cw = c.width, ch = c.height;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(c, 0, 0, cw, bh, ox, oy, cw, bh);
  ctx.drawImage(c, 0, ch - bh, cw, bh, ox, oy + ch - bh, cw, bh);
  ctx.drawImage(c, 0, bh, bw, ch - bh * 2, ox, oy + bh, bw, ch - bh * 2);
  ctx.drawImage(c, cw - bw, bh, bw, ch - bh * 2, ox + cw - bw, oy + bh, bw, ch - bh * 2);
  ctx.restore();
}
/** Blits an overlay pixel-aligned under the current transform (falls back to nothing if skewed). */
function blitOverlay(ctx: CanvasRenderingContext2D, kind: OverlayKind, alpha: number, op: GlobalCompositeOperation = 'source-over') {
  if (alpha <= 0.004) return;
  const gm = devGeom(ctx);
  if (!gm) return;
  const c = overlay(gm, kind);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = op; ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(c, gm.ox - gm.px, gm.oy - gm.py);
  ctx.restore();
}

/**
 * Final grade, drawn over everything (sprites included). Only light that adds to the frame without
 * flattening sprite contrast lives here: the relief sun bloom and god rays, a very light vignette,
 * a short top-level share of the blast flash and the bunker hit flash. Every world-wide tint and
 * wash lives in the baked plate / drawPlateGrade, under the units.
 */
export function drawGrade(ctx: CanvasRenderingContext2D, g: Game, _dusk: number) {
  const relief = reliefOf(g);
  if (relief > 0) {
    // Slow god rays (additive light; the sun bloom and warm wash are drawn under the units).
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,200,120,${0.04 * relief})`;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a0 = Math.PI * (0.98 + i * 0.075) + Math.sin(clock * 0.21 + i * 1.3) * 0.02;
      const a1 = a0 + 0.028 + 0.02 * hash01(i * 3.7);
      ctx.moveTo(SUN.x, SUN.y);
      ctx.lineTo(SUN.x + Math.cos(a0) * 1300, SUN.y + Math.sin(a0) * 1300);
      ctx.lineTo(SUN.x + Math.cos(a1) * 1300, SUN.y + Math.sin(a1) * 1300);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }
  // (No second full-canvas vignette over the units: the world vignette is baked into the plate.)
  // A short top-level kick of the blast flash (most of it lights the plate behind the units).
  // (In the relief strike the kick is a touch stronger: the carpet landing is the brightest frame.)
  const fl = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (fl > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl * (relief > 0 ? 0.07 : 0.1); ctx.fillStyle = g.flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (g.damageVignette > 0) blitOverlay(ctx, 'hurt', g.damageVignette * 0.5);
  // Last sandbag: the screen edges pulse red (a slow heartbeat), over the world but under the HUD.
  if (g.status === 'active' && g.integrity === 1) {
    const beat = reducedMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 4.2);
    blitCrit(ctx, 0.3 + 0.2 * beat);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

/**
 * Colour grade for the painted world only (plate, decals, cactus): called by the compositor right
 * after those layers and BEFORE any unit, so dusk, relief, fire light and alarm tints never wash
 * out hostile outlines and rims. The static part (dusk mute, sky multiply, relief wash, vignette)
 * is baked into the plate blit; this adds the live part (fire light, last-sandbag pulse, flash).
 */
export function drawPlateGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  fireReplay = false;
  if (plateNow.a) applyLiveGrade(ctx, g, dusk);
  else applyPlateGrade(ctx, g, dusk);
  // Golden-hour sun bloom (baked), under the units: over them it washed tanks and soldiers to pale pink.
  const relief = reliefOf(g);
  if (relief > 0) blitOverlay(ctx, 'bloom', relief, 'lighter');
  gradeG = g; gradeDusk = dusk;
}
let gradeG: Game | null = null, gradeDusk = 0;
/**
 * Re-applies this frame's plate grade inside a rect: for patches of the painted plate that are
 * redrawn over the units (the front sandbags of the pit), so they match the graded world exactly.
 */
export function regradePlateRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const p = new Path2D(); p.rect(x, y, w, h);
  regradePlateClip(ctx, p);
}
/** As regradePlateRect, inside an arbitrary clip path. */
export function regradePlateClip(ctx: CanvasRenderingContext2D, clip: Path2D) {
  if (!gradeG) return;
  ctx.save();
  ctx.clip(clip);
  fireReplay = true;
  if (plateNow.a) applyLiveGrade(ctx, gradeG, gradeDusk);
  else applyPlateGrade(ctx, gradeG, gradeDusk);
  fireReplay = false;
  ctx.restore();
}
/** Live (per-frame) world light: fire light, last-sandbag alarm pulse, blast flash. */
function applyLiveGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  drawFireLight(ctx, g, dusk);
  // (The last-sandbag alarm is the red edge band over the frame: drawGrade.)
  // Blast flash lights the world behind the units: they silhouette against it.
  const fl = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (fl > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl * 0.3; ctx.fillStyle = g.flashColor; ctx.fillRect(-16, -16, W + 32, H + 32);
    ctx.restore();
  }
}
/** Static world grade (baked into the plate): dusk mute + sky multiply, relief wash, world vignette. */
function paintStaticGrade(ctx: CanvasRenderingContext2D, dusk: number, relief: number) {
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
/** Fallback (no baked plate: skewed transform or no plate art): the whole grade live. */
function applyPlateGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const relief = reliefOf(g);
  paintStaticGrade(ctx, dusk, relief);
  drawFireLight(ctx, g, dusk);
  if (g.integrity === 1 && g.status === 'active') {
    const k = 0.5 + 0.5 * Math.sin(clock * 5);
    const r = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.9);
    r.addColorStop(0, 'rgba(255,40,70,0)'); r.addColorStop(1, `rgba(255,40,70,${0.14 + 0.1 * k})`); ctx.fillStyle = r; ctx.fillRect(-16, -16, W + 32, H + 32);
  }
  const fl = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (fl > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl * 0.3; ctx.fillStyle = g.flashColor; ctx.fillRect(-16, -16, W + 32, H + 32); ctx.restore(); }
}
