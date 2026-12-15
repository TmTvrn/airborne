// Hostile and friendly units plus their in-world threat telegraphs.
//
// Colour language: hostiles keep the painted desert camo but wear a crisp ink outline, a
// red-orange under-rim, red insignia and blinking red strobes; friendlies wear teal/cyan.
// Telegraphs (jet lock, incoming fire, tank sightlines, banzai/commando markers, air-mine
// radius) are red/amber over a dark underlay so they survive busy frames.
import { assets, type Sprite } from '../assets.js';
import { BUNKER, BUNKER_RADIUS, COLORS, GROUND_Y, PIVOT, RALLY_X, UNITS, W, groundAt } from '../config.js';
import { clamp, lerp } from '../collision.js';
import type { Game } from '../game.js';
import type { Aircraft, EnemyProjectile, Jet, Tank, Trooper } from '../types.js';
import { TAU, FONT_DISPLAY, clock, pos, duskFilter, drawAlertDiamond, drawSprite, getPuff, puffCache, reducedMotion, star } from './common.js';

// ---- palette & timing helpers ------------------------------------------------------------
const INK = '#120A07';             // outline / underlay ink
const INSIGNIA = '#D92A1A';        // painted hostile red
const DANGER = COLORS.critical;    // telegraph red
const AMBER = COLORS.warning;      // wind-up amber
const UNDERLAY = 'rgba(18,6,8,0.58)';

const still = () => reducedMotion?.matches === true;
/** Smooth 0..1 pulse; steady when the player prefers reduced motion. */
function pulse(rate: number, phase = 0) { return still() ? 0.75 : 0.5 + 0.5 * Math.sin(clock * rate + phase); }
/** Hard on/off blink: lit for `duty` of each period. Always lit under reduced motion. */
function blink(rate: number, duty = 0.5, phase = 0) { if (still()) return true; const t = (clock * rate + phase) % 1; return (t < 0 ? t + 1 : t) < duty; }

// ---- cached sprite layers ----------------------------------------------------------------
// Each painted sprite is pre-composited once into offscreen layers (stored in the shared
// puffCache so a context restore rebuilds them): the base (ink outline + coloured under-rim +
// body with painted insignia), a dusk-graded body, a charred body and a white hit silhouette.
type UnitName = 'heli' | 'transport' | 'jet' | 'tank';
type Livery = 'hostile' | 'gunship' | 'friendly';
type Layer = 'base' | 'body' | 'dusk' | 'char' | 'white';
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

function unitLayer(name: UnitName, s: Sprite, livery: Livery, layer: Layer): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `unit:${name}:${livery}:${layer}`;
  const hit = puffCache.get(key);
  if (hit) return hit;
  let c: HTMLCanvasElement;
  if (layer === 'base') {
    const body = unitLayer(name, s, livery, 'body');
    c = buildRim(s, livery === 'friendly' ? '#6FE6F5' : '#FF4A22');
    const x = c.getContext('2d');
    if (x && body) { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(body, 0, 0); }
  } else if (layer === 'white') c = silhouette(s, '#FFFFFF');
  else if (layer === 'body') {
    const [cc, x] = layerCanvas(s); c = cc;
    if (x) {
      x.filter = LIVERY_FILTER[livery];
      x.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
      x.filter = 'none'; x.globalCompositeOperation = 'source-atop';
      paintMarkings(x, name, s.w, s.h, livery);
    }
  } else {
    const body = unitLayer(name, s, livery, 'body');
    const [cc, x] = layerCanvas(s); c = cc;
    if (x && body) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.filter = layer === 'dusk' ? duskFilter(1) : 'brightness(0.26) saturate(0.35) contrast(1.6)';
      x.drawImage(body, 0, 0);
    }
  }
  puffCache.set(key, c);
  return c;
}

