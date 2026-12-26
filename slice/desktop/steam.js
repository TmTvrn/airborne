// The only file that knows about Steam. Without Steam, or without the library, every wish is silently not granted.
//
// To connect it once there is an app id (README.md has the steps):
//   npm i steamworks.js     in desktop/, and add it to CARGO in pack.mjs
//   AIRBORNE_APP_ID=<id>    for a start outside Steam. Steam itself sets SteamAppId for the games it starts.
// The cloud needs no code: Steam copies the files in saves/ by itself (Auto-Cloud).
const LIBRARY = 'steamworks.js';

const reach = async () => (await import(LIBRARY)).default;

/** `fetchLibrary` and `env` are there for the tests. */
export async function makeSteam({ fetchLibrary = reach, env = process.env } = {}) {
  const id = Number(env.SteamAppId ?? env.AIRBORNE_APP_ID);
  let client = null;
  if (id > 0) try { client = (await fetchLibrary()).init(id); } catch { /* Steam is not running, or this copy was built without it */ }
  const had = new Set();
  return {
    here: !!client,
    /** An achievement by its API name, for example DEED_SHOES. The game repeats all of them at every start, so none is ever lost. */
    deed(name) {
      if (!client || had.has(name) || !/^DEED_[A-Z]+$/.test(name)) return false;
      try { if (!client.achievement.isActivated(name)) client.achievement.activate(name); had.add(name); return true; } catch { return false; }
    },
  };
}
