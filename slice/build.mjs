// Every page is one file without outside parts: dist/index.html is the game, dist/<bench>.html the benches.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
const here = new URL('.', import.meta.url).pathname, jobs = [['index', 'src/main.js'], ...readdirSync(here + 'bench').filter((f) => f.endsWith('.js')).map((f) => [f.slice(0, -3), 'bench/' + f])], only = process.argv[2];
mkdirSync(here + 'dist', { recursive: true });
for (const [name, entry] of jobs) {
  if (only && only !== name) continue;
  const { outputFiles } = await build({ entryPoints: [here + entry], bundle: true, minify: true, write: false, format: 'esm', target: 'es2022', nodePaths: [here + 'node_modules'] });
  const code = outputFiles[0].text.replaceAll('</script', '<\\/script'), page = readFileSync(here + 'page.html', 'utf8').replace('<!--CODE-->', () => `<script type="module">${code}</script>`);
  writeFileSync(`${here}dist/${name}.html`, page); console.log(`dist/${name}.html`, Math.round(page.length / 1024), 'KB');
}
