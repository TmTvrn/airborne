// Full-screen overlays drawn over the live battlefield: the title card over the attract demo,
// and the pause plate. They share the HUD console's brass-and-gunmetal language and type.
import { COLORS, GROUND_Y, H, MISSION_SECONDS, RIBBONS, W } from '../config.js';
import type { Game } from '../game.js';
import { clock, drawRibbonBar, reducedMotion } from './common.js';
import {
  CONSOLE_H, CONSOLE_TOP, CONTROL_ROWS, LAYOUT, MIN_TEXT, UI, UI_DISPLAY, UI_FONT, UI_MONO,
  cachedLayer, consolePanel, controlsModule, drawCtaPill, floatingCard, infoTab, keyRow, lcd, measure, rr, text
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
  ctx.fillStyle = 'rgba(4,2,1,0.75)'; ctx.fillText(s, x + 3, cy + 7);
  // outline + bevel body
  ctx.lineWidth = size * 0.13; ctx.strokeStyle = '#1A0F08'; ctx.strokeText(s, x, cy + 3);
  ctx.fillStyle = '#A8742F'; ctx.fillText(s, x, cy + 3.5);
  ctx.lineWidth = size * 0.09; ctx.strokeStyle = '#1A0F08'; ctx.strokeText(s, x, cy);
  const gr = ctx.createLinearGradient(0, cy - size * 0.45, 0, cy + size * 0.4);
  gr.addColorStop(0, '#FFFDF6'); gr.addColorStop(0.55, '#FFF1D8'); gr.addColorStop(1, '#E7C58C');
  ctx.fillStyle = gr; ctx.fillText(s, x, cy);
  ctx.restore();
}

/** Key-art cartouche: the logo lock-up sits on its own opaque plate in a brass frame with a crisp dark
 *  keyline and a soft drop shadow, so the live demo flying behind it reads as a deliberate layer.
 *  Compact enough (bottom edge y 144) that the top helicopter lane (y 172) passes fully below it. */
