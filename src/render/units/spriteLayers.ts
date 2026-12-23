// Sprite layer baking: each airframe or hull is composited once into outlined, rimmed, graded and flash layers.
import { TAU, duskFilter, puffCache } from '../common.js';
import { paintMarkings } from './markings.js';
import { type UnitName, baseUnit } from './unitNames.js';
import { HAIRLINE, HAIR_DAY, HAIR_DUSK, HOSTILE_RIM, INK } from './palette.js';
import { buildWreckBody } from './wreckArt.js';

// Each airframe or hull is composited once into offscreen layers, kept in the shared puffCache so a
// context restore rebuilds them. Painted sprites (heli, transport, jet, tank) and procedural airframes
// (gunship, tank variants) share the pipeline, so every silhouette gets the same outline and rim.
/**
 * 'wreck' / 'wrim' / 'wbody': a shot-down airframe (ember rim, burnt body).
 * 'lost' / 'lostDusk' / 'rimLost': once the position is lost (a pale cream rim that holds on the red defeat sky).
 */
export type Layer = 'base' | 'body' | 'dusk' | 'rim' | 'rimDusk' | 'ring' | 'tint' | 'shadow' | 'haze' | 'hazeDusk'
  | 'wreck' | 'wrim' | 'wbody' | 'lost' | 'lostDusk' | 'rimLost';
/** Any image source with its logical draw size (painted sprites or procedural canvases). */
export interface Src { img: CanvasImageSource; w: number; h: number; }
export const SS = 2, PAD = 4;
const BODY_FILTER = 'contrast(1.12) saturate(1.08) brightness(0.93)';
/** Wreck rim: a dim burnt-ember edge (never the live hostile red), lower contrast than any live airframe. */
const WRECK_RIM = '#6A3017';
/** Defeat rim: pale cream, so hostiles hold their outline against the red/maroon defeat sky. */
export const LOST_RIM = '#E8B48C';
/**
 * Per-airframe paint variation (baked, never a per-draw filter): 0 = as painted,
 * 1 = sun-bleached and warmer, 2 = darker and more olive. Two ships of one type never look stamped.
 */
const TINT_FILTER = ['', 'sepia(0.3) saturate(1.12) brightness(1.09)', 'brightness(0.82) saturate(0.88) hue-rotate(-12deg)'] as const;

export function layerCanvas(s: Src): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = Math.ceil((s.w + PAD * 2) * SS); c.height = Math.ceil((s.h + PAD * 2) * SS);
  const x = c.getContext('2d');
  x?.setTransform(SS, 0, 0, SS, (s.w / 2 + PAD) * SS, (s.h / 2 + PAD) * SS);
  return [c, x];
}

/** Reused working canvases for silhouettes and outline passes, so baking creates no throwaway canvases. */
const scratch: HTMLCanvasElement[] = [];
function scratchCanvas(slot: number, s: Src) {
  const c = scratch[slot] ??= document.createElement('canvas');
  // (assigning the size also clears the canvas and resets its context state)
  c.width = Math.ceil((s.w + PAD * 2) * SS); c.height = Math.ceil((s.h + PAD * 2) * SS);
  return c;
}

/** The source drawn flat in one colour into `into` (layer sized). */
function silhouette(s: Src, color: string, into: HTMLCanvasElement) {
  const x = into.getContext('2d');
  if (x) {
    x.setTransform(SS, 0, 0, SS, (s.w / 2 + PAD) * SS, (s.h / 2 + PAD) * SS);
    x.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-in';
    x.fillStyle = color; x.fillRect(0, 0, into.width, into.height);
  }
  return into;
}

/** Stamps `img` sixteen times around a circle of radius `r` (logical px), dropped by `drop`. */
function stampRing(to: CanvasRenderingContext2D, img: HTMLCanvasElement, r: number, drop = 0) {
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; to.drawImage(img, Math.cos(a) * r * SS, (Math.sin(a) * r + drop) * SS); }
}

/**
 * Outline stack. With `hair` 0: a rim of radius `rimR` biased downward, then a crisp ink outline. Hostile
 * (`hair` > 0): a thin pale outer hairline at that opacity, the rim all the way round (heavier underneath,
 * lit from the burning desert below), then the ink outline.
 */
export function buildRim(s: Src, rimColor: string, hair = 0, rimR = 2.1, bias = 1.1) {
  const [c, x] = layerCanvas(s);
  if (!x) return c;
  const rim = silhouette(s, rimColor, scratchCanvas(0, s)), ink = silhouette(s, INK, scratchCanvas(1, s));
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (hair > 0) {
    const halo = scratchCanvas(2, s), hx = halo.getContext('2d');
    if (hx) stampRing(hx, silhouette(s, HAIRLINE, scratchCanvas(3, s)), 3.4, 0.2);
    x.globalAlpha = hair; x.drawImage(halo, 0, 0); x.globalAlpha = 1;
    stampRing(x, rim, 2.6, 0.6);
  } else stampRing(x, rim, rimR, bias);
  stampRing(x, ink, 1.3);
  return c;
}

/** Bright outline ring hugging the outside of the ink outline (the body itself stays visible). */
function buildFlashRing(s: Src) {
  const [c, x] = layerCanvas(s);
  if (!x) return c;
  const white = silhouette(s, '#FFFFFF', scratchCanvas(0, s));
  x.setTransform(1, 0, 0, 1, 0, 0);
  stampRing(x, white, 3.3);
  x.globalCompositeOperation = 'destination-out';
  stampRing(x, white, 1.3);
  x.drawImage(white, 0, 0);
  return c;
}

