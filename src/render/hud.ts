// Screen-space HUD: a brass-framed field console bolted into the bedrock strip under the
// desert floor, slim top-band captions, and the victory / defeat debrief plates.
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

/** The console lives in the painted bedrock strip. Its top sits 28 px under the ground line so
 *  feet, shadows, wrecks and the banzai rally tag that hangs just under the ground (to ~GROUND_Y + 26)
 *  all stay clear. */
export const CONSOLE_TOP = GROUND_Y + 28;
export const CONSOLE_H = 88;
export const LAYOUT = {
  mission: { x: 9, w: 236 },
  arms: { x: 253, w: 360 },
  position: { x: 621, w: 170 },
  controls: { x: 799, w: 152 }
} as const;

const still = () => reducedMotion?.matches === true;
const blink = (rate: number) => still() ? 1 : 0.5 + 0.5 * Math.sin(clock * rate);
const fmt = (sec: number) => { const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const ease = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);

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

function rivet(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(x + 0.5, y + 0.7, 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = UI.brass; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.75)'; ctx.beginPath(); ctx.arc(x - 0.6, y - 0.6, 0.8, 0, Math.PI * 2); ctx.fill();
}

/** Brass stencil nameplate riveted into the panel's top-left corner. */
function nameplate(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, tint: string = UI.brass) {
  const w = measure(ctx, label, 7.5, 800, UI_FONT, 1.6) + 12, h = 11;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x, y + 1, w, h, 2); ctx.fill();
  const gr = ctx.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, tint === UI.brass ? UI.brassHi : tint); gr.addColorStop(1, tint === UI.brass ? UI.brass : tint);
  ctx.fillStyle = gr; rr(ctx, x, y, w, h, 2); ctx.fill();
  ctx.textBaseline = 'middle';
  text(ctx, label, x + 6, y + h / 2 + 0.5, { size: 7.5, weight: 800, spacing: 1.6, color: UI.stencil });
  return w;
}

/** A dark gunmetal plate in a brass frame, casting a shadow onto the rock it is bolted into. */
export function consolePanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title = '', alert = 0, tint: string = UI.brass) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,2,0.55)'; rr(ctx, x + 1.5, y + 3.5, w, h, 7); ctx.fill();
  const fr = ctx.createLinearGradient(0, y, 0, y + h);
  fr.addColorStop(0, UI.brassHi); fr.addColorStop(0.35, UI.brass); fr.addColorStop(1, UI.brassLo);
  ctx.fillStyle = fr; rr(ctx, x, y, w, h, 7); ctx.fill();
  const pl = ctx.createLinearGradient(0, y, 0, y + h);
  pl.addColorStop(0, UI.plateTop); pl.addColorStop(1, UI.plateBot);
  ctx.fillStyle = pl; rr(ctx, x + 2.5, y + 2.5, w - 5, h - 5, 5); ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'; rr(ctx, x + 3, y + 3, w - 6, h - 6, 4.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,228,175,0.09)';
  ctx.beginPath(); ctx.moveTo(x + 9, y + 4.5); ctx.lineTo(x + w - 9, y + 4.5); ctx.stroke();
  rivet(ctx, x + 7.5, y + 7.5); rivet(ctx, x + w - 7.5, y + 7.5); rivet(ctx, x + 7.5, y + h - 7.5); rivet(ctx, x + w - 7.5, y + h - 7.5);
  if (title) nameplate(ctx, x + 15, y + 5, title, tint);
  panelAlert(ctx, x, y, w, h, alert);
  ctx.restore();
}

function panelAlert(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number) {
  if (a <= 0.01) return;
  ctx.strokeStyle = `rgba(255,61,110,${Math.min(1, a)})`; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, w - 2, h - 2, 6.5); ctx.stroke();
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
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(x, y, 4.4, 0, Math.PI * 2); ctx.fill();
  if (color) {
    ctx.globalAlpha = 0.35; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 3.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x - 1, y - 1, 1.1, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#3A322B'; ctx.beginPath(); ctx.arc(x, y, 3.3, 0, Math.PI * 2); ctx.fill();
  }
}

