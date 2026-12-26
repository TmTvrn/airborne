// Pictures without a screen. walk.cjs next to it presses every button and makes no pictures.
//   node look.cjs smoke                                    plays with the real page, fails on any page error
//   node look.cjs game out/a.png 25 "optional code"        level 1 after 25 seconds of the pilot (0: the title)
//   node look.cjs level out/a.png tower 25 "optional code" any level after some seconds of the pilot
//   node look.cjs screen out/a.png map '"loom"' 7          any screen: title map card pantry story help settings pause results offer credits, cabinet photo,
//                                                          with its data as JSON, as if the first 7 levels were done
//   node look.cjs film out/f.png rim 3,8,14 "code"         the same evening at several moments: out/f-3.png, out/f-8.png ... ("" for the code: an ace plays)
//   node look.cjs words rim 120 clumsy                     no picture: what the play screen says and when, and whether two of its texts ever touch
//   node look.cjs actor out/b.png "kind=brute&yaw=.6&t=1" ["kind=..." ...]   several bench views side by side
//   SIZE=1280x720 before any of them sets the window, DIST=folder reads the pages from there (see build.mjs)
//
// The page itself: ?level=id starts a level at once (&mode=ferocious &kit=mint,dough &from=2 &seed=3), ?watch lets the pilot play.
// ?still stops the clock and hands over window.game:
//   play(levelId, { mode, kit, from, seed, endless })   screen(name, data)   progress(levelsDone)
//   watch(seconds, 'ace'|'human'|'clumsy')   wait(seconds)   frame(dt)   world   state   now (the open screen)   go (every button)   step(dt, false): the rules alone
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), page = (n) => 'file://' + path.resolve(__dirname, process.env.DIST ?? 'dist', n), [W, H] = (process.env.SIZE ?? '1600x900').split('x').map(Number);
(async () => {
  const [what, out, ...rest] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), bad = [];
  const open = async (url, w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => bad.push(e.stack.slice(0, 500))); p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 400))); await p.goto(url); await p.waitForSelector('body.ready', { state: 'attached', timeout: 90000 }); return p; };
  const shoot = async (level, seconds, code) => {
    const p = await open(page('index.html') + '?still&seed=2', W, H);
    await p.evaluate(([id, s]) => { if (id) window.game.play(id); if (s) window.game.watch(s); else window.game.frame(1 / 30); }, [level, +seconds]);
    if (code) await p.evaluate(code);
    await p.screenshot({ path: out, timeout: 80000, animations: 'disabled' });
  };
  if (out && what !== 'words') fs.mkdirSync(path.dirname(out), { recursive: true });
  if (what === 'smoke') { const p = await open(page('index.html') + '?still&seed=2', 960, 540); await p.evaluate(() => { for (const s of [2, 12, 12, 12]) window.game.watch(s); }); console.log('smoke', await p.evaluate(() => { const i = window.game.view.renderer.info.render; return `${window.game.world.state} act ${window.game.world.act + 1}, ${window.game.world.foes.length} enemies, ${i.calls} draws, ${i.triangles} triangles`; })); }
  if (what === 'game') await shoot(+rest[0] ? 'rim' : null, rest[0], rest[1]);
  if (what === 'level') await shoot(rest[0], rest[1] ?? 0, rest[2]);
  if (what === 'screen') { const p = await open(page('index.html') + '?still&seed=2', W, H); await p.evaluate(([name, data, done]) => { if (done) window.game.progress(+done); window.game.screen(name, data ? JSON.parse(data) : undefined); window.game.wait(name === 'results' ? 5 : 2); }, rest);await p.screenshot({ path: out, timeout: 80000, animations: 'disabled' }); }
  if (what === 'film') {
    const [level, moments, code] = rest, p = await open(page('index.html') + '?still&seed=2', W, H);
    await p.evaluate(([id, c]) => { window.game.play(id); if (c) (0, eval)(c); }, [level, code]);
    let at = 0;
    for (const t of moments.split(',').map(Number)) { await p.evaluate((s) => window.game.watch(s), t - at); at = t; await p.screenshot({ path: out.replace(/\.png$/, `-${t}.png`), timeout: 80000, animations: 'allow' }); }
  }
  if (what === 'words') {
    const p = await open(page('index.html') + '?still&seed=2', W, H), [seconds = 120, skill = 'human', from = 0] = rest;
    console.log((await p.evaluate(([id, s, skill, from]) => {
      const g = window.game, names = ['.vitals', '.gust', '.tally', '.chain', '.boss', '.heading', '.charge', '.notice', '.course', '.toast'], all = names.map((n) => document.querySelector(n)), out = [], said = names.map(() => ['', 0]), touch = new Set();
      g.pilot(true, skill); g.play(id, { from: +from, seed: 2 });
      for (let t = 0; t < s && g.now === 'play'; t += 1 / 30) {
        g.skip(1 / 30);
        const seen = all.map((el) => (el.hidden ? null : el.getBoundingClientRect()));
        names.forEach((n, i) => {
          if (['.notice', '.heading', '.course', '.toast'].includes(n)) { const text = seen[i] ? all[i].textContent : ''; if (text !== said[i][0]) { if (said[i][0]) out.push(`${said[i][1].toFixed(1).padStart(6)}  ${(t - said[i][1]).toFixed(1).padStart(4)} s  ${n.slice(1)}: ${said[i][0]}`); said[i] = [text, t]; } }
          for (let k = 0; k < i; k++) { const a = seen[i], b = seen[k]; if (a && b && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) touch.add(`${n} touches ${names[k]}`); }
          const r = seen[i]; if (r && n !== '.course' && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)) touch.add(`${n} leaves the picture`);
        });
      }
      return [...out, `${g.world.state} after ${g.world.t.toFixed(0)} s in act ${g.world.act + 1}`, ...touch];
    }, [out, +seconds, skill, from])).join('\n'));
  }
  if (what === 'actor') { const n = rest.length, p = await b.newPage({ viewport: { width: 560 * n, height: 620 } }); await p.setContent(`<body style="margin:0;display:flex">${(await Promise.all(rest.map(async (q) => { const x = await open(page('actor.html') + '?' + q, 560, 620), s = await x.screenshot(); await x.close(); return `<img src="data:image/png;base64,${s.toString('base64')}">`; }))).join('')}`); await p.screenshot({ path: out }); }
  await b.close(); if (bad.length) { console.log('PAGE ERRORS\n' + [...new Set(bad)].join('\n')); process.exit(1); } if (out && what !== 'words') console.log(out);
})().catch((e) => { console.log(e.message.slice(0, 600)); process.exit(1); });
