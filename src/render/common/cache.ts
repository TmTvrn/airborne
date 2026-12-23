// The one baked-canvas cache. Everything in it can be rebuilt, so a context loss just clears it.

export const puffCache = new Map<string, HTMLCanvasElement>();

const resetHooks: Array<() => void> = [];
/** Registers state that must be dropped together with the cache. */
export function onCacheReset(hook: () => void) { resetHooks.push(hook); }
export function resetRenderCaches() { puffCache.clear(); for (const hook of resetHooks) hook(); }

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, x: c.getContext('2d') };
}
/** The cached canvas for `key`, built (and painted) on first use. */
export function cachedCanvas(key: string, w: number, h: number, paint: (x: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let c = puffCache.get(key);
  if (c) return c;
  const made = makeCanvas(w, h);
  c = made.c;
  if (made.x) paint(made.x);
  puffCache.set(key, c);
  return c;
}
