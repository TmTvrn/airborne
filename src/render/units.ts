// Hostile and friendly units plus their in-world threat telegraphs.
//
// Colour language: hostiles keep the painted desert camo but wear a crisp ink outline, a
// red-orange under-rim (a pale warm rim at dusk, where red melts into the sky), red insignia
// and blinking red strobes; friendlies wear teal/cyan. Every threat to the pit (jet lock, tank
// aim, incoming rounds, banzai, commando, air mine) speaks one telegraph language: red dashed
// lines, rings and painted hazard plates over a dark underlay, so they survive busy frames.
import { assets, type Sprite } from '../assets.js';
import { BUNKER, BUNKER_RADIUS, COLORS, GROUND_Y, KNOLL_FOOT_X, PIVOT, UNITS, W, groundAt } from '../config.js';
import { clamp, lerp } from '../collision.js';
import type { Game } from '../game.js';
import type { Aircraft, AirMine, EnemyProjectile, Jet, Tank, Trooper } from '../types.js';
import { TAU, FONT_DISPLAY, clock, pos, duskFilter, drawAlertDiamond, drawSprite, fract, getPuff, puffCache, reducedMotion, star } from './common.js';

// ---- palette & timing helpers ------------------------------------------------------------
const INK = '#120A07';             // outline / underlay ink
const INSIGNIA = '#D92A1A';        // painted hostile red
const DANGER = COLORS.critical;    // telegraph red
const AMBER = COLORS.warning;      // wind-up amber
const CREAM = '#FFF4E6';
const UNDERLAY = 'rgba(18,6,8,0.58)';
const PLATE = 'rgba(22,10,10,0.9)'; // dark telegraph plate
const DUSK_RIM = '#FFE2A6';        // pale warm rim light that separates hostiles from a magenta/orange sky

const still = () => reducedMotion?.matches === true;
/** Smooth 0..1 pulse; steady when the player prefers reduced motion. */
function pulse(rate: number, phase = 0) { return still() ? 0.75 : 0.5 + 0.5 * Math.sin(clock * rate + phase); }
/** Hard on/off blink: lit for `duty` of each period. Always lit under reduced motion. */
function blink(rate: number, duty = 0.5, phase = 0) { if (still()) return true; const t = (clock * rate + phase) % 1; return (t < 0 ? t + 1 : t) < duty; }

function hexRgb(h: string): [number, number, number] { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
function mixHex(a: string, b: string, k: number) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${Math.round(lerp(A[0], B[0], k))},${Math.round(lerp(A[1], B[1], k))},${Math.round(lerp(A[2], B[2], k))})`;
}

// ---- cached sprite layers ----------------------------------------------------------------
// Each painted sprite is pre-composited once into offscreen layers (stored in the shared
// puffCache so a context restore rebuilds them): the base (ink outline + coloured under-rim +
// body with painted insignia), a dusk variant (pale rim + dusk-graded body), a charred body,
// and the hit flash pair: a bright outer outline ring and a tinted body that is added on top.
type UnitName = 'heli' | 'transport' | 'jet' | 'tank';
type Livery = 'hostile' | 'gunship' | 'friendly';
type Layer = 'base' | 'body' | 'dusk' | 'char' | 'ring' | 'tint';
const SS = 2, PAD = 4;
const LIVERY_FILTER: Record<Livery, string> = {
  hostile: 'contrast(1.12) saturate(1.08) brightness(0.93)',
  gunship: 'brightness(0.66) contrast(1.3) saturate(0.8)',
  friendly: 'hue-rotate(172deg) saturate(1.05) brightness(1.08) contrast(1.12)'
};

function layerCanvas(s: Sprite): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = Math.ceil((s.w + PAD * 2) * SS); c.height = Math.ceil((s.h + PAD * 2) * SS);
  const x = c.getContext('2d');
  x?.setTransform(SS, 0, 0, SS, (s.w / 2 + PAD) * SS, (s.h / 2 + PAD) * SS);
  return [c, x];
}

function silhouette(s: Sprite, color: string) {
  const [c, x] = layerCanvas(s);
  if (x) {
    x.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-in';
    x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

function roundel(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, friendly: boolean) {
  x.fillStyle = INK; x.beginPath(); x.arc(cx, cy, r + 0.9, 0, TAU); x.fill();
  x.fillStyle = friendly ? '#EFFBFF' : '#FFE6C4'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
  x.fillStyle = friendly ? '#2FB8D3' : INSIGNIA; x.beginPath(); x.arc(cx, cy, r * 0.74, 0, TAU); x.fill();
  x.fillStyle = friendly ? '#EFFBFF' : '#FFD24D'; star(x, cx, cy, r * 0.62);
}

/** Painted insignia, clipped to the sprite by the caller's source-atop composite. */
function paintMarkings(x: CanvasRenderingContext2D, name: UnitName, w: number, h: number, livery: Livery) {
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * h;
  const friendly = livery === 'friendly';
  const main = friendly ? '#36C6DE' : INSIGNIA;
  const band = (u0: number, v0: number, u1: number, v1: number, col: string) => { x.fillStyle = col; x.fillRect(X(u0), Y(v0), X(u1) - X(u0), Y(v1) - Y(v0)); };
  if (name === 'heli') {
    band(0.855, -0.1, 1.1, 0.25, main); band(0.855, 0.25, 1.1, 0.29, INK);           // fin flash
    band(0.775, 0.1, 0.83, 0.7, INK); band(0.785, 0.1, 0.82, 0.7, main);           // tail-boom band
    roundel(x, X(0.685), Y(0.45), 3.3, friendly);
    if (livery === 'gunship') {
      // red shark mouth with white teeth on the nose
      x.fillStyle = main; x.beginPath(); x.moveTo(X(0.0), Y(0.64)); x.lineTo(X(0.17), Y(0.66)); x.lineTo(X(0.14), Y(0.8)); x.lineTo(X(0.0), Y(0.84)); x.closePath(); x.fill();
      x.strokeStyle = '#FFF4E6'; x.lineWidth = 0.8; x.beginPath();
      for (let i = 0; i <= 6; i++) x.lineTo(X(0.015 + i * 0.022), Y(i % 2 ? 0.75 : 0.69));
      x.stroke();
    }
  } else if (name === 'jet') {
    band(0.78, -0.1, 1.1, 0.19, main); band(0.78, 0.19, 1.1, 0.25, INK);              // fin flash
    band(-0.1, 0.3, 0.075, 1.1, main);                                                // radome
    band(0.075, 0.3, 0.09, 1.1, INK);
    roundel(x, X(0.76), Y(0.61), 2.9, friendly);
  } else if (name === 'transport') {
    band(0.82, -0.1, 1.1, 0.16, main); band(0.82, 0.16, 1.1, 0.205, INK);            // fin flash
    band(0.82, 0.205, 1.1, 0.245, main);
    band(-0.1, 0.4, 0.035, 1.1, main);                                                // nose cap
    roundel(x, X(0.695), Y(0.655), 5, friendly);
  } else {
    band(0.2, 0.335, 0.8, 0.375, INK); band(0.2, 0.345, 0.8, 0.368, main);            // turret band
    band(0.16, 0.585, 0.93, 0.645, INK); band(0.16, 0.595, 0.93, 0.635, main);        // hull stripe
    roundel(x, X(0.375), Y(0.255), 3.3, friendly);
  }
}

function buildRim(s: Sprite, rimColor: string) {
  const [c, x] = layerCanvas(s);
  if (!x) return c;
  const rim = silhouette(s, rimColor), ink = silhouette(s, INK);
  x.setTransform(1, 0, 0, 1, 0, 0);
  // Rim light biased downward (lit from the burning desert below), then a crisp ink outline.
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; x.drawImage(rim, Math.cos(a) * 2.1 * SS, (Math.sin(a) * 2.1 + 1.1) * SS); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; x.drawImage(ink, Math.cos(a) * 1.3 * SS, Math.sin(a) * 1.3 * SS); }
  return c;
}

/** Bright outline ring hugging the outside of the ink outline (the body itself stays visible). */
function buildFlashRing(s: Sprite) {
  const [c, x] = layerCanvas(s);
  if (!x) return c;
  const white = silhouette(s, '#FFFFFF');
  x.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; x.drawImage(white, Math.cos(a) * 3.1 * SS, Math.sin(a) * 3.1 * SS); }
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; x.drawImage(white, Math.cos(a) * 1.3 * SS, Math.sin(a) * 1.3 * SS); }
  x.drawImage(white, 0, 0);
  return c;
}

function unitLayer(name: UnitName, s: Sprite, livery: Livery, layer: Layer): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `unit:${name}:${livery}:${layer}`;
  const hit = puffCache.get(key);
  if (hit) return hit;
  let c: HTMLCanvasElement;
  if (layer === 'base' || layer === 'dusk') {
    // Outline + rim + body. The dusk variant swaps the red rim for a pale warm one and grades the body.
    const body = unitLayer(name, s, livery, 'body');
    const rim = layer === 'base' ? (livery === 'friendly' ? '#6FE6F5' : '#FF4A22') : (livery === 'friendly' ? '#B4F5FF' : DUSK_RIM);
    c = buildRim(s, rim);
    const x = c.getContext('2d');
    if (x && body) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      if (layer === 'dusk') x.filter = duskFilter(1);
      x.drawImage(body, 0, 0);
      x.filter = 'none';
    }
  } else if (layer === 'ring') c = buildFlashRing(s);
  else if (layer === 'body') {
    const [cc, x] = layerCanvas(s); c = cc;
    if (x) {
      x.filter = LIVERY_FILTER[livery];
      x.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
      x.filter = 'none'; x.globalCompositeOperation = 'source-atop';
      paintMarkings(x, name, s.w, s.h, livery);
    }
  } else if (layer === 'tint') {
    // The body's own shading lifted toward white: added on top, darks stay darker than lights,
    // so panel lines, windows and insignia keep reading through the flash.
    const body = unitLayer(name, s, livery, 'body');
    const [cc, x] = layerCanvas(s); c = cc;
    if (x && body) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(body, 0, 0);
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = 'rgba(255,250,236,0.34)'; x.fillRect(0, 0, c.width, c.height);
    }
  } else {
    const body = unitLayer(name, s, livery, 'body');
    const [cc, x] = layerCanvas(s); c = cc;
    if (x && body) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.filter = 'brightness(0.26) saturate(0.35) contrast(1.6)';
      x.drawImage(body, 0, 0);
    }
  }
  puffCache.set(key, c);
  return c;
}

/** Draws a cached unit sprite centred at the origin: outlined base, dusk variant, char and hit flash. */
function drawUnit(ctx: CanvasRenderingContext2D, name: UnitName, s: Sprite, livery: Livery, flash: number, dusk: number, char = 0) {
  const base0 = unitLayer(name, s, livery, 'base');
  if (!base0) { drawSprite(ctx, s, flash, dusk); return; }
  const x0 = -(s.w / 2 + PAD), y0 = -(s.h / 2 + PAD), cw = base0.width / SS, ch = base0.height / SS;
  const base = ctx.globalAlpha;
  const over = (layer: Layer, k: number) => {
    const c = unitLayer(name, s, livery, layer);
    if (!c || k <= 0.01) return;
    ctx.globalAlpha = base * clamp(k, 0, 1); ctx.drawImage(c, x0, y0, cw, ch);
  };
  // At full dusk the dusk layer covers the base completely: draw only it.
  if (dusk < 0.97) ctx.drawImage(base0, x0, y0, cw, ch);
  if (dusk > 0.05) over('dusk', dusk >= 0.97 ? 1 : dusk);
  if (char > 0) over('char', char);
  if (flash > 0.02) {
    // Hit flash: additive tint over the visible sprite (shape stays readable) + a bright outline.
    const k = clamp(flash, 0, 1);
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    over('tint', k * (still() ? 0.35 : 0.62));
    ctx.globalCompositeOperation = prev;
    over('ring', Math.min(1, k * 1.8));
  }
  ctx.globalAlpha = base;
}

// ---- small shared glyphs -------------------------------------------------------------------
/** Blinking navigation strobe: a solid lamp that flares on a short duty cycle. */
function strobe(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number, lamp = '#FF2A1C', glow = 'rgba(255,48,28,0.95)') {
  const on = blink(1.35, 0.34, phase);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
  ctx.fillStyle = on ? '#FFF4EA' : lamp; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill();
  if (on) {
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getPuff(glow), x - 10, y - 10, 20, 20);
    ctx.globalCompositeOperation = prev;
  }
}

/** Crisp layered flame cone pointing along +x (no per-frame gradients). */
function flameCone(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, thick: number, outer: string, inner: string, core: string) {
  const cone = (l: number, t: number) => {
    ctx.beginPath(); ctx.moveTo(x, y - t);
    ctx.quadraticCurveTo(x + l * 0.55, y - t * 0.85, x + l, y);
    ctx.quadraticCurveTo(x + l * 0.55, y + t * 0.85, x, y + t);
    ctx.closePath(); ctx.fill();
  };
  ctx.fillStyle = outer; cone(len, thick);
  ctx.fillStyle = inner; cone(len * 0.66, thick * 0.66);
  ctx.fillStyle = core; cone(len * 0.34, thick * 0.4);
}

/**
 * Painted stencil warning plate: a riveted steel triangle in an ink frame with a drop shadow,
 * chipped and scratched paint, and a sprayed stencil "!" (bar split by a stencil bridge).
 * `rot` lets it sway like a hung sign. Vector only (no sprite draws).
 */
function hazard(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, mark = '#FFF8EE', rot = 0) {
  ctx.save();
  ctx.translate(x, y); if (rot) ctx.rotate(rot);
  const tri = (rr: number, dx = 0, dy = 0) => { ctx.beginPath(); ctx.moveTo(dx, dy - rr); ctx.lineTo(dx + rr * 1.1, dy + rr * 0.76); ctx.lineTo(dx - rr * 1.1, dy + rr * 0.76); ctx.closePath(); };
  ctx.lineJoin = 'round';
  // drop shadow + iron frame
  tri(r, 2.2, 3.2); ctx.fillStyle = 'rgba(10,4,4,0.42)'; ctx.fill(); ctx.strokeStyle = 'rgba(10,4,4,0.42)'; ctx.lineWidth = 6; ctx.stroke();
  tri(r); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#5B4D45'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.fillStyle = fill; ctx.fill();
  // paint wear, clipped to the plate: lit upper edge, shaded base, chips and scratches
  ctx.save(); tri(r - 1.2); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-r * 1.2, r * 0.42, r * 2.4, r * 0.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-r * 0.92, r * 0.62); ctx.lineTo(0, -r * 0.86); ctx.lineTo(r * 0.5, -r * 0.08); ctx.stroke();
  ctx.fillStyle = 'rgba(70,56,48,0.85)';
  ctx.beginPath();
  ctx.moveTo(r * 0.66, r * 0.4); ctx.lineTo(r * 0.86, r * 0.5); ctx.lineTo(r * 0.7, r * 0.66); ctx.closePath();
  ctx.moveTo(-r * 0.5, -r * 0.1); ctx.lineTo(-r * 0.36, -r * 0.24); ctx.lineTo(-r * 0.32, -r * 0.06); ctx.closePath();
  ctx.moveTo(-r * 0.2, r * 0.62); ctx.lineTo(-r * 0.04, r * 0.58); ctx.lineTo(-r * 0.1, r * 0.72); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,14,10,0.35)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-r * 0.62, r * 0.28); ctx.lineTo(-r * 0.3, r * 0.4); ctx.moveTo(r * 0.3, r * 0.1); ctx.lineTo(r * 0.6, r * 0.02); ctx.stroke();
  ctx.restore();
  // rivets
  ctx.fillStyle = '#D9CBB4'; ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
  for (const [rx, ry] of [[0, -r * 0.58], [r * 0.7, r * 0.5], [-r * 0.7, r * 0.5]] as const) { ctx.beginPath(); ctx.arc(rx, ry, Math.max(1.2, r * 0.075), 0, TAU); ctx.fill(); ctx.stroke(); }
  // stencil "!": tapered bar with a stencil bridge, then the dot
  const bw = r * 0.26;
  ctx.fillStyle = mark;
  ctx.beginPath();
  ctx.moveTo(-bw / 2, -r * 0.42); ctx.lineTo(bw / 2, -r * 0.42); ctx.lineTo(bw * 0.36, -r * 0.1); ctx.lineTo(-bw * 0.36, -r * 0.1); ctx.closePath();
  ctx.moveTo(-bw * 0.33, -r * 0.03); ctx.lineTo(bw * 0.33, -r * 0.03); ctx.lineTo(bw * 0.2, r * 0.24); ctx.lineTo(-bw * 0.2, r * 0.24); ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.arc(0, r * 0.45, bw * 0.5, 0, TAU); ctx.fill();
  ctx.restore();
}

/** Small stencilled label on a dark plate (telegraph captions such as "AIR MINE"). */
function tag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, edge: string = DANGER, size = 10, ink: string = CREAM) {
  ctx.font = `900 ${size}px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 10, h = size + 6;
  ctx.fillStyle = PLATE;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 3); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = ink; ctx.fillText(text, x, y + 0.5);
}

