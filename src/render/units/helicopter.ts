// Troop helicopters and gunships: rotors, lamps, door effects and the two-piece break-up.
import { assets } from '../../assets.js';
import { clamp, smoothstep } from '../../collision.js';
import type { Game } from '../../game.js';
import type { Helicopter } from '../../types.js';
import { TAU, clock, getPuff } from '../common.js';
import { gunFlashOf, gunMuzzleX, gunMuzzleY } from './gunFire.js';
import { GUNSHIP_H, GUNSHIP_W, gunshipSrc } from './airframeArt.js';
import { drawSplit, drawUnit } from './drawUnit.js';
import { damageLeak, muzzleFlash, strobe } from './glyphs.js';
import { frame } from './frameFlags.js';
import { TEL, INK, blink, pulse, still } from './palette.js';
import type { Src } from './spriteLayers.js';
import type { BaseUnit } from './unitNames.js';
import { strength } from './telegraph/ranking.js';

/** Rotor, tail rotor, lights and break-up geometry per helicopter model (local px, nose left). */
interface HeliGeo { mx: number; my: number; R: number; tx: number; ty: number; tr: number; sa: [number, number]; sb: [number, number]; leak: [number, number]; brk: number; door: [number, number]; pod: [number, number]; w: number; h: number; }
let troopGeo: HeliGeo | null = null;
export const GUN_GEO: HeliGeo = { mx: -4, my: -15.5, R: 52, tx: 55.5, ty: -9.5, tr: 7, sa: [56.6, -19.5], sb: [-6, 6.6], leak: [2, -10], brk: 17, door: [-20, 0], pod: [-16, 9.4], w: GUNSHIP_W, h: GUNSHIP_H };
export function heliGeo(gunship: boolean): HeliGeo {
  if (gunship) return GUN_GEO;
  const s = assets.sprites.heli, w = s?.w ?? 84, hh = s?.h ?? 36;
  if (troopGeo && troopGeo.w === w && troopGeo.h === hh) return troopGeo;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * hh;
  troopGeo = { mx: -w * 0.08, my: -hh * 0.5 - 1, R: w * 0.56, tx: w * 0.43, ty: -hh * 0.18, tr: 8, sa: [X(0.975), Y(0.07)], sb: [X(0.42), Y(0.9)], leak: [X(0.5), Y(0.14)], brk: X(0.63), door: [X(0.4), Y(0.55)], pod: [X(0.18), Y(0.66)], w, h: hh };
  return troopGeo;
}

/**
 * A shot-down helicopter breaks in two: the fuselage keeps falling with fire at the break while
 * the tail boom separates, drops behind and tumbles away (h.spin is the clock: +9 per second).
 */
function drawBrokenHeli(ctx: CanvasRenderingContext2D, h: Helicopter, name: BaseUnit, src: Src, G: HeliGeo, dusk: number) {
  const t = h.spin / 9, sep = smoothstep(0, 0.3, t);
  const bx = G.brk;
  // tail boom piece (drawn first: it falls behind the fuselage), then the fuselage
  drawSplit(ctx, name, src, bx, sep * (5 + t * 22), sep * (3 + t * t * 36), sep * (0.35 + t * 3.6), h.hitFlash, dusk);
  // torn edge glows and spits fire where the boom tore off
  const fl = still() ? 0.85 : 0.75 + 0.25 * Math.sin(clock * 31 + h.id);
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  const fire = getPuff('', true);
  ctx.globalAlpha = 0.95; ctx.drawImage(fire, bx - 11 * fl, -11 * fl, 22 * fl, 22 * fl);
  ctx.globalAlpha = 0.8; ctx.drawImage(fire, bx + 2 - 7, -9, 14 * fl, 14 * fl);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = prev;
  ctx.strokeStyle = '#FFE7A8'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { const a = -0.6 + i * 0.7 + Math.floor(clock * 12) * 0.9, d = 5 + ((i * 3 + Math.floor(clock * 12)) % 4) * 2; ctx.moveTo(bx + 2 + Math.cos(a) * d, Math.sin(a) * d); ctx.lineTo(bx + 2 + Math.cos(a) * (d + 3), Math.sin(a) * (d + 3)); }
  ctx.stroke();
}

export function drawHeli(ctx: CanvasRenderingContext2D, h: Helicopter, g: Game, dusk: number) {
  const gunship = h.variant === 'gunship', dying = h.state === 'dying';
  const G = heliGeo(gunship);
  const src: Src | null = gunship ? gunshipSrc() : assets.sprites.heli ?? null;
  const name: BaseUnit = gunship ? 'gunship' : 'heli';
  const live = frame.telegraphs && g.status === 'active';
  if (src && dying) drawBrokenHeli(ctx, h, name, src, G, dusk);
  else if (src) drawUnit(ctx, name, src, h.hitFlash, dusk);
  else drawPlaceholderHull(ctx, gunship);
  ctx.lineCap = 'round';
  if (dying) drawThrownBlade(ctx, h, G);
  else drawRotors(ctx, h, G);
  ctx.lineCap = 'butt';
  if (dying) return;
  if (h.hp < h.maxHp) damageLeak(ctx, G.leak[0], G.leak[1], h.id);
  drawDoorGun(ctx, h);
  if (!live) return;
  if (h.state === 'dropTell') { if (gunship) drawPodGlow(ctx, h, G); else drawJumpChevron(ctx, G); }
  if (h.commando && !h.commandoDone) drawJumpLamp(ctx, h, G);
}

