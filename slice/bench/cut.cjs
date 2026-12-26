// Is the play the same after a scene as before it? Draws one moment of an evening, plays scenes, draws the moment again and compares
// every pixel. Also counts what stays behind on the graphics card, and says what each bite of preparation costs.
//   DIST=folder node bench/cut.cjs rim won:glade boss:kite
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const ids = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 800, height: 450 } }); p.setDefaultTimeout(100000); p.on('pageerror', (e) => { process.exitCode = 1; console.log(e.stack.slice(0, 600)); });
    await p.goto('file://' + path.resolve(__dirname, '..', process.env.DIST ?? 'dist', 'index.html') + '?still&seed=2'); await p.waitForSelector('body.ready', { state: 'attached' });
    const rows = await p.evaluate(async (ids) => {
      const g = window.game, { view } = g, { renderer: R } = view, gl = R.getContext(), rows = [];
      g.play('rim'); for (let i = 0; i < 400; i++) g.step(1 / 60); g.world.shake = 0;
      const picture = () => { for (let i = 0; i < 3; i++) { view.on({ type: 'start' }, g.world); view.draw(g.world, 0); } const a = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
      picture(); const first = picture(), memory = () => `${R.info.memory.geometries} geometries, ${R.info.memory.textures} textures, ${R.info.programs.length} programs`;
      const differ = (a) => { let n = 0, most = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - first[i]); if (d) { n++; most = Math.max(most, d); } } return `${n} values differ, at most by ${most}`; };
      rows.push(`without a scene: ${differ(picture())} · ${memory()}`);
      for (let round = 0; round < 2; round++) for (const id of ids) {
        const bites = []; view.scene.prepare(id); for (let more = true; more;) { const t = performance.now(); more = view.scene.work(); bites.push(performance.now() - t); }
        let over = 0; view.scene.play(id, { onEnd: () => over++ }); let t = performance.now(); view.draw(g.world, 1 / 60); const start = performance.now() - t;
        for (let i = 0; i < 6; i++) view.draw(g.world, 0.4); view.scene.skip(); for (let i = 0; i < 5 && view.scene.active; i++) view.draw(g.world, 0.1);
        for (let i = 0; i < 8; i++) view.draw(g.world, 0.1);
        rows.push(`${id}: ${differ(picture())} · ${memory()} · longest bite ${Math.max(...bites).toFixed(0)} ms of ${bites.length}, first picture ${start.toFixed(0)} ms · ended ${over} time`);
      }
      return rows;
    }, ids);
    console.log(rows.join('\n')); if (rows.some((r) => !/: 0 values/.test(r))) process.exitCode = 1;
  } finally { await b.close(); }
})().catch((e) => { console.log(e.message.slice(0, 600)); process.exit(1); });
