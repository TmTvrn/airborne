// Full-screen overlays drawn over the live battlefield: the title card over the attract demo,
// and the pause plate. They share the HUD console's brass-and-gunmetal language and type.
import { COLORS, GROUND_Y, H, MISSION_SECONDS, RIBBONS, W } from '../config.js';
import type { Game } from '../game.js';
import { clock, drawRibbonBar, reducedMotion } from './common.js';
import {
  CONSOLE_H, CONSOLE_TOP, LAYOUT, UI, UI_DISPLAY, UI_FONT, UI_MONO,
  cachedLayer, consolePanel, controlsModule, drawCtaPill, lcd, measure, rr, text
} from './hud.js';

const blink = (rate: number) => reducedMotion?.matches ? 1 : 0.5 + 0.5 * Math.sin(clock * rate);

export function roundedRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  rr(c, x, y, w, h, r);
}

/** The game logo: heavy display type with a bevel under-layer and a round-joined outline. */
function logo(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const s = 'AIRBORNE!', sp = size * 0.03;
  ctx.save();
  ctx.font = `900 ${size}px ${UI_DISPLAY}`; ctx.letterSpacing = `${sp}px`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const x = cx + sp / 2;
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  // cast shadow
  ctx.fillStyle = 'rgba(8,4,2,0.7)'; ctx.fillText(s, x + 3, cy + 7);
  // outline + bevel body
  ctx.lineWidth = size * 0.13; ctx.strokeStyle = '#1A0F08'; ctx.strokeText(s, x, cy + 3);
  ctx.fillStyle = '#A8742F'; ctx.fillText(s, x, cy + 3.5);
  ctx.lineWidth = size * 0.09; ctx.strokeStyle = '#1A0F08'; ctx.strokeText(s, x, cy);
  const gr = ctx.createLinearGradient(0, cy - size * 0.45, 0, cy + size * 0.4);
  gr.addColorStop(0, '#FFFDF6'); gr.addColorStop(0.55, '#FFF1D8'); gr.addColorStop(1, '#E7C58C');
  ctx.fillStyle = gr; ctx.fillText(s, x, cy);
  ctx.restore();
}

export function drawTitle(ctx: CanvasRenderingContext2D, game: Game) {
  ctx.save();
  const unlocked = RIBBONS.filter(r => game.unlockedRibbons.has(r.id)).map(r => r.id);
  cachedLayer(ctx, 'title', unlocked.join(','), 0, 0, W, H, c => titleStatic(c, new Set(unlocked)));
  // Live bits: the blinking demo lamp and the pulsing call to action.
  ctx.fillStyle = `rgba(255,61,110,${0.35 + 0.65 * blink(4)})`; ctx.beginPath(); ctx.arc(24, 20, 3, 0, Math.PI * 2); ctx.fill();
  const a = LAYOUT.arms;
  drawCtaPill(ctx, 'CLICK TO MAN THE GUN', a.x + a.w / 2, CONSOLE_TOP + 41, COLORS.friendly, 0.78 + 0.22 * blink(3.2), 1, 290);
  ctx.restore();
}

