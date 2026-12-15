// Hostile and friendly units plus their in-world threat telegraphs.
//
// Colour language: hostiles keep the painted desert camo but wear ONE rim language at all times:
// a crisp ink outline, a red-orange rim and a thin pale outer hairline that strengthens at dusk
// (separation from the magenta sky); red insignia and blinking red strobes. Friendlies wear
// teal/cyan. Every threat to the pit keeps one telegraph strength (dark underlay, signal red,
// white-hot core) but each threat class has its own shape (jet lock brackets, missile spinning
// ring, rocket chevron ring, shell beaded arc + impact cross, mine drop line + ground ring, banzai
// chevron arrows, commando dagger plate), drawn on every lethal round at every rank. One priority
// rule (Nex Machina) decides only the long line or arc: the next hit draws it as the candy stripe,
// the one after in its class pattern, the rest none. Everything aimed at the pit merges into ONE
// bracket around the pit plus a docked row of threat icons, and a pin on the player's reticle
// points at the next hit. Labels draw last, never in the caption strip, never in the attract demo.
import { assets, type Sprite } from '../assets.js';
import { BUNKER, COLORS, KNOLL_FOOT_X, PIVOT, UNITS, W, H, groundAt } from '../config.js';
import { clamp, lerp, smoothstep } from '../collision.js';
import type { Game, ThreatKind } from '../game.js';
import type { Aircraft, AirMine, EnemyProjectile, Jet, Tank, Trooper } from '../types.js';
import { TAU, FONT_DISPLAY, clock, pos, duskAmount, duskFilter, drawAlertDiamond, fract, getPuff, puffCache, reducedMotion, star } from './common.js';

// ---- palette & timing helpers ------------------------------------------------------------
const INK = '#120A07';             // outline / underlay ink
const INSIGNIA = '#D92A1A';        // painted hostile red
const AMBER = COLORS.warning;      // wind-up amber
const CREAM = '#FFF4E6';
const PLATE = 'rgba(22,10,10,0.9)'; // dark telegraph plate
const HOSTILE_RIM = '#FF4A22';     // the one hostile rim colour, day and dusk
const HAIRLINE = '#FFEBCB';        // thin pale outer hairline around every hostile (strengthens at dusk)
const HAIR_DAY = 0.42, HAIR_DUSK = 1;
// Telegraph ink: a hot signal red that leans orange (so it never melts into the magenta dusk sky),
// a white-hot core, and a dark underlay that separates both from any plate, smoke or fireball.
const TEL = '#FF3A22';
const TEL_HOT = '#FFF4EC';
const TEL_UNDER = 'rgba(14,4,6,0.8)';
const DANGER = TEL;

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
// Each airframe or hull is pre-composited once into offscreen layers (stored in the shared
// puffCache so a context restore rebuilds them): the base (ink outline + coloured under-rim +
// body with painted insignia), a dusk variant (pale rim + dusk-graded body), a charred body,
// and the hit flash pair: a bright outer outline ring and a tinted body that is added on top.
// Painted sprites (heli, transport, jet, tank) and procedural airframes (gunship, relief jet,
// tank variants) share the pipeline, so every silhouette gets the same outline and rim.
type UnitName = 'heli' | 'gunship' | 'transport' | 'jet' | `fjet${number}` | 'tank' | 'tank1' | 'tank2';
type Livery = 'hostile' | 'friendly';
type Layer = 'base' | 'body' | 'dusk' | 'char' | 'ring' | 'tint' | 'shadow';
/** Any image source with its logical draw size (painted sprites or procedural canvases). */
interface Src { img: CanvasImageSource; w: number; h: number; }
const SS = 2, PAD = 4;
const LIVERY_FILTER: Record<Livery, string> = {
  hostile: 'contrast(1.12) saturate(1.08) brightness(0.93)',
  friendly: 'contrast(1.06) saturate(1.05)'
};

function layerCanvas(s: Src): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = Math.ceil((s.w + PAD * 2) * SS); c.height = Math.ceil((s.h + PAD * 2) * SS);
  const x = c.getContext('2d');
  x?.setTransform(SS, 0, 0, SS, (s.w / 2 + PAD) * SS, (s.h / 2 + PAD) * SS);
  return [c, x];
}

function silhouette(s: Src, color: string) {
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
  } else if (name === 'tank' || name === 'tank1' || name === 'tank2') {
    band(0.2, 0.335, 0.8, 0.375, INK); band(0.2, 0.345, 0.8, 0.368, main);            // turret band
    band(0.16, 0.585, 0.93, 0.645, INK); band(0.16, 0.595, 0.93, 0.635, main);        // hull stripe
    roundel(x, X(0.375), Y(0.255), 3.3, friendly);
  }
  // procedural airframes (gunship, relief jet) paint their own markings
}

/**
 * Outline stack. Friendly: a cyan rim biased downward, then a crisp ink outline. Hostile (`hair`
 * > 0): a thin pale outer hairline at `hair` opacity, a red-orange rim that runs all the way
 * round (heavier underneath, lit from the burning desert below), then the ink outline.
 */
function buildRim(s: Src, rimColor: string, hair = 0) {
  const [c, x] = layerCanvas(s);
  if (!x) return c;
  const rim = silhouette(s, rimColor), ink = silhouette(s, INK);
  x.setTransform(1, 0, 0, 1, 0, 0);
  const ring = (img: HTMLCanvasElement, r: number, bias: number, to = x) => {
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; to.drawImage(img, Math.cos(a) * r * SS, (Math.sin(a) * r + bias) * SS); }
  };
  if (hair > 0) {
    const [hc, hx] = layerCanvas(s);
    if (hx) { hx.setTransform(1, 0, 0, 1, 0, 0); ring(silhouette(s, HAIRLINE), 3.4, 0.2, hx); }
    x.globalAlpha = hair; x.drawImage(hc, 0, 0); x.globalAlpha = 1;
    ring(rim, 2.6, 0.6);
  } else ring(rim, 2.1, 1.1);
  ring(ink, 1.3, 0);
  return c;
}

/** Bright outline ring hugging the outside of the ink outline (the body itself stays visible). */
function buildFlashRing(s: Src) {
  const [c, x] = layerCanvas(s);
  if (!x) return c;
  const white = silhouette(s, '#FFFFFF');
  x.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; x.drawImage(white, Math.cos(a) * 3.3 * SS, Math.sin(a) * 3.3 * SS); }
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; x.drawImage(white, Math.cos(a) * 1.3 * SS, Math.sin(a) * 1.3 * SS); }
  x.drawImage(white, 0, 0);
  return c;
}

function unitLayer(name: UnitName, s: Src, livery: Livery, layer: Layer): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `unit:${name}:${livery}:${layer}`;
  const hit = puffCache.get(key);
  if (hit) return hit;
  let c: HTMLCanvasElement;
  if (layer === 'base' || layer === 'dusk') {
    // Outline + rim + body. Hostiles keep the same red-orange rim at dusk (only the pale outer
    // hairline strengthens and the body is graded); friendlies lift their cyan rim.
    const body = unitLayer(name, s, livery, 'body');
    const friendly = livery === 'friendly';
    const rim = friendly ? (layer === 'base' ? '#6FE6F5' : '#B4F5FF') : HOSTILE_RIM;
    c = buildRim(s, rim, friendly ? 0 : layer === 'base' ? HAIR_DAY : HAIR_DUSK);
    const x = c.getContext('2d');
    if (x && body) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      if (layer === 'dusk') x.filter = duskFilter(1);
      x.drawImage(body, 0, 0);
      x.filter = 'none';
    }
  } else if (layer === 'ring') c = buildFlashRing(s);
  else if (layer === 'shadow') c = silhouette(s, '#0B0406');
  else if (layer === 'body') {
    const [cc, x] = layerCanvas(s); c = cc;
    if (x) {
      x.filter = LIVERY_FILTER[livery];
      x.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
      x.filter = 'none'; x.globalCompositeOperation = 'source-atop';
      paintMarkings(x, name, s.w, s.h, livery);
    }
  } else if (layer === 'tint') {
    // Hit-flash body: mostly white with a trace of the body's own shading. Added on top of the
    // body it drives the whole silhouette to white-hot (Metal Slug), while the darkest panel lines
    // stay a light grey and the ink outline outside the body stays dark, so the shape still reads.
    const body = unitLayer(name, s, livery, 'body');
    const [cc, x] = layerCanvas(s); c = cc;
    if (x && body) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(body, 0, 0);
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = 'rgba(255,252,244,0.74)'; x.fillRect(0, 0, c.width, c.height);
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

/** A procedural airframe or hull painted once (at 3x) into a cached canvas and handed to the layer pipeline. */
const srcCache = new Map<string, Src>();
function procSrc(key: string, w: number, h: number, paint: (x: CanvasRenderingContext2D) => void): Src | null {
  if (typeof document === 'undefined') return null;
  const k = `src:${key}`;
  const known = srcCache.get(k), canvas = puffCache.get(k);
  if (known && canvas && known.img === canvas) return known;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * 3); c.height = Math.ceil(h * 3);
  const x = c.getContext('2d');
  if (x) { x.setTransform(3, 0, 0, 3, w * 1.5, h * 1.5); x.lineJoin = 'round'; x.lineCap = 'round'; paint(x); }
  puffCache.set(k, c);
  const s: Src = { img: c, w, h };
  srcCache.set(k, s);
  return s;
}

/**
 * Hit sparks: a ring of short bright streaks bursting out around a struck unit for the whole
 * flash, so a still frame catches the hit. Vector strokes only (no sprite draws).
 */
function hitSparks(ctx: CanvasRenderingContext2D, rx: number, ry: number, flash: number, seed: number) {
  const k = clamp(flash, 0, 1), grow = 1 - k;
  const n = 9, prev = ctx.lineCap;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i + 0.37 * ((seed * 7 + i * 3) % 5)) / n * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    const r0 = 0.82 + grow * 0.34, len = 0.3 + 0.2 * ((i * 5 + seed) % 3) / 2;
    ctx.moveTo(c * rx * r0, s * ry * r0); ctx.lineTo(c * rx * (r0 + len), s * ry * (r0 + len * 0.8));
  }
  ctx.strokeStyle = 'rgba(255,128,40,0.95)'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.strokeStyle = '#FFFBE6'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.lineCap = prev;
}