const LOGO_PLATE = { w: 492, h: 128, y: 16 } as const;
function logoPlate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  // soft stacked shadow (no shadowBlur): the plate floats a little above the sky
  for (let i = 5; i >= 1; i--) {
    ctx.fillStyle = 'rgba(6,3,2,0.08)'; rr(ctx, x - i * 2, y - i + 4, w + i * 4, h + i * 3, 14 + i * 2); ctx.fill();
  }
  floatingCard(ctx, x, y, w, h, 12);
  const body = ctx.createLinearGradient(0, y, 0, y + h);
  body.addColorStop(0, '#221812'); body.addColorStop(0.6, '#18110C'); body.addColorStop(1, '#110B08');
  ctx.fillStyle = body; rr(ctx, x, y, w, h, 12); ctx.fill();
  // warm glow behind the type
  const glow = ctx.createRadialGradient(x + w / 2, y + h * 0.44, 10, x + w / 2, y + h * 0.44, w * 0.5);
  glow.addColorStop(0, 'rgba(255,190,110,0.16)'); glow.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = glow; rr(ctx, x, y, w, h, 12); ctx.fill();
  const fr = ctx.createLinearGradient(0, y, 0, y + h);
  fr.addColorStop(0, UI.brassHi); fr.addColorStop(0.5, UI.brass); fr.addColorStop(1, UI.brassLo);
  ctx.strokeStyle = fr; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, w - 2, h - 2, 11); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1; rr(ctx, x + 2.5, y + 2.5, w - 5, h - 5, 9.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(235,203,139,0.16)'; rr(ctx, x + 6.5, y + 6.5, w - 13, h - 13, 7); ctx.stroke();
  for (const [rx, ry] of [[x + 12, y + 12], [x + w - 12, y + 12], [x + 12, y + h - 12], [x + w - 12, y + h - 12]] as const) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(rx + 0.5, ry + 0.7, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = UI.brass; ctx.beginPath(); ctx.arc(rx, ry, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.75)'; ctx.beginPath(); ctx.arc(rx - 0.6, ry - 0.6, 0.8, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawTitle(ctx: CanvasRenderingContext2D, game: Game) {
  ctx.save();
  const unlocked = RIBBONS.filter(r => game.unlockedRibbons.has(r.id)).map(r => r.id);
  cachedLayer(ctx, 'title', unlocked.join(','), 0, 0, W, H, c => titleStatic(c, new Set(unlocked)));
  // Live bits: the blinking demo lamp and the pulsing call to action.
  ctx.fillStyle = `rgba(255,61,110,${0.35 + 0.65 * blink(4)})`; ctx.beginPath(); ctx.arc(24, 20, 3, 0, Math.PI * 2); ctx.fill();
  const a = LAYOUT.arms;
  drawCtaPill(ctx, 'CLICK TO MAN THE GUN', a.x + a.w / 2, CONSOLE_TOP + 31, COLORS.friendly, 0.78 + 0.22 * blink(3.2), 1, 270);
  ctx.restore();
}

function titleStatic(ctx: CanvasRenderingContext2D, unlockedIds: Set<string>) {
  ctx.textBaseline = 'middle';
  // A gentle top scrim seats the cartouche; the live demo below stays untouched.
  const top = ctx.createLinearGradient(0, 0, 0, 190);
  top.addColorStop(0, 'rgba(12,7,5,0.55)'); top.addColorStop(0.6, 'rgba(12,7,5,0.2)'); top.addColorStop(1, 'rgba(12,7,5,0)');
  ctx.fillStyle = top; ctx.fillRect(0, 0, W, 190);
  const bot = ctx.createLinearGradient(0, GROUND_Y + 9, 0, H);
  bot.addColorStop(0, 'rgba(12,6,4,0)'); bot.addColorStop(1, 'rgba(12,6,4,0.3)');
  ctx.fillStyle = bot; ctx.fillRect(0, GROUND_Y + 9, W, H - GROUND_Y - 9);

  // Attract-mode badge
  const dw = measure(ctx, 'DEMO PLAY', 8, 800, UI_FONT, 1) + 26;
  ctx.fillStyle = UI.edge; rr(ctx, 12.5, 10.5, dw + 3, 19, 9.5); ctx.fill();
  ctx.fillStyle = '#1A120D'; rr(ctx, 14, 12, dw, 16, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(235,203,139,0.55)'; ctx.lineWidth = 1; rr(ctx, 14.5, 12.5, dw - 1, 15, 7.5); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(24, 20, 4, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'DEMO PLAY', 32, 20.5, { size: 8, weight: 800, spacing: 1, color: UI.label });

  // Logo cartouche
  const L = LOGO_PLATE, lx = W / 2 - L.w / 2, ly = L.y;
  logoPlate(ctx, lx, ly, L.w, L.h);
  // badge tab riveted over the top edge, with flanking stencil rules
  const badge = '6-MINUTE RIDGE DEFENSE', by = ly;
  const bw = measure(ctx, badge, 8.5, 800, UI_FONT, 2.4) + 30, bh = 19;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, W / 2 - bw / 2 + 1, by - bh / 2 + 2, bw, bh, 3); ctx.fill();
  const bg = ctx.createLinearGradient(0, by - bh / 2, 0, by + bh / 2);
  bg.addColorStop(0, UI.brassHi); bg.addColorStop(1, UI.brass);
  ctx.fillStyle = bg; rr(ctx, W / 2 - bw / 2, by - bh / 2, bw, bh, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(W / 2 - bw / 2 + 3, by - bh / 2 + 1, bw - 6, 1);
  text(ctx, badge, W / 2, by + 0.5, { size: 8.5, weight: 800, spacing: 2.4, color: UI.stencil, align: 'center' });

  logo(ctx, W / 2, ly + 60, 66);
  const ruleY = ly + 96;
  const rule = ctx.createLinearGradient(W / 2 - 170, 0, W / 2 + 170, 0);
  rule.addColorStop(0, 'rgba(235,203,139,0)'); rule.addColorStop(0.25, 'rgba(235,203,139,0.6)');
  rule.addColorStop(0.5, 'rgba(255,247,234,0.85)'); rule.addColorStop(0.75, 'rgba(235,203,139,0.6)'); rule.addColorStop(1, 'rgba(235,203,139,0)');
  ctx.strokeStyle = rule; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(W / 2 - 170, ruleY); ctx.lineTo(W / 2 + 170, ruleY); ctx.stroke();
  const tag = 'Hold the ridge for six minutes until relief arrives.';
  text(ctx, tag, W / 2 + 1, ly + 112.5, { size: 14, weight: 600, spacing: 0.2, color: 'rgba(6,3,2,0.8)', align: 'center' });
  text(ctx, tag, W / 2, ly + 111, { size: 14, weight: 600, spacing: 0.2, color: '#F6EBDA', align: 'center' });

  // Bedrock console: briefing, the call to action, service ribbons and controls.
  const y = CONSOLE_TOP, h = CONSOLE_H;
  const m = LAYOUT.mission;
  consolePanel(ctx, m.x, y, m.w, h, 'BRIEFING');
  lcd(ctx, m.x + 8, y + 12, 84, 38);
  text(ctx, 'HOLD FOR', m.x + 14, y + 19, { size: MIN_TEXT, weight: 800, spacing: 0.6, color: UI.lcdLabel });
  text(ctx, `${Math.floor(MISSION_SECONDS / 60)}:00`, m.x + 50, y + 36, { size: 23, weight: 800, family: UI_MONO, color: UI.amber, align: 'center' });
  const rx = m.x + 101, rw = m.x + m.w - 9 - rx;
  text(ctx, 'OBJECTIVE', rx, y + 16, { size: 8, weight: 800, spacing: 0.6, color: UI.label, maxW: rw });
  text(ctx, 'HOLD THE RIDGE', rx, y + 29.5, { size: 13, weight: 800, spacing: 0.3, color: UI.text, family: UI_DISPLAY, maxW: rw });
  text(ctx, '5 PHASES · RISING THREAT', rx, y + 43, { size: MIN_TEXT, weight: 800, spacing: 0.3, color: UI.label, maxW: rw });

  const a = LAYOUT.arms;
  consolePanel(ctx, a.x, y, a.w, h, 'MAN THE GUN', 0, COLORS.friendly);
  // weapon roles on a tab: "AA GUN · AIR   MORTAR · GROUND"
  infoTab(ctx, a.x + a.w - 9, y, [['AA GUN', COLORS.friendly], [' · AIR   ', UI.label], ['MORTAR', COLORS.mortar], [' · GROUND', UI.label]]);

  const p = LAYOUT.position;
  consolePanel(ctx, p.x, y, p.w, h, 'RIBBONS');
  const unlocked = unlockedIds.size;
  infoTab(ctx, p.x + p.w - 9, y, [[`${unlocked}/${RIBBONS.length}`, unlocked ? COLORS.relief : UI.label]]);
  // A recessed well with one row per ribbon: a stripe swatch (dashed while locked) and its name.
  const wx = p.x + 8, wy = y + 11, ww = p.w - 16, wh = h - 18, sw = 26;
  ctx.fillStyle = UI.well; rr(ctx, wx, wy, ww, wh, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,205,0.13)'; ctx.lineWidth = 1; rr(ctx, wx + 0.5, wy + 0.5, ww - 1, wh - 1, 3.5); ctx.stroke();
  RIBBONS.forEach((r, i) => {
    const cy = wy + 6.5 + i * ((wh - 13) / (RIBBONS.length - 1)), bx = wx + 6;
    const on = unlockedIds.has(r.id);
    if (on) drawRibbonBar(ctx, bx, cy - 3.5, sw, 7, r.stripes);
    else { ctx.strokeStyle = 'rgba(255,236,205,0.42)'; ctx.setLineDash([3, 2]); ctx.strokeRect(bx + 0.5, cy - 3, sw - 1, 6); ctx.setLineDash([]); }
    text(ctx, r.label, bx + sw + 7, cy + 0.5, { size: MIN_TEXT, weight: 800, spacing: 0.4, color: on ? UI.text : UI.muted, maxW: ww - sw - 19 });
  });

  const c = LAYOUT.controls;
  controlsModule(ctx, c.x, y, c.w, h, null);
}

export function drawPaused(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.textBaseline = 'middle';
  // Dim the battlefield only (fading out over the bedrock); the console stays readable underneath.
  const dim = ctx.createLinearGradient(0, GROUND_Y, 0, CONSOLE_TOP);
  dim.addColorStop(0, 'rgba(14,9,6,0.55)'); dim.addColorStop(1, 'rgba(14,9,6,0)');
  ctx.fillStyle = 'rgba(14,9,6,0.55)'; ctx.fillRect(0, 0, W, GROUND_Y);
  ctx.fillStyle = dim; ctx.fillRect(0, GROUND_Y, W, CONSOLE_TOP - GROUND_Y);
  const pw = 380, ph = 166, px = W / 2 - pw / 2, py = 150;
  floatingCard(ctx, px, py, pw, ph, 6);
  consolePanel(ctx, px, py, pw, ph, 'STANDBY');
  text(ctx, 'PAUSED', W / 2, py + 34, { size: 32, weight: 900, family: UI_DISPLAY, spacing: 2, color: UI.text, align: 'center', outline: 'rgba(10,5,3,0.85)', outlineW: 4 });
  text(ctx, 'The battle holds while the window is away.', W / 2, py + 59, { size: 11, weight: 600, color: UI.label, align: 'center' });
  // Controls reminder: two columns of keycaps in a recessed well.
  const wx = px + 12, ww = pw - 24, wy = py + 72, wh = 44;
  ctx.fillStyle = UI.well; rr(ctx, wx, wy, ww, wh, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,205,0.13)'; ctx.lineWidth = 1; rr(ctx, wx + 0.5, wy + 0.5, ww - 1, wh - 1, 3.5); ctx.stroke();
  CONTROL_ROWS.forEach((r, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const cx = wx + 10 + col * (ww / 2), cy = wy + 13 + row * 18;
    keyRow(ctx, col === 0 ? cx : cx + 4, cy, { keys: r.keys, action: r.action, done: null }, cx + ww / 2 - 18);
  });
  drawCtaPill(ctx, 'CLICK TO RESUME', W / 2, py + 138, COLORS.friendly, 1, 1, 200);
  ctx.restore();
}
