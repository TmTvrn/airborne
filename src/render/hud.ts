// Screen-space HUD: panels, weapon chips, captions, footer hints, victory/defeat status.
import { COLORS, H, MISSION_SECONDS, PHASES, RIBBONS, W, WEAPONS } from '../config.js';
import { clamp } from '../collision.js';
import type { Game } from '../game.js';
import { clock, FONT_DISPLAY, drawRibbonBar } from './common.js';

export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, accent = 'rgba(255,212,138,0.55)') {
  ctx.save();
  ctx.fillStyle = 'rgba(24,15,12,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,215,0.2)'; ctx.lineWidth = 1; ctx.stroke();
  // Tactical corner brackets
  const b = 7;
  ctx.strokeStyle = accent; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 1, y + b); ctx.lineTo(x + 1, y + 1); ctx.lineTo(x + b, y + 1);
  ctx.moveTo(x + w - b, y + 1); ctx.lineTo(x + w - 1, y + 1); ctx.lineTo(x + w - 1, y + b);
  ctx.moveTo(x + 1, y + h - b); ctx.lineTo(x + 1, y + h - 1); ctx.lineTo(x + b, y + h - 1);
  ctx.moveTo(x + w - b, y + h - 1); ctx.lineTo(x + w - 1, y + h - 1); ctx.lineTo(x + w - 1, y + h - b);
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.textBaseline = 'middle';
  // Relief clock
  panel(ctx, 14, 12, 198, 42);
  const remain = Math.max(0, Math.ceil(MISSION_SECONDS - g.elapsed)), mm = Math.floor(remain / 60), ss = remain % 60;
  ctx.fillStyle = COLORS.textMuted; ctx.font = `700 10px ${FONT_DISPLAY}`; ctx.textAlign = 'left'; ctx.fillText('RELIEF IN', 26, 23);
  ctx.fillStyle = remain <= 30 && g.status === 'active' ? COLORS.relief : COLORS.text; ctx.font = `700 22px ${FONT_DISPLAY}`;
  ctx.fillText(`${mm}:${String(ss).padStart(2, '0')}`, 26, 41);
  // phase progress ticks
  for (let i = 0; i < PHASES.length; i++) {
    const s = PHASES[i]!.start, e = PHASES[i + 1]?.start ?? MISSION_SECONDS, k = clamp((g.elapsed - s) / (e - s), 0, 1);
    const x = 104 + i * 20;
    ctx.fillStyle = 'rgba(255,240,220,0.2)'; ctx.fillRect(x, 38, 17, 4.5);
    ctx.fillStyle = k >= 1 ? COLORS.relief : COLORS.warning; ctx.fillRect(x, 38, 17 * k, 4.5);
  }
  ctx.fillStyle = COLORS.text; ctx.font = `700 11px ${FONT_DISPLAY}`; ctx.fillText(PHASES[Math.max(0, g.phaseIndex)]!.name.toUpperCase(), 104, 24);

  // Weapons
  const cx = W / 2; panel(ctx, cx - 150, 12, 300, 42);
  weaponChip(ctx, cx - 142, 19, 'AA GUN', g.weapon === 'aa', g.aaHeat, WEAPONS.aa.warn, COLORS.friendly, g.weapon !== 'aa' ? g.ventFlash : 0);
  weaponChip(ctx, cx + 4, 19, 'MORTAR', g.weapon === 'mortar', g.mortarHeat, WEAPONS.mortar.warn, COLORS.mortar, g.weapon !== 'mortar' ? g.ventFlash : 0);

  // Integrity
  panel(ctx, W - 152, 12, 138, 42, g.integrity === 1 ? 'rgba(255,61,110,0.85)' : 'rgba(255,212,138,0.55)');
  ctx.fillStyle = COLORS.textMuted; ctx.font = `700 10px ${FONT_DISPLAY}`; ctx.textAlign = 'left'; ctx.fillText('POSITION', W - 140, 23);
  for (let i = 0; i < 3; i++) {
    const x = W - 140 + i * 38, on = i < g.integrity;
    ctx.fillStyle = on ? '#E2BD7E' : 'rgba(255,61,110,0.25)';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2 - r; c++) { ctx.beginPath(); ctx.roundRect(x + c * 14 + r * 7, 43 - r * 7, 13, 6.5, 3); ctx.fill(); }
    if (!on) { ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 2, 35); ctx.lineTo(x + 26, 47); ctx.stroke(); }
  }
}

