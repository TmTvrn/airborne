// Screen-space HUD: slim brass-framed plates bolted onto the painted stone band under the desert
// floor, short top-band captions, and the victory / defeat debrief (top banner + after-action report).
// The sky stays free of HUD chrome; only captions and end-of-mission banners sit over it.
import { COLORS, GROUND_Y, H, MISSION_SECONDS, PHASES, RIBBONS, W, WEAPONS } from '../config.js';
import { clamp } from '../collision.js';
import type { Game } from '../game.js';
import type { HeatState, WeaponMode } from '../types.js';
import { clock, drawRibbonBar, reducedMotion } from './common.js';

// ---- typography & palette ------------------------------------------------------------------
// One stack everywhere in the UI. Inter / Inter Display / JetBrains Mono are what the capture
// machine has; the fallbacks keep the same heavy-grotesk + mono pairing on desktop OSes.
export const UI_FONT = '"Inter", "Segoe UI", "Helvetica Neue", Arial, system-ui, sans-serif';
export const UI_DISPLAY = '"Inter Display", "Inter", "Segoe UI", "Helvetica Neue", Arial, system-ui, sans-serif';
export const UI_MONO = '"JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace';
export const font = (weight: number, size: number, family = UI_FONT) => `${weight} ${size}px ${family}`;

export const UI = {
  brassHi: '#EBCB8B', brass: '#C39A56', brassLo: '#7C5B2D',
  plateTop: '#2D2620', plateBot: '#17120E', well: 'rgba(6,4,3,0.55)', screen: '#0B0907',
  ink: '#140D08', stencil: '#2A1B0E', text: COLORS.text, muted: '#BFA98C', dim: 'rgba(231,211,190,0.3)',
  amber: '#FFC550', bag: '#D9B878', bagLo: '#A9874F', charred: '#4A3A2C', cta: '#FFF7EA'
} as const;

/** The console is a row of slim plates bolted onto the painted grey stone band of the bedrock
 *  strip. Its top sits 52 px under the ground line, so feet, wrecks, rally tags and any world
 *  telegraph hugging the ground (to ~GROUND_Y + 40) stay clear, and the painted sediment band
 *  shows above and between the plates. */
export const CONSOLE_TOP = GROUND_Y + 52;
export const CONSOLE_H = 58;
export const LAYOUT = {
  mission: { x: 36, w: 212 },
  arms: { x: 270, w: 300 },
  position: { x: 592, w: 134 },
  controls: { x: 748, w: 176 }
} as const;
/** In the victory / defeat states the after-action report takes over the whole console row. */
const REPORT = { x: LAYOUT.mission.x, w: LAYOUT.controls.x + LAYOUT.controls.w - LAYOUT.mission.x } as const;

const still = () => reducedMotion?.matches === true;
const blink = (rate: number) => still() ? 1 : 0.5 + 0.5 * Math.sin(clock * rate);
const fmt = (sec: number) => { const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ease = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const TAU = Math.PI * 2;

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

interface TextOpts {
  size: number; color: string; weight?: number; family?: string; align?: CanvasTextAlign;
  spacing?: number; outline?: string; outlineW?: number; maxW?: number;
}
/** Single entry point for HUD text. Outlines always use round joins and a low miter limit so the
 *  dark stroke hugs the glyphs instead of spiking past sharp corners (V, W, N, A). */
export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, o: TextOpts) {
  const sp = o.spacing ?? 0, fam = o.family ?? UI_FONT, wt = o.weight ?? 700;
  let size = o.size;
  ctx.font = font(wt, size, fam);
  ctx.letterSpacing = `${sp}px`;
  if (o.maxW !== undefined) {
    const mw = ctx.measureText(s).width - sp;
    if (mw > o.maxW) { size = Math.max(6, size * o.maxW / mw); ctx.font = font(wt, size, fam); }
  }
  const align = o.align ?? 'left';
  ctx.textAlign = align;
  // Canvas letter-spacing trails the last glyph too; re-centre so spaced labels sit true.
  const dx = align === 'center' ? sp / 2 : align === 'right' ? sp : 0;
  if (o.outline) {
    ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    ctx.lineWidth = o.outlineW ?? Math.max(2, size * 0.16);
    ctx.strokeStyle = o.outline; ctx.strokeText(s, x + dx, y);
  }
  ctx.fillStyle = o.color; ctx.fillText(s, x + dx, y);
}
export function measure(ctx: CanvasRenderingContext2D, s: string, size: number, weight = 700, family = UI_FONT, spacing = 0) {
  ctx.font = font(weight, size, family); ctx.letterSpacing = `${spacing}px`;
  return ctx.measureText(s).width - spacing;
}

function rivet(ctx: CanvasRenderingContext2D, x: number, y: number, r = 2) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(x + 0.4, y + 0.6, r + 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = UI.brass; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.75)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); ctx.fill();
}

/** Brass stencil tab riveted over the panel's top edge (it saves a whole text row inside). */
function nameplate(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, tint: string = UI.brass) {
  const w = measure(ctx, label, 7, 800, UI_FONT, 1.5) + 12, h = 11;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 0.5, y + 1.5, w, h, 2); ctx.fill();
  const gr = ctx.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, tint === UI.brass ? UI.brassHi : tint); gr.addColorStop(1, tint === UI.brass ? UI.brass : tint);
  ctx.fillStyle = gr; rr(ctx, x, y, w, h, 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 2, y + 1, w - 4, 1);
  ctx.textBaseline = 'middle';
  text(ctx, label, x + 6, y + h / 2 + 0.5, { size: 7, weight: 800, spacing: 1.5, color: UI.stencil });
  return w;
}

/** Small dark tab riveted over a panel's top edge, right-aligned: status words and key hints.
 *  `parts` lets one tab carry several colours; `fill` turns it into a solid alert tab. */
export function infoTab(ctx: CanvasRenderingContext2D, rightX: number, panelY: number, parts: ReadonlyArray<readonly [string, string]>, fill: string | null = null) {
  const size = 6.5, sp = 1.1, h = 11, y = panelY - 4;
  const widths = parts.map(([s]) => measure(ctx, s, size, 800, UI_FONT, sp) + sp);
  const w = widths.reduce((a, b) => a + b, 0) - sp + 12, x = rightX - w;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 0.5, y + 1.5, w, h, 2); ctx.fill();
  ctx.fillStyle = fill ?? '#1E1611'; rr(ctx, x, y, w, h, 2); ctx.fill();
  ctx.strokeStyle = fill ? 'rgba(255,255,255,0.35)' : 'rgba(235,203,139,0.6)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 1.6); ctx.stroke();
  ctx.textBaseline = 'middle';
  let tx = x + 6;
  parts.forEach(([s, col], i) => { text(ctx, s, tx, y + h / 2 + 0.5, { size, weight: 800, spacing: sp, color: fill ? UI.ink : col }); tx += widths[i]!; });
}

