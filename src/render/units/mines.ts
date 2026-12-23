// Air mines: dark parachute, spiked body and a blinking lamp, in the hostile rim language (pale hairline,
// red-orange rim, ink). Their telegraphs (drop line, landing ring, blast radius) are drawn with the warnings.
import { lerp } from '../../collision.js';
import type { Game } from '../../game.js';
import { TAU, clock, duskAmount, getPuff, pos } from '../common.js';
import { atlasSprite, bakeAtlasSprite, drawAtlasSpriteRotated } from './atlas.js';
import { frame } from './hud.js';
import { HAIRLINE, HAIR_DAY, HAIR_DUSK, HOSTILE_RIM, INK, INSIGNIA, blink, still } from './palette.js';
import { LOST_RIM } from './spriteLayers.js';

/** Mines are drawn on top of the airframes by the aircraft layer (drawMinesOnTop), so this layer is empty. */
export function drawMines(_ctx: CanvasRenderingContext2D, _g: Game, _a: number) {}

const GAP_INK = 'rgba(14,6,6,0.62)';
/** Canopy half width, dome height and rigging length. */
const CHUTE_R = 21, CHUTE_H = 12, CHUTE_LINES = 17;
/** The hairline strength follows the dusk in this many baked steps. */
const HAIR_STEPS = 8;
/** (a key range of its own in the shared atlas) */
const KEY_BASE = -1e9;

/** The chute, inside a thin dark gap outline that parts it from any airframe behind. */
function paintChute(ctx: CanvasRenderingContext2D, lost: boolean) {
  const r = CHUTE_R, hh = CHUTE_H, lines = CHUTE_LINES;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r * 0.9, -lines); ctx.lineTo(0, 0); ctx.lineTo(r * 0.9, -lines); ctx.moveTo(-r * 0.35, -lines - hh * 0.15); ctx.lineTo(0, 0); ctx.lineTo(r * 0.35, -lines - hh * 0.15);
  ctx.strokeStyle = GAP_INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(26,20,20,0.9)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.translate(0, -lines);
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.closePath();
  ctx.strokeStyle = GAP_INK; ctx.lineWidth = 6.4; ctx.stroke();
  if (lost) { ctx.strokeStyle = LOST_RIM; ctx.lineWidth = 4; ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  // dark charcoal with a crimson gore
  ctx.fillStyle = '#2B282C'; ctx.fill();
  ctx.fillStyle = '#B8263A'; ctx.beginPath(); ctx.moveTo(-r * 0.28, 0); ctx.bezierCurveTo(-r * 0.28, -hh * 1.15, r * 0.28, -hh * 1.15, r * 0.28, 0); ctx.closePath(); ctx.fill();
}

/** Ink-outlined, rim-lit spikes. */
function paintSpikes(ctx: CanvasRenderingContext2D, hair: number, rim: string) {
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * (TAU / 8) + 0.2; ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * 16.5, Math.sin(a) * 16.5); }
  ctx.strokeStyle = GAP_INK; ctx.lineWidth = 10.6; ctx.stroke();
  if (hair > 0) { ctx.globalAlpha = hair; ctx.strokeStyle = HAIRLINE; ctx.lineWidth = 8.4; ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.strokeStyle = rim; ctx.lineWidth = 6.6; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.stroke();
  ctx.strokeStyle = '#575160'; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineCap = 'butt';
}

/** The spiked black sphere: rim, hazard band and the lamp. */
function paintBody(ctx: CanvasRenderingContext2D, hair: number, rim: string, lit: boolean) {
  ctx.fillStyle = GAP_INK; ctx.beginPath(); ctx.arc(0, 0, 15.4, 0, TAU); ctx.fill();
  paintSpikes(ctx, hair, rim);
  if (hair > 0) { ctx.globalAlpha = hair; ctx.fillStyle = HAIRLINE; ctx.beginPath(); ctx.arc(0, 0, 13.8, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.beginPath(); ctx.arc(0, 0, 12.6, 0, TAU);
  ctx.fillStyle = rim; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, TAU);
  ctx.fillStyle = '#242228'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.clip();
  ctx.fillStyle = INSIGNIA; ctx.fillRect(-11, 3.2, 22, 3.4);
  ctx.fillStyle = INK; for (let i = -3; i < 3; i++) { ctx.beginPath(); ctx.moveTo(i * 4.4, 6.6); ctx.lineTo(i * 4.4 + 2.2, 6.6); ctx.lineTo(i * 4.4 + 4.4, 3.2); ctx.lineTo(i * 4.4 + 2.2, 3.2); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-1.5, -1.5, 7, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, -2.4, 4.2, 0, TAU); ctx.fill();
  ctx.fillStyle = lit ? '#FFF1F4' : '#9E1830'; ctx.beginPath(); ctx.arc(0, -2.4, 3, 0, TAU); ctx.fill();
}

function chuteSprite(lost: boolean) {
  const key = KEY_BASE - (lost ? 1 : 0);
  const top = CHUTE_LINES + CHUTE_H * 1.3 + 4;
  return atlasSprite(key) ?? bakeAtlasSprite(key, -CHUTE_R - 4, -top, CHUTE_R + 4, 4, x => paintChute(x, lost));
}

function bodySprite(lost: boolean, hairStep: number, lit: boolean) {
  const key = KEY_BASE - 2 - ((hairStep * 2 + (lost ? 1 : 0)) * 2 + (lit ? 1 : 0));
  return atlasSprite(key)
    ?? bakeAtlasSprite(key, -22, -22, 22, 22, x => paintBody(x, lost ? 0 : lerp(HAIR_DAY, HAIR_DUSK, hairStep / HAIR_STEPS), lost ? LOST_RIM : HOSTILE_RIM, lit));
}

export function drawMinesOnTop(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  const lost = frame.lost, hairStep = Math.round(duskAmount(g) * HAIR_STEPS);
  for (const m of g.mines) {
    if (!m.alive) continue;
    const p = pos(m, a);
    const swing = still() ? 0 : Math.sin(clock * 2.1 + m.id) * 0.14;
    const lit = blink(2.6, 0.45, m.id * 0.21);
    drawAtlasSpriteRotated(ctx, chuteSprite(lost), p.x, p.y - 11, swing);
    drawAtlasSpriteRotated(ctx, bodySprite(lost, hairStep, lit), p.x, p.y, swing * 0.5);
    if (lit) drawLampGlow(ctx, p.x, p.y, swing * 0.5);
  }
}

/** The lit lamp's halo (additive, so it is laid live over the baked body). */
function drawLampGlow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(getPuff('rgba(255,50,80,0.95)'), -15, -17.4, 30, 30);
  ctx.restore();
}