interface Tag { label: string; fg: string; bg?: string; line?: string; }
function tag(ctx: CanvasRenderingContext2D, rightX: number, cy: number, t: Tag) {
  const w = measure(ctx, t.label, 7.5, 800, UI_FONT, 1.2) + 10, h = 12, x = rightX - w;
  if (t.bg) { ctx.fillStyle = t.bg; rr(ctx, x, cy - h / 2, w, h, 3); ctx.fill(); }
  if (t.line) { ctx.strokeStyle = t.line; ctx.lineWidth = 1; rr(ctx, x + 0.5, cy - h / 2 + 0.5, w - 1, h - 1, 3); ctx.stroke(); }
  text(ctx, t.label, x + w / 2, cy + 0.5, { size: 7.5, weight: 800, spacing: 1.2, color: t.fg, align: 'center' });
}

// ---- console modules -------------------------------------------------------------------------
function phaseProgress(g: Game, i: number) {
  const s = PHASES[i]!.start, e = PHASES[i + 1]?.start ?? MISSION_SECONDS;
  return clamp((g.elapsed - s) / (e - s), 0, 1);
}

const PIPS = { gap: 4, h: 7, skew: 3 } as const;
function pipPath(ctx: CanvasRenderingContext2D, bx: number, py: number, fx0: number, fx1: number) {
  const { skew, h } = PIPS;
  ctx.beginPath();
  ctx.moveTo(bx + fx0 + skew, py); ctx.lineTo(bx + fx1 + skew, py); ctx.lineTo(bx + fx1, py + h); ctx.lineTo(bx + fx0, py + h); ctx.closePath();
}
function missionChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string) {
  consolePanel(c, x, y, w, h, title);
  lcd(c, x + 10, y + 20, 100, 42);
  const n = PHASES.length, px = x + 10, py = y + h - 19, segW = (w - 20 - PIPS.gap * (n - 1)) / n;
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
  if (lost) panelAlert(ctx, x, y, w, h, 0.55);
  ctx.textBaseline = 'middle';
  const sx = x + 10, sy = y + 20, sw = 100, sh = 42;
  let digits = fmt(remain), col: string = UI.amber;
  if (relief) { digits = fmt(MISSION_SECONDS); col = COLORS.relief; }
  else if (lost) { digits = fmt(g.heldFor); col = COLORS.critical; }
  else if (finalPush) col = blink(7) > 0.5 ? COLORS.relief : UI.text;
  ctx.globalAlpha = 0.07; text(ctx, '8:88', sx + sw / 2, sy + sh / 2 + 4, { size: 28, weight: 800, family: UI_MONO, color: col, align: 'center' });
  ctx.globalAlpha = 1;
  text(ctx, digits, sx + sw / 2, sy + sh / 2 + 4, { size: 28, weight: 800, family: UI_MONO, color: col, align: 'center' });
  text(ctx, relief ? 'HELD' : lost ? 'HELD FOR' : 'T-MINUS', sx + 6, sy + 7.5, { size: 6.5, weight: 800, spacing: 1.2, color: 'rgba(255,214,150,0.42)' });

  const rx = sx + sw + 12, rw = x + w - 12 - rx;
  let l1: string, l2: string, l3: string, c2: string = UI.text, c3: string = UI.muted;
  if (relief) {
    l1 = 'STATUS'; l2 = won ? 'MISSION COMPLETE' : 'RELIEF INBOUND'; c2 = won ? COLORS.relief : UI.amber;
    l3 = won ? 'RELIEF ARRIVED' : 'STRIKE WING ON APPROACH'; c3 = won ? COLORS.relief : UI.muted;
  } else if (lost) {
    l1 = 'STATUS'; l2 = 'POSITION LOST'; c2 = COLORS.critical; l3 = `RELIEF WAS ${fmt(Math.ceil(MISSION_SECONDS - g.heldFor))} AWAY`;
  } else {
    const idx = Math.max(0, g.phaseIndex), next = PHASES[idx + 1];
    l1 = `PHASE ${idx + 1} OF ${PHASES.length}`; l2 = PHASES[idx]!.name;
    l3 = next ? `NEXT IN ${fmt(next.start - g.elapsed)}` : 'FINAL STAND';
    if (!next) c3 = finalPush ? COLORS.relief : UI.amber;
  }
  text(ctx, l1, rx, sy + 6, { size: 7.5, weight: 800, spacing: 1.4, color: UI.muted, maxW: rw });
  text(ctx, l2, rx, sy + 21, { size: 13, weight: 800, spacing: 0.4, color: c2, maxW: rw, family: UI_DISPLAY });
  text(ctx, l3, rx, sy + 36, { size: 7.5, weight: 700, spacing: 1, color: c3, maxW: rw });

  // Phase pips: skewed armour segments, one per phase (wells are in the cached chrome).
  const n = PHASES.length, px = x + 10, py = y + h - 19, ph = PIPS.h, skew = PIPS.skew;
  const segW = (w - 20 - PIPS.gap * (n - 1)) / n;
  const cur = Math.max(0, g.phaseIndex);
  for (let i = 0; i < n; i++) {
    const k = relief ? 1 : phaseProgress(g, i), bx = px + i * (segW + PIPS.gap);
    const seg = (fx0: number, fx1: number) => pipPath(ctx, bx, py, fx0, fx1);
    let fill: string = UI.brass;
    if (relief) fill = COLORS.relief;
    else if (lost && i === cur) fill = COLORS.critical;
    else if (i === cur) fill = UI.amber;
    else if (lost) fill = 'rgba(195,154,86,0.55)';
    if (k > 0) { ctx.fillStyle = fill; seg(0, Math.max(skew, segW * k)); ctx.fill(); }
    if (i === cur && !relief && !lost && k > 0 && k < 1) {
      ctx.fillStyle = `rgba(255,250,230,${0.55 + 0.45 * blink(8)})`; ctx.fillRect(bx + segW * k + skew * 0.5 - 1, py - 1, 2, ph + 2);
    }
  }
}

