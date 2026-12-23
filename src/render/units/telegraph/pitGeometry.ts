// The pit target box and the stand-off ellipse every incoming line stops at.
import { BUNKER } from '../../../config.js';

/** Where an aimed tank shell lands (mirrors Game.spawnTankShell's default target and lob). */
export const SHELL_TARGET = { x: BUNKER.x + 6, y: BUNKER.y - 4 } as const;
export const SHELL_SPEED = 210, SHELL_GRAVITY = 70;
/**
 * The pit target box. Lock brackets sit on its corners, clear of the gun and crew; incoming lines
 * and arcs stop where they meet its inscribed ellipse, so nothing is ever drawn over the gun.
 */
export const PIT_BOX = { x0: 64, y0: 326, x1: 234, y1: 410 } as const;
export const PIT_CX = (PIT_BOX.x0 + PIT_BOX.x1) / 2, PIT_CY = (PIT_BOX.y0 + PIT_BOX.y1) / 2;
export const PIT_RX = (PIT_BOX.x1 - PIT_BOX.x0) / 2, PIT_RY = (PIT_BOX.y1 - PIT_BOX.y0) / 2;
export const inPit = (x: number, y: number) => ((x - PIT_CX) / PIT_RX) ** 2 + ((y - PIT_CY) / PIT_RY) ** 2 <= 1;
/**
 * Stand-off ellipse ~40 px outside the pit: every incoming line, arc and ground strip ends on it with an
 * arrowhead, so nothing is ever drawn over the gun or the crew. The pit alert glyph is the target marker.
 */
const SO_RX = PIT_RX + 40, SO_RY = PIT_RY + 34;
export const inStandoff = (x: number, y: number) => ((x - PIT_CX) / SO_RX) ** 2 + ((y - PIT_CY) / SO_RY) ** 2 <= 1;
/** Where the straight line from (x,y) to the pit centre meets the stand-off ellipse. */
export function standoffEdge(x: number, y: number): [number, number] {
  const dx = x - PIT_CX, dy = y - PIT_CY, k = 1 / (Math.hypot(dx / SO_RX, dy / SO_RY) || 1);
  return [PIT_CX + dx * k, PIT_CY + dy * k];
}
/**
 * Cuts the polyline `p` (flat x,y list) where it first enters the stand-off ellipse (the cut point found
 * exactly on the segment). Returns true if it was cut (the line ends short of the pit: give it an arrowhead).
 */
export function trimToStandoff(p: number[]): boolean {
  for (let i = 0; i + 1 < p.length; i += 2) {
    if (!inStandoff(p[i]!, p[i + 1]!)) continue;
    if (i === 0) { p.length = 0; return true; }
    let lo = 0, hi = 1;
    const ax = p[i - 2]!, ay = p[i - 1]!, bx = p[i]!, by = p[i + 1]!;
    for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (inStandoff(ax + (bx - ax) * m, ay + (by - ay) * m)) hi = m; else lo = m; }
    p.length = i; p.push(ax + (bx - ax) * lo, ay + (by - ay) * lo);
    return true;
  }
  return false;
}
