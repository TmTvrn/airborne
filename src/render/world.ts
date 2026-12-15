// World layer: painted plate, decals, cactus, contact shadows and the final colour grade.
import { assets } from '../assets.js';
import { BUNKER, CACTUS, GROUND_Y, H, W, groundAt } from '../config.js';
import { clamp, smoothstep } from '../collision.js';
import type { Game } from '../game.js';
import type { Decal } from '../types.js';
import { TAU, BEDROCK_Y, clock, pos, star, duskAmount, puffCache, hash01, sootHalo, bakedSprite, resetFxBudget, drawGlow, drawFlame, drawSmokeColumn, SMOKE } from './common.js';

export function drawPlateWithBleed(ctx: CanvasRenderingContext2D, img: HTMLImageElement, bleed = true) {
  const pad = 10, iw = img.naturalWidth, ih = img.naturalHeight;
  ctx.drawImage(img, 0, 0, W, H);
  if (!bleed) return;
  // Clamped edge strips prevent black borders during unified world camera shake without zooming.
  ctx.drawImage(img, 0, 0, iw, 2, -pad, -pad, W + pad * 2, pad);
  ctx.drawImage(img, 0, ih - 2, iw, 2, -pad, H, W + pad * 2, pad);
  ctx.drawImage(img, 0, 0, 2, ih, -pad, 0, pad, H);
  ctx.drawImage(img, iw - 2, 0, 2, ih, W, 0, pad, H);
}