function heatMeter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, heat: HeatState, warn: number, color: string, active: boolean) {
  const n = 18, gap = 1.5, sw = (w - gap * (n - 1)) / n, v = clamp(heat.value, 0, 1);
  const flash = heat.overheated ? blink(16) : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 2, y - 2, w + 4, h + 4, 3); ctx.fill();
  for (let i = 0; i < n; i++) {
    const t0 = i / n, f = clamp((v - t0) * n, 0, 1), bx = x + i * (sw + gap);
    ctx.fillStyle = 'rgba(255,236,205,0.09)'; ctx.fillRect(bx, y, sw, h);
    if (f <= 0) continue;
    let c = t0 >= 0.86 ? COLORS.heatHot : t0 >= warn ? COLORS.warning : color;
    if (heat.overheated) c = flash > 0.5 ? '#FFFFFF' : COLORS.heatHot;
    ctx.globalAlpha = active || heat.overheated ? 1 : 0.6;
    ctx.fillStyle = c; ctx.fillRect(bx, y, sw * f, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(bx, y, sw * f, 2);
    ctx.globalAlpha = 1;
  }
  // warn threshold notch
  const wx = x + w * warn;
  ctx.fillStyle = UI.brassHi;
  ctx.beginPath(); ctx.moveTo(wx - 3, y - 5); ctx.lineTo(wx + 3, y - 5); ctx.lineTo(wx, y - 1.5); ctx.closePath(); ctx.fill();
}