/** A slim gunmetal plate in a thin brass frame, casting a contact shadow onto the rock. */
export function consolePanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title = '', alert = 0, tint: string = UI.brass) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,5,3,0.32)'; rr(ctx, x - 1, y + 2, w + 2, h + 3, 7); ctx.fill();
  ctx.fillStyle = 'rgba(8,4,2,0.5)'; rr(ctx, x + 1, y + 2.5, w, h, 6); ctx.fill();
  const fr = ctx.createLinearGradient(0, y, 0, y + h);
  fr.addColorStop(0, UI.brassHi); fr.addColorStop(0.4, UI.brass); fr.addColorStop(1, UI.brassLo);
  ctx.fillStyle = fr; rr(ctx, x, y, w, h, 6); ctx.fill();
  const pl = ctx.createLinearGradient(0, y, 0, y + h);
  pl.addColorStop(0, UI.plateTop); pl.addColorStop(1, UI.plateBot);
  ctx.fillStyle = pl; rr(ctx, x + 2, y + 2, w - 4, h - 4, 4.5); ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)'; rr(ctx, x + 2.5, y + 2.5, w - 5, h - 5, 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,228,175,0.08)';
  ctx.beginPath(); ctx.moveTo(x + 8, y + 3.5); ctx.lineTo(x + w - 8, y + 3.5); ctx.stroke();
  rivet(ctx, x + w - 5.5, y + 5.5, 1.6); rivet(ctx, x + 5.5, y + h - 5.5, 1.6); rivet(ctx, x + w - 5.5, y + h - 5.5, 1.6);
  if (title) nameplate(ctx, x + 9, y - 4, title, tint);
  else rivet(ctx, x + 5.5, y + 5.5, 1.6);
  panelAlert(ctx, x, y, w, h, alert);
  ctx.restore();
}

function panelAlert(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number, title = '') {
  if (a <= 0.01) return;
  ctx.strokeStyle = `rgba(255,61,110,${Math.min(1, a)})`; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, w - 2, h - 2, 5.5); ctx.stroke();
  if (title) nameplate(ctx, x + 9, y - 4, title);  // the brass tab stays riveted on top of the alert rim
}

/** Recessed well (weapon chips, sandbag slots, stat chips). */
function well(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, edge = 'rgba(255,236,205,0.13)') {
  ctx.fillStyle = UI.well; rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 3.5); ctx.stroke();
}

// ---- static-layer cache ----------------------------------------------------------------------
// Gradient-framed chrome is painted once per device scale into an offscreen canvas and blitted
// pixel-exact, so the console adds almost nothing to per-frame raster cost.
interface Layer { key: string; canvas: HTMLCanvasElement; dx: number; dy: number; }
const layers = new Map<string, Layer>();
export function resetHudCache() { layers.clear(); }
export function cachedLayer(ctx: CanvasRenderingContext2D, id: string, key: string, x0: number, y0: number, x1: number, y1: number, paint: (c: CanvasRenderingContext2D) => void) {
  const m = ctx.getTransform();
  if (typeof document === 'undefined' || m.b !== 0 || m.c !== 0) { paint(ctx); return; }
  const dx = Math.floor(x0 * m.a + m.e), dy = Math.floor(y0 * m.d + m.f);
  const dw = Math.max(1, Math.ceil(x1 * m.a + m.e) - dx), dh = Math.max(1, Math.ceil(y1 * m.d + m.f) - dy);
  const full = `${key}|${m.a}|${m.d}|${m.e}|${m.f}`;
  let layer = layers.get(id);
  if (!layer || layer.key !== full) {
    const canvas = layer?.canvas ?? document.createElement('canvas');
    canvas.width = dw; canvas.height = dh;
    const c = canvas.getContext('2d');
    if (!c) { paint(ctx); return; }
    c.setTransform(m.a, 0, 0, m.d, m.e - dx, m.f - dy);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    paint(c);
    layer = { key: full, canvas, dx, dy };
    layers.set(id, layer);
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer.canvas, layer.dx, layer.dy); ctx.restore();
}

/** Recessed LCD well used for the clock. */
export function lcd(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = UI.screen; rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.16)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 3.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.035)'; ctx.fillRect(x + 3, y + 3, w - 6, h * 0.38);
}

function lamp(ctx: CanvasRenderingContext2D, x: number, y: number, color: string | null) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill();
  if (color) {
    ctx.globalAlpha = 0.35; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x - 0.9, y - 0.9, 1, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = '#3A322B'; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
  }
}

interface Tag { label: string; fg: string; bg?: string; line?: string; }
function tag(ctx: CanvasRenderingContext2D, rightX: number, cy: number, t: Tag) {
  const w = measure(ctx, t.label, 7, 800, UI_FONT, 1.1) + 9, h = 11, x = rightX - w;
  if (t.bg) { ctx.fillStyle = t.bg; rr(ctx, x, cy - h / 2, w, h, 2.5); ctx.fill(); }
  if (t.line) { ctx.strokeStyle = t.line; ctx.lineWidth = 1; rr(ctx, x + 0.5, cy - h / 2 + 0.5, w - 1, h - 1, 2.5); ctx.stroke(); }
  text(ctx, t.label, x + w / 2, cy + 0.5, { size: 7, weight: 800, spacing: 1.1, color: t.fg, align: 'center' });
}

// ---- stat glyphs -----------------------------------------------------------------------------
export type StatIcon = 'air' | 'inf' | 'armor' | 'missile' | 'acc' | 'clock';
/** Tiny flat silhouettes for the kill tally and the after-action report (about 18 x 12 px). */
export function statIcon(ctx: CanvasRenderingContext2D, kind: StatIcon, cx: number, cy: number, color: string, s = 1) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (kind) {
    case 'air': // side-view transport: fuselage, tail fin, swept wing
      ctx.beginPath(); ctx.ellipse(0.5, 0, 8.5, 2.4, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-8.5, -6); ctx.lineTo(-5.8, -6); ctx.lineTo(-3, -1.2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2.5, -0.5); ctx.lineTo(-3.5, 5); ctx.lineTo(-1, 5); ctx.lineTo(5, 0.5); ctx.closePath(); ctx.fill();
      break;
    case 'inf': // helmeted trooper bust
      ctx.beginPath(); ctx.arc(0, -2.2, 4, Math.PI, 0); ctx.fill();
      rr(ctx, -5.6, -2.6, 11.2, 1.6, 0.8); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -0.6, 2.4, 0, Math.PI); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-5.5, 6); ctx.quadraticCurveTo(-5.2, 2, 0, 2); ctx.quadraticCurveTo(5.2, 2, 5.5, 6); ctx.closePath(); ctx.fill();
      break;
    case 'armor': // tank: tracks, hull, turret, barrel
      rr(ctx, -8.5, 1, 15, 4.6, 2.3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7.5, 1.5); ctx.lineTo(-6, -1.6); ctx.lineTo(5, -1.6); ctx.lineTo(6.5, 1.5); ctx.closePath(); ctx.fill();
      rr(ctx, -4.5, -5, 7.5, 4, 1.6); ctx.fill();
      ctx.fillRect(2, -4, 7.5, 1.4);
      break;
    case 'missile': // missile, nose down-left, with a strike-through: stopped
      ctx.save(); ctx.rotate(-0.45);
      rr(ctx, -6.5, -1.4, 12, 2.8, 1.4); ctx.fill();
      ctx.beginPath(); ctx.moveTo(5.3, -1.4); ctx.lineTo(8.5, 0); ctx.lineTo(5.3, 1.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6.5, -1.2); ctx.lineTo(-8.8, -3.8); ctx.lineTo(-4.5, -1.2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6.5, 1.2); ctx.lineTo(-8.8, 3.8); ctx.lineTo(-4.5, 1.2); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, 5.5); ctx.lineTo(6, -5.5); ctx.stroke();
      break;
    case 'acc': // gunsight ring
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, TAU); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(0, -3); ctx.moveTo(0, 3); ctx.lineTo(0, 7);
      ctx.moveTo(-7, 0); ctx.lineTo(-3, 0); ctx.moveTo(3, 0); ctx.lineTo(7, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 1.1, 0, TAU); ctx.fill();
      break;
    case 'clock':
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0.5, 5.2, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(0, -2.6); ctx.moveTo(0, 0.5); ctx.lineTo(2.4, 1.8); ctx.stroke();
      break;
  }
  ctx.restore();
}

