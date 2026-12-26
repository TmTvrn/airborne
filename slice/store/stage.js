// Runs inside the page, next to window.game, and turns it into a film set: one shot at a time, one exact step at a time.
// It is handed over as text (page.evaluate), so it cannot import anything.
export function stage() {
  const { game } = window, STEP = 1 / 30, style = document.createElement('style'), card = document.createElement('div'), { camera } = game.view;
  style.textContent = `
    #ui.film .toast, #ui.film footer, #ui.film .actions, #ui.film .caption button { display:none!important }
    #ui.film:not(.all) #hud > * { visibility:hidden!important } #ui.film:not(.all) #hud .chain * { visibility:hidden!important } #ui.film.boss #hud .heading { visibility:visible!important }
    #film { position:absolute; z-index:9; left:0; right:0; bottom:7%; text-align:center; pointer-events:none }
    #film b { display:inline-block; padding:.12em .7em .2em; font:900 4.1em/1.1 var(--head); letter-spacing:-.02em; color:#ffe9c0; text-shadow:0 .05em 0 #4a1c2c,0 0 .35em #1b0822,0 0 .7em #1b0822; background:radial-gradient(closest-side,#1b0822b8,#1b082266 60%,#1b082200); animation:filmcard .34s cubic-bezier(.3,1.5,.5,1) both }
    #ui.film .title ~ #film.low { left:4%; right:auto; bottom:28%; font-size:.72em }
    #ui.film .title .stage { animation:push 3.6s linear both; transform-origin:62% 55% } @keyframes push { to { transform:scale(1.06) } }
    @keyframes filmcard { from { opacity:0; transform:translateY(.5em) rotate(-2.5deg) scale(.9) } }`;
  const ui = document.querySelector('#ui'); ui.append(style); card.id = 'film'; ui.append(card); ui.classList.add('film');
  let shot = null, t = 0, seat = null;
  /** Every animation of the page waits for us, like everybody else. */
  function animate() {
    for (const a of document.getAnimations()) { const end = a.effect.getComputedTiming().endTime; if (a.playState === 'running') { a.pause(); a.currentTime = 0; } const to = (a.currentTime ?? 0) + STEP * 1000; if (to >= end) a.finish(); else a.currentTime = to; }
  }
  /** The camera trembles with the picture, and a trembling camera would aim differently when nobody draws. */
  function steady() { if (!seat) seat = [camera.position.clone(), camera.quaternion.clone()]; camera.position.copy(seat[0]); camera.quaternion.copy(seat[1]); camera.updateMatrixWorld(); }
  /** The evening is aimed and played through the whole picture. Only the printed one is a cut-out of it: `close` [x, y of the middle, width], 0..1, with a slow push. */
  function draw() {
    if (!game.playing()) return;
    const [x, y, wide] = shot.close ?? [0.5, 0.5, 1], part = wide * (1 - 0.05 * Math.min(1, t / 3)), low = (v) => Math.min(1 - part, Math.max(0, v - part / 2));
    camera.setViewOffset(1600, 900, low(x) * 1600, low(y) * 900, part * 1600, part * 900); game.view.draw(game.world, STEP); camera.clearViewOffset(); camera.updateProjectionMatrix();
  }
  function run(n, see = true) {
    for (let i = 0; i < n; i++) {
      steady(); game.frame(STEP, false); if (see) { draw(); animate(); } t += STEP;
      if (t > (shot.until ?? 99)) card.textContent = ''; else if (shot.say && t >= (shot.at ?? 0.15) && !card.textContent) card.innerHTML = `<b>${shot.say}</b>`;
    }
  }
  window.film = {
    run,
    begin(s, runup, see) {
      shot = { ...s, say: '' }; card.textContent = ''; card.className = s.screen === 'title' ? 'low' : ''; ui.classList.toggle('all', s.hud === true); ui.classList.toggle('boss', s.hud === 'boss');
      Object.assign(game.input, { x: 0.3, y: 0, acid: false, goop: false, suck: false, focus: false }); // nobody inherits the hands of the shot before
      if (s.screen) { game.screen(s.screen, s.data); for (let i = 0; i < (s.beat ?? 0); i++) document.querySelector('.story [data-do=told]').click(); } else {
        const w = () => game.world, there = s.when ? new Function('w', `return ${s.when}`) : null, skip = () => { steady(); game.skip(STEP); };
        game.play(s.level, { seed: 2, from: s.from ?? 0 }); if (s.skill === 'nobody') game.pilot(false); else game.pilot(true, s.skill ?? 'ace');
        // Looks ahead for the moment, then plays the same evening again and stops a little earlier, so that the run-up can be drawn.
        const lead = Math.round((s.t ?? 0) * 30); let n = lead;
        if (there) { for (let i = 0; i < lead; i++) skip(); while (n < lead + 1200 && game.now === 'play' && !there(w())) { skip(); n++; } game.play(s.level, { seed: 2, from: s.from ?? 0 }); game.pilot(true, s.skill ?? 'ace'); }
        n += Math.round((s.then ?? 0) * 30); const drawn = Math.min(n, Math.round(runup * 30));
        for (let i = 0; i < n - drawn; i++) skip();
        // Without a picture the run-up stays silent too: the shot begins where the cut is.
        if (see) run(drawn); else for (let i = 0; i < drawn; i++) skip();
      }
      shot = s; t = 0; return `starts at ${game.world.t.toFixed(2)} s, ${game.now}`;
    },
    /** What the evening came to. Picture and sound have to agree. */
    print: () => (shot.screen ? { screen: shot.screen } : { t: +game.world.t.toFixed(3), score: game.world.score, foes: game.world.foes.length, x: +game.input.x.toFixed(4) }),
  };
}