/** Draws a cached unit sprite centred at the origin: outlined base, dusk grade, char and white flash. */
function drawUnit(ctx: CanvasRenderingContext2D, name: UnitName, s: Sprite, livery: Livery, flash: number, dusk: number, char = 0) {
  const base0 = unitLayer(name, s, livery, 'base');
  if (!base0) { drawSprite(ctx, s, flash, dusk); return; }
  const x0 = -(s.w / 2 + PAD), y0 = -(s.h / 2 + PAD), cw = base0.width / SS, ch = base0.height / SS;
  ctx.drawImage(base0, x0, y0, cw, ch);
  const base = ctx.globalAlpha;
  const over = (layer: Layer, k: number) => {
    const c = unitLayer(name, s, livery, layer);
    if (!c || k <= 0.01) return;
    ctx.globalAlpha = base * clamp(k, 0, 1); ctx.drawImage(c, x0, y0, cw, ch);
  };
  if (dusk > 0.05) over('dusk', dusk);
  if (char > 0) over('char', char);
  if (flash > 0.02) over('white', flash * 1.7);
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

/** Warning triangle with a drawn "!" (no font dependency), on a dark rounded underlay. */
function hazard(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, mark = '#FFF8EE') {
  const tri = () => { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 1.08, y + r * 0.74); ctx.lineTo(x - r * 1.08, y + r * 0.74); ctx.closePath(); };
  ctx.lineJoin = 'round';
  tri(); ctx.strokeStyle = INK; ctx.lineWidth = 6.5; ctx.stroke();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  const bw = r * 0.22;
  ctx.fillStyle = mark;
  ctx.beginPath(); ctx.roundRect(x - bw / 2, y - r * 0.46, bw, r * 0.66, bw * 0.45); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y + r * 0.44, bw * 0.62, 0, TAU); ctx.fill();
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

