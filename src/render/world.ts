// World layer: painted plate, decals, cactus, contact shadows and the final colour grade.
import { assets } from '../assets.js';
import { BUNKER, CACTUS, GROUND_Y, H, W, groundAt } from '../config.js';
import { clamp, smoothstep } from '../collision.js';
import type { Game } from '../game.js';
import type { Decal } from '../types.js';
import {
  TAU, BEDROCK_Y, clock, pos, star, duskAmount, puffCache, reducedMotion, hash01, sootHalo, bakedSprite, resetFxBudget, drawGlow, drawFlame, drawSmokeColumn, SMOKE,
  drawLightPool, ruinFxBudget, FillBatch, poolInto, glowInto, spend, getGlow
} from './common.js';

export function drawPlateWithBleed(ctx: CanvasRenderingContext2D, img: HTMLImageElement, bleed = true) {
  // While the camera shakes, a slightly enlarged copy behind the plate fills the revealed margin
  // (one extra draw instead of four clamped edge strips).
  if (bleed) { const pad = 10; ctx.drawImage(img, -pad, -pad, W + pad * 2, H + pad * 2); }
  ctx.drawImage(img, 0, 0, W, H);
}

export function drawBackdrop(ctx: CanvasRenderingContext2D, dusk: number) {
  resetFxBudget(ctx); // first layer of every frame: refill the FX sprite budget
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
    if (pass === 0) { sootHalo(ctx, off * 0.5, 0, rr * (2.1 + 0.8 * hash01(s * 7.7)), rr * 0.66 * asp, fade); ctx.restore(); return; }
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
      // Scorched scar: a ragged burnt star, no bowl.
      ctx.globalAlpha = bowlA * 0.85;
      ctx.fillStyle = 'rgba(22,14,10,0.8)';
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * TAU, q = rr * (i % 2 ? 0.45 : 0.85 + hash01(s + i * 1.3) * 0.7);
        const px = off + Math.cos(ang) * q * 1.2, py = Math.sin(ang) * q * 0.22 * asp;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#3A2618';
    const clods = 4 + Math.floor(hash01(s * 10.3) * 7);
    for (let i = 0; i < clods; i++) {
      const ang = hash01(s + i * 1.7) * TAU, dd = rr * (1.3 + hash01(s + i * 2.3) * 1.4), cs = 1 + hash01(s + i * 4.1) * 2.4;
      ctx.fillRect(Math.cos(ang) * dd - cs / 2 + side * rr * 0.2, Math.sin(ang) * dd * 0.28 * asp - cs / 2, cs, cs * 0.75);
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
interface MarkGen { slot: number; c: HTMLCanvasElement; bucket: number; expiry: number; }
interface MarkInfo { gen: MarkGen; born: number; expiry: number; r: number; slump: number; }
let gens: MarkGen[] = [];
let markInfo = new WeakMap<Decal, MarkInfo>();
let marksEpoch = '', marksT = -1e9;
/** Monotonic sim time (elapsed freezes once the mission ends; statusTimer runs on). */
const markClock = (g: Game) => g.elapsed + (g.status === 'active' ? 0 : g.statusTimer);
/** Age of a mark in seconds (tracked from first sight; falls back to the sim's default life). */
function markAge(g: Game, d: Decal) { const m = markInfo.get(d); return m ? markClock(g) - m.born : MARK_LIFE - d.life; }

function genCanvas(slot: number): HTMLCanvasElement {
  const key = `marks:gen${slot}`;
  let c = puffCache.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = Math.ceil(MARKS.w * MARKS.s); c.height = Math.ceil(MARKS.h * MARKS.s); puffCache.set(key, c); }
  return c;
}
function genCtx(gen: MarkGen) {
  const x = gen.c.getContext('2d');
  x?.setTransform(MARKS.s, 0, 0, MARKS.s, -MARKS.x0 * MARKS.s, -MARKS.y0 * MARKS.s);
  return x;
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
    gen = { slot, c: genCanvas(slot), bucket, expiry };
    const x = gen.c.getContext('2d');
    if (x) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, gen.c.width, gen.c.height); }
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
  const x = genCtx(gen);
  if (!x) return;
  if (d.kind === 'crater') { drawGroundMark(x, d, 0); drawGroundMark(x, d, 1); }
  drawGroundMark(x, d, 2, slump);
  x.globalAlpha = 1;
}
function rebuildMarks(g: Game, now: number) {
  for (const gen of gens) { const x = gen.c.getContext('2d'); if (x) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, gen.c.width, gen.c.height); } }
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
    for (const d of list) if (markVisible(g, d)) drawGroundMark(x, d, 2, markInfo.get(d)!.slump);
    x.globalAlpha = 1;
  }
}
function drawGroundMarks(ctx: CanvasRenderingContext2D, g: Game) {
  const now = markClock(g), dq = Math.round(duskAmount(g) * 4) / 4;
  const epoch = (g.status === 'lost' ? 'L' : 'A') + dq;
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
  for (const gen of gens) {
    const a = clamp((gen.expiry - now) / GEN_FADE, 0, 1);
    if (a <= 0.01) continue;
    ctx.globalAlpha = a;
    ctx.drawImage(gen.c, MARKS.x0, MARKS.y0, MARKS.w, MARKS.h);
  }
  ctx.globalAlpha = 1;
}

