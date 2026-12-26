// One moment, frame by frame: the game steps at 1/60 and every asked frame is cut out and pasted into one sheet.
//   node bench/strip.cjs out/a.png '{"level":"rim","kinds":[["brute",0,24]],"do":"goop","frames":[0,4,8,16,30,50],"at":[24,2,0],"wide":26}' ['{...}' ...]
// kinds   [kind, angle, distance, fields?]: an empty clearing with only these in it          before  seconds before anything is done
// do      goop acid snipe suck return bomb throw none, or any code with g (window.game), w (the world), e (the first foe), f (the frame)
// at      the point of the clearing in the middle of the cut, or "nose"     wide  how many units it shows from left to right, 0 for the whole picture
// DIST=folder reads the page from there.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const [out, ...jobs] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); let bad = 0; p.setDefaultTimeout(100000); p.on('pageerror', (e) => { bad++; console.log(e.stack.slice(0, 500)); });
    await p.goto('file://' + path.resolve(__dirname, '..', process.env.DIST ?? 'dist', 'index.html') + '?still&seed=2'); await p.waitForSelector('body.ready', { state: 'attached' });
    for (const [n, job] of jobs.entries()) {
      const url = await p.evaluate(async (o) => {
        const g = window.game, R = g.view.renderer, render = R.render.bind(R), sheet = document.createElement('canvas'), cols = o.cols ?? 3, frames = o.frames, W = 1600 / cols, H = o.wide === 0 ? W * 9 / 16 : (o.tall ?? 440); sheet.width = 1600; sheet.height = H * Math.ceil(frames.length / cols); const c = sheet.getContext('2d');
        g.pilot(false); g.play(o.level ?? 'rim', { seed: 2 }); R.render = () => {}; let w = g.world; w.maxHealth = w.health = 99;
        // Nobody else comes: the program only has somebody very late.
        for (const a of w.level.acts) a.list = [[1e6, 'floater', 1]]; g.play(o.level ?? 'rim', { seed: 2 }); w = g.world; w.maxHealth = w.health = 99; g.frame(1 / 60);
        const own = (o.kinds ?? []).map(([kind, a, d, more]) => { const e = w.spawn(kind, { a, d, s: 'in', stop: d, hold: d, ...more }); if (more?.y) e.y = more.y; return e; }), e = own[0], V = g.view.camera.position.constructor;
        const point = (p) => { const q = new V(...p).project(g.view.camera); return [(q.x + 1) * 800, (1 - q.y) * 450]; }, input = g.input;
        const aim = (t) => { const q = t.p ? t.p.clone() : new V(...t); q.project(g.view.camera); input.x = q.x; input.y = q.y; };
        const verbs = {
          goop: (f) => { const n = 10; input.goop = f < n; if (f < n) w.nose.charge = Math.max(w.nose.charge, .95); }, acid: () => { input.acid = true; }, suck: () => { input.suck = true; },
          snipe: (f) => { input.focus = f < 44; }, bomb: (f) => { if (f === 0) w.throws.push({ p: e.p.clone().setY(e.p.y + 5), v: new V(), g: 26, t: 0, bomb: true, hp: 1, r: 2.2 }); },
          return: (f) => { if (f === 0) { w.belly.list.push(...(o.belly ?? ['runner', 'captain', 'glider', 'digger'])); w.belly.ready = true; } verbs.goop(f); }, none() {},
        }, act = verbs[o.do ?? 'none'] ?? new Function('f', 'g', 'w', 'e', 'input', o.do);
        input.acid = input.goop = input.suck = input.focus = false; for (let i = 0; i < (o.before ?? 1) * 60; i++) { w.events.length = 0; g.frame(1 / 60); }
        const last = Math.max(...frames);
        for (let f = 0; f <= last; f++) {
          if (o.aim) aim(o.aim); else if (e && !e.dead) aim(e); act(f, g, w, e, input);
          const see = frames.indexOf(f); if (see >= 0) R.render = render; g.frame(1 / 60); R.render = () => {}; if (see < 0) continue;
          const at = o.at === 'nose' ? w.nose.tip.toArray() : o.at ?? [30, 4, 0], [x, y] = point(at), side = Math.abs(point([at[0], at[1], at[2] + 5])[0] - point([at[0], at[1], at[2] - 5])[0]) / 10, sw = o.wide === 0 ? 1600 : (o.wide ?? 24) * side, sh = sw * H / W;
          c.drawImage(R.domElement, o.wide === 0 ? 0 : x - sw / 2, o.wide === 0 ? 0 : y - sh / 2, sw, sh, (see % cols) * W, Math.floor(see / cols) * H, W, H); c.fillStyle = '#fff'; c.font = '700 18px sans-serif'; c.fillText(`${f} · ${(f / 60).toFixed(2)} s`, (see % cols) * W + 8, Math.floor(see / cols) * H + 22);
        }
        R.render = render; return sheet.toDataURL('image/png');
      }, JSON.parse(job));
      const file = jobs.length > 1 ? out.replace(/\.png$/, `-${n}.png`) : out; require('fs').writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file);
    }
    if (bad) process.exitCode = 1;
  } finally { await b.close(); }
})().catch((e) => { console.error(e.message.slice(0, 800)); process.exit(1); });
