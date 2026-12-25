// Pictures without a screen.
//   node look.cjs smoke                                    plays with the real page, fails on any page error
//   node look.cjs game out/a.png 25 "optional code"        the game after 25 seconds of the pilot
//   node look.cjs actor out/b.png "kind=brute&yaw=.6&t=1" ["kind=..." ...]   several bench views side by side
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), page = (n) => 'file://' + path.join(__dirname, 'dist', n);
(async () => {
  const [what, out, ...rest] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), bad = [];
  const open = async (url, w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 400))); await p.goto(url); await p.waitForSelector('body.ready', { state: 'attached', timeout: 90000 }); return p; };
  if (out) fs.mkdirSync(path.dirname(out), { recursive: true });
  if (what === 'smoke') { const p = await open(page('index.html') + '?still&seed=2', 960, 540); await p.evaluate(() => { for (const s of [2, 12, 12, 12]) window.game.watch(s); }); console.log('smoke', await p.evaluate(() => { const i = window.game.view.renderer.info.render; return `${window.game.world.state} act ${window.game.world.act + 1}, ${window.game.world.foes.length} enemies, ${i.calls} draws, ${i.triangles} triangles`; })); }
  if (what === 'game') { const p = await open(page('index.html') + '?still&seed=2', 1600, 900); if (+rest[0]) await p.evaluate((s) => window.game.watch(s), +rest[0]); else await p.evaluate(() => window.game.frame(1 / 30)); if (rest[1]) await p.evaluate(rest[1]); await p.screenshot({ path: out }); }
  if (what === 'actor') { const n = rest.length, p = await b.newPage({ viewport: { width: 560 * n, height: 620 } }); await p.setContent(`<body style="margin:0;display:flex">${(await Promise.all(rest.map(async (q) => { const x = await open(page('actor.html') + '?' + q, 560, 620), s = await x.screenshot(); await x.close(); return `<img src="data:image/png;base64,${s.toString('base64')}">`; }))).join('')}`); await p.screenshot({ path: out }); }
  await b.close(); if (bad.length) { console.log('PAGE ERRORS\n' + [...new Set(bad)].join('\n')); process.exit(1); } if (out) console.log(out);
})().catch((e) => { console.log(e.message.slice(0, 600)); process.exit(1); });
