// The armour layer: depth lanes, hulls, barrels, treads and wind-up glows.
import { assets } from '../../assets.js';
import { clamp, lerp, smoothstep } from '../../collision.js';
import { GROUND_Y, UNITS, W } from '../../config.js';
import type { Game } from '../../game.js';
import type { Tank, Trooper } from '../../types.js';
import { TAU, clock, getPuff, pos } from '../common.js';
import { drawCanopy } from './canopy.js';
import { drawUnit, unitStyle } from './drawUnit.js';
import { damageLeak, strobe } from './glyphs.js';
import { frame } from './hud.js';
import { INK, INSIGNIA, pulse, still } from './palette.js';
import { drawSnappedChute, tankSrc } from './tankArt.js';
import { markerAlpha, strength } from './telegraph/ranking.js';
import { isAirborne, laneDepthR } from './trooperFigure.js';
import { drawTrooper } from './troopers.js';
import { DIRT_Y } from './wreckGround.js';

const tankOrder: Tank[] = [];
/** Ground depth of a tank (forward compatible with an optional render-lane offset on Tank). */
const tankDepth = (t: Tank) => t.y + ((t as Tank & { depth?: number }).depth ?? 0);
/** Hull centre height of a parked tank on the middle lane (the sim parks armour at this y plus its lane depth). */
const TANK_FLOOR = GROUND_Y - UNITS.tankH;
const isAirTank = (t: Tank) => t.state === 'descending' || t.state === 'hardFall';
/** Lane depth (px, negative = further back) each tank was last drawn at (an airborne tank uses the lane it will land on). */
const tankLaneOf = new WeakMap<Tank, number>();
function tankLane(g: Game, t: Tank) {
  if (!isAirTank(t)) return clamp(t.y - TANK_FLOOR + ((t as Tank & { depth?: number }).depth ?? 0), -12, 8);
  const fn = (g as Game & { tankDepth?: unknown }).tankDepth;
  return typeof fn === 'function' ? clamp(Number(fn.call(g, t)) || 0, -12, 8) : 0;
}
/** Draw scale of a tank by depth lane: the far lane about 0.9x, the near lane a touch larger. */
const laneScale = (d: number) => 1 + d * 0.01;
/** Haze over a far-lane hull's body (0 on the near lanes). */
const laneHaze = (d: number, dusk: number) => smoothstep(-3, -9, d) * lerp(0.12, 0.14, dusk);
export function tankScale(t: Tank) { return laneScale(tankLaneOf.get(t) ?? (isAirTank(t) ? 0 : clamp(t.y - TANK_FLOOR, -12, 8))); }

export function drawTanks(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  // Back to front by depth (the far lane behind); on one lane the right-hand hull goes behind its left neighbour.
  tankOrder.length = 0;
  for (const t of g.tanks) if (t.alive) { tankOrder.push(t); tankLaneOf.set(t, tankLane(g, t)); }
  tankOrder.sort((p, q) => tankDepth(p) - tankDepth(q) || q.x - p.x || p.id - q.id);
  for (const t of tankOrder) drawTank(ctx, t, pos(t, a), dusk, tankLaneOf.get(t));
  // Infantry draws before armour (a crowd never hides a hull on its own lane), but a soldier standing
  // clearly nearer than a far-lane hull is drawn again over it, so depth never reads backwards.
  for (const s of g.troopers) {
    if (!s.alive || isAirborne(s) || !inFrontOfFarTank(s)) continue;
    drawTrooper(ctx, s, pos(s, a), g, dusk);
  }
}
/** A ground soldier whose feet are clearly nearer than a far-lane tank he overlaps. */
export function inFrontOfFarTank(s: Trooper) {
  const feet = s.y + laneDepthR(s.depth) + UNITS.trooperH;
  for (const t of tankOrder) {
    if (isAirTank(t) || (tankLaneOf.get(t) ?? 0) > -3 || Math.abs(t.x - s.x) > 36) continue;
    if (feet > t.y + UNITS.tankH + 4) return true;
  }
  return false;
}

const TANK_WHEELS = [0.245, 0.39, 0.565, 0.735] as const;
/** Visible barrel length per variant (the sim's muzzle stays at UNITS.tankBarrelLen). */
export const TANK_BARREL = [UNITS.tankBarrelLen, UNITS.tankBarrelLen + 5, UNITS.tankBarrelLen - 5] as const;
/**
 * Hull variant per tank. Entity ids come off one shared counter in strides, so `id % 3` often
 * gives a whole drop the same hull; instead each tank takes the next variant in turn the first
 * time it is drawn, so tanks that land together always differ.
 */
const tankVariants = new WeakMap<Tank, number>();
let nextTankVariant = 0;
export function tankVariant(t: Tank) {
  let v = tankVariants.get(t);
  if (v === undefined) { v = nextTankVariant; nextTankVariant = (nextTankVariant + 1) % 3; tankVariants.set(t, v); }
  return v;
}