function weaponChip(ctx: CanvasRenderingContext2D, g: Game, which: WeaponMode, x: number, y: number, w: number, h: number) {
  const playing = g.status === 'active';
  const selected = g.weapon === which, active = selected && playing;
  const heat = which === 'aa' ? g.aaHeat : g.mortarHeat;
  const warn = which === 'aa' ? WEAPONS.aa.warn : WEAPONS.mortar.warn;
  const color = which === 'aa' ? COLORS.friendly : COLORS.mortar;
  const vent = !selected ? g.ventFlash : 0;
  if (active) {
    ctx.globalAlpha = 0.1; ctx.fillStyle = color; rr(ctx, x, y, w, h, 5); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = heat.overheated ? COLORS.heatHot : color; ctx.lineWidth = 1.6; rr(ctx, x + 0.8, y + 0.8, w - 1.6, h - 1.6, 4.5); ctx.stroke();
  }
  if (vent > 0.02) {
    ctx.fillStyle = `rgba(235,248,255,${vent * 0.2})`; rr(ctx, x, y, w, h, 5); ctx.fill();
    ctx.strokeStyle = `rgba(235,248,255,${vent})`; ctx.lineWidth = 1.6; rr(ctx, x + 0.8, y + 0.8, w - 1.6, h - 1.6, 4.5); ctx.stroke();
  }
  lamp(ctx, x + 12, y + 12, active ? (heat.overheated ? COLORS.heatHot : color) : null);
  text(ctx, which === 'aa' ? 'AA GUN' : 'MORTAR', x + 22, y + 12.5, { size: 12.5, weight: 800, spacing: 1, color: active ? UI.text : UI.muted, family: UI_DISPLAY });

  let t: Tag;
  if (g.status === 'relief') t = { label: 'SAFE', fg: COLORS.relief, line: 'rgba(125,240,200,0.6)' };
  else if (g.status === 'lost') t = { label: 'OFFLINE', fg: COLORS.critical, line: 'rgba(255,61,110,0.6)' };
  else if (heat.overheated) t = blink(16) > 0.5 ? { label: 'VENTING', fg: '#FFFFFF', bg: COLORS.heatHot } : { label: 'VENTING', fg: COLORS.heatHot, bg: 'rgba(255,79,56,0.18)', line: COLORS.heatHot };
  else if (vent > 0.08) t = { label: 'VENTED', fg: UI.ink, bg: `rgba(235,248,255,${0.5 + vent * 0.5})` };
  else if (active) t = heat.value > warn ? { label: 'HOT', fg: UI.ink, bg: COLORS.warning } : { label: 'ARMED', fg: UI.ink, bg: color };
  else t = heat.value > 0.03 ? { label: 'COOLING', fg: UI.muted, line: 'rgba(191,169,140,0.45)' } : { label: 'READY', fg: 'rgba(191,169,140,0.8)', line: 'rgba(191,169,140,0.3)' };
  tag(ctx, x + w - 8, y + 12, t);

  heatMeter(ctx, x + 10, y + 28, w - 20, 9, heat, warn, color, active);
  const pct = Math.round(clamp(heat.value, 0, 1) * 100);
  const pc = heat.overheated ? COLORS.heatHot : heat.value > 0.86 ? COLORS.heatHot : heat.value > warn ? COLORS.warning : active ? UI.text : UI.muted;
  text(ctx, 'HEAT', x + 10, y + h - 12, { size: 7, weight: 800, spacing: 1.3, color: UI.muted });
  text(ctx, `${pct}%`, x + 36, y + h - 11.5, { size: 9.5, weight: 800, family: UI_MONO, color: pc });
  text(ctx, which === 'aa' ? 'AIR TARGETS' : 'GROUND TARGETS', x + w - 10, y + h - 12, { size: 7, weight: 800, spacing: 1.1, color: active ? color : 'rgba(191,169,140,0.6)', align: 'right' });
}

function armsChrome(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  consolePanel(c, x, y, w, h, 'ARMAMENT');
  c.textBaseline = 'middle';
  text(c, 'SPACE TO SWAP', x + w - 12, y + 10.5, { size: 7, weight: 800, spacing: 1.2, color: 'rgba(191,169,140,0.75)', align: 'right' });
  const cw = (w - 28) / 2, ch = h - 30;
  for (const cx of [x + 10, x + 18 + cw]) {
    c.fillStyle = UI.well; rr(c, cx, y + 21, cw, ch, 5); c.fill();
    c.strokeStyle = 'rgba(255,236,205,0.13)'; c.lineWidth = 1; rr(c, cx + 0.5, y + 21.5, cw - 1, ch - 1, 4.5); c.stroke();
  }
}
function armsModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  ctx.textBaseline = 'middle';
  const cw = (w - 28) / 2, ch = h - 30;
  weaponChip(ctx, g, 'aa', x + 10, y + 21, cw, ch);
  weaponChip(ctx, g, 'mortar', x + 18 + cw, y + 21, cw, ch);
}

function sandbag(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, rot = 0) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); if (rot) ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, -w / 2, -h / 2 + 1, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fill; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,245,220,0.28)'; rr(ctx, -w / 2 + 2, -h / 2 + 1, w - 4, h * 0.34, h * 0.2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.55)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(0, -h / 2 + 1.2); ctx.lineTo(0, h / 2 - 1.2); ctx.stroke();
  ctx.restore();
}

