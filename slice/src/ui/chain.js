// The chain at the right edge: what everything is worth right now, how long that lasts, and what you did last, because doing something else pays best.
// The word for it is only there while it is news. A hit tears it in two.
import { STAGES, stageOf } from '../app/streak.js';
import { put } from './parts.js';

// One small sign per verb, drawn around 0,0.
export const SIGN = {
  acid: '<path d="M0 -9Q8 2 5 6Q0 11 -5 6Q-8 2 0 -9"/>',
  goop: '<path d="M-9 5Q-10 -2 -4 -4Q-2 -10 4 -7Q10 -5 8 1Q12 7 4 7H-5Q-9 8 -9 5"/>',
  vacuum: '<path d="M-9 -7Q0 -2 9 -7Q6 0 3 2V8H-3V2Q-6 0 -9 -7"/>',
  longshot: '<path fill-rule="evenodd" d="M0 -9A9 9 0 1 1 0 9A9 9 0 1 1 0 -9M0 -5A5 5 0 1 0 0 5A5 5 0 1 0 0 -5M0 -2A2 2 0 1 1 0 2A2 2 0 1 1 0 -2"/>',
  return: '<path d="M8 6Q9 -5 -1 -5V-10L-10 -2L-1 5V0Q5 0 8 6"/>',
  bomb: '<path d="M-1 -5A7 7 0 1 0 4 -3L7 -7L4 -10L1 -5"/>',
};
export const chainHtml = `<div class="chain" hidden><b class="much"></b><i class="time"><i></i></i><div class="word"><b></b></div><div class="signs"></div></div>`;

export const chainStyle = `
#hud .chain { position:absolute; top:3.7em; right:1.4em; display:grid; justify-items:end; gap:.34em; text-align:right; --hot:#f7cf94 }
#hud .tally:has(.wave:not(:empty)) + .chain { top:4.9em }
#hud .chain::before { content:''; position:absolute; z-index:-1; inset:-1.4em -2em -1.4em -3em; background:radial-gradient(closest-side at 60% 50%,#1b0822b0,#1b082266 55%,#1b082200) }
#hud .chain[data-stage="2"] { --hot:#ffc04a } #hud .chain[data-stage="3"] { --hot:#ff9a4a } #hud .chain[data-stage="4"] { --hot:#ff7a6a } #hud .chain[data-stage="5"] { --hot:#d9fa94 }
#hud .much { font:900 1.7em/1 var(--head); color:var(--hot); transform-origin:100% 60%; font-variant-numeric:tabular-nums; text-shadow:0 .06em 0 #4a1c2c,0 0 .5em #1b0822 }
#hud .chain[data-stage="3"] .much { font-size:1.9em } #hud .chain[data-stage="4"] .much { font-size:2.1em } #hud .chain[data-stage="5"] .much { font-size:2.3em; animation:swagger .5s ease-in-out infinite alternate }
#hud .chain.up .much { animation:thump .22s ease-out }
#hud .chain .time { display:block; height:.3em; width:6.6em; background:#1c0b1fcc; border-radius:1em; overflow:hidden }
#hud .chain .time i { display:block; height:100%; background:var(--hot); transform-origin:right }
/* The word and the signs take turns in one row, so that nothing ever has to make room. */
#hud .word, #hud .signs { grid-area:3/1; height:2em; display:flex; align-items:center; white-space:nowrap }
#hud .word { visibility:hidden }
#hud .chain.news .word { visibility:visible } #hud .chain.news .signs { visibility:hidden }
#hud .word b { font:900 1.5em/1 var(--head); color:var(--hot); transform-origin:100% 0; text-shadow:0 .06em 0 #4a1c2c,0 0 .5em #1b0822 }
#hud .chain[data-stage="4"] .word b, #hud .chain[data-stage="5"] .word b { font-size:1.7em }
#hud .chain.grow .word b { animation:leap .42s ease-out }
#hud .signs { gap:.3em }
#hud .signs svg { width:1.5em; height:1.5em; fill:var(--hot); stroke:#2a1526; stroke-width:2; stroke-linejoin:round; overflow:visible }
#hud .signs svg:nth-last-child(2) { opacity:.75 } #hud .signs svg:nth-last-child(n+3) { opacity:.5 }
#hud .signs svg:last-child { width:2em; height:2em; filter:drop-shadow(0 0 .25em var(--hot)) }
#hud .signs.fresh svg:last-child { animation:leap .4s ease-out }
#hud .chain.torn .much, #hud .chain.torn .time, #hud .chain.spent .much, #hud .chain.spent .time { visibility:hidden }
#hud .chain.torn .word b { color:#ff8a7a; animation:none; clip-path:polygon(0 0,52% 0,44% 40%,55% 62%,47% 100%,0 100%) }
#hud .chain.torn .word { position:relative; animation:tearLeft .8s ease-in both }
#hud .chain.torn .word::after { content:attr(data-word); position:absolute; right:0; top:0; font:900 var(--size,1.5em)/1 var(--head); color:#ff8a7a; clip-path:polygon(52% 0,100% 0,100% 100%,47% 100%,55% 62%,44% 40%); animation:tearRight .8s ease-in both }
#hud .chain.spent { animation:letgo 1.3s ease-in both }
#hud .chain.spent .word b { font-size:1.15em; color:#f3dcee }
@keyframes thump { 30% { transform:scale(1.2) rotate(-3deg) } }
@keyframes leap { 30% { transform:scale(1.35) rotate(-4deg); color:#fff } }
@keyframes swagger { from { rotate:-1.6deg } to { rotate:1.6deg } }
@keyframes tearLeft { 20% { transform:translateX(-.35em) } 100% { transform:translate(-.7em,2.2em) rotate(-14deg); opacity:.2 } }
@keyframes tearRight { 20% { transform:translateX(.7em) } 100% { transform:translate(1.6em,1.4em) rotate(30deg); opacity:.2 } }
@keyframes letgo { 75% { opacity:1 } 100% { opacity:0; transform:translateY(-.4em) } }`;