/** Opacity of a drop shadow cast by the next drawUnit call (set by drawAircraft for overlapping airframes). */
let shadowNext = 0;
/** Draws a cached unit centred at the origin: outlined base, dusk variant, char and hit flash. */
function drawUnit(ctx: CanvasRenderingContext2D, name: UnitName, s: Src, livery: Livery, flash: number, dusk: number, char = 0) {
  const base0 = unitLayer(name, s, livery, 'base');
  if (!base0) return;
  const x0 = -(s.w / 2 + PAD), y0 = -(s.h / 2 + PAD), cw = base0.width / SS, ch = base0.height / SS;
  const base = ctx.globalAlpha;
  if (shadowNext > 0) {
    // slight drop shadow onto the airframe below (an overlap reads as intentional layering)
    const sh = unitLayer(name, s, livery, 'shadow');
    if (sh) { ctx.globalAlpha = base * shadowNext; ctx.drawImage(sh, x0 + 2.5, y0 + 4, cw, ch); ctx.globalAlpha = base; }
    shadowNext = 0;
  }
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
    // Hit flash: held at full strength for its whole (short) life so a still frame catches it.
    // A strong additive white drives the body to white-hot, a white outline ring hugs the ink
    // outline (the silhouette stays crisp) and a ring of sparks bursts out around the hull.
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    over('tint', still() ? 0.5 : 1);
    ctx.globalCompositeOperation = prev;
    over('ring', 1);
    ctx.globalAlpha = base;
    if (!still()) hitSparks(ctx, Math.min(50, s.w * 0.56), Math.min(30, s.h * 0.7), flash, Math.round(s.w));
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
function tag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, edge: string = TEL, size = 10, ink: string = CREAM) {
  ctx.font = `900 ${size}px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 10, h = size + 6;
  ctx.fillStyle = PLATE;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 3); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = ink; ctx.fillText(text, x, y + 0.5);
}

// Threat-type pictograms for the pit indicator, so the player sees *what* is coming.
type IconId = 'jet' | 'tank' | 'banzai' | 'commando' | 'mine' | 'gunship' | 'heli' | 'transport';
const ICON_OF: Record<ThreatKind, IconId> = {
  jet: 'jet', missile: 'jet', tank: 'tank', shell: 'tank', gunship: 'gunship', rocket: 'gunship', banzai: 'banzai', commando: 'commando', mine: 'mine'
};
/** Pictogram in a 16x16 box centred at the origin; fill and stroke are preset by the caller. */
function iconGlyph(ctx: CanvasRenderingContext2D, id: IconId) {
  if (id === 'jet') {
    ctx.beginPath();
    ctx.moveTo(-8, 0.4); ctx.lineTo(1, -1.8); ctx.lineTo(4.4, -6.4); ctx.lineTo(6.8, -6.4); ctx.lineTo(6, -1.4); ctx.lineTo(8, -0.6); ctx.lineTo(8, 1.4);
    ctx.lineTo(1.6, 1.8); ctx.lineTo(4.6, 6.4); ctx.lineTo(2, 6.4); ctx.lineTo(-2.4, 1.6); ctx.closePath(); ctx.fill();
  } else if (id === 'tank') {
    ctx.beginPath(); ctx.roundRect(-7, 0.4, 14, 5, 2); ctx.roundRect(-2.6, -3.8, 7.6, 4.6, 1.6); ctx.fill();
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-1.6, -2); ctx.lineTo(-8.4, -4.4); ctx.stroke();
  } else if (id === 'banzai') {
    ctx.lineWidth = 2.2; ctx.beginPath();
    for (let i = 0; i < 3; i++) { const x = -5 + i * 5; ctx.moveTo(x + 3.2, -4.6); ctx.lineTo(x - 1, 0); ctx.lineTo(x + 3.2, 4.6); }
    ctx.stroke();
  } else if (id === 'commando') {
    // dagger
    ctx.beginPath(); ctx.moveTo(-7.5, 3.8); ctx.lineTo(3, -6.2); ctx.lineTo(4.2, -5); ctx.lineTo(-5.8, 5.4); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(1.4, -0.6); ctx.lineTo(5.6, 3.6); ctx.moveTo(3.6, 1.6); ctx.lineTo(7, 5); ctx.stroke();
  } else if (id === 'mine') {
    ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, TAU); ctx.fill();
    ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.moveTo(Math.cos(a) * 3.4, Math.sin(a) * 3.4); ctx.lineTo(Math.cos(a) * 6.6, Math.sin(a) * 6.6); }
    ctx.stroke();
  } else if (id === 'heli') {
    // troop helicopter: round cabin, tail boom, rotor bar, skids
    ctx.beginPath(); ctx.ellipse(-2.4, 0.6, 5.8, 3.8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2, -1.2); ctx.lineTo(8, -2.6); ctx.lineTo(8, 0.4); ctx.lineTo(2, 1.6); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-8.4, -5.2); ctx.lineTo(5, -5.2); ctx.moveTo(-2, -5.2); ctx.lineTo(-2, -3); ctx.moveTo(-7, 6); ctx.lineTo(2.4, 6); ctx.stroke();
  } else if (id === 'transport') {
    // cargo transport: long body, high wing, tall fin
    ctx.beginPath(); ctx.moveTo(-8.4, 1.6); ctx.quadraticCurveTo(-8, -1.6, -4.6, -1.8); ctx.lineTo(4.6, -1.6); ctx.lineTo(7, -6.6); ctx.lineTo(8.6, -6.6); ctx.lineTo(8.4, 0.6); ctx.lineTo(-6, 3.2); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-5.6, -3.4); ctx.lineTo(3.6, -3.4); ctx.stroke();
  } else {
    // gunship: slim body, stub wing with a pod, rotor bar
    ctx.beginPath(); ctx.moveTo(-8, 1.8); ctx.quadraticCurveTo(-6, -2.2, -1, -2.2); ctx.lineTo(3, -1); ctx.lineTo(8, -0.4); ctx.lineTo(8, 1.2); ctx.lineTo(1, 2.4); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(6, -5); ctx.moveTo(-1.5, -5); ctx.lineTo(-1.5, -2.2); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-4.5, 3.6, 7, 2.6, 1.2); ctx.fill();
  }
}

/** One pictogram chip: dark plate, coloured frame, cream glyph. `size` is the chip's edge in px. */
function iconChip(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, id: IconId, edge: string) {
  const h = size / 2;
  ctx.fillStyle = PLATE; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(x - h, y - h, size, size, 4); ctx.stroke(); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = size > 20 ? 2.2 : 1.6; ctx.stroke();
  ctx.save(); ctx.translate(x, y); const k = size / 22; ctx.scale(k, k);
  ctx.fillStyle = CREAM; ctx.strokeStyle = CREAM; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  iconGlyph(ctx, id);
  ctx.restore();
}

/** Adds an open chevron centred at (x,y) pointing along angle `ang` to the current path. */
function chevronPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, ang: number) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const bx = x - c * size * 0.5, by = y - s * size * 0.5;
  ctx.moveTo(bx - s * size * 0.8, by + c * size * 0.8); ctx.lineTo(x + c * size * 0.5, y + s * size * 0.5); ctx.lineTo(bx + s * size * 0.8, by - c * size * 0.8);
}
/** Starts a path holding one open chevron (stroke it with `inked`). */
function chevron(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, ang: number) {
  ctx.beginPath(); chevronPath(ctx, x, y, size, ang);
}

/** Four L-shaped corner brackets around (x,y), rotated by `rot` (adds to the current path). */
function brackets(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, arm: number) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const P = (px: number, py: number): [number, number] => [x + px * c - py * s, y + px * s + py * c];
  ctx.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const a = P(sx * rx, sy * ry - sy * arm), b = P(sx * rx, sy * ry), d = P(sx * rx - sx * arm, sy * ry);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d[0], d[1]);
  }
}

/** Stroke the current path twice: dark underlay, then colour. */
function inked(ctx: CanvasRenderingContext2D, col: string, width: number, under = 3) {
  ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = width + under; ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke();
}

/**
 * THE telegraph stroke (one style for every threat aimed at the pit): a candy stripe. A solid
 * dark underlay, a white-hot line and saturated red segments marching along it toward the target,
 * so it holds at full contrast over a bright day sky, a magenta dusk sky, smoke and fireballs.
 * `flash` inverts it (red line, white segments) for the last instant before impact.
 */
function candy(ctx: CanvasRenderingContext2D, width: number, speed = 90, flash = false, seg = 9) {
  const cap = ctx.lineCap;
  ctx.setLineDash([]);
  ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = width + 3.6; ctx.stroke();
  ctx.strokeStyle = flash ? TEL : TEL_HOT; ctx.lineWidth = width; ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.setLineDash([seg, seg * 0.72]); ctx.lineDashOffset = still() ? 0 : -clock * speed;
  ctx.strokeStyle = flash ? TEL_HOT : TEL; ctx.lineWidth = Math.max(1.3, width * 0.74); ctx.stroke();
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.lineCap = cap;
}

// ---- class telegraph shapes ---------------------------------------------------------------------
// Every lethal round and every wind-up wears its own class shape at EVERY rank (rank only scales it):
//   jet      = lock brackets around the airframe      missile  = big spinning lock ring
//   rocket   = small chevron ring + short dashed lead  shell    = dotted ballistic arc + impact cross
//   mine     = vertical drop line + ground ring        banzai   = chevron arrows
//   commando = dagger plate
// Rank decides only the long line or arc to the pit: the next hit draws it as the candy stripe, the
// one after in its class pattern (solid, long dash, dash, beads), later ones not at all. All of it
// keeps one strength: a dark underlay, saturated signal red and a white-hot core.
type LineStyle = 'candy' | 'solid' | 'longdash' | 'dash' | 'dots';
const CLASS_LINE: Record<ThreatKind, LineStyle> = {
  jet: 'solid', missile: 'longdash', rocket: 'dash', gunship: 'dash', shell: 'dots', tank: 'dots', mine: 'solid', banzai: 'solid', commando: 'dash'
};
/** The next threat to hit (rank 0) wears the candy stripe; the others their class pattern. */
const lineOf = (kind: ThreatKind, s: number): LineStyle => s > 0.9 ? 'candy' : CLASS_LINE[kind];

/** Strokes the current path in a telegraph line style (always on a dark underlay). */
function telLine(ctx: CanvasRenderingContext2D, style: LineStyle, width: number, speed = 90, flash = false, seg = 9) {
  if (style === 'candy') { candy(ctx, width, speed, flash, seg); return; }
  const cap = ctx.lineCap;
  const red = flash ? TEL_HOT : TEL, hot = flash ? TEL : TEL_HOT;
  ctx.lineDashOffset = still() ? 0 : -clock * speed;
  if (style === 'dots') {
    // round beads: a dark ring, a red bead and a white-hot core (bigger and hotter than the cyan mortar dots)
    ctx.lineCap = 'round'; ctx.setLineDash([0.01, width * 3.4 + 4]);
    ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = width + 4.6; ctx.stroke();
    ctx.strokeStyle = red; ctx.lineWidth = width + 1.8; ctx.stroke();
    ctx.strokeStyle = hot; ctx.lineWidth = width * 0.62; ctx.stroke();
  } else {
    if (style !== 'solid') { ctx.lineCap = 'butt'; ctx.setLineDash(style === 'longdash' ? [18, 8] : [7, 6]); }
    ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = width + 3.6; ctx.stroke();
    ctx.strokeStyle = red; ctx.lineWidth = width; ctx.stroke();
    ctx.strokeStyle = hot; ctx.lineWidth = Math.max(0.9, width * 0.36); ctx.stroke();
  }
  ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.lineCap = cap;
}

/** Jet: four lock brackets around the airframe, closing in (k 0..1) as the lock completes. */
function jetBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, w: number, hot: boolean) {
  ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
  brackets(ctx, x, y, lerp(JET_HALF + 13, JET_HALF + 4, k), lerp(22, 16, k), 0, 9);
  inked(ctx, hot ? TEL_HOT : TEL, w, 3.4);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
}

/** Missile: a big spinning lock ring (four red arcs on a dark ring, white-hot ticks pointing in). */
function missileRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, w: number, phase: number, hot: boolean) {
  const rot = still() ? 0.4 : clock * 3.4 + phase;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = w + 3.4; ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 4; i++) { const a0 = rot + i * TAU / 4 + 0.26; ctx.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r); ctx.arc(x, y, r, a0, a0 + TAU / 4 - 0.52); }
  ctx.strokeStyle = hot ? TEL_HOT : TEL; ctx.lineWidth = w; ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 4; i++) { const a = rot + i * TAU / 4, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(x + c * (r + 4.5), y + s * (r + 4.5)); ctx.lineTo(x + c * (r - 6), y + s * (r - 6)); }
  inked(ctx, hot ? TEL : TEL_HOT, 2.2, 2.8);
}

/** Rocket: a small ring of three chevrons pointing in at the round, turning slowly. */
function chevronRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, size: number, w: number, phase: number, hot = false) {
  const rot = still() ? 0 : clock * 2.6 + phase;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { const a = rot + i * TAU / 3; chevronPath(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, size, a + Math.PI); }
  inked(ctx, hot ? TEL_HOT : TEL, w, 3);
}

/** Tank shell: an impact cross where the round comes down (white-hot in its last instant). */
function impactCross(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, hot: boolean) {
  if (x < -10 || x > W + 10) return;
  ctx.beginPath();
  ctx.moveTo(x - size, y - size * 0.62); ctx.lineTo(x + size, y + size * 0.62);
  ctx.moveTo(x + size, y - size * 0.62); ctx.lineTo(x - size, y + size * 0.62);
  inked(ctx, hot ? TEL_HOT : TEL, 2.6, 3.4);
  ctx.fillStyle = hot ? TEL : TEL_HOT; ctx.beginPath(); ctx.arc(x, y, 1.7, 0, TAU); ctx.fill();
}

/** Commando: the dagger chip (the small form of the COMMANDO plate). */
function daggerChip(ctx: CanvasRenderingContext2D, x: number, y: number, hot: boolean) {
  iconChip(ctx, x, y, 17, 'commando', hot ? TEL_HOT : TEL);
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

// ---- threat priority --------------------------------------------------------------------------
// Game.nextThreats() lists every live attack on the pit, soonest first. Each threat keeps a
// displayed strength that eases toward its rank's target (1 for the next to hit, 0.8 for the one
// after, 0 for the rest), so a rank change cross-fades instead of popping. Every rank keeps its
// class shape on the unit or round; ranks 0 and 1 add the long line or arc at full contrast (the
// candy stripe for rank 0, the class pattern for rank 1, a touch thinner, never dimmer). The
// ranking is refreshed once per frame by drawRallyMarker (the first units layer the compositor calls).
interface ThreatView { id: number; rank: number; s: number; target: number; eta: number; kind: ThreatKind; x: number; y: number; seen: boolean; }
const threatViews = new Map<number, ThreatView>();
/** Live threats in rank order (index 0 = next to hit). Rebuilt each frame. */
const ranked: ThreatView[] = [];
let tvGame: Game | null = null, tvTime = -1, telegraphsLive = false;
const RANK_TARGET = [1, 0.8] as const;

function rankThreats(g: Game) {
  telegraphsLive = g.status === 'active';
  const list = telegraphsLive ? g.nextThreats() : [];
  // Sim time since the last ranked frame: a normal frame eases, a jump (QA step, restart) snaps.
  const dt = g === tvGame ? g.elapsed - tvTime : -1;
  const snap = !(dt >= 0 && dt < 0.25);
  tvGame = g; tvTime = g.elapsed;
  // Hysteresis: the current leader keeps its place unless another threat is clearly sooner.
  const keyed = list.map(t => { const v = threatViews.get(t.id); return { t, e: t.eta - (v?.rank === 0 ? 0.25 : v?.rank === 1 ? 0.1 : 0) }; });
  keyed.sort((p, q) => p.e - q.e);
  for (const v of threatViews.values()) v.seen = false;
  ranked.length = 0;
  keyed.forEach(({ t }, i) => {
    const target = i < RANK_TARGET.length ? RANK_TARGET[i]! : 0;
    let v = threatViews.get(t.id);
    if (!v) { v = { id: t.id, rank: i, s: snap ? target : 0, target, eta: t.eta, kind: t.kind, x: t.x, y: t.y, seen: true }; threatViews.set(t.id, v); }
    v.rank = i; v.target = target; v.eta = t.eta; v.kind = t.kind; v.x = t.x; v.y = t.y; v.seen = true;
    ranked.push(v);
  });
  const k = snap ? 1 : 1 - Math.exp(-dt * 10);
  for (const [id, v] of threatViews) {
    if (!v.seen) { threatViews.delete(id); continue; }
    v.s += (v.target - v.s) * k;
  }
}
/** Displayed telegraph strength of a live threat (about 1, 0.8 or 0 by rank), or -1 if `id` is not a live threat. */
function strength(id: number) { const v = threatViews.get(id); return v ? v.s : -1; }
/** Opacity of a rank-0/1 telegraph: full for both, fading out only as a threat drops to rank 2+. */
const telA = (s: number) => smoothstep(0.06, 0.42, s);
/** Stroke width of a telegraph: `w` for the next threat to hit, about 80% of it for the one after. */
const telW = (s: number, w = 2.8) => w * (0.8 + 0.2 * smoothstep(0.82, 0.98, s));
/** Alpha of the rank-2+ (muted) form of a wind-up on the unit itself. */
const markerAlpha = (s: number) => s < 0 ? 0 : 0.9 * (1 - smoothstep(0.05, 0.42, s));
/** Alpha of rank-0/1 labels and plates. */
const labelAlpha = (s: number) => smoothstep(0.5, 0.74, s);

/** Refreshes the threat ranking for this frame (every telegraph is drawn later, in drawWarnings). */
export function drawRallyMarker(_ctx: CanvasRenderingContext2D, g: Game) {
  rankThreats(g);
}

// ---- aircraft ------------------------------------------------------------------------------
function dyingRotation(c: Aircraft) {
  // Nose-down (negative) roll that steepens as the airframe falls.
  if (c.kind === 'helicopter') return -(0.3 + Math.min(0.7, c.spin * 0.085)) + Math.sin(c.spin * 1.7) * 0.2;
  return -Math.min(c.kind === 'jet' ? 0.95 : 0.75, 0.14 + c.spin * 0.3);
}

/** Flames that cling to a falling airframe, streaming up and back (world space). */
function drawAirframeFire(ctx: CanvasRenderingContext2D, c: Aircraft, x: number, y: number, rot: number) {
  const pts: ReadonlyArray<readonly [number, number]> = c.kind === 'helicopter' ? [[heliGeo(c.variant === 'gunship').brk - 3, -1], [-4, -12]]
    : c.kind === 'jet' ? [[42, 3], [8, 2]] : [[-39, -5], [-32, 14], [35, -2]];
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
/** Transports are drawn 1.15x their sprite size (the C-130 dwarfs a helicopter); the sim's hit radius matches. */
const TRANSPORT_SCALE = 1.15;
/** Jets are drawn longer and slimmer than their sprite (a fast jet, not a helicopter-sized blob). */
const JET_STRETCH_X = 1.24, JET_STRETCH_Y = 0.86;
/** Half length of the drawn jet airframe. */
const JET_HALF = 51;
/** Rough half extents of an airframe (for overlap tests). */
function airHalf(c: Aircraft): [number, number] {
  return c.kind === 'transport' ? [90, 35] : c.kind === 'jet' ? [JET_HALF, 12] : c.variant === 'gunship' ? [44, 17] : [40, 16];
}
/** True if `c` overlaps an airframe drawn before it (index < i) in this frame's draw order. */
function overlapsBelow(i: number, a: number) {
  const c = airOrder[i]!, p = pos(c, a), [hw, hh] = airHalf(c);
  for (let j = 0; j < i; j++) {
    const o = airOrder[j]!;
    if (o.state === 'dying') continue;
    const q = pos(o, a), [ow, oh] = airHalf(o);
    if (Math.abs(p.x - q.x) < hw + ow - 6 && Math.abs(p.y - q.y) < hh + oh - 4) return true;
  }
  return false;
}

/** Captions and banners own the top strip: no in-world label, pip or plate is drawn above this y. */
const HUD_TOP = 58;

/** Compact damage pips (no word) on a small dark bar, tucked just above a damaged heavy airframe. */
function pipBar(ctx: CanvasRenderingContext2D, x: number, y: number, hp: number, maxHp: number) {
  const pw = 5, ph = 4, gap = 1.6;
  const w = maxHp * pw + (maxHp - 1) * gap + 5, h = ph + 4, x0 = x - w / 2, y0 = y - h / 2;
  ctx.fillStyle = 'rgba(18,9,7,0.9)';
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.6)'; ctx.lineWidth = 1; ctx.stroke();
  for (let i = 0; i < maxHp; i++) {
    ctx.fillStyle = i < hp ? (hp <= 1 ? TEL : AMBER) : 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0 + 2.5 + i * (pw + gap), y0 + 2, pw, ph);
  }
}

/**
 * Muzzle flash per helicopter this frame (strafing gunships and door gunners): a strength (1 while a
 * round has just left the gun, softer while the burst's last rounds are still close) and the firing
 * angle. Derived from the tracers in flight, so the flash always sits where the dashes come from.
 */
const gunFlash = new Map<number, { k: number; ang: number }>();
/** Sim muzzle of a helicopter's strafing gun (matches Game.updateStrafe). */
const gunMuzzle = (h: Aircraft & { kind: 'helicopter' }): [number, number] => h.variant === 'gunship' ? [-24, 9] : [-4, 12];
function scanGunFire(g: Game) {
  gunFlash.clear();
  for (const c of g.aircraft) {
    if (c.kind !== 'helicopter' || !c.alive || c.state === 'dying') continue;
    // mid-burst (and still allowed to fire, as in Game.updateStrafe): the gun hammers even between two rounds
    const gun = c.variant === 'gunship';
    if ((c.burstLeft ?? 0) > 0 && g.status === 'active' && c.x <= W - 24 && c.x >= (gun ? 300 : 430) && !(gun && c.state === 'dropTell')) {
      const [mx, my] = gunMuzzle(c), tx = c.burstX ?? 380;
      gunFlash.set(c.id, { k: 1, ang: Math.atan2(groundAt(tx) - (c.y + my), tx - (c.x + mx)) });
    }
  }
  for (const p of g.enemyProjectiles) {
    if (!p.alive || !g.isTracer(p)) continue;
    const sp = Math.hypot(p.vx, p.vy) || 1;
    for (const c of g.aircraft) {
      if (c.kind !== 'helicopter' || !c.alive || c.state === 'dying') continue;
      const [lx, ly] = gunMuzzle(c), dx = p.x - (c.x + lx), dy = p.y - (c.y + ly);
      const d = Math.hypot(dx, dy);
      if (d > 170 || dx * p.vx + dy * p.vy < 0 || Math.abs(dx * p.vy - dy * p.vx) / sp > 16) continue;
      const k = d < 70 ? 1 : 0.5, cur = gunFlash.get(c.id);
      if (!cur || k > cur.k) gunFlash.set(c.id, { k, ang: Math.atan2(p.vy, p.vx) });
    }
  }
}

/** Star-shaped muzzle bloom along `ang` (local coordinates): ink edge, orange, yellow, white-hot core. */
function muzzleFlash(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, k: number, seed: number) {
  const f = still() ? 0.8 : 0.6 + 0.4 * fract(Math.sin(Math.floor(clock * 60) * 12.9898 + seed * 78.233) * 43758.5453);
  const L = (13 + 8 * f) * (0.7 + 0.3 * k), r0 = 2.4 + 1.2 * k;
  // an eight-point star with a long forward flare (perpendicular side spikes: it never reads as an arrowhead)
  const Q = Math.PI / 4;
  const spikes: ReadonlyArray<readonly [number, number]> = [[-3 * Q, 0.24], [-2 * Q, 0.52], [-Q, 0.3], [0, 1], [Q, 0.3], [2 * Q, 0.52], [3 * Q, 0.24], [4 * Q, 0.3]];
  const star = (sc: number) => {
    ctx.beginPath();
    for (let i = 0; i < spikes.length; i++) {
      const [a0, l] = spikes[i]!, [a1] = spikes[(i + 1) % spikes.length]!;
      const mid = i === spikes.length - 1 ? (a0 + a1 + TAU) / 2 : (a0 + a1) / 2;
      ctx.lineTo(Math.cos(a0) * L * l * sc, Math.sin(a0) * L * l * sc);
      ctx.lineTo(Math.cos(mid) * r0 * sc, Math.sin(mid) * r0 * sc);
    }
    ctx.closePath();
  };
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.85 * k;
  ctx.drawImage(getPuff('rgba(255,160,60,0.9)'), -L * 0.55, -L * 0.75, L * 1.5, L * 1.5);
  ctx.globalCompositeOperation = prev; ctx.globalAlpha = 1;
  ctx.lineJoin = 'round';
  star(1); ctx.strokeStyle = 'rgba(30,10,6,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#FF7A22'; ctx.fill();
  star(0.68); ctx.fillStyle = '#FFD860'; ctx.fill();
  star(0.38); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.restore();
}

/** True while the attract demo plays behind the title (no reticle): in-world labels, pips and badges stay off. */
let demoView = false;
export function drawAircraft(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  demoView = !cursorShown(g);
  scanGunFire(g);
  airOrder.length = 0;
  for (const c of g.aircraft) if (c.alive && !(c.kind === 'jet' && c.state === 'warning')) airOrder.push(c);
  airOrder.sort((p, q) => airDepth(p) - airDepth(q) || p.id - q.id);
  for (let i = 0; i < airOrder.length; i++) {
    const c = airOrder[i]!;
    const p = pos(c, a);
    const dying = c.state === 'dying';
    const rot = dying ? dyingRotation(c) : c.tilt;
    // an airframe passing over another one casts a slight drop shadow on it
    if (!dying && i > 0 && overlapsBelow(i, a)) shadowNext = 0.38;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(rot);
    if (c.kind === 'helicopter') drawHeli(ctx, c, g, dusk);
    else if (c.kind === 'transport') { ctx.scale(TRANSPORT_SCALE, TRANSPORT_SCALE); drawTransport(ctx, c, dusk); }
    else drawJet(ctx, c, dusk);
    shadowNext = 0;
    ctx.restore();
    if (dying) drawAirframeFire(ctx, c, p.x, p.y, rot);
  }
  // Damage pips go over every airframe so a passing heli never hides them. They draw only while the
  // airframe is on screen (no orphan bar at an edge), never in the caption strip, never in the demo.
  if (demoView || g.status !== 'active') return;
  for (const c of airOrder) {
    if (c.state === 'dying' || c.hp >= c.maxHp || c.maxHp < 2 || !(c.kind === 'transport' || (c.kind === 'helicopter' && c.variant === 'gunship'))) continue;
    const p = pos(c, a);
    if (p.x < 30 || p.x > W - 30) continue;
    // transport: over the forward fuselage, below the tall fin; gunship: just above the rotor
    const s = assets.sprites.transport;
    const [dx, dy] = c.kind === 'transport' ? [-0.2 * (s?.w ?? 168) * TRANSPORT_SCALE, -0.3 * (s?.h ?? 74) * TRANSPORT_SCALE] : [-4, -GUNSHIP_H * 0.5 - 8];
    if (p.y + dy - 4 < HUD_TOP) continue;
    pipBar(ctx, p.x + dx, p.y + dy, c.hp, c.maxHp);
  }
}

/** Scorch on a falling airframe: it chars as it burns, but keeps enough camo to read as a broken machine. */
function charAmount(c: Aircraft) { return clamp(c.kind === 'helicopter' ? 0.42 + c.spin * 0.035 : 0.55 + c.spin * 0.18, 0, c.kind === 'helicopter' ? 0.8 : 0.9); }

// ---- procedural airframes ---------------------------------------------------------------------
const GUNSHIP_W = 94, GUNSHIP_H = 38;
/**
 * Attack gunship (nose left): a narrow tandem-cockpit body, stub wings with rocket pods, a chin
 * gun turret, skids, and a swept fin with a stabiliser. Dark olive camo, red shark mouth.
 */
function paintGunship(x: CanvasRenderingContext2D) {
  const ink = (w = 1.1) => { x.strokeStyle = INK; x.lineWidth = w; x.stroke(); };
  // tail fin and stabiliser
  x.beginPath(); x.moveTo(31, -5); x.lineTo(38, -19); x.lineTo(45, -19.5); x.lineTo(44, -4); x.closePath();
  x.fillStyle = '#4C4F39'; x.fill(); ink();
  x.fillStyle = INSIGNIA; x.beginPath(); x.moveTo(38, -19); x.lineTo(45, -19.5); x.lineTo(44.6, -15); x.lineTo(39.9, -15); x.closePath(); x.fill();
  // far rocket pod (behind the wing)
  x.beginPath(); x.roundRect(1, 4.4, 13, 5.4, 2.4); x.fillStyle = '#2E2C2A'; x.fill(); ink(0.9);
  // fuselage + boom
  const body = () => {
    x.beginPath();
    x.moveTo(-46, 3.5); x.quadraticCurveTo(-44, -1.5, -36, -3);
    x.lineTo(-24, -4.6); x.lineTo(-18, -8.6); x.lineTo(-9, -10.6); x.lineTo(-5, -13); x.lineTo(11, -13); x.lineTo(17, -7.6);
    x.lineTo(22, -4.8); x.lineTo(43, -6); x.lineTo(43, -1); x.lineTo(22, 2.2); x.lineTo(13, 7.4);
    x.lineTo(-18, 9.4); x.lineTo(-33, 8.6); x.quadraticCurveTo(-43, 7.4, -46, 3.5); x.closePath();
  };
  body(); x.fillStyle = '#5C5F45'; x.fill();
  x.save(); body(); x.clip();
  x.fillStyle = '#727556'; x.fillRect(-48, 3.2, 70, 8);                 // lighter belly
  x.fillStyle = '#3F422F';                                                // camo blotches
  x.beginPath(); x.ellipse(-12, -2, 8, 4, -0.3, 0, TAU); x.ellipse(8, 1, 7, 3.4, 0.2, 0, TAU); x.ellipse(28, -3, 6, 2.2, 0, 0, TAU); x.fill();
  x.fillStyle = '#8A7550';
  x.beginPath(); x.ellipse(-26, 2, 6, 3, 0.2, 0, TAU); x.ellipse(0, -8, 6, 3, 0, 0, TAU); x.ellipse(18, -2, 4, 2.2, 0.4, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(18,10,7,0.55)'; x.lineWidth = 0.7;                 // panel lines
  x.beginPath(); x.moveTo(-6, -12); x.lineTo(-7, 8.6); x.moveTo(12, -12); x.lineTo(12, 7.6); x.moveTo(22, -4.6); x.lineTo(22, 2); x.stroke();
  x.restore();
  body(); ink(1.2);
  // engine exhaust
  x.fillStyle = '#211D1B'; x.beginPath(); x.ellipse(13.4, -9.6, 2.6, 2, 0.5, 0, TAU); x.fill();
  x.fillStyle = '#5E4636'; x.beginPath(); x.ellipse(17, -7, 3.6, 1.4, 0.4, 0, TAU); x.fill();
  // tandem canopy: gunner low in front, pilot stepped up behind
  const glass = (pts: number[]) => { x.beginPath(); x.moveTo(pts[0]!, pts[1]!); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i]!, pts[i + 1]!); x.closePath(); x.fillStyle = '#26383E'; x.fill(); ink(0.9); };
  glass([-38, -2.6, -33, -7.4, -26, -7.2, -24.4, -4.4]);
  glass([-23, -4.8, -18, -11.4, -10, -11.6, -9, -10.4, -17.6, -8.4]);
  x.strokeStyle = 'rgba(190,240,250,0.7)'; x.lineWidth = 0.9;
  x.beginPath(); x.moveTo(-34.4, -5); x.lineTo(-31.6, -6.6); x.moveTo(-19.6, -9.6); x.lineTo(-16.4, -10.8); x.stroke();
  // stub wing + near rocket pod (red warhead tips)
  x.beginPath(); x.moveTo(-11, 0.4); x.lineTo(9, -0.6); x.lineTo(13, 3.6); x.lineTo(-8, 5.6); x.closePath();
  x.fillStyle = '#4A4D37'; x.fill(); ink(1);
  x.beginPath(); x.roundRect(-13, 5.4, 15, 6.4, 2.8); x.fillStyle = '#33302D'; x.fill(); ink(1);
  x.fillStyle = '#18120F'; x.beginPath(); x.ellipse(-13, 8.6, 1.4, 3, 0, 0, TAU); x.fill();
  x.fillStyle = INSIGNIA; x.fillRect(-13.6, 6.3, 2.2, 1.6); x.fillRect(-13.6, 9.2, 2.2, 1.6);
  x.fillStyle = '#6A6152'; x.fillRect(-6, 5.6, 1.2, 6); x.fillRect(-1, 5.6, 1.2, 6);
  // chin gun turret
  x.strokeStyle = INK; x.lineWidth = 2.6; x.beginPath(); x.moveTo(-33, 10.4); x.lineTo(-45, 13); x.stroke();
  x.strokeStyle = '#4B4D52'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-34, 10.4); x.lineTo(-44.4, 12.7); x.stroke();
  x.beginPath(); x.arc(-32, 9.6, 3.4, 0, TAU); x.fillStyle = '#2A2A2C'; x.fill(); ink(1);
  // skids
  x.strokeStyle = INK; x.lineWidth = 1.6;
  x.beginPath(); x.moveTo(-20, 9); x.lineTo(-22, 15.4); x.moveTo(5, 8); x.lineTo(7, 15.4);
  x.moveTo(-31, 13.4); x.quadraticCurveTo(-30, 15.6, -26, 15.6); x.lineTo(12, 15.6); x.stroke();
  // shark mouth on the nose
  x.fillStyle = INSIGNIA;
  x.beginPath(); x.moveTo(-45.4, 3.6); x.quadraticCurveTo(-40, 3.4, -35.6, 5.2); x.quadraticCurveTo(-40, 8.2, -44.6, 6.2); x.closePath(); x.fill();
  x.strokeStyle = '#FFF4E6'; x.lineWidth = 0.7; x.beginPath();
  for (let i = 0; i <= 6; i++) x.lineTo(-44.6 + i * 1.4, i % 2 ? 5.9 : 4.3);
  x.stroke();
  x.fillStyle = '#FFF4E6'; x.beginPath(); x.arc(-40.2, 1.4, 0.9, 0, TAU); x.fill();
  // boom band + roundel
  x.fillStyle = INK; x.fillRect(24.6, -5.4, 3.4, 7.4); x.fillStyle = INSIGNIA; x.fillRect(25.2, -5.2, 2.2, 7);
  roundel(x, 33, -2.8, 2.7, false);
  // horizontal stabiliser
  x.beginPath(); x.moveTo(29, 0.2); x.lineTo(37, -1.4); x.lineTo(38.6, 1.2); x.lineTo(30, 2.6); x.closePath();
  x.fillStyle = '#4C4F39'; x.fill(); ink(0.9);
}

const FJET_W = 92, FJET_H = 34;
/**
 * Friendly strike jet (nose left, flipped at draw time): a cranked-delta wing, canards, twin
 * canted tails and twin nozzles. Pale blue-grey with cyan friendly accents.
 */
function paintStrikeJet(x: CanvasRenderingContext2D, stripe: string, code: string) {
  const ink = (w = 1) => { x.strokeStyle = INK; x.lineWidth = w; x.stroke(); };
  const fin = (dx: number, dy: number, fill: string) => {
    x.beginPath(); x.moveTo(17 + dx, -3 + dy); x.lineTo(28 + dx, -16 + dy); x.lineTo(34 + dx, -16 + dy); x.lineTo(34 + dx, -3 + dy); x.closePath();
    x.fillStyle = fill; x.fill(); ink();
    x.fillStyle = stripe; x.beginPath(); x.moveTo(25.5 + dx, -13 + dy); x.lineTo(28 + dx, -16 + dy); x.lineTo(34 + dx, -16 + dy); x.lineTo(34 + dx, -11 + dy); x.lineTo(27 + dx, -11 + dy); x.closePath(); x.fill();
  };
  fin(5, -1, '#7598AA');                                                   // far tail
  // fuselage
  const body = () => {
    x.beginPath();
    x.moveTo(-46, 1.6); x.lineTo(-35, -1.6); x.lineTo(-29, -3.4); x.lineTo(-10, -4.2); x.lineTo(30, -3.8); x.lineTo(41, -3.2);
    x.lineTo(42, 4.2); x.lineTo(30, 5.2); x.lineTo(-8, 6.4); x.lineTo(-17, 6.2); x.lineTo(-21, 3.6); x.lineTo(-34, 3.2); x.closePath();
  };
  body(); x.fillStyle = '#A3C6D6'; x.fill();
  x.save(); body(); x.clip();
  x.fillStyle = '#6F98AC'; x.fillRect(-48, 1.8, 92, 6);                   // belly shade
  x.fillStyle = stripe; x.fillRect(-9, -4.8, 40, 2.4);                     // friendly spine stripe
  x.fillStyle = stripe; x.fillRect(-37, -4, 2.2, 9);                       // friendly nose band
  x.fillStyle = '#E4EEF3'; x.fillRect(-46, -4, 10, 2.2);                   // radome sheen
  x.restore();
  body(); ink(1.1);
  // intake
  x.beginPath(); x.moveTo(-19, 3.4); x.lineTo(-8, 3.2); x.lineTo(-8, 6.6); x.lineTo(-16, 6.6); x.closePath(); x.fillStyle = '#25313A'; x.fill(); ink(0.8);
  // twin nozzles
  x.beginPath(); x.roundRect(39, -3.6, 6, 4.6, 1.4); x.fillStyle = '#3B4652'; x.fill(); ink(0.9);
  x.beginPath(); x.roundRect(38.4, 0.6, 6.6, 4.8, 1.4); x.fillStyle = '#2B343E'; x.fill(); ink(0.9);
  // cranked-delta wing (upper surface catching the light)
  x.beginPath(); x.moveTo(-22, 2.2); x.lineTo(-6, 5.4); x.lineTo(21, 12.4); x.lineTo(27, 12.4); x.lineTo(33, 5); x.lineTo(29, 3.2); x.closePath();
  x.fillStyle = '#BCD9E6'; x.fill(); ink(1.1);
  x.strokeStyle = 'rgba(40,60,72,0.5)'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(-6, 5.4); x.lineTo(30, 4.2); x.moveTo(8, 8.6); x.lineTo(31, 5.2); x.stroke();
  x.fillStyle = stripe; x.beginPath(); x.moveTo(19.4, 11.8); x.lineTo(27, 12.4); x.lineTo(28.4, 10.6); x.lineTo(21.6, 10.6); x.closePath(); x.fill();
  // canards
  x.beginPath(); x.moveTo(-28, 1.2); x.lineTo(-18.6, -1.6); x.lineTo(-16.4, 1.6); x.lineTo(-24, 2.6); x.closePath(); x.fillStyle = '#93A9B8'; x.fill(); ink(0.9);
  // canopy
  x.beginPath(); x.moveTo(-31, -3.2); x.quadraticCurveTo(-24, -10.6, -12, -4.2); x.closePath(); x.fillStyle = '#1E4A5A'; x.fill(); ink(0.9);
  x.strokeStyle = 'rgba(170,240,252,0.85)'; x.lineWidth = 0.9; x.beginPath(); x.moveTo(-26, -6); x.quadraticCurveTo(-22, -8.2, -17.4, -6.8); x.stroke();
  fin(0, 0, '#97BCCD');                                                    // near tail
  // tail code on the near fin, painted mirrored (the airframe is flipped to fly right)
  x.save(); x.translate(28.6, -7.2); x.scale(-1, 1);
  x.font = `900 5.6px ${FONT_DISPLAY}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#132A33'; x.fillText(code, 0, 0.3);
  x.restore();
  roundel(x, 6, 0.4, 2.9, true);
  // pitot
  x.strokeStyle = INK; x.lineWidth = 0.9; x.beginPath(); x.moveTo(-46, 1.6); x.lineTo(-49, 1.6); x.stroke();
}

