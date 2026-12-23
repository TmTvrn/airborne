// Tapered projectile trails: three polyline chunks (tail, middle, head) with per-chunk style and width.
import type { FillBatch } from '../common.js';

export type Pt = { x: number; y: number };
export interface Trail { readonly styles: readonly string[]; readonly widths: readonly number[]; readonly op: GlobalCompositeOperation; }

const CHUNK_K = [1 / 3, 2 / 3, 1] as const;
/** Builds a trail style from functions of k (0 tail .. 1 head), evaluated once per chunk. */
function trail(style: (k: number) => string, width: (k: number) => number, op: GlobalCompositeOperation = 'source-over'): Trail {
  return { styles: CHUNK_K.map(style), widths: CHUNK_K.map(k => Math.round(width(k) * 4) / 4), op };
}

const missile = (heavy: boolean): readonly Trail[] => [
  trail(k => `rgba(58,52,50,${(0.25 + k * 0.4).toFixed(3)})`, k => (heavy ? 13 : 10) * (1.2 - k * 0.55)),
  trail(k => `rgba(150,140,134,${(0.2 + k * 0.35).toFixed(3)})`, k => (heavy ? 7 : 5) * (1.2 - k * 0.6)),
  trail(k => `rgba(255,96,30,${(k * k * 0.9).toFixed(3)})`, k => 1.2 + k * (heavy ? 4.4 : 3.2), 'lighter'),
  trail(k => `rgba(255,236,170,${(k * k * 0.85).toFixed(3)})`, k => 0.5 + k * 1.6, 'lighter')
];
export const MISSILE_TRAIL = missile(true);
export const ROCKET_TRAIL = missile(false);
export const SHELL_TRAIL: readonly Trail[] = [
  trail(k => `rgba(90,82,78,${(0.15 + k * 0.3).toFixed(3)})`, k => 9 * (1.2 - k * 0.5)),
  trail(k => `rgba(24,6,8,${(0.15 + k * 0.6).toFixed(3)})`, k => 2.6 + k * 3.8),
  trail(k => `rgba(255,40,48,${(k * k * 0.95).toFixed(3)})`, k => 1 + k * 2.2)
];
/** Suppressive rounds' trail: thin grey smoke, no hot streak. */
export const DUD_TRAIL: readonly Trail[] = [trail(k => `rgba(112,106,100,${(0.12 + k * 0.3).toFixed(3)})`, k => 6 * (1.1 - k * 0.5))];
export const MORTAR_TRAIL: readonly Trail[] = [
  trail(k => `rgba(30,22,52,${(k * 0.24).toFixed(3)})`, k => 1.6 + k * 2),
  trail(k => `rgba(170,156,255,${(k * 0.7).toFixed(3)})`, k => 0.6 + k * 1.6)
];

/** Queues every layer of a trail from its recorded points to the current head position. */
export function trailInto(b: FillBatch, points: readonly Pt[], head: Pt, layers: readonly Trail[]) {
  const last = points.length;
  if (last < 1) return;
  const chunks = Math.min(3, last);
  for (const layer of layers) {
    for (let c = 0; c < chunks; c++) {
      const i0 = Math.floor((c * last) / chunks), i1 = Math.floor(((c + 1) * last) / chunks);
      // The head chunk always takes the k = 1 style.
      const ki = Math.round(((c + 1) / chunks) * 3) - 1;
      const path = b.path(layer.styles[ki]!, 1, layer.op, layer.widths[ki]!);
      for (let i = i0; i <= i1; i++) {
        const q = i < last ? points[i]! : head;
        if (i === i0) path.moveTo(q.x, q.y); else path.lineTo(q.x, q.y);
      }
    }
  }
}
