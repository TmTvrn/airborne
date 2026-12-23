// A small sprite atlas for figures that are many on screen but take few distinct looks (soldiers, canopies).
// Sprites are baked on first use at the display's own pixel scale, so an upright blit lands pixel for pixel.
import { puffCache } from '../common.js';

export interface AtlasSprite {
  readonly sheet: HTMLCanvasElement;
  /** Cell in sheet pixels, and the anchor point inside it. */
  readonly sx: number; readonly sy: number; readonly w: number; readonly h: number; readonly ox: number; readonly oy: number;
}

const MAX_SHEETS = 2;
/** puffCache entry that disappears when the render caches are reset (context restore). */
const TOKEN = 'atlas:token';

const sprites = new Map<number, AtlasSprite>();
const sheets: HTMLCanvasElement[] = [];
/** Shelf packer cursor. */
let sheetIndex = 0, shelfX = 0, shelfY = 0, shelfH = 0;
/** The frame's canvas transform: device pixels per logical px, and the (shaken) origin. */
const view = { a: 0, d: 0, e: 0, f: 0 };

function clear() {
  sprites.clear();
  sheetIndex = shelfX = shelfY = shelfH = 0;
  for (const s of sheets) s.getContext('2d')?.clearRect(0, 0, s.width, s.height);
}

/** Reads the frame's transform; call once per frame before drawing atlas sprites. */
export function syncAtlas(ctx: CanvasRenderingContext2D) {
  const m = ctx.getTransform();
  if (m.a !== view.a || m.d !== view.d || !puffCache.has(TOKEN)) {
    clear(); sheets.length = 0;
    const token = document.createElement('canvas');
    token.width = token.height = 1;
    puffCache.set(TOKEN, token);
  }
  view.a = m.a; view.d = m.d; view.e = m.e; view.f = m.f;
}

export const atlasSprite = (key: number) => sprites.get(key);

function reserve(w: number, h: number): HTMLCanvasElement {
  const size = view.a > 2 ? 2048 : 1024;
  if (shelfX + w > size) { shelfX = 0; shelfY += shelfH; shelfH = 0; }
  if (shelfY + h > size) {
    shelfX = shelfY = shelfH = 0; sheetIndex++;
    // Full: start over. The frame simply re-bakes what it still needs.
    if (sheetIndex >= MAX_SHEETS) clear();
  }
  let sheet = sheets[sheetIndex];
  if (!sheet) {
    sheet = sheets[sheetIndex] = document.createElement('canvas');
    sheet.width = sheet.height = size;
  }
  return sheet;
}

/**
 * Bakes a sprite covering (x0, y0)..(x1, y1) logical px around its anchor. `paint` draws with the anchor
 * at the origin.
 */
export function bakeAtlasSprite(key: number, x0: number, y0: number, x1: number, y1: number, paint: (x: CanvasRenderingContext2D) => void): AtlasSprite {
  const { a, d } = view;
  const ox = Math.ceil(-x0 * a) + 1, oy = Math.ceil(-y0 * d) + 1;
  const w = ox + Math.ceil(x1 * a) + 1, h = oy + Math.ceil(y1 * d) + 1;
  const sheet = reserve(w, h);
  const sprite: AtlasSprite = { sheet, sx: shelfX, sy: shelfY, w, h, ox, oy };
  const x = sheet.getContext('2d');
  if (x) {
    x.save();
    x.beginPath(); x.rect(shelfX, shelfY, w, h); x.clip();
    x.setTransform(a, 0, 0, d, shelfX + ox, shelfY + oy);
    paint(x);
    x.restore();
  }
  shelfX += w; shelfH = Math.max(shelfH, h);
  sprites.set(key, sprite);
  return sprite;
}

/** Blits a sprite with its anchor at (x, y), snapped to the device pixel grid so it stays crisp. */
export function drawAtlasSprite(ctx: CanvasRenderingContext2D, s: AtlasSprite, x: number, y: number) {
  const { a, d, e, f } = view;
  ctx.drawImage(s.sheet, s.sx, s.sy, s.w, s.h, (Math.round(x * a + e) - s.ox - e) / a, (Math.round(y * d + f) - s.oy - f) / d, s.w / a, s.h / d);
}

/** Blits a sprite turned by `angle` about its anchor at (x, y). */
export function drawAtlasSpriteRotated(ctx: CanvasRenderingContext2D, s: AtlasSprite, x: number, y: number, angle: number) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.drawImage(s.sheet, s.sx, s.sy, s.w, s.h, -s.ox / view.a, -s.oy / view.d, s.w / view.a, s.h / view.d);
  ctx.restore();
}
