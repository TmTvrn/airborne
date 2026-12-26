// Scenes as strips: eight pictures of each, evenly spread, twelve poses a second in between, one sheet per scene.
//   node bench/scenes.cjs out/scenes/a rim cellar boss:tower         sheets named after the scenes
//   AT=1.2,3 node bench/scenes.cjs out/scenes/a rim                  only these seconds, in full size, one file each
//   PICTURES=12 COLS=4 change the sheet · DIST=folder reads the page from there
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const [out, ...ids] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); let bad = 0; p.setDefaultTimeout(100000);
    p.on('pageerror', (e) => { bad++; console.log(e.stack.slice(0, 600)); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log(m.text().slice(0, 600)); } });
    await p.goto('file://' + path.resolve(__dirname, '..', process.env.DIST ?? 'dist', 'index.html') + '?still&seed=2'); await p.waitForSelector('body.ready', { state: 'attached' });
    fs.mkdirSync(out, { recursive: true });
    const only = process.env.AT?.split(',').map(Number) ?? null, n = Number(process.env.PICTURES ?? 8), cols = Number(process.env.COLS ?? 2);
    for (const id of ids) {
      const urls = await p.evaluate(async ([id, only, n, cols]) => {
        const g = window.game, s = g.view.scene, R = g.view.renderer, render = R.render.bind(R), draw = g.view.draw;
        if (!s.play(id)) throw new Error('no scene ' + id);
        const all = only ?? Array.from({ length: n }, (_, i) => (i + 0.5) * s.seconds / n), pictures = [];
        // Everything in between is played without a picture, so springs swing as they would.
        for (let t = 0, i = 0; i < all.length; ) { const next = Math.min(all[i], t + 1 / 12), see = next === all[i]; R.render = see ? render : () => {}; draw({ state: 'title' }, next - t); t = next; if (see) { pictures.push(await createImageBitmap(R.domElement)); i++; } }
        R.render = render; const stats = `${R.info.render.triangles} triangles`; s.stop();
        const sheet = document.createElement('canvas'), c = sheet.getContext('2d'), urls = [], W = only ? 1600 : 1600 / cols, H = W * 9 / 16;
        if (only) for (const x of pictures) { sheet.width = 1600; sheet.height = 900; c.drawImage(x, 0, 0); urls.push(sheet.toDataURL('image/jpeg', 0.9)); }
        else { sheet.width = 1600; sheet.height = H * Math.ceil(n / cols); pictures.forEach((x, i) => { c.drawImage(x, (i % cols) * W, Math.floor(i / cols) * H, W, H); c.fillStyle = '#fff'; c.font = '700 16px sans-serif'; c.fillText(all[i].toFixed(1), (i % cols) * W + 8, Math.floor(i / cols) * H + 20); }); urls.push(sheet.toDataURL('image/jpeg', 0.88)); }
        return urls;
      }, [id, only, n, cols]);
      urls.forEach((url, i) => { const file = path.join(out, id.replace(':', '-') + (only ? `-${only[i]}` : '') + '.jpg'); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file); });
    }
    if (bad) process.exitCode = 1;
  } finally { await b.close(); }
})().catch((e) => { console.log(e.message.slice(0, 600)); process.exit(1); });