// ---- console modules -------------------------------------------------------------------------
function phaseProgress(g: Game, i: number) {
  const s = PHASES[i]!.start, e = PHASES[i + 1]?.start ?? MISSION_SECONDS;
  return clamp((g.elapsed - s) / (e - s), 0, 1);
}

const PIPS = { gap: 3, h: 6, skew: 2.5 } as const;
const MIS = { lcdX: 8, lcdY: 12, lcdW: 84, lcdH: 38, colX: 101, pipY: 40 } as const;
function pipPath(ctx: CanvasRenderingContext2D, bx: number, py: number, fx0: number, fx1: number) {
  const { skew, h } = PIPS;
  ctx.beginPath();
  ctx.moveTo(bx + fx0 + skew, py); ctx.lineTo(bx + fx1 + skew, py); ctx.lineTo(bx + fx1, py + h); ctx.lineTo(bx + fx0, py + h); ctx.closePath();
}
function pipGeometry(x: number, w: number) {
  const n = PHASES.length, px = x + MIS.colX, segW = (x + w - 9 - px - PIPS.skew - PIPS.gap * (n - 1)) / n;
  return { n, px, segW };
}
function missionChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
  consolePanel(c, x, y, w, h, title);
  lcd(c, x + MIS.lcdX, y + MIS.lcdY, MIS.lcdW, MIS.lcdH);
  const { n, px, segW } = pipGeometry(x, w), py = y + MIS.pipY;
  for (let i = 0; i < n; i++) {
    const bx = px + i * (segW + PIPS.gap);
    c.fillStyle = 'rgba(0,0,0,0.5)'; pipPath(c, bx, py, 0, segW); c.fill();
    c.strokeStyle = 'rgba(255,230,190,0.16)'; c.lineWidth = 1; pipPath(c, bx, py, 0, segW); c.stroke();
  }
}
function missionModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  const lost = g.status === 'lost', relief = g.status === 'relief', won = relief && g.reliefPhase >= 2;
  const remain = Math.max(0, Math.ceil(MISSION_SECONDS - g.elapsed));
  const finalPush = g.status === 'active' && remain <= 30;
  if (lost) panelAlert(ctx, x, y, w, h, 0.55, 'MISSION');
  ctx.textBaseline = 'middle';
  const sx = x + MIS.lcdX, sy = y + MIS.lcdY, sw = MIS.lcdW, sh = MIS.lcdH;
  let digits = fmt(remain), col: string = UI.amber;
  if (relief) { digits = fmt(MISSION_SECONDS); col = COLORS.relief; }
  else if (lost) { digits = fmt(g.heldFor); col = COLORS.critical; }
  else if (finalPush) col = blink(7) > 0.5 ? COLORS.relief : UI.text;
  const dy = sy + sh / 2 + 5;
  ctx.globalAlpha = 0.07; text(ctx, '8:88', sx + sw / 2, dy, { size: 23, weight: 800, family: UI_MONO, color: col, align: 'center' });
  ctx.globalAlpha = 1;
  text(ctx, digits, sx + sw / 2, dy, { size: 23, weight: 800, family: UI_MONO, color: col, align: 'center' });
  text(ctx, relief || lost ? 'TIME HELD' : 'T-MINUS', sx + 5, sy + 6.5, { size: 6, weight: 800, spacing: 1.1, color: 'rgba(255,214,150,0.45)' });

  const rx = x + MIS.colX, rw = x + w - 9 - rx;
  let l1: string, l2: string, l3: string, c2: string = UI.text, c3: string = UI.muted;
  if (relief) {
    l1 = 'STATUS'; l2 = won ? 'MISSION COMPLETE' : 'RELIEF INBOUND'; c2 = won ? COLORS.relief : UI.amber;
    l3 = won ? 'ALL CLEAR' : 'STRIKE WING'; c3 = won ? COLORS.relief : UI.muted;
  } else if (lost) {
    l1 = 'STATUS'; l2 = 'POSITION LOST'; c2 = COLORS.critical; l3 = `${fmt(Math.ceil(MISSION_SECONDS - g.heldFor))} SHORT`; c3 = '#FF8FA8';
  } else {
    const idx = Math.max(0, g.phaseIndex), next = PHASES[idx + 1];
    l1 = `PHASE ${idx + 1}/${PHASES.length}`; l2 = PHASES[idx]!.name;
    l3 = next ? `NEXT ${fmt(next.start - g.elapsed)}` : 'FINAL STAND';
    if (!next) c3 = finalPush ? COLORS.relief : UI.amber;
  }
  const l1w = measure(ctx, l1, 6.5, 800, UI_FONT, 1.2);
  text(ctx, l1, rx, y + 16, { size: 6.5, weight: 800, spacing: 1.2, color: UI.muted });
  text(ctx, l3, x + w - 9, y + 16, { size: 6.5, weight: 800, spacing: 1, color: c3, align: 'right', maxW: rw - l1w - 6 });
  text(ctx, l2, rx, y + 29, { size: 12.5, weight: 800, spacing: 0.3, color: c2, maxW: rw, family: UI_DISPLAY });

  // Phase pips: skewed armour segments, one per phase (wells are in the cached chrome).
  const { n, px, segW } = pipGeometry(x, w), py = y + MIS.pipY, skew = PIPS.skew;
  const cur = Math.max(0, g.phaseIndex);
  for (let i = 0; i < n; i++) {
    const k = relief ? 1 : phaseProgress(g, i), bx = px + i * (segW + PIPS.gap);
    let fill: string = UI.brass;
    if (relief) fill = COLORS.relief;
    else if (lost && i === cur) fill = COLORS.critical;
    else if (i === cur) fill = UI.amber;
    else if (lost) fill = 'rgba(195,154,86,0.55)';
    if (k > 0) { ctx.fillStyle = fill; pipPath(ctx, bx, py, 0, Math.max(skew, segW * k)); ctx.fill(); }
    if (i === cur && !relief && !lost && k > 0 && k < 1) {
      ctx.fillStyle = `rgba(255,250,230,${0.55 + 0.45 * blink(8)})`; ctx.fillRect(bx + segW * k + skew * 0.5 - 1, py - 1, 2, PIPS.h + 2);
    }
  }
}

function heatMeter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, heat: HeatState, warn: number, color: string, active: boolean) {
  const n = 16, gap = 1.5, sw = (w - gap * (n - 1)) / n, v = clamp(heat.value, 0, 1);
  const flash = heat.overheated ? blink(16) : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 2, y - 2, w + 4, h + 4, 2.5); ctx.fill();
  for (let i = 0; i < n; i++) {
    const t0 = i / n, f = clamp((v - t0) * n, 0, 1), bx = x + i * (sw + gap);
    ctx.fillStyle = 'rgba(255,236,205,0.09)'; ctx.fillRect(bx, y, sw, h);
    if (f <= 0) continue;
    let c = t0 >= 0.86 ? COLORS.heatHot : t0 >= warn ? COLORS.warning : color;
    if (heat.overheated) c = flash > 0.5 ? '#FFFFFF' : COLORS.heatHot;
    ctx.globalAlpha = active || heat.overheated ? 1 : 0.6;
    ctx.fillStyle = c; ctx.fillRect(bx, y, sw * f, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(bx, y, sw * f, 1.5);
    ctx.globalAlpha = 1;
  }
  // warn threshold notch
  const wx = x + w * warn;
  ctx.fillStyle = UI.brassHi;
  ctx.beginPath(); ctx.moveTo(wx - 2.5, y - 4.5); ctx.lineTo(wx + 2.5, y - 4.5); ctx.lineTo(wx, y - 1.5); ctx.closePath(); ctx.fill();
}

