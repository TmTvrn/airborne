// Makes the folders that go to Steam: out/Airborne-<platform>-<arch>/
//   npm run package        for this computer
//   npm run package:all    Windows, Linux (and the Steam Deck) and macOS
//   node pack.mjs win32    one of: win32 linux darwin
// Electron's own download comes from github.com the first time. Nothing is signed here, see README.md.
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';
import { icns, ico } from './icons.mjs';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, 'out'), stage = join(out, 'stage');
const CARGO = ['main.js', 'album.js', 'preload.cjs', 'fence.js', 'place.js', 'shelf.js', 'steam.js', 'icons/512.png'];
// One Mac app for both kinds of processor can only be joined on a Mac. Elsewhere there are two.
const ARCH = { win32: 'x64', linux: 'x64', darwin: process.platform === 'darwin' ? 'universal' : ['arm64', 'x64'] };
const wish = process.argv[2] ?? process.platform, platforms = wish === 'all' ? Object.keys(ARCH) : [wish];

// Only what the game needs goes along: no tools, no tests, no node_modules.
execFileSync(process.execPath, [join(here, '../build.mjs'), 'index'], { stdio: 'inherit' });
rmSync(stage, { recursive: true, force: true }); mkdirSync(join(stage, 'icons'), { recursive: true });
for (const file of CARGO) copyFileSync(join(here, file), join(stage, file));
copyFileSync(join(here, '../dist/index.html'), join(stage, 'game.html'));
const { scripts, devDependencies, ...about } = JSON.parse(readFileSync(join(here, 'package.json')));
writeFileSync(join(stage, 'package.json'), JSON.stringify(about, null, 2));
const drawing = (size) => readFileSync(join(here, `icons/${size}.png`));
writeFileSync(join(out, 'icon.ico'), ico(drawing(256))); writeFileSync(join(out, 'icon.icns'), icns(drawing(512)));

for (const platform of platforms) {
  const folders = await packager({
    dir: stage, out, platform, arch: ARCH[platform], overwrite: true, asar: true, prune: false, quiet: true,
    name: 'Airborne', executableName: platform === 'linux' ? 'airborne' : 'Airborne', appVersion: about.version, icon: join(out, 'icon'),
    electronVersion: createRequire(import.meta.url)('electron/package.json').version,
    appBundleId: 'com.tmtvrn.airborne', appCategoryType: 'public.app-category.arcade-games', appCopyright: about.author,
    win32metadata: { CompanyName: about.author, FileDescription: 'Airborne', ProductName: 'Airborne' },
  });
  for (const folder of folders) {
    chmodSync(folder, 0o755);
    // The browser's own words in fifty languages. The game never shows any of them.
    const words = join(folder, 'locales');
    if (existsSync(words)) for (const file of readdirSync(words)) if (file !== 'en-US.pak') rmSync(join(words, file));
    console.log(folder);
  }
}