// Threat-type icons stacked beside the pit hazard plate, so the player sees *what* is coming.
const TH_JET = 1, TH_TANK = 2, TH_BANZAI = 4, TH_COMMANDO = 8, TH_MINE = 16, TH_HELI = 32;
type IconDraw = (ctx: CanvasRenderingContext2D) => void;
const THREAT_ICONS: ReadonlyArray<readonly [number, IconDraw]> = [
  [TH_JET, ctx => {
    ctx.beginPath();
    ctx.moveTo(-8, 0.4); ctx.lineTo(1, -1.8); ctx.lineTo(4.4, -6.4); ctx.lineTo(6.8, -6.4); ctx.lineTo(6, -1.4); ctx.lineTo(8, -0.6); ctx.lineTo(8, 1.4);
    ctx.lineTo(1.6, 1.8); ctx.lineTo(4.6, 6.4); ctx.lineTo(2, 6.4); ctx.lineTo(-2.4, 1.6); ctx.closePath(); ctx.fill();
  }],
  [TH_TANK, ctx => {
    ctx.beginPath(); ctx.roundRect(-7, 0.4, 14, 5, 2); ctx.roundRect(-2.6, -3.8, 7.6, 4.6, 1.6); ctx.fill();
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-1.6, -2); ctx.lineTo(-8.4, -4.4); ctx.stroke();
  }],
  [TH_BANZAI, ctx => {
    ctx.lineWidth = 2.2; ctx.beginPath();
    for (let i = 0; i < 3; i++) { const x = -5 + i * 5; ctx.moveTo(x + 3.2, -4.6); ctx.lineTo(x - 1, 0); ctx.lineTo(x + 3.2, 4.6); }
    ctx.stroke();
  }],
  [TH_COMMANDO, ctx => {
    ctx.beginPath(); ctx.roundRect(-7, -1.6, 11, 8, 1.8); ctx.fill();
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-5, -1.6); ctx.quadraticCurveTo(-1.5, -6.5, 2, -1.6); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-7, 2.2); ctx.lineTo(4, 2.2); ctx.stroke();
    ctx.strokeStyle = CREAM; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(3, -1); ctx.quadraticCurveTo(6.5, -2, 5.6, -5.6); ctx.stroke();
    ctx.fillStyle = AMBER; star(ctx, 6, -6.4, 3.4);
  }],
  [TH_MINE, ctx => {
    ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, TAU); ctx.fill();
    ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.moveTo(Math.cos(a) * 3.4, Math.sin(a) * 3.4); ctx.lineTo(Math.cos(a) * 6.6, Math.sin(a) * 6.6); }
    ctx.stroke();
    ctx.fillStyle = DANGER; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, TAU); ctx.fill();
  }],
  [TH_HELI, ctx => {
    ctx.beginPath(); ctx.ellipse(-2, 1.2, 5, 3.4, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(2, 0.6); ctx.lineTo(8, -0.6); ctx.moveTo(-8, -4.2); ctx.lineTo(5, -4.2); ctx.moveTo(-1.5, -4.2); ctx.lineTo(-1.5, -2); ctx.stroke();
  }]
];

function drawThreatIcons(ctx: CanvasRenderingContext2D, x: number, y: number, mask: number, hot: boolean) {
  let i = 0;
  for (const [bit, draw] of THREAT_ICONS) {
    if (!(mask & bit)) continue;
    const cx = x - i * 25; i++;
    ctx.fillStyle = PLATE; ctx.strokeStyle = INK; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.roundRect(cx - 11, y - 11, 22, 22, 4); ctx.stroke(); ctx.fill();
    ctx.strokeStyle = hot ? DANGER : AMBER; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.save(); ctx.translate(cx, y);
    ctx.fillStyle = CREAM; ctx.strokeStyle = CREAM; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    draw(ctx);
    ctx.restore();
  }
}

/** Open chevron centred at (x,y) pointing along angle `ang`. */
function chevron(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, ang: number) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const bx = x - c * size * 0.5, by = y - s * size * 0.5;
  ctx.beginPath();
  ctx.moveTo(bx - s * size * 0.8, by + c * size * 0.8); ctx.lineTo(x + c * size * 0.5, y + s * size * 0.5); ctx.lineTo(bx + s * size * 0.8, by - c * size * 0.8);
  ctx.stroke();
}

/** Four L-shaped corner brackets around (x,y), rotated by `rot`. */
function brackets(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, arm: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    ctx.moveTo(sx * rx, sy * ry + -sy * arm); ctx.lineTo(sx * rx, sy * ry); ctx.lineTo(sx * rx + -sx * arm, sy * ry);
  }
  ctx.restore();
}

/** Stroke the current path twice: dark underlay, then colour. */
function inked(ctx: CanvasRenderingContext2D, col: string, width: number, under = 3) {
  ctx.strokeStyle = UNDERLAY; ctx.lineWidth = width + under; ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke();
}

/** Sparks + smoke wisp leaking from a damaged hull (local coordinates). */
function damageLeak(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  const prev = ctx.globalCompositeOperation;
  const f = still() ? 0.6 : 0.5 + 0.5 * Math.sin(clock * 31 + seed * 3.1);
  ctx.globalAlpha = 0.55;
  const smoke = getPuff('rgba(38,32,30,0.8)');
  const rise = still() ? 0.4 : (clock * 1.7 + seed * 0.37) % 1;
  ctx.drawImage(smoke, x - 6 + rise * 7, y - 9 - rise * 12, 12 + rise * 8, 12 + rise * 8);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  const s = 7 + f * 5;
  ctx.drawImage(getPuff('', true), x - s / 2, y - s / 2, s, s);
  ctx.fillStyle = '#FFF1C4';
  for (let i = 0; i < 3; i++) {
    const a = seed * 1.7 + i * 2.1 + Math.floor(clock * 14) * 0.9;
    const d = 3 + ((i * 3 + Math.floor(clock * 14)) % 5);
    ctx.fillRect(x + Math.cos(a) * d - 0.6, y + Math.sin(a) * d - 1.6, 1.2, 1.2);
  }
  ctx.globalCompositeOperation = prev;
}

// ---- banzai ground arrows (drawn under the infantry) ------------------------------------------
const ARROW_MIN_X = KNOLL_FOOT_X + 8;

/** Big flat arrow painted on the sand, pointing left at the ridge, with chevrons racing to the tip. */
function groundArrow(ctx: CanvasRenderingContext2D, x0: number, x1: number, hot: boolean, alpha: number) {
  const y = GROUND_Y - 4, head = 30, hs = 5, hh = 12;
  if (x0 - x1 < head + 16) return;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(x0, y - hs); ctx.lineTo(x1 + head, y - hs); ctx.lineTo(x1 + head - 4, y - hh); ctx.lineTo(x1, y);
    ctx.lineTo(x1 + head - 4, y + hh); ctx.lineTo(x1 + head, y + hs); ctx.lineTo(x0, y + hs); ctx.closePath();
  };
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  outline();
  ctx.strokeStyle = UNDERLAY; ctx.lineWidth = 7; ctx.stroke();
  ctx.fillStyle = hot ? '#FF8FA8' : DANGER; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  // chevrons sliding toward the tip
  ctx.save(); outline(); ctx.clip();
  ctx.strokeStyle = hot ? DANGER : '#FFD0DA'; ctx.lineWidth = 3; ctx.lineCap = 'butt';
  const gap = 18, off = still() ? 0 : (clock * 70) % gap;
  ctx.beginPath();
  for (let x = x0 - 6 - off; x > x1 + 8; x -= gap) { ctx.moveTo(x + 6, y - hh); ctx.lineTo(x, y); ctx.lineTo(x + 6, y + hh); }
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** Ground layer of the banzai telegraph: wind-up and charge arrows sit on the sand under the troops. */
export function drawRallyMarker(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status !== 'active') return;
  for (const b of g.banzai) {
    if (b.resolved) continue;
    let minX = Infinity, n = 0;
    for (const id of b.members) {
      const t = g.troopers.find(o => o.id === id && o.alive);
      if (!t) continue;
      if (b.committed && t.state !== 'charging') continue;
      n++; minX = Math.min(minX, t.x);
    }
    if (n === 0) continue;
    const x0 = minX - 12;
    const x1 = Math.max(ARROW_MIN_X, x0 - (b.committed ? 190 : 170));
    groundArrow(ctx, x0, x1, blink(b.committed ? 9 : 6, 0.5), b.committed ? 0.85 : 0.95);
  }
}