const CHIP = { y: 12, h: 38 } as const;
function weaponChip(ctx: CanvasRenderingContext2D, g: Game, which: WeaponMode, x: number, y: number, w: number, h: number) {
  const playing = g.status === 'active';
  const selected = g.weapon === which, active = selected && playing;
  const heat = which === 'aa' ? g.aaHeat : g.mortarHeat;
  const warn = which === 'aa' ? WEAPONS.aa.warn : WEAPONS.mortar.warn;
  const color = which === 'aa' ? COLORS.friendly : COLORS.mortar;
  const vent = !selected ? g.ventFlash : 0;
  if (active) {
    ctx.globalAlpha = 0.1; ctx.fillStyle = color; rr(ctx, x, y, w, h, 4); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = heat.overheated ? COLORS.heatHot : color; ctx.lineWidth = 1.5; rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 3.5); ctx.stroke();
  }
  if (vent > 0.02) {
    ctx.fillStyle = `rgba(235,248,255,${vent * 0.2})`; rr(ctx, x, y, w, h, 4); ctx.fill();
    ctx.strokeStyle = `rgba(235,248,255,${vent})`; ctx.lineWidth = 1.5; rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 3.5); ctx.stroke();
  }
  const r1 = y + 11;
  lamp(ctx, x + 10, r1, active ? (heat.overheated ? COLORS.heatHot : color) : null);
  text(ctx, which === 'aa' ? 'AA GUN' : 'MORTAR', x + 19, r1 + 0.5, { size: 11.5, weight: 800, spacing: 0.8, color: active ? UI.text : UI.muted, family: UI_DISPLAY });

  let t: Tag;
  if (g.status === 'relief') t = { label: 'SAFE', fg: COLORS.relief, line: 'rgba(125,240,200,0.6)' };
  else if (g.status === 'lost') t = { label: 'OFFLINE', fg: COLORS.critical, line: 'rgba(255,61,110,0.6)' };
  else if (heat.overheated) t = blink(16) > 0.5 ? { label: 'VENTING', fg: '#FFFFFF', bg: COLORS.heatHot } : { label: 'VENTING', fg: COLORS.heatHot, bg: 'rgba(255,79,56,0.18)', line: COLORS.heatHot };
  else if (vent > 0.08) t = { label: 'VENTED', fg: UI.ink, bg: `rgba(235,248,255,${0.5 + vent * 0.5})` };
  else if (active) t = heat.value > warn ? { label: 'HOT', fg: UI.ink, bg: COLORS.warning } : { label: 'ARMED', fg: UI.ink, bg: color };
  else t = heat.value > 0.03 ? { label: 'COOLING', fg: UI.muted, line: 'rgba(191,169,140,0.45)' } : { label: 'READY', fg: 'rgba(191,169,140,0.8)', line: 'rgba(191,169,140,0.3)' };
  tag(ctx, x + w - 6, r1, t);

  const r2 = y + 27;
  heatMeter(ctx, x + 9, r2 - 3, w - 50, 6, heat, warn, color, active);
  const pct = Math.round(clamp(heat.value, 0, 1) * 100);
  const pc = heat.overheated ? COLORS.heatHot : heat.value > 0.86 ? COLORS.heatHot : heat.value > warn ? COLORS.warning : active ? UI.text : UI.muted;
  text(ctx, `${pct}%`, x + w - 7, r2 + 0.5, { size: 9, weight: 800, family: UI_MONO, color: pc, align: 'right' });
}

function armsChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  consolePanel(c, x, y, w, h, 'ARMAMENT');
  c.textBaseline = 'middle';
  infoTab(c, x + w - 9, y, [['SPACE', UI.text], [' · SWAP', UI.muted]]);
  const cw = (w - 22) / 2;
  for (const cx of [x + 8, x + 14 + cw]) well(c, cx, y + CHIP.y, cw, CHIP.h);
}
function armsModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number) {
  ctx.textBaseline = 'middle';
  const cw = (w - 22) / 2;
  weaponChip(ctx, g, 'aa', x + 8, y + CHIP.y, cw, CHIP.h);
  weaponChip(ctx, g, 'mortar', x + 14 + cw, y + CHIP.y, cw, CHIP.h);
}

function sandbag(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, rot = 0) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); if (rot) ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, -w / 2, -h / 2 + 1, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fill; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,245,220,0.28)'; rr(ctx, -w / 2 + 1.5, -h / 2 + 0.8, w - 3, h * 0.34, h * 0.2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.55)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(0, -h / 2 + 1); ctx.lineTo(0, h / 2 - 1); ctx.stroke();
  ctx.restore();
}

function positionModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  const crit = g.integrity === 1 && g.status === 'active';
  const hitFlash = clamp(g.damageVignette, 0, 1);
  panelAlert(ctx, x, y, w, h, crit ? 0.4 + 0.6 * blink(6) : hitFlash * 0.9, 'POSITION');
  ctx.textBaseline = 'middle';
  let status = 'INTACT', sc: string = COLORS.relief, fill: string | null = null;
  if (g.status === 'lost' || g.integrity <= 0) { status = 'OVERRUN'; sc = COLORS.critical; fill = COLORS.critical; }
  else if (g.integrity === 1) { status = 'CRITICAL'; sc = COLORS.critical; fill = blink(6) > 0.5 ? COLORS.critical : null; }
  else if (g.integrity === 2) { status = 'DAMAGED'; sc = COLORS.warning; }
  infoTab(ctx, x + w - 9, y, [[status, sc]], fill);

  const slots = 3, gap = 5, sw = (w - 16 - gap * (slots - 1)) / slots, sh = CHIP.h, sy = y + CHIP.y;
  for (let i = 0; i < slots; i++) {
    const sx = x + 8 + i * (sw + gap), up = i < g.integrity;
    ctx.fillStyle = up ? UI.well : 'rgba(70,10,22,0.55)'; rr(ctx, sx, sy, sw, sh, 4); ctx.fill();
    ctx.strokeStyle = up ? (crit ? `rgba(255,61,110,${0.35 + 0.5 * blink(6)})` : 'rgba(255,236,205,0.13)') : 'rgba(255,61,110,0.55)';
    ctx.lineWidth = 1; rr(ctx, sx + 0.5, sy + 0.5, sw - 1, sh - 1, 3.5); ctx.stroke();
    const bw = 10, bh = 7, cx = sx + sw / 2, base = sy + sh - 9;
    if (up) {
      // three-row sandbag emplacement
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, base + bh / 2 + 1.5, 16, 2.5, 0, 0, TAU); ctx.fill();
      for (let c = 0; c < 3; c++) sandbag(ctx, cx - 1.5 * bw - 1 + c * (bw + 1), base - bh / 2, bw, bh, c === 1 ? UI.bag : '#D0AE6E');
      for (let c = 0; c < 2; c++) sandbag(ctx, cx - bw - 0.5 + c * (bw + 1), base - bh * 1.5 - 0.5, bw, bh, UI.bag);
      sandbag(ctx, cx - bw / 2, base - bh * 2.5 - 1, bw, bh, '#E3C487');
    } else {
      // blown emplacement: scorched crater, charred bags slumped and scattered, a red strike-through
      text(ctx, 'LOST', cx, sy + 8, { size: 6.5, weight: 800, spacing: 1.2, color: COLORS.critical, align: 'center' });
      ctx.fillStyle = 'rgba(12,4,3,0.75)'; ctx.beginPath(); ctx.ellipse(cx, base + 2, sw * 0.42, 4, 0, 0, TAU); ctx.fill();
      sandbag(ctx, cx - 14, base - 2, bw, bh - 1.5, UI.charred, -0.28);
      sandbag(ctx, cx - 3, base, bw, bh - 2, '#5B4734', 0.1);
      sandbag(ctx, cx + 5, base - 4, bw - 1.5, bh - 2, UI.charred, 0.7);
      ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx + 7, sy + 15); ctx.lineTo(sx + sw - 7, sy + sh - 6); ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
}

