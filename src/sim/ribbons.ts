import { RIBBONS } from '../config.js';
import type { Game } from '../game.js';
import type { RibbonId } from '../types.js';

const STORAGE_KEY = 'airborne.ribbons.v1';

export function loadRibbons(): Set<RibbonId> {
  const out = new Set<RibbonId>();
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return out;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return out;
    for (const r of RIBBONS) if (parsed.includes(r.id)) out.add(r.id);
  } catch { /* storage unavailable or malformed */ }
  return out;
}

function saveRibbons(ribbons: ReadonlySet<RibbonId>) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify([...ribbons]));
  } catch { /* storage unavailable */ }
}

export function awardRibbons(g: Game) {
  const earned: RibbonId[] = [];
  if (g.integrity === 3) earned.push('ironRidge');
  if (g.didDominoOrCrush) earned.push('domino');
  if (!g.everOverheated && g.hotSwapVents >= 3) earned.push('coldSteel');
  if (g.downedLoadedTransport && g.interceptedMissile) earned.push('interceptor');
  g.earnedRibbons = earned;
  const fresh = earned.filter(id => !g.unlockedRibbons.has(id));
  if (!fresh.length) return;
  for (const id of fresh) g.unlockedRibbons.add(id);
  saveRibbons(g.unlockedRibbons);
}
