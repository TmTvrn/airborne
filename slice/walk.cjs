// Plays the menus with real key, mouse and controller events and fails when anything goes wrong. No pictures, look.cjs makes those.
//   node walk.cjs keys | mouse | pad     from a fresh save through all twelve levels to the credits and home again
//   node walk.cjs moments                pausing, losing, restarting, resizing and pulling plugs at bad moments
// Levels are won by decree, so this says nothing about whether they can be won. DIST=folder reads the page from there.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), path = require('path');
const [, , what = 'keys'] = process.argv, OK = 0, BACK = 1, START = 9, HASTE = 470; // ms a results screen ignores everybody

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), bad = [];
  p.on('pageerror', (e) => bad.push(e.stack.slice(0, 500))); p.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
  await p.addInitScript(() => {
    window.pads = []; navigator.getGamepads = () => window.pads;
    window.plug = (index, id) => { window.pads[index] = { index, id, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; };
  });
  await p.goto('file://' + path.resolve(__dirname, process.env.DIST ?? 'dist', 'index.html') + '?still&seed=2'); await p.waitForSelector('body.ready', { state: 'attached', timeout: 60000 });

  const frames = (n = 2) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.game.frame(1 / 30, false); }, n), key = (code) => p.keyboard.press(code);
  const at = async (name, why) => assert.equal(await p.evaluate(() => window.game.now), name, why), now = () => p.evaluate(() => window.game.now);
  const tap = async (pad, button) => { for (const pressed of [true, false]) { await p.evaluate(([i, k, on]) => { window.pads[i].buttons[k] = { pressed: on, value: +on }; }, [pad, button, pressed]); await frames(1); } };
  const over = (state) => p.evaluate((s) => { const w = window.game.world; w.state = s; if (s === 'won') w.goals = w.level.goals.map((g) => g.id); w.events.push({ type: s }); }, state);
  /** Presses whatever has the focus, each device in its own way. */
  async function choose() {
    await p.waitForTimeout(HASTE);
    if (what === 'mouse') { const box = await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.click(...box); } else if (what === 'pad') await tap(0, OK); else await key('Enter');
    await frames();
  }

  /** Lets the last moment of an evening go by, but not the film after it: every picture of one takes its time here. */
  async function ended() { for (let k = 0; k < 200 && await now() === 'play'; k += 5) await frames(5); }
  /** A film in between is skipped with one press of anything, and is over at once. */
  async function pass() { for (let i = 0; i < 4 && await now() === 'film'; i++) { if (what === 'mouse') await p.mouse.click(400, 300); else if (what === 'pad') await tap(0, OK); else await key('Space'); await p.evaluate(() => { for (let k = 0; k < 8 && window.game.now === 'film'; k++) window.game.frame(0.1); }); } assert.notEqual(await now(), 'film', 'a film that does not end'); }

  async function journey() {
    if (what === 'pad') await p.evaluate(() => window.plug(0, 'Xbox 360 Controller'));
    await frames(); await at('title'); await choose(); await at('story');
    while (await now() === 'story') await choose();
    for (let n = 1; n <= 12; n++) {
      if (n === 2) await p.evaluate(() => window.game.go.set('films', 'never')); // the first level shows both kinds, drawing them all takes minutes here
      await pass(); await at('play', `level ${n} did not start`);
      await frames(20); await over('won'); await ended(); await pass(); await at('results');
      await choose(); while (await now() === 'story') await choose();
      if (n === 12) break;
      if (await now() === 'map') { await frames(60); await choose(); }
      await at('card', `no card after level ${n}`); await choose();
    }
    await at('credits'); await choose(); await at('title');
    assert.deepEqual(await p.evaluate(() => [Object.keys(window.game.state.levels).length, window.game.state.seen.length]), [12, 5]);
    console.log(`${what}: from the first press to the credits`);
  }

  async function moments() {
    const memory = () => p.evaluate(() => { window.game.frame(1 / 30); const { geometries, textures } = window.game.view.renderer.info.memory; return { geometries, textures }; });
    const clock = () => p.evaluate(() => [window.game.world.t, window.game.world.shots.length, window.game.world.belly.list.length]);
    // A pause while a Return is in the air: nothing moves, and it flies on afterwards.
    await p.evaluate(() => { const g = window.game; g.progress(7); g.play('roofs', { seed: 2 }); g.watch(12, 'human'); g.pilot(false); g.world.health = 6; g.world.belly.list = ['runner', 'captain', 'runner', 'glider']; g.world.belly.ready = true; });
    await p.mouse.move(800, 300); await p.keyboard.down('Space'); await frames(50); await p.keyboard.up('Space'); await frames(5);
    const before = await clock(); assert.equal(before[2], 0, 'the Return did not start');
    await key('Escape'); await at('pause'); await frames(60); assert.deepEqual(await clock(), before); await key('KeyP'); await at('play', 'P did not close the pause');
    // Losing the window while a key is held must not leave it held.
    await p.keyboard.down('Space'); await frames(9); await p.evaluate(() => dispatchEvent(new Event('blur'))); await at('pause'); await p.keyboard.up('Space'); await key('Escape'); await frames(); assert.equal(await p.evaluate(() => window.game.input.goop), false);
    // M and Escape in every menu.
    for (const name of ['title', 'map', 'card', 'pantry', 'story', 'help', 'settings', 'credits', 'shelf']) { await p.evaluate((n) => window.game.screen(n), name); await frames(); await key('KeyM'); assert.equal(await p.evaluate(() => window.game.state.settings.muted), true, name); await key('KeyM'); await key('Escape'); await frames(); }
    // Forgetting everything needs two presses, also in the middle of an evening.
    await p.evaluate(() => { window.game.play('rim', { seed: 2 }); window.game.go.pause(); window.game.go.settings(); }); await frames();
    for (const left of [7, 0]) { await p.click('.settings [data-do=forget]'); assert.equal(await p.evaluate(() => Object.keys(window.game.state.levels).length), left); } await at('title');
    // Every size while playing.
    await p.evaluate(() => window.game.play('rim', { seed: 2 }));
    for (const [width, height] of [[960, 540], [1920, 800], [1024, 768], [1280, 720]]) { await p.setViewportSize({ width, height }); await frames(3); assert.deepEqual(await p.evaluate(() => { const r = window.game.view.renderer.domElement.getBoundingClientRect(); return [r.width, r.height]; }), [width, height]); }
    // One film first: it keeps its puppets, and a software renderer thinks about its last picture for longer than the results are deaf.
    await over('lost'); await ended(); await pass(); await at('results'); await p.waitForTimeout(HASTE); await key('Enter'); await frames(); await at('play');
    // Losing and starting over, again and again.
    const first = await memory();
    for (let i = 0; i < 10; i++) { await over('lost'); await ended(); await key('Escape'); await at('results', 'an Escape from the fight skipped the results'); await p.waitForTimeout(HASTE); await key('Enter'); await frames(); await at('play'); }
    for (let i = 0; i < 10; i++) { await key('Escape'); await p.evaluate(() => document.querySelector('.pause [data-do=again]').click()); await frames(); await at('play'); }
    assert.deepEqual(await memory(), first, 'every start leaves something behind');
    // Two controllers, and one of them is pulled out.
    await p.evaluate(() => { window.plug(0, 'Xbox 360 Controller'); window.plug(1, 'DualSense 054c'); }); await frames();
    await tap(0, START); await at('pause'); await tap(1, BACK); await at('play'); await p.evaluate(() => { window.pads.length = 1; }); await frames(); await at('pause', 'the controller in use was pulled out');
    // The practice corner survives a look at another window and gives the evening back.
    await p.evaluate(() => window.game.go.practice()); await frames(9); await p.evaluate(() => dispatchEvent(new Event('blur'))); await at('play'); await tap(0, START); await at('pause');
    console.log('moments: nothing fell over');
  }

  await (what === 'moments' ? moments : journey)();
  assert.deepEqual([...new Set(bad)], []); await b.close();
})().catch((e) => { console.error(e.message.slice(0, 900)); process.exit(1); });
