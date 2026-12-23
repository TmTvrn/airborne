// One tank: chute, shadow, crew, gun, hull, running gear and the glows of a gun about to fire.
import { assets } from '../../assets.js';
import { clamp, lerp, smoothstep } from '../../collision.js';
import { UNITS } from '../../config.js';
import type { Tank } from '../../types.js';
import { TAU, clock, getPuff } from '../common.js';
import { drawCanopy } from './canopy.js';
import { drawUnit, unitStyle } from './drawUnit.js';
import { damageLeak, strobe } from './glyphs.js';
import { INK, INSIGNIA, pulse, still } from './palette.js';
import { drawSnappedChute } from './snappedChute.js';
import { tankSrc } from './tankArt.js';
import { TANK_BARREL, type TankVariant, isAirTank, laneScale, tankLoaded, tankVariant } from './tanks.js';
import { markerAlpha, strength } from './telegraph/ranking.js';
import { DIRT_Y } from './wreckGround.js';

/** Haze over a far-lane hull's body (0 on the near lanes). */
const laneHaze = (d: number, dusk: number) => smoothstep(-3, -9, d) * lerp(0.12, 0.14, dusk);
const WHEELS = [0.245, 0.39, 0.565, 0.735] as const;
const UNIT_NAMES = ['tank', 'tank1', 'tank2'] as const;

/** Drawn size of the hull sprite (with a fallback while the art is missing). */
const hull = { w: 64, h: 35 };
/** Hull-relative x / y from sprite fractions. */
const X = (u: number) => (u - 0.5) * hull.w, Y = (v: number) => (v - 0.5) * hull.h;

/**
 * `lane` is the depth lane (px, negative = further back): the far lane is drawn about 0.9x
 * (scaled about the tread line, so it stays on its own strip of ground), hazier and less saturated.
 */
export function drawTank(ctx: CanvasRenderingContext2D, t: Tank, p: { x: number; y: number }, dusk: number, lane: number) {
  const s = assets.sprites.tank;
  hull.w = s?.w ?? 64; hull.h = s?.h ?? 35;
  const air = isAirTank(t), v = tankVariant(t), scale = laneScale(lane);
  ctx.save();
  // a near-lane hull sits on the very front of the sand: its track bottoms (and any hit flash) stop at the
  // top of the bedrock strip, never drawn into it (a cheap axis-aligned rectangle clip, only when needed)
  if (!air && p.y + UNITS.tankH + 6 * scale > DIRT_Y) { ctx.beginPath(); ctx.rect(p.x - 90, p.y - 140, 180, DIRT_Y + 0.5 - (p.y - 140)); ctx.clip(); }
  if (scale !== 1) { ctx.translate(p.x, p.y + UNITS.tankH); ctx.scale(scale, scale); ctx.translate(-p.x, -(p.y + UNITS.tankH)); }
  if (!air) drawContactShadow(ctx, p.x, p.y);
  else if (t.canopy) drawCanopy(ctx, 'cargo', p.x, p.y - hull.h * 0.45, 1, 46, 30, Math.sin(clock * 1.6 + t.id) * 0.06);
  else drawSnappedChute(ctx, t, p.x, p.y - hull.h * 0.45);

  ctx.save(); ctx.translate(p.x + t.recoil * 2.5, p.y);
  if (air) ctx.rotate(Math.sin(clock * 2 + t.id) * 0.05);
  // variants 0 and 2 ride with the commander out of the cupola; variant 1 is buttoned up under a whip antenna
  if (!air && v !== 1) drawCommander(ctx, t, v);
  if (!air && v === 1) drawAntenna(ctx, t);
  const len = TANK_BARREL[v] - t.recoil * 6;
  const muzzleX = UNITS.tankBarrelOffset.x + Math.cos(t.barrel) * len, muzzleY = UNITS.tankBarrelOffset.y + Math.sin(t.barrel) * len;
  drawBarrel(ctx, t, v, len, dusk);
  const src = tankSrc(v);
  // a landed hull's hit flash stops at its track bottoms and its sparks fly up and sideways (never into the dirt)
  unitStyle.ground = air ? Infinity : hull.h / 2 + 0.3;
  if (src) drawUnit(ctx, UNIT_NAMES[v], src, t.hitFlash, dusk, laneHaze(lane, dusk));
  else drawPlaceholderHull(ctx);
  unitStyle.ground = Infinity;

  if (!air) {
    drawRunningGear(ctx, t, v);
    drawExhaust(ctx, t);
    strobe(ctx, X(0.78), Y(0.12), t.id * 0.33);
  }
  drawWindupGlow(ctx, t, muzzleX, muzzleY);
  drawLoadedGlow(ctx, t, muzzleX, muzzleY);
  if (!air && t.hp < 2) damageLeak(ctx, X(0.6), Y(0.28), t.id);
  ctx.lineCap = 'butt';
  ctx.restore();
  ctx.restore();
}