export function drawBackdrop(ctx: CanvasRenderingContext2D, dusk: number) {
  resetFxBudget(); // first layer of every frame: refill the FX sprite budget
  // Edge bleed strips only matter while the camera shakes; the day plate is hidden at full dusk.
  const t = ctx.getTransform(), sx = t.a || 1, sy = t.d || 1;
  const shaking = Math.abs(t.e / sx) > 0.01 || Math.abs(t.f / sy) > 0.01;
  const duskOnly = !!assets.plateDusk && dusk >= 0.999;
  if (assets.plateDay && !duskOnly) drawPlateWithBleed(ctx, assets.plateDay, shaking);
  else if (!assets.plateDay) {
    const pad = 10;
    const gr = ctx.createLinearGradient(0, -pad, 0, GROUND_Y); gr.addColorStop(0, '#3C74B5'); gr.addColorStop(1, '#F2D3A0');
    ctx.fillStyle = gr; ctx.fillRect(-pad, -pad, W + pad * 2, H + pad * 2);
    ctx.fillStyle = '#D9A86A'; ctx.fillRect(-pad, GROUND_Y - 80, W + pad * 2, 90);
    ctx.fillStyle = '#5A3A28'; ctx.fillRect(-pad, GROUND_Y + 8, W + pad * 2, H + pad);
    drawKnollFallback(ctx);
  }
  if (assets.plateDusk && dusk > 0.001) { ctx.globalAlpha = duskOnly ? 1 : dusk; drawPlateWithBleed(ctx, assets.plateDusk, shaking); ctx.globalAlpha = 1; }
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

/** Charred copy of (part of) a sprite: burnt black, desaturated, soot-blotched. Cached. */
function charred(name: 'tank' | 'heli' | 'transport', part: 'hull' | 'turret' | 'all'): { c: HTMLCanvasElement; w: number; h: number } | null {
  const s = assets.sprites[name];
  if (!s) return null;
  const key = `char:${name}:${part}`;
  const iw = s.img.naturalWidth, ih = s.img.naturalHeight;
  // Tank sprite: turret block is the top ~38% (middle 60% of the width), hull + tracks below.
  const rx = part === 'turret' ? 0.2 : 0, rw = part === 'turret' ? 0.6 : 1;
  const ry = part === 'hull' ? 0.35 : 0, rh = part === 'hull' ? 0.65 : part === 'turret' ? 0.4 : 1;
  const sx = Math.round(iw * rx), sy = Math.round(ih * ry), sw = Math.max(1, Math.round(iw * rw)), sh = Math.max(1, Math.round(ih * rh));
  const scale = s.w / iw;
  let c = puffCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = sw; c.height = sh;
    const x = c.getContext('2d');
    if (x) {
      if (filterOK) x.filter = 'grayscale(0.75) brightness(0.36) contrast(1.45) sepia(0.35)';
      x.drawImage(s.img, sx, sy, sw, sh, 0, 0, sw, sh);
      x.filter = 'none';
      x.globalCompositeOperation = 'source-atop';
      if (!filterOK) { x.fillStyle = 'rgba(24,17,13,0.78)'; x.fillRect(0, 0, sw, sh); }
      // soot blotches and heat-scaled rust streaks
      for (let i = 0; i < 9; i++) {
        const bx = hash01(i * 3.1 + sw) * sw, by = hash01(i * 5.7 + sh) * sh, br = (0.12 + 0.2 * hash01(i * 9.3)) * Math.max(sw, sh) * 0.5;
        const gr = x.createRadialGradient(bx, by, 0, bx, by, br);
        const rust = i % 3 === 0;
        gr.addColorStop(0, rust ? 'rgba(120,52,22,0.45)' : 'rgba(6,4,3,0.7)'); gr.addColorStop(1, 'rgba(6,4,3,0)');
        x.fillStyle = gr; x.fillRect(0, 0, sw, sh);
      }
      // top-edge ash highlight so the silhouette still reads against dark smoke
      const hl = x.createLinearGradient(0, 0, 0, sh * 0.35);
      hl.addColorStop(0, 'rgba(150,130,112,0.35)'); hl.addColorStop(1, 'rgba(150,130,112,0)');
      x.fillStyle = hl; x.fillRect(0, 0, sw, sh);
    }
    puffCache.set(key, c);
  }
  return { c, w: sw * scale, h: sh * scale };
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

/** Fade of a ground mark, quantised so the cached mark layer only re-renders a few times per fade. */
const markFade = (d: Decal) => Math.min(1, Math.ceil(d.life * 2) / 12);

// Ground-mark palette, day -> dusk (the dusk plate's sand is a darker rose-umber).
const MARK_DAY = { berm: [168, 122, 72], lit: [217, 174, 116], wall: [82, 54, 36], lip: [242, 210, 158] } as const;
const MARK_DUSK = { berm: [122, 72, 60], lit: [160, 104, 86], wall: [62, 36, 32], lip: [190, 128, 104] } as const;
let markCol = { berm: '', lit: '', wall: '', lip: '' };
function setMarkPalette(dusk: number) {
  const mix = (k: keyof typeof MARK_DAY) => { const a = MARK_DAY[k], b = MARK_DUSK[k]; return `rgb(${Math.round(a[0] + (b[0] - a[0]) * dusk)},${Math.round(a[1] + (b[1] - a[1]) * dusk)},${Math.round(a[2] + (b[2] - a[2]) * dusk)})`; };
  markCol = { berm: mix('berm'), lit: mix('lit'), wall: mix('wall'), lip: mix('lip') };
}

/** Craters render in passes (0 halo, 1 berm, 2 bowl) so overlapping impacts merge into one trench. */
function drawGroundMark(ctx: CanvasRenderingContext2D, d: Decal, pass = 2) {
  const fade = markFade(d);
  if (fade <= 0.01) return;
  const r = d.r, s = d.seed;
  ctx.save();
  ctx.translate(d.x, d.y + 1);
  if (d.kind === 'crater') {
    // Soot halo, thrown-sand berm with a sunlit back rim, dark scorched bowl, clods.
    if (pass === 0) { sootHalo(ctx, 0, 0, r * 2.5, r * 0.66, fade); ctx.restore(); return; }
    ctx.globalAlpha = fade;
    if (pass === 1) {
      blob(ctx, 0, -r * 0.08, r * 1.38, r * 0.44, s, 0.16, markCol.berm);
      ctx.globalAlpha = fade * 0.8;
      blob(ctx, 0, -r * 0.16, r * 1.2, r * 0.3, s + 2, 0.14, markCol.lit, true);
      ctx.restore(); return;
    }
    blob(ctx, 0, -r * 0.03, r * 1.0, r * 0.25, s + 4, 0.12, '#24170F');
    blob(ctx, 0, -r * 0.1, r * 0.82, r * 0.14, s + 6, 0.1, markCol.wall, true);
    ctx.globalAlpha = fade * 0.8;
    blob(ctx, r * 0.1, -r * 0.02, r * 0.55, r * 0.12, s + 8, 0.1, '#0E0907');
    ctx.globalAlpha = fade * 0.35;
    ctx.strokeStyle = markCol.lip; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.02, r * 1.02, r * 0.27, 0, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#3A2618';
    for (let i = 0; i < 8; i++) {
      const ang = hash01(s + i * 1.7) * TAU, dd = r * (1.4 + hash01(s + i * 2.3) * 1.1), cs = 1.2 + hash01(s + i * 4.1) * 2;
      ctx.fillRect(Math.cos(ang) * dd - cs / 2, Math.sin(ang) * dd * 0.28 - cs / 2, cs, cs * 0.75);
    }
  } else if (d.kind === 'scorch') {
    // Flat blast-burn: soot splash with radial streaks and a charred core.
    sootHalo(ctx, 0, 0, r * 2.6, r * 0.7, fade);
    ctx.globalAlpha = fade * 0.9;
    ctx.fillStyle = 'rgba(16,10,7,0.78)';
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * TAU, rr = r * (i % 2 ? 0.75 : 1.25 + hash01(s + i) * 0.9);
      const px = Math.cos(ang) * rr * 1.15, py = Math.sin(ang) * rr * 0.28;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = fade * 0.4;
    ctx.strokeStyle = markCol.lip; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * 0.36, 0, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else {
    // Wreck bed: wide soot stain the hulk sits in.
    const w = wreckKind(r) === 'transport' ? r * 2.6 : r * 2.2;
    sootHalo(ctx, 0, 0, w, r * 0.42, fade * 1.2);
  }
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

function drawTankWreck(ctx: CanvasRenderingContext2D, d: Decal, burn: number, remnant: boolean) {
  const s = d.seed;
  const flip = hash01(s * 1.3) < 0.5 ? 1 : -1;
  const blownOff = hash01(s * 2.7) < 0.62;
  const hull = charred('tank', 'hull'), turret = charred('tank', 'turret');
  ctx.save();
  ctx.scale(flip, 1);
  if (remnant) {
    // An older hulk under a newer one: just scattered plates and track links, never a second hull.
    ctx.fillStyle = '#1C1512';
    for (let i = 0; i < 6; i++) {
      const px = -30 + hash01(s + i * 3.3) * 60, w = 4 + hash01(s + i * 5.1) * 7;
      ctx.save(); ctx.translate(px, -1.5); ctx.rotate((hash01(s + i) - 0.5) * 1.2);
      ctx.fillRect(-w / 2, -1.6, w, 3.2); ctx.restore();
    }
    ctx.restore();
    return;
  }
  const tilt = (hash01(s * 3.9) - 0.5) * 0.14;
  ctx.rotate(tilt);
  if (hull) {
    ctx.drawImage(hull.c, -hull.w / 2, -hull.h + 3, hull.w, hull.h);
  } else {
    ctx.fillStyle = '#231A15'; ctx.strokeStyle = '#0E0A08'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(-30, -8, 60, 11, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(-18, -18); ctx.lineTo(20, -17); ctx.lineTo(28, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Torn open turret ring with glowing interior
  const ringY = hull ? -hull.h + 4 : -17;
  ctx.fillStyle = '#0C0806';
  ctx.beginPath(); ctx.ellipse(2, ringY + 1, 11, 3, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  const ep = 0.6 + 0.4 * Math.sin(clock * 11 + s * 5);
  drawGlow(ctx, 'ember', 2, ringY + 1, 13, (0.35 + 0.65 * burn) * ep, 0.45);
  ctx.globalAlpha = (0.4 + 0.6 * burn) * ep;
  ctx.fillStyle = '#FFB040';
  ctx.beginPath(); ctx.ellipse(2, ringY + 1, 7, 1.6, 0, 0, TAU); ctx.fill();
  // ember cracks along the hull
  ctx.strokeStyle = '#FF8A2A'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-14, ringY + 7); ctx.lineTo(-9, ringY + 9); ctx.lineTo(-5, ringY + 8); ctx.moveTo(10, ringY + 8); ctx.lineTo(16, ringY + 10); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  if (turret) {
    if (blownOff) {
      // Turret blown clean off: lying upside-down beside the hull with a bent barrel.
      const side = hash01(s * 5.3) < 0.5 ? 1 : -1;
      ctx.save();
      ctx.rotate(-tilt);
      ctx.translate(side * (36 + hash01(s * 6.1) * 8), -3);
      ctx.rotate(side * (2.55 + hash01(s * 7.7) * 0.4));
      ctx.drawImage(turret.c, -turret.w / 2, -turret.h / 2, turret.w, turret.h);
      drawBentBarrel(ctx, [[-turret.w * 0.42, turret.h * 0.05], [-turret.w * 0.42 - 9, turret.h * 0.1], [-turret.w * 0.42 - 15, turret.h * 0.1 - 7 * side]], 3);
      ctx.restore();
      // Snapped barrel stub left on the hull
      drawBentBarrel(ctx, [[-10, ringY + 2], [-17, ringY + 4]], 3);
    } else {
      // Turret knocked askew on the ring, barrel drooping into the sand.
      ctx.save();
      ctx.translate(5, ringY - turret.h * 0.32);
      ctx.rotate(0.38 + hash01(s * 8.3) * 0.2);
      ctx.drawImage(turret.c, -turret.w / 2, -turret.h / 2, turret.w, turret.h);
      drawBentBarrel(ctx, [[-turret.w * 0.42, turret.h * 0.1], [-turret.w * 0.42 - 10, turret.h * 0.2], [-turret.w * 0.42 - 16, turret.h * 0.2 + 10]], 3.2);
      ctx.restore();
    }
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

function wreckFlames(ctx: CanvasRenderingContext2D, d: Decal, kind: WreckKind, burn: number) {
  if (burn <= 0.02) return;
  const s = d.seed, span = kind === 'transport' ? 46 : kind === 'tank' ? 26 : 22;
  const n = kind === 'transport' ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const fx = (i / (n - 1) - 0.5) * span + (hash01(s + i * 4.4) - 0.5) * 6;
    const base = kind === 'tank' ? -14 - hash01(s + i) * 4 : -6 - hash01(s + i) * 6;
    const h = (16 + 16 * hash01(s + i * 2.9)) * (0.45 + 0.75 * burn) * (kind === 'transport' ? 1.3 : 1);
    drawFlame(ctx, d.x + fx, d.y + base, h * (0.62 + 0.2 * hash01(s + i * 6.1)), h, s + i * 1.7, Math.min(1, 0.3 + burn));
  }
  ctx.globalAlpha = 1;
}

// All static ground marks share one cached offscreen layer that is re-rendered only when the decal
// set (or a quantised fade step) changes: a field of craters then costs one drawImage per frame.
const MARKS = { x0: -40, y0: 330, w: 1040, h: 176, s: 2 } as const;
let marksCanvas: HTMLCanvasElement | null = null;
let marksSig = '';
function drawGroundMarks(ctx: CanvasRenderingContext2D, g: Game) {
  const ds = g.decals;
  if (!ds.length) return;
  const dq = Math.round(duskAmount(g) * 4) / 4;
  let sig = (g.status === 'lost' ? 'L' : 'A') + dq;
  for (const d of ds) sig += `${Math.round(d.x)}${d.kind[0]}${Math.round(d.r)}:${Math.round(d.seed * 997) % 9973}:${markFade(d)},`;
  marksCanvas = puffCache.get('marks:layer') ?? null; // lives in puffCache so a context restore rebuilds it
  if (!marksCanvas) {
    marksCanvas = document.createElement('canvas'); marksCanvas.width = MARKS.w * MARKS.s; marksCanvas.height = MARKS.h * MARKS.s;
    puffCache.set('marks:layer', marksCanvas); marksSig = '';
  }
  if (sig !== marksSig) {
    const x = marksCanvas.getContext('2d');
    if (!x) return;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, marksCanvas.width, marksCanvas.height);
    x.setTransform(MARKS.s, 0, 0, MARKS.s, -MARKS.x0 * MARKS.s, -MARKS.y0 * MARKS.s);
    setMarkPalette(dq);
    for (const d of ds) if (d.kind === 'crater') { drawGroundMark(x, d, 0); }
    for (const d of ds) if (d.kind === 'crater') { drawGroundMark(x, d, 1); }
    for (const d of ds) if (!(g.status === 'lost' && d.kind === 'scorch' && d.r > 30)) drawGroundMark(x, d, 2);
    marksSig = sig;
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(marksCanvas, MARKS.x0, MARKS.y0, MARKS.w, MARKS.h);
}

export function drawDecals(ctx: CanvasRenderingContext2D, g: Game) {
  const ds = g.decals;
  // 1. Ground marks (craters, scorch, soot beds under wrecks) from the cached layer + live embers.
  drawGroundMarks(ctx, g);
  ctx.globalCompositeOperation = 'lighter';
  let embers = 0;
  for (let i = ds.length - 1; i >= 0 && embers < 6; i--) {
    const d = ds[i]!;
    if (d.kind === 'wreck') continue;
    embers++;
    const age = MARK_LIFE - d.life, ember = 1 - smoothstep(d.kind === 'crater' ? 2 : 1.5, d.kind === 'crater' ? 9 : 7, age);
    if (ember > 0.02) drawGlow(ctx, 'ember', d.x, d.y + 1 - d.r * 0.04, d.r * 1.1, ember * (0.72 + 0.28 * Math.sin(clock * 8 + d.seed * 3.1)) * 0.9, 0.3);
  }
  ctx.globalCompositeOperation = 'source-over';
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
    ctx.translate(d.x + (hash01(d.seed * 4.7) - 0.5) * 6, d.y + 2);
    if (kind === 'tank') drawTankWreck(ctx, d, burn, remnant);
    else if (!remnant) drawAirWreck(ctx, d, kind, burn);
    ctx.restore();
    if (!remnant) wreckFlames(ctx, d, kind, burn);
  }
  // 3. Smoke: dense black columns off burning hulks, short-lived plumes off the newest craters.
  let plumes = 0;
  for (let i = ds.length - 1; i >= 0; i--) {
    const d = ds[i]!;
    const fade = Math.min(1, d.life / 6);
    if (d.kind === 'wreck') {
      const age = WRECK_LIFE - d.life, kind = wreckKind(d.r);
      const dense = 1 - smoothstep(22, 40, age);
      const w = kind === 'transport' ? 20 : 14;
      drawSmokeColumn(ctx, d.x + 3, d.y - (kind === 'tank' ? 20 : 12), d.seed, {
        height: 130 + 100 * dense, width: w * (0.55 + 0.45 * dense), count: 7, color: SMOKE.black, topColor: SMOKE.dark,
        alpha: (0.35 + 0.6 * dense) * fade, speed: 0.22, drift: 0.32
      });
    } else if (plumes < 3 && (d.kind === 'crater' || (d.kind === 'scorch' && d.r <= 30))) {
      const age = MARK_LIFE - d.life, k = 1 - smoothstep(0.5, 4.5, age);
      if (k > 0.02 && ++plumes) drawSmokeColumn(ctx, d.x, d.y - 4, d.seed, { height: 60 + d.r * 2.4, width: 7 + d.r * 0.45, count: 3, color: SMOKE.dark, topColor: SMOKE.grey, alpha: 0.8 * k, speed: 0.45, drift: 0.3 }, 'none');
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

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

/** Warm additive fire light: explosions, burning hulks and a burning pit light the scene. */
function drawFireLight(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const gain = (0.14 + 0.26 * dusk) * (g.status === 'relief' ? 0.6 : 1);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, BEDROCK_Y); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  // Budget the summed light so a carpet of blasts warms the scene without blowing it out.
  let budget = 1.1, lights = 0;
  for (let i = g.explosions.length - 1; i >= 0; i--) {
    const e = g.explosions[i]!;
    if (e.kind === 'flak' || e.life <= 0 || budget <= 0 || lights >= 4) continue;
    lights++;
    const k = clamp(1 - e.life / e.maxLife, 0, 1);
    const a = Math.min(budget, (1 - k) ** 1.2 * gain * (e.kind === 'big' ? 1.25 : e.kind === 'air' ? 0.8 : 1));
    budget -= a;
    drawGlow(ctx, 'warm', e.x, e.y - e.radius * 0.3, e.radius * 4.4, a);
    if (e.kind !== 'air') drawGlow(ctx, 'ember', e.x, e.y, e.radius * 4, a * 0.8, 0.22);
  }
  for (const d of g.decals) {
    if (d.kind !== 'wreck') continue;
    const age = WRECK_LIFE - d.life, burn = 1 - smoothstep(6, 26, age);
    if (burn <= 0.02) continue;
    const fl = 0.8 + 0.2 * Math.sin(clock * 13 + d.seed * 3) * Math.sin(clock * 5.3 + d.seed);
    drawGlow(ctx, 'warm', d.x, d.y - 18, 62 + d.r, gain * 0.75 * burn * fl);
    drawGlow(ctx, 'ember', d.x, d.y, 70 + d.r, gain * 0.7 * burn * fl, 0.22);
  }
  const pit = g.status === 'lost' ? 1 : g.integrity <= 1 ? 0.55 : 0;
  if (pit > 0) {
    const fl = 0.82 + 0.18 * Math.sin(clock * 11) * Math.sin(clock * 4.1 + 1);
    drawGlow(ctx, 'warm', BUNKER.x + 4, BUNKER.y - 18, 120 * (0.6 + 0.4 * pit), (0.22 + 0.4 * dusk) * pit * fl);
  }
  ctx.restore();
}

export function drawGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  drawFireLight(ctx, g, dusk);
  const relief = g.status === 'relief' ? smoothstep(0, 1.6, g.statusTimer) : 0;
  if (relief > 0) {
    // Triumphant golden-hour grade: warm overlay, sun bloom and slow god rays.
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.55 * relief;
    const wash = ctx.createLinearGradient(0, 0, 0, H);
    wash.addColorStop(0, '#FFB45A'); wash.addColorStop(0.6, '#FFC878'); wash.addColorStop(1, '#E88A3C');
    ctx.fillStyle = wash; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    const bloom = ctx.createRadialGradient(SUN.x, SUN.y, 10, SUN.x, SUN.y, W * 0.75);
    bloom.addColorStop(0, `rgba(255,226,150,${0.34 * relief})`);
    bloom.addColorStop(0.25, `rgba(255,176,86,${0.13 * relief})`);
    bloom.addColorStop(1, 'rgba(255,120,50,0)');
    ctx.fillStyle = bloom; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(255,214,140,${0.055 * relief})`;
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
  // warm sun haze + vignette (lighter during the victory so the finale stays bright)
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(25,10,20,${(0.32 + dusk * 0.15) * (1 - relief * 0.55)})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  if (g.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = g.flash * 0.35; ctx.fillStyle = g.flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (g.damageVignette > 0) {
    const r = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
    r.addColorStop(0, 'rgba(255,40,70,0)'); r.addColorStop(1, `rgba(255,40,70,${g.damageVignette * 0.5})`); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  }
  if (g.integrity === 1 && g.status === 'active') {
    const k = 0.5 + 0.5 * Math.sin(clock * 5);
    const r = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.9);
    r.addColorStop(0, 'rgba(255,40,70,0)'); r.addColorStop(1, `rgba(255,40,70,${0.12 + 0.1 * k})`); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