function drawPlaceholderHull(ctx: CanvasRenderingContext2D, gunship: boolean) {
  ctx.fillStyle = gunship ? '#4A423D' : '#B88A55'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(-8, 0, 26, 13, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillRect(10, -5, 32, 6);
}

/** Main rotor (blurred disc and two flickering blades), tail rotor and strobes. */
function drawRotors(ctx: CanvasRenderingContext2D, h: Helicopter, G: HeliGeo) {
  const { mx, my, R, tx, ty, tr } = G;
  const spin = clock * 38 + h.id;
  ctx.fillStyle = 'rgba(30,26,24,0.2)'; ctx.beginPath(); ctx.ellipse(mx, my, R, 2.8, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 2; i++) {
    const k = Math.cos(spin + i * Math.PI);
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + k * R, my + Math.sin(spin + i * Math.PI) * 1.2);
    ctx.strokeStyle = 'rgba(16,12,10,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
  }
  ctx.fillStyle = INK; ctx.fillRect(mx - 2, my - 1.5, 4, h.variant === 'gunship' ? 4.5 : 3);
  ctx.fillStyle = 'rgba(30,26,24,0.26)'; ctx.beginPath(); ctx.arc(tx, ty, tr, 0, TAU); ctx.fill();
  const tail = clock * 45;
  ctx.strokeStyle = 'rgba(16,12,10,0.8)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(tx + Math.cos(tail) * tr, ty + Math.sin(tail) * tr); ctx.lineTo(tx - Math.cos(tail) * tr, ty - Math.sin(tail) * tr); ctx.stroke();
  strobe(ctx, G.sa[0], G.sa[1], h.id * 0.37);
  strobe(ctx, G.sb[0], G.sb[1], h.id * 0.37 + 0.5);
}

/** The rotor is gone: one blade is thrown clear, whirling, and vanishes within ~0.6 s. */
function drawThrownBlade(ctx: CanvasRenderingContext2D, h: Helicopter, { mx, my, R }: HeliGeo) {
  const t = h.spin, fade = 1 - clamp((t - 3) / 2.5, 0, 1);
  if (fade <= 0) return;
  ctx.save(); ctx.translate(mx + 8 + t * 7.5, my - 10 - t * 6 + t * t * 0.55);
  // two fading afterimages behind the blade itself
  for (let k = 2; k >= 0; k--) {
    ctx.save(); ctx.rotate(t * 5.5 - k * 0.42); ctx.globalAlpha = fade * (k === 0 ? 1 : 0.32 / k);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-R * 0.42, 0); ctx.lineTo(R * 0.42, 0); ctx.stroke();
    if (k === 0) { ctx.strokeStyle = '#3A2E26'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-R * 0.4, 0); ctx.lineTo(R * 0.4, 0); ctx.stroke(); }
    ctx.restore();
  }
  ctx.restore();
}

/** Strafing gun / door gun firing: a barrel stub and a star muzzle bloom where the tracer dashes come from. */
function drawDoorGun(ctx: CanvasRenderingContext2D, h: Helicopter) {
  const flash = gunFlashOf(h.id);
  if (!flash) return;
  const mx = gunMuzzleX(h), my = gunMuzzleY(h), angle = flash.angle - h.tilt, c = Math.cos(angle), s = Math.sin(angle);
  const stub = h.variant === 'gunship' ? 3 : 6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(mx - c * stub, my - s * stub); ctx.lineTo(mx + c * 2.5, my + s * 2.5);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#4A4A4F'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.lineCap = 'butt';
  muzzleFlash(ctx, mx + c * 3.5, my + s * 3.5, angle, flash.k, h.id);
}

/** Rocket pods glow hot in the firing wind-up (the lock line is drawn with the telegraphs). */
function drawPodGlow(ctx: CanvasRenderingContext2D, h: Helicopter, G: HeliGeo) {
  const k = pulse(28), s = strength(h.id);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = s < 0 ? 0.5 : 0.55 + 0.45 * Math.min(1, s * 1.6);
  ctx.drawImage(getPuff('rgba(255,70,40,0.95)'), G.pod[0] - 9 - k * 3, G.pod[1] - 9 - k * 3, 18 + k * 6, 18 + k * 6);
  ctx.restore();
}

/** Paratroopers about to jump: a small amber drop chevron under the door (no floating badge). */
function drawJumpChevron(ctx: CanvasRenderingContext2D, { h }: HeliGeo) {
  ctx.fillStyle = '#18100C';
  ctx.beginPath(); ctx.moveTo(-7, h * 0.44); ctx.lineTo(7, h * 0.44); ctx.lineTo(0, h * 0.44 + 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(255,197,80,${0.75 + pulse(28) * 0.25})`;
  ctx.beginPath(); ctx.moveTo(-5, h * 0.45); ctx.lineTo(5, h * 0.45); ctx.lineTo(0, h * 0.45 + 7); ctx.closePath(); ctx.fill();
}

/** Commando aboard: a blinking red jump lamp over the open door (his "!" diamond is drawn with the labels). */
function drawJumpLamp(ctx: CanvasRenderingContext2D, h: Helicopter, G: HeliGeo) {
  const on = blink(2.6, 0.5, h.id * 0.13), x = G.door[0] + 1, y = G.door[1] - 9;
  if (on) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
    ctx.drawImage(getPuff('rgba(255,50,70,0.95)'), x - 8, y - 8, 16, 16);
    ctx.restore();
  }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 2.7, 0, TAU); ctx.fill();
  ctx.fillStyle = on ? '#FFE2E6' : TEL; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill();
}
