// The infantry layer: each soldier is a baked frame from the atlas plus his live ground effects.
import { COLORS, UNITS } from '../../config.js';
import type { Game } from '../../game.js';
import type { Trooper } from '../../types.js';
import { TAU, clock, fract, pos, star } from '../common.js';
import { idHash } from './airGeometry.js';
import { atlasSprite, bakeAtlasSprite, drawAtlasSprite, drawAtlasSpriteRotated, syncAtlas, type AtlasSprite } from './atlas.js';
import { drawCanopy } from './canopy.js';
import { INK, blink, still } from './palette.js';
import { figureBounds, paintFigure, type Figure } from './trooperArt.js';
import { HEAD_TOP, isAirborne, laneDepthR, trooperPalette, trooperScale } from './trooperLook.js';
import { HEAD_R, HEAD_X, HEAD_Y, STANCE_INDEX, SWING_STEPS, buildPose, windupStep, type Stance } from './trooperPose.js';

const groundTroops: Trooper[] = [], airTroops: Trooper[] = [];

export function drawTroopers(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  syncAtlas(ctx);
  groundTroops.length = 0; airTroops.length = 0;
  for (const t of g.troopers) if (t.alive) (isAirborne(t) ? airTroops : groundTroops).push(t);
  groundTroops.sort((p, q) => p.depth - q.depth || p.id - q.id);
  for (const t of groundTroops) drawTrooper(ctx, t, pos(t, a), g, dusk);
  for (const t of airTroops) drawTrooper(ctx, t, pos(t, a), g, dusk);
}

/** Atlas sizes are quantised to this draw-scale step (a few percent: invisible). */
const SCALE_STEP = 0.05;

/** This soldier's animation state, refreshed per draw (one reused object: no per-frame allocation). */
const frame = {
  stance: 'idle' as Stance, step: 0, lane: 1, dusk: false, shade: 0, banzai: false, charging: false, stunned: false,
  lampOn: false, chargeLit: false, scaleStep: 0, lean: 0
};

function readFrame(t: Trooper, air: boolean, depth: number, dusk: number) {
  const charging = t.state === 'charging' || t.state === 'climbing';
  const banzai = t.chargeGroup !== null && (charging || t.state === 'windup');
  const planting = t.commando && t.state === 'ledge';
  let stance: Stance = 'idle', step = 0;
  if (t.state === 'hardFall') { stance = 'flail'; step = Math.round(Math.sin(t.phase * 30) * SWING_STEPS); }
  else if (air) stance = 'air';
  else if (planting) stance = 'ledge';
  else if (charging) { stance = 'charge'; step = Math.round(Math.sin(t.phase * 19) * SWING_STEPS); }
  else if (t.state === 'walking') { stance = 'walk'; step = Math.round(Math.sin(t.phase * 13) * SWING_STEPS); }
  else if (t.state === 'windup') { stance = 'windup'; step = windupStep(still() ? -3 : Math.sin(clock * 16 + t.id) * 1.8 - 3.6); }
  frame.stance = stance; frame.step = step;
  frame.lane = air ? 1 : depth < -10 ? 0 : depth > 2.5 ? 2 : 1;
  frame.dusk = dusk > 0.45;
  frame.shade = t.commando ? 0 : idHash(t.id) % 3;
  frame.banzai = banzai; frame.charging = charging; frame.stunned = t.state === 'stunned';
  frame.lampOn = t.commando && blink(3.2, 0.5, t.id * 0.13);
  frame.chargeLit = stance === 'ledge' && blink(4.2, 0.5);
  frame.scaleStep = Math.round(trooperScale(depth) / SCALE_STEP);
  // a banzai charger runs bent hard forward
  frame.lean = charging ? (banzai ? -0.36 : -0.4) : t.state === 'windup' ? 0.12 : 0;
}

/** The turn baked into a frame: the lean, and lying down when stunned. */
const bakedAngle = () => frame.lean + (frame.stunned ? Math.PI / 2 * 0.9 : 0);

function figureKey(t: Trooper) {
  let key = STANCE_INDEX[frame.stance];
  key = key * 16 + frame.step + SWING_STEPS;
  key = key * 3 + frame.lane;
  key = key * 3 + frame.shade;
  key = key * 64 + frame.scaleStep;
  for (const bit of [t.officer, t.commando, frame.banzai, frame.dusk, frame.stunned, frame.lampOn, frame.chargeLit]) key = key * 2 + (bit ? 1 : 0);
  return key;
}

/** The current frame's baked sprite, anchored at the figure's local origin. */
function figureSprite(t: Trooper, air: boolean): AtlasSprite {
  const key = figureKey(t);
  return atlasSprite(key) ?? bakeFigure(key, t, air);
}

function bakeFigure(key: number, t: Trooper, air: boolean) {
  const figure: Figure = {
    pose: buildPose(frame.stance, frame.step, frame.banzai),
    palette: trooperPalette(t.commando ? 2 : t.officer ? 1 : 0, frame.lane, frame.dusk, frame.shade),
    lane: frame.lane, officer: t.officer, commando: t.commando, banzai: frame.banzai, bare: frame.banzai && !air,
    planting: frame.stance === 'ledge', lampOn: frame.lampOn, chargeLit: frame.chargeLit
  };
  const S = frame.scaleStep * SCALE_STEP, angle = bakedAngle();
  const [x0, y0, x1, y1] = figureBounds(figure, angle);
  return bakeAtlasSprite(key, x0 * S, y0 * S, x1 * S, y1 * S, x => { x.scale(S, S); x.rotate(angle); paintFigure(x, figure); });
}

