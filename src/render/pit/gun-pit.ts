// The player position: guns, crew, sandbags and the pit's damage states.
import { clamp, lerp, smoothstep } from '../../collision.js';
import { BUNKER, MORTAR_ORIGIN, PIVOT, W } from '../../config.js';
import type { Game } from '../../game.js';
import { BEDROCK_Y, SMOKE, clock, drawFlame, drawGlow, drawLightPool, drawSmokeColumn, reducedMotion } from '../common.js';
import { drawStatusUnderlay } from '../world/defeat-grade.js';
import { drawPlateClip } from '../world/live-grade.js';
import { drawAlarmBeacon } from './beacon.js';
import { drawCrewman } from './crew.js';
import { aaFireState, drawAaGun, drawMortar, type AaFire } from './guns.js';
import { drawHeroBeat, drawRuinBlasts } from './ruin-blast.js';
import { drawRuin } from './ruin.js';
import { bagFrontPath, drawEmbers, drawTornBags } from './sandbags.js';

// Damage spots on the sandbag ring (match the sim's smoke emitters at BUNKER.x - 40 + i * 38).
const SPOT_A = { x: BUNKER.x - 40, y: BUNKER.y + 4 } as const;
const SPOT_B = { x: BUNKER.x + 36, y: BUNKER.y + 4 } as const;
/** The crew are drawn a touch larger than enemy infantry: the player's own position needs presence. */
const CREW_SCALE = 1.2;
/** Flames of the lost pit as (x offset, y offset, width, height). */
const RUIN_FLAMES = [[-46, 4, 26, 44], [-12, -2, 34, 72], [22, 0, 30, 60], [50, 6, 22, 40]] as const;

/** Damage smoke, drawn behind the guns and crew so a defender is never swallowed by it. */
function drawDamageSmoke(ctx: CanvasRenderingContext2D, g: Game, settle: number) {
  if (g.integrity > 2) return;
  const burn = 1 - settle, last = g.integrity <= 1;
  if (burn > 0.02) {
    drawSmokeColumn(ctx, SPOT_A.x + 2, SPOT_A.y - 8, 0.43, {
      height: last ? 150 : 95, width: last ? 13 : 9, color: last ? SMOKE.black : SMOKE.dark, topColor: SMOKE.grey,
      alpha: (last ? 0.85 : 0.7) * burn, speed: 0.3, drift: 0.4
    });
    ctx.globalAlpha = 1;
    if (last) {
      drawSmokeColumn(ctx, SPOT_B.x + 2, SPOT_B.y - 22, 0.83, { height: 210, width: 20, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.92 * burn, speed: 0.24, drift: 0.42 });
      ctx.globalAlpha = 1;
    }
  }
  if (settle > 0.02) {
    // Smouldering: a thin pale wisp curling off each breach.
    drawSmokeColumn(ctx, SPOT_A.x + 1, SPOT_A.y - 5, 0.37, { height: 70, width: 4.5, color: SMOKE.grey, topColor: SMOKE.light, alpha: 0.5 * settle, speed: 0.32, drift: 0.55 });
    if (last) drawSmokeColumn(ctx, SPOT_B.x + 1, SPOT_B.y - 5, 0.61, { height: 80, width: 5, color: SMOKE.grey, topColor: SMOKE.light, alpha: 0.5 * settle, speed: 0.3, drift: 0.6 });
    ctx.globalAlpha = 1;
  }
}

/**
 * The gunner slides between the AA mount and the mortar; a spotter glasses the field from the left
 * of the pit. In the relief both stand up and cheer. \`gunner\` is where the gunner stands.
 */
function drawCrew(ctx: CanvasRenderingContext2D, g: Game, gunner: { x: number; y: number }, dusk: number) {
  const sw = g.switchAnim, cheer = g.status === 'relief';
  const hop = (phase: number) => (cheer ? -Math.abs(Math.sin(clock * 5.2 + phase)) * 3.4 : 0);
  // Both duck when a round lands on the pit.
  const duck = smoothstep(0.35, 1, g.damageVignette) * 5;
  // Spotter: crouches while the mortar is laid.
  const x = BUNKER.x - 52, y = BUNKER.y + 3 + (cheer ? -1 : sw * 3) + Math.sin(clock * 1.7) * 0.4 + hop(1.3) + duck;
  ctx.save(); ctx.translate(x, y); ctx.scale(CREW_SCALE, CREW_SCALE);
  drawCrewman(ctx, cheer ? 3 : sw > 0.5 ? 2 : 1, dusk, cheer ? Math.sin(clock * 10.4 + 1.3) * 2 : 0);
  ctx.restore();
  // Gunner: feet a touch low and back so his hands still find the gun; steps off it to wave his helmet.
  ctx.save(); ctx.translate(gunner.x - (cheer ? 4 : 3), gunner.y + 4 + hop(0) + duck); ctx.scale(CREW_SCALE, CREW_SCALE);
  drawCrewman(ctx, cheer ? 4 : sw > 0.5 ? 2 : 0, dusk, cheer ? Math.sin(clock * 7.6) * 3 : sw > 0.5 ? 0 : Math.sin(g.aimAngle) * 6);
  ctx.restore();
}

