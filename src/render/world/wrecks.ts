// Burnt-out tank and aircraft hulks and the flames on them.
import { assets } from '../../assets.js';
import { clamp } from '../../collision.js';
import { GROUND_Y, groundAt } from '../../config.js';
import type { Decal } from '../../types.js';
import { clock, drawFlame, drawGlow, hash01, puffCache } from '../common.js';
import { TAU } from '../hud/theme.js';

type WreckKind = 'tank' | 'heli' | 'transport';

export const wreckKind = (r: number): WreckKind => (r >= 36 ? 'transport' : r >= 28 && r <= 34 ? 'tank' : 'heli');

export const WRECK_LIFE = 45;

const filterOK = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;

/**
 * Burnt-out copy of (part of) a sprite: the painted camo kept but scorched about half as dark and
 * desaturated, soot-streaked from below, torn open (dark ragged holes with bright torn-metal lips),
 * speckled with embers, inside a thin neutral ink outline (never the hostile red rim), so a hulk
 * reads as wrecked scenery, not a live threat and not a black cut-out. Cached.
 */
const CHAR_PAD = 5;

/** Paints the burnt-out copy of the (sx, sy, sw, sh) crop of \`img\` into \`x\`, padded by CHAR_PAD. */
function paintCharred(x: CanvasRenderingContext2D, img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number) {
  const cw = x.canvas.width, chh = x.canvas.height;
  paintOutline(x, img, sx, sy, sw, sh);
  // The scorched body: camo kept, darkened ~50% and desaturated toward ash and rust.
  if (filterOK) x.filter = 'saturate(0.5) brightness(0.5) contrast(1.18) sepia(0.32)';
  x.drawImage(img, sx, sy, sw, sh, CHAR_PAD, CHAR_PAD, sw, sh);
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
}

/** Neutral ink outline: the silhouette in dark umber, stamped round the body. */
function paintOutline(x: CanvasRenderingContext2D, img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number) {
  const tmp = document.createElement('canvas'); tmp.width = x.canvas.width; tmp.height = x.canvas.height;
  const t = tmp.getContext('2d');
  if (!t) return;
  t.drawImage(img, sx, sy, sw, sh, CHAR_PAD, CHAR_PAD, sw, sh);
  t.globalCompositeOperation = 'source-in'; t.fillStyle = '#1B130E'; t.fillRect(0, 0, tmp.width, tmp.height);
  for (let a = 0; a < 8; a++) x.drawImage(tmp, Math.cos(a * Math.PI / 4) * 2.6, Math.sin(a * Math.PI / 4) * 2.6);
}

/** Ragged dark holes torn into the upper body, each with a lit torn-metal lip and fire inside. */
function paintTornHoles(x: CanvasRenderingContext2D, sw: number, sh: number, holes: number) {
  for (let i = 0; i < holes; i++) {
    const hx = CHAR_PAD + sw * (0.18 + 0.64 * hash01(i * 7.7 + sw * 0.13)), hy = CHAR_PAD + sh * (0.28 + 0.3 * hash01(i * 4.1 + sh * 0.7)), hr = Math.min(sw, sh) * (0.1 + 0.06 * hash01(i * 2.3));
    x.beginPath();
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2, reach = hr * (0.55 + 0.6 * hash01(i * 13 + k * 1.7));
      if (k) x.lineTo(hx + Math.cos(a) * reach * 1.3, hy + Math.sin(a) * reach * 0.8); else x.moveTo(hx + Math.cos(a) * reach * 1.3, hy + Math.sin(a) * reach * 0.8);
    }
    x.closePath();
    x.fillStyle = '#120C09'; x.fill();
    x.strokeStyle = 'rgba(206,176,140,0.7)'; x.lineWidth = 1.6; x.stroke();
    // the fire inside glowing through the hole
    const eg = x.createRadialGradient(hx, hy + hr * 0.3, 0, hx, hy + hr * 0.3, hr * 0.9);
    eg.addColorStop(0, 'rgba(255,128,40,0.85)'); eg.addColorStop(1, 'rgba(255,90,20,0)');
    x.fillStyle = eg; x.fillRect(hx - hr * 1.4, hy - hr, hr * 2.8, hr * 2);
  }
}