// ---- rally marker --------------------------------------------------------------------------
export function drawRallyMarker(ctx: CanvasRenderingContext2D, g: Game) {
  let n = 0, windup = false;
  for (const t of g.troopers) {
    if (!t.alive) continue;
    if (t.state === 'rallied') n++;
    else if (t.state === 'windup') { n++; windup = true; }
  }
  if (n === 0 || g.status !== 'active') return;
  const need = Math.max(g.banzaiSize(), n);
  const cx = RALLY_X + 32, cy = GROUND_Y + 17;
  const pw = need * 18 + 32, ph = 19;
  const hot = windup && blink(7, 0.55);
  ctx.save();
  ctx.fillStyle = 'rgba(20,9,8,0.86)';
  ctx.beginPath(); ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, 4); ctx.fill();
  ctx.strokeStyle = hot ? DANGER : windup ? AMBER : 'rgba(255,128,96,0.7)'; ctx.lineWidth = hot ? 2.2 : 1.4; ctx.stroke();
  // pennant icon
  const fx = cx - pw / 2 + 9;
  ctx.strokeStyle = '#E9DCC8'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(fx - 2, cy + 6); ctx.lineTo(fx - 2, cy - 6); ctx.stroke();
  ctx.fillStyle = INSIGNIA; ctx.beginPath(); ctx.moveTo(fx - 1.4, cy - 6); ctx.lineTo(fx + 6, cy - 3.2); ctx.lineTo(fx - 1.4, cy - 0.4); ctx.closePath(); ctx.fill();
  // one chunky diamond pip per soldier needed for the charge
  for (let i = 0; i < need; i++) {
    const px = cx - pw / 2 + 26 + i * 18, filled = i < n;
    ctx.beginPath(); ctx.moveTo(px, cy - 6.6); ctx.lineTo(px + 6.6, cy); ctx.lineTo(px, cy + 6.6); ctx.lineTo(px - 6.6, cy); ctx.closePath();
    if (filled) {
      ctx.fillStyle = windup ? DANGER : COLORS.hostile; ctx.fill();
      ctx.strokeStyle = hot ? '#FFF2EC' : INK; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(px - 1.2, cy - 4, 2.4, 2.4);
    } else {
      ctx.strokeStyle = 'rgba(255,226,206,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  ctx.restore();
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

export function drawAircraft(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  for (const c of g.aircraft) {
    if (!c.alive || (c.kind === 'jet' && c.state === 'warning')) continue;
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
    const t = h.spin;
    ctx.save(); ctx.translate(mx + 8 + t * 7.5, my - 10 - t * 6 + t * t * 0.55); ctx.rotate(t * 2.4);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-R * 0.42, 0); ctx.lineTo(R * 0.42, 0); ctx.stroke();
    ctx.strokeStyle = '#3A2E26'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-R * 0.4, 0); ctx.lineTo(R * 0.4, 0); ctx.stroke();
    ctx.restore();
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
  if (gunship && h.hp < h.maxHp && !dying) {
    for (let i = 0; i < h.maxHp; i++) { ctx.fillStyle = i < h.hp ? COLORS.warning : 'rgba(0,0,0,0.45)'; ctx.fillRect(-8 + i * 9, -hh * 0.65, 7, 3.2); }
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
  if (t.hp < t.maxHp && !dying) for (let i = 0; i < t.maxHp; i++) { ctx.fillStyle = i < t.hp ? COLORS.warning : 'rgba(0,0,0,0.45)'; ctx.fillRect(-12 + i * 9, -hh * 0.62, 7, 3.2); }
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
    const k = 1 - clamp(t.stateTimer / UNITS.tankAimTime, 0, 1);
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

export function drawTroopers(ctx: CanvasRenderingContext2D, g: Game, a: number, dusk: number) {
  for (const t of g.troopers) { if (!t.alive) continue; drawTrooper(ctx, t, pos(t, a), g, dusk); }
}

const TROOPER_SCALE = 1.78;

export function drawTrooper(ctx: CanvasRenderingContext2D, t: Trooper, p: { x: number; y: number }, g: Game, dusk: number) {
  const air = t.state === 'parachute' || t.state === 'falling' || t.state === 'hardFall';
  const y = p.y + (air ? 0 : t.depth * 0.4);
  const S = TROOPER_SCALE;
  const banzai = t.chargeGroup !== null && (t.state === 'windup' || t.state === 'charging' || t.state === 'climbing');
  const charging = t.state === 'charging' || t.state === 'climbing';
  const live = g.status === 'active';
  if (t.state === 'parachute' && t.canopy > 0) drawCanopy(ctx, p.x, y - 15, t.canopy, 23, 14, t.swing, false, t.officer, t.commando);

  const outline = INK;
  const uniformMain = t.commando ? '#2B3139' : t.officer ? '#4B5730' : '#5A6A36';
  const uniformShade = t.commando ? '#191D23' : t.officer ? '#333C1F' : '#3C4723';
  const packColor = t.commando ? '#202329' : '#6A563C';
  const helmetMain = t.officer ? '#354022' : '#4E5F30';
  const rimHighlight = dusk > 0.45 ? 'rgba(255,196,125,0.7)' : 'rgba(245,240,210,0.6)';
  const feetY = y + UNITS.trooperH;

  if (!air) {
    // contact shadow anchors the figure on sand
    ctx.fillStyle = 'rgba(30,14,8,0.32)';
    ctx.beginPath(); ctx.ellipse(p.x + 1, feetY + 0.5, 8.5, 2.2, 0, 0, TAU); ctx.fill();
  }
  if (charging && live && !still()) {
    // red speed streaks behind a charging soldier
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const sy = y - 6 + i * 6, len = 12 + ((i * 7 + Math.floor(clock * 20)) % 3) * 4;
      ctx.beginPath(); ctx.moveTo(p.x + 11, sy); ctx.lineTo(p.x + 11 + len, sy);
      ctx.strokeStyle = 'rgba(18,8,6,0.4)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,74,52,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  ctx.save();
  if (air) { ctx.translate(p.x, y); ctx.scale(S, S); }
  else { ctx.translate(p.x, feetY); ctx.scale(S, S); ctx.translate(0, -UNITS.trooperH); }
  if (t.state === 'parachute') ctx.rotate(t.swing * 0.6);
  if (t.state === 'hardFall' || t.state === 'falling') ctx.rotate(Math.sin(t.phase * 14) * 0.5);
  const run = t.state === 'walking' || charging;
  const stunned = t.state === 'stunned';
  const lean = charging ? -0.4 : t.state === 'windup' ? 0.12 : 0;
  const stride = run ? Math.sin(t.phase * (t.state === 'walking' ? 13 : 19)) : 0;
  if (stunned) ctx.rotate(Math.PI / 2 * 0.9);
  ctx.rotate(lean);

  // Chunky legs + boots with dark outline
  const flail = t.state === 'hardFall' ? Math.sin(t.phase * 30) * 0.9 : 0;
  const lx1 = -stride * 3.6 + flail * 3, lx2 = stride * 3.6 - flail * 3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(lx2, 8.2); ctx.stroke();
  ctx.strokeStyle = uniformShade; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-0.8, 1.8); ctx.lineTo(lx1, 8.2); ctx.moveTo(0.8, 1.8); ctx.lineTo(lx2, 8.2); ctx.stroke();
  ctx.fillStyle = '#1A1411';
  ctx.beginPath(); ctx.ellipse(lx1 - 0.8, 8.8, 2.4, 1.4, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(lx2 - 0.8, 8.8, 2.4, 1.4, 0, 0, TAU); ctx.fill();

  // Backpack / commando satchel (behind the shoulder; troopers face left)
  ctx.fillStyle = packColor; ctx.strokeStyle = outline; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.roundRect(1.8, -5.2, 3.8, 6.4, 1.2); ctx.fill(); ctx.stroke();
  if (t.commando) {
    const on = blink(3.2, 0.5, t.id * 0.13);
    ctx.fillStyle = on ? '#FFE2E6' : DANGER; ctx.beginPath(); ctx.arc(3.7, -2.2, 1.1, 0, TAU); ctx.fill();
    if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(getPuff('rgba(255,50,70,0.9)'), -2.3, -8.2, 12, 12); ctx.restore(); }
  }

  // Shaded chunky torso + belt
  ctx.fillStyle = uniformMain; ctx.strokeStyle = outline; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.roundRect(-3.1, -5.6, 6.2, 8.2, 1.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = uniformShade; ctx.fillRect(0.5, -5.0, 2.1, 7.0);
  if (t.commando) { ctx.fillStyle = '#3C434D'; ctx.fillRect(-2.6, -4.2, 1.6, 1.4); ctx.fillRect(-1.2, -1.6, 1.8, 1.3); }
  ctx.fillStyle = '#241B15'; ctx.fillRect(-3.0, 0.4, 6.0, 1.5);
  ctx.fillStyle = t.officer ? '#FFD24D' : '#8C7A56'; ctx.fillRect(-1.2, 0.4, 1.8, 1.5);
  if (t.officer) {
    ctx.fillStyle = '#B83232'; ctx.fillRect(-2.6, -5.2, 5.2, 1.5);
    ctx.fillStyle = '#FFD24D'; ctx.fillRect(-2.4, -4.4, 1.6, 1.1);
  }

  // Arms + chunky rifle (or C4 charge on the ledge)
  const arm = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.strokeStyle = outline; ctx.lineWidth = 3.3; ctx.stroke();
    ctx.strokeStyle = uniformMain; ctx.lineWidth = 1.8; ctx.stroke();
  };
  if (air && t.state !== 'hardFall') {
    arm(-2, -4.2, -4.8, -9.6); arm(2, -4.2, 4.8, -9.6);
  } else if (t.state === 'hardFall') {
    arm(-2, -4, -6.2, -6 + flail * 4); arm(2, -4, 6.2, -6 - flail * 4);
  } else {
    if (t.commando && t.state === 'ledge') {
      ctx.fillStyle = '#3B2820'; ctx.strokeStyle = outline; ctx.lineWidth = 1;
      ctx.fillRect(-8.2, -3.8, 5.2, 4.2); ctx.strokeRect(-8.2, -3.8, 5.2, 4.2);
      if (blink(4.2, 0.5)) { ctx.fillStyle = COLORS.critical; ctx.beginPath(); ctx.arc(-5.6, -1.7, 1.7, 0, TAU); ctx.fill(); }
      arm(-0.5, -3.4, -5.2, -2.2);
    } else {
      // rifle: raised forward-up when charging, shaken overhead in the windup
      const raise = t.state === 'windup' ? (still() ? -3 : Math.sin(clock * 16 + t.id) * 1.8 - 3.6) : 0;
      const sx = 1.2, sy = -0.8 + raise * 0.5;
      const mx = charging ? -3.2 : -3.6, my = charging ? -5.2 : -2.4 + raise * 0.9;
      const tx = charging ? -8.6 : -10.0, ty = charging ? -10.8 : -4.3 + raise * 1.5;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty);
      ctx.strokeStyle = outline; ctx.lineWidth = 3.3; ctx.stroke();
      ctx.strokeStyle = '#6B462B'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(sx - 0.2, sy - 0.1); ctx.lineTo(mx, my); ctx.stroke();
      ctx.strokeStyle = '#4B525A'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx, ty); ctx.stroke();
      if (banzai) {
        // fixed bayonet glint
        const dx = tx - mx, dy = ty - my, d = Math.hypot(dx, dy) || 1;
        ctx.strokeStyle = '#F4F2EA'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + dx / d * 3.2, ty + dy / d * 3.2); ctx.stroke();
      }
      arm(-0.5, -3.4, charging ? -4.4 : -5.2, charging ? -6.4 : -2.2 + raise);
    }
  }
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
    ctx.fillStyle = helmetMain; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, -8.2, 3.9, Math.PI * 0.96, Math.PI * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = helmetMain; ctx.fillRect(-4.3, -8.7, 8.6, 1.3);
    ctx.fillStyle = INSIGNIA; ctx.fillRect(-3.7, -9.9, 7.4, 1.15);
    ctx.strokeStyle = rimHighlight; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(-0.4, -8.6, 2.8, Math.PI * 1.12, Math.PI * 1.6); ctx.stroke();
  }
  if (banzai) {
    // banzai headband tails streaming back
    const wv = still() ? 0 : Math.sin(clock * 22 + t.id) * 0.9;
    ctx.strokeStyle = '#E8241A'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(3.2, -9.2); ctx.quadraticCurveTo(5.6, -9.8 + wv, 8.2, -9 - wv); ctx.moveTo(3.2, -8.8); ctx.quadraticCurveTo(5.4, -7.6 - wv, 7.6, -7.2 + wv); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.restore();

  const headY = air ? y - 12 * S : feetY - 21 * S;
  if (t.officer && !air && !stunned) {
    // bright gold officer chevron above head
    const cy = headY - 6 + (still() ? 0 : Math.sin(clock * 8 + t.id) * 1.2);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - 5, cy + 2.4); ctx.lineTo(p.x, cy - 2.4); ctx.lineTo(p.x + 5, cy + 2.4);
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = '#FFD24D'; ctx.lineWidth = 2.1; ctx.stroke();
    ctx.lineCap = 'butt';
  }
  if (stunned) { ctx.fillStyle = COLORS.warning; for (let i = 0; i < 3; i++) { const ang = clock * 6 + i * TAU / 3; ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * 8, y - 10 + Math.sin(ang) * 2.5, 1.5, 0, TAU); ctx.fill(); } }
}

