// Bootstrap: build the pieces, wire the page events, load the art, start the loop.
import { createQaBridge } from './app/qaBridge.js';
import { bindControls } from './app/controls.js';
import { Display } from './app/display.js';
import { startLoop } from './app/loop.js';
import { createSeedProvider } from './app/seed.js';
import { Session } from './app/session.js';
import { loadAssets } from './assets.js';
import { AudioManager } from './audio.js';
import { Game } from './game.js';
import { resetRenderCaches } from './render.js';
import { resetHudCache } from './render/hud.js';

async function boot() {
  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  if (!canvas) throw new Error('Missing game canvas');
  const params = new URLSearchParams(location.search);
  const audio = new AudioManager();
  const display = new Display(canvas);
  const session = new Session(new Game(createSeedProvider(params)), display, audio);
  const qa = __QA__ ? createQaBridge(session, params.has('qa')) : null;

  let ready = false;
  const redraw = () => { if (ready) session.draw(); };
  const onResize = () => { if (display.resize()) redraw(); }; // resizing clears the canvas
  window.addEventListener('resize', onResize);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(onResize).observe(canvas);
  // A 2D canvas can be evicted in the background; rebuild the cached offscreen art on restore.
  canvas.addEventListener('contextrestored', () => { resetRenderCaches(); resetHudCache(); display.resize(); redraw(); });
  window.addEventListener('blur', () => session.setAway(true));
  window.addEventListener('focus', () => session.setAway(false));
  document.addEventListener('visibilitychange', () => session.setAway(document.hidden));
  display.resize();

  await loadAssets(__ASSET_DIR__);
  ready = true;
  bindControls(session, audio);
  document.querySelector('#loading')?.remove();
  qa?.markReady();
  canvas.focus();
  startLoop(session, () => qa?.manual ?? false);
}

boot().catch((err: unknown) => {
  console.error(err);
  const status = document.querySelector('#loading');
  if (status) status.textContent = 'Airborne! could not start. Please reload, or try another browser.';
});