/** Hot flecks in the scorched paint and a thin ash highlight that holds the shape against smoke. */
function paintEmberFlecks(x: CanvasRenderingContext2D, sw: number, sh: number) {
  const cw = x.canvas.width, chh = x.canvas.height;
  for (let i = 0; i < 26; i++) {
    const ex = CHAR_PAD + hash01(i * 1.93 + sw * 0.37) * sw, ey = CHAR_PAD + sh * (0.3 + 0.65 * hash01(i * 3.71 + sh * 0.11)), er = 1 + 1.6 * hash01(i * 5.3);
    x.fillStyle = i % 3 ? 'rgba(255,118,36,0.85)' : 'rgba(255,214,120,0.9)';
    x.fillRect(ex, ey, er, er * 0.8);
  }
  // A thin ash highlight along the top edges so the shape holds against dark smoke.
  const hl = x.createLinearGradient(0, 0, 0, chh * 0.3);
  hl.addColorStop(0, 'rgba(196,172,146,0.4)'); hl.addColorStop(1, 'rgba(180,156,130,0)');
  x.fillStyle = hl; x.fillRect(0, 0, cw, chh);
}

export function charred(name: 'tank' | 'heli' | 'transport', part: 'hull' | 'turret' | 'all'): { c: HTMLCanvasElement; w: number; h: number } | null {
  const s = assets.sprites[name];
  if (!s) return null;
  const key = `char2:${name}:${part}`;
  const iw = s.img.naturalWidth, ih = s.img.naturalHeight;
  // Tank sprite: turret block is the top ~38% (middle 60% of the width), hull + tracks below.
  const rx = part === 'turret' ? 0.2 : 0, rw = part === 'turret' ? 0.6 : 1;
  const ry = part === 'hull' ? 0.35 : 0, rh = part === 'hull' ? 0.65 : part === 'turret' ? 0.4 : 1;
  const sx = Math.round(iw * rx), sy = Math.round(ih * ry), sw = Math.max(1, Math.round(iw * rw)), sh = Math.max(1, Math.round(ih * rh));
  const scale = s.w / iw, cw = sw + CHAR_PAD * 2, chh = sh + CHAR_PAD * 2;
  let c = puffCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = cw; c.height = chh;
    const x = c.getContext('2d');
    if (x) {
      paintCharred(x, s.img, sx, sy, sw, sh);
      paintTornHoles(x, sw, sh, part === 'turret' ? 1 : 3);
      paintEmberFlecks(x, sw, sh);
      x.globalCompositeOperation = 'source-over';
    }
    puffCache.set(key, c);
  }
  return { c, w: cw * scale, h: chh * scale };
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

/** An older hulk under a newer one: just scattered plates and track links, never a second hull. */
function drawDebris(ctx: CanvasRenderingContext2D, s: number) {
  ctx.fillStyle = '#30271F';
  for (let i = 0; i < 6; i++) {
    const px = -30 + hash01(s + i * 3.3) * 60, w = 4 + hash01(s + i * 5.1) * 7;
    ctx.save(); ctx.translate(px, -1.5); ctx.rotate((hash01(s + i) - 0.5) * 1.2);
    ctx.fillRect(-w / 2, -1.6, w, 3.2); ctx.restore();
  }
}

/** The track run lying unspooled off one end (under the hull, as one path). */
function drawLooseTrack(ctx: CanvasRenderingContext2D, s: number, hw: number) {
  const tside = hash01(s * 4.1) < 0.5 ? -1 : 1;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const lx = tside * (hw * 0.42 + i * 5.2), ly = 1.5 - Math.sin(i * 0.9) * 1.2, r = (hash01(s + i * 2.7) - 0.5) * 0.5, c = Math.cos(r), sn = Math.sin(r);
    ctx.moveTo(lx - 2.4 * c + 1.4 * sn, ly - 2.4 * sn - 1.4 * c); ctx.lineTo(lx + 2.4 * c + 1.4 * sn, ly + 2.4 * sn - 1.4 * c);
    ctx.lineTo(lx + 2.4 * c - 1.4 * sn, ly + 2.4 * sn + 1.4 * c); ctx.lineTo(lx - 2.4 * c - 1.4 * sn, ly - 2.4 * sn + 1.4 * c); ctx.closePath();
  }
  ctx.fillStyle = '#30281F'; ctx.strokeStyle = '#120C09'; ctx.lineWidth = 0.8; ctx.fill(); ctx.stroke();
}

