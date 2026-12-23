// Defeat: the stamped field telegram over a slow fall of ash.
import { clamp } from '../../collision.js';
import { COLORS, MISSION_SECONDS, W } from '../../config.js';
import type { Game } from '../../game.js';
import { clock } from '../common.js';
import { cachedLayer } from './layer-cache.js';
import { grainTexture } from './paint.js';
import { drawCtaPill } from './panels.js';
import { paperFace } from './report.js';
import { CONSOLE_TOP, PAPER, TAU, UI_DISPLAY, UI_FONT, UI_TYPE, ease, fmt, measure, rr, still, text } from './theme.js';
import { pressVerb } from '../common.js';

/** Tiny seeded generator for torn edges and ink distress (stable per seed, frame to frame). */
function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/** Rubber-stamp impression baked once per device scale: a double-ruled box and heavy caps in stamp
 *  ink, knocked back unevenly (grain, speckle and a lighter edge) so it reads as ink pressed on paper. */
const stampSprites = new Map<string, { canvas: HTMLCanvasElement; w: number; h: number }>();

/** Logical size of a stamp impression (box plus a 3 px margin for the stroke). */
function stampSize(ctx: CanvasRenderingContext2D, label: string, size: number) {
  return { w: measure(ctx, label, size, 900, UI_DISPLAY, size * 0.06) + size * 1.3 + 6, h: size * 1.7 + 6 };
}

function stampSprite(label: string, size: number, color: string, scale: number) {
  const key = `${label}|${size}|${color}|${scale.toFixed(3)}`;
  const hit = stampSprites.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d');
  if (!x) return null;
  const sp = size * 0.06, m = 3, { w, h } = stampSize(x, label, size), bw = w - m * 2, bh = h - m * 2;
  canvas.width = Math.ceil(w * scale); canvas.height = Math.ceil(h * scale);
  x.scale(scale, scale);
  x.strokeStyle = color; x.lineJoin = 'round';
  x.lineWidth = size * 0.12; rr(x, m + size * 0.06, m + size * 0.06, bw - size * 0.12, bh - size * 0.12, size * 0.16); x.stroke();
  x.lineWidth = size * 0.045; rr(x, m + size * 0.24, m + size * 0.24, bw - size * 0.48, bh - size * 0.48, size * 0.08); x.stroke();
  x.textBaseline = 'middle';
  text(x, label, w / 2, h / 2 + size * 0.05, { size, weight: 900, family: UI_DISPLAY, spacing: sp, color, align: 'center' });
  // distress: uneven pressure, paper grain and dry speckle knock the ink back
  x.globalCompositeOperation = 'destination-out';
  const press = x.createLinearGradient(0, 0, w, h);
  press.addColorStop(0, 'rgba(0,0,0,0)'); press.addColorStop(0.55, 'rgba(0,0,0,0.04)'); press.addColorStop(1, 'rgba(0,0,0,0.2)');
  x.fillStyle = press; x.fillRect(0, 0, w, h);
  const src = grainTexture();
  const pat = src ? x.createPattern(src, 'repeat') : null;
  if (pat) {
    if (typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix([1.4, 0, 0, 0.9, size * 3.1, size * 1.7]));
    x.globalAlpha = 0.55; x.fillStyle = pat; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
  }
  const rnd = seeded(label.length * 31 + Math.round(size));
  x.fillStyle = '#000';
  for (let i = 0; i < Math.round(w * h / 45); i++) { x.beginPath(); x.arc(rnd() * w, rnd() * h, 0.25 + rnd() * rnd() * 1.0, 0, TAU); x.fill(); }
  const out = { canvas, w, h };
  if (stampSprites.size >= 4) stampSprites.clear(); // two stamps per scale; drop old scales
  stampSprites.set(key, out);
  return out;
}

