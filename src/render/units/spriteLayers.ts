// Sprite layer baking: each airframe or hull is composited once into outlined, rimmed, graded and flash layers.
import { TAU, duskFilter, puffCache } from '../common.js';
import { paintMarkings } from './markings.js';
import { HAIRLINE, HAIR_DAY, HAIR_DUSK, HOSTILE_RIM, INK } from './palette.js';
import { buildWreckBody } from './wreckArt.js';

// Each airframe or hull is pre-composited once into offscreen layers (stored in the shared
// puffCache so a context restore rebuilds them): the base (ink outline + coloured under-rim +
// body with painted insignia), a dusk variant (pale rim + dusk-graded body), the wreck a shot-down
// airframe turns into (torn silhouette, dim ember rim, burnt body), a cream-rimmed defeat variant,
// and the hit flash pair: a bright outer outline ring and a tinted body that is added on top.
// Painted sprites (heli, transport, jet, tank) and procedural airframes (gunship, relief jet,
// tank variants) share the pipeline, so every silhouette gets the same outline and rim.
export type BaseUnit = 'heli' | 'gunship' | 'transport' | 'jet' | `fjet${number}` | 'tank' | 'tank1' | 'tank2';
/** `w:<unit>` is the torn, burnt-out copy of a unit that a shot-down airframe turns into (see wreckSrc). */
export type UnitName = BaseUnit | `w:${BaseUnit}`;
export type Livery = 'hostile' | 'friendly';
/**
 * 'wreck' / 'wrim' / 'wbody': a shot-down airframe (neutral ember rim, body ~50% darker with ember speckles and soot).
 * 'lost' / 'lostDusk' / 'rimLost': hostiles once the position is lost (a pale cream rim that holds on the red defeat sky).
 */
export type Layer = 'base' | 'body' | 'dusk' | 'rim' | 'rimDusk' | 'ring' | 'tint' | 'shadow' | 'haze' | 'hazeDusk'
  | 'wreck' | 'wrim' | 'wbody' | 'lost' | 'lostDusk' | 'rimLost';
export const baseUnit = (n: UnitName): BaseUnit => (n.startsWith('w:') ? n.slice(2) : n) as BaseUnit;
/** Any image source with its logical draw size (painted sprites or procedural canvases). */
export interface Src { img: CanvasImageSource; w: number; h: number; }
export const SS = 2, PAD = 4;
const LIVERY_FILTER: Record<Livery, string> = {
  hostile: 'contrast(1.12) saturate(1.08) brightness(0.93)',
  friendly: 'contrast(1.06) saturate(1.05)'
};

export function layerCanvas(s: Src): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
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

/**
 * Outline stack. Friendly: a cyan rim biased downward, then a crisp ink outline. Hostile (`hair`
 * > 0): a thin pale outer hairline at `hair` opacity, a red-orange rim that runs all the way
 * round (heavier underneath, lit from the burning desert below), then the ink outline.
 */
function buildRim(s: Src, rimColor: string, hair = 0, rimR = 2.1, bias = 1.1) {
  const [c, x] = layerCanvas(s);
  if (!x) return c;
  const rim = silhouette(s, rimColor), ink = silhouette(s, INK);
  x.setTransform(1, 0, 0, 1, 0, 0);
  const ring = (img: HTMLCanvasElement, r: number, b: number, to = x) => {
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; to.drawImage(img, Math.cos(a) * r * SS, (Math.sin(a) * r + b) * SS); }
  };
  if (hair > 0) {
    const [hc, hx] = layerCanvas(s);
    if (hx) { hx.setTransform(1, 0, 0, 1, 0, 0); ring(silhouette(s, HAIRLINE), 3.4, 0.2, hx); }
    x.globalAlpha = hair; x.drawImage(hc, 0, 0); x.globalAlpha = 1;
    ring(rim, 2.6, 0.6);
  } else ring(rim, rimR, bias);
  ring(ink, 1.3, 0);
  return c;
}

