// The two weapons in the pit: the mortar tube and the twin-barrel AA gun with its muzzle flash.
import { clamp } from '../../collision.js';
import { COLORS, MORTAR_ORIGIN, PIVOT, WEAPONS } from '../../config.js';
import type { Game } from '../../game.js';
import { SMOKE, TAU, clock, drawGlow, fract, getFlash, hash01, mixHeat, reducedMotion, smokePuff } from '../common.js';

/** How hard the AA gun is visibly firing this frame; the crew and muzzle light read it too. */
export interface AaFire {
  firing: boolean;
  /** Seconds since the newest round left the barrel. */
  sinceShot: number;
  flicker: number;
  /** 0..1 muzzle flash strength. */
  flash: number;
  /** 0..1 visual recoil. */
  kick: number;
}
const aaFire: AaFire = { firing: false, sinceShot: 9, flicker: 0, flash: 0, kick: 0 };

export function aaFireState(g: Game): AaFire {
  // The sim's flash lasts 0.09 s of a 0.21 s cycle; keep a flickering bloom alive through a burst
  // (and briefly after the newest tracer left the barrel) so the gun reads as firing.
  const fresh = clamp(g.muzzleFlash / 0.09, 0, 1);
  let sinceShot = 9;
  for (const shell of g.aaShells) if (shell.alive) sinceShot = Math.min(sinceShot, WEAPONS.aa.life - shell.life);
  const active = g.status === 'active' && g.weapon === 'aa' && g.switchAnim < 0.5 && !g.aaHeat.overheated;
  const firing = active && (fresh > 0 || (g.lastInput.fireHeld && g.aaHeat.cooldown > 0) || sinceShot < 0.55);
  const flicker = reducedMotion?.matches ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 97 + g.nextId * 1.7);
  // Visual recoil: the sim's kick (gone in ~0.09 s) stretched by the newest tracer's age, so most
  // frames of a burst catch the barrel thrown back.
  const stretched = firing || fresh > 0 ? clamp(1 - sinceShot / 0.15, 0, 1) : 0;
  aaFire.firing = firing;
  aaFire.sinceShot = sinceShot;
  aaFire.flicker = flicker;
  aaFire.flash = Math.max(fresh, firing ? (0.55 + 0.3 * flicker) * (1 - 0.5 * clamp(sinceShot / 0.55, 0, 1)) : 0);
  aaFire.kick = reducedMotion?.matches ? g.aaRecoil * 0.5 : Math.max(g.aaRecoil, stretched ** 0.7);
  return aaFire;
}