export function weaponChip(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, active: boolean, heat: { value: number; overheated: boolean }, warn: number, color: string, ventFlash = 0) {
  ctx.globalAlpha = active ? 1 : Math.max(0.45, ventFlash);
  if (active) { ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.roundRect(x, y, 138, 28, 5); ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.stroke(); }
  else if (ventFlash > 0.02) {
    ctx.fillStyle = `rgba(255,255,255,${ventFlash * 0.22})`; ctx.beginPath(); ctx.roundRect(x, y, 138, 28, 5); ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${ventFlash * 0.9})`; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = active ? color : COLORS.textMuted; ctx.font = `700 12px ${FONT_DISPLAY}`; ctx.textAlign = 'left'; ctx.fillText(label, x + 8, y + 10);
  const bw = 122, bx = x + 8, by = y + 18;
  ctx.fillStyle = 'rgba(255,240,220,0.18)'; ctx.fillRect(bx, by, bw, 5.5);
  let c: string = color; if (heat.value > warn) c = COLORS.warning; if (heat.value > 0.85) c = COLORS.heatWarm; if (heat.value > 0.95) c = COLORS.heatHot;
  ctx.fillStyle = c; ctx.fillRect(bx, by, bw * clamp(heat.value, 0, 1), 5.5);
  if (heat.overheated) { ctx.fillStyle = Math.sin(clock * 18) > 0 ? COLORS.heatHot : COLORS.text; ctx.font = `700 11px ${FONT_DISPLAY}`; ctx.textAlign = 'right'; ctx.fillText('VENTING', x + 130, y + 10); }
  ctx.globalAlpha = 1;
}

export function drawCaption(ctx: CanvasRenderingContext2D, g: Game) {
  if (!g.caption) return;
  const a = clamp(g.captionTimer / 0.3, 0, 1);
  // During relief climax, position banner in the lower-third so it never obscures the incoming F-16 formation
  const isRelief = g.status === 'relief';
  const y = isRelief ? H - 108 : 92;
  const subY = isRelief ? H - 80 : 118;
  ctx.save();
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 30px ${FONT_DISPLAY}`; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,10,8,0.78)'; ctx.strokeText(g.caption, W / 2, y);
  ctx.fillStyle = isRelief ? COLORS.warning : COLORS.text; ctx.fillText(g.caption, W / 2, y);
  if (g.captionSub) { ctx.font = '700 14px system-ui'; ctx.lineWidth = 4.5; ctx.strokeText(g.captionSub, W / 2, subY); ctx.fillStyle = COLORS.text; ctx.fillText(g.captionSub, W / 2, subY); }
  ctx.restore();
}

export function drawFooter(ctx: CanvasRenderingContext2D, g: Game) {
  const all = g.hintAimed && g.hintFired && g.hintSwitched;
  const show = g.status === 'active' && g.hintElapsed < 14 && (g.hintElapsed < 6 || !all || g.hintReplay);
  if (!show) return;
  const a = clamp((14 - g.hintElapsed) / 1, 0, 1);
  ctx.globalAlpha = a;
  ctx.textBaseline = 'middle'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'left';
  const items: Array<[string, string, boolean]> = [['MOUSE', 'aim', g.hintAimed], ['CLICK / HOLD', 'fire', g.hintFired], ['SPACE / RIGHT-CLICK', 'switch gun ↔ mortar', g.hintSwitched], ['M', 'mute', false], ['H', 'help', false]];
  const gap = 22, widths = items.map(([k, v]) => ctx.measureText(k).width + 6 + ctx.measureText(v).width);
  const total = widths.reduce((s, w) => s + w, 0) + gap * (items.length - 1);
  panel(ctx, W / 2 - total / 2 - 16, H - 44, total + 32, 30);
  let x = W / 2 - total / 2;
  items.forEach(([k, v, done], i) => {
    ctx.fillStyle = done ? COLORS.relief : COLORS.warning; ctx.fillText(k, x, H - 29);
    const kw = ctx.measureText(k).width; ctx.fillStyle = done ? COLORS.relief : COLORS.text; ctx.font = '500 12px system-ui'; ctx.fillText(v, x + kw + 6, H - 29); ctx.font = '700 12px system-ui';
    x += widths[i]! + gap;
  });
  ctx.globalAlpha = 1;
}