/**
 * One tank. `lane` is its depth lane (px, negative = further back): the far lane is drawn about 0.9x
 * (scaled about the tread line, so it stays on its own strip of ground), hazier and less saturated.
 */
function drawTank(ctx: CanvasRenderingContext2D, t: Tank, p: { x: number; y: number }, dusk: number, lane = 0) {
  const s = assets.sprites.tank, w = s?.w ?? 64, h = s?.h ?? 35;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * h;
  const air = t.state === 'descending' || t.state === 'hardFall';
  const v = tankVariant(t);
  const S = laneScale(lane), haze = laneHaze(lane, dusk);
  ctx.save();
  // a near-lane hull sits on the very front of the sand: its track bottoms (and any hit flash) stop at the
  // top of the bedrock strip, never drawn into it (a cheap axis-aligned rectangle clip, only when needed)
  if (!air && p.y + UNITS.tankH + 6 * S > DIRT_Y) { ctx.beginPath(); ctx.rect(p.x - 90, p.y - 140, 180, DIRT_Y + 0.5 - (p.y - 140)); ctx.clip(); }
  if (S !== 1) { ctx.translate(p.x, p.y + UNITS.tankH); ctx.scale(S, S); ctx.translate(-p.x, -(p.y + UNITS.tankH)); }
  if (air && t.canopy) drawCanopy(ctx, p.x, p.y - h * 0.45, 1, 46, 30, Math.sin(clock * 1.6 + t.id) * 0.06, true);
  else if (air) drawSnappedChute(ctx, t, p.x, p.y - h * 0.45);
  if (!air) {
    // contact shadow: a tight dark pool under the tracks pins the hull to the sand
    ctx.fillStyle = 'rgba(18,8,4,0.5)';
    ctx.beginPath(); ctx.ellipse(p.x + 1, p.y + h * 0.45, w * 0.52, 3.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(18,8,4,0.28)';
    ctx.beginPath(); ctx.ellipse(p.x + 1, p.y + h * 0.45 + 0.5, w * 0.62, 5.4, 0, 0, TAU); ctx.fill();
  }
  ctx.save(); ctx.translate(p.x + t.recoil * 2.5, p.y);
  if (air) ctx.rotate(Math.sin(clock * 2 + t.id) * 0.05);
  // commander: head out of the cupola (variants 0 and 2, the latter behind a pintle MG); variant 1 is buttoned up
  if (!air && v !== 1) {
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
  if (!air && v === 1) {
    // radio whip antenna off the turret rear
    const sway = still() ? 0 : Math.sin(clock * 3 + t.id) * 1.5 - t.recoil * 3;
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(X(0.8), Y(0.16)); ctx.quadraticCurveTo(X(0.8) + sway * 0.4, Y(0.16) - 9, X(0.8) + sway, Y(0.16) - 18); ctx.stroke();
  }
  // barrel from the turret mantlet (the sim's muzzle is at UNITS.tankBarrelLen; variants differ visually)
  const bx = UNITS.tankBarrelOffset.x, by = UNITS.tankBarrelOffset.y, len = TANK_BARREL[v]! - t.recoil * 6;
  const cb = Math.cos(t.barrel), sb = Math.sin(t.barrel);
  const ex = bx + cb * len, ey = by + sb * len;
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = v === 2 ? 7 : 6.2;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = dusk > 0.35 ? '#9A7A54' : '#8D7556'; ctx.lineWidth = v === 2 ? 3.8 : 3;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + cb * (len - 1), by + sb * (len - 1)); ctx.stroke();
  if (v === 1) {
    // fume extractor bulge on the long gun
    const q = len * 0.55;
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(bx + cb * (q - 3), by + sb * (q - 3)); ctx.lineTo(bx + cb * (q + 3), by + sb * (q + 3)); ctx.stroke();
    ctx.strokeStyle = '#7E6A4C'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(bx + cb * (q - 2.2), by + sb * (q - 2.2)); ctx.lineTo(bx + cb * (q + 2.2), by + sb * (q + 2.2)); ctx.stroke();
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
    ctx.beginPath(); ctx.moveTo(bx + cb * (len - 6), by + sb * (len - 6)); ctx.lineTo(bx + cb * (len - 3), by + sb * (len - 3)); ctx.stroke();
  }
  const src = tankSrc(v);
  // a landed hull's hit flash stops at its track bottoms and its sparks fly up and sideways (never into the dirt)
  unitStyle.ground = air ? Infinity : h / 2 + 0.3;
  if (src) drawUnit(ctx, v === 0 ? 'tank' : v === 1 ? 'tank1' : 'tank2', src, 'hostile', t.hitFlash, dusk, haze);
  else { ctx.fillStyle = '#B48A5A'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.fillRect(-28, -6, 56, 14); ctx.strokeRect(-28, -6, 56, 14); ctx.fillRect(-14, -16, 26, 11); }
  unitStyle.ground = Infinity;

  if (!air) {
    // tread animation: links crawl along both runs, road wheels turn (phase from hull position)
    const roll = t.x;
    ctx.fillStyle = 'rgba(14,10,8,0.78)';
    const span0 = X(0.17), span1 = X(0.9);
    const bot = ((-roll % 4.5) + 4.5) % 4.5, top = ((roll % 4.5) + 4.5) % 4.5;
    for (let x = span0 + bot; x < span1; x += 4.5) ctx.fillRect(x, Y(0.955), 1.5, 1.8);
    if (v !== 1) for (let x = span0 + 4 + top; x < span1 - 6; x += 4.5) ctx.fillRect(x, Y(0.715), 1.5, 1.4);
    ctx.strokeStyle = 'rgba(20,14,10,0.75)'; ctx.lineWidth = 1.1;
    const ang = -roll / 4.2;
    ctx.beginPath();
    for (const u of TANK_WHEELS) {
      const cx = X(u), cy = Y(0.85);
      for (let i = 0; i < 3; i++) { const a = ang + i * TAU / 3; ctx.moveTo(cx + Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2); ctx.lineTo(cx + Math.cos(a) * 3.8, cy + Math.sin(a) * 3.8); }
    }
    ctx.stroke();
    // diesel exhaust puffs from the rear deck
    if (!still()) {
      for (let i = 0; i < 2; i++) {
        const q = (clock * 1.3 + i * 0.5 + t.id * 0.17) % 1;
        ctx.globalAlpha = 0.42 * (1 - q);
        const sz = 6 + q * 12;
        ctx.drawImage(getPuff('rgba(48,42,38,0.8)'), X(0.95) + q * 8 - sz / 2, Y(0.38) - q * 16 - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
    strobe(ctx, X(0.78), Y(0.12), t.id * 0.33);
  }

  const st = strength(t.id);
  if (t.state === 'aiming' && st >= 0) {
    // Wind-up on the tank itself, scaled by its rank: the next tank to fire flares and shows its
    // charge meter; the one after at about half strength; later ones only a faint muzzle glint.
    const k = 1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1);
    const pk = pulse(22 + k * 24);
    const lead = Math.min(1, st);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(markerAlpha(st), lead);
    const glR = (5 + (4 + k * 12 + pk * 4) * lead) * (0.75 + 0.25 * lead) + 3;
    ctx.drawImage(getPuff('rgba(255,120,60,0.95)'), ex - glR, ey - glR, glR * 2, glR * 2);
    ctx.drawImage(getPuff('rgba(255,250,225,1)'), ex - glR * 0.45, ey - glR * 0.45, glR * 0.9, glR * 0.9);
    const sp = (6 + k * 9 + pk * 3) * (0.5 + 0.5 * lead);
    ctx.strokeStyle = `rgba(255,246,205,${0.7 + 0.3 * pk})`; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ex - sp, ey); ctx.lineTo(ex + sp, ey);
    ctx.moveTo(ex, ey - sp); ctx.lineTo(ex, ey + sp);
    ctx.stroke();
    ctx.restore();
    // (its countdown is the ring on the muzzle, drawn with the telegraphs)
  }
  // Loaded and in range (but not yet laying its gun): a subtle barrel glow; its laser sight is drawn with the telegraphs.
  const ld = t.state === 'aiming' ? 0 : tankLoaded(t);
  if (ld > 0.02) {
    const pk = pulse(5, t.id);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ld * (0.5 + 0.3 * pk);
    const r = 6 + pk * 2;
    ctx.drawImage(getPuff('rgba(255,72,40,0.95)'), ex - r, ey - r, r * 2, r * 2);
    ctx.restore();
    ctx.globalAlpha = ld;
    ctx.fillStyle = '#FFD9C6'; ctx.beginPath(); ctx.arc(ex, ey, 1.3, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (!air && t.hp < 2) damageLeak(ctx, X(0.6), Y(0.28), t.id);
  ctx.lineCap = 'butt';
  ctx.restore();
  ctx.restore();
}

/**
 * How loaded a tank in range is (0..1): a parked or crawling hull on screen whose reload is (nearly)
 * done, so it can lay its gun on the pit any moment. Aiming tanks count as loaded too.
 */
function tankLoaded(t: Tank) {
  if (!frame.telegraphs || !t.alive || isAirTank(t) || t.x > W - 34 || t.y < GROUND_Y - 40) return 0;
  if (t.state === 'aiming') return 1;
  if (t.state !== 'driving') return 0;
  return smoothstep(1.3, 0.5, t.shotCooldown);
}