export function drawDecals(ctx: CanvasRenderingContext2D, g: Game) {
  const ds = g.decals;
  if (g.status === 'lost') ruinFxBudget();
  // 1. Ground marks (craters, scorch, soot beds under wrecks) from the cached layer + live embers.
  drawGroundMarks(ctx, g);
  let embers = 0;
  for (let i = ds.length - 1; i >= 0 && embers < 8; i--) {
    const d = ds[i]!;
    if (d.kind === 'wreck') continue;
    embers++;
    const age = markAge(g, d), ember = 1 - smoothstep(d.kind === 'crater' ? 2 : 1.5, d.kind === 'crater' ? 9 : 7, age);
    if (ember > 0.02) glowInto(lightBatch, 'ember', d.x, d.y + 1 - d.r * 0.04, d.r * 1.1, ember * (0.72 + 0.28 * Math.sin(clock * 8 + d.seed * 3.1)) * 0.9, 0.3);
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
        alpha: (0.35 + 0.6 * dense) * fade, speed: 0.22, drift: 0.32, fireLit: age < 20
      });
    } else if (plumes < 3 && (d.kind === 'crater' || (d.kind === 'scorch' && d.r <= 30))) {
      const age = markAge(g, d), k = 1 - smoothstep(0.5, 4.5, age);
      if (k > 0.02 && ++plumes) drawSmokeColumn(ctx, d.x, d.y - 4, d.seed, { height: 60 + d.r * 2.4, width: 7 + d.r * 0.45, count: 3, color: SMOKE.dark, topColor: SMOKE.grey, alpha: 0.8 * k, speed: 0.45, drift: 0.3 }, 'none');
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

const lightBins = new Float32Array(24);
const lightBatch = new FillBatch();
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
  let n = 0, sprites = 0;
  for (let i = g.explosions.length - 1; i >= 0 && n < 7; i--) {
    const e = g.explosions[i]!;
    if (e.life <= 0 || e.kind === 'flak') continue;
    const gy = groundAt(e.x), h = gy - e.y;
    if (h > 180) continue;
    n++;
    const k = Math.min(1, Math.max(0, 1 - e.life / e.maxLife));
    const a = (1 - k) ** 1.1 * gain * (e.kind === 'big' ? 1.1 : 1) * (1 - h / 180);
    if (sprites < 2 && a > 0.25) { sprites++; drawLightPool(ctx, e.x, gy + 1, e.radius * (2.3 + 1.2 * k), a, 0.22); }
    else poolInto(lightBatch, e.x, gy + 1, e.radius * (2.3 + 1.2 * k), a, 0.22);
  }
  let craters = 0;
  for (let i = g.decals.length - 1; i >= 0; i--) {
    const d = g.decals[i]!;
    if (d.kind === 'wreck') {
      const burn = 1 - smoothstep(6, 26, WRECK_LIFE - d.life);
      if (burn <= 0.02) continue;
      const fl = 0.82 + 0.18 * Math.sin(clock * 13 + d.seed * 3) * Math.sin(clock * 5.3 + d.seed);
      if (sprites < 2 && burn > 0.4) { sprites++; drawLightPool(ctx, d.x, d.y + 1, 56 + d.r * 1.3, burn * gain * 0.7 * fl, 0.24); }
      else poolInto(lightBatch, d.x, d.y + 1, 56 + d.r * 1.3, burn * gain * 0.95 * fl, 0.24);
    } else if (craters < 6) {
      // Fresh craters keep burning for a few seconds.
      const ember = 1 - smoothstep(1.5, 7, markAge(g, d));
      if (ember > 0.05 && ++craters) poolInto(lightBatch, d.x, d.y + 1, d.r * 2.6, ember * gain * 0.6 * (0.8 + 0.2 * Math.sin(clock * 9 + d.seed)), 0.24);
    }
  }
  // Napalm and ground fires: bin the fire particles hugging the ground and light each burning stretch.
  lightBins.fill(0);
  for (const p of g.particles) {
    if (!p.alive || p.kind !== 'fire' || p.x < 0 || p.x >= W) continue;
    if (groundAt(p.x) - p.y < 40) lightBins[Math.floor(p.x / 40)]! += p.size * 0.05;
  }
  for (let i = 0; i < lightBins.length; i++) {
    const v = Math.min(1, lightBins[i]!);
    if (v > 0.08) { const x = i * 40 + 20; poolInto(lightBatch, x, groundAt(x) + 1, 46 + 30 * v, v * gain * 0.7, 0.24); }
  }
  for (const c of g.aircraft) {
    if (c.state !== 'dying') continue;
    const gy = groundAt(c.x), h = gy - c.y;
    if (h < 160 && h > -10) poolInto(lightBatch, c.x, gy + 1, 50 + (160 - h) * 0.3, gain * 0.6 * (1 - h / 160), 0.22);
  }
  lightBatch.flush(ctx);
  ctx.restore();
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

// Sprite-vs-band decisions of this frame's fire-light glows, so a clipped replay of the plate grade
// (regradePlateRect) reproduces it pixel for pixel without spending the sprite budget again.
const fireSprite: boolean[] = [];
let fireIdx = 0, fireReplay = false;
function fireGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0.004) return;
  let sprite: boolean;
  if (fireReplay) sprite = fireSprite[fireIdx++] ?? false;
  else { sprite = r >= 30 && spend('glow'); fireSprite.push(sprite); }
  if (sprite) { ctx.globalAlpha = Math.min(1, alpha); ctx.drawImage(getGlow('warm'), x - r, y - r, r * 2, r * 2); }
  else { glowBandsInto(fireBatch, x, y, r, alpha); fireBatch.flush(ctx); ctx.globalCompositeOperation = 'lighter'; }
}
const fireBatch = new FillBatch();
const FIRE_BANDS: ReadonlyArray<readonly [number, number]> = [[1, 0.04], [0.7, 0.07], [0.44, 0.14], [0.2, 0.32]];
function glowBandsInto(b: FillBatch, x: number, y: number, r: number, alpha: number) {
  for (const [f, a] of FIRE_BANDS) b.circle('rgb(255,140,52)', alpha * a, x, y, r * f, 'lighter');
}

