// The friendly relief strike wing and its rockets.
import { clamp } from '../../collision.js';
import { COLORS } from '../../config.js';
import type { Game } from '../../game.js';
import type { FriendlyJet, ReliefRocket } from '../../types.js';
import { clock, getPuff, pos } from '../common.js';
import { FJET_H, FJET_W, type StrikeJetSprites, fjetCode, strikeJetSprites } from './airframeArt.js';
import { PAD, SS } from './spriteLayers.js';
import { flameCone, strobe } from './glyphs.js';
import { alphaRamp, still } from './palette.js';

/** Nozzle position in the local (nose-left) airframe. */
const NOZZLE_X = 43.5, NOZZLE_Y = 0.9;
const contrailColor = alphaRamp('214,250,255', 0.42);
const smokeColor = alphaRamp('180,152,130', 0.55);
const flameColor = alphaRamp('255,122,40', 0.88);
const coreColor = alphaRamp('255,245,192', 0.92);

export function drawFriendlies(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  // (the index, dead jets included, seeds each jet's variation so it never changes mid-run)
  for (let i = 0; i < g.friendlies.length; i++) {
    const jet = g.friendlies[i]!;
    if (jet.alive) drawStrikeJet(ctx, jet, i, a, dusk);
  }
  for (const r of g.rockets) drawReliefRocket(ctx, r, a);
}

function drawStrikeJet(ctx: CanvasRenderingContext2D, f: FriendlyJet, i: number, a: number, dusk: number) {
  const p = pos(f, a);
  const sprites = strikeJetSprites(fjetCode(f.id));
  // The sim's bank (+ = nose up) already steers vy, so the climb angle carries it; only the
  // index-derived fallback bank is added on top. The sim's per-jet scale wins when present.
  const bank = clamp(f.bank ?? ((i * 3 + 2) % 5 - 2) * 0.1, -0.35, 0.35);
  const sway = still() ? 0 : Math.sin(clock * 1.7 + i * 2.1) * 0.03;
  const climb = clamp(Math.atan2(f.vy, Math.max(40, Math.abs(f.vx))), -0.3, 0.3);
  const rot = climb + (f.bank === undefined ? bank * 0.5 : 0) + sway, roll = 1 - Math.min(0.3, Math.abs(bank) * 0.9);
  const size = f.scale === undefined ? 0.94 + ((i * 2 + 1) % 4) * 0.04 : clamp(f.scale, 0.85, 1.25);
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const nozzleX = p.x - (cr * NOZZLE_X + sr * NOZZLE_Y * roll) * size;
  const nozzleY = p.y + (-sr * NOZZLE_X + cr * NOZZLE_Y * roll) * size;
  drawContrail(ctx, nozzleX, nozzleY, cr, sr, i);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(rot);
  ctx.scale(-size, roll * size);
  // cyan afterburner (friendly language) with hot white core
  const fl = still() ? 1 : 0.85 + 0.15 * Math.sin(clock * 70 + f.id);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(getPuff('rgba(90,226,246,0.7)'), NOZZLE_X - 4, NOZZLE_Y - 9, 26, 18);
  ctx.restore();
  flameCone(ctx, NOZZLE_X - 1, NOZZLE_Y, 34 * fl, 5, 'rgba(70,206,236,0.9)', '#BFF7FF', '#FFFFFF');
  if (sprites) blitStrikeJet(ctx, sprites, dusk * 0.5);
  strobe(ctx, 32, -16, f.id * 0.3, '#7FE3F0', 'rgba(120,236,250,0.95)');
  strobe(ctx, 24, 12, f.id * 0.3 + 0.5, '#7DF0C8', 'rgba(125,240,200,0.95)');
  ctx.restore();
}

