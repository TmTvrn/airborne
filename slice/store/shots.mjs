// Takes the pictures for the store page, 1920 x 1080, from the real game played by its own pilot. Nothing is staged or painted over.
//   node store/shots.mjs                 all of them into store/shots/ (about 25 s each on a machine without a graphics card)
//   node store/shots.mjs tower kite      only these
//   LOOK=8 node store/shots.mjs tower    a sheet of eight moments, 0.35 s apart, in out/store/ to choose a better `t` from
// The pilot plays the same evening every time, until somebody changes the balance. Then look again and move `t`.
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEEDS } from '../src/app/deeds.js';
import { LESSONS } from '../src/app/lessons.js';
import { browser } from './browser.mjs';

/** `t`: seconds into the evening · `when`: then waits until this is true of the world `w` (at most 20 s) · `then`: seconds more after that */
const SHOTS = [
  { name: '01-garden', level: 'rim', from: 2, t: 12 },
  { name: '02-airship', level: 'airship', t: 17 },
  { name: '03-vacuum', level: 'roofs', from: 2, t: 8, when: 'w.nose.suck > .8 && w.foes.filter((e) => e.pull > 0).length >= 4', then: 0.22 },
  { name: '04-tower', level: 'tower', t: 29 },
  { name: '05-return', level: 'music', from: 2, t: 9, when: 'w.returnHits > 3 && w.passengers.length > 3', then: 0.55 },
  { name: '06-kite', level: 'kite', t: 15.1 },
  { name: '07-parade', level: 'parade', from: 1, t: 4.25 },
  { name: '08-kitchen', level: 'kitchen', from: 3, t: 15, when: 'w.chain.n > 15 && w.foes.length > 9', then: 1.75 },
  { name: '09-double', level: 'double', t: 17.4 },
  { name: '10-branch', screen: 'map', data: 'tower' },
];
const here = dirname(fileURLToPath(import.meta.url)), wish = process.argv.slice(2), looks = Number(process.env.LOOK) || 0, SMALL = { width: 320, height: 180 }, LARGE = { width: 1920, height: 1080 };
const out = looks ? join(here, '../out/store') : join(here, 'shots');
mkdirSync(out, { recursive: true });

const b = await browser();
for (const s of SHOTS) {
  if (wish.length && !wish.some((x) => s.name.includes(x))) continue;
  const p = await b.newPage({ viewport: s.screen ? LARGE : SMALL });
  p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  await p.goto(`file://${join(here, '..', process.env.DIST ?? 'dist', 'index.html')}?still&seed=2`); await p.waitForSelector('body.ready', { state: 'attached', timeout: 60000 });
  // Somebody who has seen everything already: no lessons and no trophies in the way.
  await p.evaluate(([deeds, taught]) => window.game.progress(9, { deeds, taught, seen: ['smell', 'follow', 'alarm', 'build', 'cake'] }), [DEEDS.map((d) => d.id), LESSONS.map((l) => l.id)]);
  const save = async (file) => { for (let quality = 92; quality > 40; quality -= 6) { await p.screenshot({ path: file, type: 'jpeg', quality, animations: 'allow' }); if (statSync(file).size < 600e3) break; } console.log(file, Math.round(statSync(file).size / 1000), 'KB'); };
  if (s.screen) { await p.evaluate(([n, d]) => { window.game.screen(n, d); window.game.wait(2); }, [s.screen, s.data]); await save(join(out, `${s.name}.jpg`)); await p.close(); continue; }
  // Quickly to the place, the last two seconds properly and small, so that splashes and smoke have their history, then one large picture.
  await p.evaluate(({ level, from, t, when, then = 0 }) => {
    const g = window.game, there = when ? new Function('w', `return ${when}`) : () => true, run = (s, draw) => { for (let i = 0; i < s * 30 && g.now === 'play'; i++) draw ? g.frame(1 / 30) : g.skip(1 / 30); };
    g.play(level, { seed: 2, from }); g.pilot(true, 'ace'); run(t - (when ? 0 : 2), false);
    if (when) for (let i = 0; i < 600 && g.now === 'play' && !there(g.world); i++) g.skip(1 / 30);
    run(when ? then : 2, true);
  }, s);
  if (looks) {
    const sheet = join(out, `${s.name}.png`);
    await p.evaluate(() => { window.sheet = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 }); });
    for (let i = 0; i < looks; i++) await p.evaluate((i) => { const c = window.sheet.getContext('2d'); window.game.frame(1 / 30); c.drawImage(document.querySelector('body>canvas'), (i % 4) * 480, Math.floor(i / 4) * 270, 480, 270); c.fillStyle = '#fff'; c.font = '20px sans-serif'; c.fillText(window.game.world.t.toFixed(2), (i % 4) * 480 + 200, Math.floor(i / 4) * 270 + 260); for (let k = 0; k < 10; k++) window.game.frame(1 / 30, k > 5); }, i);
    writeFileSync(sheet, Buffer.from((await p.evaluate(() => window.sheet.toDataURL())).split(',')[1], 'base64')); console.log(sheet);
  } else {
    await p.setViewportSize(LARGE); await p.waitForTimeout(200); await p.evaluate(() => window.game.frame(1 / 60));
    await save(join(out, `${s.name}.jpg`));
  }
  await p.close();
}
await b.close();