/** The painted body with its livery grade and markings. */
function buildBody(name: UnitName, s: Src, tint: number) {
  const [c, x] = layerCanvas(s);
  if (x) {
    x.filter = tint ? `${BODY_FILTER} ${TINT_FILTER[tint] ?? ''}` : BODY_FILTER;
    x.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
    x.filter = 'none'; x.globalCompositeOperation = 'source-atop';
    paintMarkings(x, baseUnit(name), s.w, s.h);
  }
  return c;
}

/** A rim stack with a body over it, the body optionally dusk-graded. */
export function composeLayers(s: Src, rim: HTMLCanvasElement | null, body: HTMLCanvasElement | null, dusk: boolean) {
  const [c, x] = layerCanvas(s);
  if (x) {
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (rim) x.drawImage(rim, 0, 0);
    if (body) {
      if (dusk) x.filter = duskFilter(1);
      x.drawImage(body, 0, 0);
      x.filter = 'none';
    }
  }
  return c;
}

/**
 * Hit-flash body: mostly white with a trace of the body's own shading. Added on top of the body it drives
 * the silhouette to white-hot, while panel lines stay light grey and the ink outline stays dark.
 */
function buildFlashTint(s: Src, body: HTMLCanvasElement | null) {
  const [c, x] = layerCanvas(s);
  if (x && body) {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(body, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(255,252,244,0.74)'; x.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

function buildLayer(name: UnitName, s: Src, layer: Layer, tint: number): HTMLCanvasElement {
  // The rim stack is built once per unit and shared by every paint tint, so a new tint costs two draws.
  const composite = (rim: Layer, body: Layer, dusk = false) => composeLayers(s, unitLayer(name, s, rim), unitLayer(name, s, body, tint), dusk);
  switch (layer) {
    case 'base': return composite('rim', 'body');
    // Hostiles keep the same red-orange rim at dusk: only the pale hairline strengthens and the body is graded.
    case 'dusk': return composite('rimDusk', 'body', true);
    case 'lost': return composite('rimLost', 'body');
    case 'lostDusk': return composite('rimLost', 'body', true);
    case 'wreck': return composite('wrim', 'wbody');
    case 'rim': return buildRim(s, HOSTILE_RIM, HAIR_DAY);
    case 'rimDusk': return buildRim(s, HOSTILE_RIM, HAIR_DUSK);
    case 'wrim': return buildRim(s, WRECK_RIM, 0, 1.9, 0.4);
    case 'rimLost': return buildRim(s, LOST_RIM, 0, 2.5, 0.5);
    case 'body': return buildBody(name, s, tint);
    case 'wbody': return buildWreckBody(name, s);
    case 'ring': return buildFlashRing(s);
    case 'tint': return buildFlashTint(s, unitLayer(name, s, 'body'));
    case 'shadow': return silhouette(s, '#0B0406', layerCanvas(s)[0]);
    // far-lane haze: the body's silhouette in the air colour, laid thinly over the body (the rim stays crisp)
    case 'haze': return silhouette(s, '#D9C8A8', layerCanvas(s)[0]);
    case 'hazeDusk': return silhouette(s, '#B9909A', layerCanvas(s)[0]);
  }
}

const TINTED: ReadonlySet<Layer> = new Set<Layer>(['base', 'dusk', 'body', 'lost', 'lostDusk']);
/** puffCache keys, built once per (unit, layer, tint) so a cache hit allocates nothing. */
const layerKeys = new Map<UnitName, Map<Layer, string[]>>();
function layerKey(name: UnitName, layer: Layer, tint: number) {
  let byLayer = layerKeys.get(name);
  if (!byLayer) layerKeys.set(name, byLayer = new Map());
  let byTint = byLayer.get(layer);
  if (!byTint) byLayer.set(layer, byTint = []);
  return byTint[tint] ??= `unit:${name}:${layer}:${tint}`;
}

/** A unit's cached layer, baked on first use. */
export function unitLayer(name: UnitName, s: Src, layer: Layer, tint = 0): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const tk = TINTED.has(layer) ? tint : 0;
  const key = layerKey(name, layer, tk);
  let c = puffCache.get(key);
  if (!c) puffCache.set(key, c = buildLayer(name, s, layer, tk));
  return c;
}

/** Paints a procedural airframe or hull (at 3x) into a new canvas. */
export function paintSrc(w: number, h: number, paint: (x: CanvasRenderingContext2D) => void): Src & { img: HTMLCanvasElement } {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * 3); c.height = Math.ceil(h * 3);
  const x = c.getContext('2d');
  if (x) { x.setTransform(3, 0, 0, 3, w * 1.5, h * 1.5); x.lineJoin = 'round'; x.lineCap = 'round'; paint(x); }
  return { img: c, w, h };
}

const srcCache = new Map<string, { src: Src; key: string }>();
/** The painted source cached under `name`, if it is still alive (a context restore drops it). */
export function cachedSrc(name: string): Src | null {
  const hit = srcCache.get(name);
  return hit && puffCache.get(hit.key) === hit.src.img ? hit.src : null;
}
/** A procedural source painted once and cached for the layer pipeline. */
export function procSrc(name: string, w: number, h: number, paint: (x: CanvasRenderingContext2D) => void): Src | null {
  if (typeof document === 'undefined') return null;
  const hit = cachedSrc(name);
  if (hit) return hit;
  const src = paintSrc(w, h, paint), key = `src:${name}`;
  puffCache.set(key, src.img);
  srcCache.set(name, { src, key });
  return src;
}