/** Strike a stamp centred on (cx, cy): rotated by `angle`, multiplied into the paper like real ink. */
export function inkStamp(ctx: CanvasRenderingContext2D, label: string, cx: number, cy: number, size: number, angle: number, color: string, alpha: number, scale = 1) {
  const m = ctx.getTransform(), sprite = stampSprite(label, size, color, Math.max(1, Math.hypot(m.a, m.b)));
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(angle); ctx.scale(scale, scale);
  ctx.globalAlpha *= alpha; ctx.globalCompositeOperation = 'multiply';
  if (sprite) ctx.drawImage(sprite.canvas, -sprite.w / 2, -sprite.h / 2, sprite.w, sprite.h);
  else text(ctx, label, 0, 0, { size, weight: 900, family: UI_DISPLAY, color, align: 'center' });
  ctx.restore();
}

/** Paper slip outline: straight top and sides, a torn bottom edge (stable per seed). */
function tornSlip(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, dx = 0, dy = 0) {
  const rnd = seeded(seed);
  ctx.beginPath();
  ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + w + dx, y + dy); ctx.lineTo(x + w + dx, y + h + dy);
  for (let px = x + w; px > x + 3;) {
    px -= 3 + rnd() * 6;
    ctx.lineTo(Math.max(x, px) + dx, y + h + dy + (rnd() - 0.35) * 4.2);
  }
  ctx.lineTo(x + dx, y + h + dy); ctx.closePath();
}

interface DefeatLayout {
  px: number; py: number; pw: number; ph: number; stampX: number; stampY: number; textX: number; lines: string[];
  header: string; headerR: string; ctaX: number; ctaW: number; divX: number;
}

const TEL = { padX: 18, gap: 18, stamp: 22, line: 10, ph: 60 } as const;

/** Computed once per fall: the story is fixed the moment the position is lost. */
let cachedLayout: DefeatLayout | null = null;
let cachedHeldFor = -1;
function defeatLayout(ctx: CanvasRenderingContext2D, g: Game): DefeatLayout {
  if (!cachedLayout || cachedHeldFor !== g.heldFor) { cachedHeldFor = g.heldFor; cachedLayout = computeLayout(ctx, g); }
  return cachedLayout;
}
function computeLayout(ctx: CanvasRenderingContext2D, g: Game): DefeatLayout {
  const st = overrunParts(g);
  const lines = st.by ? [`OVERRUN BY ${st.by.toUpperCase()}.`, `${st.left} SHORT OF RELIEF. STOP.`] : ['THE RIDGE HAS FALLEN.', `${st.left} SHORT OF RELIEF. STOP.`];
  const lineW = Math.max(...lines.map(l => measure(ctx, l, TEL.line, 700, UI_TYPE, 0.2)));
  const stampW = stampSize(ctx, 'POSITION LOST', TEL.stamp).w - 4;
  const ctaW = Math.max(196, measure(ctx, `${pressVerb()} TO TRY AGAIN`, 11.5, 800, UI_FONT, 1.6) + 64);
  const pw = Math.round(TEL.padX * 2 + stampW + 14 + lineW + TEL.gap * 2 + ctaW), ph = TEL.ph;
  const px = Math.round(W / 2 - pw / 2), py = 0;
  const stampX = px + TEL.padX + stampW / 2, textX = px + TEL.padX + stampW + 14, divX = textX + lineW + TEL.gap;
  return {
    px, py, pw, ph, stampX, stampY: py + 38, textX, lines, ctaX: divX + TEL.gap + ctaW / 2, ctaW, divX,
    header: 'FIELD TELEGRAM · FLASH PRIORITY', headerR: `RIDGE 412 · HELD ${fmt(g.heldFor)}`
  };
}

/** The telegram slip (baked): aged opaque paper pinned flush under the top of the frame (nothing can show
 *  above or through it), a torn lower edge, the printed header and rules, and the typed message. The stamp
 *  is struck per frame on top. */