const gunshipSrc = () => procSrc('gunship', GUNSHIP_W, GUNSHIP_H, paintGunship);
/** Relief-wing liveries: every jet wears its own friendly stripe colour and tail code. */
const FJET_STRIPE = ['#2FD2EA', '#7DF0C8', '#E6F8FF', '#5DBBFF', '#3BE3C2'] as const;
const FJET_CODE = ['01', '17', '23', '08', '42'] as const;
const strikeJetSrc = (v: number) => procSrc(`fjet${v}`, FJET_W, FJET_H, x => paintStrikeJet(x, FJET_STRIPE[v]!, FJET_CODE[v]!));

/** Rotor, tail rotor, lights and break-up geometry per helicopter model (local px, nose left). */
interface HeliGeo { mx: number; my: number; R: number; tx: number; ty: number; tr: number; sa: [number, number]; sb: [number, number]; leak: [number, number]; brk: number; door: [number, number]; pod: [number, number]; w: number; h: number; }
let troopGeo: HeliGeo | null = null;
const GUN_GEO: HeliGeo = { mx: 0, my: -15.5, R: 47, tx: 45.5, ty: -11, tr: 7, sa: [44.6, -19], sb: [-4, 8], leak: [4, -12], brk: 20, door: [-12, 1], pod: [-14, 8.6], w: GUNSHIP_W, h: GUNSHIP_H };
function heliGeo(gunship: boolean): HeliGeo {
  if (gunship) return GUN_GEO;
  const s = assets.sprites.heli, w = s?.w ?? 84, hh = s?.h ?? 36;
  if (troopGeo && troopGeo.w === w && troopGeo.h === hh) return troopGeo;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * hh;
  troopGeo = { mx: -w * 0.08, my: -hh * 0.5 - 1, R: w * 0.56, tx: w * 0.43, ty: -hh * 0.18, tr: 8, sa: [X(0.975), Y(0.07)], sb: [X(0.42), Y(0.9)], leak: [X(0.5), Y(0.14)], brk: X(0.63), door: [X(0.4), Y(0.55)], pod: [X(0.18), Y(0.66)], w, h: hh };
  return troopGeo;
}

