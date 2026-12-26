// Two copies, written in turn. Whatever breaks one of them (a crash, a full disk, a curious player), the other one still loads.
// The desktop game keeps them in files and once more in the browser part, for the day somebody deletes the files.
import { mend, seedOf } from './campaign.js';
import { shell } from './shell.js';

const SLOTS = ['airborne.a', 'airborne.b'];

/** `places`: where to keep it, the most trusted one first. */
export function makeSave(places = [shell.store, reach()]) {
  const open = places.filter(Boolean);
  let count = 0;
  function read(place, slot) {
    try {
      const { n, sum, text } = JSON.parse(place.getItem(slot));
      return Number.isFinite(n) && sum === seedOf(text) ? { n, state: JSON.parse(text) } : null;
    } catch { return null; }
  }
  return {
    /** The newest whole copy of the first place that has one, or a first start. Never throws. */
    load() {
      const kept = open.map((place) => SLOTS.map((slot) => read(place, slot)).filter(Boolean).sort((a, b) => b.n - a.n));
      count = Math.max(0, ...kept.flat().map((copy) => copy.n));
      return mend(kept.find((copies) => copies.length)?.[0].state);
    },
    /** True when at least one place took it. */
    write(state) {
      const text = JSON.stringify(state), slot = SLOTS[++count % 2], copy = JSON.stringify({ n: count, sum: seedOf(text), text });
      return open.map((place) => { try { place.setItem(slot, copy); return true; } catch { return false; } }).includes(true);
    },
  };
}
// Reading `localStorage` can itself throw when a browser forbids it.
function reach() { try { return globalThis.localStorage; } catch { return null; } }
