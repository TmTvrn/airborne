// From slice, run after npm run build with the same Playwright setup as look.cjs.
// Drive the simulation between the captures, but send real pointer and Shift events.
const { chromium } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.setDefaultTimeout(120000);
    await page.goto('file://' + path.resolve('dist/index.html') + '?still&seed=3');
    await page.waitForSelector('body.ready', { state: 'attached' });
    fs.mkdirSync('out/longshot', { recursive:true });
    const shot = async name => {
      await page.screenshot({ path: 'out/longshot/' + name + '.png' });
      console.log(name, await page.evaluate(() => {
        const { calls, triangles } = game.view.renderer.info.render;
        return { calls, triangles, bodies:game.view.bodies.size };
      }));
    };
    const advance = frames => page.evaluate(frames => {
      const { world, input, view } = game;
      for (let i = 1; i < frames; i++) world.step(1/60, input, view.camera, innerWidth, innerHeight);
      game.frame(1/60);
    }, frames);
    const start = () => page.evaluate(() => game.go.start());
    await start();
    await advance(46);
    const pos = await page.evaluate(() => {
      const p = game.world.foes[0].p.clone().project(game.view.camera);
      return [(p.x+1)*innerWidth/2, (1-p.y)*innerHeight/2];
    });
    await page.mouse.move(...pos);
    await page.keyboard.down('Shift');
    await advance(44);
    assert.equal(await page.innerText('.sight span'), 'Hauler · Far · Release');
    assert.ok(!await page.isVisible('.notice'));
    await shot('lock');
    await page.keyboard.up('Shift');
    await advance(1);
    assert.equal(await page.innerText('.notice'), 'Drop prevented!');
    assert.equal(await page.evaluate(() => game.world.stats.intercepts), 1);
    await shot('intercept');

    await start();
    await advance(389);
    assert.equal(await page.innerText('.alarm'), 'Hauler dropping a Ram!');
    await shot('warning');
    await advance(76);
    assert.ok(await page.evaluate(() => game.world.foes.some(e => e.kind === 'ram' && e.s === 'drop')));
    await shot('drop');
    await advance(302);
    assert.equal(await page.innerText('.alarm'), 'Ram firing!');
    await shot('cannon');

    // A restart must replace the body even when its numerical ID is reused.
    await start();
    await page.evaluate(() => {
      const w = game.world;
      w.act = 2;
      w.events = w.events.filter(e => e.type === 'start');
    });
    await advance(94);
    assert.equal(await page.innerText('.alarm'), 'Glider lining up!');
    assert.deepEqual(await page.evaluate(() => [...game.view.bodies.values()].map(b => b.root.name)), ['glider','glider']);
    await shot('gliders');
    assert.equal(await page.evaluate(() => game.view.renderer.getContext().getError()), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
