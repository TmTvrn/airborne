// The chain at the right edge: a word that grows, a pip for every verb that is in it, and a clean break when it ends.
import { STAGES, VERBS, factor, makeStreak, stageOf } from '../app/streak.js';
import { put } from './parts.js';

// One small sign per verb, drawn around 0,0.
const SIGN = {
  acid: '<path d="M0 -9Q8 2 5 6Q0 11 -5 6Q-8 2 0 -9"/>',
  goop: '<path d="M-9 5Q-10 -2 -4 -4Q-2 -10 4 -7Q10 -5 8 1Q12 7 4 7H-5Q-9 8 -9 5"/>',
  vacuum: '<path d="M-9 -7Q0 -2 9 -7Q6 0 3 2V8H-3V2Q-6 0 -9 -7"/>',
  longshot: '<path fill-rule="evenodd" d="M0 -9A9 9 0 1 1 0 9A9 9 0 1 1 0 -9M0 -5A5 5 0 1 0 0 5A5 5 0 1 0 0 -5M0 -2A2 2 0 1 1 0 2A2 2 0 1 1 0 -2"/>',
  return: '<path d="M8 6Q9 -5 -1 -5V-10L-10 -2L-1 5V0Q5 0 8 6"/>',
  bomb: '<path d="M-1 -5A7 7 0 1 0 4 -3L7 -7L4 -10L1 -5"/>',
};
export const chainHtml = `<div class="chain" hidden><div class="word"><b></b></div><div class="much"><b></b><span></span></div>
  <div class="signs">${VERBS.map((v) => `<svg viewBox="-12 -12 24 24" data-verb="${v}">${SIGN[v]}</svg>`).join('')}</div><i class="time"><i></i></i></div>`;

export const chainStyle = `
#hud .chain { position:absolute; top:4.6em; right:1.4em; display:grid; justify-items:end; gap:.3em; text-align:right; --hot:#f7cf94 }
#hud .chain::before { content:''; position:absolute; z-index:-1; inset:-1.4em -2em -1.4em -3em; background:radial-gradient(closest-side at 60% 50%,#1b0822c0,#1b082277 55%,#1b082200) }
#hud .chain[data-stage="2"] { --hot:#ffc04a } #hud .chain[data-stage="3"] { --hot:#ff9a4a } #hud .chain[data-stage="4"] { --hot:#ff7a6a } #hud .chain[data-stage="5"] { --hot:#d9fa94 }
#hud .word { min-height:1.3em; white-space:nowrap }
#hud .word b { display:inline-block; font:900 1.3em/1 Georgia,serif; color:var(--hot); transform-origin:100% 60%; text-shadow:0 .06em 0 #4a1c2c,0 0 .5em #1b0822 }
#hud .chain[data-stage="1"] .word b { font-size:1.45em } #hud .chain[data-stage="2"] .word b { font-size:1.65em } #hud .chain[data-stage="3"] .word b { font-size:1.85em } #hud .chain[data-stage="4"] .word b { font-size:2em } #hud .chain[data-stage="5"] .word b { font-size:2.15em }
#hud .chain[data-stage="4"] .word b, #hud .chain[data-stage="5"] .word b { animation:swagger .5s ease-in-out infinite alternate }
#hud .chain.grow .word b { animation:leap .42s ease-out }
#hud .much { display:flex; align-items:baseline; gap:.5em; white-space:nowrap }
#hud .much b { font:900 1.5em/1 Georgia,serif; color:#ffe9c0; transform-origin:100% 60%; display:inline-block; font-variant-numeric:tabular-nums }
#hud .much span { font-size:.88em; color:#f3dcee }
#hud .chain.up .much b { animation:thump .22s ease-out }
#hud .signs { display:flex; gap:.24em }
#hud .signs svg { width:1.7em; height:1.7em; fill:#1c0b1f; stroke:#d9a878; stroke-width:1.6; stroke-linejoin:round; opacity:.75; overflow:visible }
#hud .signs .on { fill:var(--hot); stroke:#2a1526; opacity:1 }
#hud .signs .now { transform:scale(1.22); filter:drop-shadow(0 0 .25em var(--hot)) }
#hud .signs .fresh { animation:leap .4s ease-out }
#hud .chain .time { display:block; height:.34em; width:9.2em; background:#1c0b1fcc; border-radius:1em; overflow:hidden }
#hud .chain .time i { display:block; height:100%; background:var(--hot); transform-origin:right }
/* A hit tears it in two. Running out of time only lets it go. */
#hud .chain.torn .much, #hud .chain.torn .signs, #hud .chain.torn .time, #hud .chain.spent .signs, #hud .chain.spent .time { visibility:hidden }
#hud .chain.torn .word b { color:#ff8a7a; animation:none; position:relative; clip-path:polygon(0 0,52% 0,44% 40%,55% 62%,47% 100%,0 100%) }
#hud .chain.torn .word { position:relative; animation:tearLeft .8s ease-in both }
#hud .chain.torn .word::after { content:attr(data-word); position:absolute; right:0; top:0; font:inherit; font:900 var(--size,1.3em)/1 Georgia,serif; color:#ff8a7a; clip-path:polygon(52% 0,100% 0,100% 100%,47% 100%,55% 62%,44% 40%); animation:tearRight .8s ease-in both }
#hud .chain.spent { animation:letgo 1.3s ease-in both }
@keyframes thump { 30% { transform:scale(1.25) rotate(-3deg) } }
@keyframes leap { 30% { transform:scale(1.5) rotate(-6deg); color:#fff } }
@keyframes swagger { from { rotate:-1.6deg } to { rotate:1.6deg } }
@keyframes tearLeft { 20% { transform:translateX(-.35em) } 100% { transform:translate(-.7em,2.2em) rotate(-14deg); opacity:.2 } }
@keyframes tearRight { 20% { transform:translateX(.7em) } 100% { transform:translate(1.6em,1.4em) rotate(30deg); opacity:.2 } }
@keyframes letgo { 75% { opacity:1 } 100% { opacity:0; transform:translateY(-.4em) } }`;

