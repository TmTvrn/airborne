// The cactus and the contact shadows under everything airborne.
import { assets } from '../../assets.js';
import { clamp, lerp } from '../../collision.js';
import { CACTUS, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import { TAU, bakedSprite, clock, star } from '../common.js';

/** Sunset rim light: stops are at full dusk strength, the dusk level is applied as alpha. */
let rimGradient: CanvasGradient | null = null;

function drawCactusShadow(ctx: CanvasRenderingContext2D, x: number, y: number, dusk: number) {
  const length = 28 + dusk * 22;
  ctx.fillStyle = '#2A160C';
  ctx.globalAlpha = 0.26 + dusk * 0.08;
  ctx.beginPath(); ctx.ellipse(x - length * 0.42, y + 1.5, length * 0.65, 5.2, -0.05, 0, TAU); ctx.fill();
  // Tight contact shadow at the root.
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(34,18,10,0.38)';
  ctx.beginPath(); ctx.ellipse(x, y + 1, 11, 3.2, 0, 0, TAU); ctx.fill();
}

/** Procedural stand-in when the sprite failed to load. */
function drawPlainCactus(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#3F7A3A';
  ctx.strokeStyle = '#1E3A1C'; ctx.lineWidth = 2;
  const limb = (px: number, py: number, w: number, h: number) => { ctx.beginPath(); ctx.roundRect(px, py, w, h, w / 2); ctx.fill(); ctx.stroke(); };
  limb(x - 6, y - 58, 12, 58); limb(x - 22, y - 40, 9, 22); limb(x - 22, y - 24, 18, 8); limb(x + 12, y - 48, 9, 24); limb(x + 4, y - 30, 17, 8);
}

function drawChristmasLights(ctx: CanvasRenderingContext2D, x: number, y: number, height: number) {
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = BULBS[i % BULBS.length]!; ctx.globalAlpha = 0.6 + (0.5 + 0.5 * Math.sin(clock * 4 + i * 1.7)) * 0.4;
    ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.3) * 9, y - 8 - (i / 9) * (height - 14), 2.4, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.fillStyle = '#FFE070'; star(ctx, x, y - height - 4, 6);
}
const BULBS = ['#FF4040', '#FFD040', '#40C0FF', '#FF80FF'];

export function drawCactus(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const s = assets.sprites.cactus;
  const x = CACTUS.x, y = CACTUS.y + 2;
  const height = s ? s.h : 58;
  drawCactusShadow(ctx, x, y, dusk);
  // Pre-baked dusk grade (no per-draw ctx.filter).
  if (s) ctx.drawImage(bakedSprite(s, dusk), x - s.w / 2, y - s.h, s.w, s.h);
  else drawPlainCactus(ctx, x, y);
  if (dusk > 0.05) {
    if (!rimGradient) {
      rimGradient = ctx.createLinearGradient(x - 14, y - height, x + 16, y);
      rimGradient.addColorStop(0, 'rgba(255,165,85,0.22)');
      rimGradient.addColorStop(0.5, 'rgba(255,115,90,0.12)');
      rimGradient.addColorStop(1, 'rgba(255,115,90,0)');
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = dusk;
    ctx.fillStyle = rimGradient;
    ctx.beginPath(); ctx.ellipse(x + 2, y - height * 0.52, 13, height * 0.44, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (g.christmas) drawChristmasLights(ctx, x, y, height);
}

/** A soft oval on the ground under something airborne: tighter and darker the lower it is. */
function contactShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const gy = groundAt(x), h = gy - y;
  if (h < 0) return;
  const k = clamp(1 - h / 420, 0.15, 1);
  ctx.globalAlpha = k; ctx.beginPath(); ctx.ellipse(x - h * 0.12, gy + 1, w * (0.6 + 0.4 * k), 2.5 + 2 * k, 0, 0, TAU); ctx.fill();
}

export function drawShadows(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  ctx.fillStyle = 'rgba(40,20,10,0.22)';
  for (const c of g.aircraft) if (c.kind !== 'jet' || c.state !== 'warning') contactShadow(ctx, lerp(c.px, c.x, a), lerp(c.py, c.y, a), c.kind === 'transport' ? 70 : 34);
  for (const t of g.troopers) if (t.state === 'parachute' || t.state === 'hardFall' || t.state === 'falling') contactShadow(ctx, lerp(t.px, t.x, a), lerp(t.py, t.y, a), 8);
  for (const m of g.mines) if (m.alive) contactShadow(ctx, lerp(m.px, m.x, a), lerp(m.py, m.y, a), 12);
  for (const t of g.tanks) if (t.state === 'descending' || t.state === 'hardFall') contactShadow(ctx, lerp(t.px, t.x, a), lerp(t.py, t.y, a), 24);
  ctx.globalAlpha = 1;
}