function titleStatic(ctx: CanvasRenderingContext2D, unlockedIds: Set<string>) {
  ctx.textBaseline = 'middle';
  // Readable scrims only where type sits; the live demo in between stays untouched.
  const top = ctx.createLinearGradient(0, 0, 0, 200);
  top.addColorStop(0, 'rgba(12,7,5,0.8)'); top.addColorStop(0.55, 'rgba(12,7,5,0.45)'); top.addColorStop(1, 'rgba(12,7,5,0)');
  ctx.fillStyle = top; ctx.fillRect(0, 0, W, 200);
  const bot = ctx.createLinearGradient(0, GROUND_Y + 9, 0, H);
  bot.addColorStop(0, 'rgba(12,6,4,0)'); bot.addColorStop(0.35, 'rgba(12,6,4,0.3)'); bot.addColorStop(1, 'rgba(12,6,4,0.55)');
  ctx.fillStyle = bot; ctx.fillRect(0, GROUND_Y + 9, W, H - GROUND_Y - 9);

  // Attract-mode badge
  const dw = measure(ctx, 'DEMO PLAY', 7.5, 800, UI_FONT, 1.6) + 26;
  ctx.fillStyle = 'rgba(20,13,9,0.82)'; rr(ctx, 14, 12, dw, 16, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(235,203,139,0.4)'; ctx.lineWidth = 1; rr(ctx, 14.5, 12.5, dw - 1, 15, 7.5); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(24, 20, 4, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'DEMO PLAY', 32, 20.5, { size: 7.5, weight: 800, spacing: 1.6, color: UI.muted });

  // Badge with flanking stencil rules
  const badge = '6-MINUTE RIDGE DEFENSE', by = 24;
  const bw = measure(ctx, badge, 8.5, 800, UI_FONT, 2.4) + 28, bh = 18;
  ctx.strokeStyle = 'rgba(235,203,139,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - bw / 2 - 70, by); ctx.lineTo(W / 2 - bw / 2 - 10, by);
  ctx.moveTo(W / 2 + bw / 2 + 10, by); ctx.lineTo(W / 2 + bw / 2 + 70, by);
  ctx.stroke();
  ctx.fillStyle = UI.brassHi; ctx.fillRect(W / 2 - bw / 2 - 73, by - 1.5, 3, 3); ctx.fillRect(W / 2 + bw / 2 + 70, by - 1.5, 3, 3);
  ctx.fillStyle = 'rgba(22,14,9,0.88)'; rr(ctx, W / 2 - bw / 2, by - bh / 2, bw, bh, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(235,203,139,0.75)'; rr(ctx, W / 2 - bw / 2 + 0.5, by - bh / 2 + 0.5, bw - 1, bh - 1, 2.5); ctx.stroke();
  text(ctx, badge, W / 2, by + 0.5, { size: 8.5, weight: 800, spacing: 2.4, color: UI.brassHi, align: 'center' });

  logo(ctx, W / 2, 76, 72);
  const ruleY = 119;
  const rule = ctx.createLinearGradient(W / 2 - 170, 0, W / 2 + 170, 0);
  rule.addColorStop(0, 'rgba(235,203,139,0)'); rule.addColorStop(0.25, 'rgba(235,203,139,0.6)');
  rule.addColorStop(0.5, 'rgba(255,247,234,0.85)'); rule.addColorStop(0.75, 'rgba(235,203,139,0.6)'); rule.addColorStop(1, 'rgba(235,203,139,0)');
  ctx.strokeStyle = rule; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(W / 2 - 170, ruleY); ctx.lineTo(W / 2 + 170, ruleY); ctx.stroke();
  const tag = 'Hold the ridge for six minutes until relief arrives.';
  const tw = measure(ctx, tag, 14, 600, UI_FONT, 0.2) + 36;
  ctx.fillStyle = 'rgba(14,8,5,0.5)'; rr(ctx, W / 2 - tw / 2, 125, tw, 23, 11.5); ctx.fill();
  text(ctx, tag, W / 2 + 1, 137.5, { size: 14, weight: 600, spacing: 0.2, color: 'rgba(10,5,3,0.75)', align: 'center' });
  text(ctx, tag, W / 2, 136, { size: 14, weight: 600, spacing: 0.2, color: '#F6EBDA', align: 'center' });

  // Bedrock console: briefing, the call to action, service ribbons and controls.
  const y = CONSOLE_TOP, h = CONSOLE_H;
  const m = LAYOUT.mission;
  consolePanel(ctx, m.x, y, m.w, h, 'BRIEFING');
  lcd(ctx, m.x + 10, y + 20, 100, 42);
  text(ctx, 'HOLD FOR', m.x + 16, y + 27.5, { size: 6.5, weight: 800, spacing: 1.2, color: 'rgba(255,214,150,0.42)' });
  text(ctx, `${Math.floor(MISSION_SECONDS / 60)}:00`, m.x + 60, y + 45, { size: 28, weight: 800, family: UI_MONO, color: UI.amber, align: 'center' });
  const rx = m.x + 122, rw = m.x + m.w - 12 - rx;
  text(ctx, 'OBJECTIVE', rx, y + 26, { size: 7.5, weight: 800, spacing: 1.4, color: UI.muted, maxW: rw });
  text(ctx, 'HOLD THE RIDGE', rx, y + 41, { size: 13, weight: 800, spacing: 0.4, color: UI.text, family: UI_DISPLAY, maxW: rw });
  text(ctx, 'UNTIL RELIEF ARRIVES', rx, y + 56, { size: 7.5, weight: 700, spacing: 1, color: UI.muted, maxW: rw });
  text(ctx, 'FIVE PHASES · RISING THREAT', m.x + 10, y + h - 15, { size: 7, weight: 800, spacing: 1.2, color: 'rgba(191,169,140,0.7)', maxW: m.w - 20 });

  const a = LAYOUT.arms;
  consolePanel(ctx, a.x, y, a.w, h, 'MAN THE GUN', 0, COLORS.friendly);
  // weapon roles: "AA GUN  AIR TARGETS   |   MORTAR  GROUND TARGETS"
  const parts: Array<[string, string]> = [['AA GUN', COLORS.friendly], ['  AIR TARGETS', UI.muted], ['     MORTAR', COLORS.mortar], ['  GROUND TARGETS', UI.muted]];
  const widths = parts.map(([s]) => measure(ctx, s, 8, 800, UI_FONT, 1.2) + 1.2);
  let rx2 = a.x + a.w / 2 - widths.reduce((q, v) => q + v, 0) / 2;
  parts.forEach(([s, col], i) => { text(ctx, s, rx2, y + h - 15, { size: 8, weight: 800, spacing: 1.2, color: col }); rx2 += widths[i]!; });

  const p = LAYOUT.position;
  consolePanel(ctx, p.x, y, p.w, h, 'RIBBONS');
  const unlocked = unlockedIds.size;
  text(ctx, `${unlocked}/${RIBBONS.length}`, p.x + p.w - 12, y + 10.5, { size: 8, weight: 800, family: UI_MONO, color: unlocked ? COLORS.relief : UI.muted, align: 'right' });
  RIBBONS.forEach((r, i) => {
    const col = i % 2, row = Math.floor(i / 2), bx = p.x + 12 + col * 75, byy = y + 24 + row * 28;
    const on = unlockedIds.has(r.id);
    if (on) drawRibbonBar(ctx, bx, byy, 70, 10, r.stripes);
    else { ctx.strokeStyle = 'rgba(255,236,205,0.2)'; ctx.setLineDash([3, 2]); ctx.strokeRect(bx + 0.5, byy + 0.5, 69, 9); ctx.setLineDash([]); }
    text(ctx, r.label, bx + 35, byy + 18, { size: 6.5, weight: 800, spacing: 0.8, color: on ? UI.muted : 'rgba(191,169,140,0.45)', align: 'center', maxW: 70 });
  });

  const c = LAYOUT.controls;
  controlsModule(ctx, c.x, y, c.w, h, null);
}

export function drawPaused(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.textBaseline = 'middle';
  // Dim the battlefield only; the console stays readable underneath.
  ctx.fillStyle = 'rgba(14,9,6,0.5)'; ctx.fillRect(0, 0, W, CONSOLE_TOP - 10);
  const pw = 300, ph = 132, px = W / 2 - pw / 2, py = 168;
  consolePanel(ctx, px, py, pw, ph, 'STANDBY');
  text(ctx, 'PAUSED', W / 2, py + 44, { size: 34, weight: 900, family: UI_DISPLAY, spacing: 2, color: UI.text, align: 'center', outline: 'rgba(10,5,3,0.85)', outlineW: 4 });
  text(ctx, 'The battle holds while the window is away.', W / 2, py + 71, { size: 11, weight: 600, color: UI.muted, align: 'center' });
  drawCtaPill(ctx, 'CLICK TO RESUME', W / 2, py + 102, COLORS.friendly, 1, 1, 200);
  ctx.restore();
}