function blitStrikeJet(ctx: CanvasRenderingContext2D, sprites: StrikeJetSprites, dusk: number) {
  const x = -(FJET_W / 2 + PAD), y = -(FJET_H / 2 + PAD), w = sprites.day.width / SS, h = sprites.day.height / SS;
  ctx.drawImage(sprites.day, x, y, w, h);
  if (dusk <= 0.05) return;
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * dusk; ctx.drawImage(sprites.dusk, x, y, w, h);
  ctx.globalAlpha = alpha;
}

/** Tapered vapour contrail behind the nozzle: each jet's own length and lazy wobble. (cr, sr) is its heading. */
function drawContrail(ctx: CanvasRenderingContext2D, x: number, y: number, cr: number, sr: number, i: number) {
  const lenK = 0.7 + ((i * 7 + 3) % 5) * 0.14, segs = Math.round(4 + lenK * 2.5), seg = 30 * lenK;
  ctx.save(); ctx.lineCap = 'butt';
  let px = x - cr * 12, py = y - sr * 12;
  for (let k = 0; k < segs; k++) {
    const d = (k + 1) * seg, q = 1 - k / segs;
    const wob = still() ? 0 : Math.sin(clock * 2.2 + i * 1.7 + k * 0.8) * k * 0.9;
    const qx = x - cr * (12 + d) - sr * wob, qy = y - sr * (12 + d) + cr * wob;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy);
    ctx.strokeStyle = contrailColor(segs - k, segs); ctx.lineWidth = 1 + 3.6 * q + k * 0.25; ctx.stroke();
    px = qx; py = qy;
  }
  ctx.restore();
}

/** Thick smoky-orange exhaust plume, readable over bright sky and dusk. */
function drawRocketTrail(ctx: CanvasRenderingContext2D, trail: ReliefRocket['trail']) {
  const n = trail.length;
  if (n <= 1) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < n; i++) {
    const p0 = trail[i - 1]!, p1 = trail[i]!;
    ctx.strokeStyle = smokeColor(i, n);
    ctx.lineWidth = 2.5 + (i / n) * 5.5;
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i < n; i++) {
    const p0 = trail[i - 1]!, p1 = trail[i]!, k = i / n;
    ctx.strokeStyle = flameColor(i, n);
    ctx.lineWidth = 1.6 + k * 4.2;
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    ctx.strokeStyle = coreColor(i, n);
    ctx.lineWidth = 0.8 + k * 1.8;
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  ctx.restore();
}

function drawReliefRocket(ctx: CanvasRenderingContext2D, r: ReliefRocket, a: number) {
  const p = pos(r, a);
  drawRocketTrail(ctx, r.trail);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(r.vy, r.vx));
  ctx.globalCompositeOperation = 'lighter';
  const flame = 12 + Math.sin(clock * 85 + r.id) * 3.5;
  ctx.fillStyle = '#FF7A28';
  ctx.beginPath(); ctx.moveTo(-7, -3.6); ctx.lineTo(-7 - flame, 0); ctx.lineTo(-7, 3.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFF5C0';
  ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-7 - flame * 0.65, 0); ctx.lineTo(-7, 2); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // swept tail fins
  ctx.fillStyle = '#1E252C';
  ctx.beginPath();
  ctx.moveTo(-8, -2.5); ctx.lineTo(-11, -6.2); ctx.lineTo(-4, -2.5);
  ctx.moveTo(-8, 2.5); ctx.lineTo(-11, 6.2); ctx.lineTo(-4, 2.5);
  ctx.fill();
  // dark steel body, friendly relief stripe, pale nose
  ctx.fillStyle = '#2B353E'; ctx.strokeStyle = '#14191E'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(-8, -2.6, 15, 5.2, 2.2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.relief; ctx.fillRect(-2, -2.2, 3.5, 4.4);
  ctx.fillStyle = '#E8F2F6';
  ctx.beginPath(); ctx.moveTo(7, -2.5); ctx.lineTo(12, 0); ctx.lineTo(7, 2.5); ctx.closePath(); ctx.fill();
  ctx.restore();
}
