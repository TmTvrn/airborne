// The cabinet: everybody you have met, one at a time on a turntable, close enough to see the stitches.
import { EXHIBITS, VERBS, debut, met } from '../app/cabinet.js';
import { KIND } from '../core/config.js';
import { badge } from './badges.js';
import { SIGN } from './chain.js';
import { face } from './faces.js';
import { footer, hint, put, thousands } from './parts.js';

const ACTS = [['gag', 'Be silly'], ['warning', 'Threaten'], ['hit', 'Take a hit'], ['defeat', 'Lose'], ['dance', 'Dance'], ['shock', 'Lose a friend']];
const GRAND = [['entrance', 'Arrive'], ['warning', 'Threaten'], ['hit', 'Take a hit'], ['defeat', 'Lose']];
const MEDAL = { airship: 'ship', tower: 'tower', kite: 'kite', double: 'double' }; // the trophy of a boss is its portrait
const SHIFT = 0.13; // the table stands left of the middle, the card needs the rest
const STEP = 0.22, DRAG = 0.0062, WAIT = 0.12; // radians of one press · per pixel · seconds before somebody is fetched while the row is being run through
const portrait = (kind) => (MEDAL[kind] ? badge(MEDAL[kind], true) : face(kind));

export const cabinet = {
  name: 'cabinet', base: true, solid: true,
  html: `<button type="button" class="stand" data-do="stand" aria-label="The turntable"></button>
    <header><h2>The cabinet</h2><p></p></header>
    <div class="menu label"><p class="order"></p><h3></h3><p class="line"></p>
      <p class="fear"><svg viewBox="-12 -12 24 24"></svg><span></span></p>
      <div class="count">${['Met', 'Sent home', 'Swallowed'].map((x) => `<span><b></b>${x}</span>`).join('')}</div>
      <div class="acts"></div></div>
    <div class="row">${EXHIBITS.map((x, i) => `<button type="button" class="seat" data-do="seat" data-id="${x.kind}" ${i ? '' : 'data-first'}>${portrait(x.kind)}</button>`).join('')}</div>
    ${footer(hint('turn', 'Next one'), hint('spin', 'Turn'), hint('zoom', 'Closer'), hint('back', 'Close the glass', 'back'))}`,
  style: `
#ui .cabinet { background:radial-gradient(ellipse at 38% 46%,#1a082600 45%,#1a0826a8); display:block }
#ui .cabinet header { position:absolute; left:2.4em; top:1.5em; pointer-events:none }
#ui .cabinet header p { margin-top:.35em; color:#e5c5dd }
#ui button.stand { position:absolute; left:0; top:0; width:66%; height:100%; min-width:0; background:none; box-shadow:none; border-radius:0; cursor:grab; outline:none; transform:none; filter:none; touch-action:none }
#ui button.stand:active { cursor:grabbing }
#ui button.stand::before { inset:auto; left:32%; bottom:17.5%; width:38%; height:.2em; border:none; border-radius:1em; background:var(--thread); opacity:0 }
#ui.keyed button.stand:focus::before { opacity:.9 }
#ui .cabinet .label { position:absolute; right:2.4em; top:50%; translate:0 -56%; width:24.5em; justify-items:stretch; gap:.75em; padding:1.7em 2em 1.8em!important }
#ui .cabinet .order { font-size:.84em; color:var(--thread) }
#ui .cabinet h3 { margin:-.25em 0 0; font:900 2.15em/1.02 var(--head); letter-spacing:-.02em; text-shadow:0 .07em #34111c }
#ui .cabinet .line { font:italic 600 1.08em/1.38 var(--head); color:#f7e3ef }
#ui .cabinet .fear { display:grid; grid-template-columns:2.2em 1fr; gap:.7em; align-items:center; padding:.6em .8em; border-radius:.9em 1.1em .8em 1em; background:#1c0b1f8c; box-shadow:inset 0 .12em .3em #12061a; font-size:.94em; line-height:1.3; color:#f0d9ea }
#ui .cabinet .fear svg { width:2.2em; fill:var(--lime); stroke:#2a1526; stroke-width:1.6; stroke-linejoin:round; overflow:visible }
#ui .cabinet .fear b { color:var(--lime) }
#ui .cabinet .count { display:flex; justify-content:space-between; text-align:center; font-size:.86em; color:#e5c5dd }
#ui .cabinet .count span { flex:1 } #ui .cabinet .count b { display:block; font:900 1.6em/1.2 var(--head); color:var(--thread); font-variant-numeric:tabular-nums }
#ui .cabinet .acts { display:grid; grid-template-columns:repeat(2,1fr); gap:.5em }
#ui .cabinet .acts button { min-width:0; padding:.5em .4em; font-size:.95em; white-space:nowrap }
#ui .cabinet .row { position:absolute; left:0; right:0; bottom:3.1em; display:flex; justify-content:center; gap:.36em; pointer-events:none }
#ui button.seat { pointer-events:auto; min-width:0; width:3.1em; height:3.1em; padding:.3em; font-size:1em; border-radius:50%; background:#1c0b1fb0; box-shadow:inset 0 0 0 .1em #c7935f77; display:grid; place-items:center; outline:none; transform:none }
#ui button.seat::before { display:none }
#ui button.seat svg { width:100%; height:100%; overflow:visible; transition:transform .16s }
#ui button.seat.shut { background:#7d4f86c0 } #ui button.seat.shut svg { filter:brightness(0); opacity:.7 }
#ui button.seat.on { background:var(--weave),linear-gradient(#ffedb8,#efb36c); box-shadow:0 .2em .4em #12061a99 }
#ui button.seat.on svg { transform:scale(1.12) translateY(-.1em) }
#ui button.seat:focus { box-shadow:0 0 0 .14em var(--bone),0 .2em .4em #12061a99; transform:translateY(-.16em) }
#ui .cabinet footer { bottom:1em }`,

  make(el, { go, state, vitrine }) {
    const $ = (s) => el.querySelector(s), seats = [...el.querySelectorAll('.seat')], stand = $('.stand');
    let glass = null, now = EXHIBITS[0], wish = null, wait = 0, held = null;
    const knows = (kind) => met(state(), kind);

    function describe() {
      const s = state(), k = now.kind, known = knows(k), boss = KIND[k].boss, n = (list) => s.tally[list][k] ?? 0;
      put($('header p'), `${EXHIBITS.filter((x) => knows(x.kind)).length} of ${EXHIBITS.length} have introduced themselves`);
      put($('.order'), `${known ? 'First met in' : 'Waits in'} ${debut(k)}`); put($('h3'), known ? KIND[k].name : 'Somebody'); put($('.line'), known ? now.lines.join(' ') : 'You have not been introduced. From here it looks as if it is already angry.');
      $('.fear').hidden = $('.acts').hidden = !known; $('.count').hidden = !n('met'); // an old save knows them, but has never counted
      $('.fear svg').innerHTML = SIGN[now.fears]; $('.fear span').innerHTML = `Afraid of <b>${VERBS[now.fears].toLowerCase()}</b>. ${now.why}`;
      [n('met'), n('sent'), n('ate')].forEach((x, i) => { const b = $('.count').children[i]; put(b.firstChild, thousands(x)); b.hidden = i === 2 && !!boss; });
      $('.acts').innerHTML = (boss ? GRAND : ACTS).map(([id, name]) => `<button type="button" class="chip" data-do="act" data-id="${id}"><span>${name}</span></button>`).join('');
      for (const b of seats) { b.classList.toggle('on', b.dataset.id === k); b.classList.toggle('shut', !knows(b.dataset.id)); b.setAttribute('aria-label', knows(b.dataset.id) ? KIND[b.dataset.id].name : 'Somebody'); }
    }
    function fetch(kind) { if (kind === now.kind && glass?.kind === kind) return; now = EXHIBITS.find((x) => x.kind === kind); wish = kind; wait = WAIT; describe(); }
    el.addEventListener('focusin', (e) => { if (e.target.matches('.seat')) fetch(e.target.dataset.id); });
    stand.addEventListener('step', (e) => { if (e.detail === 'left' || e.detail === 'right') { e.preventDefault(); glass.turn(e.detail === 'left' ? -STEP : STEP); } });
    stand.addEventListener('pointerdown', (e) => { stand.setPointerCapture(e.pointerId); held = e.pointerId; });
    stand.addEventListener('pointermove', (e) => { if (held === e.pointerId) glass.turn(e.movementX * DRAG, e.movementY * DRAG * 0.6); });
    for (const type of ['pointerup', 'pointercancel']) stand.addEventListener(type, () => { held = null; });
    el.addEventListener('wheel', (e) => glass?.zoom(Math.exp(-e.deltaY * 0.0011)), { passive: true });

    return {
      enter() { glass ??= vitrine(); describe(); glass.show(now.kind, knows(now.kind)); wish = null; return seats.find((b) => b.dataset.id === now.kind); },
      leave() { glass.clear(); },
      refresh: describe,
      turn(by) { const i = (EXHIBITS.indexOf(now) + by + EXHIBITS.length) % EXHIBITS.length; return seats[i]; },
      /** The controller: the right stick turns, the triggers come closer. */
      pad({ look, down, dt }) { if (look.x || look.y) glass.turn(look.x * 3.4 * dt, look.y * 1.5 * dt); if (down.acid) glass.zoom(1 + 1.2 * dt); if (down.goop) glass.zoom(1 - 1.2 * dt); },
      key(code) { const by = { Equal: 1.15, NumpadAdd: 1.15, Minus: 1 / 1.15, NumpadSubtract: 1 / 1.15 }[code]; if (by) glass.zoom(by); return !!by; },
      draw(dt) { if (wish && (wait -= dt) <= 0) { glass.show(wish, knows(wish)); wish = null; } glass.draw(dt, SHIFT); },
      act(name, b) {
        if (name === 'seat') { fetch(b.dataset.id); return true; }
        if (name === 'act') { if (glass.kind === now.kind) glass.play(b.dataset.id); return true; }
        if (name === 'stand') return true;
      },
      /** For tools: what stands behind the glass. */
      get glass() { return glass; },
    };
  },
};