// ---- kill tally (replaces the controls placard once the opening tutorial is done) -------------
const TALLY: ReadonlyArray<{ icon: StatIcon; label: string; get: (g: Game) => number }> = [
  { icon: 'air', label: 'AIRCRAFT', get: g => g.stats.aircraftDowned },
  { icon: 'inf', label: 'INFANTRY', get: g => g.stats.troopersKilled },
  { icon: 'armor', label: 'ARMOR', get: g => g.stats.tanksDestroyed }
];
const tallyBump = new Map<string, { v: number; at: number }>();
function killsChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  consolePanel(c, x, y, w, h, 'KILLS');
  c.textBaseline = 'middle';
  infoTab(c, x + w - 9, y, [['H', UI.text], [' CONTROLS', UI.muted]]);  // the collapsed placard
  const cw = (w - 16 - 8) / 3;
  TALLY.forEach((t, i) => {
    const cx = x + 8 + i * (cw + 4);
    well(c, cx, y + CHIP.y, cw, CHIP.h);
    text(c, t.label, cx + cw / 2, y + CHIP.y + 30, { size: 6, weight: 800, spacing: 0.9, color: 'rgba(191,169,140,0.8)', align: 'center', maxW: cw - 6 });
  });
}
function killsModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number) {
  ctx.textBaseline = 'middle';
  const cw = (w - 16 - 8) / 3, now = g.elapsed + g.statusTimer;
  TALLY.forEach((t, i) => {
    const v = t.get(g), cx = x + 8 + i * (cw + 4), mid = cx + cw / 2, cy = y + CHIP.y + 14;
    // a short pop when the count ticks up (only while frames render continuously)
    const prev = tallyBump.get(t.label);
    if (!prev || v < prev.v || now < prev.at) tallyBump.set(t.label, { v, at: -9 });
    else if (v > prev.v) tallyBump.set(t.label, { v, at: now });
    const since = now - (tallyBump.get(t.label)?.at ?? -9);
    const pop = still() || since > 0.3 ? 0 : 1 - since / 0.3;
    const num = String(v), fs = num.length > 2 ? 11.5 : 13, is = num.length > 2 ? 0.8 : 0.95;
    const nw = measure(ctx, num, fs, 800, UI_MONO), iw = 18 * is, total = iw + 3 + nw, x0 = mid - total / 2;
    const zero = v === 0;
    statIcon(ctx, t.icon, x0 + iw / 2, cy, pop > 0 ? '#FFF3C4' : zero ? 'rgba(195,154,86,0.6)' : UI.brassHi, is);
    ctx.save(); ctx.translate(x0 + iw + 3 + nw / 2, cy + 0.5); ctx.scale(1 + pop * 0.3, 1 + pop * 0.3);
    text(ctx, num, 0, 0, { size: fs, weight: 800, family: UI_MONO, color: pop > 0 ? '#FFF3C4' : zero ? 'rgba(191,169,140,0.6)' : UI.text, align: 'center' });
    ctx.restore();
  });
}

// ---- after-action report (victory / defeat) ----------------------------------------------------
interface ReportStat {
  icon: StatIcon; label: string; value: (g: Game) => number; format?: (v: number) => string; none?: (g: Game) => boolean; lcd?: boolean;
}
const REPORT_STATS: ReadonlyArray<ReportStat> = [
  { icon: 'clock', label: 'TIME HELD', lcd: true, value: g => g.status === 'relief' ? MISSION_SECONDS : g.heldFor, format: fmt },
  { icon: 'air', label: 'AIRCRAFT DOWNED', value: g => g.stats.aircraftDowned },
  { icon: 'inf', label: 'INFANTRY', value: g => g.stats.troopersKilled },
  { icon: 'armor', label: 'ARMOR', value: g => g.stats.tanksDestroyed },
  { icon: 'missile', label: 'MISSILES STOPPED', value: g => g.stats.missilesIntercepted },
  {
    icon: 'acc', label: 'ACCURACY', format: v => `${Math.round(v)}%`, none: g => g.stats.shotsFired <= 0,
    value: g => g.stats.shotsFired > 0 ? 100 * clamp(g.stats.shotsHit / g.stats.shotsFired, 0, 1) : 0
  }
];
const reportChipW = () => (REPORT.w - 16 - 6 * (REPORT_STATS.length - 1)) / REPORT_STATS.length;
function reportChrome(c: CanvasRenderingContext2D, won: boolean, y: number, h: number) {
  const accent = won ? COLORS.relief : COLORS.critical;
  consolePanel(c, REPORT.x, y, REPORT.w, h, 'AFTER-ACTION REPORT', 0, accent);
  c.textBaseline = 'middle';
  infoTab(c, REPORT.x + REPORT.w - 9, y, [[won ? 'MISSION COMPLETE \u00b7 RIDGE HELD' : 'MISSION FAILED \u00b7 RIDGE OVERRUN', accent]]);
  const cw = reportChipW();
  REPORT_STATS.forEach((s, i) => {
    const cx = REPORT.x + 8 + i * (cw + 6);
    if (s.lcd) lcd(c, cx, y + CHIP.y, cw, CHIP.h);
    else well(c, cx, y + CHIP.y, cw, CHIP.h);
    c.fillStyle = accent; c.globalAlpha = 0.75; rr(c, cx + 10, y + CHIP.y + 3, cw - 20, 1.5, 0.75); c.fill(); c.globalAlpha = 1;
    text(c, s.label, cx + cw / 2, y + CHIP.y + 11, { size: 6.5, weight: 800, spacing: 1.1, color: s.lcd ? 'rgba(255,214,150,0.6)' : UI.muted, align: 'center', maxW: cw - 10 });
  });
}
function reportModule(ctx: CanvasRenderingContext2D, g: Game, won: boolean, y: number) {
  ctx.textBaseline = 'middle';
  // The tally counts up as the verdict lands.
  const t = won ? g.statusTimer - g.reliefBannerAt : g.statusTimer;
  const k = still() ? 1 : ease((t - 0.1) / 0.6);
  const cw = reportChipW(), accent = won ? COLORS.relief : COLORS.critical;
  REPORT_STATS.forEach((s, i) => {
    const cx = REPORT.x + 8 + i * (cw + 6), mid = cx + cw / 2, cy = y + CHIP.y + 25.5;
    const none = s.none?.(g) ?? false, v = s.value(g) * k;
    const num = none ? '\u2014' : (s.format ?? (q => String(Math.round(q))))(v);
    // zero tallies sit back in brass so the real numbers pop
    const zero = none || Math.round(s.value(g)) === 0;
    const col = s.lcd ? accent : zero ? 'rgba(191,169,140,0.55)' : UI.text;
    const nw = measure(ctx, num, 19, 800, UI_MONO), total = 18 + 7 + nw, x0 = mid - total / 2;
    statIcon(ctx, s.icon, x0 + 9, cy, s.lcd ? accent : zero ? 'rgba(195,154,86,0.6)' : UI.brassHi, 1.08);
    text(ctx, num, x0 + 25, cy + 1, { size: 19, weight: 800, family: UI_MONO, color: col });
  });
}

// ---- public layers (called by src/render.ts) --------------------------------------------------
type HudMode = 'play' | 'relief' | 'won' | 'lost';
function hudMode(g: Game): HudMode {
  if (g.status === 'lost') return 'lost';
  if (g.status === 'relief') return g.reliefPhase >= 2 ? 'won' : 'relief';
  return 'play';
}

