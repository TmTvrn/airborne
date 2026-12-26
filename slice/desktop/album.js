// Where the photographs go: a folder of the game's own among the player's pictures. The page only hands over a picture, the name is given here.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MOST = 80 << 20, PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const two = (n) => String(n).padStart(2, '0');
export const stamp = (d) => `Airborne ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}`;

export function makeAlbum(folder, now = () => new Date()) {
  return {
    /** Answers the name of the file, or null. Never writes over a picture that is there already. */
    add(bytes) {
      if (!(bytes instanceof Uint8Array) || bytes.length > MOST || PNG.some((b, i) => bytes[i] !== b)) return null;
      const name = stamp(now());
      try {
        mkdirSync(folder, { recursive: true });
        for (let i = 1; i < 100; i++) {
          const file = `${name}${i > 1 ? ` (${i})` : ''}.png`;
          try { writeFileSync(join(folder, file), bytes, { flag: 'wx' }); return file; } catch (e) { if (e.code !== 'EEXIST') throw e; }
        }
      } catch (e) { console.error(`Could not keep the picture: ${e.message}`); }
      return null;
    },
  };
}
