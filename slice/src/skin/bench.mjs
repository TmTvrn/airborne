// Build the standalone bench from slice/ with node src/skin/bench.mjs
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
const { outputFiles } = await build({
  entryPoints: ['src/skin/samples.js'], bundle: true, write: false, minify: true, format: 'esm',
});
mkdirSync('dist', { recursive: true });
writeFileSync('dist/skin.html', `<!doctype html><meta charset="utf-8"><title>Airborne • Material studies</title>
<style>body{margin:0;background:#20182c;color:#eee0d4;font:600 2vmin system-ui}canvas{display:block;margin:auto}
#names{position:fixed;inset:0;margin:auto;display:grid;grid-template-columns:repeat(2,1fr);pointer-events:none}
b{align-self:center;padding-left:1em;text-transform:capitalize}</style><div id="names"></div>
<script type="module">${outputFiles[0].text.replaceAll('</script','<\\/script')}</script>`);