function positionModule(ctx: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number) {
  const crit = g.integrity === 1 && g.status === 'active';
  const hitFlash = clamp(g.damageVignette, 0, 1);
  panelAlert(ctx, x, y, w, h, crit ? 0.4 + 0.6 * blink(6) : hitFlash * 0.9);
  ctx.textBaseline = 'middle';
  let status = 'INTACT', sc: string = COLORS.relief;
  if (g.status === 'lost' || g.integrity <= 0) { status = 'OVERRUN'; sc = COLORS.critical; }
  else if (g.integrity === 1) { status = 'CRITICAL'; sc = blink(6) > 0.5 ? COLORS.critical : '#FFB3C4'; }
  else if (g.integrity === 2) { status = 'DAMAGED'; sc = COLORS.warning; }
  text(ctx, status, x + w - 12, y + 10.5, { size: 8, weight: 800, spacing: 1.4, color: sc, align: 'right' });

  const slots = 3, gap = 6, sw = (w - 20 - gap * (slots - 1)) / slots, sh = h - 30, sy = y + 21;
  for (let i = 0; i < slots; i++) {
    const sx = x + 10 + i * (sw + gap), up = i < g.integrity;
    ctx.fillStyle = up ? UI.well : 'rgba(70,10,22,0.55)'; rr(ctx, sx, sy, sw, sh, 4); ctx.fill();
    ctx.strokeStyle = up ? (crit ? `rgba(255,61,110,${0.35 + 0.5 * blink(6)})` : 'rgba(255,236,205,0.13)') : 'rgba(255,61,110,0.55)';
    ctx.lineWidth = 1; rr(ctx, sx + 0.5, sy + 0.5, sw - 1, sh - 1, 3.5); ctx.stroke();
    const bw = 14, bh = 9, cx = sx + sw / 2, base = sy + sh - 14;
    if (up) {
      // three-row sandbag emplacement
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, base + bh / 2 + 2, 23, 3, 0, 0, Math.PI * 2); ctx.fill();
      for (let c = 0; c < 3; c++) sandbag(ctx, cx - 1.5 * bw - 1 + c * (bw + 1), base - bh / 2, bw, bh, c === 1 ? UI.bag : '#D0AE6E');
      for (let c = 0; c < 2; c++) sandbag(ctx, cx - bw - 0.5 + c * (bw + 1), base - bh * 1.5 - 0.5, bw, bh, UI.bag);
      sandbag(ctx, cx - bw / 2, base - bh * 2.5 - 1, bw, bh, '#E3C487');
      text(ctx, String(i + 1).padStart(2, '0'), sx + 5, sy + 7.5, { size: 6.5, weight: 800, family: UI_MONO, color: 'rgba(255,214,150,0.45)' });
    } else {
      // blown emplacement: scorched crater, charred bags slumped and scattered, a red strike-through
      text(ctx, 'LOST', cx, sy + 9, { size: 7, weight: 800, spacing: 1.3, color: COLORS.critical, align: 'center' });
      ctx.fillStyle = 'rgba(12,4,3,0.75)'; ctx.beginPath(); ctx.ellipse(cx, base + 3, sw * 0.44, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      sandbag(ctx, cx - 19, base - 1, bw, bh - 2, UI.charred, -0.28);
      sandbag(ctx, cx - 4, base + 1, bw, bh - 2.5, '#5B4734', 0.1);
      sandbag(ctx, cx + 8, base - 4, bw - 2, bh - 2.5, UI.charred, 0.7);
      ctx.strokeStyle = COLORS.critical; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx + 9, sy + 19); ctx.lineTo(sx + sw - 9, sy + sh - 20); ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
}

// ---- public layers (called by src/render.ts) --------------------------------------------------
export function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.save();
  ctx.textBaseline = 'middle';
  const y = CONSOLE_TOP, h = CONSOLE_H, top = GROUND_Y + 9;
  const missionTitle = g.status === 'active' ? 'RELIEF ETA' : 'MISSION';
  cachedLayer(ctx, 'console', missionTitle, 0, top, W, H, c => {
    // Sink the bedrock strip a touch so the bolted-on modules read as one recessed console.
    const sink = c.createLinearGradient(0, top, 0, H);
    sink.addColorStop(0, 'rgba(12,6,4,0)'); sink.addColorStop(0.3, 'rgba(12,6,4,0.28)'); sink.addColorStop(1, 'rgba(12,6,4,0.5)');
    c.fillStyle = sink; c.fillRect(0, top, W, H - top);
    missionChrome(c, LAYOUT.mission.x, y, LAYOUT.mission.w, h, missionTitle);
    armsChrome(c, LAYOUT.arms.x, y, LAYOUT.arms.w, h);
    consolePanel(c, LAYOUT.position.x, y, LAYOUT.position.w, h, 'POSITION');
  });
  missionModule(ctx, g, LAYOUT.mission.x, y, LAYOUT.mission.w, h);
  armsModule(ctx, g, LAYOUT.arms.x, y, LAYOUT.arms.w, h);
  positionModule(ctx, g, LAYOUT.position.x, y, LAYOUT.position.w, h);
  ctx.restore();
}

