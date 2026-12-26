# The desktop game

One window around `dist/index.html`. No menu bar, no network, no way for the page to reach the computer except the few wishes in `preload.cjs`.

```
cd slice && npm install && cd desktop && npm install
npm start               build the game and play it in the window
npm test                the parts that need no window
npm run walk            start the real window and check it (a machine without a screen: xvfb-run -a npm run walk)
npm run package         out/Airborne-<platform>-<arch>/ for this computer
npm run package:all     Windows, Linux with the Steam Deck, macOS
```

| File | What it does |
|---|---|
| `main.js` | the window, its keys, starting and quitting |
| `fence.js` | what the page may load: only itself |
| `shelf.js` | the save files |
| `album.js` | the photographs, in a folder of the game among the pictures |
| `place.js` | where the window was |
| `steam.js` | the only file that knows about Steam |
| `preload.cjs` | `window.airborneShell`, read by `src/app/shell.js` |

## Where things are kept

| | Folder |
|---|---|
| Windows | `%APPDATA%\Airborne` |
| macOS | `~/Library/Application Support/Airborne` |
| Linux, Steam Deck | `~/.config/Airborne` |

`saves/airborne.a.json` and `saves/airborne.b.json` are written in turn, the newest whole one counts. If both are missing or broken, the game takes the browser's copy, which is written every time as well. `window.json` belongs to this computer and must not go to the cloud. `AIRBORNE_HOME=<folder>` moves all of it, for tests.

## Keys of the window

F11 or Alt+Enter: fullscreen. The first start is fullscreen, afterwards the window opens the way it was closed. Escape never leaves fullscreen, it belongs to the game. On a Steam Deck the game is always fullscreen.

## Steam, once there is an app id

Nothing here needs Steam today: without it every wish is silently not granted.

1. **Achievements.** `npm i steamworks.js`. In `pack.mjs` copy it into the stage folder as `node_modules/steamworks.js` and keep it out of the archive (`asar: { unpack: '**/*.{node,dll,so,dylib}' }`), because Windows cannot load a library from inside one. Steam sets `SteamAppId` for the games it starts; for a start by hand use `AIRBORNE_APP_ID=<id> npm start`. This path is tested with a stand-in only, never against real Steam.
2. Enter the 24 achievements from `store/achievements.md`. The names start with `DEED_`. The game repeats earned ones at every start, so none is lost while offline.
3. **Cloud** needs no code. Steamworks, Cloud, Auto-Cloud: root `WinAppDataRoaming`, subdirectory `Airborne/saves`, pattern `*.json`. Add root overrides for macOS (`MacAppSupport`, same subdirectory) and Linux (`LinuxXdgConfigHome`, same subdirectory).
4. **Launch options:** Windows `Airborne.exe`, macOS `Airborne.app`, Linux `airborne`. If the Linux window stays closed inside Steam's container, add `--no-sandbox`: Chromium's own sandbox cannot always be nested in Steam's.
5. **Controller:** Steam Input, template "Gamepad". The game reads standard gamepads and shows Xbox or PlayStation signs.
6. **Overlay:** has to be tried in the real client. The game draws all the time, which the overlay needs.

## Signing

Nothing is signed. Windows shows a warning only outside Steam. macOS refuses unsigned programs: sign and notarize on a Mac with an Apple developer account (`osxSign` and `osxNotarize` in `pack.mjs`). One app for both kinds of Mac processor can only be joined on a Mac as well.