// ---- air mines -----------------------------------------------------------------------------
export function drawMines(ctx: CanvasRenderingContext2D, g: Game, a: number) {
  for (const m of g.mines) {
    if (!m.alive) continue;
    const p = pos(m, a);
    const swing = Math.sin(clock * 2.1 + m.id) * 0.14;
    const pk = 0.5 + 0.5 * Math.sin(m.pulse * 14);

    // blast-radius ring: dashed, slow-rotating, with a ripple contracting toward the mine
    const R = UNITS.airMineRadius;
    ctx.save();
    ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, TAU);
    ctx.setLineDash([10, 9]); ctx.lineDashOffset = still() ? 0 : -clock * 14;
    ctx.strokeStyle = 'rgba(20,6,10,0.18)'; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.strokeStyle = `rgba(255,61,110,${0.24 + 0.14 * pk})`; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.setLineDash([]);
    if (!still()) {
      const q = (clock * 0.7 + m.id * 0.31) % 1;
      ctx.strokeStyle = `rgba(255,96,120,${0.2 * (1 - q)})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(p.x, p.y, R * (1 - q * 0.82), 0, TAU); ctx.stroke();
    }
    ctx.restore();

    // dark charcoal parachute with crimson gore
    ctx.save(); ctx.translate(p.x, p.y - 9); ctx.rotate(swing);
    const r = 20, hh = 12, lines = 17;
    ctx.strokeStyle = 'rgba(26,20,20,0.85)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-r * 0.9, -lines); ctx.lineTo(0, 0); ctx.lineTo(r * 0.9, -lines); ctx.moveTo(-r * 0.35, -lines - hh * 0.15); ctx.lineTo(0, 0); ctx.lineTo(r * 0.35, -lines - hh * 0.15); ctx.stroke();
    ctx.translate(0, -lines);
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.bezierCurveTo(-r, -hh * 1.3, r, -hh * 1.3, r, 0); ctx.closePath();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#2B282C'; ctx.fill();
    ctx.fillStyle = '#B8263A'; ctx.beginPath(); ctx.moveTo(-r * 0.28, 0); ctx.bezierCurveTo(-r * 0.28, -hh * 1.15, r * 0.28, -hh * 1.15, r * 0.28, 0); ctx.closePath(); ctx.fill();
    ctx.restore();

    // spiked black mine body + pulsing crimson LED
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(swing * 0.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const ang = i * (TAU / 8); ctx.moveTo(Math.cos(ang) * 7, Math.sin(ang) * 7); ctx.lineTo(Math.cos(ang) * 13, Math.sin(ang) * 13); }
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.stroke();
    ctx.strokeStyle = '#4A4450'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#242228'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(-1.5, -1.5, 6, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    const gs = 16 + pk * 10;
    ctx.drawImage(getPuff('rgba(255,50,80,0.95)'), -gs / 2, -gs / 2, gs, gs);
    ctx.fillStyle = `rgba(255,${Math.round(120 + 120 * pk)},${Math.round(140 + 100 * pk)},1)`;
    ctx.beginPath(); ctx.arc(0, 0, 2.6 + pk * 1.4, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }
}

// ---- threat telegraphs (top of the world stack) ----------------------------------------------
const PIT = { x: PIVOT.x - 4, y: PIVOT.y + 2 } as const;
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

/** Hostile round in flight: dashed incoming line (or predicted arc) ending on the pit. */
function drawIncoming(ctx: CanvasRenderingContext2D, pr: EnemyProjectile) {
  ctx.save();
  ctx.setLineDash(pr.kind === 'tankShell' ? [4, 6] : [10, 7]);
  ctx.lineDashOffset = still() ? 0 : -clock * 110;
  ctx.beginPath();
  let ex = PIT.x, ey = PIT.y;
  if (pr.kind === 'tankShell') {
    // predicted lob (mirrors the sim's 70 px/s² shell gravity)
    let x = pr.x, y = pr.y, vx = pr.vx, vy = pr.vy;
    ctx.moveTo(x, y);
    for (let i = 0; i < 60; i++) {
      vy += 70 * 0.03; x += vx * 0.03; y += vy * 0.03; ctx.lineTo(x, y);
      if ((x - BUNKER.x) ** 2 + (y - BUNKER.y) ** 2 < (BUNKER_RADIUS - 8) ** 2 || y >= groundAt(x)) break;
    }
    ex = x; ey = y;
  } else {
    const d = Math.hypot(PIT.x - pr.x, PIT.y - pr.y) || 1;
    ctx.moveTo(pr.x + (PIT.x - pr.x) / d * 16, pr.y + (PIT.y - pr.y) / d * 16); ctx.lineTo(PIT.x, PIT.y);
  }
  inked(ctx, pr.kind === 'tankShell' ? '#FF7A3C' : DANGER, 2, 3.2);
  ctx.setLineDash([]);
  if (pr.kind === 'tankShell') {
    // impact cross at the predicted hit
    const c = 5;
    ctx.beginPath(); ctx.moveTo(ex - c, ey - c); ctx.lineTo(ex + c, ey + c); ctx.moveTo(ex + c, ey - c); ctx.lineTo(ex - c, ey + c);
    inked(ctx, DANGER, 2, 3);
  }
  ctx.restore();
}

/** Aiming tank: barrel-to-pit sightline whose dashes close up as the shot charges. */
function drawTankSight(ctx: CanvasRenderingContext2D, t: Tank) {
  const k = 1 - clamp(t.stateTimer / UNITS.tankAimTime, 0, 1);
  const bx = t.x + t.recoil * 2.5 + UNITS.tankBarrelOffset.x, by = t.y + UNITS.tankBarrelOffset.y;
  const len = UNITS.tankBarrelLen - t.recoil * 6;
  const tx = bx + Math.cos(t.barrel) * (len + 6), ty = by + Math.sin(t.barrel) * (len + 6);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(PIT.x, PIT.y);
  ctx.setLineDash([8, lerp(16, 3, k)]); ctx.lineDashOffset = still() ? 0 : -clock * (50 + 140 * k);
  inked(ctx, k < 0.55 ? AMBER : DANGER, 1.6 + 1.4 * k, 3);
  ctx.setLineDash([]);
  if (k > 0.35) {
    ctx.beginPath(); ctx.arc(PIT.x, PIT.y, lerp(30, 14, k), 0, TAU);
    inked(ctx, k < 0.55 ? AMBER : DANGER, 1.8, 3);
  }
  ctx.restore();
}

/** Commando drop zone: pulsing ground marker on the knoll + drop line from the carrier. */
function drawDropZone(ctx: CanvasRenderingContext2D, x: number, carrier: Aircraft | null) {
  const y = groundAt(x) + 1, pk = pulse(7);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (carrier && carrier.x - x < 360 && carrier.x > x - 10) {
    const k = clamp(1 - (carrier.x - x) / 360, 0, 1);
    ctx.beginPath(); ctx.moveTo(carrier.x, carrier.y + 20); ctx.lineTo(x, y - 30);
    ctx.setLineDash([6, 7]); ctx.lineDashOffset = still() ? 0 : -clock * 60;
    ctx.globalAlpha = 0.35 + 0.6 * k; inked(ctx, DANGER, 1.6, 2.6);
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = `rgba(255,61,110,${0.16 + 0.12 * pk})`;
  ctx.beginPath(); ctx.ellipse(x, y, 26, 8, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y, 25 + pk * 4, 7.6 + pk * 1.2, 0, 0, TAU); inked(ctx, DANGER, 2.2, 3);
  ctx.beginPath(); ctx.ellipse(x, y, 11, 3.4, 0, 0, TAU); inked(ctx, DANGER, 1.6, 2.6);
  ctx.beginPath(); ctx.moveTo(x - 36, y); ctx.lineTo(x - 28, y); ctx.moveTo(x + 28, y); ctx.lineTo(x + 36, y); inked(ctx, DANGER, 2, 3);
  const bob = still() ? 0 : Math.sin(clock * 6) * 3;
  for (let i = 0; i < 2; i++) { chevron(ctx, x, y - 22 - i * 10 + bob, 9, Math.PI / 2); inked(ctx, i === 0 ? DANGER : AMBER, 2.6, 3); }
  ctx.restore();
}

/** Commando planting a charge on the ridge: fuse ring + flashing hazard glyph. */
function drawLedgeDanger(ctx: CanvasRenderingContext2D, t: Trooper) {
  const k = 1 - clamp(t.stateTimer / UNITS.commandoLedgeTime, 0, 1);
  const on = blink(5 + 10 * k, 0.55);
  const cy = t.y - 6;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(t.x, cy, 22, 0, TAU); ctx.strokeStyle = UNDERLAY; ctx.lineWidth = 6; ctx.stroke();
  ctx.beginPath(); ctx.arc(t.x, cy, 22, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k));
  ctx.strokeStyle = on ? '#FFF2F4' : DANGER; ctx.lineWidth = 3; ctx.stroke();
  hazard(ctx, t.x, cy - 46, 13 + k * 3, on ? DANGER : AMBER, on ? '#FFF8EE' : '#1B110A');
  ctx.restore();
}

/** Banzai wind-up: marching chevrons pointing at the ridge + hazard glyph over the group. */
function drawBanzaiWindup(ctx: CanvasRenderingContext2D, ms: Trooper[]) {
  let cx = 0; for (const t of ms) cx += t.x; cx /= ms.length;
  const y = GROUND_Y - 62;
  const step = still() ? 0 : Math.floor(clock * 9) % 3;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const lit = (2 - i) === step;
    chevron(ctx, cx - 34 - i * 15, y, 13, Math.PI);
    inked(ctx, lit ? '#FFF2F4' : DANGER, 3.4, 3.4);
  }
  const on = blink(7, 0.55);
  hazard(ctx, cx + 4, y - 4, 14, on ? DANGER : AMBER, on ? '#FFF8EE' : '#1B110A');
  ctx.restore();
}

/** Committed charge: red chevron arrow along the ground from the lead runner to the pit. */
function drawChargeArrow(ctx: CanvasRenderingContext2D, chargers: Trooper[]) {
  let lead = chargers[0]!;
  for (const t of chargers) if (t.x < lead.x) lead = t;
  const x0 = lead.x - 20, x1 = BUNKER.x + 58;
  if (x0 <= x1) return;
  const gap = 24, off = still() ? 0 : (clock * 80) % gap;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let x = x0 - off; x > x1; x -= gap) {
    const yy = groundAt(x) - 6, ang = Math.atan2(groundAt(x - 6) - groundAt(x + 6), -12);
    ctx.globalAlpha = 0.45 + 0.55 * clamp(1 - (x - x1) / 260, 0, 1);
    chevron(ctx, x, yy, 9, ang); inked(ctx, DANGER, 2.8, 3);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Flashing hazard over the gun pit whenever anything is about to hit it. */
function drawPitHazard(ctx: CanvasRenderingContext2D, threat: number, ring: boolean) {
  const on = blink(2.5 + threat * 6, 0.6);
  const severe = threat >= 0.5;
  ctx.save();
  if (ring) {
    ctx.beginPath(); ctx.ellipse(BUNKER.x + 2, BUNKER.y - 6, 70, 40, 0, 0, TAU);
    ctx.setLineDash([12, 8]); ctx.lineDashOffset = still() ? 0 : clock * 26;
    ctx.globalAlpha = 0.4 + 0.5 * threat; inked(ctx, severe ? DANGER : AMBER, 2, 3.4);
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  const fill = severe ? (on ? DANGER : '#FFF2F4') : (on ? AMBER : '#FFF2DC');
  const mark = severe ? (on ? '#FFF8EE' : DANGER) : '#1B110A';
  hazard(ctx, PIVOT.x - 12, PIVOT.y - 80, 16 + threat * 5, fill, mark);
  ctx.restore();
}

export function drawWarnings(ctx: CanvasRenderingContext2D, g: Game) {
  if (g.status === 'lost') return;
  const active = g.status === 'active';
  let threat = 0, ring = true;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // banzai: wind-up chevrons, committed charge arrows
  for (const b of g.banzai) {
    if (b.resolved || !active) continue;
    const ms: Trooper[] = [];
    for (const id of b.members) { const t = g.troopers.find(o => o.id === id && o.alive); if (t) ms.push(t); }
    if (ms.length === 0) continue;
    if (!b.committed) { drawBanzaiWindup(ctx, ms); threat = Math.max(threat, 0.3); }
    else {
      const chargers = ms.filter(t => t.state === 'charging' || t.state === 'climbing');
      if (chargers.length) { drawChargeArrow(ctx, chargers); threat = Math.max(threat, 0.55); }
    }
  }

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
    } else if (t.state === 'ledge' && active) { drawLedgeDanger(ctx, t); threat = Math.max(threat, 0.8); }
  }
  if (dz !== null && active) drawDropZone(ctx, dz, carrier);

  // tanks laying their guns on the pit
  for (const t of g.tanks) {
    if (!t.alive || t.state !== 'aiming' || !active) continue;
    drawTankSight(ctx, t); ring = false;
    threat = Math.max(threat, 0.3 + 0.5 * (1 - clamp(t.stateTimer / UNITS.tankAimTime, 0, 1)));
  }

  // jets: edge glyph while off-screen, seeker sweep, then the lock
  for (const c of g.aircraft) {
    if (c.kind !== 'jet' || !c.alive) continue;
    if (c.state === 'warning') { if (active) drawJetInbound(ctx, c); continue; }
    if (c.state !== 'flying' || !active || c.fired) continue;
    if (c.lockStarted) { const k = 1 - clamp(c.lock / 0.38, 0, 1); drawJetLock(ctx, c, k); ring = false; threat = Math.max(threat, 0.75 + 0.25 * k); }
    else if (c.x < W + 30) drawJetSeek(ctx, c);
  }

  // rounds in the air: every one raises the pit alarm, the nearest few get incoming lines
  const inbound: Array<{ pr: EnemyProjectile; d: number }> = [];
  for (const pr of g.enemyProjectiles) {
    // Ranging / suppressive rounds are aimed at the slope and never hit the pit: no alarm for them.
    if (!pr.alive || g.isSuppressive(pr)) continue;
    const d = Math.hypot(PIT.x - pr.x, PIT.y - pr.y);
    inbound.push({ pr, d });
    threat = Math.max(threat, 0.6 + 0.4 * clamp(1 - d / 600, 0, 1));
  }
  inbound.sort((p, q) => p.d - q.d);
  for (let i = 0; i < Math.min(MAX_INCOMING_LINES, inbound.length); i++) drawIncoming(ctx, inbound[i]!.pr);

  if (threat > 0) drawPitHazard(ctx, threat, ring);
  ctx.restore();
}
