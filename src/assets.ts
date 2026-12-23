// Image assets generated with Nano Banana, keyed and trimmed offline (see
// tools/process_art.py). Every sprite is optional: if one fails to load the
// renderer falls back to procedural shapes, so the game never blocks.
//
// Sprites are drawn straight from decoded <img> elements (never cached in
// offscreen canvases, which browsers may silently evict in background tabs).

export type SpriteName = 'heli' | 'transport' | 'jet' | 'tank' | 'cactus';
export interface Sprite { img: HTMLImageElement; w: number; h: number; }

export const SPRITE_SIZE: Record<SpriteName, number> = { heli: 84, transport: 168, jet: 82, tank: 64, cactus: 46 };

export const assets: {
  plateDay: HTMLImageElement | null; plateDusk: HTMLImageElement | null;
  sprites: Partial<Record<SpriteName, Sprite>>;
} = { plateDay: null, plateDusk: null, sprites: {} };

function load(src: string) {
  return new Promise<HTMLImageElement | null>(res => {
    const i = new Image(); i.decoding = 'async';
    i.onload = () => { i.decode().catch(() => undefined).finally(() => res(i)); };
    i.onerror = () => res(null); i.src = src;
  });
}

export async function loadAssets(base: string) {
  const names = ['heli', 'transport', 'jet', 'tank', 'cactus'] as const;
  const [day, dusk, ...sprites] = await Promise.all([load(base + 'plate_day.jpg'), load(base + 'plate_dusk.jpg'), ...names.map(n => load(`${base}${n}.png`))]);
  assets.plateDay = day; assets.plateDusk = dusk;
  names.forEach((n, i) => {
    const img = sprites[i]; if (!img) return;
    const w = SPRITE_SIZE[n]; assets.sprites[n] = { img, w, h: img.naturalHeight * w / img.naturalWidth };
  });
}
