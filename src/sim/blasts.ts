// Scripted blasts queued against statusTimer (relief carpet run, defeat cascade).
import type { Game } from '../game.js';
import { addDebris, explode } from './effects.js';
import { strikeDamage } from './ordnance.js';

const SANDBAG_COLORS = ['#3A332E', '#8C6C49', '#B8956A'] as const;

export function updateBlasts(g: Game) {
  if (!g.blasts.some(b => b.at <= g.statusTimer)) return;
  const due = g.blasts.filter(b => b.at <= g.statusTimer);
  g.blasts = g.blasts.filter(b => b.at > g.statusTimer);
  for (const b of due) {
    explode(g, b.x, b.y, b.size, b.kind, b.particles);
    g.events.push({ type: 'impact', x: b.x, y: b.y, strength: b.size });
    if (g.status === 'relief') strikeDamage(g, b.x, b.y, true);
    else if (g.status === 'lost') throwSandbags(g, b.x, b.y);
  }
}
/** Sandbag chunks and gun parts thrown by each secondary. */
function throwSandbags(g: Game, x: number, y: number) {
  const rng = g.cosmeticRng;
  for (let i = 0; i < 6; i++) addDebris(g, x, y - 4, rng.range(-190, 190), rng.range(-330, -120), rng.range(0.9, 1.5), rng.range(2.6, 4.8), SANDBAG_COLORS[i % 3]!, i % 3 === 0 ? 'shard' : 'panel');
}
