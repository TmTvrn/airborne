// Run from slice after npm run build, with the same Playwright install as look.cjs.
// In still mode, UI events are real. The harness steps the clock and stages both endings.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e);
  });
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  p.setDefaultTimeout(90000);
  await p.goto('file://' + path.resolve('dist/index.html') + '?still&seed=3');
  await p.waitForSelector('body.ready', { state: 'attached' });
  const draw = () => p.evaluate(() => game.frame(0.03));
  const shot = (name) => p.screenshot({ path: 'out/ui-' + name + '.png' });
  const state = async (name) => assert.equal(await p.isVisible('#ui .' + name), true, name);
  const click = async (btn) => {
    await p.locator('section:visible [data-do="' + btn + '"]').click();
    await draw();
  };
  const press = async (key) => {
    await p.keyboard.press(key);
    await draw();
  };
  const checkFit = async () =>
    assert.deepEqual(
      await p.evaluate(() =>
        [...document.querySelectorAll('#ui button,#ui h1,#ui h2,#ui .bar,#ui .controls,#ui .patch')]
          .filter((el) => {
            const { x, y, right, bottom, width } = el.getBoundingClientRect();
            return width && (x < 0 || y < 0 || right > innerWidth || bottom > innerHeight);
          })
          .map((el) => el.className + el.innerText),
      ),
      [],
    );
  await draw();
  await state('title');
  await shot('title');
  for (const [width, height] of [
    [959, 600],
    [960, 540],
    [1024, 768],
    [1680, 720],
    [1440, 810],
  ]) {
    await p.setViewportSize({ width, height });
    await checkFit();
    if (width === 1024 || width === 1680) await shot('title' + width);
    await p.locator('[data-do=help]').click();
    await state('help');
    await checkFit();
    if (width === 1440) {
      await p.mouse.move(710, 360);
      const mode = () => p.locator('.help').getAttribute('data-mode');
      await p.mouse.down();
      assert.equal(await mode(), 'acid');
      await shot('help');
      await p.mouse.up();
      await p.mouse.down({ button: 'right' });
      assert.equal(await mode(), 'goop');
      await p.mouse.up({ button: 'right' });
      assert.equal(await mode(), 'lob');
      await p.keyboard.down('Space');
      assert.equal(await mode(), 'goop');
      await p.keyboard.up('Space');
      assert.equal(await mode(), 'lob');
      await p.keyboard.down('f');
      assert.equal(await mode(), 'suck');
      await p.keyboard.up('f');
      assert.equal(await mode(), '');
      await p.keyboard.down('Shift');
      assert.equal(await mode(), 'focus');
      await p.keyboard.up('Shift');
      assert.equal(await mode(), '');
      assert.ok(await p.evaluate(() => game.world.state === 'title' && !game.input.focus && !game.input.suck && !game.input.goop && !game.input.acid));
    }
    await p.keyboard.press('Escape');
    await state('title');
  }
  console.log('Title, controls, Back, bounds passed');
  await click('start');
  await state('vitals');
  await p.keyboard.down('Shift');
  await draw();
  await state('sight');
  await press('Escape');
  await p.keyboard.up('Shift');
  assert.ok(await p.evaluate(() => !game.world.nose.focus && !game.input.focus));
  await state('pause');
  await checkFit();
  await press('m');
  assert.equal(await p.innerText('[data-do=sound]'), 'Sound off · M');
  await click('sound');
  assert.equal(await p.innerText('[data-do=sound]'), 'Sound on · M');
  await shot('pause');
  await click('resume');
  await state('wave');
  await press('p');
  await click('start');
  await p.mouse.move(720, 440);
  await p.mouse.down();
  await draw();
  assert.ok(await p.evaluate(() => game.world.nose.spray));
  await p.mouse.up();
  await p.keyboard.down('Space');
  await draw();
  assert.ok(await p.evaluate(() => game.world.nose.charge > 0));
  await p.keyboard.up('Space');
  await p.keyboard.down('f');
  await draw();
  assert.ok(await p.evaluate(() => game.world.nose.suck > 0));
  await p.keyboard.up('f');
  await p.evaluate(() => {
    const w = game.world;
    w.nose.dry = true;
    w.nose.wet = 0.1;
    w.health = 2;
    game.frame(0.03);
  });
  await state('alarm');
  await shot('dry');
  assert.equal(await p.innerText('.alarm'), 'Acid refilling');
  await p.evaluate(() => {
    game.world.call('glider', 1);
    game.frame(0.03);
  });
  await checkFit();
  await state('alarm');
  assert.equal(await p.innerText('.alarm'), 'Glider lining up!');
  await p.evaluate(() => {
    const dive = game.world.spawn('glider');
    dive.s = 'dive';
    game.frame(0.03);
  });
  assert.equal(await p.innerText('.alarm'), 'Glider dive!');
  console.log('Play, pause, controls, HUD passed');
  for (const s of ['won', 'lost']) {
    await p.evaluate((s) => {
      let w = game.world;
      w.state = s;
      w.stats = { eaten: 22, melted: 38, hits: 4 };
      w.tell(s);
      game.frame(0.02);
    }, s);
    await state(s);
    await shot(s);
    await checkFit();
    assert.match(await p.innerText('.' + s + ' .sum'), /22/);
    await click('start');
    await state('vitals');
    assert.equal(await p.locator('#hp .out').count(), 0);
  }
  console.log('Results, replay, reset passed', errors);
  assert.deepEqual(errors, []);
  await browser.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
