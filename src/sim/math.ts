export const TAU = Math.PI * 2;
export const deg = (v: number) => v * Math.PI / 180;

/** Removes rejected items without allocating, preserving order. */
export function compact<T>(list: T[], keep: (item: T) => boolean) {
  let n = 0;
  for (let i = 0; i < list.length; i++) { const item = list[i]!; if (keep(item)) list[n++] = item; }
  list.length = n;
}

export const isAlive = (e: { alive: boolean }) => e.alive;

/** Appends to a fixed-length motion trail, recycling the oldest point once it is full. */
export function pushTrail(trail: Array<{ x: number; y: number }>, x: number, y: number, max: number) {
  const recycled = trail.length >= max ? trail.shift() : undefined;
  if (!recycled) { trail.push({ x, y }); return; }
  recycled.x = x; recycled.y = y; trail.push(recycled);
}