/** Warm additive fire light on the painted world: explosions, burning hulks and a burning pit light the scene behind the units (ground pools: drawGroundLight). */
function drawFireLight(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const gain = (0.14 + 0.26 * dusk) * (g.status === 'relief' ? 0.6 : 1);
  fireIdx = 0;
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
    fireGlow(ctx, e.x, e.y - e.radius * 0.3, e.radius * 4.4, a);
  }
  for (const d of g.decals) {
    if (d.kind !== 'wreck') continue;
    const age = WRECK_LIFE - d.life, burn = 1 - smoothstep(6, 26, age);
    if (burn <= 0.02) continue;
    const fl = 0.8 + 0.2 * Math.sin(clock * 13 + d.seed * 3) * Math.sin(clock * 5.3 + d.seed);
    fireGlow(ctx, d.x, d.y - 18, 62 + d.r, gain * 0.75 * burn * fl);
  }
  const pit = g.status === 'lost' ? 0.6 : g.integrity <= 1 ? 0.55 : 0;
  if (pit > 0) {
    const fl = 0.82 + 0.18 * Math.sin(clock * 11) * Math.sin(clock * 4.1 + 1);
    fireGlow(ctx, BUNKER.x + 4, BUNKER.y - 18, 120 * (0.6 + 0.4 * pit), (0.16 + 0.26 * dusk) * pit * fl);
  }
  ctx.restore();
}