/** Tube blast: white flash, lavender-tinged fire tongue and shock ring (in the tube's frame). */
function drawMortarBlast(ctx: CanvasRenderingContext2D, recoil: number) {
  const k = clamp((recoil - 0.12) / 0.88, 0, 1);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'warm', 30, 0, 22 + (1 - k) * 12, k);
  drawGlow(ctx, 'hot', 28, 0, 12, k);
  ctx.globalAlpha = k;
  ctx.fillStyle = '#FFE6A8';
  ctx.beginPath(); ctx.moveTo(24, -4); ctx.lineTo(36 + k * 10, -7); ctx.lineTo(44 + k * 12, 0); ctx.lineTo(36 + k * 10, 7); ctx.lineTo(24, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFFFF4';
  ctx.beginPath(); ctx.moveTo(24, -2.4); ctx.lineTo(38 + k * 8, 0); ctx.lineTo(24, 2.4); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = k * k * 0.85;
  ctx.strokeStyle = '#F8EEDC';
  ctx.lineWidth = 2.2 * k + 0.6;
  ctx.beginPath(); ctx.ellipse(29 + (1 - k) * 10, 0, 4 + (1 - k) * 4, 10 + (1 - k) * 12, 0, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Propellant smoke rolling out of the tube after each round. */
function drawMortarSmoke(ctx: CanvasRenderingContext2D, g: Game, angle: number) {
  if (g.mortarHeat.cooldown <= 0 || g.mortarHeat.lock > 0) return;
  const t = 1 - g.mortarHeat.cooldown / WEAPONS.mortar.interval;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const tx = MORTAR_ORIGIN.x + cos * 26, ty = MORTAR_ORIGIN.y + sin * 26;
  for (let i = 0; i < 4; i++) {
    const age = clamp(t - i * 0.08, 0, 1);
    if (age > 0) smokePuff(ctx, 'pit', SMOKE.light, i, tx + cos * age * 20 + i * 3, ty + sin * age * 14 - age * 18 - i * 4, 5 + age * 14 + i * 2, 0.7 * (1 - age));
  }
  ctx.globalAlpha = 1;
}

/** The mortar tube, left of the AA mount, laid along the actual ballistic solution. */
export function drawMortar(ctx: CanvasRenderingContext2D, g: Game) {
  const solution = g.mortarSolution(g.mortarTargetX);
  const angle = Math.atan2(solution.vy, solution.vx);
  const mx = MORTAR_ORIGIN.x, my = MORTAR_ORIGIN.y;
  // The round's recoil drives the tube back down its own axis and dips the bipod.
  const recoil = g.mortarRecoil, kickBack = (recoil > 0.5 ? 1 : recoil * 2) * 4.5;
  if (recoil > 0.05) {
    // Dust slapped off the baseplate.
    for (let i = 0; i < 2; i++) smokePuff(ctx, 'pit', SMOKE.dust, i + 3, mx - 6 + i * 12 + (1 - recoil) * (i ? 8 : -8), my + 12 - (1 - recoil) * 6, 4 + (1 - recoil) * 7, 0.55 * recoil);
    ctx.globalAlpha = 1;
  }
  ctx.save(); ctx.translate(mx - Math.cos(angle) * kickBack, my - Math.sin(angle) * kickBack + recoil * 2.4); ctx.rotate(angle);
  ctx.fillStyle = mixHeat('#5C5A6E', g.mortarHeat.value); ctx.strokeStyle = '#1E1B24'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(-3, -4.5, 26, 9, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2C2A36'; ctx.fillRect(21, -5.5, 4, 11);
  ctx.fillStyle = COLORS.mortar; ctx.fillRect(8, -4.5, 2.2, 9);
  if (recoil > 0.12) drawMortarBlast(ctx, recoil);
  ctx.restore();
  ctx.strokeStyle = '#3A3644'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 8, my + 14); ctx.moveTo(mx + 4, my + 2); ctx.lineTo(mx + 10, my + 14); ctx.stroke();
  drawMortarSmoke(ctx, g, angle);
}

/** Barrel heat glow: dull red, then orange, then yellow-white as the gun heats up. */
function drawBarrelHeat(ctx: CanvasRenderingContext2D, g: Game, recoilTop: number, recoilBottom: number) {
  const k = clamp((g.aaHeat.value - 0.3) / 0.7, 0, 1);
  const pulse = g.aaHeat.overheated ? 0.75 + 0.25 * Math.sin(clock * 14) : 1;
  const base = (0.35 + 0.65 * k) * pulse;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = base * (k < 0.45 ? Math.min(1, 0.55 + k) : k < 0.8 ? 0.95 : 1);
  ctx.strokeStyle = k < 0.45 ? '#DC3414' : k < 0.8 ? '#FF8024' : '#FFE296';
  ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(16 - recoilTop, -3.3); ctx.lineTo(35 - recoilTop, -3.3); ctx.moveTo(16 - recoilBottom, 3.3); ctx.lineTo(35 - recoilBottom, 3.3); ctx.stroke();
  ctx.lineCap = 'butt';
  drawGlow(ctx, k > 0.8 ? 'gold' : 'ember', 30, 0, 12 + 10 * k, k * 0.8 * pulse);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

/** Rays of the star bloom, as (angle, length, half width) triples, re-rolled for every round. */
const rays = new Float64Array(15);
function rollRays(shot: number, length: number, side: number) {
  const roll = (i: number) => hash01(shot * 0.917 + i * 3.71);
  const set = (i: number, angle: number, len: number, width: number) => { rays[i * 3] = angle; rays[i * 3 + 1] = len; rays[i * 3 + 2] = width; };
  // A long forward spike, two forward diagonals and two side spikes.
  set(0, 0, length, 4.8);
  set(1, 0.48 + 0.18 * roll(1), length * (0.44 + 0.2 * roll(2)), 3.6);
  set(2, -(0.48 + 0.18 * roll(3)), length * (0.44 + 0.2 * roll(4)), 3.6);
  set(3, 1.5 + 0.25 * roll(5), side * (0.8 + 0.4 * roll(6)), 3.2);
  set(4, -(1.5 + 0.25 * roll(7)), side * (0.8 + 0.4 * roll(8)), 3.2);
}

function fillStar(ctx: CanvasRenderingContext2D, lengthScale: number, widthScale: number, core: number) {
  ctx.beginPath();
  for (let i = 0; i < rays.length; i += 3) {
    const a = rays[i]!, len = rays[i + 1]!, w = rays[i + 2]! * widthScale, ca = Math.cos(a), sa = Math.sin(a);
    ctx.moveTo(2 * ca - sa * w, 2 * sa + ca * w); ctx.lineTo(len * lengthScale * ca, len * lengthScale * sa); ctx.lineTo(2 * ca + sa * w, 2 * sa - ca * w); ctx.closePath();
  }
  ctx.moveTo(4 + core, 0); ctx.arc(4, 0, core, 0, TAU);
  ctx.fill();
}

/** Sharp wedges with a dark-red rim, orange body and white-hot heart, opaque so they hold on a bright sky. */
function drawMuzzleFlash(ctx: CanvasRenderingContext2D, x: number, y: number, fire: AaFire, shot: number) {
  const flash = fire.flash;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((hash01(shot * 0.917) - 0.5) * 0.24);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'warm', 12, 0, 42 + flash * 24, 0.95 * flash);
  drawGlow(ctx, 'hot', 6, 0, 17 + flash * 10, flash);
  ctx.globalCompositeOperation = 'source-over';
  rollRays(shot, 44 + flash * 22 + fire.flicker * 8, 17 + flash * 9);
  // Opacity stays high through a burst: the star must read in a still, not only at the shot frame.
  const opacity = Math.min(1, 0.5 + 0.7 * flash);
  ctx.globalAlpha = 0.6 * opacity;
  ctx.fillStyle = '#6E1806'; fillStar(ctx, 1.08, 1.6, 8 + flash * 3);
  ctx.globalAlpha = opacity;
  ctx.fillStyle = '#FF7C1C'; fillStar(ctx, 1, 1, 6.5 + flash * 3);
  ctx.fillStyle = '#FFDE6E'; fillStar(ctx, 0.74, 0.62, 5 + flash * 2.5);
  ctx.fillStyle = '#FFFFF6'; fillStar(ctx, 0.46, 0.34, 3.6 + flash * 2);
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, flash);
  const r = 15 + flash * 9;
  ctx.drawImage(getFlash(), 4 - r, -r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.restore();
}

/** Twin barrels, receiver and muzzle flash, in the gun's aimed frame. The barrels fire alternately. */
function drawBarrels(ctx: CanvasRenderingContext2D, g: Game, fire: AaFire) {
  const topFired = (g.nextId & 1) === 0;
  const recoilTop = fire.kick * (topFired ? 9 : 2), recoilBottom = fire.kick * (topFired ? 2 : 9);
  ctx.fillStyle = mixHeat('#4E5A60', g.aaHeat.value); ctx.strokeStyle = '#1C2226'; ctx.lineWidth = 1;
  ctx.fillRect(4 - recoilTop, -5, 30, 3.4); ctx.strokeRect(4 - recoilTop, -5, 30, 3.4);
  ctx.fillRect(4 - recoilBottom, 1.6, 30, 3.4); ctx.strokeRect(4 - recoilBottom, 1.6, 30, 3.4);
  ctx.fillStyle = '#2A3236';
  ctx.fillRect(32 - recoilTop, -5.7, 4.5, 4.8);
  ctx.fillRect(32 - recoilBottom, 0.9, 4.5, 4.8);
  if (g.aaHeat.value > 0.3) drawBarrelHeat(ctx, g, recoilTop, recoilBottom);
  ctx.fillStyle = '#5E6B70'; ctx.strokeStyle = '#1E2428'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(-10, -8, 18, 16, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3B4549'; ctx.fillRect(-14, -3, 6, 10);
  if (fire.flash <= 0.02) return;
  drawMuzzleFlash(ctx, 37 - (topFired ? recoilTop : recoilBottom), topFired ? -3.3 : 3.3, fire, g.nextId);
  // The idle barrel keeps a faint afterglow.
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'warm', 37 - (topFired ? recoilBottom : recoilTop), topFired ? 3.3 : -3.3, 9, 0.35 * fire.flash);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

/** Smoke curling off the muzzles during a burst. */
function drawGunSmoke(ctx: CanvasRenderingContext2D, angle: number) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const x = PIVOT.x + cos * 38, y = PIVOT.y - sin * 38;
  for (let i = 0; i < 3; i++) {
    const t = fract(clock * 2.2 + i / 3);
    smokePuff(ctx, 'pit', SMOKE.light, i, x + cos * t * 16 - 4 * t, y - sin * t * 16 - t * 20, 4 + t * 10, 0.42 * (1 - t) * Math.min(1, t * 6));
  }
  ctx.globalAlpha = 1;
}

export function drawAaGun(ctx: CanvasRenderingContext2D, g: Game, fire: AaFire) {
  const kick = fire.kick;
  ctx.save(); ctx.translate(PIVOT.x, PIVOT.y + kick * 0.8); ctx.rotate(-g.aimAngle - kick * 0.07); ctx.translate(-kick * 3, 0);
  drawBarrels(ctx, g, fire);
  ctx.restore();
  // Pedestal, jolting down under each shot.
  const jolt = kick * 0.9;
  ctx.fillStyle = '#3B4549'; ctx.strokeStyle = '#1C2226'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(PIVOT.x - 7, PIVOT.y + 4 + jolt); ctx.lineTo(PIVOT.x + 7, PIVOT.y + 4 + jolt); ctx.lineTo(PIVOT.x + 10, PIVOT.y + 18); ctx.lineTo(PIVOT.x - 10, PIVOT.y + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (fire.firing || fire.sinceShot < 0.9) drawGunSmoke(ctx, g.aimAngle);
}
