// Paints the pictures Steam asks for into store/capsules/, and the icon of the program.
//   node store/art.mjs            all of them
//   node store/art.mjs header     one of them (header small main vertical library hero page logo icon)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { browser } from './browser.mjs';

const here = dirname(fileURLToPath(import.meta.url)), only = process.argv[2], LARGEST = 600e3;
const { outputFiles } = await build({ entryPoints: [join(here, 'easel.js')], bundle: true, write: false, format: 'iife' });
const b = await browser(), page = await b.newPage();
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await page.setContent('<body></body>'); await page.addScriptTag({ content: outputFiles[0].text });
mkdirSync(join(here, 'capsules'), { recursive: true });

const bytes = (url) => Buffer.from(url.split(',')[1], 'base64');
function keep(file, data) { writeFileSync(file, data); console.log(file, Math.round(data.length / 1000), 'KB'); }
const wanted = (name) => !only || only === name;

for (const name of await page.evaluate(() => easel.names)) if (wanted(name)) {
  // As good as it can be and still under the limit.
  const url = await page.evaluate(([n, most]) => { const c = easel.capsule(n); for (let q = 0.95; ; q -= 0.04) { const u = c.toDataURL('image/jpeg', q); if (u.length * 0.75 < most || q < 0.5) return u; } }, [name, LARGEST]);
  keep(join(here, 'capsules', `${name}.jpg`), bytes(url));
}
if (wanted('logo')) keep(join(here, 'capsules/logo.png'), bytes(await page.evaluate(() => easel.logo(1280).toDataURL())));
if (wanted('icon')) for (const size of [256, 512]) keep(join(here, `../desktop/icons/${size}.png`), bytes(await page.evaluate((s) => easel.icon(s).toDataURL(), size)));
await b.close();