/** Jagged break line at x = bx from top to bottom (adds to the current path). */
function breakEdge(ctx: CanvasRenderingContext2D, bx: number, top: number, bot: number, down: boolean) {
  const teeth = [[2, -0.5], [-2.4, -0.28], [2.2, -0.08], [-1.8, 0.12], [2.6, 0.3], [-1, 0.5]] as const;
  const span = bot - top;
  if (down) { ctx.lineTo(bx + 2, top); for (const [dx, f] of teeth) ctx.lineTo(bx + dx, top + span * (f + 0.5)); ctx.lineTo(bx - 1, bot); }
  else { ctx.lineTo(bx - 1, bot); for (let i = teeth.length - 1; i >= 0; i--) { const [dx, f] = teeth[i]!; ctx.lineTo(bx + dx, top + span * (f + 0.5)); } ctx.lineTo(bx + 2, top); }
}

/**
 * A shot-down helicopter breaks in two: the fuselage keeps falling with fire at the break while
 * the tail boom separates, drops behind and tumbles away (h.spin is the clock: +9 per second).
 */
function drawBrokenHeli(ctx: CanvasRenderingContext2D, h: Aircraft & { kind: 'helicopter' }, name: UnitName, src: Src, G: HeliGeo, dusk: number, char: number) {
  const t = h.spin / 9, sep = smoothstep(0, 0.3, t);
  const bx = G.brk, hw = G.w / 2 + PAD + 3, top = -G.h / 2 - PAD - 3, bot = G.h / 2 + PAD + 3;
  // tail boom piece (drawn first: it falls behind the fuselage)
  ctx.save();
  ctx.translate(bx + sep * (5 + t * 22), sep * (3 + t * t * 36));
  ctx.rotate(sep * (0.35 + t * 3.6));
  ctx.translate(-bx, 0);
  ctx.beginPath(); ctx.moveTo(hw + 2, top); breakEdge(ctx, bx, top, bot, true); ctx.lineTo(hw + 2, bot); ctx.closePath(); ctx.clip();
  drawUnit(ctx, name, src, 'hostile', 0, dusk, Math.min(0.92, char + 0.12));
  ctx.restore();
  // fuselage piece
  ctx.save();
  ctx.beginPath(); ctx.moveTo(-hw, top); breakEdge(ctx, bx, top, bot, true); ctx.lineTo(-hw, bot); ctx.closePath(); ctx.clip();
  drawUnit(ctx, name, src, 'hostile', h.hitFlash, dusk, char);
  ctx.restore();
  // torn edge glows and spits fire where the boom tore off
  const fl = still() ? 0.85 : 0.75 + 0.25 * Math.sin(clock * 31 + h.id);
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  const fire = getPuff('', true);
  ctx.globalAlpha = 0.95; ctx.drawImage(fire, bx - 11 * fl, -11 * fl, 22 * fl, 22 * fl);
  ctx.globalAlpha = 0.8; ctx.drawImage(fire, bx + 2 - 7, -9, 14 * fl, 14 * fl);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = prev;
  ctx.strokeStyle = '#FFE7A8'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { const a = -0.6 + i * 0.7 + Math.floor(clock * 12) * 0.9, d = 5 + ((i * 3 + Math.floor(clock * 12)) % 4) * 2; ctx.moveTo(bx + 2 + Math.cos(a) * d, Math.sin(a) * d); ctx.lineTo(bx + 2 + Math.cos(a) * (d + 3), Math.sin(a) * (d + 3)); }
  ctx.stroke();
}

export function drawHeli(ctx: CanvasRenderingContext2D, h: Aircraft & { kind: 'helicopter' }, g: Game, dusk: number) {
  const gunship = h.variant === 'gunship', dying = h.state === 'dying';
  const G = heliGeo(gunship);
  const src: Src | null = gunship ? gunshipSrc() : assets.sprites.heli ?? null;
  const name: UnitName = gunship ? 'gunship' : 'heli';
  const hh = G.h;
  const live = telegraphsLive && g.status === 'active';
  if (src && dying) drawBrokenHeli(ctx, h, name, src, G, dusk, charAmount(h));
  else if (src) drawUnit(ctx, name, src, 'hostile', h.hitFlash, dusk);
  else {
    ctx.fillStyle = gunship ? '#4A423D' : '#B88A55'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-8, 0, 26, 13, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillRect(10, -5, 32, 6);
  }
  const { mx, my, R, tx, ty, tr } = G;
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
    ctx.fillStyle = INK; ctx.fillRect(mx - 2, my - 1.5, 4, gunship ? 4.5 : 3);
    // tail rotor
    ctx.fillStyle = 'rgba(30,26,24,0.26)'; ctx.beginPath(); ctx.arc(tx, ty, tr, 0, TAU); ctx.fill();
    const ts = clock * 45;
    ctx.strokeStyle = 'rgba(16,12,10,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tx + Math.cos(ts) * tr, ty + Math.sin(ts) * tr); ctx.lineTo(tx - Math.cos(ts) * tr, ty - Math.sin(ts) * tr); ctx.stroke();
    strobe(ctx, G.sa[0], G.sa[1], h.id * 0.37);
    strobe(ctx, G.sb[0], G.sb[1], h.id * 0.37 + 0.5);
  } else {
    // the rotor is gone: one blade is thrown clear, whirling, and is gone within ~0.6 s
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
  }
  ctx.lineCap = 'butt';
  if (!dying && h.hp < h.maxHp) damageLeak(ctx, G.leak[0], G.leak[1], h.id);
  const gf = dying ? undefined : gunFlash.get(h.id);
  if (gf) {
    // strafing gun / door gun firing: a star muzzle bloom where the tracer dashes come from
    const [mx, my] = gunMuzzle(h), la = gf.ang - h.tilt, c = Math.cos(la), s = Math.sin(la);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mx - c * (gunship ? 3 : 6), my - s * (gunship ? 3 : 6)); ctx.lineTo(mx + c * 2.5, my + s * 2.5);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#4A4A4F'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.lineCap = 'butt';
    muzzleFlash(ctx, mx + c * 3.5, my + s * 3.5, la, gf.k, h.id);
  }
  if (h.state === 'dropTell' && live) {
    const k = pulse(28);
    if (gunship) {
      // rocket pods glow hot in the firing wind-up (its lock line is drawn with the telegraphs)
      const s = strength(h.id);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = s < 0 ? 0.5 : 0.55 + 0.45 * Math.min(1, s * 1.6);
      ctx.drawImage(getPuff('rgba(255,70,40,0.95)'), G.pod[0] - 9 - k * 3, G.pod[1] - 9 - k * 3, 18 + k * 6, 18 + k * 6);
      ctx.restore();
    } else {
      // paratroopers about to jump: small amber drop chevron + alert badge
      ctx.fillStyle = '#18100C';
      ctx.beginPath(); ctx.moveTo(-7, hh * 0.44); ctx.lineTo(7, hh * 0.44); ctx.lineTo(0, hh * 0.44 + 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,197,80,${0.75 + k * 0.25})`;
      ctx.beginPath(); ctx.moveTo(-5, hh * 0.45); ctx.lineTo(5, hh * 0.45); ctx.lineTo(0, hh * 0.45 + 7); ctx.closePath(); ctx.fill();
      if (!demoView) drawAlertDiamond(ctx, 0, -hh * 0.5 - 15 - k * 1.5, COLORS.warning, '!', 0.8 + k * 0.06);
    }
  }
  if (h.commando && !h.commandoDone && !dying && live) {
    // commando aboard: a pulsing red door light always; the bold COMMANDO marking follows the rank
    const k = pulse(18);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getPuff('rgba(255,50,70,0.95)'), G.door[0] - 10 - k * 3, G.door[1] - 10 - k * 3, 20 + k * 6, 20 + k * 6);
    ctx.restore();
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
  if (t.state === 'dropTell' && !t.cargoReleased && telegraphsLive) {
    const k = pulse(24);
    ctx.fillStyle = `rgba(255,197,80,${0.55 + k * 0.45})`; ctx.beginPath(); ctx.arc(w * 0.28, hh * 0.2, 3.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,197,80,${0.5 + k * 0.5})`; ctx.lineWidth = 2.4;
    for (let i = 0; i < 2; i++) { const yy = hh * 0.48 + 4 + i * 7; ctx.beginPath(); ctx.moveTo(w * 0.21, yy); ctx.lineTo(w * 0.28, yy + 6); ctx.lineTo(w * 0.35, yy); ctx.stroke(); }
    if (!demoView) drawAlertDiamond(ctx, w * 0.26, -hh * 0.45 - 10 - k * 2, COLORS.warning, '!', 1.05 + k * 0.1);
  }
}

/** The jet sprite re-drawn longer and slimmer once (outline and rim are then built on the new shape). */
function jetSrc(): Src | null {
  const s = assets.sprites.jet;
  if (!s) return null;
  const w = s.w * JET_STRETCH_X, h = s.h * JET_STRETCH_Y;
  return procSrc('jetlong', w, h, x => x.drawImage(s.img, -w / 2, -h / 2, w, h));
}