function telegramPlate(c: CanvasRenderingContext2D, L: DefeatLayout) {
  const { px, pw, ph } = L, seed = 412, top = L.py - 12, sh = ph + 12;
  // soft cast shadow following the torn edge, then a crisp contact line
  for (let i = 4; i >= 1; i--) { c.fillStyle = 'rgba(8,2,2,0.11)'; tornSlip(c, px - i, top, pw + i * 2, sh + i * 1.2, seed, 0, 1 + i); c.fill(); }
  c.fillStyle = 'rgba(8,2,2,0.5)'; tornSlip(c, px, top, pw, sh, seed, 0.6, 1.6); c.fill();
  tornSlip(c, px, top, pw, sh, seed); paperFace(c, px, top, pw, sh + 4, seed);
  // the torn fibres catch a little light, and a scorch line runs along the tear
  c.strokeStyle = 'rgba(92,48,16,0.55)'; c.lineWidth = 1.2; tornSlip(c, px, top, pw, sh, seed); c.stroke();
  const py = L.py;
  c.textBaseline = 'middle';
  const hx0 = px + TEL.padX, hx1 = L.divX - 4;
  text(c, L.header, hx0, py + 9.5, { size: 8.5, weight: 800, family: UI_TYPE, spacing: 0.6, color: PAPER.head, maxW: (hx1 - hx0) * 0.56 });
  text(c, L.headerR, hx1, py + 9.5, { size: 8.5, weight: 800, family: UI_TYPE, spacing: 0.6, color: PAPER.head, align: 'right' });
  c.fillStyle = PAPER.rule; c.fillRect(hx0, py + 15.5, hx1 - hx0, 1); c.fillRect(hx0, py + 18, hx1 - hx0, 0.6);
  L.lines.forEach((l, i) => text(c, l, L.textX, py + 31.5 + i * 13.5, { size: TEL.line, weight: 700, family: UI_TYPE, spacing: 0.2, color: PAPER.ink }));
  // the CTA sits in its own field, ruled off like the reply slot of the form
  c.fillStyle = PAPER.rule; c.fillRect(L.divX, py + 8, 1, ph - 14);
  text(c, 'REPLY', L.ctaX, py + 9.5, { size: 8, weight: 800, family: UI_TYPE, spacing: 1.4, color: PAPER.head, align: 'center' });
}

function defeatTelegram(ctx: CanvasRenderingContext2D, g: Game, alpha: number, drop: number, stampK: number, progress: number) {
  const L = defeatLayout(ctx, g);
  // Opaque paper: anything flying past goes cleanly behind the slip. The drop only slides the blit.
  ctx.globalAlpha = alpha;
  cachedLayer(ctx, 'debrief', `lost|${L.px}|${L.pw}|${L.lines.join('/')}|${L.headerR}`, L.px - 8, 0, L.px + L.pw + 8, L.py + L.ph + 12, c => telegramPlate(c, L), -drop);
  if (stampK > 0.01) inkStamp(ctx, 'POSITION LOST', L.stampX, L.stampY - drop, TEL.stamp, -0.05, PAPER.stamp, alpha * Math.min(1, stampK * 1.4), 1 + 0.75 * (1 - stampK));
  ctx.globalAlpha = alpha;
  drawCtaPill(ctx, `${pressVerb()} TO TRY AGAIN`, L.ctaX, L.py - drop + 37, COLORS.critical, alpha, progress, L.ctaW, 30);
  ctx.globalAlpha = 1;
}

/** Who took the ridge, read off the field as it falls (the armor, the charge, the infantry or the
 *  gunships the player can see in the frame), and how far short of relief. Fixed once read. */
let story = { heldFor: -1, by: '', left: '' };

