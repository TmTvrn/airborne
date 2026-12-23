// Cargo transports and their break-up.
import { assets } from '../../assets.js';
import { smoothstep } from '../../collision.js';
import type { Aircraft } from '../../types.js';
import { TAU, clock, getPuff } from '../common.js';
import { drawSplit, drawUnit } from './drawUnit.js';
import { damageLeak, strobe } from './glyphs.js';
import { frame } from './hud.js';
import { INK, pulse, still } from './palette.js';
import type { Src } from './spriteLayers.js';

export function drawTransport(ctx: CanvasRenderingContext2D, t: Aircraft & { kind: 'transport' }, dusk: number) {
  const s = assets.sprites.transport;
  const w = s?.w ?? 168, hh = s?.h ?? 74;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * hh;
  const dying = t.state === 'dying';
  if (t.state === 'dropTell' && !t.cargoReleased) {
    // open rear ramp
    ctx.fillStyle = '#1E1612'; ctx.beginPath(); ctx.moveTo(w * 0.18, hh * 0.18); ctx.lineTo(w * 0.36, hh * 0.18); ctx.lineTo(w * 0.32, hh * 0.42); ctx.closePath(); ctx.fill();
  }
  if (s && dying) drawBrokenTransport(ctx, t, s, dusk);
  else if (s) drawUnit(ctx, 'transport', s, 'hostile', t.hitFlash, dusk);
  else { ctx.fillStyle = '#B88A55'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 4, 80, 14, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  // propellers (side-on discs at the nacelle fronts); a wreck's props are stopped, bent stubs
  for (const [px, py] of [[-w * 0.2, hh * 0.05], [-w * 0.165, hh * 0.19]] as const) {
    if (dying) {
      ctx.strokeStyle = 'rgba(30,20,16,0.85)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(px, py - 6); ctx.lineTo(px - 1.5, py); ctx.lineTo(px + 2, py + 5); ctx.stroke();
      continue;
    }
    ctx.fillStyle = 'rgba(30,26,24,0.2)'; ctx.beginPath(); ctx.ellipse(px, py, 2.4, 13, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(16,12,10,0.7)'; ctx.lineWidth = 2; const k = Math.sin(clock * 50 + px);
    ctx.beginPath(); ctx.moveTo(px, py - 13 * k); ctx.lineTo(px, py + 13 * k); ctx.stroke();
  }
  if (!dying) {
    strobe(ctx, X(0.935), Y(0.03), t.id * 0.29);
    strobe(ctx, X(0.47), Y(0.93), t.id * 0.29 + 0.5);
    strobe(ctx, X(0.5), Y(0.42), t.id * 0.29 + 0.25);
    if (t.hp < t.maxHp) damageLeak(ctx, X(0.34), Y(0.47), t.id);
  }
  if (t.state === 'dropTell' && !t.cargoReleased && frame.telegraphs) {
    const k = pulse(24);
    ctx.fillStyle = `rgba(255,197,80,${0.55 + k * 0.45})`; ctx.beginPath(); ctx.arc(w * 0.28, hh * 0.2, 3.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,197,80,${0.5 + k * 0.5})`; ctx.lineWidth = 2.4;
    for (let i = 0; i < 2; i++) { const yy = hh * 0.48 + 4 + i * 7; ctx.beginPath(); ctx.moveTo(w * 0.21, yy); ctx.lineTo(w * 0.28, yy + 6); ctx.lineTo(w * 0.35, yy); ctx.stroke(); }
  }
}

/**
 * A shot-down transport breaks behind the wing: the fuselage and wing keep falling nose-down with fire
 * at the tear, while the tail section (fin and ramp) separates, drops back and tumbles (t = seconds burning).
 */
function drawBrokenTransport(ctx: CanvasRenderingContext2D, tr: Aircraft & { kind: 'transport' }, s: Src, dusk: number) {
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
