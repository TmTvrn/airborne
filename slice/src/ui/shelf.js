// What you have brought home: trophies on three planks, a page of numbers, and the story to look at again.
import { DEEDS, progress } from '../app/deeds.js';
import { STORY, eveningOf } from '../app/campaign.js';
import { favorite, nemesis } from '../app/tally.js';
import { badge } from './badges.js';
import { critters } from './critters.js';
import { tools } from './paint.js';
import { footer, hint, put, thousands } from './parts.js';
import { SCENES } from './scenes.js';

const TABS = [['deeds', 'Trophies'], ['sums', 'Numbers'], ['pictures', 'Pictures']];
const HABIT = { acid: 'Spitting', goop: 'Goop', vacuum: 'Breathing in', longshot: 'Longshots', return: 'Giving people back', bomb: 'Other people’s bombs' };
const span = (s) => { const m = Math.floor(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
// What is counted, and how somebody with a sense of guilt would put it.
const SUMS = [
  ['Evenings you were not invited to', (t) => t.runs], ['Time spent indoors', (t) => span(t.time)], ['Times carried out', (t) => t.losses],
  ['Guests swallowed', (t) => t.eaten], ['Hats knocked off', (t) => t.splat], ['People knocked over with people', (t) => t.returned],
  ['Most of them at once', (t) => t.bestReturn], ['Longest chain', (t) => t.bestChain], ['Hearts mislaid', (t) => t.hits],
  ['Stones politely declined', (t) => t.swatted], ['Parcels sent back', (t) => t.intercepts], ['Umbrellas confiscated', (t) => t.stripped],
  ['Moles shown the sky', (t) => t.flipped], ['Concerts ended early', (t) => t.critic], ['Sneezes', (t) => t.sneezed],
  ['Times the nose ran dry', (t) => t.dried], ['Favorite bad habit', (t) => HABIT[favorite(t)] ?? 'Too early to say'], ['Holds the biggest grudge', (t) => nemesis(t) ?? 'Nobody yet'],
];
/** Things nobody has done yet are not a list of zeros but a promise. */
const rest = (n) => (n > 1 ? `And ${n} more bad habits, which you do not have yet.` : n ? 'And one more bad habit, which you do not have yet.' : '');
const PLANKS = [310, 508, 706];

function wall(canvas) {
  const { paint, light, line, at, oval, seam } = tools(canvas, { seed: 31 });
  paint('M0 0H1600V900H0Z', light(800, 380, 1100, '#7a4478', '#4a2458', '#210e2c'));
  for (let y = 0; y < 11; y++) for (let x = 0; x < 19; x++) at(x * 90 + (y % 2) * 45, y * 90, 0.5 + (x % 2), 0.36, () => { paint('M0 0Q-62 18 3 98Q56 18 0 0', '#8d558826', '#e8b0d01c', 3); line('M0 0Q-13 28 3 98', '#e8b0d01c', 3); });
  for (const [x, y] of [[80, 120], [1520, 120]]) { line(`M${x} -10V${y}`, '#241026', 5); oval(x, y + 34, 210, 210, light(x, y + 34, 210, '#ffb35c77', '#ff965b00')); oval(x, y + 34, 25, 38, light(x, y + 34, 41, '#fff9b2', '#ffac52', '#862039'), '#54222e', 5); }
  seam('M20 16H1580', 4, '#e8b87a');
}
function wood(canvas) {
  const { paint, dye, line, rand } = tools(canvas, { seed: 32 });
  for (const y of PLANKS) {
    paint(`M150 ${y}H1450V${y + 44}H150Z`, '#12061a55');
    paint(`M136 ${y - 12}Q800 ${y - 20} 1464 ${y - 12}L1474 ${y + 14}Q800 ${y + 22} 126 ${y + 14}Z`, dye(0, y - 14, 0, y + 20, '#d08a58', '#8a4a36', '#472027'), '#241026', 5);
    for (let i = 0; i < 6; i++) line(`M${150 + rand(400)} ${y - 7 + i * 3.4}Q800 ${y - 12 + i * 4} ${1000 + rand(430)} ${y - 6 + i * 3.4}`, i % 2 ? '#ffd9a14a' : '#3b182455', rand(1, 3), [rand(60, 200), rand(16, 60)]);
  }
}

export const shelf = {
  name: 'shelf', base: true, solid: true,
  html: `<canvas class="stage" width="1600" height="900"></canvas><canvas class="stage planks" width="1600" height="900"></canvas>
    <header><h2>What you brought home</h2><div class="tabs">${TABS.map(([id, name], i) => `<button type="button" class="chip" data-do="tab" data-id="${id}" ${i ? '' : 'data-first'}><span>${name}</span></button>`).join('')}<button type="button" class="chip" data-do="cabinet"><span>The cabinet</span></button></div></header>
    <div class="page deeds">${DEEDS.map((d) => `<button type="button" class="deed" data-do="deed" data-id="${d.id}" aria-label="${d.name}">${badge(d.id, false)}<i></i></button>`).join('')}</div>
    <div class="menu page sums">${SUMS.map(([name]) => `<p><span>${name}</span><b></b></p>`).join('')}<em class="rest"></em></div>
    <div class="page pictures">${STORY.map((s) => `<button type="button" class="picture" data-do="recall" data-id="${s.id}"><canvas width="480" height="270"></canvas><span></span></button>`).join('')}</div>
    <div class="note patch"><h3></h3><p></p><b></b></div>
    ${footer(hint('turn', 'Pages'), hint('move', 'Browse'), hint('ok', 'Look closer'), hint('back', 'Leave it all here', 'back'))}`,
  style: `
#ui .shelf { background:#210e2c; font-size:min(2.6vh,1.462vw) }
#ui .shelf .stage { object-fit:fill }
#ui .shelf header { position:absolute; left:0; right:0; top:1.3em; display:grid; justify-items:center; gap:.7em }
#ui .shelf .tabs { display:flex; gap:.6em }
#ui .shelf .tabs button { min-width:8.6em; font-size:1.02em }
#ui .shelf .page { position:absolute }
#ui .shelf .deeds { inset:0; pointer-events:none }
#ui button.deed { position:absolute; width:5em; height:5em; margin-left:-2.5em; transform:translateY(-100%); min-width:0; padding:0; font-size:1em; background:none; box-shadow:none; border-radius:50%; pointer-events:auto; outline:none; filter:none }
#ui button.deed::before { display:none }
#ui .deed .badge { width:100%; display:block; overflow:visible; transition:transform .16s; transform-origin:50% 95% }
#ui .deed .badge.on { filter:drop-shadow(0 .16em .1em #12061a) }
#ui button.deed:focus { transform:translateY(-100%) }
#ui .deed:focus .badge { transform:scale(1.18) rotate(-4deg); filter:drop-shadow(0 0 .6em #ffce82) }
#ui .deed i { position:absolute; left:18%; right:18%; bottom:-.1em; height:.34em; border-radius:1em; background:linear-gradient(90deg,#f7cf94 var(--u),#1c0b1f 0); box-shadow:0 0 0 .1em #2a1526 }
#ui .shelf .sums { top:8.4em; left:50%; width:52em; margin-left:-26em; grid-template-columns:1fr 1fr; gap:.62em 3em; justify-items:stretch; padding:1.9em 2.6em!important }
#ui .shelf .sums p { display:flex; justify-content:space-between; align-items:baseline; gap:1em; padding-bottom:.42em; border-bottom:.07em dashed #c7935f66; font-size:1em; color:#f0d9ea }
#ui .shelf .sums b { font:900 1.25em/1 var(--head); color:var(--thread); white-space:nowrap; font-variant-numeric:tabular-nums }
#ui .shelf .sums .rest { grid-column:1/-1; justify-self:center; margin-top:.3em; font:italic 600 1em/1.3 var(--head); color:#e5c5dd }
#ui .shelf .sums .rest:empty { display:none }
#ui .shelf .pictures { top:8.4em; left:50%; width:52em; margin-left:-26em; display:flex; flex-wrap:wrap; justify-content:center; gap:1.1em 1.5em }
#ui button.picture { min-width:0; width:15.4em; padding:.55em .55em .7em; font-size:1em; border-radius:.5em .7em .6em .5em; background:var(--weave),linear-gradient(#d08a58,#7a3f30); transform:rotate(-.6deg) }
#ui button.picture:nth-child(2n) { transform:rotate(.7deg) }
#ui button.picture::before { display:none }
#ui .picture canvas { width:100%; display:block; border-radius:.25em; box-shadow:0 0 0 .13em #2a1526 }
#ui .picture span { display:block; margin-top:.5em; font:italic 600 .9em/1.2 var(--head); color:#fff0d2; text-shadow:0 .08em #34111c; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
#ui .shelf .note { position:absolute; left:50%; bottom:1em; width:36em; margin-left:-18em; display:grid; grid-template-columns:1fr auto; gap:.2em 1em; align-items:baseline; padding:.7em 1.4em .8em }
#ui .shelf .note h3 { margin:0; font:900 1.45em/1.1 var(--head) }
#ui .shelf .note b { grid-row:1; grid-column:2; color:var(--thread); font-size:.94em }
#ui .shelf .note p { grid-column:1/-1; color:#f0d9ea; font-size:.98em }
#ui .shelf footer { left:auto; right:1.8em; bottom:1.3em; flex-direction:column; gap:.35em; align-items:flex-end }`,

  make(el, { state, moment }) {
    const $ = (s) => el.querySelector(s), chips = [...el.querySelectorAll('[data-do=tab]')], deeds = [...el.querySelectorAll('.deed')], pictures = [...el.querySelectorAll('.picture')];
    let tab = 'deeds', planks = null, waiting = [];
    // Eight to a plank, straight above the wood whatever shape the window has.
    deeds.forEach((b, i) => { b.style.left = `${13.4 + (i % 8) * 10.45}%`; b.style.top = `${(PLANKS[Math.floor(i / 8)] - 16) / 9}%`; });
    function prepare() { if (planks) return; planks = $('.planks'); wall($('.stage')); wood(planks); }
    /** One picture of the story, small. Painted when somebody wants to see it, one per frame. */
    function develop(b) {
      const big = Object.assign(document.createElement('canvas'), { width: 1600, height: 900 }), brush = tools(big, { seed: 818 }), scene = SCENES[b.dataset.id][0], c = b.querySelector('canvas').getContext('2d');
      scene.still(brush); scene.live(brush, critters(brush), 1.5, () => scene.hero?.(brush)); c.drawImage(big, 0, 0, 480, 270); b.dataset.done = 1;
    }
    function describe(name, line, more = '') { put($('.note h3'), name); put($('.note p'), line); put($('.note b'), more); }
    function look(b) {
      if (b.classList.contains('deed')) { const d = DEEDS.find((x) => x.id === b.dataset.id), on = state().deeds.includes(d.id); describe(d.name, d.line, on ? 'Yours' : progress(d, moment()).text); }
      if (b.classList.contains('picture')) { const s = STORY.find((x) => x.id === b.dataset.id), seen = state().seen.includes(s.id); describe(seen ? 'Once more' : 'Not yet', seen ? s.line : `Somebody is still painting it. Ready after “${eveningOf(s.after)?.name}”.`); }
    }
    function refresh() {
      const s = state(), m = moment();
      el.dataset.tab = tab;
      chips.forEach((b) => b.classList.toggle('on', b.dataset.id === tab));
      for (const [id] of TABS) $('.' + id).hidden = id !== tab;
      planks.hidden = tab !== 'deeds'; $('.note').hidden = tab === 'sums';
      for (const b of deeds) {
        const d = DEEDS.find((x) => x.id === b.dataset.id), on = s.deeds.includes(d.id), { u } = progress(d, m), bar = b.querySelector('i');
        if (on !== b.querySelector('.badge').classList.contains('on')) b.querySelector('.badge').outerHTML = badge(d.id, on);
        bar.hidden = on || !d.count || !u; bar.style.setProperty('--u', `${u * 100}%`);
      }
      [...el.querySelectorAll('.sums p b')].forEach((b, i) => { const v = SUMS[i][1](m.tally); put(b, typeof v === 'number' ? thousands(v) : v); b.parentElement.hidden = !v || v === 'Nobody yet'; });
      put($('.rest'), rest(el.querySelectorAll('.sums p[hidden]').length));
      for (const b of pictures) { const seen = s.seen.includes(b.dataset.id); b.classList.toggle('shut', !seen); put(b.lastElementChild, seen ? STORY.find((x) => x.id === b.dataset.id).line : `After “${eveningOf(STORY.find((x) => x.id === b.dataset.id).after)?.name}”`); if (seen && !b.dataset.done && !waiting.includes(b)) waiting.push(b); }
      if (tab === 'deeds') describe('The shelf', 'Everybody needs something to dust.', `${s.deeds.length} of ${DEEDS.length}`); else describe('Pictures', 'Choose one to see it again.');
    }
    el.addEventListener('focusin', (e) => look(e.target));
    // Along the tabs left and right mean the next tab, although a trophy just below may be closer.
    el.querySelector('.tabs').addEventListener('step', (e) => { const by = { left: 'previousElementSibling', right: 'nextElementSibling' }[e.detail]; if (by) { e.preventDefault(); e.target[by]?.focus(); } });
    return {
      prepare,
      enter() { prepare(); refresh(); return chips.find((b) => b.dataset.id === tab); },
      refresh,
      draw() { if (tab === 'pictures' && waiting.length) develop(waiting.shift()); },
      turn(by) { tab = TABS[(TABS.findIndex(([id]) => id === tab) + by + TABS.length) % TABS.length][0]; refresh(); return chips.find((b) => b.dataset.id === tab); },
      act(name, b) {
        if (name === 'tab') { tab = b.dataset.id; refresh(); return true; }
        if (name === 'deed') { look(b); return true; }
        if (name === 'recall' && b.classList.contains('shut')) { look(b); return true; }
      },
    };
  },
};
