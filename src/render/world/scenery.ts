// The cactus and the contact shadows under everything airborne.
import { assets } from '../../assets.js';
import { clamp } from '../../collision.js';
import { CACTUS, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import { bakedSprite, clock, pos, star } from '../common.js';
import { TAU } from '../hud/theme.js';

export function drawCactus(ctx: CanvasRenderingContext2D, g: Game, dusk: number) {
  const s = assets.sprites.cactus;
  const x = CACTUS.x, y = CACTUS.y + 2;
  const ch = s ? s.h : 58;

  // Grounded soft directional cast shadow stretching across the desert sand
  ctx.save();
  const shadowLen = 28 + dusk * 22;
  ctx.fillStyle = `rgba(42,22,12,${0.26 + dusk * 0.08})`;
  ctx.beginPath();
  ctx.ellipse(x - shadowLen * 0.42, y + 1.5, shadowLen * 0.65, 5.2, -0.05, 0, TAU);
  ctx.fill();
  // Tight root ambient occlusion contact shadow
  ctx.fillStyle = 'rgba(34,18,10,0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 11, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  if (s) {
    // Pre-baked dusk grade (no per-draw ctx.filter).
    ctx.drawImage(bakedSprite(s, dusk), x - s.w / 2, y - s.h, s.w, s.h);
  } else {
    ctx.save();
    ctx.fillStyle = dusk > 0.35 ? '#486836' : '#3F7A3A';
    ctx.strokeStyle = '#1E3A1C'; ctx.lineWidth = 2;
    const part = (px: number, py: number, w: number, h: number) => { ctx.beginPath(); ctx.roundRect(px, py, w, h, w / 2); ctx.fill(); ctx.stroke(); };
    part(x - 6, y - 58, 12, 58); part(x - 22, y - 40, 9, 22); part(x - 22, y - 24, 18, 8); part(x + 12, y - 48, 9, 24); part(x + 4, y - 30, 17, 8);
    ctx.restore();
  }

  // Subtle warm sunset rim highlight when dusk sets in
  if (dusk > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rimGrad = ctx.createLinearGradient(x - 14, y - ch, x + 16, y);
    rimGrad.addColorStop(0, `rgba(255,165,85,${0.22 * dusk})`);
    rimGrad.addColorStop(0.5, `rgba(255,115,90,${0.12 * dusk})`);
    rimGrad.addColorStop(1, 'rgba(255,115,90,0)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath(); ctx.ellipse(x + 2, y - ch * 0.52, 13, ch * 0.44, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  if (g.christmas) {
    const h = ch, cols = ['#FF4040', '#FFD040', '#40C0FF', '#FF80FF'];
    for (let i = 0; i < 9; i++) {
      const tw = 0.5 + 0.5 * Math.sin(clock * 4 + i * 1.7);
      ctx.fillStyle = cols[i % 4]!; ctx.globalAlpha = 0.6 + tw * 0.4;
      ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.3) * 9, y - 8 - (i / 9) * (h - 14), 2.4, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = '#FFE070'; star(ctx, x, y - h - 4, 6);
  }
}

export function drawShadows(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  ctx.fillStyle = 'rgba(40,20,10,0.22)';
  const shadow = (x: number, y: number, w: number) => {
    const gy = groundAt(x), h = gy - y; if (h < 0) return;
    const k = clamp(1 - h / 420, 0.15, 1);
    ctx.globalAlpha = k; ctx.beginPath(); ctx.ellipse(x - h * 0.12, gy + 1, w * (0.6 + 0.4 * k), 2.5 + 2 * k, 0, 0, TAU); ctx.fill();
  };
  for (const c of g.aircraft) { if (c.kind === 'jet' && c.state === 'warning') continue; const p = pos(c, a); shadow(p.x, p.y, c.kind === 'transport' ? 70 : 34); }
  for (const t of g.troopers) if (t.state === 'parachute' || t.state === 'hardFall' || t.state === 'falling') { const p = pos(t, a); shadow(p.x, p.y, 8); }
  for (const m of g.mines) if (m.alive) { const p = pos(m, a); shadow(p.x, p.y, 12); }
  for (const t of g.tanks) if (t.state === 'descending' || t.state === 'hardFall') { const p = pos(t, a); shadow(p.x, p.y, 24); }
  ctx.globalAlpha = 1;
}
