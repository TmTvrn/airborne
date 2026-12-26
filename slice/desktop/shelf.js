// The save on disk: two small files written in turn by the game (see src/app/save.js), so one bad moment never costs both.
// Each is written next to its place first and then moved there, so whoever reads it (Steam's cloud does) never sees half of one.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const SLOTS = ['airborne.a', 'airborne.b'];
const MOST = 1 << 20; // a save is a few kilobytes. Whatever is larger is not one

export function makeShelf(folder) {
  const file = (slot) => join(folder, `${slot}.json`);
  return {
    /** { slot: text } of what can be read. Whether it makes sense is for the game to decide. */
    load() {
      const found = {};
      for (const slot of SLOTS) try { found[slot] = readFileSync(file(slot), 'utf8'); } catch { /* not there yet */ }
      return found;
    },
    /** True when it is down. Not forced through the disk's own cache, that would stop the game for a moment. */
    write(slot, text) {
      if (!SLOTS.includes(slot) || typeof text !== 'string' || text.length > MOST) return false;
      try {
        mkdirSync(folder, { recursive: true });
        writeFileSync(`${file(slot)}.new`, text);
        renameSync(`${file(slot)}.new`, file(slot));
        return true;
      } catch (e) { console.error(`Could not save: ${e.message}`); return false; }
    },
  };
}
