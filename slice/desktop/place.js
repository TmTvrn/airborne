// Remembers where the window stood and how large it was.
import { readFileSync, writeFileSync } from 'node:fs';

const LEAST = { width: 960, height: 540 };
const SEEN = 80; // this much of the window has to lie on a screen, or nobody could grab it

/** `areas` are the screens there are now. A window on a screen that was unplugged comes back to the middle of the first one. */
export function settle(raw, areas, first = areas[0]) {
  const was = raw && typeof raw === 'object' ? raw : {}, number = (n) => (Number.isFinite(n) ? Math.round(n) : null);
  const width = Math.min(first.width, Math.max(LEAST.width, number(was.width) ?? first.width * 0.8)), height = Math.min(first.height, Math.max(LEAST.height, number(was.height) ?? (first.width * 0.8 * 9) / 16));
  const x = number(was.x), y = number(was.y);
  const visible = x !== null && y !== null && areas.some((a) => Math.min(x + width, a.x + a.width) - Math.max(x, a.x) >= SEEN && y >= a.y - 8 && y <= a.y + a.height - SEEN);
  const spot = visible ? { x, y } : { x: Math.round(first.x + (first.width - width) / 2), y: Math.round(first.y + (first.height - height) / 2) };
  // A game starts in fullscreen until somebody says otherwise.
  return { width: Math.round(width), height: Math.round(height), ...spot, maximized: was.maximized === true, fullscreen: was.fullscreen !== false };
}

export function makePlace(file) {
  return {
    load(areas, first) { let raw = null; try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch { /* first start */ } return settle(raw, areas, first); },
    save(now) { try { writeFileSync(file, JSON.stringify(now)); } catch { /* then it opens in the middle next time */ } },
  };
}