// ---- aircraft ------------------------------------------------------------------------------
function dyingRotation(c: Aircraft) {
  // Nose-down (negative) roll that steepens as the airframe falls.
  if (c.kind === 'helicopter') return -(0.3 + Math.min(0.7, c.spin * 0.085)) + Math.sin(c.spin * 1.7) * 0.2;
  return -Math.min(c.kind === 'jet' ? 0.95 : 0.75, 0.14 + c.spin * 0.3);
}

/** Flames that cling to a falling airframe, streaming up and back (world space). */
function drawAirframeFire(ctx: CanvasRenderingContext2D, c: Aircraft, x: number, y: number, rot: number) {
  const pts: ReadonlyArray<readonly [number, number]> = c.kind === 'helicopter' ? [[-2, -12], [22, -4], [-18, 2]]
    : c.kind === 'jet' ? [[34, 4], [6, 2]] : [[-34, -4], [-28, 12], [30, -2]];
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const fire = getPuff('', true), smoke = getPuff('rgba(26,20,18,0.85)');
  ctx.save();
  pts.forEach(([lx, ly], i) => {
    const wx = x + cs * lx - sn * ly, wy = y + sn * lx + cs * ly;
    ctx.globalCompositeOperation = 'source-over';
    for (let k = 3; k >= 1; k--) {
      const s = 12 + k * 6;
      ctx.globalAlpha = 0.5 - k * 0.08;
      ctx.drawImage(smoke, wx + k * 9 - s / 2, wy - k * 13 - s / 2, s, s);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const fl = still() ? 0.8 : 0.7 + 0.3 * Math.sin(clock * (26 + k * 7) + i * 2.3 + c.id);
      const s = (17 - k * 3) * fl * (i === 0 ? 1.15 : 0.9);
      ctx.globalAlpha = 0.95 - k * 0.17;
      ctx.drawImage(fire, wx + k * 4.5 - s / 2, wy - k * 6.5 - s / 2, s, s);
    }
  });
  ctx.restore();
}

/** Stable draw depth inside the aircraft layer: wrecks behind everything, then transports, troop helis, gunships, jets. */
function airDepth(c: Aircraft) {
  const rank = c.kind === 'transport' ? 0 : c.kind === 'helicopter' ? (c.variant === 'gunship' ? 2 : 1) : 3;
  return (c.state === 'dying' ? 0 : 10) + rank;
}
const airOrder: Aircraft[] = [];

/** Damage pips on a labelled plate ("ARMOR"), drawn level above a damaged heavy airframe. */
function armorPlate(ctx: CanvasRenderingContext2D, x: number, y: number, hp: number, maxHp: number) {
  const pw = 6, gap = 2;
  ctx.save();
  ctx.font = `900 8px ${FONT_DISPLAY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const lw = ctx.measureText('ARMOR').width;
  // Keep the plate fully on screen while its airframe enters or leaves past an edge.
  const w = 5 + lw + 5 + maxHp * (pw + gap) - gap + 5, h = 11, x0 = clamp(x - w / 2, 4, W - 4 - w);
  ctx.fillStyle = 'rgba(20,10,8,0.84)';
  ctx.beginPath(); ctx.roundRect(x0, y - h / 2, w, h, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(255,197,80,0.6)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#FFE2A8'; ctx.fillText('ARMOR', x0 + 5, y + 0.5);
  for (let i = 0; i < maxHp; i++) {
    ctx.fillStyle = i < hp ? AMBER : 'rgba(255,255,255,0.14)';
    ctx.fillRect(x0 + 10 + lw + i * (pw + gap), y - 2.5, pw, 5);
  }
  ctx.restore();
}

export function drawAircraft(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  airOrder.length = 0;
  for (const c of g.aircraft) if (c.alive && !(c.kind === 'jet' && c.state === 'warning')) airOrder.push(c);
  airOrder.sort((p, q) => airDepth(p) - airDepth(q) || p.id - q.id);
  for (const c of airOrder) {
    const p = pos(c, a);
    const dying = c.state === 'dying';
    const rot = dying ? dyingRotation(c) : c.tilt;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(rot);
    if (c.kind === 'helicopter') drawHeli(ctx, c, g, dusk);
    else if (c.kind === 'transport') drawTransport(ctx, c, dusk);
    else drawJet(ctx, c, dusk);
    ctx.restore();
    if (dying) drawAirframeFire(ctx, c, p.x, p.y, rot);
  }
  // Labelled armor plates go over every airframe so a passing heli never hides one.
  for (const c of airOrder) {
    if (c.state === 'dying' || c.hp >= c.maxHp || c.maxHp < 2 || !(c.kind === 'transport' || (c.kind === 'helicopter' && c.variant === 'gunship'))) continue;
    const p = pos(c, a);
    const top = c.kind === 'transport' ? (assets.sprites.transport?.h ?? 74) * 0.5 + 12 : (assets.sprites.heli?.h ?? 36) * 0.5 + 12;
    armorPlate(ctx, p.x, p.y - top, c.hp, c.maxHp);
  }
}

function charAmount(c: Aircraft) { return clamp(0.55 + c.spin * (c.kind === 'helicopter' ? 0.06 : 0.18), 0, 0.9); }

export function drawHeli(ctx: CanvasRenderingContext2D, h: Aircraft & { kind: 'helicopter' }, g: Game, dusk: number) {
  const s = assets.sprites.heli;
  const gunship = h.variant === 'gunship', dying = h.state === 'dying';
  const w = s?.w ?? 84, hh = s?.h ?? 36;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * hh;
  if (s) drawUnit(ctx, 'heli', s, gunship ? 'gunship' : 'hostile', h.hitFlash, dusk, dying ? charAmount(h) : 0);
  else {
    ctx.fillStyle = gunship ? '#4A423D' : '#B88A55'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-8, 0, 26, 13, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillRect(10, -5, 32, 6);
  }
  if (gunship) {
    // underslung twin rocket pods + red warhead tips
    ctx.fillStyle = '#211E20'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-w * 0.22, hh * 0.16, 18, 7, 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-w * 0.08, hh * 0.22, 16, 6, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.hostile;
    ctx.fillRect(-w * 0.24, hh * 0.175, 3, 2); ctx.fillRect(-w * 0.24, hh * 0.215, 3, 2);
    ctx.fillRect(-w * 0.10, hh * 0.235, 3, 2.5);
  }
  const mx = -w * 0.08, my = -hh * 0.5 - 1, R = w * 0.56;
  const tx = w * 0.43, ty = -hh * 0.18;
  ctx.lineCap = 'round';
  if (!dying) {
    // main rotor: blurred disc + two flickering blades with dark cores
    const spin = clock * 38 + h.id;
    ctx.fillStyle = 'rgba(30,26,24,0.2)'; ctx.beginPath(); ctx.ellipse(mx, my, R, 2.8, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 2; i++) {
      const k = Math.cos(spin + i * Math.PI);
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + k * R, my + Math.sin(spin + i * Math.PI) * 1.2);
      ctx.strokeStyle = 'rgba(16,12,10,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
    }
    ctx.fillStyle = INK; ctx.fillRect(mx - 2, my - 1.5, 4, 3);
    // tail rotor
    ctx.fillStyle = 'rgba(30,26,24,0.26)'; ctx.beginPath(); ctx.arc(tx, ty, 8, 0, TAU); ctx.fill();
    const ts = clock * 45;
    ctx.strokeStyle = 'rgba(16,12,10,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tx + Math.cos(ts) * 8, ty + Math.sin(ts) * 8); ctx.lineTo(tx - Math.cos(ts) * 8, ty - Math.sin(ts) * 8); ctx.stroke();
    strobe(ctx, X(0.975), Y(0.07), h.id * 0.37);
    strobe(ctx, X(0.42), Y(0.9), h.id * 0.37 + 0.5);
  } else {
    // rotor snapped: bent stub on the mast and a blade tumbling away
    ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(mx, my + 3); ctx.lineTo(mx + 1, my - 2); ctx.lineTo(mx + 13, my - 8); ctx.stroke();
    ctx.strokeStyle = '#2B221D'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(mx + 1, my - 2); ctx.lineTo(mx + 13, my - 8); ctx.stroke();
    // The thrown blade whirls (smeared ghost copies sell the spin) and is gone within ~0.6 s,
    // so a still frame never catches a motionless stick hanging beside the wreck.
    const t = h.spin, fade = 1 - clamp((t - 3) / 2.5, 0, 1);
    if (fade > 0) {
      ctx.save(); ctx.translate(mx + 8 + t * 7.5, my - 10 - t * 6 + t * t * 0.55);
      for (let k = 2; k >= 0; k--) {
        ctx.save(); ctx.rotate(t * 5.5 - k * 0.42); ctx.globalAlpha = fade * (k === 0 ? 1 : 0.32 / k);
        ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-R * 0.42, 0); ctx.lineTo(R * 0.42, 0); ctx.stroke();
        if (k === 0) { ctx.strokeStyle = '#3A2E26'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-R * 0.4, 0); ctx.lineTo(R * 0.4, 0); ctx.stroke(); }
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tx - 6, ty - 5); ctx.lineTo(tx + 6, ty + 5); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  if (!dying && h.hp < h.maxHp) damageLeak(ctx, X(0.5), Y(0.14), h.id);
  if (h.state === 'dropTell') {
    const k = pulse(28);
    if (gunship) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,61,110,${0.6 + k * 0.4})`;
      ctx.beginPath(); ctx.arc(-w * 0.32, hh * 0.16, 5.5 + k * 2.8, 0, TAU); ctx.fill();
      ctx.restore();
      drawAlertDiamond(ctx, 0, -hh * 0.5 - 18 - k * 2, COLORS.critical, '!', 1.05 + k * 0.12);
    } else {
      // bold downward drop chevron + amber diamond alert badge
      ctx.fillStyle = '#18100C';
      ctx.beginPath(); ctx.moveTo(-8, hh * 0.44); ctx.lineTo(8, hh * 0.44); ctx.lineTo(0, hh * 0.44 + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,197,80,${0.75 + k * 0.25})`;
      ctx.beginPath(); ctx.moveTo(-6, hh * 0.45); ctx.lineTo(6, hh * 0.45); ctx.lineTo(0, hh * 0.45 + 8); ctx.closePath(); ctx.fill();
      drawAlertDiamond(ctx, 0, -hh * 0.5 - 17 - k * 2, COLORS.warning, '!', 0.96 + k * 0.1);
    }
  }
  if (h.commando && !h.commandoDone && !dying && g.status === 'active') {
    // commando aboard: pulsing red door light + red dagger tag
    const k = pulse(18);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getPuff('rgba(255,50,70,0.95)'), X(0.4) - 9 - k * 3, Y(0.55) - 9 - k * 3, 18 + k * 6, 18 + k * 6);
    ctx.restore();
    if (h.state !== 'dropTell') {
      const by = -hh * 0.5 - 20 - k * 2;
      drawAlertDiamond(ctx, 0, by, COLORS.critical, '!', 1.05 + k * 0.1);
    }
  }
}

export function drawTransport(ctx: CanvasRenderingContext2D, t: Aircraft & { kind: 'transport' }, dusk: number) {
  const s = assets.sprites.transport;
  const w = s?.w ?? 168, hh = s?.h ?? 74;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * hh;
  const dying = t.state === 'dying';
  if (t.state === 'dropTell' && !t.cargoReleased) {
    // open rear ramp
    ctx.fillStyle = '#1E1612'; ctx.beginPath(); ctx.moveTo(w * 0.18, hh * 0.18); ctx.lineTo(w * 0.36, hh * 0.18); ctx.lineTo(w * 0.32, hh * 0.42); ctx.closePath(); ctx.fill();
  }
  if (s) drawUnit(ctx, 'transport', s, 'hostile', t.hitFlash, dusk, dying ? charAmount(t) : 0);
  else { ctx.fillStyle = '#B88A55'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 4, 80, 14, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  // propellers (side-on discs at the nacelle fronts)
  for (const [px, py] of [[-w * 0.2, hh * 0.05], [-w * 0.165, hh * 0.19]] as const) {
    ctx.fillStyle = 'rgba(30,26,24,0.2)'; ctx.beginPath(); ctx.ellipse(px, py, 2.4, 13, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(16,12,10,0.7)'; ctx.lineWidth = 2; const k = dying ? 0.9 : Math.sin(clock * 50 + px);
    ctx.beginPath(); ctx.moveTo(px, py - 13 * k); ctx.lineTo(px, py + 13 * k); ctx.stroke();
  }
  if (!dying) {
    strobe(ctx, X(0.935), Y(0.03), t.id * 0.29);
    strobe(ctx, X(0.47), Y(0.93), t.id * 0.29 + 0.5);
    strobe(ctx, X(0.5), Y(0.42), t.id * 0.29 + 0.25);
    if (t.hp < t.maxHp) damageLeak(ctx, X(0.34), Y(0.47), t.id);
  }
  if (t.state === 'dropTell' && !t.cargoReleased) {
    const k = pulse(24);
    ctx.fillStyle = `rgba(255,197,80,${0.55 + k * 0.45})`; ctx.beginPath(); ctx.arc(w * 0.28, hh * 0.2, 3.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,197,80,${0.5 + k * 0.5})`; ctx.lineWidth = 2.4;
    for (let i = 0; i < 2; i++) { const yy = hh * 0.48 + 4 + i * 7; ctx.beginPath(); ctx.moveTo(w * 0.21, yy); ctx.lineTo(w * 0.28, yy + 6); ctx.lineTo(w * 0.35, yy); ctx.stroke(); }
    drawAlertDiamond(ctx, w * 0.26, -hh * 0.45 - 10 - k * 2, COLORS.warning, '!', 1.05 + k * 0.1);
  }
}

