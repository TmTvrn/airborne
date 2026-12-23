// Cargo transports and their break-up.
import { assets } from '../../assets.js';
import { smoothstep } from '../../collision.js';
import type { Transport } from '../../types.js';
import { TAU, clock, getPuff } from '../common.js';
import { drawSplit, drawUnit } from './drawUnit.js';
import { damageLeak, strobe } from './glyphs.js';
import { frame } from './frameFlags.js';
import { INK, pulse, still } from './palette.js';
import type { Src } from './spriteLayers.js';

/** Drawn size of the airframe, and local x / y from fractions of it. */
const size = { w: 168, h: 74 };
const X = (u: number) => (u - 0.5) * size.w, Y = (v: number) => (v - 0.5) * size.h;

export function drawTransport(ctx: CanvasRenderingContext2D, t: Transport, dusk: number) {
  const s = assets.sprites.transport;
  size.w = s?.w ?? 168; size.h = s?.h ?? 74;
  const dying = t.state === 'dying';
  const dropping = t.state === 'dropTell' && !t.cargoReleased;
  if (dropping) drawOpenRamp(ctx);
  if (s && dying) drawBrokenTransport(ctx, t, s, dusk);
  else if (s) drawUnit(ctx, 'transport', s, t.hitFlash, dusk);
  else drawPlaceholderHull(ctx);
  // propellers, at the nacelle fronts
  drawPropeller(ctx, -size.w * 0.2, size.h * 0.05, dying);
  drawPropeller(ctx, -size.w * 0.165, size.h * 0.19, dying);
  if (!dying) {
    strobe(ctx, X(0.935), Y(0.03), t.id * 0.29);
    strobe(ctx, X(0.47), Y(0.93), t.id * 0.29 + 0.5);
    strobe(ctx, X(0.5), Y(0.42), t.id * 0.29 + 0.25);
    if (t.hp < t.maxHp) damageLeak(ctx, X(0.34), Y(0.47), t.id);
  }
  if (dropping && frame.telegraphs) drawDropLights(ctx);
}

function drawOpenRamp(ctx: CanvasRenderingContext2D) {
  const { w, h } = size;
  ctx.fillStyle = '#1E1612'; ctx.beginPath(); ctx.moveTo(w * 0.18, h * 0.18); ctx.lineTo(w * 0.36, h * 0.18); ctx.lineTo(w * 0.32, h * 0.42); ctx.closePath(); ctx.fill();
}

function drawPlaceholderHull(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#B88A55'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 4, 80, 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
}

/** A side-on propeller disc; a wreck's props are stopped, bent stubs. */
function drawPropeller(ctx: CanvasRenderingContext2D, x: number, y: number, bent: boolean) {
  if (bent) {
    ctx.strokeStyle = 'rgba(30,20,16,0.85)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x - 1.5, y); ctx.lineTo(x + 2, y + 5); ctx.stroke();
    return;
  }
  ctx.fillStyle = 'rgba(30,26,24,0.2)'; ctx.beginPath(); ctx.ellipse(x, y, 2.4, 13, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(16,12,10,0.7)'; ctx.lineWidth = 2;
  const k = Math.sin(clock * 50 + x);
  ctx.beginPath(); ctx.moveTo(x, y - 13 * k); ctx.lineTo(x, y + 13 * k); ctx.stroke();
}

/** Amber jump light and chevrons under the open ramp while the cargo is about to leave. */
function drawDropLights(ctx: CanvasRenderingContext2D) {
  const { w, h } = size, k = pulse(24);
  ctx.fillStyle = `rgba(255,197,80,${0.55 + k * 0.45})`; ctx.beginPath(); ctx.arc(w * 0.28, h * 0.2, 3.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,197,80,${0.5 + k * 0.5})`; ctx.lineWidth = 2.4;
  for (let i = 0; i < 2; i++) { const y = h * 0.48 + 4 + i * 7; ctx.beginPath(); ctx.moveTo(w * 0.21, y); ctx.lineTo(w * 0.28, y + 6); ctx.lineTo(w * 0.35, y); ctx.stroke(); }
}

/**
 * A shot-down transport breaks behind the wing: the fuselage and wing keep falling nose-down with fire
 * at the tear, while the tail section (fin and ramp) separates, drops back and tumbles (t = seconds burning).
 */
function drawBrokenTransport(ctx: CanvasRenderingContext2D, tr: Transport, s: Src, dusk: number) {
  const t = tr.burn ?? 0, sep = smoothstep(0, 0.35, t);
  const bx = s.w * 0.15;
  drawSplit(ctx, 'transport', s, bx, sep * (4 + t * 16), sep * (2 + t * t * 26), sep * (0.25 + t * 1.6), tr.hitFlash, dusk);
  if (sep > 0.05) {
    // the tear glows and spits fire
    const fl = still() ? 0.85 : 0.75 + 0.25 * Math.sin(clock * 27 + tr.id);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const fire = getPuff('', true);
    ctx.globalAlpha = 0.9 * sep; ctx.drawImage(fire, bx - 14 * fl, -14 * fl, 28 * fl, 28 * fl);
    ctx.globalAlpha = 0.7 * sep; ctx.drawImage(fire, bx - 8, s.h * 0.12 - 8, 16 * fl, 16 * fl);
    ctx.restore();
  }
}