/** Console row: mission clock, armament, position and (via drawFooter) the right slot. Once the
 *  mission is decided the whole row becomes the after-action report. */
export function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.save();
  ctx.textBaseline = 'middle';
  const y = CONSOLE_TOP, h = CONSOLE_H, mode = hudMode(g), ended = mode === 'won' || mode === 'lost';
  const M = LAYOUT.mission, A = LAYOUT.arms, P = LAYOUT.position;
  cachedLayer(ctx, 'console', mode, 0, y - 8, W, H, c => {
    if (ended) { reportChrome(c, mode === 'won', y, h); return; }
    missionChrome(c, M.x, y, M.w, h, mode === 'play' ? 'RELIEF ETA' : 'MISSION');
    armsChrome(c, A.x, y, A.w, h); consolePanel(c, P.x, y, P.w, h, 'POSITION');
  });
  if (ended) reportModule(ctx, g, mode === 'won', y);
  else { missionModule(ctx, g, M.x, y, M.w, h); armsModule(ctx, g, A.x, y, A.w); positionModule(ctx, g, P.x, y, P.w, h); }
  ctx.restore();
}

/** The controls placard is up only while it teaches: the opening of a mission until every input
 *  has been tried (at least 8 s, at most 25 s), or for 10 s after H. */
export function tutorialActive(g: Game) {
  if (g.status !== 'active') return false;
  if (g.hintReplay && g.hintElapsed < 10) return true;
  const all = g.hintAimed && g.hintFired && g.hintSwitched;
  return g.elapsed < 25 && (g.hintElapsed < 8 || !all);
}

interface KeyRow { keys: string[]; action: string; done: boolean | null; }
/** One keycap row: caps, then the action. `done` false pulses amber (not tried yet), true ticks teal. */
export function keyRow(ctx: CanvasRenderingContext2D, x: number, cy: number, r: KeyRow, rightX: number, size = 7) {
  const pulse = blink(5), hot = r.done === false, done = r.done === true, capH = size + 5;
  let kx = x;
  for (const k of r.keys) {
    const kw = Math.max(capH + 1, measure(ctx, k, size, 800, UI_FONT, 0.6) + 8);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, kx, cy - capH / 2 + 1.2, kw, capH, 2.5); ctx.fill();
    ctx.fillStyle = hot ? `rgba(255,197,80,${0.22 + 0.25 * pulse})` : 'rgba(255,240,215,0.1)'; rr(ctx, kx, cy - capH / 2, kw, capH, 2.5); ctx.fill();
    ctx.strokeStyle = hot ? COLORS.warning : done ? 'rgba(125,240,200,0.7)' : 'rgba(255,240,215,0.32)'; ctx.lineWidth = 1;
    rr(ctx, kx + 0.5, cy - capH / 2 + 0.5, kw - 1, capH - 1, 2.2); ctx.stroke();
    text(ctx, k, kx + kw / 2, cy + 0.5, { size, weight: 800, spacing: 0.6, color: hot ? '#FFE6B0' : UI.text, align: 'center' });
    kx += kw + 3;
  }
  text(ctx, r.action, kx + 3, cy + 0.5, { size: size + 1, weight: 800, spacing: 0.8, color: hot ? COLORS.warning : done ? COLORS.relief : UI.muted, maxW: rightX - (kx + 3) - (done ? 12 : 0) });
  if (done) {
    ctx.strokeStyle = COLORS.relief; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(rightX - 9, cy); ctx.lineTo(rightX - 6, cy + 3); ctx.lineTo(rightX - 1, cy - 3); ctx.stroke();
    ctx.lineCap = 'butt';
  }
}
export const CONTROL_ROWS: ReadonlyArray<{ keys: string[]; action: string; coach?: 'aimed' | 'fired' | 'switched' }> = [
  { keys: ['MOUSE'], action: 'AIM', coach: 'aimed' },
  { keys: ['CLICK'], action: 'FIRE · HOLD', coach: 'fired' },
  { keys: ['SPACE', 'R-CLICK'], action: 'SWAP', coach: 'switched' },
  { keys: ['M', 'H'], action: 'MUTE · HELP' }
];

/** Controls placard for the right console slot: the three core actions, with mute / help on the
 *  tab line. `coach` lights the actions a new player has not tried yet (amber) and ticks the rest. */
export function controlsModule(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, coach: { aimed: boolean; fired: boolean; switched: boolean } | null, chrome = true) {
  ctx.save();
  if (chrome) consolePanel(ctx, x, y, w, h, coach ? 'TRAINING' : 'CONTROLS', 0, coach ? UI.amber : UI.brass);
  ctx.textBaseline = 'middle';
  infoTab(ctx, x + w - 9, y, [['M', UI.text], [' MUTE · ', UI.muted], ['H', UI.text], [' HELP', UI.muted]]);
  let ry = y + 18;
  for (const r of CONTROL_ROWS.slice(0, 3)) {
    keyRow(ctx, x + 10, ry, { keys: r.keys, action: r.action, done: coach && r.coach ? coach[r.coach] : null }, x + w - 10);
    ry += 13.5;
  }
  ctx.restore();
}

/** Right console slot: the controls placard while the opening tutorial runs, then a compact live
 *  kill tally. The victory / defeat report covers this slot, so nothing is drawn there at the end. */
export function drawFooter(ctx: CanvasRenderingContext2D, g: Game) {
  const mode = hudMode(g);
  if (mode === 'won' || mode === 'lost') return;
  const { x, w } = LAYOUT.controls, y = CONSOLE_TOP, h = CONSOLE_H;
  ctx.save();
  ctx.textBaseline = 'middle';
  if (tutorialActive(g)) {
    cachedLayer(ctx, 'footer', 'training', x - 2, y - 6, x + w + 3, y + h + 6, c => consolePanel(c, x, y, w, h, 'TRAINING', 0, UI.amber));
    controlsModule(ctx, x, y, w, h, { aimed: g.hintAimed, fired: g.hintFired, switched: g.hintSwitched }, false);
  } else {
    cachedLayer(ctx, 'footer', 'kills', x - 2, y - 6, x + w + 3, y + h + 6, c => killsChrome(c, x, y, w, h));
    killsModule(ctx, g, x, y, w);
  }
  ctx.restore();
}

// ---- captions: slim top band, out of the main airspace ---------------------------------------
const CRITICAL_CAPS = new Set(['MISSILE HIT', 'TANK SHELL HIT', 'OVERRUN!', 'SATCHEL CHARGE!']);
const THREAT_CAPS = new Set([
  'JET INBOUND', 'GUNSHIP INBOUND', 'COMMANDO DROP', 'BANZAI CHARGE!', 'HEAVY TRANSPORT', 'TROOPS GATHERING', 'GUN OVERHEATED', 'ARMOR!',
  'AIR MINE!', 'TANK AIMING'
]);
const RELIEF_CAPS = new Set(['RELIEF INBOUND', '30 SECONDS', '10 SECONDS']);
let capText = '', capSeenAt = 0, capPrevSim = -1, capPrevTimer = 0;

