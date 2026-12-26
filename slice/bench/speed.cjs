// How long the script needs for a frame, in real play, without the graphics card in the way.
//   node bench/speed.cjs rim,parcel [seconds 60] [ace|human]   the worst frames of the first seconds of these levels
//   node bench/speed.cjs crowd [heart,glade]                   48 foes, a boss and a Return at once, in every place
//   node bench/speed.cjs cpu [heart,glade]                     the same crowd in processor time: right even on a busy machine
//   node bench/speed.cjs leak                                  ten level changes: what stays behind
// DIST=folder reads the page from there. PASSES=9 plays the crowd more often, for a machine with neighbours. Budgets: 8 ms of script, 150 draws, 1.1 million triangles.
// Software drawing would drown everything else, so draw calls are counted and then dropped. The first pass over
// a level only lets the engine compile its code. Then the same evening is played three times, and every frame counts
// with its quicker time: what is slow every time is ours, what is slow once was the machine.
const { chromium } = require('playwright'), path = require('path');
const [what = 'rim', seconds = 60, skill = 'human'] = process.argv.slice(2), places = process.argv[3]?.split(',') ?? ['glade', 'lantern', 'storm', 'heart'], root = path.resolve(__dirname, '..', process.env.DIST ?? 'dist');

const inPage = {
  prepare() {
    // The title sews and rehearses the whole cast, one job per picture.
    for (let i = 0; i < 90; i++) window.game.frame(1 / 60);
    const gl = window.game.view.renderer.getContext(); window.cards = { on: true };
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const real = gl[name].bind(gl); gl[name] = (...a) => { if (window.cards.on) real(...a); }; }
    // three counts from zero again after the shadows: they are kept in window.shade.
    const { renderer } = window.game.view, shadows = renderer.shadowMap.render; window.shade = 0;
    renderer.shadowMap.render = function (...a) { const from = renderer.info.render.triangles; shadows.apply(this, a); window.shade = renderer.info.render.triangles - from; };
    window.parts = {}; const { view } = window.game, scene = view.scene;
    const wrap = (name, o, key) => { const real = o[key]; o[key] = function (...a) { const t = performance.now(), r = real.apply(this, a); window.parts[name] = (window.parts[name] ?? 0) + performance.now() - t; return r; }; };
    wrap('draw', view, 'draw'); wrap('troupe', view.troupe, 'draw'); wrap('render', view.renderer, 'render'); wrap('place', scene.userData.place, 'tick');
  },
  async run([id, seconds, skill]) {
    const g = window.game, info = g.view.renderer.info.render, frames = [], seen = [];
    g.pilot(true, skill); g.play(id, { seed: 2, mode: 'gentle' }); window.cards.on = false;
    const programs = g.view.renderer.info.programs.length;
    for (let i = 0; i < seconds * 60 && g.now === 'play'; i++) {
      for (const k in window.parts) window.parts[k] = 0;
      const events = []; const real = g.world.events.push; g.world.events.push = function (...e) { events.push(...e.map((x) => x.type)); return real.apply(this, e); };
      const t = performance.now(); g.frame(1 / 60); const ms = performance.now() - t;
      frames.push(ms); seen.push({ ms, t: i / 60, foes: g.world.foes.length, draws: info.calls, tris: info.triangles, ...window.parts, events: [...new Set(events)].join(' ') });
      // Let the collector and the compiler work between frames, as they do between real ones.
      if (i % 4 === 0) await new Promise((r) => setTimeout(r));
    }
    window.cards.on = true; const before = window.earlier?.id === id + seconds && window.earlier.seen; window.earlier = { id: id + seconds, seen };
    if (before) seen.forEach((x, i) => { if (before[i]?.ms < x.ms) Object.assign(x, before[i]); frames[i] = x.ms; });
    const sorted = [...frames].sort((a, b) => a - b), at = (q) => +sorted[Math.floor(q * (sorted.length - 1))].toFixed(2), round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(1) : v]));
    return { id, median: at(.5), p99: at(.99), worst: at(1), over8: frames.filter((x) => x > 8).length, draws: Math.max(...seen.map((x) => x.draws)), triangles: Math.max(...seen.map((x) => x.tris)), newPrograms: g.view.renderer.info.programs.length - programs, top: seen.sort((a, b) => b.ms - a.ms).slice(0, 5).map(round) };
  },
  fill(place) {
    const g = window.game, level = { glade: 'airship', lantern: 'tower', storm: 'kite', heart: 'double' }[place]; g.pilot(false);
    g.play(level, { seed: 2, mode: 'gentle' }); g.world.maxHealth = g.world.health = 999; for (let i = 0; i < 60 * 14; i++) g.skip(1 / 60);
    const w = g.world, kinds = ['brute', 'packer', 'dragon', 'roof', 'digger', 'piper', 'netter', 'hauler', 'glider', 'floater', 'runner', 'captain'];
    for (let i = 0; w.foes.length < 48; i++) w.spawn(kinds[i % kinds.length], { a: -.8 + 1.6 * ((i * .618) % 1), d: 20 + (i * 7.3) % 45 });
    window.cards.on = false;
  },
  // One frame of the crowd. A full belly goes off now and then.
  frame(i) {
    const g = window.game, w = g.world;
    if (i % 80 === 10) { w.belly.list.splice(0, 9, 'runner', 'captain', 'glider', 'runner', 'floater', 'digger'); w.belly.ready = true; g.input.goop = true; w.nose.charge = 1; } else g.input.goop = false;
    g.frame(1 / 60);
  },
  async crowd(place) {
    const g = window.game, info = g.view.renderer.info.render, w = g.world;
    const frames = [], seen = []; let draws = 0, tris = 0, shade = 0;
    for (let i = 0; i < 240; i++) {
      for (const k in window.parts) window.parts[k] = 0;
      const t = performance.now(); window.crowdFrame(i); frames.push(performance.now() - t); draws = Math.max(draws, info.calls); tris = Math.max(tris, info.triangles); shade = Math.max(shade, window.shade);
      seen.push({ ms: frames[i], i, foes: w.foes.length, ...window.parts }); if (i % 4 === 0) await new Promise((r) => setTimeout(r));
    }
    window.cards.on = true; const before = window.crowded?.place === place && window.crowded.seen; if (before) seen.forEach((x, i) => { if (before[i].ms < x.ms) Object.assign(x, before[i]); }); window.crowded = { place, seen };
    const s = seen.slice(20).sort((a, b) => a.ms - b.ms), say = (x) => Object.entries(x).map(([k, v]) => `${k} ${+v.toFixed(1)}`).join(', ');
    return `${place}: ${draws} draws, ${tris} triangles and ${shade} for shadows, ${s.filter((x) => x.ms > 8).length} of ${s.length} over 8 ms\n   95 of 100 under ${s[Math.floor(s.length * .95)].ms.toFixed(1)} ms\n   median ${say(s[s.length >> 1])}\n   worst  ${say(s.at(-1))}`;
  },
  leak(ids) {
    const g = window.game, r = g.view.renderer, out = [], count = () => { let nodes = 0; g.view.scene.traverse(() => nodes++); return { geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs.length, nodes, listeners: window.listeners }; };
    window.cards.on = false; for (const id of ids) { g.pilot(true, 'ace'); g.play(id, { seed: 2 }); for (let i = 0; i < 40 * 30 && g.now === 'play'; i++) (i % 6 ? g.skip : g.frame)(1 / 30); out.push([id, count()]); } return out;
  },
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] }), bad = [];
  try {
    const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(300000); p.on('pageerror', (e) => bad.push(e.stack.slice(0, 400)));
    await p.addInitScript(() => { window.listeners = 0; const add = EventTarget.prototype.addEventListener, less = EventTarget.prototype.removeEventListener; EventTarget.prototype.addEventListener = function (...a) { window.listeners++; return add.apply(this, a); }; EventTarget.prototype.removeEventListener = function (...a) { window.listeners--; return less.apply(this, a); }; });
    await p.goto('file://' + root + '/index.html?still&seed=2'); await p.waitForSelector('body.ready', { state: 'attached' }); await p.evaluate(inPage.prepare); await p.evaluate(`window.crowdFrame = function ${inPage.frame}`);
    if (what === 'crowd') for (const place of places) { let said; for (let i = 0; i < +(process.env.PASSES ?? 4); i++) { await p.evaluate(inPage.fill, place); said = await p.evaluate(inPage.crowd, place); } console.log(said); }
    else if (what === 'cpu') {
      const c = await p.context().newCDPSession(p), clock = async () => (await c.send('Performance.getMetrics')).metrics.find((m) => m.name === 'ThreadTime').value * 1000;
      await c.send('Performance.enable', { timeDomain: 'threadTicks' });
      for (const place of places) {
        const best = []; for (let k = 0; k < 3; k++) { await p.evaluate(inPage.fill, place); for (let i = 0; i < 240; i++) { const from = await clock(); await p.evaluate(inPage.frame, i); const ms = await clock() - from; best[i] = Math.min(best[i] ?? 1e9, ms); } }
        const s = best.slice(20).sort((a, b) => a - b); console.log(`${place}: processor time per frame, median ${s[110].toFixed(1)}, p95 ${s[209].toFixed(1)}, p99 ${s[217].toFixed(1)}, worst ${s.at(-1).toFixed(1)} ms (frame ${best.indexOf(s.at(-1))}), ${s.filter((x) => x > 8).length} of ${s.length} over 8`);
      }
    } else if (what === 'leak') { const ids = ['rim', 'roofs', 'music', 'parade', 'rim', 'roofs', 'music', 'parade', 'rim', 'roofs', 'music', 'parade']; for (const [id, n] of await p.evaluate(inPage.leak, ids)) console.log(id.padEnd(8), JSON.stringify(n)); }
    else for (const id of what.split(',')) { await p.evaluate(inPage.run, [id, 8, skill]); for (let i = 0; i < 2; i++) await p.evaluate(inPage.run, [id, +seconds, skill]); const { top, ...sum } = await p.evaluate(inPage.run, [id, +seconds, skill]); console.log(JSON.stringify(sum)); for (const x of top) console.log('   ', JSON.stringify(x)); }
  } finally { await b.close(); }
  if (bad.length) { console.log('PAGE ERRORS', bad); process.exit(1); }
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1); });