function overrunParts(g: Game): { by: string; left: string } {
  if (story.heldFor === g.heldFor && story.left) return story;
  const left = fmt(Math.max(0, Math.ceil(MISSION_SECONDS - g.heldFor)));
  const tanks = g.tanks.some(t => t.alive);
  const charge = g.banzai.some(b => !b.resolved && b.committed);
  const infantry = g.troopers.filter(t => t.alive && !t.commando && (t.state === 'walking' || t.state === 'rallied' || t.state === 'windup' || t.state === 'charging' || t.state === 'climbing')).length;
  const gunships = g.aircraft.some(a => a.alive && a.kind === 'helicopter' && a.variant === 'gunship' && a.state !== 'dying');
  const by: string[] = [];
  if (tanks) by.push('armor');
  if (charge) by.push('a banzai charge');
  else if (infantry >= 2) by.push('infantry');
  if (by.length < 2 && gunships) by.push('gunships');
  story = { heldFor: g.heldFor, by: by.join(' and '), left };
  return story;
}

/** Ash settling over the lost ridge: sparse soot flakes drifting slowly down through the frame (a held,
 *  slowed beat after the fall), a few pale cinders among them and the odd dying ember. Deterministic per
 *  flake, axis-aligned quads only (no per-flake state changes beyond colour). */
function ashfall(ctx: CanvasRenderingContext2D, k: number) {
  const n = 40, span = CONSOLE_TOP - 4, t = still() ? 0 : clock;
  for (let i = 0; i < n; i++) {
    const r1 = (i * 0.6180339887) % 1, r2 = (i * 0.7548776662 + 0.31) % 1, r3 = (i * 0.5698402910 + 0.77) % 1;
    const y = (r1 * span + t * (6 + r2 * 8)) % span;
    const x = ((r3 * (W + 40) + Math.sin(t * 0.5 + i * 1.7) * 9 - t * (3 + r1 * 4)) % (W + 40) + (W + 40)) % (W + 40) - 20;
    const kind = i % 10 === 0 ? 2 : i % 3 === 0 ? 1 : 0, fade = Math.min(1, y / 50, (span - y) / 50);
    const s = kind === 2 ? 1.3 : 1.4 + r2 * 1.8, tilt = Math.sin(t * (0.7 + r1) + i * 2.3) * 0.8;
    ctx.globalAlpha = k * fade * (kind === 2 ? 0.9 : kind === 1 ? 0.45 : 0.7);
    ctx.fillStyle = kind === 2 ? '#FFB066' : kind === 1 ? '#BCAFA8' : '#2A1A1C';
    // a tumbling flake: a thin quad whose depth flips as it turns
    ctx.beginPath();
    ctx.moveTo(x - s, y - tilt * s * 0.5); ctx.lineTo(x + s * 0.3, y - s * 0.55); ctx.lineTo(x + s, y + tilt * s * 0.5); ctx.lineTo(x - s * 0.2, y + s * 0.5);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

let vignette: CanvasGradient | null = null;

export function drawDefeat(ctx: CanvasRenderingContext2D, g: Game) {
  const t = g.statusTimer;
  const k = still() ? 1 : ease(t / 0.6);
  const ks = still() ? 1 : clamp((t - 0.35) / 0.22, 0, 1);  // the stamp comes down once the slip has landed
  ctx.save();
  ctx.textBaseline = 'middle';
  // The grade itself lives in drawStatusUnderlay (terrain only). Over the units: a heavier, colder edge
  // vignette that holds the frame still, and ash settling through it.
  if (!vignette) {
    vignette = ctx.createRadialGradient(W / 2, 290, 240, W / 2, 300, 640);
    vignette.addColorStop(0, 'rgba(24,4,8,0)'); vignette.addColorStop(1, 'rgba(24,4,8,0.42)');
  }
  ctx.globalAlpha = k; ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, CONSOLE_TOP - 10); ctx.globalAlpha = 1;
  ashfall(ctx, k);
  defeatTelegram(ctx, g, k, (1 - k) * 30, ease(ks), g.canRestart() ? 1 : clamp(t / 1.2, 0, 0.97));
  ctx.restore();
}

export function resetStampCache() { stampSprites.clear(); cachedLayout = null; }