/** Controls placard: keycaps for every input. `coach` lights the actions a new player has not
 *  tried yet (amber) and ticks the ones they have (teal). */
export function controlsModule(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, coach: { aimed: boolean; fired: boolean; switched: boolean } | null, chrome = true) {
  ctx.save();
  if (chrome) consolePanel(ctx, x, y, w, h, 'CONTROLS', 0, coach ? UI.amber : UI.brass);
  ctx.textBaseline = 'middle';
  const pulse = blink(5);
  const rows: Array<{ keys: string[]; action: string; done: boolean | null }> = [
    { keys: ['MOUSE'], action: 'AIM', done: coach ? coach.aimed : null },
    { keys: ['CLICK'], action: 'FIRE \u00b7 HOLD', done: coach ? coach.fired : null },
    { keys: ['SPACE', 'R-CLICK'], action: 'SWAP', done: coach ? coach.switched : null },
    { keys: ['M', 'H'], action: 'MUTE \u00b7 HELP', done: null }
  ];
  let ry = y + 26;
  for (const r of rows) {
    let kx = x + 12;
    const hot = r.done === false, done = r.done === true;
    for (const k of r.keys) {
      const kw = Math.max(13, measure(ctx, k, 7, 800, UI_FONT, 0.6) + 8);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, kx, ry - 6 + 1.2, kw, 12, 2.5); ctx.fill();
      ctx.fillStyle = hot ? `rgba(255,197,80,${0.22 + 0.25 * pulse})` : 'rgba(255,240,215,0.1)'; rr(ctx, kx, ry - 6, kw, 12, 2.5); ctx.fill();
      ctx.strokeStyle = hot ? COLORS.warning : done ? 'rgba(125,240,200,0.7)' : 'rgba(255,240,215,0.32)'; ctx.lineWidth = 1;
      rr(ctx, kx + 0.5, ry - 5.5, kw - 1, 11, 2.2); ctx.stroke();
      text(ctx, k, kx + kw / 2, ry + 0.5, { size: 7, weight: 800, spacing: 0.6, color: hot ? '#FFE6B0' : UI.text, align: 'center' });
      kx += kw + 3;
    }
    text(ctx, r.action, kx + 3, ry + 0.5, { size: 8, weight: 800, spacing: 0.8, color: hot ? COLORS.warning : done ? COLORS.relief : UI.muted, maxW: x + w - 12 - (kx + 3) - (done ? 10 : 0) });
    if (done) {
      ctx.strokeStyle = COLORS.relief; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x + w - 19, ry); ctx.lineTo(x + w - 16, ry + 3); ctx.lineTo(x + w - 11, ry - 3); ctx.stroke();
      ctx.lineCap = 'butt';
    }
    ry += 14.5;
  }
  ctx.restore();
}

/** Controls placard: the right-most console module, present for the whole run. During the
 *  opening tutorial (or after H) the actions not yet tried pulse amber. */