export function drawTrooper(ctx: CanvasRenderingContext2D, t: Trooper, p: { x: number; y: number }, g: Game, dusk: number) {
  const air = isAirborne(t);
  const depth = air ? 0 : laneDepthR(t.depth);
  const y = p.y + depth, feetY = y + UNITS.trooperH;
  const S = trooperScale(depth);
  readFrame(t, air, depth, dusk);
  if (t.state === 'parachute' && t.canopy > 0) {
    const chute = S / 1.5;
    drawCanopy(ctx, t.officer ? 'officer' : t.commando ? 'commando' : 'trooper', p.x, y - 9.8 * S, t.canopy, 22 * chute, 13 * chute, t.swing);
  }
  if (!air) {
    // contact shadow anchors the figure on the sand
    ctx.fillStyle = 'rgba(22,10,6,0.5)';
    ctx.beginPath(); ctx.ellipse(p.x + 0.5, feetY + 0.4, 6.4 * S, 1.6 * S, 0, 0, TAU); ctx.fill();
  }
  if (frame.charging && g.status === 'active') drawChargeDust(ctx, t, p.x, y, feetY, S);

  const sprite = figureSprite(t, air);
  // the figure's origin sits trooperH above its feet, at the size the frame was baked
  const originY = air ? y : feetY - UNITS.trooperH * frame.scaleStep * SCALE_STEP;
  if (air) {
    const swing = t.state === 'parachute' ? t.swing * 0.6 : Math.sin(t.phase * 14) * 0.5;
    drawAtlasSpriteRotated(ctx, sprite, p.x, originY, swing);
  } else {
    drawAtlasSprite(ctx, sprite, p.x, originY);
    if (frame.banzai) drawHeadbandTails(ctx, t, p.x, originY);
  }
  drawStatusMarks(ctx, t, p.x, y, air ? y - 13.5 * S : feetY - HEAD_TOP * S, S);
}

/** Kicked-up dust trailing a runner, plus red speed streaks. */
function drawChargeDust(ctx: CanvasRenderingContext2D, t: Trooper, x: number, y: number, feetY: number, S: number) {
  const q = still() ? 0.5 : fract(clock * 2.4 + t.id * 0.37);
  for (let i = 0; i < 5; i++) {
    const u = i + q, r = (3 + u * 2.3) * S / 1.3, dx = x + 7 + u * 11, dy = feetY - 2.5 - u * 2.8;
    ctx.globalAlpha = 0.8 * (1 - u / 5);
    ctx.fillStyle = frame.dusk ? '#9C6A66' : '#A88458';
    ctx.beginPath(); ctx.ellipse(dx + 1, dy + r * 0.35, r * 1.35, r * 0.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = frame.dusk ? '#F2C8B4' : '#F4DDB6';
    ctx.beginPath(); ctx.ellipse(dx, dy, r * 1.25, r * 0.85, 0, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (still()) return;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const sy = y - 6 + i * 7, len = 12 + ((i * 7 + Math.floor(clock * 20)) % 3) * 4;
    ctx.beginPath(); ctx.moveTo(x + 10, sy); ctx.lineTo(x + 10 + len, sy);
    ctx.strokeStyle = 'rgba(18,8,6,0.4)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,74,52,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

/** The banzai headband's long tails, streaming level behind the runner (they counter his forward lean). */
function drawHeadbandTails(ctx: CanvasRenderingContext2D, t: Trooper, x: number, y: number) {
  const S = frame.scaleStep * SCALE_STEP;
  const wave = still() ? 0 : Math.sin(clock * 22 + t.id) * 0.9, level = -frame.lean * 6.4;
  ctx.save();
  ctx.translate(x, y); ctx.scale(S, S); ctx.rotate(bakedAngle());
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(HEAD_X + HEAD_R - 0.2, HEAD_Y - 1.8);
  ctx.quadraticCurveTo(HEAD_X + HEAD_R + 3, HEAD_Y - 2 + wave + level * 0.4, HEAD_X + HEAD_R + 6.6, HEAD_Y - 1.4 - wave + level);
  ctx.moveTo(HEAD_X + HEAD_R - 0.2, HEAD_Y - 1.4);
  ctx.quadraticCurveTo(HEAD_X + HEAD_R + 2.6, HEAD_Y - 0.2 - wave + level * 0.4, HEAD_X + HEAD_R + 5.4, HEAD_Y + 0.9 + wave + level);
  ctx.strokeStyle = trooperPalette(0, frame.lane, frame.dusk, 0).ink; ctx.lineWidth = 2.3; ctx.stroke();
  ctx.strokeStyle = '#E8241A'; ctx.lineWidth = 1.25; ctx.stroke();
  ctx.restore();
}

/** The officer's rank star, and stars circling a stunned soldier. */
function drawStatusMarks(ctx: CanvasRenderingContext2D, t: Trooper, x: number, y: number, headY: number, S: number) {
  if (t.officer && !isAirborne(t) && !frame.stunned) {
    // small gold rank star above the officer (a rank badge, not a direction marker)
    const cy = headY - 5 + (still() ? 0 : Math.sin(clock * 8 + t.id) * 1);
    ctx.fillStyle = INK; star(ctx, x, cy, 5.4);
    ctx.fillStyle = '#FFD24D'; star(ctx, x, cy, 3.8);
  }
  if (!frame.stunned) return;
  ctx.fillStyle = COLORS.warning;
  for (let i = 0; i < 3; i++) {
    const ang = clock * 6 + i * TAU / 3;
    ctx.beginPath(); ctx.arc(x + Math.cos(ang) * 8 * S / 1.5, y - 10 + Math.sin(ang) * 2.5, 1.5, 0, TAU); ctx.fill();
  }
}
