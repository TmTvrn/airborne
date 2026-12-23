// Which helicopters are firing this frame, and where their muzzle flashes point.
import { W, groundAt } from '../../config.js';
import type { Game } from '../../game.js';
import type { Helicopter } from '../../types.js';

/**
 * Muzzle flash of a strafing gunship or door gunner: a strength (1 while a round has just left the gun,
 * softer while the burst's last rounds are still close) and the firing angle. Derived from the tracers in
 * flight, so the flash always sits where the dashes come from.
 */
interface Flash { id: number; k: number; angle: number }
const pool: Flash[] = [];
let firing = 0;

/** Local muzzle of a helicopter's strafing gun (matches updateStrafe in sim/enemyFire.ts). */
export const gunMuzzleX = (h: Helicopter) => h.variant === 'gunship' ? -24 : -4;
export const gunMuzzleY = (h: Helicopter) => h.variant === 'gunship' ? 9 : 12;

export function gunFlashOf(id: number): Flash | undefined {
  for (let i = 0; i < firing; i++) if (pool[i]!.id === id) return pool[i];
  return undefined;
}

function flash(id: number, k: number, angle: number) {
  let f = gunFlashOf(id);
  if (!f) f = pool[firing++] ??= { id, k: 0, angle: 0 };
  else if (k <= f.k) return;
  f.id = id; f.k = k; f.angle = angle;
}

/** Mid-burst (and still allowed to fire, as updateStrafe allows): the gun hammers even between two rounds. */
function scanBursts(g: Game) {
  for (const c of g.aircraft) {
    if (c.kind !== 'helicopter' || !c.alive || c.state === 'dying') continue;
    const gunship = c.variant === 'gunship';
    if ((c.burstLeft ?? 0) > 0 && g.status === 'active' && c.x <= W - 24 && c.x >= (gunship ? 300 : 430) && !(gunship && c.state === 'dropTell')) {
      const tx = c.burstX ?? 380;
      flash(c.id, 1, Math.atan2(groundAt(tx) - (c.y + gunMuzzleY(c)), tx - (c.x + gunMuzzleX(c))));
    }
  }
}

/** Tracers still close to the muzzle that fired them. */
function scanTracers(g: Game) {
  for (const p of g.enemyProjectiles) {
    if (!p.alive || !g.isTracer(p)) continue;
    const speed = Math.hypot(p.vx, p.vy) || 1;
    for (const c of g.aircraft) {
      if (c.kind !== 'helicopter' || !c.alive || c.state === 'dying') continue;
      const dx = p.x - (c.x + gunMuzzleX(c)), dy = p.y - (c.y + gunMuzzleY(c));
      const d = Math.hypot(dx, dy);
      if (d > 170 || dx * p.vx + dy * p.vy < 0 || Math.abs(dx * p.vy - dy * p.vx) / speed > 16) continue;
      flash(c.id, d < 70 ? 1 : 0.5, Math.atan2(p.vy, p.vx));
    }
  }
}

export function scanGunFire(g: Game) {
  firing = 0;
  scanBursts(g);
  scanTracers(g);
}
