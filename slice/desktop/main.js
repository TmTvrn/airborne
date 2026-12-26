// Airborne in a window of its own. This file only wires: what may happen in the window is in fence.js,
// where the save lives in shelf.js, where photographs go in album.js, where the window stood in place.js, and everything about Steam in steam.js.
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, Menu, app, ipcMain, protocol, screen, session } from 'electron';
import { makeAlbum } from './album.js';
import { ORIGIN, SCHEME, fence, lock, serve } from './fence.js';
import { makePlace } from './place.js';
import { makeShelf } from './shelf.js';
import { makeSteam } from './steam.js';

const here = dirname(fileURLToPath(import.meta.url));
// The packed game carries the page next to this file. While building it is fetched where build.mjs leaves it.
const page = [join(here, 'game.html'), join(here, '../dist/index.html')].find(existsSync);

app.setName('Airborne');
// Tools and tests bring a folder of their own, so that nobody's save is touched.
app.setPath('userData', process.env.AIRBORNE_HOME ?? join(app.getPath('appData'), 'Airborne'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // a controller is not a "gesture"
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling'); // the music keys belong to the player's own music
app.on('web-contents-created', (_, contents) => lock(contents));
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true } }]);

if (!page) { console.error('No game to show. Run `node build.mjs index` in slice/ first.'); app.exit(1); }
// A second start brings the first window to the front.
else if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(open);

async function open() {
  const home = app.getPath('userData'), shelf = makeShelf(join(home, 'saves')), place = makePlace(join(home, 'window.json')), steam = await makeSteam();
  const deck = process.env.SteamDeck === '1' || process.env.SteamGamepadUI === '1';
  const { fullscreen, maximized, ...bounds } = place.load(screen.getAllDisplays().map((d) => d.workArea), screen.getPrimaryDisplay().workArea);
  fence(session.defaultSession);
  serve(protocol, page);

  // On a Mac an app without a menu cannot be quit from the keyboard. Everybody else gets none.
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }]) : null);
  const win = new BrowserWindow({
    ...bounds, minWidth: 960, minHeight: 540, show: false, title: 'Airborne', backgroundColor: '#2a1044', fullscreen: deck || fullscreen,
    ...(process.platform === 'linux' && existsSync(join(here, 'icons/512.png')) && { icon: join(here, 'icons/512.png') }), // the others carry it in the program itself
    webPreferences: { preload: join(here, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false, spellcheck: false, devTools: !app.isPackaged },
  });
  if (maximized && !win.isFullScreen()) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('page-title-updated', (e) => e.preventDefault());

  const full = (on) => { if (win.isFullScreen() !== on) win.setFullScreen(on); };
  const told = () => { if (!win.isDestroyed()) win.webContents.send('fullscreen', win.isFullScreen()); };
  win.on('enter-full-screen', told); win.on('leave-full-screen', told);
  // F11 and Alt+Enter work everywhere, also while the game is still waking up.
  win.webContents.on('before-input-event', (e, key) => {
    if (key.type !== 'keyDown' || key.isAutoRepeat || !(key.key === 'F11' || (key.alt && key.key === 'Enter'))) return;
    e.preventDefault(); full(!win.isFullScreen());
  });
  win.on('close', () => place.save({ ...win.getNormalBounds(), maximized: win.isMaximized(), fullscreen: win.isFullScreen() }));

  // Only the game's own page may ask for anything.
  const ours = (e) => e.senderFrame?.url.startsWith(`${ORIGIN}/`);
  const on = (name, what) => ipcMain.on(name, (e, ...args) => { if (ours(e)) what(e, ...args); });
  on('hello', (e) => { e.returnValue = { saves: shelf.load(), fullscreen: win.isFullScreen(), deck }; });
  on('save', (e, slot, text) => { e.returnValue = shelf.write(slot, text); });
  on('fullscreen', (e, wish) => full(wish === true));
  on('deed', (e, name) => steam.deed(name));
  on('quit', () => app.quit());
  const album = makeAlbum(process.env.AIRBORNE_HOME ? join(home, 'pictures') : join(app.getPath('pictures'), 'Airborne'));
  ipcMain.handle('picture', (e, bytes) => (ours(e) ? album.add(bytes) : null));

  // The graphics driver may fall over. The save is on the shelf, so the game simply starts again, but not forever.
  let falls = 0;
  win.webContents.on('render-process-gone', (e, { reason }) => { console.error(`The page is gone: ${reason}`); if (reason === 'clean-exit') return; if (++falls > 2) app.quit(); else win.reload(); });
  app.on('second-instance', () => { if (win.isMinimized()) win.restore(); win.focus(); });
  app.on('window-all-closed', () => app.quit());
  await win.loadURL(`${ORIGIN}/`);
}
