// Where the hostile telegraphs are this frame, so the player's own aim aids can keep clear of them:
// every threat, the tag above ground threats and points along each telegraph, every ~16 px.
import { BUNKER, UNITS, groundAt } from '../../config.js';
import type { Game } from '../../game.js';

const anchors: number[] = [];
/** Mirrors the tank-aim telegraph's aim point and lob. */
const SHELL_AIM = { x: BUNKER.x + 6, y: BUNKER.y - 4 } as const, SHELL_V = 210, SHELL_G = 70;

/** An inbound round's line to the pit. */
function lineAnchors(x: number, y: number) {
  const n = Math.min(40, Math.ceil(Math.hypot(SHELL_AIM.x - x, SHELL_AIM.y - y) / 16));
  for (let i = 1; i < n; i++) anchors.push(x + (SHELL_AIM.x - x) * i / n, y + (SHELL_AIM.y - y) * i / n);
}

/** An aiming tank's muzzle ring and predicted shell lob. */
function lobAnchors(g: Game, id: number, x: number, y: number) {
  const tk = g.tanks.find(o => o.id === id);
  const ang = tk ? tk.barrel : Math.PI + 0.3;
  const mx = x + UNITS.tankBarrelOffset.x + Math.cos(ang) * UNITS.tankBarrelLen, my = y + UNITS.tankBarrelOffset.y + Math.sin(ang) * UNITS.tankBarrelLen;
  anchors.push(mx, my);
  const T = Math.max(0.25, Math.hypot(SHELL_AIM.x - mx, SHELL_AIM.y - my) / SHELL_V);
  const vx = (SHELL_AIM.x - mx) / T, vy = (SHELL_AIM.y - my - 0.5 * SHELL_G * T * T) / T, n = Math.min(40, Math.ceil(Math.abs(SHELL_AIM.x - mx) / 16));
  for (let i = 1; i < n; i++) { const q = T * i / n; anchors.push(mx + vx * q, my + vy * q + 0.5 * SHELL_G * q * q); }
}

export function collectThreatAnchors(g: Game) {
  anchors.length = 0;
  for (const t of g.nextThreats()) {
    anchors.push(t.x, t.y);
    if (t.kind === 'tank' || t.kind === 'banzai' || t.kind === 'commando') anchors.push(t.x, t.y - 30);
    if (t.kind === 'tank') {
      lobAnchors(g, t.id, t.x, t.y);
    } else if (t.kind === 'banzai') {
      for (let x = t.x - 16; x > BUNKER.x + 50; x -= 16) anchors.push(x, groundAt(x) - 8);
    } else if (t.kind === 'shell' || t.kind === 'missile' || t.kind === 'rocket' || t.kind === 'gunship' || t.kind === 'jet') {
      lineAnchors(t.x, t.y);
    }
  }
}

/** Distance from a point to the nearest hostile telegraph anchor (Infinity when none). */
export function anchorDist(x: number, y: number) {
  let best = Infinity;
  for (let i = 0; i < anchors.length; i += 2) best = Math.min(best, Math.hypot(anchors[i]! - x, anchors[i + 1]! - y));
  return best;
}