export function drawCtaPill(ctx: CanvasRenderingContext2D, label: string, cx: number, cy: number, borderCol: string, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 15px ${FONT_DISPLAY}`;
  const tw = ctx.measureText(label).width;
  const pw = Math.max(220, tw + 48), ph = 36;
  ctx.fillStyle = '#1E1410';
  ctx.beginPath(); ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, ph / 2); ctx.fill();
  ctx.strokeStyle = borderCol; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#FFF7EA'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 0.5);
  ctx.restore();
}

export function drawStatus(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status === 'relief' && g.reliefPhase >= 2) {
    const k = clamp((g.statusTimer - g.reliefBannerAt) / 0.6, 0, 1);
    ctx.fillStyle = `rgba(12,24,24,${0.38 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = k;
    const earned = RIBBONS.filter(r => g.earnedRibbons.includes(r.id));
    const panelW = Math.max(460, earned.length * 98 + 80);
    const panelH = earned.length > 0 ? 234 : 184;
    const panelY = H / 2 - panelH / 2;
    panel(ctx, W / 2 - panelW / 2, panelY, panelW, panelH, COLORS.relief);

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const titleY = panelY + 48;
    ctx.font = `700 54px ${FONT_DISPLAY}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(10,18,18,0.82)'; ctx.strokeText('RELIEF ARRIVED', W / 2, titleY);
    ctx.fillStyle = COLORS.relief; ctx.fillText('RELIEF ARRIVED', W / 2, titleY);
    ctx.font = '600 16px system-ui'; ctx.fillStyle = '#FFF7EA'; ctx.fillText('You held the ridge for six minutes.', W / 2, titleY + 42);

    if (earned.length > 0) {
      const bw = 76, bh = 14, gap = 18;
      const total = earned.length * bw + (earned.length - 1) * gap;
      let rx = W / 2 - total / 2;
      const ry = titleY + 72;
      for (const r of earned) {
        drawRibbonBar(ctx, rx, ry, bw, bh, r.stripes);
        ctx.font = `700 10px ${FONT_DISPLAY}`; ctx.fillStyle = COLORS.textMuted;
        ctx.fillText(r.label.toUpperCase(), rx + bw / 2, ry + bh + 12);
        rx += bw + gap;
      }
    }
    const promptY = panelY + panelH - 34;
    if (g.reliefPhase >= 3) {
      const pulse = 0.82 + 0.18 * Math.sin(clock * 3.5);
      drawCtaPill(ctx, 'CLICK TO DEFEND AGAIN', W / 2, promptY, COLORS.warning, k * pulse);
    }
    ctx.restore();
  }
  if (g.status === 'lost') {
    const k = clamp(g.statusTimer / 0.8, 0, 1);
    ctx.fillStyle = `rgba(26,6,10,${0.48 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = k;
    const panelW = 470, panelH = 194;
    const panelY = H / 2 - panelH / 2;
    panel(ctx, W / 2 - panelW / 2, panelY, panelW, panelH, COLORS.critical);

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const titleY = panelY + 50;
    ctx.font = `700 52px ${FONT_DISPLAY}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(20,4,8,0.85)'; ctx.strokeText('POSITION LOST', W / 2, titleY);
    ctx.fillStyle = COLORS.critical; ctx.fillText('POSITION LOST', W / 2, titleY);
    const held = Math.floor(g.heldFor), mm = Math.floor(held / 60), ss = held % 60, left = Math.ceil(MISSION_SECONDS - g.heldFor);
    ctx.font = '600 16px system-ui'; ctx.fillStyle = '#FFF7EA';
    ctx.fillText(`Held for ${mm}:${String(ss).padStart(2, '0')}. Relief was ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} away.`, W / 2, titleY + 46);
    if (g.canRestart()) {
      const pulse = 0.82 + 0.18 * Math.sin(clock * 3.5);
      drawCtaPill(ctx, 'CLICK TO TRY AGAIN', W / 2, panelY + panelH - 36, '#FFF7EA', k * pulse);
    }
    ctx.restore();
  }
}