export function drawFooter(ctx: CanvasRenderingContext2D, g: Game) {
  const all = g.hintAimed && g.hintFired && g.hintSwitched;
  const coach = g.status === 'active' && g.hintElapsed < 14 && (g.hintElapsed < 6 || !all || g.hintReplay);
  const { x, w } = LAYOUT.controls;
  cachedLayer(ctx, 'controls', coach ? 'coach' : 'idle', x - 2, CONSOLE_TOP - 2, x + w + 4, CONSOLE_TOP + CONSOLE_H + 6,
    c => consolePanel(c, x, CONSOLE_TOP, w, CONSOLE_H, 'CONTROLS', 0, coach ? UI.amber : UI.brass));
  controlsModule(ctx, x, CONSOLE_TOP, w, CONSOLE_H, coach ? { aimed: g.hintAimed, fired: g.hintFired, switched: g.hintSwitched } : null, false);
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
  if (!g.caption || g.status === 'lost' || (g.status === 'relief' && g.reliefPhase >= 2)) return;

  const kIn = still() ? 1 : ease((simT - capSeenAt) / 0.22), kOut = clamp(g.captionTimer / 0.35, 0, 1);
  const a = Math.min(kIn, kOut);
  if (a <= 0.01) return;
  const phaseIdx = PHASES.findIndex(p => p.name === g.caption);
  let accent: string = COLORS.friendly, titleCol: string = UI.text;
  if (CRITICAL_CAPS.has(g.caption)) { accent = COLORS.critical; titleCol = '#FF6F91'; }
  else if (THREAT_CAPS.has(g.caption) || phaseIdx >= 0) { accent = COLORS.warning; titleCol = COLORS.warning; }
  else if (RELIEF_CAPS.has(g.caption)) { accent = COLORS.relief; titleCol = COLORS.relief; }

  ctx.save();
  ctx.textBaseline = 'middle';
  const kicker = phaseIdx >= 0 ? `PHASE ${phaseIdx + 1}` : '';
  const tSize = 19, sSize = 12;
  const kw = kicker ? measure(ctx, kicker, 7.5, 800, UI_FONT, 1.4) + 12 : 0;
  const tw = measure(ctx, g.caption, tSize, 900, UI_DISPLAY, 1.4) + (kicker ? kw + 8 : 0);
  const sw = g.captionSub ? Math.min(W - 120, measure(ctx, g.captionSub, sSize, 600)) : 0;
  const pw = Math.max(tw, sw) + 44, ph = g.captionSub ? 47 : 30;
  const px = W / 2 - pw / 2, py = 10 - (1 - kIn) * 14;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(6,3,2,0.4)'; rr(ctx, px + 1, py + 3, pw, ph, 6); ctx.fill();
  ctx.fillStyle = 'rgba(22,15,11,0.86)'; rr(ctx, px, py, pw, ph, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(235,203,139,0.45)'; ctx.lineWidth = 1; rr(ctx, px + 0.5, py + 0.5, pw - 1, ph - 1, 5.5); ctx.stroke();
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
  text(ctx, g.caption, tx, ty + 0.5, { size: tSize, weight: 900, family: UI_DISPLAY, spacing: 1.4, color: titleCol });
  if (g.captionSub) text(ctx, g.captionSub, W / 2, py + 34, { size: sSize, weight: 600, color: '#F1E4CF', align: 'center', maxW: W - 120 });
  ctx.restore();
}

// ---- end-of-mission plates -------------------------------------------------------------------
/** Shared call-to-action pill (title, pause, victory and defeat all use it). While `progress`
 *  is below 1 the button is still arming: its fill sweeps across and the label is dimmed. */
export function drawCtaPill(ctx: CanvasRenderingContext2D, label: string, cx: number, cy: number, accent: string, alpha: number, progress = 1, minW = 210) {
  ctx.save();
  ctx.globalAlpha = alpha; ctx.textBaseline = 'middle';
  const tw = measure(ctx, label, 12.5, 800, UI_FONT, 1.6);
  const pw = Math.max(minW, tw + 64), ph = 32, x = cx - pw / 2, y = cy - ph / 2;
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
    ctx.fillStyle = 'rgba(255,247,234,0.12)'; rr(ctx, bx, y + ph - 7, bw, 2.5, 1.25); ctx.fill();
    ctx.fillStyle = accent; rr(ctx, bx, y + ph - 7, Math.max(2.5, bw * clamp(progress, 0, 1)), 2.5, 1.25); ctx.fill();
  }
  const chev = ready ? accent : 'rgba(255,247,234,0.3)';
  ctx.fillStyle = chev;
  for (const side of [-1, 1] as const) {
    const ex = side < 0 ? x + 18 : x + pw - 18;
    ctx.beginPath(); ctx.moveTo(ex - side * 3, cy - 4.5); ctx.lineTo(ex + side * 2, cy); ctx.lineTo(ex - side * 3, cy + 4.5); ctx.closePath(); ctx.fill();
  }
  text(ctx, label, cx, cy + (ready ? 0.5 : -0.5), { size: 12.5, weight: 800, spacing: 1.6, color: ready ? UI.cta : 'rgba(255,247,234,0.72)', align: 'center' });
  ctx.restore();
}

