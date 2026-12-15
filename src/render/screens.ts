// Full-screen overlays drawn over the live battlefield: title/attract and pause.
import { H, RIBBONS, W } from '../config.js';
import type { Game } from '../game.js';
import { drawRibbonBar } from './common.js';

export function roundedRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr);
  c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr);
  c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
}

export function drawTitle(ctx: CanvasRenderingContext2D, game: Game) {
  ctx.save();
  // Atmospheric vignette scrim so the painted ridge remains visible behind crisp typography.
  const scrim = ctx.createRadialGradient(W / 2, H / 2 - 20, 80, W / 2, H / 2, W * 0.65);
  scrim.addColorStop(0, 'rgba(18,10,7,0.52)');
  scrim.addColorStop(1, 'rgba(12,7,5,0.68)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Tactical desert-gold subtitle badge with flanking stencil horizontal rules
  const badgeY = H / 2 - 102;
  const badgeW = 216, badgeH = 24;
  ctx.strokeStyle = 'rgba(228,184,102,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - badgeW / 2 - 64, badgeY);
  ctx.lineTo(W / 2 - badgeW / 2 - 10, badgeY);
  ctx.moveTo(W / 2 + badgeW / 2 + 10, badgeY);
  ctx.lineTo(W / 2 + badgeW / 2 + 64, badgeY);
  ctx.stroke();
  ctx.fillStyle = '#E4B866';
  ctx.fillRect(W / 2 - badgeW / 2 - 66, badgeY - 2, 4, 4);
  ctx.fillRect(W / 2 + badgeW / 2 + 62, badgeY - 2, 4, 4);

  roundedRect(ctx, W / 2 - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 4);
  ctx.fillStyle = 'rgba(24,15,10,0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(228,184,102,0.75)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.font = '800 11.5px "Arial Narrow", system-ui';
  ctx.fillStyle = '#F2C97D';
  ctx.fillText('6-MINUTE RIDGE DEFENSE', W / 2, badgeY + 0.5);

  // Bespoke military/arcade display title with crisp double-bevel drop shadow
  const titleY = H / 2 - 44;
  ctx.font = '900 74px "Impact", "Arial Narrow", "Haettenschweiler", system-ui';
  ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(10,5,3,0.82)';
  ctx.fillText('AIRBORNE!', W / 2 + 4, titleY + 6);
  ctx.lineWidth = 11;
  ctx.strokeStyle = 'rgba(20,11,7,0.92)';
  ctx.strokeText('AIRBORNE!', W / 2, titleY);
  ctx.fillStyle = '#B88440';
  ctx.fillText('AIRBORNE!', W / 2, titleY + 2.5);
  const titleGrad = ctx.createLinearGradient(0, titleY - 36, 0, titleY + 30);
  titleGrad.addColorStop(0, '#FFFDF7');
  titleGrad.addColorStop(0.58, '#FFF4E0');
  titleGrad.addColorStop(1, '#E2C79B');
  ctx.fillStyle = titleGrad;
  ctx.fillText('AIRBORNE!', W / 2, titleY);

  // Subtle stencil horizontal accent rule beneath title
  const ruleY = H / 2 + 4;
  const ruleGrad = ctx.createLinearGradient(W / 2 - 175, ruleY, W / 2 + 175, ruleY);
  ruleGrad.addColorStop(0, 'rgba(228,184,102,0)');
  ruleGrad.addColorStop(0.22, 'rgba(228,184,102,0.58)');
  ruleGrad.addColorStop(0.5, 'rgba(255,247,234,0.85)');
  ruleGrad.addColorStop(0.78, 'rgba(228,184,102,0.58)');
  ruleGrad.addColorStop(1, 'rgba(228,184,102,0)');
  ctx.strokeStyle = ruleGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 175, ruleY);
  ctx.lineTo(W / 2 + 175, ruleY);
  ctx.stroke();

  // Tagline
  ctx.font = '600 15.5px system-ui';
  ctx.fillStyle = 'rgba(12,7,5,0.7)';
  ctx.fillText('Hold the ridge for six minutes until relief arrives.', W / 2 + 1, H / 2 + 26);
  ctx.fillStyle = '#EFE0CA';
  ctx.fillText('Hold the ridge for six minutes until relief arrives.', W / 2, H / 2 + 25);

  // High-contrast tactical pill CTA button
  const btnW = 258, btnH = 42, btnX = W / 2 - btnW / 2, btnY = H / 2 + 52;
  const pulse = 0.72 + 0.28 * Math.sin(performance.now() / 320);
  roundedRect(ctx, btnX, btnY, btnW, btnH, btnH / 2);
  ctx.fillStyle = 'rgba(22,14,10,0.82)';
  ctx.fill();

  ctx.save();
  ctx.shadowColor = 'rgba(127,227,240,0.58)';
  ctx.shadowBlur = 14 * pulse;
  ctx.strokeStyle = '#7FE3F0';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Subtle inner top specular hairline
  roundedRect(ctx, btnX + 2, btnY + 2, btnW - 4, btnH - 4, (btnH - 4) / 2);
  ctx.strokeStyle = 'rgba(255,247,234,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = '800 14px system-ui';
  ctx.fillStyle = '#FFF7EA';
  ctx.fillText('CLICK TO MAN THE GUN', W / 2, btnY + btnH / 2 + 0.5);

  const unlocked = RIBBONS.filter(r => game.unlockedRibbons.has(r.id));
  if (unlocked.length > 0) {
    const pw = 16, ph = 5, gap = 6, total = unlocked.length * pw + (unlocked.length - 1) * gap;
    let x = W / 2 - total / 2;
    ctx.globalAlpha = 0.85;
    for (const r of unlocked) { drawRibbonBar(ctx, x, H - 26, pw, ph, r.stripes); x += pw + gap; }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawPaused(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,10,7,0.58)';
  ctx.fillRect(0, 0, W, H);

  const pw = 304, ph = 136, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
  roundedRect(ctx, px, py, pw, ph, 10);
  ctx.fillStyle = 'rgba(22,14,10,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(228,184,102,0.68)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Subtle top stencil accent line inside frame
  ctx.strokeStyle = 'rgba(228,184,102,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + 28, py + 20);
  ctx.lineTo(px + pw - 28, py + 20);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 34px "Impact", "Arial Narrow", "Haettenschweiler", system-ui';
  ctx.fillStyle = 'rgba(10,5,3,0.85)';
  ctx.fillText('PAUSED', W / 2 + 2, py + 48);
  ctx.fillStyle = '#FFF7EA';
  ctx.fillText('PAUSED', W / 2, py + 46);

  // High-contrast tactical resume CTA pill
  const bw = 188, bh = 34, bx = W / 2 - bw / 2, by = py + 82;
  roundedRect(ctx, bx, by, bw, bh, bh / 2);
  ctx.fillStyle = 'rgba(22,14,10,0.88)';
  ctx.fill();
  ctx.save();
  ctx.shadowColor = 'rgba(127,227,240,0.48)';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = '#7FE3F0';
  ctx.lineWidth = 1.75;
  ctx.stroke();
  ctx.restore();

  ctx.font = '800 12.5px system-ui';
  ctx.fillStyle = '#FFF7EA';
  ctx.fillText('CLICK TO RESUME', W / 2, by + bh / 2 + 0.5);
  ctx.restore();
}
