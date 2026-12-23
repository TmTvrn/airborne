// What relief ordnance does on the ground.
import { dist2 } from '../collision.js';
import type { Game } from '../game.js';
import { damageTank, killTrooper } from './damage.js';

/** Clears infantry in the blast. The first wave only cripples armor (`lethal` false); the second destroys it. */
export function strikeDamage(g: Game, x: number, y: number, lethal: boolean) {
  for (const t of g.troopers) if (t.alive && dist2(x, y, t.x, t.y) < 60 ** 2) killTrooper(g, t, 'blast');
  for (const t of g.tanks) {
    if (!t.alive || dist2(x, y, t.x, t.y) >= 52 ** 2) continue;
    if (lethal) damageTank(g, t, 9);
    else if (t.hp > 1) damageTank(g, t, 1);
  }
}