export function drawJet(ctx: CanvasRenderingContext2D, j: Aircraft & { kind: 'jet' }, dusk: number) {
  const s = jetSrc(), w = s?.w ?? 82 * JET_STRETCH_X, h = s?.h ?? 30 * JET_STRETCH_Y;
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
  const sj = strength(j.id);
  if (j.lockStarted && !j.fired && sj >= 0) {
    // seeker head lit under the nose (the lock line itself is drawn with the telegraphs)
    const on = blink(14, 0.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.45 + 0.55 * Math.min(1, sj * 1.6);
    ctx.drawImage(getPuff('rgba(255,50,80,0.95)'), X(0.34) - 11, Y(0.84) - 11, 22, 22);
    ctx.restore();
    ctx.fillStyle = on ? '#FFF2F4' : DANGER; ctx.beginPath(); ctx.arc(X(0.34), Y(0.84), 3.2, 0, TAU); ctx.fill();
  }
}

// ---- friendlies ----------------------------------------------------------------------------
export function drawFriendlies(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  const w = FJET_W;
  const nzx = 43.5, nzy = 0.9;                       // nozzle (local, nose-left airframe)
  g.friendlies.forEach((f, i) => {
    if (!f.alive) return;
    const p = pos(f, a);
    // Per-jet variation: livery, bank (the sim's own value when it has one), contrail length and wobble.
    const v = i % FJET_STRIPE.length, src = strikeJetSrc(v);
    // The sim's bank (+ = nose up) already steers vy, so the climb angle carries it; only the
    // index-derived fallback bank is added on top. The sim's per-jet scale wins when present.
    const ext = f as typeof f & { bank?: unknown; scale?: unknown };
    const simBank = typeof ext.bank === 'number' && Number.isFinite(ext.bank) ? ext.bank : null;
    const bank = clamp(simBank ?? ((i * 3 + 2) % 5 - 2) * 0.1, -0.35, 0.35);
    const sway = still() ? 0 : Math.sin(clock * 1.7 + i * 2.1) * 0.03;
    const climb = clamp(Math.atan2(f.vy, Math.max(40, Math.abs(f.vx))), -0.3, 0.3);
    const rot = climb + (simBank === null ? bank * 0.5 : 0) + sway, roll = 1 - Math.min(0.3, Math.abs(bank) * 0.9);
    const size = typeof ext.scale === 'number' && Number.isFinite(ext.scale) ? clamp(ext.scale, 0.85, 1.25) : 0.94 + ((i * 2 + 1) % 4) * 0.04;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const nx = p.x - (cr * nzx + sr * nzy * roll) * size, ny = p.y + (-sr * nzx + cr * nzy * roll) * size;
    // vapour contrail streaming behind (tapered, no blur): each jet's own length and lazy wobble
    const lenK = 0.7 + ((i * 7 + 3) % 5) * 0.14, segs = Math.round(4 + lenK * 2.5), seg = 30 * lenK;
    ctx.save(); ctx.lineCap = 'butt';
    let px = nx - cr * 12, py = ny - sr * 12;
    for (let k = 0; k < segs; k++) {
      const d = (k + 1) * seg, q = 1 - k / segs;
      const wob = still() ? 0 : Math.sin(clock * 2.2 + i * 1.7 + k * 0.8) * k * 0.9;
      const qx = nx - cr * (12 + d) - sr * wob, qy = ny - sr * (12 + d) + cr * wob;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy);
      ctx.strokeStyle = `rgba(214,250,255,${0.42 * q})`; ctx.lineWidth = 1 + 3.6 * q + k * 0.25; ctx.stroke();
      px = qx; py = qy;
    }
    ctx.restore();
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(rot);
    ctx.scale(-size, roll * size);
    // cyan afterburner (friendly language) with hot white core
    const fl = still() ? 1 : 0.85 + 0.15 * Math.sin(clock * 70 + f.id);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(getPuff('rgba(90,226,246,0.7)'), nzx - 4, nzy - 9, 26, 18);
    ctx.restore();
    flameCone(ctx, nzx - 1, nzy, 34 * fl, 5, 'rgba(70,206,236,0.9)', '#BFF7FF', '#FFFFFF');
    if (src) drawUnit(ctx, `fjet${v}`, src, 'friendly', 0, dusk * 0.5);
    else { ctx.fillStyle = '#4FA9C8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(30, -8); ctx.lineTo(30, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    strobe(ctx, 32, -16, f.id * 0.3, '#7FE3F0', 'rgba(120,236,250,0.95)');
    strobe(ctx, 24, 12, f.id * 0.3 + 0.5, '#7DF0C8', 'rgba(125,240,200,0.95)');
    ctx.restore();
  });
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
const tankOrder: Tank[] = [];
/** Ground depth of a tank (forward compatible with an optional render-lane offset on Tank). */
const tankDepth = (t: Tank) => t.y + ((t as Tank & { depth?: number }).depth ?? 0);

export function drawTanks(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  // Back to front by depth; on one lane the right-hand hull goes behind its left neighbour.
  tankOrder.length = 0;
  for (const t of g.tanks) if (t.alive) tankOrder.push(t);
  tankOrder.sort((p, q) => tankDepth(p) - tankDepth(q) || q.x - p.x || p.id - q.id);
  for (const t of tankOrder) drawTank(ctx, t, pos(t, a), dusk);
}

const TANK_WHEELS = [0.245, 0.39, 0.565, 0.735] as const;
/** Visible barrel length per variant (the sim's muzzle stays at UNITS.tankBarrelLen). */
const TANK_BARREL = [UNITS.tankBarrelLen, UNITS.tankBarrelLen + 5, UNITS.tankBarrelLen - 5] as const;
/**
 * Hull variant per tank. Entity ids come off one shared counter in strides, so `id % 3` often
 * gives a whole drop the same hull; instead each tank takes the next variant in turn the first
 * time it is drawn, so tanks that land together always differ.
 */
const tankVariants = new WeakMap<Tank, number>();
let nextTankVariant = 0;
function tankVariant(t: Tank) {
  let v = tankVariants.get(t);
  if (v === undefined) { v = nextTankVariant; nextTankVariant = (nextTankVariant + 1) % 3; tankVariants.set(t, v); }
  return v;
}

/**
 * Hull variants painted over the tank sprite once: 1 = side skirts over the road wheels and a
 * stowage bustle on the turret rear; 2 = a rounded cast turret and jerry cans on the rear deck.
 */
function paintTankVariant(x: CanvasRenderingContext2D, s: Sprite, v: number) {
  const w = s.w, h = s.h;
  const X = (u: number) => (u - 0.5) * w, Y = (q: number) => (q - 0.5) * h;
  x.drawImage(s.img, -w / 2, -h / 2, w, h);
  const ink = (lw = 0.9) => { x.strokeStyle = INK; x.lineWidth = lw; x.stroke(); };
  if (v === 1) {
    // armoured side skirts hide the tops of the road wheels
    x.beginPath(); x.moveTo(X(0.1), Y(0.705)); x.lineTo(X(0.92), Y(0.705)); x.lineTo(X(0.9), Y(0.845)); x.lineTo(X(0.13), Y(0.845)); x.closePath();
    x.fillStyle = '#7A7046'; x.fill();
    x.save(); x.clip();
    x.fillStyle = '#5F5636'; x.fillRect(X(0.1), Y(0.79), w, h * 0.06);
    x.fillStyle = '#A9603F'; x.beginPath(); x.ellipse(X(0.42), Y(0.74), 6, 2.4, 0, 0, TAU); x.ellipse(X(0.74), Y(0.77), 4, 2, 0, 0, TAU); x.fill();
    x.restore();
    x.beginPath(); x.moveTo(X(0.1), Y(0.705)); x.lineTo(X(0.92), Y(0.705)); x.lineTo(X(0.9), Y(0.845)); x.lineTo(X(0.13), Y(0.845)); x.closePath(); ink(1);
    x.beginPath(); for (const u of [0.31, 0.51, 0.71]) { x.moveTo(X(u), Y(0.71)); x.lineTo(X(u), Y(0.84)); } ink(0.6);
    x.fillStyle = '#2A241B'; for (let u = 0.15; u < 0.9; u += 0.1) x.fillRect(X(u), Y(0.73), 0.9, 0.9);
    // stowage bustle (a basket rack) on the turret rear
    x.beginPath(); x.roundRect(X(0.74), Y(0.17), w * 0.15, h * 0.18, 1); x.fillStyle = '#5E5438'; x.fill(); ink(1);
    x.beginPath(); for (const u of [0.78, 0.82, 0.86]) { x.moveTo(X(u), Y(0.18)); x.lineTo(X(u), Y(0.34)); } x.moveTo(X(0.745), Y(0.255)); x.lineTo(X(0.885), Y(0.255)); ink(0.5);
    x.fillStyle = '#8C7A50'; x.beginPath(); x.roundRect(X(0.76), Y(0.12), w * 0.08, h * 0.07, 1); x.fill(); ink(0.6);
  } else if (v === 2) {
    // rounded cast turret over the boxy one
    const dome = () => {
      x.beginPath(); x.moveTo(X(0.26), Y(0.39)); x.bezierCurveTo(X(0.26), Y(0.1), X(0.36), Y(0.05), X(0.5), Y(0.05));
      x.bezierCurveTo(X(0.64), Y(0.05), X(0.74), Y(0.12), X(0.76), Y(0.39)); x.closePath();
    };
    dome(); x.fillStyle = '#C7A06A'; x.fill();
    x.save(); dome(); x.clip();
    x.fillStyle = '#A65E3E'; x.beginPath(); x.ellipse(X(0.58), Y(0.16), 6.4, 3.4, -0.3, 0, TAU); x.ellipse(X(0.33), Y(0.33), 3.6, 2.4, 0, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,240,200,0.35)'; x.beginPath(); x.ellipse(X(0.42), Y(0.12), 7, 1.6, -0.1, 0, TAU); x.fill();
    x.fillStyle = 'rgba(40,24,12,0.28)'; x.fillRect(X(0.26), Y(0.31), w * 0.5, h * 0.08);
    x.restore();
    dome(); ink(1.1);
    // cupola ring and mantlet collar
    x.beginPath(); x.roundRect(X(0.4), Y(0.0), w * 0.09, h * 0.08, 1.2); x.fillStyle = '#B08A58'; x.fill(); ink(0.8);
    x.beginPath(); x.ellipse(X(0.25), Y(0.24), 3, 4.4, 0, 0, TAU); x.fillStyle = '#8D7556'; x.fill(); ink(0.9);
    // jerry cans on the rear deck
    for (const u of [0.85, 0.905]) { x.beginPath(); x.roundRect(X(u), Y(0.27), w * 0.048, h * 0.14, 0.8); x.fillStyle = '#5C6A3A'; x.fill(); ink(0.7); }
  }
}

function tankSrc(v: number): Src | null {
  const s = assets.sprites.tank;
  if (!s) return null;
  if (v === 0) return s;
  return procSrc(`tank${v}`, s.w, s.h, x => paintTankVariant(x, s, v));
}

export function drawTank(ctx: CanvasRenderingContext2D, t: Tank, p: { x: number; y: number }, dusk: number) {
  const s = assets.sprites.tank, w = s?.w ?? 64, h = s?.h ?? 35;
  const X = (u: number) => (u - 0.5) * w, Y = (v: number) => (v - 0.5) * h;
  const air = t.state === 'descending' || t.state === 'hardFall';
  const v = tankVariant(t);
  if (air && t.canopy) drawCanopy(ctx, p.x, p.y - h * 0.45, 1, 46, 30, Math.sin(clock * 1.6 + t.id) * 0.06, true);
  if (!air) {
    // contact shadow: a tight dark pool under the tracks pins the hull to the sand
    ctx.fillStyle = 'rgba(18,8,4,0.5)';
    ctx.beginPath(); ctx.ellipse(p.x + 1, p.y + h * 0.45, w * 0.52, 3.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(18,8,4,0.28)';
    ctx.beginPath(); ctx.ellipse(p.x + 1, p.y + h * 0.45 + 0.5, w * 0.62, 5.4, 0, 0, TAU); ctx.fill();
  }
  ctx.save(); ctx.translate(p.x + t.recoil * 2.5, p.y);
  if (air) ctx.rotate(Math.sin(clock * 2 + t.id) * 0.05);
  // commander: head out of the cupola (variants 0 and 2, the latter behind a pintle MG); variant 1 is buttoned up
  if (!air && v !== 1) {
    const hx = X(0.415), hy = Y(0.0) - 2.4 + (t.state === 'aiming' ? 1.2 : 0);
    if (v === 2) {
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx + 1, hy + 1); ctx.lineTo(hx - 9, hy - 1.6); ctx.stroke();
      ctx.strokeStyle = '#4B4D52'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(hx, hy + 0.8); ctx.lineTo(hx - 8.6, hy - 1.4); ctx.stroke();
    }
    ctx.fillStyle = '#D9A47C'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(hx, hy + 1.4, 2.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3E4926'; ctx.beginPath(); ctx.arc(hx, hy, 2.9, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INSIGNIA; ctx.fillRect(hx - 2.9, hy - 0.9, 5.8, 1.1);
  }
  if (!air && v === 1) {
    // radio whip antenna off the turret rear
    const sway = still() ? 0 : Math.sin(clock * 3 + t.id) * 1.5 - t.recoil * 3;
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(X(0.8), Y(0.16)); ctx.quadraticCurveTo(X(0.8) + sway * 0.4, Y(0.16) - 9, X(0.8) + sway, Y(0.16) - 18); ctx.stroke();
  }
  // barrel from the turret mantlet (the sim's muzzle is at UNITS.tankBarrelLen; variants differ visually)
  const bx = UNITS.tankBarrelOffset.x, by = UNITS.tankBarrelOffset.y, len = TANK_BARREL[v]! - t.recoil * 6;
  const cb = Math.cos(t.barrel), sb = Math.sin(t.barrel);
  const ex = bx + cb * len, ey = by + sb * len;
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = v === 2 ? 7 : 6.2;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = dusk > 0.35 ? '#9A7A54' : '#8D7556'; ctx.lineWidth = v === 2 ? 3.8 : 3;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + cb * (len - 1), by + sb * (len - 1)); ctx.stroke();
  if (v === 1) {
    // fume extractor bulge on the long gun
    const q = len * 0.55;
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(bx + cb * (q - 3), by + sb * (q - 3)); ctx.lineTo(bx + cb * (q + 3), by + sb * (q + 3)); ctx.stroke();
    ctx.strokeStyle = '#7E6A4C'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(bx + cb * (q - 2.2), by + sb * (q - 2.2)); ctx.lineTo(bx + cb * (q + 2.2), by + sb * (q + 2.2)); ctx.stroke();
  }
  if (v === 2) {
    // heavy box muzzle brake
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(t.barrel);
    ctx.fillStyle = '#6A5A44'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-5, -3.8, 6.4, 7.6, 1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.fillRect(-3.2, -3.8, 1, 7.6);
    ctx.restore();
  } else {
    // red muzzle-brake band
    ctx.strokeStyle = INSIGNIA; ctx.lineWidth = 3.4; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(bx + cb * (len - 6), by + sb * (len - 6)); ctx.lineTo(bx + cb * (len - 3), by + sb * (len - 3)); ctx.stroke();
  }
  const src = tankSrc(v);
  if (src) drawUnit(ctx, v === 0 ? 'tank' : v === 1 ? 'tank1' : 'tank2', src, 'hostile', t.hitFlash, dusk);
  else { ctx.fillStyle = '#B48A5A'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.fillRect(-28, -6, 56, 14); ctx.strokeRect(-28, -6, 56, 14); ctx.fillRect(-14, -16, 26, 11); }

  if (!air) {
    // tread animation: links crawl along both runs, road wheels turn (phase from hull position)
    const roll = t.x;
    ctx.fillStyle = 'rgba(14,10,8,0.78)';
    const span0 = X(0.17), span1 = X(0.9);
    const bot = ((-roll % 4.5) + 4.5) % 4.5, top = ((roll % 4.5) + 4.5) % 4.5;
    for (let x = span0 + bot; x < span1; x += 4.5) ctx.fillRect(x, Y(0.955), 1.5, 1.8);
    if (v !== 1) for (let x = span0 + 4 + top; x < span1 - 6; x += 4.5) ctx.fillRect(x, Y(0.715), 1.5, 1.4);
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

  const st = strength(t.id);
  if (t.state === 'aiming' && st >= 0) {
    // Wind-up on the tank itself, scaled by its rank: the next tank to fire flares and shows its
    // charge meter; the one after at about half strength; later ones only a faint muzzle glint.
    const k = 1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1);
    const pk = pulse(22 + k * 24);
    const lead = Math.min(1, st);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(markerAlpha(st), lead);
    const glR = (5 + (4 + k * 12 + pk * 4) * lead) * (0.75 + 0.25 * lead) + 3;
    ctx.drawImage(getPuff('rgba(255,120,60,0.95)'), ex - glR, ey - glR, glR * 2, glR * 2);
    ctx.drawImage(getPuff('rgba(255,250,225,1)'), ex - glR * 0.45, ey - glR * 0.45, glR * 0.9, glR * 0.9);
    const sp = (6 + k * 9 + pk * 3) * (0.5 + 0.5 * lead);
    ctx.strokeStyle = `rgba(255,246,205,${0.7 + 0.3 * pk})`; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ex - sp, ey); ctx.lineTo(ex + sp, ey);
    ctx.moveTo(ex, ey - sp); ctx.lineTo(ex, ey + sp);
    ctx.stroke();
    ctx.restore();

    const ma = smoothstep(0.25, 0.5, st) * lead;
    if (ma > 0.02) {
      // Shot-charge countdown meter above the turret
      const barW = 42, barH = 6.5;
      const barX = -barW / 2, barY = -h * 0.5 - 18;
      const chargeCol = k < 0.55 ? COLORS.warning : k < 0.82 ? '#FF7A28' : TEL;
      ctx.save();
      ctx.globalAlpha = ma;
      ctx.fillStyle = 'rgba(20,12,10,0.88)';
      ctx.beginPath(); ctx.roundRect(barX - 2, barY - 2, barW + 4, barH + 4, 3); ctx.fill();
      ctx.strokeStyle = k > 0.72 ? (pk > 0.5 ? TEL_HOT : TEL) : 'rgba(255,220,165,0.6)';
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
        ctx.fillStyle = pk > 0.45 ? '#FFF8E4' : TEL;
        ctx.beginPath(); ctx.arc(rx, ry, 1.8, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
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
// Light khaki-olive fatigues with a dark steel helmet and dark webbing: a strong light/dark value
// break inside a crisp ink outline, so a soldier never melts into the tan sand.
const TROOPER_BASE: ReadonlyArray<readonly [string, string, string, string]> = [
  ['#AEB06C', '#7D8146', '#363C24', '#4A3A28'], // rifleman
  ['#9CA25F', '#6E743E', '#354022', '#4A3A28'], // officer
  ['#2B3139', '#191D23', '#2B3139', '#202329']  // commando
];
const palCache = new Map<number, TrooperPal>();
/** Uniform palette per kind, depth lane (0 back, 1 mid, 2 front) and day/dusk: back lane hazier, front lane deeper. */
function trooperPal(kind: number, lane: number, dusk: boolean): TrooperPal {
  const key = kind * 8 + lane * 2 + (dusk ? 1 : 0);
  let p = palCache.get(key);
  if (p) return p;
  const haze = dusk ? '#C48A84' : '#CDB18C';
  const f = (c: string) => lane === 0 ? mixHex(c, haze, 0.12) : lane === 2 ? mixHex(c, '#0C0906', 0.08) : mixHex(c, c, 0);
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
    // contact shadow anchors the figure on the sand
    ctx.fillStyle = 'rgba(22,10,6,0.5)';
    ctx.beginPath(); ctx.ellipse(p.x + 0.5, feetY + 0.8, 6.4 * S, 1.7 * S, 0, 0, TAU); ctx.fill();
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
  else {
    // dark webbing: cross straps and ammo pouches
    ctx.strokeStyle = pal.pack; ctx.lineWidth = 1.15;
    ctx.beginPath(); ctx.moveTo(-2.6, -5.2); ctx.lineTo(2.2, 0.4); ctx.moveTo(2.4, -5.2); ctx.lineTo(-2.2, 0.4); ctx.stroke();
    ctx.fillStyle = pal.pack; ctx.fillRect(-2.9, -1.4, 1.9, 1.8);
  }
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
/**
 * Air mines: dark parachute, spiked body and a blinking lamp, in the hostile rim language (pale
 * hairline, red-orange rim, ink). Every mine's telegraph (drop line, landing ring, blast radius)
 * is drawn with the warnings.
 */
export function drawMines(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  const hair = lerp(HAIR_DAY, HAIR_DUSK, duskAmount(g));
  for (const m of g.mines) {
    if (!m.alive) continue;
    const p = pos(m, a);
    const swing = still() ? 0 : Math.sin(clock * 2.1 + m.id) * 0.14;
    const lit = blink(2.6, 0.45, m.id * 0.21);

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
    ctx.globalAlpha = hair; ctx.strokeStyle = HAIRLINE; ctx.lineWidth = 8.4; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.strokeStyle = HOSTILE_RIM; ctx.lineWidth = 6.6; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.stroke();
    ctx.strokeStyle = '#575160'; ctx.lineWidth = 2; ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.globalAlpha = hair; ctx.fillStyle = HAIRLINE; ctx.beginPath(); ctx.arc(0, 0, 13.8, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(0, 0, 12.6, 0, TAU);
    ctx.fillStyle = HOSTILE_RIM; ctx.fill();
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
/** Where an aimed tank shell lands (mirrors Game.spawnTankShell's default target and lob). */
const SHELL_TARGET = { x: BUNKER.x + 6, y: BUNKER.y - 4 } as const;
const SHELL_SPEED = 210, SHELL_GRAVITY = 70;
/**
 * The pit target box. Lock brackets sit on its corners, clear of the gun and crew; incoming lines
 * and arcs stop where they meet its inscribed ellipse, so nothing is ever drawn over the gun.
 */
const PIT_BOX = { x0: 64, y0: 326, x1: 234, y1: 410 } as const;
const PIT_CX = (PIT_BOX.x0 + PIT_BOX.x1) / 2, PIT_CY = (PIT_BOX.y0 + PIT_BOX.y1) / 2;
const PIT_RX = (PIT_BOX.x1 - PIT_BOX.x0) / 2, PIT_RY = (PIT_BOX.y1 - PIT_BOX.y0) / 2;
const inPit = (x: number, y: number) => ((x - PIT_CX) / PIT_RX) ** 2 + ((y - PIT_CY) / PIT_RY) ** 2 <= 1;
/** Where the straight line from (x,y) to the pit centre meets the pit ellipse. */
function pitEdge(x: number, y: number): [number, number] {
  const dx = x - PIT_CX, dy = y - PIT_CY, k = 1 / (Math.hypot(dx / PIT_RX, dy / PIT_RY) || 1);
  return [PIT_CX + dx * k, PIT_CY + dy * k];
}

// ---- labels ------------------------------------------------------------------------------------
// Every in-world label (AIR MINE, COMMANDO, SATCHEL CHARGE, BANZAI n/m) is queued and drawn LAST,
// on its own dark plate, after every line and bracket: nothing can ever be drawn over its letters.
// Each label is nudged clear of the pit bracket corners, the icon row and the labels already placed.
type Box = [number, number, number, number];
interface LabelReq { x: number; y: number; w: number; h: number; a: number; pin: boolean; draw: (x: number, y: number) => void; }
const labelQ: LabelReq[] = [];
const keepOut: Box[] = [], placed: Box[] = [];
/** Labels stay above the bottom HUD. */
const LABEL_MAX_Y = 512;
const NUDGE: ReadonlyArray<readonly [number, number]> = [[0, 0], [0, -1], [1, 0], [-1, 0], [0, 1], [0, -2], [1, -1], [-1, -1], [0, 2], [0, -3]];
const hits = (b: Box, list: Box[]) => list.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);

function queueLabel(x: number, y: number, w: number, h: number, a: number, draw: (x: number, y: number) => void, pin = false) {
  if (a > 0.03) labelQ.push({ x, y, w, h, a, pin, draw });
}
/** Queue a stencilled label plate (see `tag`). */
function queueTag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, edge: string, a: number, size = 10) {
  ctx.font = `900 ${size}px ${FONT_DISPLAY}`;
  const w = ctx.measureText(text).width + 10, h = size + 6;
  queueLabel(x, y, w, h, a, (lx, ly) => tag(ctx, lx, ly, text, edge, size));
}
function flushLabels(ctx: CanvasRenderingContext2D) {
  placed.length = 0;
  // the attract demo behind the title shows the fight, never its labels
  if (demoView) { labelQ.length = 0; return; }
  labelQ.sort((p, q) => Number(q.pin) - Number(p.pin));
  for (const L of labelQ) {
    const fx = (x: number) => clamp(x, 6 + L.w / 2, W - 6 - L.w / 2), fy = (y: number) => clamp(y, HUD_TOP + L.h / 2, LABEL_MAX_Y - L.h / 2);
    let bx = fx(L.x), by = fy(L.y);
    if (!L.pin) {
      for (const [dx, dy] of NUDGE) {
        const x = fx(L.x + dx * (L.w / 2 + 10)), y = fy(L.y + dy * (L.h + 4));
        const b: Box = [x - L.w / 2 - 2, y - L.h / 2 - 2, x + L.w / 2 + 2, y + L.h / 2 + 2];
        if (!hits(b, keepOut) && !hits(b, placed)) { bx = x; by = y; break; }
      }
    }
    placed.push([bx - L.w / 2 - 2, by - L.h / 2 - 2, bx + L.w / 2 + 2, by + L.h / 2 + 2]);
    ctx.globalAlpha = L.a;
    L.draw(bx, by);
  }
  ctx.globalAlpha = 1;
  labelQ.length = 0;
}

// ---- off-screen inbound hostiles ---------------------------------------------------------------
/** Colour per inbound type: jet red, gunship orange, troop helicopter amber, transport sand (a commando carrier: red dagger). */
const EDGE_COL: Record<'jet' | 'gunship' | 'heli' | 'transport', string> = { jet: TEL, gunship: '#FF8A2A', heli: AMBER, transport: '#F2DDB0' };
const edgeSlots: Array<[number, number]> = [];
const edgeList: Aircraft[] = [];

/** Small pointed chip on the right edge at an inbound hostile's altitude: chevron + type glyph. */
function edgeChip(ctx: CanvasRenderingContext2D, y: number, id: IconId, col: string, a: number, x = W - 24) {
  ctx.globalAlpha = a;
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - 19, y); ctx.lineTo(x - 11, y - 9); ctx.lineTo(x + 12, y - 9); ctx.lineTo(x + 12, y + 9); ctx.lineTo(x - 11, y + 9); ctx.closePath();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.stroke();
  ctx.fillStyle = PLATE; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.save(); ctx.translate(x + 1.5, y); ctx.scale(0.66, 0.66);
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round';
  iconGlyph(ctx, id);
  ctx.restore();
  const slide = still() ? 0 : (clock * 18) % 5;
  chevron(ctx, x - 25 - slide, y, 7, Math.PI); inked(ctx, col, 2, 2.6);
}

/** Inbound hostiles about to enter from the right: an edge chip at their altitude, colour-coded by type. */
function drawInboundEdge(ctx: CanvasRenderingContext2D, g: Game) {
  edgeSlots.length = 0; edgeList.length = 0;
  for (const c of g.aircraft) {
    if (!c.alive) continue;
    // a jet's own warning (hazard plate, lane, JET label) owns its altitude band
    if (c.kind === 'jet' && c.state === 'warning') { edgeSlots.push([c.altitude - 26, c.altitude + 30]); continue; }
    const [hw, hh] = airHalf(c);
    const nose = c.x - hw;
    // an airframe already on screen at the edge keeps its own altitude band clear of chips
    if (nose <= W - 8) { if (c.x + hw > W - 50) edgeSlots.push([c.y - hh - 4, c.y + hh + 4]); continue; }
    if (c.state !== 'dying' && nose < W + 240) edgeList.push(c);
  }
  if (!edgeList.length) return;
  edgeList.sort((p, q) => p.y - q.y);
  ctx.save();
  for (const c of edgeList) {
    // nearest free y to the inbound's altitude (above or below anything already at the edge)
    const y0 = clamp(c.y, 24, 470);
    const free = (y: number) => !edgeSlots.some(([a, b]) => y + 11 > a && y - 11 < b);
    let y = NaN;
    for (let d = 0; d <= 60; d += 4) { if (free(y0 - d) && y0 - d >= 20) { y = y0 - d; break; } if (free(y0 + d) && y0 + d <= 486) { y = y0 + d; break; } }
    if (Number.isNaN(y)) continue;
    edgeSlots.push([y - 11, y + 11]);
    const commando = c.kind === 'helicopter' && c.commando && !c.commandoDone;
    const id: IconId = commando ? 'commando' : c.kind === 'transport' ? 'transport' : c.kind === 'jet' ? 'jet' : c.variant === 'gunship' ? 'gunship' : 'heli';
    const half = c.kind === 'transport' ? 92 : c.kind === 'jet' ? JET_HALF : 42;
    const near = 1 - clamp((c.x - half - W) / 240, 0, 1);
    edgeChip(ctx, y, id, commando ? TEL : EDGE_COL[id as keyof typeof EDGE_COL], 0.62 + 0.38 * near);
  }
  ctx.restore();
}

// ---- jets and missiles -------------------------------------------------------------------------
/** Off-screen jet: hazard plate at the right edge + its altitude lane (rank 0/1), or a small edge marker. */
function drawJetInbound(ctx: CanvasRenderingContext2D, j: Jet, s: number) {
  const y = j.altitude;
  const q = 1 - clamp(j.warning / 1.25, 0, 1);
  const on = blink(4 + q * 6, 0.6);
  const a = telA(s);
  ctx.save();
  if (a > 0.04) {
    ctx.globalAlpha = a;
    // altitude lane: candy band growing in from the edge
    const x0 = W - 58, len = 120 + q * 360;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - len, y);
    candy(ctx, telW(s, 2.6), -150, false, 12);
    // lane brackets on the edge
    ctx.beginPath(); ctx.moveTo(W - 6, y - 22); ctx.lineTo(W - 12, y - 22); ctx.lineTo(W - 12, y + 22); ctx.lineTo(W - 6, y + 22);
    inked(ctx, on ? TEL_HOT : TEL, 2.6, 3.4);
    // chevrons sliding in along the lane
    const slide = still() ? 0 : (clock * 46) % 15;
    for (let i = 0; i < 3; i++) {
      const cx = W - 78 - i * 15 - slide;
      chevron(ctx, cx, y, 10, Math.PI); inked(ctx, i === 0 && on ? TEL_HOT : TEL, 3);
    }
    hazard(ctx, W - 38, y - 3, 18 + q * 3, on ? TEL : AMBER, on ? '#FFF8EE' : '#1B110A');
    if (!demoView) {
      ctx.font = `900 11px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.strokeText('JET', W - 38, y + 16);
      ctx.fillStyle = '#FFF3EA'; ctx.fillText('JET', W - 38, y + 16);
    }
  }
  const ma = markerAlpha(s);
  if (ma > 0.02) {
    // later jets: a small edge tick at their altitude
    ctx.globalAlpha = ma;
    chevron(ctx, W - 16, y, 9, Math.PI); inked(ctx, on ? TEL_HOT : TEL, 2.6);
    chevron(ctx, W - 24, y, 9, Math.PI); inked(ctx, TEL, 2.6);
  }
  ctx.restore();
}

/**
 * A line's source sits off screen or within 30 px of the right edge: an edge marker (chevron + class
 * glyph) at the clamped point, and the point the line should start from (the marker's tip).
 */
function edgeSource(ctx: CanvasRenderingContext2D, y: number, id: IconId, hot: boolean, a: number): [number, number] {
  const cy = clamp(y, HUD_TOP + 12, 470);
  ctx.save(); edgeChip(ctx, cy, id, hot ? TEL_HOT : TEL, a); ctx.restore();
  return [W - 43, cy];
}

/**
 * Jet on its attack run (seeking, then locked). Class marker at every rank: lock brackets around
 * the airframe, closing in as the lock completes. The next two hits also draw the straight lock
 * line from its nose to the pit (candy for the next, solid for the one after), thicker and faster
 * once the lock starts. A seek line waits until the whole jet is in frame: while it is still
 * crossing the edge only its inbound lane runs on ahead of it. Whenever the line's source (the
 * nose) is within 30 px of the edge, an edge marker (chevron + jet glyph) stands in for it; while
 * the nose is still off screen, the inbound edge chip (drawInboundEdge) already does.
 */
function drawJetThreat(ctx: CanvasRenderingContext2D, j: Jet, s: number) {
  const nose = j.x - JET_HALF;
  if (nose > W - 8) return;
  const a = telA(s);
  const lock = j.lockStarted, k = lock ? 1 - clamp(j.lock / 0.38, 0, 1) : 0;
  const hot = lock && k > 0.45 && blink(12, 0.5);
  const inFrame = j.x + JET_HALF <= W - 2;
  ctx.save();
  ctx.globalAlpha = Math.max(a, 0.9);
  jetBrackets(ctx, j.x - 2, j.y + 1, k, s >= 0.5 ? 2.6 : 2, hot);
  let sx = nose + 12, sy = j.y + 6;
  if (sx > W - 30) [sx, sy] = edgeSource(ctx, j.y, 'jet', hot, Math.max(a, 0.9));
  if (a > 0.03 && (lock || inFrame)) {
    const [ex, ey] = pitEdge(sx, sy);
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey);
    telLine(ctx, lineOf('jet', s), telW(s, lock ? 3.4 : 3), lock ? 280 : 170, hot, lock ? 8 : 11);
  } else if (a > 0.03) {
    // still crossing the edge: no seek line yet, its inbound lane runs on ahead of the nose
    const lx = Math.min(sx - 14, nose - 6), ly = j.y + 2;
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx - 170, ly);
    telLine(ctx, lineOf('jet', s), telW(s, 2.6), -150, false, 12);
    const slide = still() ? 0 : (clock * 46) % 15;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) chevronPath(ctx, lx - 16 - i * 15 - slide, ly, 10, Math.PI);
    inked(ctx, TEL, 3);
  }
  ctx.restore();
}

/**
 * Missile or rocket in flight. Class marker at every rank: a missile wears a big spinning lock ring,
 * a rocket a small chevron ring plus a short dashed lead along its path. The next two hits also draw
 * the long line to the pit (candy for the next, long dashes / dashes for the one after).
 */
function drawIncoming(ctx: CanvasRenderingContext2D, pr: EnemyProjectile, s: number) {
  // inside the pit bracket the round is a blink from impact: the flashing bracket answers it
  if (inPit(pr.x, pr.y)) return;
  const a = telA(s), missile = pr.kind === 'missile';
  const [ex, ey] = pitEdge(pr.x, pr.y);
  const d = Math.hypot(ex - pr.x, ey - pr.y) || 1;
  const r0 = missile ? 34 : 22, hot = d < 150 && blink(12, 0.5);
  let long = false;
  ctx.save();
  if (a > 0.03 && d > r0 + 10) {
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(pr.x + (ex - pr.x) / d * r0, pr.y + (ey - pr.y) / d * r0); ctx.lineTo(ex, ey);
    telLine(ctx, lineOf(missile ? 'missile' : 'rocket', s), telW(s, missile ? 3.2 : 2.6), 240, hot, 9);
    long = a > 0.5;
  }
  ctx.globalAlpha = Math.max(a, 0.9);
  if (missile) missileRing(ctx, pr.x, pr.y, (s >= 0.5 ? 27 : 23) + pulse(12, pr.id) * 3, s >= 0.5 ? 2.6 : 2.2, pr.id, hot);
  else {
    if (!long) {
      // short dashed lead: where the rocket is heading
      const sp = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / sp, uy = pr.vy / sp, l = Math.min(74, d);
      if (l > 34) { ctx.beginPath(); ctx.moveTo(pr.x + ux * 22, pr.y + uy * 22); ctx.lineTo(pr.x + ux * l, pr.y + uy * l); telLine(ctx, 'dash', 2, 120); }
    }
    chevronRing(ctx, pr.x, pr.y, 17, 6.5, s >= 0.5 ? 2.4 : 2.1, pr.id, hot);
  }
  ctx.restore();
}

/**
 * Lock-on reticle on the gun itself while a jet lock or a missile is one of the next two hits:
 * four chevrons pointing in at the gun, closing and turning as the hit approaches.
 */
function drawGunLock(ctx: CanvasRenderingContext2D, v: ThreatView) {
  const a = telA(v.s);
  if (a <= 0.03) return;
  const u = 1 - clamp(v.eta / 4, 0, 1);
  const r = lerp(46, 30, u), rot = still() ? 0 : clock * 1.4;
  const flash = v.eta < 1 && blink(12, 0.5);
  const cx = PIVOT.x - 4, cy = PIVOT.y - 4;
  ctx.save(); ctx.globalAlpha = a;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const ang = rot + i * Math.PI / 2 + Math.PI / 4, c = Math.cos(ang), sn = Math.sin(ang);
    const x = cx + c * r, y = cy + sn * r, size = 9, dir = ang + Math.PI;
    const dc = Math.cos(dir), ds = Math.sin(dir), bx = x - dc * size * 0.5, by = y - ds * size * 0.5;
    ctx.moveTo(bx - ds * size * 0.8, by + dc * size * 0.8); ctx.lineTo(x + dc * size * 0.5, y + ds * size * 0.5); ctx.lineTo(bx + ds * size * 0.8, by - dc * size * 0.8);
  }
  inked(ctx, flash ? TEL_HOT : TEL, 3, 3.6);
  ctx.restore();
}

// ---- armour ------------------------------------------------------------------------------------
/**
 * Tank shell in flight (shell class): its dotted ballistic arc (mirrors the sim's shell gravity),
 * traced until it reaches the pit bracket, the ground or the screen edge, and an impact cross where
 * it comes down. The next two hits draw the whole arc (candy for the next); later ones a short stub.
 */
function drawShellArc(ctx: CanvasRenderingContext2D, pr: EnemyProjectile, s: number) {
  // inside the pit bracket the round is a blink from impact: the flashing bracket answers it
  if (inPit(pr.x, pr.y)) return;
  const a = telA(s), full = a > 0.03;
  let x = pr.x, y = pr.y, vy = pr.vy, ground = false, n = 0;
  const vx = pr.vx, dt = 0.03, stub = 13;   // later ranks: the next ~0.4 s of flight only
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x, y);
  for (let i = 0; i < 300; i++) {
    vy += SHELL_GRAVITY * dt;
    const nx = x + vx * dt, ny = y + vy * dt, gy = groundAt(nx);
    if (!inPit(nx, ny) && ny >= gy) { x = nx; y = gy; ground = true; } else { x = nx; y = ny; }
    n++;
    if (full || n <= stub) ctx.lineTo(x, y);
    if (ground || inPit(x, y) || x < -30 || x > W + 30 || y > H) break;
  }
  // the round's dotted ballistic arc: the full arc for the next two hits (candy for the next), a stub later
  ctx.globalAlpha = full ? a : 0.9;
  telLine(ctx, full ? lineOf('shell', s) : 'dots', full ? telW(s, 2.8) : 2.2, 200, false, 8);
  // impact cross where it comes down (white-hot in its last half second)
  ctx.globalAlpha = Math.max(a, 0.9);
  impactCross(ctx, x, y - (ground ? 1 : 0), ground ? 8 : 6.5, n * dt < 0.5 && blink(12, 0.5));
  ctx.restore();
}

/**
 * Aiming tank (shell class): the shell's predicted ballistic arc from the muzzle to the pit bracket
 * (candy stripe for the next hit, red beads for the one after), ending in an impact cross. The
 * stripes run faster as the shot charges and flash in its last instant; a muzzle ring marks which
 * tank, and a chevron running the arc shows the direction of fire. Later ranks keep a stub.
 */
function drawTankAim(ctx: CanvasRenderingContext2D, t: Tank, s: number) {
  const a = telA(s);
  if (a <= 0.03) { drawTankAimStub(ctx, t); return; }
  const k = 1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1);
  const { mx, my, T, at } = tankLob(t);
  const flash = k > 0.78 && blink(12, 0.5);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.beginPath(); ctx.moveTo(mx, my);
  const N = 30;
  let tEnd = T;
  for (let i = 1; i <= N; i++) {
    const q = at(T * i / N);
    ctx.lineTo(q.x, q.y);
    if (inPit(q.x, q.y)) { tEnd = T * i / N; break; }
  }
  telLine(ctx, lineOf('tank', s), telW(s, 2.4 + 1 * k), 70 + 170 * k, flash, 10);
  // a white-hot chevron running down the arc shows the direction of fire (a chevron, never a
  // round shape, so it cannot be mistaken for a real shell in flight)
  {
    const f = still() ? 0.5 : fract(clock * 0.9 + t.id * 0.37);
    const q = at(tEnd * f), q2 = at(tEnd * f + 0.03);
    chevron(ctx, q.x, q.y, 8, Math.atan2(q2.y - q.y, q2.x - q.x)); inked(ctx, TEL_HOT, 2.4, 3.6);
  }
  // impact cross where the shell will come down, and the muzzle ring: which tank is about to fire
  const e = at(tEnd);
  impactCross(ctx, e.x, e.y, 6.5, flash);
  ctx.beginPath(); ctx.arc(mx, my, 8 + (1 - k) * 6, 0, TAU); inked(ctx, flash ? TEL_HOT : TEL, 2.2, 3.4);
  ctx.restore();
}

/** Muzzle of an aiming tank and its predicted lob toward the pit, as a function of flight time. */
function tankLob(t: Tank) {
  const len = TANK_BARREL[tankVariant(t)]!;
  const bx = t.x + t.recoil * 2.5 + UNITS.tankBarrelOffset.x, by = t.y + UNITS.tankBarrelOffset.y;
  const mx = bx + Math.cos(t.barrel) * len, my = by + Math.sin(t.barrel) * len;
  const T = Math.max(0.25, Math.hypot(SHELL_TARGET.x - mx, SHELL_TARGET.y - my) / SHELL_SPEED);
  const vx = (SHELL_TARGET.x - mx) / T, vy = (SHELL_TARGET.y - my - 0.5 * SHELL_GRAVITY * T * T) / T;
  return { mx, my, T, at: (q: number) => ({ x: mx + vx * q, y: my + vy * q + 0.5 * SHELL_GRAVITY * q * q }) };
}

/** A later-ranked aiming tank keeps its class marker: the muzzle ring and a short beaded stub of its arc. */
function drawTankAimStub(ctx: CanvasRenderingContext2D, t: Tank) {
  const k = 1 - clamp(t.stateTimer / (t.aimTotal ?? UNITS.tankAimTime), 0, 1);
  const { mx, my, T, at } = tankLob(t);
  ctx.save(); ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.moveTo(mx, my);
  for (let i = 1; i <= 7; i++) { const q = at(T * 0.26 * i / 7); ctx.lineTo(q.x, q.y); }
  telLine(ctx, 'dots', 2, 70 + 170 * k);
  ctx.beginPath(); ctx.arc(mx, my, 8 + (1 - k) * 5, 0, TAU); inked(ctx, TEL, 1.9, 3.2);
  ctx.restore();
}

/** Gunship rocket wind-up: a chevron ring on its pods (rocket class) and, for the next two hits, the lock line to the pit. */
function drawGunshipLock(ctx: CanvasRenderingContext2D, h: Aircraft, s: number) {
  const a = telA(s), hot = blink(9, 0.5);
  const px = h.x + GUN_GEO.pod[0], py = h.y + GUN_GEO.pod[1];
  let sx = px - 8, sy = py + 2;
  ctx.save();
  if (sx > W - 30) [sx, sy] = edgeSource(ctx, sy, 'gunship', hot, Math.max(a, 0.9));
  if (a > 0.03) {
    const [ex, ey] = pitEdge(sx, sy);
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey);
    telLine(ctx, lineOf('gunship', s), telW(s, 3), 160, hot, 8);
  }
  ctx.globalAlpha = Math.max(a, 0.9);
  chevronRing(ctx, px - 3, py, 13, 5.5, s >= 0.5 ? 2.2 : 1.9, h.id, hot && s >= 0.5);
  ctx.restore();
}

// ---- commandos ---------------------------------------------------------------------------------
/** Commando drop zone: a ground ring on the knoll with a drop chevron. */
function drawDropZone(ctx: CanvasRenderingContext2D, x: number, a: number) {
  if (a <= 0.03) return;
  const y = groundAt(x) + 1, pk = pulse(7);
  ctx.save(); ctx.globalAlpha = a;
  ctx.beginPath(); ctx.ellipse(x, y, 32 + pk * 4, 9.5 + pk * 1.2, 0, 0, TAU); candy(ctx, 2.4, 50, false, 7);
  const bob = still() ? 0 : Math.sin(clock * 6) * 3;
  chevron(ctx, x, y - 20 + bob, 11, Math.PI / 2); inked(ctx, TEL, 3, 3.4);
  ctx.restore();
}

/**
 * Bold COMMANDO plate (the commando class shape): dagger glyph + stencil label on a dark plate, with
 * a pointer on its lower edge toward the unit it marks (`px`, `py`) when that sits below the plate.
 */
function commandoTag(ctx: CanvasRenderingContext2D, x: number, y: number, hot: boolean, px = x, py = -1) {
  ctx.font = `900 11px ${FONT_DISPLAY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const lw = ctx.measureText('COMMANDO').width, hgt = 20, w = 4 + 16 + 5 + lw + 7;
  const x0 = x - w / 2, y0 = y - hgt / 2;
  const ptr = py > y0 + hgt + 4, tx = clamp(px, x0 + 9, x0 + w - 9);
  const shape = () => {
    ctx.beginPath(); ctx.roundRect(x0, y0, w, hgt, 4);
    if (ptr) { ctx.moveTo(tx - 5, y0 + hgt); ctx.lineTo(tx, y0 + hgt + 6); ctx.lineTo(tx + 5, y0 + hgt); }
  };
  ctx.lineJoin = 'round';
  shape(); ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.fillStyle = PLATE; ctx.beginPath(); ctx.roundRect(x0, y0, w, hgt, 4); ctx.fill();
  if (ptr) { ctx.beginPath(); ctx.moveTo(tx - 5, y0 + hgt - 0.5); ctx.lineTo(tx, y0 + hgt + 5.5); ctx.lineTo(tx + 5, y0 + hgt - 0.5); ctx.closePath(); ctx.fill(); }
  ctx.beginPath(); ctx.roundRect(x0, y0, w, hgt, 4);
  ctx.strokeStyle = hot ? TEL_HOT : TEL; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.translate(x0 + 4 + 8, y); ctx.scale(0.78, 0.78);
  ctx.fillStyle = hot ? TEL_HOT : TEL; ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = 'round';
  iconGlyph(ctx, 'commando');
  ctx.restore();
  ctx.fillStyle = CREAM; ctx.fillText('COMMANDO', x0 + 4 + 16 + 5, y + 0.5);
}
function commandoTagWidth(ctx: CanvasRenderingContext2D) { ctx.font = `900 11px ${FONT_DISPLAY}`; return 4 + 16 + 5 + ctx.measureText('COMMANDO').width + 7; }

/**
 * Commando aboard a helicopter: the COMMANDO dagger plate pointing at the carrier, a drop line and
 * the drop zone (next two hits); later ranks (and the attract demo) keep the small dagger chip at the door.
 */
function drawCommandoCarrier(ctx: CanvasRenderingContext2D, h: Aircraft & { kind: 'helicopter' }, s: number) {
  const G = heliGeo(h.variant === 'gunship');
  const a = telA(s), la = labelAlpha(s);
  const dz = BUNKER.x + UNITS.commandoDropOffset;
  // still off screen: the right-edge chip (commando glyph) announces it
  if (h.x - G.w * 0.4 > W) return;
  const hot = blink(4, 0.5);
  if (a > 0.03) {
    ctx.save(); ctx.globalAlpha = a;
    ctx.lineCap = 'round';
    if (h.x < W && h.x - dz < 420 && h.x > dz - 10) {
      ctx.beginPath(); ctx.moveTo(h.x, h.y + G.h * 0.5 + 4); ctx.lineTo(dz, groundAt(dz) - 30);
      telLine(ctx, lineOf('commando', s), telW(s, 2.6), 90, false, 8);
    }
    ctx.restore();
    if (h.x < W + 20) drawDropZone(ctx, dz, a);
    const ty = h.y - G.h * 0.5 - 30, top = h.y - G.h * 0.5 - 4;
    queueLabel(h.x, ty, commandoTagWidth(ctx), 26, la, (lx, ly) => commandoTag(ctx, lx, ly - 3, hot, h.x, top));
  }
  if (la < 0.5 || demoView) { ctx.save(); daggerChip(ctx, h.x + G.door[0], h.y + G.door[1] - 2, hot); ctx.restore(); }
}

/** Commando planting a charge on the ridge: fuse ring burning down + SATCHEL CHARGE label beside it, and the dagger chip. */
function drawLedgeDanger(ctx: CanvasRenderingContext2D, t: Trooper, s: number) {
  const cy = t.y + clamp(t.depth, -14, 10) - 4;
  const a = telA(s);
  const k = 1 - clamp(t.stateTimer / UNITS.commandoLedgeTime, 0, 1);
  const on = blink(5 + 10 * k, 0.55);
  if (a > 0.03) {
    ctx.save(); ctx.globalAlpha = a;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(t.x, cy, 26, 0, TAU); ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = 8; ctx.stroke();
    ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(255,58,34,0.45)'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(t.x, cy, 26, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k));
    ctx.strokeStyle = on ? TEL_HOT : TEL; ctx.lineWidth = 4; ctx.stroke();
    // fuse spark at the burning end of the ring
    const fa = -Math.PI / 2 + TAU * (1 - k), fx = t.x + Math.cos(fa) * 26, fy = cy + Math.sin(fa) * 26;
    ctx.fillStyle = '#FFF4C0'; ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, TAU); ctx.fill();
    ctx.restore();
    // label to the right of the fuse ring (away from the gun and the pit bracket corners)
    ctx.font = `900 9px ${FONT_DISPLAY}`;
    const w = ctx.measureText('SATCHEL CHARGE').width + 10;
    queueTag(ctx, t.x + 34 + w / 2, cy - 6, 'SATCHEL CHARGE', on ? TEL_HOT : TEL, labelAlpha(s), 9);
  }
  // the dagger chip rides above the saboteur at every rank
  ctx.save(); daggerChip(ctx, t.x + 2, cy - 36, on && a > 0.5); ctx.restore();
}

// ---- air mines ---------------------------------------------------------------------------------
/** An armed mine shows its blast radius only in its last moments before impact. */
const MINE_RING_ETA = 1.25;

/** Where a drifting mine will hit the ground (it falls in a straight line), and whether it comes down in the pit. */
function mineLanding(m: AirMine): [number, number] {
  const vy = Math.max(1, m.vy);
  let x = m.x, y = m.y;
  for (let i = 0; i < 400 && y < groundAt(x) - 10; i++) { x += m.vx * 0.05; y += vy * 0.05; }
  return [x, groundAt(x)];
}

/** Unarmed (harmless) mine: a faint dotted guide down to a small dashed ring where it will land. */
function drawHarmlessMine(ctx: CanvasRenderingContext2D, m: AirMine) {
  const [lx, ly] = mineLanding(m);
  if (lx < -20 || lx > W + 20) return;
  ctx.save();
  const d = ly - 8 - (m.y + 22);
  if (d > 16) {
    ctx.beginPath(); ctx.moveTo(m.x + m.vx * 0.3, m.y + 22); ctx.lineTo(lx, ly - 8);
    ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(20,10,8,0.4)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,236,200,0.55)'; ctx.lineWidth = 1.3; ctx.stroke();
  }
  ctx.setLineDash([4, 4]); ctx.lineDashOffset = still() ? 0 : -clock * 6;
  ctx.beginPath(); ctx.ellipse(lx, ly - 1, 13, 4.2, 0, 0, TAU);
  ctx.strokeStyle = 'rgba(20,10,8,0.55)'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,226,170,0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.restore();
}

/**
 * Armed mine drifting onto the pit, marked from the moment it drops (mine class): a vertical drop
 * line to a pulsing ground ring where it will land, and (only in its last second) its blast radius.
 * Even at rank 2+ the drop line and ring stay (thinner): a mine is never unmarked.
 */
function drawMineThreat(ctx: CanvasRenderingContext2D, m: AirMine, s: number, ring: number) {
  const a = telA(s), top = s >= 0.5;
  ctx.save();
  if (ring > 0.02) {
    const R = UNITS.airMineRadius, q = still() ? 0.35 : fract(clock * 1.4 + m.id * 0.31);
    ctx.globalAlpha = 0.95 * ring;
    ctx.beginPath(); ctx.arc(m.x, m.y, R, 0, TAU); candy(ctx, 2.4, -24, blink(8, 0.5), 14);
    ctx.strokeStyle = `rgba(255,120,90,${0.6 * (1 - q)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(m.x, m.y, R * (1 - q * 0.8), 0, TAU); ctx.stroke();
  }
  const [lx, ly] = mineLanding(m);
  const pk = pulse(8, m.id);
  ctx.globalAlpha = Math.max(a, 0.85);
  const x0 = m.x + m.vx * 0.25, y0 = m.y + 24, y1 = ly - 8;
  if (y1 - y0 > 12) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lx, y1);
    telLine(ctx, lineOf('mine', s), top ? telW(s, 2.8) : 1.9, 70, false, 9);
  }
  // pulsing landing ring on the ground (or the gun's sandbag lip) where it will come down
  ctx.beginPath(); ctx.ellipse(lx, ly - 2, (top ? 17 : 13) + pk * 4, (top ? 5.6 : 4.4) + pk * 1.2, 0, 0, TAU);
  telLine(ctx, lineOf('mine', s), top ? 2.4 : 1.9, 40, top && blink(6, 0.5), 6);
  // label beside the mine (clear of the drop line, which runs down from it)
  if (a > 0.03) queueTag(ctx, m.x + 52, m.y - 2, 'AIR MINE', TEL, labelAlpha(s), 9);
  ctx.restore();
}

// ---- banzai charges ----------------------------------------------------------------------------
const ARROW_MIN_X = KNOLL_FOOT_X + 8;

/** Head-top y of a ground trooper (matches drawTrooper's scale and depth lane). */
function trooperHeadY(t: Trooper) {
  const depth = clamp(t.depth, -14, 10), S = TROOPER_SCALE * (1 + depth * 0.012);
  return t.y + depth + UNITS.trooperH - 22 * S;
}

/**
 * Raised lane banner: a big flat arrow pointing left at the ridge, held above the heads of the
 * squad and the hulls around it (drawn above every unit), with white-hot chevrons racing to the tip.
 */
function laneBanner(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, hot: boolean, alpha: number) {
  const head = 28, hs = 4.6, hh = 11;
  if (x0 - x1 < head + 18) return;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(x0, y - hs); ctx.lineTo(x1 + head, y - hs); ctx.lineTo(x1 + head - 4, y - hh); ctx.lineTo(x1, y);
    ctx.lineTo(x1 + head - 4, y + hh); ctx.lineTo(x1 + head, y + hs); ctx.lineTo(x0, y + hs); ctx.closePath();
  };
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  outline();
  ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = 7; ctx.stroke();
  ctx.fillStyle = hot ? '#FF7A52' : TEL; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); outline(); ctx.clip();
  ctx.strokeStyle = TEL_HOT; ctx.lineWidth = 2.4; ctx.lineCap = 'butt';
  const gap = 16, off = still() ? 0 : (clock * 70) % gap;
  ctx.beginPath();
  for (let x = x0 - 4 - off; x > x1 + 8; x -= gap) { ctx.moveTo(x + 6, y - hh); ctx.lineTo(x, y); ctx.lineTo(x + 6, y + hh); }
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/**
 * Squad tag, one style for every state: a dark plate with a red pennant and a word plus a count
 * ("BANZAI 2/4" while the squad musters, "BANZAI! 4/4" for the wind-up and the charge, when the
 * border flashes). It sits above the squad's heads with clearance (a pointer drops toward them).
 */
const BANZAI_FONT = `900 10px ${FONT_DISPLAY}`;
function banzaiLabel(n: number, need: number, mode: 0 | 1 | 2) { return `${mode === 0 ? 'BANZAI' : 'BANZAI!'} ${n}/${need}`; }
function banzaiTagWidth(ctx: CanvasRenderingContext2D, label: string) { ctx.font = BANZAI_FONT; return 5 + 9 + 4 + ctx.measureText(label).width + 6; }
function banzaiTag(ctx: CanvasRenderingContext2D, cx: number, y: number, label: string, ptrX: number, mode: 0 | 1 | 2, headY = -1) {
  const hot = mode > 0 && blink(mode === 1 ? 7 : 9, 0.55);
  const w = banzaiTagWidth(ctx, label), h = 16;
  const x0 = cx - w / 2, y0 = y - h / 2;
  const px = clamp(ptrX, x0 + 8, x0 + w - 8);
  ctx.lineJoin = 'round';
  if (headY > y0 + h + 12) {
    // the plate was lifted clear of armour: a thin leader runs from its pointer down to the lead soldier
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, y0 + h + 3); ctx.lineTo(ptrX, headY - 3);
    inked(ctx, mode === 0 ? AMBER : TEL, 1.5, 2.6);
    ctx.beginPath(); ctx.arc(ptrX, headY - 3, 1.8, 0, TAU); ctx.fillStyle = mode === 0 ? AMBER : TEL; ctx.fill();
  }
  const shape = () => {
    ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 3);
    ctx.moveTo(px - 4, y0 + h); ctx.lineTo(px, y0 + h + 4.5); ctx.lineTo(px + 4, y0 + h);
  };
  shape(); ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.stroke();
  ctx.fillStyle = PLATE; ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 3); ctx.fill();
  ctx.beginPath(); ctx.moveTo(px - 4, y0 + h - 0.5); ctx.lineTo(px, y0 + h + 4); ctx.lineTo(px + 4, y0 + h - 0.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 3);
  ctx.strokeStyle = mode === 0 ? AMBER : hot ? TEL_HOT : TEL; ctx.lineWidth = 1.6; ctx.stroke();
  // pennant
  const fx = x0 + 6;
  ctx.strokeStyle = '#E9DCC8'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(fx, y + 5); ctx.lineTo(fx, y - 5); ctx.stroke();
  ctx.fillStyle = mode === 0 ? AMBER : TEL; ctx.beginPath(); ctx.moveTo(fx + 0.6, y - 5); ctx.lineTo(fx + 8, y - 2.4); ctx.lineTo(fx + 0.6, y + 0.2); ctx.closePath(); ctx.fill();
  ctx.font = BANZAI_FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = CREAM; ctx.fillText(label, x0 + 5 + 9 + 4, y + 0.5);
}

/** Committed charge: chevrons up the slope from the knoll foot to the pit bracket. */
function drawChargeArrow(ctx: CanvasRenderingContext2D, lead: Trooper, s: number) {
  const a = telA(s);
  if (a <= 0.03) return;
  const x0 = Math.min(lead.x - 20, ARROW_MIN_X + 4), x1 = PIT_BOX.x1 + 6;
  if (x0 <= x1) return;
  const gap = 22, off = still() ? 0 : (clock * 80) % gap;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let x = x0 - off; x > x1; x -= gap) {
    const yy = groundAt(x) - 7, ang = Math.atan2(groundAt(x - 6) - groundAt(x + 6), -12);
    ctx.globalAlpha = a * (0.6 + 0.4 * clamp(1 - (x - x1) / 260, 0, 1));
    chevron(ctx, x, yy, 12, ang); inked(ctx, TEL, 3.4, 3.4);
  }
  ctx.restore();
}

/** Top of the tank charge meters under a span of ground (the banner must ride above them). */
function meterTop(g: Game, xa: number, xb: number) {
  let top = Infinity;
  for (const t of g.tanks) if (t.alive && t.state === 'aiming' && t.x + 26 > xa && t.x - 26 < xb) top = Math.min(top, t.y - 37);
  return top;
}

/** Screen box a landed tank covers (hull, turret, commander and, while aiming, its charge meter). */
function tankBox(t: Tank): Box { return [t.x - 38, t.y - (t.state === 'aiming' ? 44 : 31), t.x + 37, t.y + 16]; }
const onGround = (t: Tank) => t.alive && t.state !== 'descending' && t.state !== 'hardFall';
/** True if a ground soldier stands hidden behind a tank hull (infantry draw before armour). */
function hiddenByTank(g: Game, s: Trooper) { return g.tanks.some(t => onGround(t) && Math.abs(t.x - s.x) < 30); }
/** The soldier a squad tag points at: the one nearest the pit that is not hidden behind a hull. */
function squadAnchor(g: Game, list: Trooper[]): Trooper | null {
  let best: Trooper | null = null;
  for (const t of list) if (!hiddenByTank(g, t) && (!best || t.x < best.x)) best = t;
  return best;
}
/**
 * Where a squad tag sits: just above its lead soldier's head, the plate mostly to his right (the lane
 * banner runs left from it), nudged sideways and then up until it is clear of every tank hull.
 */
function placeSquadTag(g: Game, ax: number, headY: number, w: number): [number, number] {
  const base = Math.min(headY, 452) - 22;
  const fx = (x: number) => clamp(x, 6 + w / 2, W - 6 - w / 2);
  const tanks = g.tanks.filter(onGround).map(tankBox);
  for (const dy of [0, -10, -20, -32, -44]) {
    for (const dx of [0.22, 0.42, -0.18]) {
      const x = fx(ax + w * dx), y = base + dy;
      const b: Box = [x - w / 2 - 2, y - 10, x + w / 2 + 2, y + 13];
      if (!hits(b, tanks)) return [x, y];
    }
  }
  return [fx(ax + w * 0.22), base - 44];
}

/** One banzai group: raised lane banner and its squad tag (pointing at the lead soldier); chevrons up the slope once committed. */
function drawBanzaiGroup(ctx: CanvasRenderingContext2D, g: Game, id: number, s: number) {
  const b = g.banzai.find(o => o.id === id);
  if (!b || b.resolved) return;
  squad.length = 0;
  let minX = Infinity, lead: Trooper | null = null;
  for (const mid of b.members) {
    const t = g.troopers.find(o => o.id === mid && o.alive);
    if (!t) continue;
    if (b.committed && t.state !== 'charging' && t.state !== 'climbing') continue;
    squad.push(t); minX = Math.min(minX, t.x);
    if (!lead || t.x < lead.x) lead = t;
  }
  if (!squad.length || !lead) return;
  const anchor = squadAnchor(g, squad) ?? lead, headY = trooperHeadY(anchor);
  const mode = b.committed ? 2 : 1;
  const label = banzaiLabel(squad.length, b.members.length, mode);
  const w = banzaiTagWidth(ctx, label);
  let [tx, y] = placeSquadTag(g, anchor.x, headY, w);
  const x1 = Math.max(ARROW_MIN_X, minX - (b.committed ? 200 : 180)), x0 = tx - w / 2 - 1;
  const mt = meterTop(g, x1, x0);
  if (y + 14 > mt) y = Math.min(y, mt - 16);
  // the lane banner is the charge's identity: it stays (barely softened) even when other attacks rank first
  if (lead.x > ARROW_MIN_X + 20) laneBanner(ctx, x0, x1, y, blink(b.committed ? 9 : 6, 0.5), Math.max(telA(s), 0.9));
  if (b.committed) drawChargeArrow(ctx, lead, s);
  const ax = anchor.x;
  queueLabel(tx, y, w, 16, 1, (lx, ly) => banzaiTag(ctx, lx, ly, label, ax, mode, headY), true);
}
const squad: Trooper[] = [];

/** Squad still mustering at the rally point (no charge yet): its tag only, pointing at a soldier you can see. */
function drawRallyTag(ctx: CanvasRenderingContext2D, g: Game) {
  // a wind-up squad carries the tag
  for (const b of g.banzai) if (!b.resolved && !b.committed && b.members.some(id => g.troopers.some(t => t.id === id && t.alive))) return;
  squad.length = 0;
  let officer = false;
  for (const t of g.troopers) {
    if (!t.alive || t.commando || t.state !== 'rallied' || t.chargeGroup !== null) continue;
    squad.push(t); officer = officer || t.officer;
  }
  // every mustering soldier is hidden behind armour: no tag pointing at a tank
  const anchor = squadAnchor(g, squad);
  if (!anchor) return;
  const need = officer ? Math.max(2, g.banzaiSize() - 1) : g.banzaiSize();
  const label = banzaiLabel(Math.min(squad.length, need), need, 0);
  const w = banzaiTagWidth(ctx, label), headY = trooperHeadY(anchor), ax = anchor.x;
  const [tx, y] = placeSquadTag(g, ax, headY, w);
  queueLabel(tx, y, w, 16, 1, (lx, ly) => banzaiTag(ctx, lx, ly, label, ax, 0, headY), true);
}

// ---- the pit -----------------------------------------------------------------------------------
/**
 * ONE indicator for everything aimed at the pit: lock brackets on the corners of the pit box
 * (clear of the gun and crew) that close in as the next hit approaches (amber, then red, then
 * flashing white), plus a docked row of threat icons on the sandbags, the next one larger.
 */
function drawPitIndicator(ctx: CanvasRenderingContext2D) {
  const lead = ranked[0];
  if (!lead) return;
  const u = 1 - clamp(lead.eta / 3.2, 0, 1);
  const hot = u > 0.3, flash = lead.eta < 0.7 && blink(10, 0.5);
  const pad = lerp(16, 0, u) + (still() ? 0 : pulse(6) * 2);
  const col = hot ? TEL : AMBER;
  const rx = PIT_RX + pad, ry = PIT_RY + pad * 0.6;
  ctx.save();
  // a distant next hit (a commando still flying in, a jet still off screen) keeps the bracket quiet
  ctx.globalAlpha = clamp(0.35 + lead.s, 0, 1) * (0.55 + 0.45 * smoothstep(8, 3.5, lead.eta));
  ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
  brackets(ctx, PIT_CX, PIT_CY, rx, ry, 0, 20);
  inked(ctx, flash ? TEL_HOT : col, 3.2, 3.4);
  // labels keep clear of the bracket corners
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const bx = PIT_CX + sx * rx, by = PIT_CY + sy * ry;
    keepOut.push([Math.min(bx, bx - sx * 22) - 4, Math.min(by, by - sy * 22) - 4, Math.max(bx, bx - sx * 22) + 4, Math.max(by, by - sy * 22) + 4]);
  }
  // docked icon row, rank order, one chip per kind, the next threat's chip larger
  const ids: IconId[] = [];
  for (const v of ranked) { const id = ICON_OF[v.kind]; if (!ids.includes(id)) ids.push(id); if (ids.length >= 4) break; }
  const big = 24, small = 17, gap = 4;
  const total = big + (ids.length - 1) * (small + gap);
  let x = PIT_CX - total / 2;
  const y = PIT_BOX.y1 - 4;
  keepOut.push([x - 3, y - big / 2 - 3, x + total + 3, y + big / 2 + 3]);
  ctx.globalAlpha = 1;
  ids.forEach((id, i) => {
    const sz = i === 0 ? big : small;
    if (i > 0) ctx.globalAlpha = 0.85;
    iconChip(ctx, x + sz / 2, y + (i === 0 ? 0 : 3), sz, id, i === 0 ? (flash ? TEL_HOT : col) : AMBER);
    x += sz + gap;
  });
  ctx.restore();
}

/** The player's reticle is visible (a started, focused game: not the attract demo behind the title). */
function cursorShown(g: Game) {
  return g.lastInput.focused && typeof document !== 'undefined' && document.body?.classList.contains('playing') === true;
}

/**
 * Directional threat cue on the player's reticle (where the eye is), Nex Machina style: a pin that
 * rides the reticle on the side facing the next hit, its pointed tip aimed at it. The pin carries
 * the threat's class glyph and an ETA tick (an inner ring that runs out as the hit approaches), and
 * turns orange, then red, then flashes white as the hit nears. The pit's icon row keeps the full list.
 */
const CUE_D = 37, CUE_R = 12.5;
function drawCursorThreat(ctx: CanvasRenderingContext2D, g: Game) {
  const lead = ranked[0];
  if (!lead || lead.s < 0.5 || !cursorShown(g)) return;
  const m = g.lastInput.mouse;
  const dx = lead.x - m.x, dy = lead.y - m.y;
  // the eye is already on the threat itself (the pin would land on it): no cue needed
  if (Math.hypot(dx, dy) < 110) return;
  const ang = Math.atan2(dy, dx);
  const left = clamp(lead.eta / 5, 0, 1);
  const urgent = lead.eta < 1.2, flash = lead.eta < 0.7 && blink(10, 0.5);
  const col = urgent ? (flash ? TEL_HOT : TEL) : lead.eta < 2.6 ? '#FF7A28' : AMBER;
  const R = CUE_R, gx = clamp(m.x + Math.cos(ang) * CUE_D, 16, W - 16), gy = clamp(m.y + Math.sin(ang) * CUE_D, 16, H - 16);
  const tipD = R + 10, beta = Math.acos(R / tipD);
  const tx = gx + Math.cos(ang) * tipD, ty = gy + Math.sin(ang) * tipD;
  const pin = () => {
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.lineTo(gx + Math.cos(ang + beta) * R, gy + Math.sin(ang + beta) * R);
    ctx.arc(gx, gy, R, ang + beta, ang - beta + TAU);
    ctx.closePath();
  };
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  pin(); ctx.strokeStyle = TEL_UNDER; ctx.lineWidth = 4.4; ctx.stroke();
  ctx.fillStyle = PLATE; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
  // the pointed tip in the urgency colour: which way the hit is coming from
  ctx.beginPath(); ctx.moveTo(tx, ty);
  ctx.lineTo(gx + Math.cos(ang + 0.62) * (R + 1), gy + Math.sin(ang + 0.62) * (R + 1));
  ctx.lineTo(gx + Math.cos(ang - 0.62) * (R + 1), gy + Math.sin(ang - 0.62) * (R + 1));
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  // ETA tick: the inner ring runs out as the hit approaches
  ctx.beginPath(); ctx.arc(gx, gy, R - 3, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.04, left));
  ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
  ctx.translate(gx, gy); ctx.scale(0.62, 0.62);
  ctx.fillStyle = CREAM; ctx.strokeStyle = CREAM;
  iconGlyph(ctx, ICON_OF[lead.kind]);
  ctx.restore();
}

/** One ranked threat's in-world telegraph, at its displayed strength. */
function drawThreat(ctx: CanvasRenderingContext2D, g: Game, v: ThreatView, ringMine: number) {
  const s = v.s;
  switch (v.kind) {
    case 'jet': {
      const j = g.aircraft.find(c => c.id === v.id);
      if (!j || j.kind !== 'jet') return;
      if (j.state === 'warning') drawJetInbound(ctx, j, s); else drawJetThreat(ctx, j, s);
      return;
    }
    case 'missile': case 'rocket': case 'shell': {
      const pr = g.enemyProjectiles.find(p => p.id === v.id && p.alive);
      if (!pr) return;
      if (v.kind === 'shell') drawShellArc(ctx, pr, s); else drawIncoming(ctx, pr, s);
      return;
    }
    case 'tank': {
      const t = g.tanks.find(o => o.id === v.id && o.alive);
      if (t) drawTankAim(ctx, t, s);
      return;
    }
    case 'gunship': {
      const h = g.aircraft.find(c => c.id === v.id && c.alive);
      if (h) drawGunshipLock(ctx, h, s);
      return;
    }
    case 'commando': {
      const h = g.aircraft.find(c => c.id === v.id && c.alive);
      if (h && h.kind === 'helicopter') { drawCommandoCarrier(ctx, h, s); return; }
      const t = g.troopers.find(o => o.id === v.id && o.alive);
      if (!t) return;
      if (t.state === 'ledge') drawLedgeDanger(ctx, t, s);
      else {
        const fall = Math.max(0, groundAt(t.x) - UNITS.trooperH - t.y);
        drawDropZone(ctx, clamp(t.x + t.vx * fall / 58, 170, 420), telA(s));
        // the dagger chip rides beside the falling commando at every rank
        ctx.save(); daggerChip(ctx, t.x + 20, t.y - 4, false); ctx.restore();
      }
      return;
    }
    case 'mine': {
      const m = g.mines.find(o => o.id === v.id && o.alive);
      // the blast ring fades in over the last ~1.2 s (never pops in at full strength)
      if (m) drawMineThreat(ctx, m, s, m.id === ringMine ? smoothstep(MINE_RING_ETA, MINE_RING_ETA - 0.3, v.eta) : 0);
      return;
    }
    case 'banzai': drawBanzaiGroup(ctx, g, v.id, s); return;
  }
}

export function drawWarnings(ctx: CanvasRenderingContext2D, g: Game) {
  // Nothing telegraphs once the mission is over (relief or lost).
  if (g.status !== 'active' || !telegraphsLive) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // (suppressive fire never threatens the pit and carries no telegraph: its dust kicks show where it lands)
  // labels keep clear of every landed tank
  for (const t of g.tanks) if (onGround(t)) keepOut.push(tankBox(t));
  // harmless mines get a quiet dashed landing ring (armed ones are ranked threats below)
  for (const m of g.mines) if (m.alive && !m.armed) drawHarmlessMine(ctx, m);
  drawInboundEdge(ctx, g);
  // at most one blast-radius ring: the soonest armed mine, in its last ~1.2 s
  let ringMine = -1, ringEta = MINE_RING_ETA;
  for (const v of ranked) if (v.kind === 'mine' && v.eta < ringEta) { ringEta = v.eta; ringMine = v.id; }
  drawRallyTag(ctx, g);
  // back to front: markers first, the next threat to hit last (on top)
  for (let i = ranked.length - 1; i >= 0; i--) drawThreat(ctx, g, ranked[i]!, ringMine);
  // lock-on reticle on the gun for the soonest jet lock or missile among the next two hits
  for (let i = 0; i < Math.min(2, ranked.length); i++) {
    const v = ranked[i]!;
    const j = v.kind === 'jet' ? g.aircraft.find(c => c.id === v.id) : null;
    if (v.kind === 'missile' || (j && j.kind === 'jet' && j.state === 'flying' && j.lockStarted)) { drawGunLock(ctx, v); break; }
  }
  drawPitIndicator(ctx);
  flushLabels(ctx);
  drawCursorThreat(ctx, g);
  keepOut.length = 0;
  ctx.restore();
}
