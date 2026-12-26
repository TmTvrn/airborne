// Three guests play the first evenings with a real pointer and real keys, against the real page. No pictures, look.cjs makes those.
//   node guest.cjs novice 1      somebody who has never played: slow hands, uses a verb only after the screen has named its key, reads everything
//   node guest.cjs expert 2      somebody who knows it all and skips whatever can be skipped
//   node guest.cjs child 3       presses everything, all the time
//   node guest.cjs clock         the page in real time: from the press to the picture, from "Again" to playing
// The number is the evening. It prints every sentence with the second it came and how long it stayed, and says which stayed too short to be read.
// Only the clock of the page is driven from here. Whatever the guests do arrives as events, the way a hand would send them. DIST=folder as in look.cjs.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), path = require('path'), { buildSync } = require('esbuild');
const [, , who = 'novice', evening = '1', seed = '2'] = process.argv, TICK = 2, LIMIT = 420; // pictures between two looks · seconds after which nobody has patience
const WHO = { novice: { skill: 'clumsy', read: 2.6 }, expert: { skill: 'ace', read: 99 }, child: { skill: 'clumsy', read: 0 } }[who]; // words a second
const KEYS = { acid: 'left', goop: 'right', suck: 'KeyF', focus: 'ShiftLeft' }, FAST = 3.6; // words a second somebody reads who is busy with something else
const TOYS = ['KeyF', 'Space', 'KeyR', 'KeyM', 'KeyP', 'Escape', 'Enter', 'KeyQ', 'KeyE', 'Tab', 'ArrowLeft', 'ArrowDown', 'KeyG', 'ShiftLeft', 'KeyH', 'Digit1', 'Backspace', 'KeyC', 'AltLeft'];
const words = (s) => s.split(/\s+/).filter(Boolean).length;

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), bad = [];
  p.on('pageerror', (e) => bad.push(e.stack.slice(0, 500))); p.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
  const url = 'file://' + path.resolve(__dirname, process.env.DIST ?? 'dist', 'index.html'), open = async (ask) => { await p.goto(url + ask); await p.waitForSelector('body.ready', { state: 'attached', timeout: 60000 }); };
  await (who === 'clock' ? clock() : play());
  assert.deepEqual([...new Set(bad)], []); await b.close();

  /** Everything here happens in real time, so on a machine without a graphics card the numbers are an upper bound. */
  async function clock() {
    const t0 = Date.now(); await p.goto(url, { waitUntil: 'commit' }); await p.waitForSelector('section.title'); console.log('title', Date.now() - t0, 'ms');
    await p.waitForSelector('body.ready', { state: 'attached' }); console.log('ready', Date.now() - t0, 'ms');
    const until = async (name, press, what) => { const from = Date.now(); await press(); await p.waitForSelector(name, { timeout: 50000 }); console.log(what, Date.now() - from, 'ms'); };
    const shown = (s) => (s === 'play' ? '#hud:not([hidden]):not(.held)' : `section.${s}:not([hidden]):not(.under)`), enter = () => p.keyboard.press('Enter');
    await until(shown('story'), () => p.click('[data-first]'), 'click to story'); await until(shown('film'), enter, 'story to film'); await p.waitForTimeout(600);
    await until(shown('play'), enter, 'skipped film to play'); await p.waitForTimeout(3000);
    await until(shown('pause'), () => p.keyboard.press('Escape'), 'pause'); await until(shown('play'), () => p.click('.pause [data-do=again]'), 'start over to playing');
    await until(shown('pause'), () => p.keyboard.press('Escape'), 'pause'); await until(shown('map'), () => p.click('.pause [data-do=branch]'), 'to the branch');
    await until(shown('settings'), () => p.click('.map [data-do=settings]'), 'settings');
  }

  async function play() {
    await open(`?still&seed=${seed}`);
    await p.addScriptTag({ content: buildSync({ stdin: { contents: "export { makePilot } from './src/sim/pilot.js'", resolveDir: __dirname }, bundle: true, write: false, format: 'iife', globalName: 'Guest' }).outputFiles[0].text });
    await p.evaluate(([skill, n]) => { window.mind = window.Guest.makePilot({ skill }); window.wish = { x: 0.3, y: 0, acid: false, goop: false, suck: false, focus: false }; if (n > 1) window.game.progress(n - 1, { taught: n > 1 ? ['acid', 'goop', 'suck'] : [] }); }, [WHO.skill, +evening]);
    /** Some pictures go by. Answers what a person would see. */
    const look = (n = TICK) => p.evaluate((n) => {
      const g = window.game, text = (s) => { const el = document.querySelector(s); return el && !el.hidden && !el.closest('[hidden]') ? el.textContent.trim() : ''; };
      for (let i = 0; i < n; i++) { if (g.now === 'play') window.mind(g.world, window.wish, g.view.camera, 1 / 30); g.frame(1 / 30, false); }
      const w = g.world, focus = document.activeElement;
      return { now: g.now, wish: window.wish, t: w.t, act: w.act, state: w.state, hearts: w.health, score: w.score, eaten: w.stats?.eaten, verbs: w.stats?.verbs, keys: [...document.querySelectorAll('#hud .notice:not([hidden]) kbd')].map((k) => k.textContent),
        said: { notice: text('#hud .notice'), heading: text('#hud .heading') && [...document.querySelectorAll('#hud .heading > *')].map((x) => x.textContent).filter(Boolean).join(' / '), toast: text('.toast'), course: text('#hud .course') }, focus: focus?.closest('section') ? focus.textContent.trim() : '' };
    }, n);
    let time = 0, before = '', known = new Set(who === 'expert' || +evening > 1 ? Object.keys(KEYS) : ['acid']), distracted = 0, screens = new Set(); const held = new Set(), said = {}, short = [], chance = (() => { let s = +seed * 7919; return () => ((s = (s * 48271) % 2147483647) / 2147483647); })();
    const log = (...x) => console.log(time.toFixed(1).padStart(6), ...x);
    const press = async (a, on) => { if (held.has(a) === on) return; held[on ? 'add' : 'delete'](a); const k = KEYS[a]; if (k.length < 6 && !k.startsWith('Key')) await p.mouse[on ? 'down' : 'up']({ button: k }); else await p.keyboard[on ? 'down' : 'up'](k); };
    const drop = async () => { for (const a of [...held]) await press(a, false); };
    function listen(s) { // who said what, and for how long
      for (const [where, text] of Object.entries(s.said)) { const was = said[where]; if (was?.text === text) continue; if (was?.text) { const stayed = time - was.at, needs = words(was.text) / FAST; console.log(`${was.at.toFixed(1).padStart(6)}  ${stayed.toFixed(1).padStart(4)} s  ${where}: ${was.text}`); if (stayed + 0.15 < needs) short.push(`${where} "${was.text}" stayed ${stayed.toFixed(1)} s, reading takes ${needs.toFixed(1)}`); } said[where] = { text, at: time }; }
    }
    await look(); if (+evening > 1) await p.evaluate(() => window.game.go.branch());
    for (let k = 0; time < LIMIT; k++) {
      let s = await look(); time += TICK / 30; listen(s);
      if (s.now !== before) { log(`[${s.now}]`, s.focus); before = s.now; await drop(); screens.add(s.now); if (s.now === 'results') { log(await p.evaluate(() => document.querySelector('.results .menu').innerText.replace(/\n+/g, ' | '))); break; } }
      if (who === 'child') {
        await p.mouse.move(chance() * 1280, chance() * 720); if (chance() < 0.35) await p.mouse.down({ button: chance() < 0.6 ? 'left' : 'right' }); if (chance() < 0.4) { await p.mouse.up({ button: 'left' }); await p.mouse.up({ button: 'right' }); }
        if (chance() < 0.25) { const toy = TOYS[Math.floor(chance() * TOYS.length)]; if (chance() < 0.5) await p.keyboard.press(toy); else { await p.keyboard.down(toy); await look(3); await p.keyboard.up(toy); } }
        if (time > 150) break; continue;
      }
      if (s.now !== 'play') {
        const text = await p.evaluate(() => document.querySelector(`section.${window.game.now}`)?.innerText ?? ''), pause = who === 'expert' ? 0.3 : Math.max(1, words(text) / WHO.read);
        if (s.now === 'film' && who === 'novice') { await p.evaluate(() => { for (let i = 0; i < 6; i++) window.game.frame(0.1); }); time += 0.6 - TICK / 30; continue; } // watches it to the end
        log(`reads ${words(text)} words, ${pause.toFixed(1)} s`); await look(Math.ceil(pause * 30)); time += pause; await p.waitForTimeout(30);
        if (s.now === 'film') { await p.keyboard.press('Space'); await look(20); } else if (who === 'expert') await p.keyboard.press('Enter'); else { const box = await p.evaluate((name) => { const e = document.querySelector(`section.${name} .main, section.${name} [data-first]`) ?? document.activeElement, r = (name === 'map' ? document.activeElement : e).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, s.now); await p.mouse.move(...box); await p.mouse.click(...box); }
        continue;
      }
      for (const [a, sign] of [['acid', 'Left mouse'], ['goop', 'Right mouse'], ['suck', 'F'], ['focus', 'Shift']]) if (s.keys.includes(sign) && !known.has(a)) { known.add(a); distracted = 1; log('learns', a); }
      await p.mouse.move((s.wish.x + 1) * 640, (1 - s.wish.y) * 360);
      if ((distracted -= TICK / 30) > 0) { await drop(); continue; }
      for (const a of Object.keys(KEYS)) await press(a, known.has(a) && s.wish[a]);
    }
    const s = await look(1); console.log('\n' + JSON.stringify({ who, evening, state: s.state, t: +s.t.toFixed(0), act: s.act + 1, hearts: s.hearts, score: s.score, eaten: s.eaten, verbs: s.verbs, screens: [...screens] })); console.log(short.length ? 'TOO SHORT\n' + [...new Set(short)].join('\n') : 'everything could be read');
  }
})().catch((e) => { console.error(e.message.slice(0, 900)); process.exit(1); });