const TEAR = 0.8, FADE = 1.3; // seconds a broken one is still seen
export function makeChain(hud) {
  const el = hud.querySelector('.chain'), word = el.querySelector('.word'), much = el.querySelector('.much'), time = el.querySelector('.time i'), signs = Object.fromEntries([...el.querySelectorAll('svg')].map((s) => [s.dataset.verb, s])), streak = makeStreak();
  let before = 0, ending = 0, hit = false;
  const again = (node, name) => { node.classList.remove(name); void node.getBoundingClientRect(); node.classList.add(name); };
  const calm = () => el.classList.remove('torn', 'spent', 'grow', 'up');
  function clear() { before = ending = 0; hit = false; calm(); el.hidden = true; }
  function end() {
    if (el.hidden) return;
    calm(); if (stageOf(before) < 1) { el.hidden = true; return; }
    word.dataset.word = word.firstChild.textContent; word.style.setProperty('--size', getComputedStyle(word.firstChild).fontSize);
    el.classList.add(hit ? 'torn' : 'spent'); ending = hit ? TEAR : FADE;
    if (!hit) { put(much.firstChild, `${before} in a row`); put(much.lastChild, ''); }
  }
  return {
    on(e) {
      streak.on(e);
      if (e.type === 'start') clear();
      if (e.type === 'ouch' || e.type === 'spill') hit = true;
      if (e.type !== 'chain') return;
      for (const [verb, sign] of Object.entries(signs)) {
        const on = streak.used.has(verb);
        if (on && !sign.classList.contains('on')) again(sign, 'fresh');
        sign.classList.toggle('on', on); sign.classList.toggle('now', verb === e.verb);
      }
    },
    draw(w, dt) {
      const { n, t } = w.chain, stage = stageOf(n);
      if (n === 0 && before > 0) end();
      if (ending > 0 && (ending -= dt) <= 0) { calm(); el.hidden = true; }
      if (stage >= 0) {
        if (ending > 0 || el.hidden) { ending = 0; calm(); el.hidden = false; }
        const old = stageOf(before);
        if (stage !== old) { el.dataset.stage = stage; put(word.firstChild, STAGES[stage].word); if (stage > old && stage) again(el, 'grow'); }
        if (n !== before) { put(much.firstChild, `×${factor(n).toFixed(1)}`); put(much.lastChild, `${n} in a row`); again(el, 'up'); }
        time.style.transform = `scaleX(${Math.max(0, t)})`;
      } else if (n > 0 && !(ending > 0)) el.hidden = true;
      before = n; hit = false;
    },
  };
}