/** Wreck rim: a dim burnt-ember edge (never the live hostile red), lower contrast than any live airframe. */
const WRECK_RIM = '#6A3017';
/** Defeat rim: pale cream, so hostiles hold their outline against the red/maroon defeat sky. */
export const LOST_RIM = '#E8B48C';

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

/**
 * Per-airframe paint variation (pre-baked once per unit, never a per-draw filter): 0 = as painted,
 * 1 = sun-bleached and warmer, 2 = darker and more olive. Two ships of one type never look stamped.
 */
const TINT_FILTER = ['', 'sepia(0.3) saturate(1.12) brightness(1.09)', 'brightness(0.82) saturate(0.88) hue-rotate(-12deg)'] as const;
export function unitLayer(name: UnitName, s: Src, livery: Livery, layer: Layer, tint = 0): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const tk = layer === 'base' || layer === 'dusk' || layer === 'body' || layer === 'lost' || layer === 'lostDusk' ? tint : 0;
  const key = `unit:${name}:${livery}:${layer}${tk ? `:t${tk}` : ''}`;
  const hit = puffCache.get(key);
  if (hit) return hit;
  let c: HTMLCanvasElement;
  if (layer === 'base' || layer === 'dusk' || layer === 'wreck' || layer === 'lost' || layer === 'lostDusk') {
    // Outline + rim + body (the rim stack is built once per unit and shared by every paint tint, so a
    // new tint costs two draws). Hostiles keep the same red-orange rim at dusk (only the pale outer
    // hairline strengthens and the body is graded); friendlies lift their cyan rim. A wreck wears the
    // dim ember rim over its burnt body; a hostile in the defeat frame a pale cream rim.
    const wreck = layer === 'wreck', lost = layer === 'lost' || layer === 'lostDusk';
    const body = unitLayer(name, s, livery, wreck ? 'wbody' : 'body', tk);
    const rim = unitLayer(name, s, livery, wreck ? 'wrim' : lost ? 'rimLost' : layer === 'base' ? 'rim' : 'rimDusk');
    const [cc, x] = layerCanvas(s); c = cc;
    if (x) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      if (rim) x.drawImage(rim, 0, 0);
      if (body) {
        if (layer === 'dusk' || layer === 'lostDusk') x.filter = duskFilter(1);
        x.drawImage(body, 0, 0);
        x.filter = 'none';
      }
    }
  } else if (layer === 'rim' || layer === 'rimDusk') {
    const friendly = livery === 'friendly';
    c = buildRim(s, friendly ? (layer === 'rim' ? '#6FE6F5' : '#B4F5FF') : HOSTILE_RIM, friendly ? 0 : layer === 'rim' ? HAIR_DAY : HAIR_DUSK);
  } else if (layer === 'wrim') c = buildRim(s, WRECK_RIM, 0, 1.9, 0.4);
  else if (layer === 'rimLost') c = buildRim(s, LOST_RIM, 0, 2.5, 0.5);
  else if (layer === 'wbody') c = buildWreckBody(name, s);
  else if (layer === 'ring') c = buildFlashRing(s);
  else if (layer === 'shadow') c = silhouette(s, '#0B0406');
  // far-lane haze: the body's silhouette in the air colour, laid thinly over the body (the rim stays crisp)
  else if (layer === 'haze' || layer === 'hazeDusk') c = silhouette(s, layer === 'haze' ? '#D9C8A8' : '#B9909A');
  else if (layer === 'body') {
    const [cc, x] = layerCanvas(s); c = cc;
    if (x) {
      x.filter = tk ? `${LIVERY_FILTER[livery]} ${TINT_FILTER[tk] ?? ''}` : LIVERY_FILTER[livery];
      x.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
      x.filter = 'none'; x.globalCompositeOperation = 'source-atop';
      paintMarkings(x, baseUnit(name), s.w, s.h, livery);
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
    c = layerCanvas(s)[0];
  }
  puffCache.set(key, c);
  return c;
}

/** A procedural airframe or hull painted once (at 3x) into a cached canvas and handed to the layer pipeline. */
const srcCache = new Map<string, Src>();
export function procSrc(key: string, w: number, h: number, paint: (x: CanvasRenderingContext2D) => void): Src | null {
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