/** Top-anchored debrief plate, sized to its content. */
function debriefPlate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, accent: string) {
  ctx.fillStyle = 'rgba(6,3,2,0.45)'; rr(ctx, x + 2, y + 4, w, h, 9); ctx.fill();
  ctx.fillStyle = 'rgba(20,14,10,0.88)'; rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(235,203,139,0.55)'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 8.5); ctx.stroke();
  // accent rail along the top edge
  ctx.fillStyle = accent; rr(ctx, x + 24, y, w - 48, 3, 1.5); ctx.fill();
  rivet(ctx, x + 9, y + 9); rivet(ctx, x + w - 9, y + 9); rivet(ctx, x + 9, y + h - 9); rivet(ctx, x + w - 9, y + h - 9);
}

interface Debrief {
  kicker: string; kickerColor: string; title: string; titleSize: number; titleColor: string; titleOutline: string;
  sub: string; accent: string; cta: string; progress: number; ribbons: ReadonlyArray<(typeof RIBBONS)[number]>;
  alpha: number; rightAlpha: number; drop: number; slam: number;
}
/** Short two-column banner pinned to the top edge: verdict on the left, ribbons and the CTA on the
 *  right. Kept under ~88 px so strike jets (y >= 96) and the ground stay in full view. */
function debriefBanner(ctx: CanvasRenderingContext2D, o: Debrief) {
  const padX = 26, gap = 22, ph = 78, py = 8 - o.drop;
  const kickW = measure(ctx, o.kicker, 8, 800, UI_FONT, 2.6);
  const titleW = measure(ctx, o.title, o.titleSize, 900, UI_DISPLAY, 1.5), subW = measure(ctx, o.sub, 13, 600);
  const leftW = Math.max(kickW, titleW, subW);
  const rbW = 56, rbGap = 10, n = o.ribbons.length, ribbonsW = n ? n * rbW + (n - 1) * rbGap : 0;
  const ctaW = Math.max(200, measure(ctx, o.cta, 12.5, 800, UI_FONT, 1.6) + 64);
  const rightW = Math.max(ctaW, ribbonsW);
  const pw = padX * 2 + leftW + gap * 2 + rightW, px = W / 2 - pw / 2;
  ctx.globalAlpha = o.alpha;
  debriefPlate(ctx, px, py, pw, ph, o.accent);
  const lx = px + padX + leftW / 2;
  text(ctx, o.kicker, lx, py + 14, { size: 8, weight: 800, spacing: 2.6, color: o.kickerColor, align: 'center' });
  ctx.save(); ctx.translate(lx, py + 40); ctx.scale(o.slam, o.slam);
  text(ctx, o.title, 0, 0, { size: o.titleSize, weight: 900, family: UI_DISPLAY, spacing: 1.5, color: o.titleColor, outline: o.titleOutline, outlineW: 5, align: 'center' });
  ctx.restore();
  text(ctx, o.sub, lx, py + 64, { size: 13, weight: 600, color: UI.text, align: 'center' });
  const dx = px + padX + leftW + gap;
  ctx.fillStyle = 'rgba(235,203,139,0.28)'; ctx.fillRect(dx, py + 14, 1, ph - 28);
  if (o.rightAlpha <= 0.01) return;
  ctx.globalAlpha = o.alpha * o.rightAlpha;
  const rcx = dx + gap + rightW / 2;
  let ctaY = py + ph / 2 + 1;
  if (n) {
    let rx = rcx - ribbonsW / 2;
    for (const r of o.ribbons) {
      drawRibbonBar(ctx, rx, py + 12, rbW, 10, r.stripes);
      text(ctx, r.label, rx + rbW / 2, py + 29, { size: 7, weight: 800, spacing: 0.9, color: UI.muted, align: 'center', maxW: rbW + rbGap - 4 });
      rx += rbW + rbGap;
    }
    ctaY = py + 56;
  }
  drawCtaPill(ctx, o.cta, rcx, ctaY, o.accent, o.alpha * o.rightAlpha, o.progress, ctaW);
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
  const fieldH = CONSOLE_TOP - 10;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgb(255,${Math.round(255 - 80 * k)},${Math.round(255 - 92 * k)})`;
  ctx.fillRect(0, 0, W, fieldH);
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
