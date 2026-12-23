// Static site build: one minified, content-hashed script and stylesheet plus a content-hashed asset
// directory, so a deploy can never serve a mix of old and new files.
//
//   node scripts/build.mjs          production build into dist/ (no QA bridge)
//   node scripts/build.mjs --dev    watch and serve build/dev on http://localhost:4173 (QA bridge on)
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const DEV_PORT = 4173;

function assetDirName() {
  const hash = createHash('sha256');
  const dir = join(root, 'assets');
  for (const name of readdirSync(dir).sort()) hash.update(name).update(readFileSync(join(dir, name)));
  return `assets-${hash.digest('hex').slice(0, 8)}`;
}

/** Copies the assets and writes index.html pointing at the built files. */
function writePage(outDir, assetDir, outputs) {
  cpSync(join(root, 'assets'), join(outDir, assetDir), { recursive: true });
  const names = Object.keys(outputs).map(p => basename(p));
  const output = ext => {
    const name = names.find(n => n.endsWith(ext));
    if (!name) throw new Error(`Build produced no ${ext} file`);
    return name;
  };
  // SITE_URL (set by the deploy workflow) makes the social preview image an absolute URL.
  const siteUrl = process.env.SITE_URL ? process.env.SITE_URL.replace(/\/?$/, '/') : './';
  const values = { SITE_URL: siteUrl, ASSET_DIR: `${assetDir}/`, STYLES: output('.css'), SCRIPT: output('.js') };
  const html = readFileSync(join(root, 'index.html'), 'utf8').replace(/%([A-Z_]+)%/g, (token, key) => values[key] ?? token);
  writeFileSync(join(outDir, 'index.html'), html);
}

function options(outDir, assetDir, { qa, dev }) {
  return {
    absWorkingDir: root,
    entryPoints: { main: 'src/main.ts', styles: 'styles.css' },
    outdir: outDir,
    entryNames: dev ? '[name]' : '[name]-[hash]',
    bundle: true,
    format: 'esm',
    target: 'es2022',
    minify: !dev,
    sourcemap: dev || qa,
    metafile: true,
    define: { __QA__: String(qa), __ASSET_DIR__: JSON.stringify(`./${assetDir}/`) },
    logLevel: 'warning'
  };
}

/** One-off build into `outDir` (replaced). `qa` includes the `window.__airborne` test bridge. */
export async function build({ outDir = join(root, 'dist'), qa = false } = {}) {
  rmSync(outDir, { recursive: true, force: true });
  const assetDir = assetDirName();
  const result = await esbuild.build(options(outDir, assetDir, { qa, dev: false }));
  writePage(outDir, assetDir, result.metafile.outputs);
}

async function serve() {
  const outDir = join(root, 'build', 'dev');
  rmSync(outDir, { recursive: true, force: true });
  const assetDir = assetDirName();
  const page = { name: 'page', setup: b => b.onEnd(r => { if (r.metafile) writePage(outDir, assetDir, r.metafile.outputs); }) };
  const context = await esbuild.context({ ...options(outDir, assetDir, { qa: true, dev: true }), plugins: [page] });
  await context.watch();
  await context.serve({ servedir: outDir, port: DEV_PORT });
  console.log(`Airborne! dev server: http://localhost:${DEV_PORT}/`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await (process.argv.includes('--dev') ? serve() : build());
}