/** Each half of the hull pivots on its outer foot, so the ends stay in the sand and the middle buckles. */
function drawBrokenHull(ctx: CanvasRenderingContext2D, s: number, hw: number, hh: number, split: number) {
  const hull = charred('tank', 'hull');
  const bend = 0.1 + 0.06 * hash01(s * 7.1);
  // Sub-rect blits rather than clip masks, which are costly here.
  const top = -hh + 4, sw = hull ? hull.c.width : 1, cut = (split + hw / 2) / hw;
  for (const side of [-1, 1] as const) {
    const px = side * hw / 2, u0 = side < 0 ? 0 : cut, u1 = side < 0 ? cut : 1;
    ctx.save();
    ctx.translate(px, 3); ctx.rotate(-side * bend); ctx.translate(-px, -3);
    if (hull) ctx.drawImage(hull.c, u0 * sw, 0, (u1 - u0) * sw, hull.c.height, -hw / 2 + u0 * hw, top, (u1 - u0) * hw, hh);
    else { ctx.fillStyle = '#1C1512'; ctx.fillRect(-hw / 2 + u0 * hw, -12, (u1 - u0) * hw, 14); }
    ctx.restore();
  }
}

/** The tear where the hull broke and the open turret ring, glowing from the fire inside. */
function drawHullTear(ctx: CanvasRenderingContext2D, s: number, hw: number, ringY: number, split: number, burn: number) {
  const ep = 0.6 + 0.4 * Math.sin(clock * 11 + s * 5);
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
}

/** A fender plate peeled up off the front, buckled. */
function drawPeeledFender(ctx: CanvasRenderingContext2D, hw: number, ringY: number) {
  ctx.fillStyle = '#4A3B2E'; ctx.strokeStyle = '#140D09'; ctx.lineWidth = 1;
  const fx = -hw * 0.38;
  ctx.beginPath(); ctx.moveTo(fx, ringY + 6); ctx.lineTo(fx - 5, ringY - 3); ctx.lineTo(fx - 2, ringY - 6); ctx.lineTo(fx + 5, ringY + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
}

/** The blown-off turret once it has landed: upside down, half buried beside the hull, its gun bent. */
function drawFallenTurret(ctx: CanvasRenderingContext2D, s: number) {
  const turret = charred('tank', 'turret');
  if (!turret) return;
  const side = hash01(s * 5.3) < 0.5 ? 1 : -1;
  ctx.save();
  ctx.translate(side * (42 + hash01(s * 6.1) * 12), -turret.h * 0.22);
  ctx.rotate(side * (2.75 + hash01(s * 7.7) * 0.3));
  ctx.drawImage(turret.c, -turret.w / 2, -turret.h / 2, turret.w, turret.h);
  drawBentBarrel(ctx, [[-turret.w * 0.42, turret.h * 0.05], [-turret.w * 0.42 - 9, turret.h * 0.1], [-turret.w * 0.42 - 15, turret.h * 0.1 - 7 * side]], 3);
  ctx.restore();
}

/**
 * A killed tank: the charred hull is broken-backed, a fender is peeled up and a track run lies beside
 * it. The sim throws the turret as a flying chunk; once that is gone it lies in the sand nearby.
 */
export function drawTankWreck(ctx: CanvasRenderingContext2D, d: Decal, burn: number, remnant: boolean) {
  const s = d.seed;
  ctx.save();
  ctx.scale(hash01(s * 1.3) < 0.5 ? 1 : -1, 1);
  if (remnant) drawDebris(ctx, s);
  else {
    const hull = charred('tank', 'hull');
    const hw = hull ? hull.w : 60, hh = hull ? hull.h : 18;
    const split = (hash01(s * 6.3) - 0.5) * hw * 0.2;
    drawLooseTrack(ctx, s, hw);
    ctx.save();
    ctx.rotate((hash01(s * 3.9) - 0.5) * 0.08);
    drawBrokenHull(ctx, s, hw, hh, split);
    drawHullTear(ctx, s, hw, -hh + 5, split, burn);
    drawPeeledFender(ctx, hw, -hh + 5);
    ctx.restore();
    if (WRECK_LIFE - d.life > 2.4) drawFallenTurret(ctx, s);
  }
  ctx.restore();
}

export function drawAirWreck(ctx: CanvasRenderingContext2D, d: Decal, kind: 'heli' | 'transport', burn: number) {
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
export const wreckY = (d: Decal) => Math.min(d.y + 2, groundAt(d.x) - 1);

/** Draw scale of a tank hulk by its depth lane (the decal's bed y against the base line), as for live tanks. */
export const wreckLane = (d: Decal) => 1 + clamp(d.y - GROUND_Y, -12, 8) * 0.01;

export function wreckFlames(ctx: CanvasRenderingContext2D, d: Decal, kind: WreckKind, burn: number) {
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
