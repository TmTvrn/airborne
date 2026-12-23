// Hostile jets.
import { assets } from '../../assets.js';
import type { Aircraft } from '../../types.js';
import { TAU, clock, getPuff } from '../common.js';
import { JET_STRETCH_X, JET_STRETCH_Y } from './airGeometry.js';
import { drawUnit } from './drawUnit.js';
import { damageLeak, flameCone, strobe } from './glyphs.js';
import { DANGER, INK, blink, still } from './palette.js';
import { type Src, cachedSrc, procSrc } from './spriteLayers.js';
import { strength } from './telegraph/ranking.js';

/** The jet sprite re-drawn longer and slimmer once (outline and rim are then built on the new shape). */
function jetSrc(): Src | null {
  const s = assets.sprites.jet;
  if (!s) return null;
  const w = s.w * JET_STRETCH_X, h = s.h * JET_STRETCH_Y;
  return cachedSrc('jetlong') ?? procSrc('jetlong', w, h, x => x.drawImage(s.img, -w / 2, -h / 2, w, h));
}

export function drawJet(ctx: CanvasRenderingContext2D, j: Aircraft & { kind: 'jet' }, dusk: number) {
  const s = jetSrc(), w = s?.w ?? 82 * JET_STRETCH_X, h = s?.h ?? 30 * JET_STRETCH_Y;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * h;
  const dying = j.state === 'dying';
  if (!dying) {
    // afterburner: glow + crisp layered cone at the nozzle
    const fl = still() ? 1 : 0.85 + 0.15 * Math.sin(clock * 60 + j.id);
    const nx = X(0.965), ny = Y(0.67);
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getPuff('rgba(255,140,60,0.7)'), nx - 10, ny - 13, 34, 26);
    ctx.globalCompositeOperation = prev;
    flameCone(ctx, nx - 2, ny, 30 * fl, 4.8, 'rgba(255,96,40,0.9)', '#FFB347', '#FFF6D8');
  }
  if (s) drawUnit(ctx, 'jet', s, j.hitFlash, dusk);
  else { ctx.fillStyle = '#B88A55'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(30, -8); ctx.lineTo(30, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (dying) {
    // fire glowing through the torn spine of the burnt-out airframe
    const fl = still() ? 0.85 : 0.7 + 0.3 * Math.sin(clock * 33 + j.id);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
    ctx.drawImage(getPuff('', true), X(0.55) - 9 * fl, Y(0.45) - 9 * fl, 18 * fl, 18 * fl);
    ctx.restore();
  }
  if (dying) return;
  strobe(ctx, X(0.955), Y(0.05), j.id * 0.41);
  strobe(ctx, X(0.58), Y(0.86), j.id * 0.41 + 0.5);
  if (j.hp < j.maxHp) damageLeak(ctx, X(0.62), Y(0.5), j.id);
  const sj = strength(j.id);
  if (j.lockStarted && !j.fired && sj >= 0) {
    // seeker head lit under the nose (the lock line itself is drawn with the telegraphs)
    const on = blink(14, 0.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.45 + 0.55 * Math.min(1, sj * 1.6);
    ctx.drawImage(getPuff('rgba(255,50,80,0.95)'), X(0.34) - 11, Y(0.84) - 11, 22, 22);
    ctx.restore();
    ctx.fillStyle = on ? '#FFF2F4' : DANGER; ctx.beginPath(); ctx.arc(X(0.34), Y(0.84), 3.2, 0, TAU); ctx.fill();
  }
}