export function drawCaption(ctx: CanvasRenderingContext2D, g: Game) {
  const simT = g.elapsed + g.statusTimer;
  // Track when this caption first appeared (in sim time) for the slide-in. If frames were not
  // rendered continuously (QA stepping), treat it as already settled.
  if (g.caption && (g.caption !== capText || g.captionTimer > capPrevTimer + 0.05 || simT < capPrevSim)) {
    const continuous = capPrevSim >= 0 && simT > capPrevSim && simT - capPrevSim < 0.1;
    capText = g.caption; capSeenAt = continuous ? simT : simT - 1;
  }
  capPrevSim = simT; capPrevTimer = g.captionTimer;
  // Never over the end-of-mission banners.
  if (!g.caption || g.status === 'lost' || (g.status === 'relief' && g.reliefPhase >= 2)) return;

  const kIn = still() ? 1 : ease((simT - capSeenAt) / 0.22), kOut = clamp(g.captionTimer / 0.35, 0, 1);
  const a = Math.min(kIn, kOut);
  if (a <= 0.01) return;
  const phaseIdx = PHASES.findIndex(p => p.name === g.caption);
  let accent: string = COLORS.friendly, titleCol: string = UI.text;
  if (CRITICAL_CAPS.has(g.caption)) { accent = COLORS.critical; titleCol = '#FF7A99'; }
  else if (THREAT_CAPS.has(g.caption) || phaseIdx >= 0) { accent = COLORS.warning; titleCol = COLORS.warning; }
  else if (RELIEF_CAPS.has(g.caption)) { accent = COLORS.relief; titleCol = COLORS.relief; }

  ctx.save();
  ctx.textBaseline = 'middle';
  const kicker = phaseIdx >= 0 ? `PHASE ${phaseIdx + 1}` : '';
  const tSize = 19, sSize = 11.5, subMax = 460;
  const kw = kicker ? measure(ctx, kicker, 7.5, 800, UI_FONT, 1.4) + 12 : 0;
  const tw = measure(ctx, g.caption, tSize, 900, UI_DISPLAY, 1.4) + (kicker ? kw + 8 : 0);
  const sw = g.captionSub ? Math.min(subMax, measure(ctx, g.captionSub, sSize, 600)) : 0;
  const pw = Math.max(tw, sw) + 44, ph = g.captionSub ? 45 : 30;
  const px = W / 2 - pw / 2, py = 8 - (1 - kIn) * 14;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(6,3,2,0.45)'; rr(ctx, px + 1, py + 3, pw, ph, 6); ctx.fill();
  ctx.fillStyle = 'rgba(18,12,9,0.93)'; rr(ctx, px, py, pw, ph, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(235,203,139,0.5)'; ctx.lineWidth = 1; rr(ctx, px + 0.5, py + 0.5, pw - 1, ph - 1, 5.5); ctx.stroke();
  // accent rails on both ends
  ctx.fillStyle = accent;
  rr(ctx, px + 7, py + 7, 3, ph - 14, 1.5); ctx.fill();
  rr(ctx, px + pw - 10, py + 7, 3, ph - 14, 1.5); ctx.fill();
  let tx = W / 2 - tw / 2;
  const ty = py + 15.5;
  if (kicker) {
    ctx.fillStyle = accent; rr(ctx, tx, ty - 6, kw, 12, 2.5); ctx.fill();
    text(ctx, kicker, tx + kw / 2, ty + 0.5, { size: 7.5, weight: 800, spacing: 1.4, color: UI.ink, align: 'center' });
    tx += kw + 8;
  }
  text(ctx, g.caption, tx, ty + 0.5, { size: tSize, weight: 900, family: UI_DISPLAY, spacing: 1.4, color: titleCol, outline: 'rgba(8,4,2,0.9)', outlineW: 3 });
  if (g.captionSub) text(ctx, g.captionSub, W / 2, py + 33, { size: sSize, weight: 600, color: '#F6EBDA', align: 'center', maxW: subMax });
  ctx.restore();
}

// ---- end-of-mission plates -------------------------------------------------------------------
/** Shared call-to-action pill (title, pause, victory and defeat all use it). While `progress`
 *  is below 1 the button is still arming: its fill sweeps across and the label is dimmed. */
export function drawCtaPill(ctx: CanvasRenderingContext2D, label: string, cx: number, cy: number, accent: string, alpha: number, progress = 1, minW = 210, ph = 32) {
  ctx.save();
  ctx.globalAlpha = alpha; ctx.textBaseline = 'middle';
  const fs = ph >= 32 ? 12.5 : 11.5;
  const tw = measure(ctx, label, fs, 800, UI_FONT, 1.6);
  const pw = Math.max(minW, tw + 64), x = cx - pw / 2, y = cy - ph / 2;
  const ready = progress >= 1;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 1, y + 3, pw, ph, ph / 2); ctx.fill();
  ctx.fillStyle = '#1B130E'; rr(ctx, x, y, pw, ph, ph / 2); ctx.fill();
  ctx.save(); rr(ctx, x, y, pw, ph, ph / 2); ctx.clip();
  if (ready) { ctx.globalAlpha = alpha * (0.16 + 0.1 * blink(3.5)); ctx.fillStyle = accent; ctx.fillRect(x, y, pw, ph); }
  ctx.globalAlpha = alpha; ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x, y, pw, ph * 0.45);
  ctx.restore();
  ctx.strokeStyle = ready ? accent : 'rgba(255,247,234,0.3)'; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, pw - 2, ph - 2, ph / 2 - 1); ctx.stroke();
  if (!ready) {
    // arming: a charge bar fills along the pill's lower lip until the click is live
    const bx = x + ph / 2, bw = pw - ph;
    ctx.fillStyle = 'rgba(255,247,234,0.12)'; rr(ctx, bx, y + ph - 6.5, bw, 2.5, 1.25); ctx.fill();
    ctx.fillStyle = accent; rr(ctx, bx, y + ph - 6.5, Math.max(2.5, bw * clamp(progress, 0, 1)), 2.5, 1.25); ctx.fill();
  }
  const chev = ready ? accent : 'rgba(255,247,234,0.3)';
  ctx.fillStyle = chev;
  for (const side of [-1, 1] as const) {
    const ex = side < 0 ? x + 17 : x + pw - 17;
    ctx.beginPath(); ctx.moveTo(ex - side * 3, cy - 4.5); ctx.lineTo(ex + side * 2, cy); ctx.lineTo(ex - side * 3, cy + 4.5); ctx.closePath(); ctx.fill();
  }
  text(ctx, label, cx, cy + (ready ? 0.5 : -0.5), { size: fs, weight: 800, spacing: 1.6, color: ready ? UI.cta : 'rgba(255,247,234,0.72)', align: 'center' });
  ctx.restore();
}

/** Top-anchored debrief plate, sized to its content. A soft stacked shadow and a brass edge keep
 *  it reading as a deliberate layer even where live aircraft pass behind it. */
