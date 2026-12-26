// Starts the real window and checks what only a real window can show. Needs Playwright and a screen:
//   npm run walk                 or, without a screen, xvfb-run -a npm run walk
//   npm run walk -- keys         only one half: `keys` (the window and its keys) or `save` (broken files)
//   npm run walk -- all <program>   the same with a packed game, for example out/Airborne-linux-x64/airborne
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url), here = dirname(fileURLToPath(import.meta.url));
/** Playwright may be installed next to this project or for the whole machine. */
const playwright = async () => { try { return require('playwright'); } catch { return (await import(pathToFileURL(join(execFileSync('npm', ['root', '-g']).toString().trim(), 'playwright/index.js')))).default; } };
const { _electron } = await playwright(), [, , part = 'all', packed] = process.argv, program = packed && resolve(packed);
const home = mkdtempSync(join(tmpdir(), 'airborne-')), saves = join(home, 'saves'), pictures = resolve(here, '../out/desktop');
mkdirSync(pictures, { recursive: true });

async function start() {
  // Machines that build have no graphics card, and their only user is root, whom Chromium's own sandbox refuses.
  const bare = process.getuid?.() === 0 ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
  const app = await _electron.launch({ executablePath: program ?? require('electron'), args: program ? bare : [here, ...bare], env: { ...process.env, AIRBORNE_HOME: home } });
  const page = await app.firstWindow(), bad = [];
  page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
  await page.waitForSelector('body.ready', { state: 'attached', timeout: 60000 });
  return { app, page, bad, full: () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen()) };
}
const ended = (app) => new Promise((done) => app.on('close', done));
/** The newest whole copy, the way the game reads it. */
const saved = () => readdirSync(saves).flatMap((f) => { try { return [JSON.parse(readFileSync(join(saves, f)))]; } catch { return []; } }).sort((a, b) => b.n - a.n).map(({ text }) => JSON.parse(text))[0];
const until = async (what, why) => { for (let i = 0; i < 100; i++) { if (await what()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(why); };

async function keys() {
  const { app, page, bad, full } = await start();
  console.log('Started, in fullscreen:', await full());
  assert.equal(await page.evaluate(() => typeof window.require + typeof window.process + typeof window.airborneShell), 'undefinedundefinedobject', 'the page must not reach node');
  assert.equal(await page.evaluate(() => fetch('https://example.com/').then(() => 'came through', () => 'refused')), 'refused');
  assert.equal(await page.evaluate(() => { const i = new Image(); i.src = 'https://example.com/x.png'; return new Promise((r) => { i.onload = () => r('came through'); i.onerror = () => r('refused'); }); }), 'refused');
  bad.length = 0; // both refusals are loud
  assert.equal(await app.evaluate(({ Menu }) => Menu.getApplicationMenu()), null);
  await page.screenshot({ path: join(pictures, 'title.png') });

  // Fullscreen by key, and the settings know about it.
  // The window takes these keys before the page does, so they are pressed on the window.
  const was = await full(), press = (keyCode, ...modifiers) => app.evaluate(({ BrowserWindow }, key) => { for (const type of ['keyDown', 'keyUp']) BrowserWindow.getAllWindows()[0].webContents.sendInputEvent({ type, ...key }); }, { keyCode, modifiers });
  await press('F11'); await until(async () => (await full()) !== was, 'F11 does nothing');
  await until(async () => saved()?.settings.fullscreen === !was, 'the save does not know about fullscreen');
  await press('Enter', 'alt'); await until(async () => (await full()) === was, 'Alt+Enter does nothing');

  // Escape in play is a pause and must not leave fullscreen.
  await page.keyboard.press('Enter'); await page.waitForSelector('section.story:not([hidden])');
  for (let i = 0; i < 6 && !(await page.isVisible('#hud')); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(400); }
  await page.waitForSelector('#hud:not([hidden])'); await page.waitForTimeout(4000);
  await page.screenshot({ path: join(pictures, 'play.png') });
  await page.keyboard.press('Escape'); await page.waitForSelector('section.pause:not([hidden])');
  assert.equal(await full(), was, 'Escape left fullscreen');
  await page.click('.pause [data-do=branch]'); await page.waitForSelector('section.map:not([hidden])');
  await page.keyboard.press('Escape'); await page.waitForSelector('section.title:not([hidden])');

  // Home by the button on the title.
  const gone = ended(app); await page.click('[data-do=quit]'); await gone;
  assert.deepEqual(bad, []);
  assert.ok(saved().seen.includes('smell'));
  console.log('Fence, keys, pause, going home and the save are fine');
}
async function save() {
  // A broken file is healed from the browser copy.
  let { app, page, bad } = await start();
  await page.keyboard.press('Enter'); await page.waitForSelector('section.story:not([hidden])');
  let gone = ended(app); await app.close(); await gone;
  for (const f of readdirSync(saves)) writeFileSync(join(saves, f), '{"n":99,');
  ({ app, page, bad } = await start());
  assert.match(await page.innerText('.title [data-first]'), /again/, 'the browser copy did not step in');
  gone = ended(app); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()); await gone;
  assert.ok(saved().seen.includes('smell'), 'the file was not healed');
  assert.deepEqual(bad, []);
  console.log('A broken save is healed, closing the window is fine');
}
if (part !== 'save') await keys();
if (part !== 'keys') await save();
rmSync(home, { recursive: true });