const TEAR = 0.8, FADE = 1.3, NEWS = 1.7; // seconds a broken one is still seen, and how long a new word stands there
export function makeChain(hud) {
  const el = hud.querySelector('.chain'), word = el.querySelector('.word'), much = el.querySelector('.much'), time = el.querySelector('.time i'), signs = el.querySelector('.signs');
  let before = 0, row = 0, verbs = '', ending = 0, news = 0, hit = false;
  const again = (node, name) => { node.classList.remove(name); void node.offsetWidth; node.classList.add(name); };
  const calm = () => el.classList.remove('torn', 'spent', 'grow', 'up', 'news');
  function clear() { before = ending = news = 0; verbs = ''; signs.innerHTML = ''; hit = false; calm(); el.hidden = true; }
  function end() {
    if (el.hidden) return;
    const stage = stageOf(before); calm(); if (stage < 1) { el.hidden = true; return; }
    put(word.firstChild, hit ? STAGES[stage].word : `${row} in a row`);
    word.dataset.word = word.firstChild.textContent; word.style.setProperty('--size', getComputedStyle(word.firstChild).fontSize);
    el.classList.add('news', hit ? 'torn' : 'spent'); ending = hit ? TEAR : FADE;
  }
  return {
    on(e) { if (e.type === 'start') clear(); if (e.type === 'ouch' || e.type === 'spill') hit = true; },
    draw(w, dt) {
      const { n, t, times } = w.chain, stage = stageOf(n), used = w.chain.verbs.join();
      if (n === 0 && before > 0) end();
      if (ending > 0 && (ending -= dt) <= 0) { calm(); el.hidden = true; }
      if (news > 0 && (news -= dt) <= 0 && !(ending > 0)) el.classList.remove('news');
      if (stage >= 0) {
        if (ending > 0 || el.hidden) { ending = 0; calm(); el.hidden = false; }
        const old = stageOf(before);
        el.dataset.stage = stage;
        if (stage > old && stage) { put(word.firstChild, STAGES[stage].word); el.classList.add('news'); again(el, 'grow'); news = NEWS; }
        if (n !== before) { put(much, `×${times.toFixed(1)}`); if (n > before) again(el, 'up'); }
        time.style.transform = `scaleX(${Math.max(0, t)})`;
      } else if (n > 0 && !(ending > 0)) el.hidden = true;
      // Where there is only one verb, changing it is no advice.
      if (used !== verbs) { verbs = used; signs.innerHTML = w.rules.byKind ? '' : w.chain.verbs.map((v) => `<svg viewBox="-12 -12 24 24">${SIGN[v]}</svg>`).join(''); again(signs, 'fresh'); }
      before = n; row = w.chain.count || row; hit = false;
    },
  };
}