/**
 * Final grade, drawn over everything (sprites included). Only light that adds to the frame without
 * flattening sprite contrast lives here: the relief sun bloom and god rays, a very light vignette,
 * a short top-level share of the blast flash and the bunker hit flash. Every world-wide tint and
 * wash lives in drawPlateGrade, under the units.
 */
export function drawGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const relief = g.status === 'relief' ? smoothstep(0, 1.6, g.statusTimer) : 0;
  if (relief > 0) {
    // Golden-hour sun bloom and slow god rays (additive light; the warm wash itself is plate-only).
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bloom = ctx.createRadialGradient(SUN.x, SUN.y, 10, SUN.x, SUN.y, W * 0.7);
    bloom.addColorStop(0, `rgba(255,226,150,${0.3 * relief})`);
    bloom.addColorStop(0.25, `rgba(255,176,86,${0.1 * relief})`);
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
  // Very light edge vignette (the heavy one is plate-only).
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.4, W / 2, H * 0.5, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(25,10,20,${(0.1 + dusk * 0.04) * (1 - relief * 0.5)})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  // A short top-level kick of the blast flash (most of it lights the plate behind the units).
  const fl = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (fl > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl * 0.1; ctx.fillStyle = g.flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (g.damageVignette > 0) {
    const r = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
    r.addColorStop(0, 'rgba(255,40,70,0)'); r.addColorStop(1, `rgba(255,40,70,${g.damageVignette * 0.5})`); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

/**
 * Colour grade for the painted world only (plate, decals, cactus): called by the compositor right
 * after those layers and BEFORE any unit, so dusk, relief, fire light and alarm tints never wash
 * out hostile outlines and rims. Units, FX and telegraphs drawn afterwards keep full contrast.
 */
export function drawPlateGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  fireSprite.length = 0; fireReplay = false;
  applyPlateGrade(ctx, g, dusk);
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
  applyPlateGrade(ctx, gradeG, gradeDusk);
  fireReplay = false;
  ctx.restore();
}
function applyPlateGrade(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const relief = g.status === 'relief' ? smoothstep(0, 1.6, g.statusTimer) : 0;
  const X = -16, Y = -16, PW = W + 32, PH = H + 32; // covers the shake margin
  // Fire light warms the sky and sand behind the units (silhouettes stay crisp in front of it).
  drawFireLight(ctx, g, dusk);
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
    ctx.globalAlpha = 0.6 * relief;
    const wash = ctx.createLinearGradient(0, 0, 0, H);
    wash.addColorStop(0, '#FFB45A'); wash.addColorStop(0.6, '#FFC878'); wash.addColorStop(1, '#E88A3C');
    ctx.fillStyle = wash; ctx.fillRect(X, Y, PW, PH);
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'source-over';
  // Edge vignette on the world (dusk deepens it; lighter during the victory).
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(25,10,20,${(0.26 + dusk * 0.14) * (1 - relief * 0.55)})`);
  ctx.fillStyle = v; ctx.fillRect(X, Y, PW, PH);
  // Last sandbag: the world pulses red at the edges (units stay readable in front of it).
  if (g.integrity === 1 && g.status === 'active') {
    const k = 0.5 + 0.5 * Math.sin(clock * 5);
    const r = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.9);
    r.addColorStop(0, 'rgba(255,40,70,0)'); r.addColorStop(1, `rgba(255,40,70,${0.14 + 0.1 * k})`); ctx.fillStyle = r; ctx.fillRect(X, Y, PW, PH);
  }
  // Blast flash lights the world behind the units: they silhouette against it.
  const fl = g.flash * (reducedMotion?.matches ? 0.4 : 1);
  if (fl > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fl * 0.3; ctx.fillStyle = g.flashColor; ctx.fillRect(X, Y, PW, PH); }
  ctx.restore();
}
