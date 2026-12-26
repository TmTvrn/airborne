// A whole evening on one sheet: six moments of a level, busy and quiet ones, played by a pilot.
//   node bench/reel.cjs out/reel rim,parcel [human]        out/reel/rim-1.jpg ... rim-6.jpg at 1600x900 and out/reel/rim.jpg with all six
//   AT=12,40 node bench/reel.cjs out/reel rim              these seconds instead of the chosen ones
// The first pass plays without a picture and notes how much is going on. The second one stops at the moments worth seeing.
// DIST=folder reads the page from there.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const [out = 'out/reel', levels = 'rim', skill = 'human'] = process.argv.slice(2), root = path.resolve(__dirname, '..', process.env.DIST ?? 'dist');

/** Plays on to second `until` with every frame moved but none drawn except the last few. Returns how busy each second was. */
function play([id, skill, until, draw]) {
  const g = window.game, R = g.view.renderer; window.drawn ??= R.render.bind(R);
  if (id) { g.pilot(true, skill); g.play(id, { seed: 2 }); window.reel = 0; }
  const busy = []; R.render = () => {};
  while (window.reel < until && g.now === 'play') {
    const w = g.world; if (draw && until - window.reel < 0.05) R.render = window.drawn;
    if (w.offer) w.pick(w.offer[0].id ?? w.offer[0]);
    w.health = Math.max(w.health, 3); (draw ? g.frame : g.skip)(1 / 30); window.reel += 1 / 30;
    const s = Math.floor(window.reel); busy[s] = Math.max(busy[s] ?? 0, w.foes.length + w.throws.length * 2 + w.shots.length + w.events.length / 2);
  }
  R.render = window.drawn; if (draw) g.view.renderer.render(g.view.scene, g.view.camera); return busy;
}
/** Two early, the two busiest and the two quietest of what is left, never closer than six seconds. */
function choose(busy) {
  const at = [4], far = (s) => at.every((x) => Math.abs(x - s) > 6), order = busy.map((n, s) => [n, s]).filter(([, s]) => s > 8 && s < busy.length - 2).sort((a, b) => b[0] - a[0]);
  const take = (list, n) => { for (const [, s] of list) if (n && far(s)) { at.push(s); n--; } };
  take(order, 3); take([...order].reverse(), 2); return at.sort((a, b) => a - b);
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.setDefaultTimeout(100000); p.on('pageerror', (e) => { bad++; console.log(e.stack.slice(0, 500)); });
    await p.goto('file://' + root + '/index.html?still&seed=2'); await p.waitForSelector('body.ready', { state: 'attached' });
    for (const id of levels.split(',')) {
      const at = process.env.AT?.split(',').map(Number) ?? choose(await p.evaluate(play, [id, skill, 200, false])), shots = [];
      for (const [i, t] of at.entries()) { await p.evaluate(play, [i ? null : id, skill, t, true]); const file = `${out}/${id}-${i + 1}.jpg`; await p.screenshot({ path: file, type: 'jpeg', quality: 88, animations: 'allow' }); shots.push(fs.readFileSync(file).toString('base64')); }
      const s = await b.newPage({ viewport: { width: 1600, height: 450 * Math.ceil(at.length / 2) } });
      await s.setContent(`<body style="margin:0;display:grid;grid-template-columns:800px 800px;font:700 16px sans-serif">${shots.map((x, i) => `<div style="position:relative;height:450px"><img width=800 src="data:image/jpeg;base64,${x}"><b style="position:absolute;left:4px;bottom:4px;background:#fff">${i + 1} · ${at[i]} s</b></div>`).join('')}`);
      await s.screenshot({ path: `${out}/${id}.jpg`, type: 'jpeg', quality: 88 }); await s.close(); console.log(id, at.join(' '));
    }
  } finally { await b.close(); }
  if (bad) process.exitCode = 1;
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1); });
