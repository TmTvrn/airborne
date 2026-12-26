// Two copies, written in turn. Whatever breaks one of them (a crash, a full disk, a curious player), the other one still loads.
import { mend, seedOf } from './campaign.js';

const SLOTS = ['airborne.a', 'airborne.b'];

export function makeSave(storage = reach()) {
  let count = 0;
  function read(slot) {
    try {
      const { n, sum, text } = JSON.parse(storage.getItem(slot));
      return Number.isFinite(n) && sum === seedOf(text) ? { n, state: JSON.parse(text) } : null;
    } catch { return null; }
  }
  return {
    /** The newest copy that is whole, or a first start. Never throws. */
    load() {
      const best = SLOTS.map(read).filter(Boolean).sort((a, b) => b.n - a.n)[0];
      count = best?.n ?? 0;
      return mend(best?.state);
    },
    write(state) {
      const text = JSON.stringify(state);
      count++;
      try { storage.setItem(SLOTS[count % 2], JSON.stringify({ n: count, sum: seedOf(text), text })); return true; } catch { return false; }
    },
  };
}
// Reading `localStorage` can itself throw when a browser forbids it.
function reach() { try { return globalThis.localStorage; } catch { return null; } }