/** A tight dark pool under the tracks pins the hull to the sand. */
function drawContactShadow(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = 'rgba(18,8,4,0.5)';
  ctx.beginPath(); ctx.ellipse(x + 1, y + hull.h * 0.45, hull.w * 0.52, 3.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(18,8,4,0.28)';
  ctx.beginPath(); ctx.ellipse(x + 1, y + hull.h * 0.45 + 0.5, hull.w * 0.62, 5.4, 0, 0, TAU); ctx.fill();
}

/** Head out of the cupola (variant 2 behind a pintle machine gun); he ducks a little while the gun is laid. */
function drawCommander(ctx: CanvasRenderingContext2D, t: Tank, v: TankVariant) {
  const hx = X(0.415), hy = Y(0.0) - 2.4 + (t.state === 'aiming' ? 1.2 : 0);
  if (v === 2) {
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx + 1, hy + 1); ctx.lineTo(hx - 9, hy - 1.6); ctx.stroke();
    ctx.strokeStyle = '#4B4D52'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(hx, hy + 0.8); ctx.lineTo(hx - 8.6, hy - 1.4); ctx.stroke();
  }
  ctx.fillStyle = '#D9A47C'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(hx, hy + 1.4, 2.2, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3E4926'; ctx.beginPath(); ctx.arc(hx, hy, 2.9, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INSIGNIA; ctx.fillRect(hx - 2.9, hy - 0.9, 5.8, 1.1);
}

/** Radio whip antenna off the turret rear. */
function drawAntenna(ctx: CanvasRenderingContext2D, t: Tank) {
  const sway = still() ? 0 : Math.sin(clock * 3 + t.id) * 1.5 - t.recoil * 3;
  ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(X(0.8), Y(0.16)); ctx.quadraticCurveTo(X(0.8) + sway * 0.4, Y(0.16) - 9, X(0.8) + sway, Y(0.16) - 18); ctx.stroke();
}

/** The gun from the turret mantlet (the sim's muzzle is at UNITS.tankBarrelLen; variants differ visually). */
function drawBarrel(ctx: CanvasRenderingContext2D, t: Tank, v: TankVariant, len: number, dusk: number) {
  const bx = UNITS.tankBarrelOffset.x, by = UNITS.tankBarrelOffset.y;
  const c = Math.cos(t.barrel), s = Math.sin(t.barrel);
  const ex = bx + c * len, ey = by + s * len;
  /** Strokes the stretch of barrel between distances `from` and `to` along it. */
  const segment = (from: number, to: number) => { ctx.beginPath(); ctx.moveTo(bx + c * from, by + s * from); ctx.lineTo(bx + c * to, by + s * to); ctx.stroke(); };
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = v === 2 ? 7 : 6.2;
  segment(0, len);
  ctx.strokeStyle = dusk > 0.35 ? '#9A7A54' : '#8D7556'; ctx.lineWidth = v === 2 ? 3.8 : 3;
  segment(0, len - 1);
  if (v === 1) {
    // fume extractor bulge on the long gun
    const q = len * 0.55;
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineCap = 'butt';
    segment(q - 3, q + 3);
    ctx.strokeStyle = '#7E6A4C'; ctx.lineWidth = 5;
    segment(q - 2.2, q + 2.2);
  }
  if (v === 2) {
    // heavy box muzzle brake
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(t.barrel);
    ctx.fillStyle = '#6A5A44'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-5, -3.8, 6.4, 7.6, 1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.fillRect(-3.2, -3.8, 1, 7.6);
    ctx.restore();
  } else {
    // red muzzle-brake band
    ctx.strokeStyle = INSIGNIA; ctx.lineWidth = 3.4; ctx.lineCap = 'butt';
    segment(len - 6, len - 3);
  }
}

function drawPlaceholderHull(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#B48A5A'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.fillRect(-28, -6, 56, 14); ctx.strokeRect(-28, -6, 56, 14); ctx.fillRect(-14, -16, 26, 11);
}

/** Track links crawl along both runs and the road wheels turn (phase from the hull position). */
function drawRunningGear(ctx: CanvasRenderingContext2D, t: Tank, v: TankVariant) {
  const roll = t.x;
  ctx.fillStyle = 'rgba(14,10,8,0.78)';
  const span0 = X(0.17), span1 = X(0.9);
  const bottom = ((-roll % 4.5) + 4.5) % 4.5, top = ((roll % 4.5) + 4.5) % 4.5;
  for (let x = span0 + bottom; x < span1; x += 4.5) ctx.fillRect(x, Y(0.955), 1.5, 1.8);
  // (variant 1's side skirts hide the top run)
  if (v !== 1) for (let x = span0 + 4 + top; x < span1 - 6; x += 4.5) ctx.fillRect(x, Y(0.715), 1.5, 1.4);
  ctx.strokeStyle = 'rgba(20,14,10,0.75)'; ctx.lineWidth = 1.1;
  const angle = -roll / 4.2;
  ctx.beginPath();
  for (const u of WHEELS) {
    const cx = X(u), cy = Y(0.85);
    for (let i = 0; i < 3; i++) { const a = angle + i * TAU / 3; ctx.moveTo(cx + Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2); ctx.lineTo(cx + Math.cos(a) * 3.8, cy + Math.sin(a) * 3.8); }
  }
  ctx.stroke();
}

/** Diesel puffs from the rear deck. */
function drawExhaust(ctx: CanvasRenderingContext2D, t: Tank) {
  if (still()) return;
  for (let i = 0; i < 2; i++) {
    const q = (clock * 1.3 + i * 0.5 + t.id * 0.17) % 1;
    ctx.globalAlpha = 0.42 * (1 - q);
    const size = 6 + q * 12;
    ctx.drawImage(getPuff('rgba(48,42,38,0.8)'), X(0.95) + q * 8 - size / 2, Y(0.38) - q * 16 - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
}

/**
 * Wind-up on the tank itself, scaled by its rank: the next tank to fire flares, the one after at about half
 * strength, later ones only a faint muzzle glint. (Its countdown ring is drawn with the telegraphs.)
 */
function drawWindupGlow(ctx: CanvasRenderingContext2D, t: Tank, x: number, y: number) {
  const st = strength(t.id);
  if (t.state !== 'aiming' || st < 0) return;
  const k = 1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1);
  const pk = pulse(22 + k * 24);
  const lead = Math.min(1, st);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.max(markerAlpha(st), lead);
  const glow = (5 + (4 + k * 12 + pk * 4) * lead) * (0.75 + 0.25 * lead) + 3;
  ctx.drawImage(getPuff('rgba(255,120,60,0.95)'), x - glow, y - glow, glow * 2, glow * 2);
  ctx.drawImage(getPuff('rgba(255,250,225,1)'), x - glow * 0.45, y - glow * 0.45, glow * 0.9, glow * 0.9);
  const ray = (6 + k * 9 + pk * 3) * (0.5 + 0.5 * lead);
  ctx.strokeStyle = `rgba(255,246,205,${0.7 + 0.3 * pk})`; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - ray, y); ctx.lineTo(x + ray, y);
  ctx.moveTo(x, y - ray); ctx.lineTo(x, y + ray);
  ctx.stroke();
  ctx.restore();
}

/** Loaded and in range but not yet laying its gun: a subtle barrel glow (its laser sight is drawn with the telegraphs). */
function drawLoadedGlow(ctx: CanvasRenderingContext2D, t: Tank, x: number, y: number) {
  const loaded = t.state === 'aiming' ? 0 : tankLoaded(t);
  if (loaded <= 0.02) return;
  const pk = pulse(5, t.id);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = loaded * (0.5 + 0.3 * pk);
  const r = 6 + pk * 2;
  ctx.drawImage(getPuff('rgba(255,72,40,0.95)'), x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.globalAlpha = loaded;
  ctx.fillStyle = '#FFD9C6'; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
}
