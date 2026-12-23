// Deterministic headless screenshot capture: builds with the QA bridge, serves it, drives fixed-step
// play with the autopilot and writes numbered screenshots. Fails on any page or console error.
//
//   node scripts/qa-capture.mjs [outDir]
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from './build.mjs';
// Resolve Playwright via CommonJS so a globally provided install (NODE_PATH) works as well as a local one.
const { chromium } = createRequire(import.meta.url)('playwright');

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'build', 'qa');
const outDir = resolve(process.argv[2] ?? join(root, 'qa-out', 'latest'));
const SEED = 1984;
mkdirSync(outDir, { recursive: true });
await build({ outDir: dist, qa: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.map': 'application/json', '.json': 'application/json' };
const failedRequests = [];
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  let file = join(dist, decodeURIComponent(url.pathname));
  if (!file.startsWith(dist)) { res.writeHead(403).end(); return; }
  try { if (statSync(file).isDirectory()) file = join(file, 'index.html'); } catch { /* 404 below */ }
  try {
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    failedRequests.push(url.pathname);
    res.writeHead(404).end('not found');
  }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));
page.on('requestfailed', r => failedRequests.push(r.url()));

await page.goto(`http://127.0.0.1:${port}/index.html?qa=1&seed=${SEED}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__airborne?.isReady?.() === true, null, { timeout: 15000 });

const qa = (fn, ...args) => page.evaluate(([f, a]) => window.__airborne[f](...a), [fn, args]);

let continuous = true;
// Advance the continuous run to mission time t. Falls back to a staged jump (from `stage`)
// if the run has already been lost.
async function playTo(t, stage) {
  if (continuous) {
    const tel = await qa('getTelemetry');
    if (tel.status === 'active' && tel.elapsed < t) await qa('autoplay', t - tel.elapsed, 'lost');
    const after = await qa('getTelemetry');
    if (after.status === 'active') return;
    continuous = false;
  }
  await qa('restoreState', SEED); await qa('jumpToTime', stage ?? 0); await qa('autoplay', t - (stage ?? 0));
}

const scenarios = [
  { id: '00_title', label: 'Title / attract screen', run: async () => {
    await qa('restoreState', SEED);
    await qa('attract', 6);
  } },
  // 01–06 are ONE continuous autopilot playthrough of the seed, captured at fixed mission times, so
  // HUD stats, integrity and escalation carry across. If the run is lost before a capture point, the
  // remaining shots fall back to a staged jump.
  { id: '01_contact', label: 'Phase 1 CONTACT ~0:14 — helicopters dropping paratroopers, AA tracers', at: 14.2, run: async () => {
    await qa('restoreState', SEED); await qa('start'); await playTo(14.2);
  } },
  { id: '02_heavy_drop', label: 'Phase 2 HEAVY DROP ~0:54 — transports, tanks landed, gunship, mortar', at: 54.2, run: () => playTo(54.2, 34) },
  { id: '03_air_alarm', label: 'Phase 3 AIR ALARM ~1:28 — jets, missiles, air mines', at: 88.3, run: () => playTo(88.3, 82) },
  { id: '04_combined_arms', label: 'Phase 4 COMBINED ARMS ~3:29 — sustained multi-threat firefight', at: 209.4, run: () => playTo(209.4, 196) },
  { id: '05_hold_the_line', label: 'Phase 5 HOLD THE LINE ~5:34 — dusk climax, everything at once', at: 334.3, run: () => playTo(334.3, 318) },
  { id: '06_relief_victory', label: 'Relief finale — friendly strike wing + victory banner, full-run debrief', run: async () => {
    await playTo(359.9, 350); // reach the final second (or stage from 5:50 if the run was lost)
    await qa('autoplay', 40, 'relief2'); await qa('stepSim', 0.9);
  } },
  // The same continuous run 2.6 s after the 06 climax: the victory ceremony and after-action report
  // slide in once the strike has swept, so the climax frame itself stays mostly spectacle.
  { id: '08_victory_debrief', label: 'Victory debrief — medals, citation and after-action report (06 + 2.6 s)', run: async () => {
    await qa('stepSim', 2.6);
  } },
  { id: '07_defeat', label: 'Defeat — a fighting gunner on the last sandbag is overrun', run: async () => {
    // Realistic loss: the autopilot keeps fighting from 4:50 on its last sandbag until a hit lands
    // (so the after-action report has real numbers); if it somehow holds, it stops firing.
    // Replay the same continuous run to 4:50 (deterministic) so the debrief covers the whole run,
    // then put the position on its last sandbag. Falls back to a jump if that run was lost earlier.
    await qa('restoreState', SEED); await qa('start'); await qa('autoplay', 290, 'lost');
    if ((await qa('getTelemetry')).status !== 'active') { await qa('restoreState', SEED); await qa('jumpToTime', 290); }
    await page.evaluate(() => { window.__airborne.game.integrity = 1; });
    await qa('autoplay', 60, 'lost');
    await qa('setInput', { fireHeld: false, x: 560, y: 220 });
    for (let i = 0; i < 60; i++) {
      await qa('stepSim', 2);
      const t = await qa('getTelemetry');
      if (t.status === 'lost') break;
    }
    await qa('stepSim', 1.6);
  } }
];

// Re-render from requestAnimationFrame a few times so lazily baked sprites are in the final frame.
const settle = () => page.evaluate(() => new Promise(done => {
  let frames = 0;
  const step = () => { window.__airborne.renderNow(); if (++frames < 30) requestAnimationFrame(step); else done(); };
  requestAnimationFrame(step);
}));

for (const s of scenarios) {
  await s.run();
  await settle();
  const { elapsed, status, integrity, hasNaN } = await qa('getTelemetry');
  await page.screenshot({ path: join(outDir, `${s.id}.png`) });
  if (hasNaN) errors.push(`${s.id}: non-finite simulation state`);
  console.log(`${s.id}.png  t=${elapsed}s  status=${status}  integrity=${integrity}  ${s.label}`);
}

// Real-time smoke test: play the live loop (no ?qa) to catch errors outside the stepped path.
await page.goto(`http://127.0.0.1:${port}/index.html?seed=${SEED}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__airborne?.isReady?.() === true);
await page.mouse.click(720, 450);
await page.mouse.move(900, 300);
await page.mouse.down(); await page.waitForTimeout(1500); await page.mouse.up();
await page.keyboard.press('Space'); await page.mouse.click(1000, 600); await page.waitForTimeout(1500);

for (const url of failedRequests) errors.push(`failed request: ${url}`);
for (const error of errors) console.error(error);
console.log(`errors=${errors.length}; screenshots written to ${outDir}`);
await browser.close();
server.close();
if (errors.length) process.exitCode = 1;