function debriefPlate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, accent: string) {
  for (let i = 4; i >= 1; i--) {
    ctx.fillStyle = 'rgba(6,3,2,0.1)'; rr(ctx, x - i * 1.5, y + 2 + i * 0.5, w + i * 3, h + i * 2.5, 10 + i * 1.5); ctx.fill();
  }
  ctx.fillStyle = 'rgba(4,2,1,0.5)'; rr(ctx, x + 1, y + 3, w, h, 10); ctx.fill();
  const fr = ctx.createLinearGradient(0, y, 0, y + h);
  fr.addColorStop(0, UI.brassHi); fr.addColorStop(0.45, UI.brass); fr.addColorStop(1, UI.brassLo);
  ctx.fillStyle = fr; rr(ctx, x, y, w, h, 10); ctx.fill();
  const pl = ctx.createLinearGradient(0, y, 0, y + h);
  pl.addColorStop(0, 'rgba(36,27,21,0.97)'); pl.addColorStop(1, 'rgba(18,12,9,0.97)');
  ctx.fillStyle = pl; rr(ctx, x + 2, y + 2, w - 4, h - 4, 8.5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; rr(ctx, x + 2.5, y + 2.5, w - 5, h - 5, 8); ctx.stroke();
  // accent rail along the top edge
  ctx.fillStyle = accent; rr(ctx, x + 28, y + 2, w - 56, 3, 1.5); ctx.fill();
  rivet(ctx, x + 9, y + 9); rivet(ctx, x + w - 9, y + 9); rivet(ctx, x + 9, y + h - 9); rivet(ctx, x + w - 9, y + h - 9);
}

interface Debrief {
  kicker: string; kickerColor: string; title: string; titleSize: number; titleColor: string; titleOutline: string;
  sub: string; accent: string; cta: string; progress: number; ribbons: ReadonlyArray<(typeof RIBBONS)[number]>;
  alpha: number; rightAlpha: number; drop: number; slam: number;
}
/** Short two-column banner pinned to the top edge: verdict on the left, earned ribbons and the CTA
 *  on the right. Kept under ~86 px so strike jets and the ground stay in full view; the numbers
 *  live in the after-action report on the console below. */
function debriefBanner(ctx: CanvasRenderingContext2D, o: Debrief) {
  const padX = 28, gap = 22, ph = 80, py = 6 - o.drop;
  const kickW = measure(ctx, o.kicker, 8, 800, UI_FONT, 2.6);
  const titleW = measure(ctx, o.title, o.titleSize, 900, UI_DISPLAY, 1.5), subW = measure(ctx, o.sub, 13, 600);
  const leftW = Math.max(kickW, titleW, subW);
  const n = o.ribbons.length, rbW = n <= 2 ? 84 : 70, rbH = n <= 2 ? 16 : 14, rbGap = 12, ribbonsW = n ? n * rbW + (n - 1) * rbGap : 0;
  const ctaW = Math.max(200, measure(ctx, o.cta, 11.5, 800, UI_FONT, 1.6) + 64);
  const rightW = Math.max(ctaW, ribbonsW);
  const pw = padX * 2 + leftW + gap * 2 + rightW, px = W / 2 - pw / 2;
  ctx.globalAlpha = o.alpha;
  debriefPlate(ctx, px, py, pw, ph, o.accent);
  const lx = px + padX + leftW / 2;
  text(ctx, o.kicker, lx, py + 16, { size: 8, weight: 800, spacing: 2.6, color: o.kickerColor, align: 'center' });
  ctx.save(); ctx.translate(lx, py + 41); ctx.scale(o.slam, o.slam);
  text(ctx, o.title, 0, 0, { size: o.titleSize, weight: 900, family: UI_DISPLAY, spacing: 1.5, color: o.titleColor, outline: o.titleOutline, outlineW: 5, align: 'center' });
  ctx.restore();
  text(ctx, o.sub, lx, py + 65, { size: 13, weight: 600, color: UI.text, align: 'center' });
  const dx = px + padX + leftW + gap;
  ctx.fillStyle = 'rgba(235,203,139,0.28)'; ctx.fillRect(dx, py + 14, 1, ph - 28);
  if (o.rightAlpha <= 0.01) return;
  ctx.globalAlpha = o.alpha * o.rightAlpha;
  const rcx = dx + gap + rightW / 2;
  let ctaY = py + ph / 2 + 1;
  if (n) {
    let rx = rcx - ribbonsW / 2;
    for (const r of o.ribbons) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(rx + 1, py + 12 + 2, rbW, rbH);
      drawRibbonBar(ctx, rx, py + 12, rbW, rbH, r.stripes);
      text(ctx, r.label, rx + rbW / 2, py + 36, { size: 7.5, weight: 800, spacing: 1, color: UI.brassHi, align: 'center', maxW: rbW + rbGap - 4 });
      rx += rbW + rbGap;
    }
    ctaY = py + 58;
  }
  drawCtaPill(ctx, o.cta, rcx, ctaY, o.accent, o.alpha * o.rightAlpha, o.progress, ctaW, n ? 27 : 32);
}

export function drawStatus(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status === 'relief' && g.reliefPhase >= 2) drawVictory(ctx, g);
  else if (g.status === 'lost') drawDefeat(ctx, g);
}

function drawVictory(ctx: CanvasRenderingContext2D, g: Game) {
  const t = g.statusTimer - g.reliefBannerAt;
  const k1 = still() ? 1 : ease(t / 0.35);           // verdict drops in with the second strike
  const k2 = still() ? 1 : ease((t - 0.45) / 0.35);  // ribbons + CTA follow once the bombs are falling
  ctx.save();
  ctx.textBaseline = 'middle';
  // A light warm vignette only: the finale stays fully visible.
  const v = ctx.createRadialGradient(W / 2, 250, 280, W / 2, 250, 640);
  v.addColorStop(0, 'rgba(20,12,6,0)'); v.addColorStop(1, `rgba(20,12,6,${0.2 * k1})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, CONSOLE_TOP - 10);
  debriefBanner(ctx, {
    kicker: 'MISSION COMPLETE', kickerColor: UI.brassHi, title: 'RELIEF ARRIVED', titleSize: 34, titleColor: COLORS.relief,
    titleOutline: 'rgba(6,24,20,0.9)', sub: 'You held the ridge for six minutes.', accent: COLORS.relief, cta: 'CLICK TO PLAY AGAIN',
    progress: g.canRestart() ? 1 : clamp(t / 1.4, 0, 0.97), ribbons: RIBBONS.filter(r => g.earnedRibbons.includes(r.id)),
    alpha: k1, rightAlpha: k2, drop: (1 - k1) * 26, slam: 1
  });
  ctx.restore();
}

function drawDefeat(ctx: CanvasRenderingContext2D, g: Game) {
  const t = g.statusTimer;
  const k = still() ? 1 : ease(t / 0.6);
  ctx.save();
  ctx.textBaseline = 'middle';
  // Red grade over the battlefield only (the console stays legible): multiply keeps the burning
  // pit and the dark enemy silhouettes contrasting instead of crushing everything to black.
  // The tint fades out across the bedrock band so there is no hard seam above the console.
  const fieldH = GROUND_Y + 30, tint = `rgb(255,${Math.round(255 - 80 * k)},${Math.round(255 - 92 * k)})`;
  const grade = ctx.createLinearGradient(0, GROUND_Y + 8, 0, CONSOLE_TOP);
  grade.addColorStop(0, tint); grade.addColorStop(1, '#FFFFFF');
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, W, CONSOLE_TOP);
  ctx.globalCompositeOperation = 'source-over';
  const v = ctx.createRadialGradient(W / 2, 240, 220, W / 2, 260, 600);
  v.addColorStop(0, 'rgba(90,0,16,0)'); v.addColorStop(1, `rgba(90,0,16,${0.4 * k})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, fieldH);
  const left = Math.max(0, Math.ceil(MISSION_SECONDS - g.heldFor));
  debriefBanner(ctx, {
    kicker: 'MISSION FAILED', kickerColor: '#FF8FA8', title: 'POSITION LOST', titleSize: 36, titleColor: COLORS.critical,
    titleOutline: 'rgba(30,2,8,0.92)', sub: `Held for ${fmt(g.heldFor)}. Relief was ${fmt(left)} away.`, accent: COLORS.critical,
    cta: 'CLICK TO TRY AGAIN', progress: g.canRestart() ? 1 : clamp(t / 1.2, 0, 0.97), ribbons: [],
    alpha: k, rightAlpha: k, drop: 0, slam: still() ? 1 : 1 + 0.22 * (1 - ease(t / 0.3))
  });
  ctx.restore();
}

/**
 * Status tint for the world only (e.g. the defeat red grade), drawn by the compositor right
 * after drawPlateGrade and BEFORE any unit, so silhouettes keep full contrast on end screens.
 * Round 3 contract: track D moves world-wide status tints here from drawStatus.
 */
export function drawStatusUnderlay(_ctx: CanvasRenderingContext2D, _g: Game) { /* filled by track D */ }