export function drawJet(ctx: CanvasRenderingContext2D, j: Aircraft & { kind: 'jet' }, dusk: number) {
  const s = assets.sprites.jet, w = s?.w ?? 82, h = s?.h ?? 30;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * h;
  const dying = j.state === 'dying';
  if (!dying) {
    // afterburner: glow + crisp layered cone at the nozzle
    const fl = still() ? 1 : 0.85 + 0.15 * Math.sin(clock * 60 + j.id);
    const nx = X(0.965), ny = Y(0.67);
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getPuff('rgba(255,140,60,0.7)'), nx - 10, ny - 13, 34, 26);
    ctx.globalCompositeOperation = prev;
    flameCone(ctx, nx - 2, ny, 30 * fl, 4.8, 'rgba(255,96,40,0.9)', '#FFB347', '#FFF6D8');
  }
  if (s) drawUnit(ctx, 'jet', s, 'hostile', j.hitFlash, dusk, dying ? charAmount(j) : 0);
  else { ctx.fillStyle = '#B88A55'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(30, -8); ctx.lineTo(30, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (dying) return;
  strobe(ctx, X(0.955), Y(0.05), j.id * 0.41);
  strobe(ctx, X(0.58), Y(0.86), j.id * 0.41 + 0.5);
  if (j.hp < j.maxHp) damageLeak(ctx, X(0.62), Y(0.5), j.id);
  if (j.lockStarted && !j.fired) {
    // seeker head lit under the nose
    const on = blink(14, 0.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getPuff('rgba(255,50,80,0.95)'), X(0.34) - 11, Y(0.84) - 11, 22, 22);
    ctx.restore();
    ctx.fillStyle = on ? '#FFF2F4' : DANGER; ctx.beginPath(); ctx.arc(X(0.34), Y(0.84), 3.2, 0, TAU); ctx.fill();
  }
}

// ---- friendlies ----------------------------------------------------------------------------
export function drawFriendlies(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  const s = assets.sprites.jet;
  const w = s?.w ?? 82, h = s?.h ?? 30;
  for (const f of g.friendlies) {
    if (!f.alive) continue;
    const p = pos(f, a);
    const nx = p.x - w * 0.465, ny = p.y + h * 0.17;
    // vapour contrail streaming behind (tapered, no blur)
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const x0 = nx - 14 - i * 26, x1 = x0 - 26, k = 1 - i / 7;
      ctx.beginPath(); ctx.moveTo(x0, ny); ctx.lineTo(x1, ny);
      ctx.strokeStyle = `rgba(214,250,255,${0.42 * k})`; ctx.lineWidth = 1 + 3.6 * k; ctx.stroke();
    }
    ctx.restore();
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.scale(-1, 1);
    // cyan afterburner (friendly language) with hot white core
    const fl = still() ? 1 : 0.85 + 0.15 * Math.sin(clock * 70 + f.id);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getPuff('rgba(90,226,246,0.7)'), w * 0.465 - 4, h * 0.17 - 9, 26, 18);
    ctx.restore();
    flameCone(ctx, w * 0.465 - 2, h * 0.17, 34 * fl, 5, 'rgba(70,206,236,0.9)', '#BFF7FF', '#FFFFFF');
    if (s) drawUnit(ctx, 'jet', s, 'friendly', 0, dusk * 0.5);
    else { ctx.fillStyle = '#4FA9C8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(30, -8); ctx.lineTo(30, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    strobe(ctx, (0.955 - 0.5) * w, (0.05 - 0.5) * h, f.id * 0.3, '#7FE3F0', 'rgba(120,236,250,0.95)');
    strobe(ctx, (0.58 - 0.5) * w, (0.86 - 0.5) * h, f.id * 0.3 + 0.5, '#7DF0C8', 'rgba(125,240,200,0.95)');
    ctx.restore();
  }
  for (const r of g.rockets) {
    const p = pos(r, a);
    const ang = Math.atan2(r.vy, r.vx);
    // Thick smoky-orange exhaust plume trail (readable over bright sky & dusk)
    if (r.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < r.trail.length; i++) {
        const p0 = r.trail[i - 1]!, p1 = r.trail[i]!, k = i / r.trail.length;
        ctx.strokeStyle = `rgba(180,152,130,${k * 0.55})`;
        ctx.lineWidth = 2.5 + k * 5.5;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < r.trail.length; i++) {
        const p0 = r.trail[i - 1]!, p1 = r.trail[i]!, k = i / r.trail.length;
        ctx.strokeStyle = `rgba(255,122,40,${k * 0.88})`;
        ctx.lineWidth = 1.6 + k * 4.2;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.strokeStyle = `rgba(255,245,192,${k * 0.92})`;
        ctx.lineWidth = 0.8 + k * 1.8;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.restore();
    }
    // Fiery exhaust cone + dark missile body
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.globalCompositeOperation = 'lighter';
    const flame = 12 + Math.sin(clock * 85 + r.id) * 3.5;
    ctx.fillStyle = '#FF7A28';
    ctx.beginPath(); ctx.moveTo(-7, -3.6); ctx.lineTo(-7 - flame, 0); ctx.lineTo(-7, 3.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFF5C0';
    ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-7 - flame * 0.65, 0); ctx.lineTo(-7, 2); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // Swept tail fins
    ctx.fillStyle = '#1E252C';
    ctx.beginPath();
    ctx.moveTo(-8, -2.5); ctx.lineTo(-11, -6.2); ctx.lineTo(-4, -2.5);
    ctx.moveTo(-8, 2.5); ctx.lineTo(-11, 6.2); ctx.lineTo(-4, 2.5);
    ctx.fill();
    // Dark steel missile body + crisp friendly relief stripe
    ctx.fillStyle = '#2B353E'; ctx.strokeStyle = '#14191E'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-8, -2.6, 15, 5.2, 2.2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.relief; ctx.fillRect(-2, -2.2, 3.5, 4.4);
    ctx.fillStyle = '#E8F2F6';
    ctx.beginPath(); ctx.moveTo(7, -2.5); ctx.lineTo(12, 0); ctx.lineTo(7, 2.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// ---- armour --------------------------------------------------------------------------------
export function drawTanks(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  for (const t of g.tanks) { if (!t.alive) continue; drawTank(ctx, t, pos(t, a), dusk); }
}

const TANK_WHEELS = [0.245, 0.39, 0.565, 0.735] as const;

export function drawTank(ctx: CanvasRenderingContext2D, t: Tank, p: { x: number; y: number }, dusk: number) {
  const s = assets.sprites.tank, w = s?.w ?? 64, h = s?.h ?? 35;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * h;
  const air = t.state === 'descending' || t.state === 'hardFall';
  if (air && t.canopy) drawCanopy(ctx, p.x, p.y - h * 0.45, 1, 46, 30, Math.sin(clock * 1.6 + t.id) * 0.06, true);
  ctx.save(); ctx.translate(p.x + t.recoil * 2.5, p.y);
  if (air) ctx.rotate(Math.sin(clock * 2 + t.id) * 0.05);
  // commander head out of the cupola (a manned, live tank)
  if (!air) {
    const hx = X(0.415), hy = Y(0.0) - 2.4 + (t.state === 'aiming' ? 1.2 : 0);
    ctx.fillStyle = '#D9A47C'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(hx, hy + 1.4, 2.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3E4926'; ctx.beginPath(); ctx.arc(hx, hy, 2.9, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INSIGNIA; ctx.fillRect(hx - 2.9, hy - 0.9, 5.8, 1.1);
  }
  // barrel from the turret mantlet (shared with sim muzzle calculation)
  const bx = UNITS.tankBarrelOffset.x, by = UNITS.tankBarrelOffset.y, len = UNITS.tankBarrelLen - t.recoil * 6;
  const ex = bx + Math.cos(t.barrel) * len, ey = by + Math.sin(t.barrel) * len;
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 6.2;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = dusk > 0.35 ? '#9A7A54' : '#8D7556'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(t.barrel) * (len - 1), by + Math.sin(t.barrel) * (len - 1)); ctx.stroke();
  // red muzzle-brake band
  ctx.strokeStyle = INSIGNIA; ctx.lineWidth = 3.4; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(bx + Math.cos(t.barrel) * (len - 6), by + Math.sin(t.barrel) * (len - 6)); ctx.lineTo(bx + Math.cos(t.barrel) * (len - 3), by + Math.sin(t.barrel) * (len - 3)); ctx.stroke();
  if (s) drawUnit(ctx, 'tank', s, 'hostile', t.hitFlash, dusk);
  else { ctx.fillStyle = '#B48A5A'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.fillRect(-28, -6, 56, 14); ctx.strokeRect(-28, -6, 56, 14); ctx.fillRect(-14, -16, 26, 11); }

  if (!air) {
    // tread animation: links crawl along both runs, road wheels turn (phase from hull position)
    const roll = t.x;
    ctx.fillStyle = 'rgba(14,10,8,0.78)';
    const span0 = X(0.17), span1 = X(0.9);
    const bot = ((-roll % 4.5) + 4.5) % 4.5, top = ((roll % 4.5) + 4.5) % 4.5;
    for (let x = span0 + bot; x < span1; x += 4.5) ctx.fillRect(x, Y(0.955), 1.5, 1.8);
    for (let x = span0 + 4 + top; x < span1 - 6; x += 4.5) ctx.fillRect(x, Y(0.715), 1.5, 1.4);
    ctx.strokeStyle = 'rgba(20,14,10,0.75)'; ctx.lineWidth = 1.1;
    const ang = -roll / 4.2;
    ctx.beginPath();
    for (const u of TANK_WHEELS) {
      const cx = X(u), cy = Y(0.85);
      for (let i = 0; i < 3; i++) { const a = ang + i * TAU / 3; ctx.moveTo(cx + Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2); ctx.lineTo(cx + Math.cos(a) * 3.8, cy + Math.sin(a) * 3.8); }
    }
    ctx.stroke();
    // diesel exhaust puffs from the rear deck
    if (!still()) {
      for (let i = 0; i < 2; i++) {
        const q = (clock * 1.3 + i * 0.5 + t.id * 0.17) % 1;
        ctx.globalAlpha = 0.42 * (1 - q);
        const sz = 6 + q * 12;
        ctx.drawImage(getPuff('rgba(48,42,38,0.8)'), X(0.95) + q * 8 - sz / 2, Y(0.38) - q * 16 - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
    strobe(ctx, X(0.78), Y(0.12), t.id * 0.33);
  }

  if (t.state === 'aiming') {
    const k = 1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1);
    const pk = pulse(22 + k * 24);
    // Bright muzzle glint: cached glow + crisp 4-point star
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glR = 9 + k * 12 + pk * 4;
    ctx.drawImage(getPuff('rgba(255,120,60,0.95)'), ex - glR, ey - glR, glR * 2, glR * 2);
    ctx.drawImage(getPuff('rgba(255,250,225,1)'), ex - glR * 0.45, ey - glR * 0.45, glR * 0.9, glR * 0.9);
    const sp = 6 + k * 9 + pk * 3;
    ctx.strokeStyle = `rgba(255,246,205,${0.7 + 0.3 * pk})`; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ex - sp, ey); ctx.lineTo(ex + sp, ey);
    ctx.moveTo(ex, ey - sp); ctx.lineTo(ex, ey + sp);
    ctx.stroke();
    ctx.restore();

    // Shot-charge countdown meter above the turret
    const barW = 42, barH = 6.5;
    const barX = -barW / 2, barY = -h * 0.5 - 18;
    const chargeCol = k < 0.55 ? COLORS.warning : k < 0.82 ? '#FF7A28' : COLORS.critical;
    ctx.save();
    ctx.fillStyle = 'rgba(20,12,10,0.88)';
    ctx.beginPath(); ctx.roundRect(barX - 2, barY - 2, barW + 4, barH + 4, 3); ctx.fill();
    ctx.strokeStyle = k > 0.72 ? `rgba(255,61,110,${0.75 + 0.25 * pk})` : 'rgba(255,220,165,0.6)';
    ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,235,210,0.16)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = chargeCol;
    ctx.fillRect(barX, barY, barW * k, barH);
    ctx.fillStyle = '#FFF8E4';
    ctx.fillRect(barX + Math.max(0, barW * k - 2), barY, 2, barH);
    const rx = barX - 8, ry = barY + barH / 2;
    ctx.fillStyle = 'rgba(20,12,10,0.88)';
    ctx.beginPath(); ctx.arc(rx, ry, 5.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = chargeCol; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(rx, ry, 4, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
    if (k > 0.72) {
      ctx.fillStyle = pk > 0.45 ? '#FFF8E4' : COLORS.critical;
      ctx.beginPath(); ctx.arc(rx, ry, 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  if (!air && t.hp < 2) damageLeak(ctx, X(0.6), Y(0.28), t.id);
  ctx.lineCap = 'butt';
  ctx.restore();
}

// ---- parachutes & infantry -----------------------------------------------------------------
export function drawCanopy(ctx: CanvasRenderingContext2D, x: number, y: number, open: number, wide: number, lines: number, swing: number, big = false, officer = false, commando = false) {
  const r = wide * (0.25 + 0.75 * open), hh = r * 0.62 * (0.6 + 0.4 * open);
  const cloth = officer ? '#C2342A' : commando ? '#2C2F36' : big ? '#7C6B45' : '#F4EEE2';
  const panel = officer ? '#FFD24D' : INSIGNIA;
  const shade = officer ? '#8E2219' : commando ? '#1B1D22' : big ? '#5C4F33' : '#D9CFBD';
  ctx.save(); ctx.translate(x, y); ctx.rotate(swing);
  // rigging: dark, clearly drawn shroud lines
  ctx.strokeStyle = 'rgba(26,18,14,0.85)'; ctx.lineWidth = big ? 1.1 : 0.95;
  ctx.beginPath();
  for (const f of [-0.94, -0.48, 0, 0.48, 0.94]) { ctx.moveTo(r * f, -lines - (Math.abs(f) < 0.1 ? hh * 0.12 : 0)); ctx.lineTo(0, 0); }
  ctx.stroke();
  ctx.translate(0, -lines);
  const dome = () => {
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0);
    const scallops = 6, step = (r * 2) / scallops;
    for (let i = 0; i < scallops; i++) { const x0 = r - i * step, x1 = x0 - step; ctx.quadraticCurveTo((x0 + x1) * 0.5, -hh * 0.2, x1, 0); }
    ctx.closePath();
  };
  dome();
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = big ? 2.4 : 2; ctx.stroke();
  ctx.fillStyle = cloth; ctx.fill();
  ctx.save(); dome(); ctx.clip();
  // underside shade, then bold hostile gores
  ctx.fillStyle = shade; ctx.fillRect(-r, -hh * 0.32, r * 2, hh);
  ctx.fillStyle = panel;
  for (const c of officer ? [0] : [-0.5, 0.5]) {
    const cx = r * c, gw = r * (officer ? 0.27 : 0.2);
    ctx.beginPath(); ctx.moveTo(cx - gw, 0); ctx.bezierCurveTo(cx - gw * 0.9, -hh * 1.1, cx + gw * 0.9, -hh * 1.1, cx + gw, 0); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.beginPath(); ctx.ellipse(-r * 0.28, -hh * 0.78, r * 0.36, hh * 0.16, -0.2, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(18,10,8,0.55)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); for (const f of [-0.5, 0, 0.5]) { ctx.moveTo(r * f, 0); ctx.quadraticCurveTo(r * f * 0.9, -hh * 0.8, r * f * 0.5, -hh * 1.02); } ctx.stroke();
  ctx.restore();
}

// Ground infantry stand in three depth lanes (Trooper.depth, px: negative = further back). Each
// soldier is drawn back to front with its own ink silhouette outline and a pale rim light, and
// lanes differ slightly in value, so a crowd of 15 stays individually countable.
const TROOPER_SCALE = 1.3;
const isAirborne = (t: Trooper) => t.state === 'parachute' || t.state === 'falling' || t.state === 'hardFall';
const groundTroops: Trooper[] = [], airTroops: Trooper[] = [];

export function drawTroopers(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  groundTroops.length = 0; airTroops.length = 0;
  for (const t of g.troopers) if (t.alive) (isAirborne(t) ? airTroops : groundTroops).push(t);
  groundTroops.sort((p, q) => p.depth - q.depth || p.id - q.id);
  for (const t of groundTroops) drawTrooper(ctx, t, pos(t, a), g, dusk);
  for (const t of airTroops) drawTrooper(ctx, t, pos(t, a), g, dusk);
}

interface TrooperPal { main: string; shade: string; helmet: string; pack: string; rim: string; }
const TROOPER_BASE: ReadonlyArray<readonly [string, string, string, string]> = [
  ['#5A6A36', '#3C4723', '#4E5F30', '#6A563C'], // rifleman
  ['#4B5730', '#333C1F', '#354022', '#6A563C'], // officer
  ['#2B3139', '#191D23', '#2B3139', '#202329']  // commando
];
const palCache = new Map<number, TrooperPal>();
/** Uniform palette per kind, depth lane (0 back, 1 mid, 2 front) and day/dusk: back lane hazier, front lane deeper. */
function trooperPal(kind: number, lane: number, dusk: boolean): TrooperPal {
  const key = kind * 8 + lane * 2 + (dusk ? 1 : 0);
  let p = palCache.get(key);
  if (p) return p;
  const haze = dusk ? '#C48A84' : '#CDB18C';
  const f = (c: string) => lane === 0 ? mixHex(c, haze, 0.22) : lane === 2 ? mixHex(c, '#0C0906', 0.1) : mixHex(c, c, 0);
  const b = TROOPER_BASE[kind]!;
  p = {
    main: f(b[0]), shade: f(b[1]), helmet: f(b[2]), pack: f(b[3]),
    rim: dusk ? (lane === 0 ? 'rgba(255,226,166,0.8)' : 'rgba(255,230,170,0.96)') : (lane === 0 ? 'rgba(255,242,214,0.72)' : 'rgba(255,244,218,0.92)')
  };
  palCache.set(key, p);
  return p;
}

/** Pose shared by the silhouette passes and the detail pass (reused object, no per-frame allocation). */
interface Pose { lx1: number; lx2: number; arms: number[]; rifle: number[] | null; c4: boolean; }
const POSE: Pose = { lx1: 0, lx2: 0, arms: [], rifle: null, c4: false };
const RIFLE = [0, 0, 0, 0, 0, 0];

function trooperPose(t: Trooper, air: boolean, charging: boolean): Pose {
  const P = POSE; P.arms.length = 0; P.rifle = null; P.c4 = false;
  const run = t.state === 'walking' || charging;
  const stride = run ? Math.sin(t.phase * (t.state === 'walking' ? 13 : 19)) : 0;
  const flail = t.state === 'hardFall' ? Math.sin(t.phase * 30) * 0.9 : 0;
  P.lx1 = -stride * 3.6 + flail * 3; P.lx2 = stride * 3.6 - flail * 3;
  if (t.state === 'hardFall') P.arms.push(-2, -4, -6.2, -6 + flail * 4, 2, -4, 6.2, -6 - flail * 4);
  else if (air) P.arms.push(-2, -4.2, -4.8, -9.6, 2, -4.2, 4.8, -9.6);
  else if (t.commando && t.state === 'ledge') { P.c4 = true; P.arms.push(-0.5, -3.4, -5.2, -2.2); }
  else {
    // rifle: raised forward-up when charging, shaken overhead in the windup
    const raise = t.state === 'windup' ? (still() ? -3 : Math.sin(clock * 16 + t.id) * 1.8 - 3.6) : 0;
    RIFLE[0] = 1.2; RIFLE[1] = -0.8 + raise * 0.5;
    RIFLE[2] = charging ? -3.2 : -3.6; RIFLE[3] = charging ? -5.2 : -2.4 + raise * 0.9;
    RIFLE[4] = charging ? -8.6 : -10.0; RIFLE[5] = charging ? -10.8 : -4.3 + raise * 1.5;
    P.rifle = RIFLE;
    P.arms.push(-0.5, -3.4, charging ? -4.4 : -5.2, charging ? -6.4 : -2.2 + raise);
  }
  return P;
}

/** The soldier's outer silhouette, grown by `grow` (local units), filled flat: used for the rim light and the ink outline. */
function trooperSil(ctx: CanvasRenderingContext2D, P: Pose, col: string, grow: number) {
  ctx.fillStyle = col; ctx.strokeStyle = col;
  ctx.beginPath();
  ctx.roundRect(-3.1, -5.6, 6.2, 8.2, 1.8);
  ctx.roundRect(1.8, -5.2, 3.8, 6.4, 1.2);
  ctx.moveTo(2.1, -7.2); ctx.arc(-0.4, -7.2, 2.5, 0, TAU);
  ctx.moveTo(3.9, -8.3); ctx.arc(0, -8.3, 3.9, 0, Math.PI, true); ctx.closePath();
  if (P.c4) ctx.rect(-8.2, -3.8, 5.2, 4.2);
  ctx.moveTo(P.lx1 + 1.6, 8.8); ctx.ellipse(P.lx1 - 0.8, 8.8, 2.4, 1.4, 0, 0, TAU);
  ctx.moveTo(P.lx2 + 1.6, 8.8); ctx.ellipse(P.lx2 - 0.8, 8.8, 2.4, 1.4, 0, 0, TAU);
  ctx.fill(); ctx.lineWidth = grow * 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(P.lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(P.lx2, 8.2);
  ctx.lineWidth = 2.4 + grow * 2; ctx.stroke();
  ctx.beginPath();
  const A = P.arms;
  for (let i = 0; i + 3 < A.length; i += 4) { ctx.moveTo(A[i]!, A[i + 1]!); ctx.lineTo(A[i + 2]!, A[i + 3]!); }
  if (P.rifle) { ctx.moveTo(P.rifle[0]!, P.rifle[1]!); ctx.lineTo(P.rifle[4]!, P.rifle[5]!); }
  ctx.lineWidth = 1.9 + grow * 2; ctx.stroke();
}

export function drawTrooper(ctx: CanvasRenderingContext2D, t: Trooper, p: { x: number; y: number }, g: Game, dusk: number) {
  const air = isAirborne(t);
  const depth = air ? 0 : clamp(t.depth, -14, 10);
  const y = p.y + depth;
  const S = TROOPER_SCALE * (1 + depth * 0.012);
  const lane = air ? 1 : depth < -4 ? 0 : depth > 3 ? 2 : 1;
  const pal = trooperPal(t.commando ? 2 : t.officer ? 1 : 0, lane, dusk > 0.45);
  const banzai = t.chargeGroup !== null && (t.state === 'windup' || t.state === 'charging' || t.state === 'climbing');
  const charging = t.state === 'charging' || t.state === 'climbing';
  const live = g.status === 'active';
  if (t.state === 'parachute' && t.canopy > 0) drawCanopy(ctx, p.x, y - 9.8 * S, t.canopy, 20, 12, t.swing, false, t.officer, t.commando);

  const outline = INK;
  const feetY = y + UNITS.trooperH;

  if (!air) {
    // contact shadow anchors the figure on sand
    ctx.fillStyle = 'rgba(30,14,8,0.34)';
    ctx.beginPath(); ctx.ellipse(p.x + 1, feetY + 0.5, 5 * S, 1.3 * S, 0, 0, TAU); ctx.fill();
  }
  if (charging && live) {
    // kicked-up dust trailing the runner, plus red speed streaks
    const q = still() ? 0.5 : fract(clock * 2.4 + t.id * 0.37);
    for (let i = 0; i < 5; i++) {
      const u = i + q, r = (3 + u * 2.3) * S / 1.3, dx = p.x + 7 + u * 11, dy = feetY - 2.5 - u * 2.8;
      ctx.globalAlpha = 0.8 * (1 - u / 5);
      ctx.fillStyle = dusk > 0.45 ? '#9C6A66' : '#A88458';
      ctx.beginPath(); ctx.ellipse(dx + 1, dy + r * 0.35, r * 1.35, r * 0.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = dusk > 0.45 ? '#F2C8B4' : '#F4DDB6';
      ctx.beginPath(); ctx.ellipse(dx, dy, r * 1.25, r * 0.85, 0, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!still()) {
      ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const sy = y - 6 + i * 7, len = 12 + ((i * 7 + Math.floor(clock * 20)) % 3) * 4;
        ctx.beginPath(); ctx.moveTo(p.x + 10, sy); ctx.lineTo(p.x + 10 + len, sy);
        ctx.strokeStyle = 'rgba(18,8,6,0.4)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,74,52,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
  }

  ctx.save();
  if (air) { ctx.translate(p.x, y); ctx.scale(S, S); }
  else { ctx.translate(p.x, feetY); ctx.scale(S, S); ctx.translate(0, -UNITS.trooperH); }
  if (t.state === 'parachute') ctx.rotate(t.swing * 0.6);
  if (t.state === 'hardFall' || t.state === 'falling') ctx.rotate(Math.sin(t.phase * 14) * 0.5);
  const stunned = t.state === 'stunned';
  const lean = charging ? -0.4 : t.state === 'windup' ? 0.12 : 0;
  if (stunned) ctx.rotate(Math.PI / 2 * 0.9);
  ctx.rotate(lean);
  const P = trooperPose(t, air, charging);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // Rim light (offset toward the sun, upper right) then a crisp ink silhouette: every soldier
  // separates from the one behind him even when the crowd overlaps.
  ctx.translate(0.85, -0.95); trooperSil(ctx, P, pal.rim, 1.0);
  ctx.translate(-0.85, 0.95); trooperSil(ctx, P, outline, 0.8);

  // Legs + boots
  ctx.strokeStyle = pal.shade; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(P.lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(P.lx2, 8.2); ctx.stroke();
  ctx.fillStyle = '#1A1411';
  ctx.beginPath(); ctx.ellipse(P.lx1 - 0.8, 8.8, 2.4, 1.4, 0, 0, TAU); ctx.ellipse(P.lx2 - 0.8, 8.8, 2.4, 1.4, 0, 0, TAU); ctx.fill();

  // Backpack / commando satchel (behind the shoulder; troopers face left)
  ctx.fillStyle = pal.pack; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.roundRect(1.8, -5.2, 3.8, 6.4, 1.2); ctx.fill(); ctx.stroke();
  if (t.commando) {
    const on = blink(3.2, 0.5, t.id * 0.13);
    ctx.fillStyle = on ? '#FFE2E6' : DANGER; ctx.beginPath(); ctx.arc(3.7, -2.2, 1.1, 0, TAU); ctx.fill();
    if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(getPuff('rgba(255,50,70,0.9)'), -2.3, -8.2, 12, 12); ctx.restore(); }
  }

  // Shaded chunky torso + belt
  ctx.fillStyle = pal.main; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(-3.1, -5.6, 6.2, 8.2, 1.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.shade; ctx.fillRect(0.5, -5.0, 2.1, 7.0);
  if (t.commando) { ctx.fillStyle = '#3C434D'; ctx.fillRect(-2.6, -4.2, 1.6, 1.4); ctx.fillRect(-1.2, -1.6, 1.8, 1.3); }
  ctx.fillStyle = '#241B15'; ctx.fillRect(-3.0, 0.4, 6.0, 1.5);
  ctx.fillStyle = t.officer ? '#FFD24D' : '#8C7A56'; ctx.fillRect(-1.2, 0.4, 1.8, 1.5);
  if (t.officer) {
    ctx.fillStyle = '#B83232'; ctx.fillRect(-2.6, -5.2, 5.2, 1.5);
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-2.4, -4.4, 1.6, 1.1);
  }

  // Arms + chunky rifle (or C4 charge on the ledge)
  const arm = (i: number) => {
    const A = P.arms;
    ctx.beginPath(); ctx.moveTo(A[i]!, A[i + 1]!); ctx.lineTo(A[i + 2]!, A[i + 3]!);
    ctx.strokeStyle = outline; ctx.lineWidth = 3.3; ctx.stroke();
    ctx.strokeStyle = pal.main; ctx.lineWidth = 1.8; ctx.stroke();
  };
  if (P.c4) {
    ctx.fillStyle = '#3B2820'; ctx.strokeStyle = outline; ctx.lineWidth = 1;
    ctx.fillRect(-8.2, -3.8, 5.2, 4.2); ctx.strokeRect(-8.2, -3.8, 5.2, 4.2);
    if (blink(4.2, 0.5)) { ctx.fillStyle = COLORS.critical; ctx.beginPath(); ctx.arc(-5.6, -1.7, 1.7, 0, TAU); ctx.fill(); }
  }
  const R = P.rifle;
  if (R) {
    ctx.beginPath(); ctx.moveTo(R[0]!, R[1]!); ctx.lineTo(R[4]!, R[5]!);
    ctx.strokeStyle = outline; ctx.lineWidth = 3.3; ctx.stroke();
    ctx.strokeStyle = '#6B462B'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(R[0]! - 0.2, R[1]! - 0.1); ctx.lineTo(R[2]!, R[3]!); ctx.stroke();
    ctx.strokeStyle = '#4B525A'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(R[2]!, R[3]!); ctx.lineTo(R[4]!, R[5]!); ctx.stroke();
    if (banzai) {
      // fixed bayonet glint
      const dx = R[4]! - R[2]!, dy = R[5]! - R[3]!, d = Math.hypot(dx, dy) || 1;
      ctx.strokeStyle = '#F4F2EA'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(R[4]!, R[5]!); ctx.lineTo(R[4]! + dx / d * 3.2, R[5]! + dy / d * 3.2); ctx.stroke();
    }
  }
  for (let i = 0; i + 3 < P.arms.length; i += 4) arm(i);
  // red armband on the near arm (hostile marker)
  if (!t.officer) { ctx.fillStyle = INSIGNIA; ctx.fillRect(-2.5, -4.9, 1.6, 1.5); }

  // Face
  ctx.fillStyle = '#D9A47C'; ctx.strokeStyle = outline; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.arc(-0.4, -7.2, 2.5, 0, TAU); ctx.fill(); ctx.stroke();
  if (t.commando) {
    ctx.fillStyle = '#181B20'; ctx.fillRect(-3.0, -7.9, 3.6, 1.6);
    ctx.fillStyle = '#FF557A'; ctx.fillRect(-2.6, -7.6, 1.4, 0.9);
  }

  // Headgear: officer peaked cap / commando red beret / steel helmet with red band
  if (t.officer) {
    ctx.fillStyle = '#B83232'; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(0, -8.8, 3.8, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-3.8, -9.2, 7.6, 1.3);
    ctx.fillStyle = '#1B1D16'; ctx.fillRect(-5.4, -8.4, 3.8, 1.2);
  } else if (t.commando) {
    ctx.fillStyle = '#C8231C'; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.ellipse(0.4, -9.4, 3.9, 1.9, 0.22, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-2.6, -9.6, 1.2, 1.2);
  } else {
    ctx.fillStyle = pal.helmet; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, -8.2, 3.9, Math.PI * 0.96, Math.PI * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.helmet; ctx.fillRect(-4.3, -8.7, 8.6, 1.3);
    ctx.fillStyle = INSIGNIA; ctx.fillRect(-3.7, -9.9, 7.4, 1.15);
    ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(-0.4, -8.6, 2.8, Math.PI * 1.12, Math.PI * 1.6); ctx.stroke();
  }
  if (banzai) {
    // banzai headband tails streaming back
    const wv = still() ? 0 : Math.sin(clock * 22 + t.id) * 0.9;
    ctx.strokeStyle = '#E8241A'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(3.2, -9.2); ctx.quadraticCurveTo(5.6, -9.8 + wv, 8.2, -9 - wv); ctx.moveTo(3.2, -8.8); ctx.quadraticCurveTo(5.4, -7.6 - wv, 7.6, -7.2 + wv); ctx.stroke();
  }
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  ctx.restore();

  const headY = air ? y - 12.5 * S : feetY - 22 * S;
  if (t.officer && !air && !stunned) {
    // small gold rank star above the officer (a rank badge, not a direction marker)
    const cy = headY - 5 + (still() ? 0 : Math.sin(clock * 8 + t.id) * 1);
    ctx.fillStyle = INK; star(ctx, p.x, cy, 5.4);
    ctx.fillStyle = '#FFD24D'; star(ctx, p.x, cy, 3.8);
  }
  if (stunned) { ctx.fillStyle = COLORS.warning; for (let i = 0; i < 3; i++) { const ang = clock * 6 + i * TAU / 3; ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * 8, y - 10 + Math.sin(ang) * 2.5, 1.5, 0, TAU); ctx.fill(); } }
}

// ---- air mines -----------------------------------------------------------------------------
/** Where a drifting mine will hit the ground (it falls in a straight line). */
function mineLandingX(m: AirMine) {
  const vy = Math.max(1, m.vy);
  let x = m.x, y = m.y;
  for (let i = 0; i < 40 && y < groundAt(x) - 10; i++) { x += m.vx * 0.25; y += vy * 0.25; }
  return x;
}

export function drawMines(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  for (const m of g.mines) {
    if (!m.alive) continue;
    const p = pos(m, a);
    const swing = still() ? 0 : Math.sin(clock * 2.1 + m.id) * 0.14;
    const pk = pulse(5.5, m.id);
    const lit = blink(2.6, 0.45, m.id * 0.21);

    // Blast radius: faint red disc, dark underlay, bold dashed ring and a contracting ripple.
    const R = UNITS.airMineRadius;
    ctx.save();
    ctx.fillStyle = `rgba(255,61,110,${0.035 + 0.035 * pk})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, TAU);
    ctx.strokeStyle = 'rgba(18,6,8,0.38)'; ctx.lineWidth = 5.5; ctx.stroke();
    ctx.setLineDash([16, 9]); ctx.lineDashOffset = still() ? 0 : -clock * 18;
    ctx.strokeStyle = `rgba(255,61,110,${0.62 + 0.3 * pk})`; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.setLineDash([]);
    const q = still() ? 0.35 : fract(clock * 0.75 + m.id * 0.31);
    ctx.strokeStyle = `rgba(255,96,120,${0.5 * (1 - q)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, R * (1 - q * 0.8), 0, TAU); ctx.stroke();
    ctx.restore();

    // dark charcoal parachute with crimson gore
    ctx.save(); ctx.translate(p.x, p.y - 11); ctx.rotate(swing);
    const r = 21, hh = 12, lines = 17;
    ctx.strokeStyle = 'rgba(26,20,20,0.85)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-r * 0.9, -lines); ctx.lineTo(0, 0); ctx.lineTo(r * 0.9, -lines); ctx.moveTo(-r * 0.35, -lines - hh * 0.15); ctx.lineTo(0, 0); ctx.lineTo(r * 0.35, -lines - hh * 0.15); ctx.stroke();
    ctx.translate(0, -lines);
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.closePath();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#2B282C'; ctx.fill();
    ctx.fillStyle = '#B8263A'; ctx.beginPath(); ctx.moveTo(-r * 0.28, 0); ctx.bezierCurveTo(-r * 0.28, -hh * 1.15, r * 0.28, -hh * 1.15, r * 0.28, 0); ctx.closePath(); ctx.fill();
    ctx.restore();

    // bold spiked black mine: ink-outlined spikes, rim-lit body, hazard band and a blinking red lamp
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(swing * 0.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const ang = i * (TAU / 8) + 0.2; ctx.moveTo(Math.cos(ang) * 9, Math.sin(ang) * 9); ctx.lineTo(Math.cos(ang) * 16.5, Math.sin(ang) * 16.5); }
    ctx.strokeStyle = DUSK_RIM; ctx.lineWidth = 6.4; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.stroke();
    ctx.strokeStyle = '#575160'; ctx.lineWidth = 2; ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, TAU);
    ctx.fillStyle = DUSK_RIM; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, TAU);
    ctx.fillStyle = '#242228'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.fillStyle = INSIGNIA; ctx.fillRect(-11, 3.2, 22, 3.4);
    ctx.fillStyle = INK; for (let i = -3; i < 3; i++) { ctx.beginPath(); ctx.moveTo(i * 4.4, 6.6); ctx.lineTo(i * 4.4 + 2.2, 6.6); ctx.lineTo(i * 4.4 + 4.4, 3.2); ctx.lineTo(i * 4.4 + 2.2, 3.2); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-1.5, -1.5, 7, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, -2.4, 4.2, 0, TAU); ctx.fill();
    ctx.fillStyle = lit ? '#FFF1F4' : '#9E1830'; ctx.beginPath(); ctx.arc(0, -2.4, 3, 0, TAU); ctx.fill();
    if (lit) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(getPuff('rgba(255,50,80,0.95)'), -15, -17.4, 30, 30);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }
}

// ---- threat telegraphs (top of the world stack) ----------------------------------------------
const PIT = { x: PIVOT.x - 4, y: PIVOT.y + 2 } as const;
/** Where an aimed tank shell lands (mirrors Game.spawnTankShell's default target and lob). */
const SHELL_TARGET = { x: BUNKER.x + 6, y: BUNKER.y - 4 } as const;
const SHELL_SPEED = 210, SHELL_GRAVITY = 70;
const MAX_INCOMING_LINES = 4;

/** Off-screen jet: big hazard glyph at the right edge + its altitude lane. */
function drawJetInbound(ctx: CanvasRenderingContext2D, j: Jet) {
  const y = j.altitude;
  const q = 1 - clamp(j.warning / 1.25, 0, 1);
  const on = blink(4 + q * 6, 0.6);
  // altitude lane: dashed band growing in from the edge
  const x0 = W - 58, len = 140 + q * 420;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - len, y);
  ctx.setLineDash([16, 10]); ctx.lineDashOffset = still() ? 0 : clock * 140;
  ctx.strokeStyle = 'rgba(18,6,8,0.35)'; ctx.lineWidth = 6; ctx.stroke();
  ctx.strokeStyle = `rgba(255,61,110,${0.55 + 0.3 * q})`; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.setLineDash([]);
  // lane brackets on the edge
  ctx.beginPath(); ctx.moveTo(W - 6, y - 22); ctx.lineTo(W - 12, y - 22); ctx.lineTo(W - 12, y + 22); ctx.lineTo(W - 6, y + 22);
  inked(ctx, DANGER, 2.4);
  // chevrons sliding in along the lane
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const slide = still() ? 0 : (clock * 46) % 15;
  for (let i = 0; i < 3; i++) {
    const cx = W - 78 - i * 15 - slide;
    ctx.globalAlpha = 0.4 + 0.6 * (1 - i / 3);
    chevron(ctx, cx, y, 10, Math.PI); inked(ctx, i === 0 && on ? '#FFF2F4' : DANGER, 3);
  }
  ctx.globalAlpha = 1;
  hazard(ctx, W - 38, y - 3, 21 + q * 3, on ? DANGER : AMBER, on ? '#FFF8EE' : '#1B110A');
  ctx.font = `900 12px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.strokeText('JET', W - 38, y + 19);
  ctx.fillStyle = '#FFF3EA'; ctx.fillText('JET', W - 38, y + 19);
  ctx.restore();
}

/** Missile lock: a beam that tightens onto the pit, a flashing line and closing brackets. */
function drawJetLock(ctx: CanvasRenderingContext2D, j: Jet, k: number) {
  const sx = j.x - 26, sy = j.y + 8;
  const ang = Math.atan2(PIT.y - sy, PIT.x - sx), nx = -Math.sin(ang), ny = Math.cos(ang);
  const flash = blink(5 + k * 16, 0.5);
  const half = lerp(54, 4, k);
  ctx.save();
  ctx.fillStyle = `rgba(255,61,110,${0.1 + 0.14 * k})`;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(PIT.x + nx * half, PIT.y + ny * half); ctx.lineTo(PIT.x - nx * half, PIT.y - ny * half); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(PIT.x, PIT.y);
  inked(ctx, flash ? '#FFF0F3' : DANGER, 1.8 + 1.8 * k, 3.5);
  // lock-on brackets close around the pit
  ctx.lineCap = 'square';
  const r = lerp(80, 30, k);
  brackets(ctx, PIT.x, PIT.y, r, r * 0.78, (1 - k) * 0.45, 13);
  inked(ctx, flash ? '#FFF0F3' : DANGER, 3.4, 3.6);
  // target ring on the jet
  ctx.beginPath(); ctx.arc(j.x - 6, j.y + 2, 30 - 6 * k, 0, TAU);
  ctx.setLineDash([6, 5]); ctx.lineDashOffset = still() ? 0 : -clock * 40;
  inked(ctx, DANGER, 1.8, 3);
  ctx.setLineDash([]);
  ctx.restore();
}

/** Jet inbound but not yet locked: a faint seeker sweep toward the pit. */
function drawJetSeek(ctx: CanvasRenderingContext2D, j: Jet) {
  ctx.save();
  ctx.beginPath(); ctx.moveTo(j.x - 26, j.y + 8); ctx.lineTo(PIT.x, PIT.y);
  ctx.setLineDash([3, 9]); ctx.lineDashOffset = still() ? 0 : -clock * 120;
  ctx.globalAlpha = 0.75; inked(ctx, DANGER, 1.5, 2.5);
  ctx.restore();
}

/** Impact ring on the target: a squashed ground ellipse, crosshair ticks and a hot centre. */
function impactRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, hot: boolean) {
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0, 0, TAU);
  inked(ctx, col, 2.6, 3.6);
  const t = 7;
  ctx.beginPath();
  ctx.moveTo(x - r - t, y); ctx.lineTo(x - r + 3, y); ctx.moveTo(x + r - 3, y); ctx.lineTo(x + r + t, y);
  ctx.moveTo(x, y - r * 0.62 - t * 0.7); ctx.lineTo(x, y - r * 0.62 + 2.5); ctx.moveTo(x, y + r * 0.62 - 2.5); ctx.lineTo(x, y + r * 0.62 + t * 0.7);
  inked(ctx, col, 2.4, 3.2);
  ctx.fillStyle = hot ? '#FFF0F3' : col;
  ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
}

/** Hostile round in flight: dashed incoming line (or predicted arc) ending in an impact ring on the pit. */
function drawIncoming(ctx: CanvasRenderingContext2D, pr: EnemyProjectile) {
  ctx.save();
  ctx.setLineDash(pr.kind === 'tankShell' ? [6, 6] : [10, 7]);
  ctx.lineDashOffset = still() ? 0 : -clock * 110;
  ctx.beginPath();
  let ex = PIT.x, ey = PIT.y;
  if (pr.kind === 'tankShell') {
    // predicted lob (mirrors the sim's shell gravity)
    let x = pr.x, y = pr.y, vx = pr.vx, vy = pr.vy;
    ctx.moveTo(x, y);
    for (let i = 0; i < 60; i++) {
      vy += SHELL_GRAVITY * 0.03; x += vx * 0.03; y += vy * 0.03; ctx.lineTo(x, y);
      if ((x - BUNKER.x) ** 2 + (y - BUNKER.y) ** 2 < (BUNKER_RADIUS - 8) ** 2 || y >= groundAt(x)) break;
    }
    ex = x; ey = y;
  } else {
    const d = Math.hypot(PIT.x - pr.x, PIT.y - pr.y) || 1;
    ctx.moveTo(pr.x + (PIT.x - pr.x) / d * 16, pr.y + (PIT.y - pr.y) / d * 16); ctx.lineTo(PIT.x, PIT.y);
  }
  inked(ctx, DANGER, 2.2, 3.4);
  ctx.setLineDash([]);
  if (pr.kind === 'tankShell') impactRing(ctx, ex, ey, 17, DANGER, blink(10, 0.5));
  ctx.restore();
}

/** Ranging / suppressive round (aimed at the slope, never at the pit): only a small impact cross where it lands. */
function drawRangingMark(ctx: CanvasRenderingContext2D, pr: EnemyProjectile) {
  let x = pr.x, y = pr.y, vx = pr.vx, vy = pr.vy;
  const grav = pr.kind === 'tankShell' ? SHELL_GRAVITY : 0;
  for (let i = 0; i < 90 && y < groundAt(x); i++) { vy += grav * 0.03; x += vx * 0.03; y += vy * 0.03; }
  if (x < 0 || x > W) return;
  y = groundAt(x) - 2;
  const c = 4.5;
  ctx.beginPath(); ctx.moveTo(x - c, y - c * 0.6); ctx.lineTo(x + c, y + c * 0.6); ctx.moveTo(x + c, y - c * 0.6); ctx.lineTo(x - c, y + c * 0.6);
  ctx.globalAlpha = 0.8; inked(ctx, AMBER, 1.8, 2.6); ctx.globalAlpha = 1;
}

/**
 * Aiming tank: the shell's predicted ballistic arc, dashed from the muzzle to an impact ring on
 * the pit. The dashes close up and the ring tightens as the shot charges (amber, then red).
 */
function drawTankAim(ctx: CanvasRenderingContext2D, t: Tank) {
  const k = 1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1);
  const bx = t.x + t.recoil * 2.5 + UNITS.tankBarrelOffset.x, by = t.y + UNITS.tankBarrelOffset.y;
  const mx = bx + Math.cos(t.barrel) * UNITS.tankBarrelLen, my = by + Math.sin(t.barrel) * UNITS.tankBarrelLen;
  const tx = SHELL_TARGET.x, ty = SHELL_TARGET.y;
  const T = Math.max(0.25, Math.hypot(tx - mx, ty - my) / SHELL_SPEED);
  const vx = (tx - mx) / T, vy = (ty - my - 0.5 * SHELL_GRAVITY * T * T) / T;
  const at = (s: number) => ({ x: mx + vx * s, y: my + vy * s + 0.5 * SHELL_GRAVITY * s * s });
  const hot = k > 0.45, flash = k > 0.78 && blink(12, 0.5);
  const col = flash ? '#FFF0F3' : hot ? DANGER : AMBER;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(mx, my);
  const N = 26;
  for (let i = 1; i <= N; i++) { const q = at(T * i / N); ctx.lineTo(q.x, q.y); }
  ctx.setLineDash([10, lerp(14, 4, k)]); ctx.lineDashOffset = still() ? 0 : -clock * (60 + 120 * k);
  inked(ctx, col, 2.2 + 1.2 * k, 3.6);
  ctx.setLineDash([]);
  // a bright ghost shell running the arc shows the direction of fire
  if (!still()) {
    const q = at(T * fract(clock * 0.9 + t.id * 0.37));
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(q.x, q.y, 4.4, 0, TAU); ctx.fill();
    ctx.fillStyle = hot ? '#FFE0E8' : '#FFE9B8'; ctx.beginPath(); ctx.arc(q.x, q.y, 2.8, 0, TAU); ctx.fill();
  }
  impactRing(ctx, tx, ty, lerp(46, 17, k), hot ? DANGER : AMBER, flash);
  // muzzle ring: which tank is about to fire
  ctx.beginPath(); ctx.arc(mx, my, 8 + (1 - k) * 6, 0, TAU); inked(ctx, col, 2, 3);
  ctx.restore();
}

/** Commando drop zone: bold pulsing ground ring on the knoll + drop line from the carrier. */
function drawDropZone(ctx: CanvasRenderingContext2D, x: number, carrier: Aircraft | null) {
  const y = groundAt(x) + 1, pk = pulse(7);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (carrier && carrier.x - x < 380 && carrier.x > x - 10) {
    const k = clamp(1 - (carrier.x - x) / 380, 0, 1);
    ctx.beginPath(); ctx.moveTo(carrier.x, carrier.y + 20); ctx.lineTo(x, y - 34);
    ctx.setLineDash([7, 7]); ctx.lineDashOffset = still() ? 0 : -clock * 60;
    ctx.globalAlpha = 0.45 + 0.55 * k; inked(ctx, DANGER, 2, 3);
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = `rgba(255,61,110,${0.18 + 0.14 * pk})`;
  ctx.beginPath(); ctx.ellipse(x, y, 40, 12, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y, 38 + pk * 5, 11.5 + pk * 1.5, 0, 0, TAU); inked(ctx, DANGER, 3, 3.6);
  ctx.beginPath(); ctx.ellipse(x, y, 16, 4.8, 0, 0, TAU); inked(ctx, DANGER, 2.2, 3);
  ctx.beginPath(); ctx.moveTo(x - 54, y); ctx.lineTo(x - 42, y); ctx.moveTo(x + 42, y); ctx.lineTo(x + 54, y); inked(ctx, DANGER, 2.6, 3);
  const bob = still() ? 0 : Math.sin(clock * 6) * 3;
  for (let i = 0; i < 2; i++) { chevron(ctx, x, y - 22 - i * 11 + bob, 11, Math.PI / 2); inked(ctx, i === 0 ? DANGER : '#FF8FA8', 3, 3.4); }
  tag(ctx, x, y - 52 + bob, 'COMMANDO DROP', DANGER, 9);
  ctx.restore();
}

/** Commando planting a charge on the ridge: fuse ring burning down + hazard plate + label. */
function drawLedgeDanger(ctx: CanvasRenderingContext2D, t: Trooper) {
  const k = 1 - clamp(t.stateTimer / UNITS.commandoLedgeTime, 0, 1);
  const on = blink(5 + 10 * k, 0.55);
  const cy = t.y + clamp(t.depth, -14, 10) - 4;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(t.x, cy, 26, 0, TAU); ctx.strokeStyle = UNDERLAY; ctx.lineWidth = 8; ctx.stroke();
  ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(255,61,110,0.45)'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(t.x, cy, 26, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k));
  ctx.strokeStyle = on ? '#FFF2F4' : DANGER; ctx.lineWidth = 4; ctx.stroke();
  // fuse spark at the burning end of the ring
  const fa = -Math.PI / 2 + TAU * (1 - k), fx = t.x + Math.cos(fa) * 26, fy = cy + Math.sin(fa) * 26;
  ctx.fillStyle = '#FFF4C0'; ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, TAU); ctx.fill();
  hazard(ctx, t.x, cy - 54, 15 + k * 3, on ? DANGER : AMBER, on ? '#FFF8EE' : '#1B110A');
  tag(ctx, t.x, cy - 30, 'SATCHEL CHARGE', DANGER, 9);
  ctx.restore();
}

/**
 * Banzai banner over the group: pennant, "BANZAI" label, live count and one pip per soldier
 * needed. mode 0 = massing at the rally point, 1 = wind-up (flashing), 2 = charging.
 */
function banzaiBanner(ctx: CanvasRenderingContext2D, cx: number, y: number, n: number, need: number, mode: 0 | 1 | 2) {
  const hot = mode > 0 && blink(mode === 1 ? 7 : 9, 0.55);
  const label = mode === 0 ? 'BANZAI' : mode === 1 ? 'BANZAI!' : 'BANZAI CHARGE';
  const count = mode === 2 ? `x${n}` : `${Math.min(n, need)}/${need}`;
  ctx.font = `900 15px ${FONT_DISPLAY}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const lw = ctx.measureText(label).width;
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  const cw = ctx.measureText(count).width;
  const pips = mode === 2 ? 0 : need, pip = 11;
  const w = 10 + 12 + 6 + lw + 7 + cw + (pips ? 8 + pips * pip : 0) + 9, h = 25;
  const x0 = clamp(cx - w / 2, 8, W - 8 - w), yy = y - h / 2;
  ctx.lineJoin = 'round';
  // pointer down to the group
  const px = clamp(cx, x0 + 12, x0 + w - 12);
  ctx.beginPath(); ctx.moveTo(px - 8, yy + h - 1); ctx.lineTo(px, yy + h + 9); ctx.lineTo(px + 8, yy + h - 1); ctx.closePath();
  ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(px - 5.5, yy + h - 1); ctx.lineTo(px, yy + h + 6); ctx.lineTo(px + 5.5, yy + h - 1); ctx.closePath();
  ctx.fillStyle = mode === 0 ? COLORS.hostile : DANGER; ctx.fill();
  // plate
  ctx.beginPath(); ctx.roundRect(x0, yy, w, h, 4);
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = hot ? DANGER : PLATE; ctx.fill();
  ctx.strokeStyle = hot ? '#FFE8EE' : mode === 0 ? COLORS.hostile : DANGER; ctx.lineWidth = 2; ctx.stroke();
  // pennant
  const fx = x0 + 12;
  ctx.strokeStyle = '#E9DCC8'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(fx - 2, y + 8); ctx.lineTo(fx - 2, y - 8); ctx.stroke();
  ctx.fillStyle = hot ? '#FFF4E6' : INSIGNIA; ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(fx - 1.2, y - 8); ctx.lineTo(fx + 9, y - 4.2); ctx.lineTo(fx - 1.2, y - 0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
  // label + count
  let x = x0 + 10 + 12 + 6;
  ctx.font = `900 15px ${FONT_DISPLAY}`;
  ctx.fillStyle = CREAM; ctx.fillText(label, x, y + 0.5);
  x += lw + 7;
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = hot ? '#FFF4E6' : AMBER; ctx.fillText(count, x, y + 0.5);
  x += cw + 8;
  // one diamond pip per soldier the charge needs
  for (let i = 0; i < pips; i++) {
    const qx = x + i * pip + 4.5, filled = i < n;
    ctx.beginPath(); ctx.moveTo(qx, y - 5); ctx.lineTo(qx + 5, y); ctx.lineTo(qx, y + 5); ctx.lineTo(qx - 5, y); ctx.closePath();
    if (filled) { ctx.fillStyle = hot ? '#FFF4E6' : mode === 1 ? DANGER : COLORS.hostile; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke(); }
    else { ctx.strokeStyle = 'rgba(255,226,206,0.5)'; ctx.lineWidth = 1.3; ctx.stroke(); }
  }
}

/** Committed charge: red chevrons up the slope from the lead runner to the pit. */
function drawChargeArrow(ctx: CanvasRenderingContext2D, lead: Trooper) {
  const x0 = Math.min(lead.x - 20, ARROW_MIN_X + 4), x1 = BUNKER.x + 58;
  if (x0 <= x1) return;
  const gap = 22, off = still() ? 0 : (clock * 80) % gap;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let x = x0 - off; x > x1; x -= gap) {
    const yy = groundAt(x) - 7, ang = Math.atan2(groundAt(x - 6) - groundAt(x + 6), -12);
    ctx.globalAlpha = 0.55 + 0.45 * clamp(1 - (x - x1) / 260, 0, 1);
    chevron(ctx, x, yy, 12, ang); inked(ctx, DANGER, 3.4, 3.4);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Flashing painted hazard plate over the gun pit whenever anything is about to hit it, with what is coming. */
function drawPitHazard(ctx: CanvasRenderingContext2D, threat: number, ring: boolean, icons: number) {
  const on = blink(2.5 + threat * 6, 0.6);
  const severe = threat >= 0.5;
  ctx.save();
  if (ring) {
    ctx.beginPath(); ctx.ellipse(BUNKER.x + 2, BUNKER.y - 6, 70, 40, 0, 0, TAU);
    ctx.setLineDash([12, 8]); ctx.lineDashOffset = still() ? 0 : clock * 26;
    ctx.globalAlpha = 0.4 + 0.5 * threat; inked(ctx, severe ? DANGER : AMBER, 2, 3.4);
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  // Always painted red (or amber) so a still frame reads as danger; the flash pulses the paint's value.
  const fill = severe ? (on ? DANGER : '#B3173C') : (on ? AMBER : '#C98B22');
  const mark = severe ? (on ? '#FFF8EE' : '#FFD9E2') : '#1B110A';
  const bob = still() ? 0 : Math.sin(clock * 2.7) * 2.4 + Math.sin(clock * 6.1) * 0.6;
  const sway = still() ? 0 : Math.sin(clock * 1.9 + 0.6) * 0.06;
  const r = 17 + threat * 5, x = PIVOT.x - 12, y = PIVOT.y - 84 + bob;
  hazard(ctx, x, y, r, fill, mark, sway);
  if (icons) drawThreatIcons(ctx, x - r * 1.1 - 18, y + r * 0.12, icons, severe);
  ctx.restore();
}

export function drawWarnings(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status === 'lost') return;
  const active = g.status === 'active';
  let threat = 0, ring = true, icons = 0;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // commando: drop zone while inbound, fuse + hazard on the ledge
  let dz: number | null = null, carrier: Aircraft | null = null;
  for (const c of g.aircraft) {
    if (c.kind === 'helicopter' && c.alive && c.commando && !c.commandoDone && c.state !== 'dying') { dz = BUNKER.x + UNITS.commandoDropOffset; carrier = c; }
  }
  for (const t of g.troopers) {
    if (!t.alive || !t.commando) continue;
    if (t.state === 'falling' || t.state === 'parachute') {
      const fall = Math.max(0, groundAt(t.x) - UNITS.trooperH - t.y);
      dz = clamp(t.x + t.vx * fall / 58, 170, 420);
    } else if (t.state === 'ledge' && active) { drawLedgeDanger(ctx, t); threat = Math.max(threat, 0.8); icons |= TH_COMMANDO; }
  }
  if (dz !== null && active) {
    drawDropZone(ctx, dz, carrier);
    if (!carrier || carrier.x < W) { icons |= TH_COMMANDO; threat = Math.max(threat, 0.3); }
  }

  // tanks laying their guns on the pit: ballistic arc to an impact ring
  for (const t of g.tanks) {
    if (!t.alive || t.state !== 'aiming' || !active) continue;
    drawTankAim(ctx, t); ring = false; icons |= TH_TANK;
    threat = Math.max(threat, 0.3 + 0.5 * (1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1)));
  }

  // jets: edge glyph while off-screen, seeker sweep, then the lock
  for (const c of g.aircraft) {
    if (c.kind !== 'jet' || !c.alive) continue;
    if (c.state === 'warning') { if (active) drawJetInbound(ctx, c); continue; }
    if (c.state !== 'flying' || !active || c.fired) continue;
    if (c.lockStarted) { const k = 1 - clamp(c.lock / 0.38, 0, 1); drawJetLock(ctx, c, k); ring = false; icons |= TH_JET; threat = Math.max(threat, 0.75 + 0.25 * k); }
    else if (c.x < W + 30) drawJetSeek(ctx, c);
  }

  // air mines: lock brackets + label over the VFX (a mine never hides in a fireball); one drifting
  // down onto the position also gets a dashed drop line to an impact ring and raises the pit alarm.
  if (active) for (const m of g.mines) {
    if (!m.alive) continue;
    const lx = mineLandingX(m);
    if (lx < 280) {
      const ly = groundAt(lx) - 4;
      ctx.beginPath(); ctx.moveTo(m.x - 6, m.y + 14); ctx.lineTo(lx, ly);
      ctx.setLineDash([7, 6]); ctx.lineDashOffset = still() ? 0 : -clock * 60;
      inked(ctx, DANGER, 2, 3); ctx.setLineDash([]);
      impactRing(ctx, lx, ly, 20, DANGER, blink(8, 0.5));
      icons |= TH_MINE; threat = Math.max(threat, 0.55);
    }
    ctx.lineCap = 'square';
    brackets(ctx, m.x, m.y, 22, 22, still() ? 0 : Math.sin(clock * 2 + m.id) * 0.12, 7);
    inked(ctx, DANGER, 2.4, 3);
    ctx.lineCap = 'round';
    tag(ctx, m.x, m.y + 33, 'AIR MINE', DANGER, 9);
  }

  // rounds in the air: every aimed one raises the pit alarm, the nearest few get incoming lines.
  // Ranging / suppressive rounds never hit the pit: no alarm, no pit line, just a small impact cross.
  const inbound: Array<{ pr: EnemyProjectile; d: number }> = [];
  for (const pr of g.enemyProjectiles) {
    if (!pr.alive) continue;
    if (g.isSuppressive(pr)) { if (active) drawRangingMark(ctx, pr); continue; }
    const d = Math.hypot(PIT.x - pr.x, PIT.y - pr.y);
    inbound.push({ pr, d });
    icons |= pr.kind === 'missile' ? TH_JET : pr.kind === 'tankShell' ? TH_TANK : TH_HELI;
    threat = Math.max(threat, 0.6 + 0.4 * clamp(1 - d / 600, 0, 1));
  }
  inbound.sort((p, q) => p.d - q.d);
  for (let i = 0; i < Math.min(MAX_INCOMING_LINES, inbound.length); i++) drawIncoming(ctx, inbound[i]!.pr);

  // banzai: banner over the massing group (with count), flashing in the wind-up, then over the charge
  if (active) {
    let rallyN = 0, rallyX = 0, officer = false, windup = false;
    for (const t of g.troopers) {
      if (!t.alive || t.commando || t.state !== 'rallied' || t.chargeGroup !== null) continue;
      rallyN++; rallyX += t.x; officer = officer || t.officer;
    }
    for (const b of g.banzai) {
      if (b.resolved) continue;
      const ms: Trooper[] = [];
      for (const id of b.members) { const t = g.troopers.find(o => o.id === id && o.alive); if (t) ms.push(t); }
      if (ms.length === 0) continue;
      if (!b.committed) {
        let cx = 0; for (const t of ms) cx += t.x; cx /= ms.length;
        banzaiBanner(ctx, cx, GROUND_Y - 74, ms.length, b.members.length, 1);
        windup = true; threat = Math.max(threat, 0.45); icons |= TH_BANZAI;
      } else {
        let lead: Trooper | null = null, n = 0, cx = 0;
        for (const t of ms) if (t.state === 'charging' || t.state === 'climbing') { n++; cx += t.x; if (!lead || t.x < lead.x) lead = t; }
        if (!lead) continue;
        cx /= n;
        drawChargeArrow(ctx, lead);
        banzaiBanner(ctx, cx, Math.min(GROUND_Y, groundAt(cx)) - 72, n, b.members.length, 2);
        threat = Math.max(threat, 0.6); icons |= TH_BANZAI;
      }
    }
    if (!windup && rallyN > 0) {
      const need = officer ? Math.max(2, g.banzaiSize() - 1) : g.banzaiSize();
      banzaiBanner(ctx, rallyX / rallyN, GROUND_Y - 74, rallyN, need, 0);
    }
  }

  if (threat > 0) drawPitHazard(ctx, threat, ring, icons);
  ctx.restore();
}