/** Each round throws a warm pool across the sandbag tops and lights the gunner. */
function drawMuzzleLight(ctx: CanvasRenderingContext2D, fire: AaFire, gunner: { x: number; y: number }) {
  if (fire.flash <= 0.02) return;
  ctx.globalCompositeOperation = 'lighter';
  const strength = 0.3 + 0.5 * fire.flash;
  drawLightPool(ctx, PIVOT.x + 6, BUNKER.y - 7, 100, 0.7 * strength, 0.3);
  drawGlow(ctx, 'warm', gunner.x + 3, gunner.y - 17, 30, 0.5 * strength);
  drawGlow(ctx, 'warm', PIVOT.x + 22, PIVOT.y + 2, 52, 0.45 * strength);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

/** The lost position: secondary blasts, thrown wreckage and crew, flames and a fire-lit smoke column. */
function drawBurningRuin(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const t = g.statusTimer;
  drawRuin(ctx, g);
  ctx.save();
  ctx.beginPath(); ctx.rect(-20, 0, W + 40, BEDROCK_Y); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.78 + 0.22 * Math.sin(clock * 7.5) * Math.sin(clock * 3.1 + 1);
  drawLightPool(ctx, BUNKER.x + 14, BUNKER.y + 14, 170, (0.42 + 0.3 * dusk) * pulse, 0.3);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  drawSmokeColumn(ctx, BUNKER.x + 8, BUNKER.y - 30, 0.71, { height: 300, width: 30, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.95, speed: 0.2, drift: 0.45, fireLit: true });
  drawSmokeColumn(ctx, BUNKER.x - 38, BUNKER.y - 16, 0.29, { height: 170, width: 16, color: SMOKE.black, topColor: SMOKE.dark, alpha: 0.8, speed: 0.26, drift: 0.4 });
  for (let i = 0; i < RUIN_FLAMES.length; i++) {
    const [dx, dy, w, h] = RUIN_FLAMES[i]!;
    drawFlame(ctx, BUNKER.x + dx, BUNKER.y + dy, w, h * (0.88 + 0.12 * Math.sin(clock * 2 + i)), 3.1 + i * 1.37);
  }
  ctx.globalAlpha = 1;
  drawRuinBlasts(ctx, t);
  drawHeroBeat(ctx, t);
  drawEmbers(ctx, BUNKER.x, BUNKER.y - 10, 120, 170, 22, 5.5, 1);
}

/**
 * Integrity 2: torn, smoking sandbags. Integrity 1: the ring is on fire. Once the relief arrives the
 * fires die to smouldering wisps: victory must not look like the position burning.
 */
function drawDamage(ctx: CanvasRenderingContext2D, g: Game, dusk: number, settle: number) {
  if (g.integrity <= 2) drawTornBags(ctx, SPOT_A.x, SPOT_A.y, 1.3, dusk);
  if (g.integrity > 1) return;
  const burn = 1 - settle;
  drawTornBags(ctx, SPOT_B.x, SPOT_B.y, 4.1, dusk);
  if (burn > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    const flicker = 0.8 + 0.2 * Math.sin(clock * 12) * Math.sin(clock * 4.7);
    drawGlow(ctx, 'warm', SPOT_B.x, SPOT_B.y - 12, 40, 0.55 * flicker * burn);
    ctx.globalCompositeOperation = 'source-over';
    drawFlame(ctx, SPOT_B.x - 4, SPOT_B.y + 1, 20, 30 * burn, 1.1, burn);
    drawFlame(ctx, SPOT_B.x + 9, SPOT_B.y + 3, 16, 22 * burn, 2.7, burn);
    drawFlame(ctx, SPOT_A.x + 4, SPOT_A.y + 2, 13, 18 * burn, 6.6, burn);
    ctx.globalAlpha = 1;
    drawEmbers(ctx, SPOT_B.x + 4, SPOT_B.y - 8, 30, 90, 8, 2.2, 0.9 * burn);
  }
  if (settle > 0.02) { drawEmbers(ctx, SPOT_B.x, SPOT_B.y - 3, 14, 26, 3, 7.7, 0.55 * settle); ctx.globalAlpha = 1; }
}

/** Sandbags blow out white-hot and the pit flares when a round lands. */
function drawHitFlash(ctx: CanvasRenderingContext2D, damage: number) {
  if (damage <= 0.02) return;
  const k = damage * (reducedMotion?.matches ? 0.45 : 1);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 'white', BUNKER.x + 4, BUNKER.y - 2, 86, k * 0.75, 0.32);
  drawGlow(ctx, 'hot', BUNKER.x + 6, BUNKER.y - 10, 70 + (1 - k) * 40, k * 0.9);
  drawGlow(ctx, 'red', BUNKER.x + 6, BUNKER.y - 4, 110, k * 0.55);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

const gunnerFeet = { x: 0, y: 0 };

export function drawGunPit(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const lost = g.status === 'lost';
  const settle = g.status === 'relief' ? smoothstep(0, 2.2, g.statusTimer) : 0;
  if (!lost) {
    drawDamageSmoke(ctx, g, settle);
    drawMortar(ctx, g);
  }
  const fire = aaFireState(g);
  const sw = g.switchAnim;
  gunnerFeet.x = lerp(PIVOT.x - 15, MORTAR_ORIGIN.x - 13, sw) - fire.kick * 1.2 * (1 - sw);
  gunnerFeet.y = PIVOT.y + 17 - Math.sin(clamp(sw, 0, 1) * Math.PI) * 3 + fire.kick * 1.1 * (1 - sw);
  if (!lost) {
    drawAaGun(ctx, g, fire);
    drawCrew(ctx, g, gunnerFeet, dusk);
  }
  // The front sandbags go back over the gun bases and crew, so the pit has depth.
  drawPlateClip(ctx, bagFrontPath(), g, dusk);
  ctx.save(); ctx.clip(bagFrontPath()); drawStatusUnderlay(ctx, g); ctx.restore();
  if (g.status === 'active' && g.integrity === 1) drawAlarmBeacon(ctx);
  if (lost) drawBurningRuin(ctx, g, dusk);
  else {
    drawMuzzleLight(ctx, fire, gunnerFeet);
    drawDamage(ctx, g, dusk, settle);
  }
  drawHitFlash(ctx, g.damageVignette);
}
