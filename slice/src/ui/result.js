// What it came to: the score counts up, the leaves land one by one, and somebody has something to say.
import { crown, crumb, footer, hint, leaf, minor, button, put, thousands } from './parts.js';
import { jars } from './jars.js';
import { SNACKS } from '../sim/kit.js';

/** The embroidered portrait. Its eyes tell the ending. */
const portrait = (won) => `<svg class="ribbon" viewBox="-105 -77 210 155" fill="#241228" stroke="#281122" stroke-width="3">
    <path d="M-6 26L-95 52L-82 23L-102 6L-42 -6L41 -6L102 6L82 23L95 52L6 26Z" fill="${won ? '#d48945' : '#8b719c'}"/>
    <circle r="65" fill="#592849" stroke="#a46f57"/><circle r="59" stroke="#eab878" stroke-dasharray="4 5" fill="#33172d"/>
    <g transform="rotate(${won ? -7 : 12})">
      <circle r="38" fill="#db9150"/>
      <path d="M-26 -13Q-46 -46 -51 16Q-26 21 -26 -13M26 -13Q46 -46 51 16Q26 21 26 -13" fill="#457479"/>
      <path d="M0 -34Q-28 -42 -16 -53Q-4 -55 0 -34Q8 -60 19 -52Q24 -41 0 -34" fill="#edbc60"/>
      ${[-17, 17].map((x) => `<g transform="translate(${x} -8)">${won ? '<path d="M-9 0Q0 10 9 0" fill="none" stroke-width="5"/>' : '<circle r="11" fill="#ffedbd"/><circle cx="4" cy="-3" r="4"/>'}</g>`).join('')}
      <path d="M-9 6Q0 -7 9 6Q11 34 24 29L29 46Q-12 60 -9 6Z" fill="#784658"/><circle cx="3" cy="15" r="6" fill="#dfb56e"/><circle cx="10" cy="34" r="6" fill="#dfb56e"/>
    </g></svg>`;

const ease = (u) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3;

export const result = {
  name: 'results', over: 'play',
  html: `<div class="menu"><div class="face"></div><h2></h2><p class="remark"></p>
    <div class="total"><b class="score">0</b><span class="new">New best</span></div>
    <div class="sum"><span><b class="chain"></b>Best chain</span><span><b class="ate"></b>Swallowed</span><span><b class="hits"></b>Hits taken</span><span><b class="crumbs"></b><em>${crumb}Crumbs</em></span></div>
    <ul class="goals"></ul><p class="opened"></p><div class="actions"></div></div>${footer(hint('ok', 'Choose'), hint('back', 'To the branch', 'back'))}`,
  style: `
#ui .results { background:radial-gradient(ellipse at 50% 45%,#210e29c9,#210e2966 75%) }
#ui .results .menu { width:33em; grid-template-columns:minmax(0,1fr); gap:.72em; justify-items:center; padding:1.4em 2.2em 1.6em!important; margin-top:2.6em }
#ui .ribbon { width:9.4em; margin:-4.6em 0 -.8em; filter:drop-shadow(0 .18em .15em #190e20aa) }
#ui .results .remark { font:italic 600 1.08em/1.32 Georgia,serif; color:#f7dcea; text-align:center; max-width:25em }
#ui .results .total { position:relative; display:grid; justify-items:center; line-height:1 }
#ui .results .score { font:900 3.5em/1.05 Georgia,serif; color:#ffe2a4; text-shadow:0 .05em #6b2c2c; font-variant-numeric:tabular-nums }
#ui .results .new { position:absolute; left:100%; top:52%; white-space:nowrap; margin-left:.7em; padding:.28em .7em; border-radius:.9em 1.1em .8em 1em; font:900 .82em/1 Georgia,serif; color:#231329; background:linear-gradient(#ffedb8,#efb36c); transform:rotate(-7deg) scale(0); transition:transform .3s cubic-bezier(.3,1.7,.5,1) }
#ui .results .new.on { transform:rotate(-7deg) scale(1) }
#ui .sum { display:flex; gap:1.9em; text-align:center; font-size:.86em; color:#e5c5dd }
#ui .sum b { display:block; font:900 1.75em/1.25 Georgia,serif; color:var(--thread); font-variant-numeric:tabular-nums }
#ui .sum em { font-style:normal; display:flex; gap:.3em; align-items:center }
#ui .sum .crumb { width:1em }
#ui .results .goals { width:100% }
#ui .results .goals .leaf { transition:none }
#ui .results .goals li.wait .leaf.on .face, #ui .results .goals li.wait .leaf.on .vein { opacity:0 }
#ui .results .goals li.land .leaf { animation:land .52s cubic-bezier(.3,.6,.4,1) both }
#ui .results .goals li.fresh { color:#ffe9b8 }
@keyframes land { 0% { transform:translate(9em,-15em) rotate(260deg) scale(3.4); opacity:0 } 25% { opacity:1 } 45% { transform:translate(4em,-6em) rotate(120deg) scale(2.6) } 80% { transform:scale(1.5,.8) } 100% { transform:none } }
#ui .results .opened { font-size:.92em; color:var(--thread) }
#ui .results .opened .crown { width:1.4em; vertical-align:-.2em; margin-right:.4em }
#ui .results .actions { margin-top:.35em; display:flex; flex-wrap:wrap; justify-content:center; gap:.8em .9em; align-items:center }
#ui .results .actions button { white-space:nowrap }
#ui .results .actions .row { flex-basis:100% }
#ui .results .actions .main { font-size:1.4em; min-width:8em }
#ui .results .actions .minor { min-width:7.4em }
#ui .results .opened:empty { display:none }`,

  make(el, { go, sound }) {
    const $ = (s) => el.querySelector(s);
    let run = null, t = 0, landed = 0, ticks = 0;
    function show(data) {
      run = data; t = 0; landed = 0; ticks = 0;
      const { won, gain, level, feast } = run;
      $('.face').innerHTML = portrait(won || feast);
      put($('h2'), feast ? 'That will do' : won ? (level.boss ? 'Down it comes' : 'Stuffed!') : 'Carried out');
      put($('.remark'), run.remark);
      $('.new').classList.remove('on');
      $('.goals').hidden = !!feast || !won;
      $('.goals').innerHTML = feast ? '' : level.goals.map((g, i) => `<li class="${gain.leaves.includes(i) ? 'wait fresh' : ''}">${leaf(run.leaves[i])}<span>${g.text}</span></li>`).join('');
      $('.opened').innerHTML = feast ? `${run.courses} course${run.courses === 1 ? '' : 's'}` : gain.crown ? `${crown}A crown, for being unreasonable` : won ? '' : run.lost;
      // Next stands first after a win. After a loss the way back in does.
      $('.actions').innerHTML = won && !feast ? button('next', run.next ? 'Next' : 'The end', 'data-first') + minor('again', 'Again') + minor('branch', 'Branch')
        : run.mark ? button('mark', `Back to “${run.mark.name}”`, 'data-first') + '<i class="row"></i>' + minor('again', 'From the start') + minor('branch', 'Branch')
          : button('again', 'Again', 'data-first') + minor('branch', 'Branch');
      draw(0);
    }
    function draw(dt) {
      if (!run) return;
      t += dt;
      const { stats, gain } = run, u = ease((t - 0.35) / 1.5);
      put($('.score'), thousands(run.score * u));
      put($('.chain'), String(Math.round((stats.bestChain ?? 0) * ease((t - 0.5) / 0.9)))); put($('.ate'), String(Math.round((stats.eaten ?? 0) * ease((t - 0.65) / 0.9))));
      put($('.hits'), String(Math.round((stats.hits ?? 0) * ease((t - 0.8) / 0.6)))); put($('.crumbs'), thousands(gain.crumbs * ease((t - 0.95) / 1)));
      if (u > 0 && u < 0.995 && t > ticks) { ticks = t + 0.055; sound('count'); }
      if (u >= 0.995 && gain.best && run.score > 0) $('.new').classList.add('on');
      while (landed < gain.leaves.length && t > 1.95 + landed * 0.5) {
        const row = $('.goals').children[gain.leaves[landed++]];
        row?.classList.replace('wait', 'land'); sound('leaf');
      }
    }
    return { enter: show, draw, refresh() {}, act(name) { if (name in go.after) { go.after[name](); return true; } } };
  },
};

/** Midnight Feast, between courses: one of three. */
export const offer = {
  name: 'offer', over: 'play',
  html: `<div class="menu"><h2>Something small in between?</h2><p class="remark">One of these. The others will be offended.</p><div class="three"></div><p class="kit"></p></div>${footer(hint('ok', 'Eat it'))}`,
  style: `
#ui .offer .menu { gap:1em }
#ui .offer .three { display:grid; grid-template-columns:repeat(3,14em); gap:1.1em }
#ui .offer .three button { min-width:0; padding:.9em 1em 1.2em; display:grid; justify-items:center; gap:.4em; font-size:1em; color:var(--bone); background:linear-gradient(#46265a,#2b1434); align-content:start }
#ui .offer .three img { width:6.6em }
#ui .offer .three b { font:900 1.25em/1.1 Georgia,serif; color:var(--thread) }
#ui .offer .kit:empty { display:none }
#ui .offer .kit { display:flex; align-items:center; gap:.3em; font-size:.9em; color:#e5c5dd; min-height:2.6em }
#ui .offer .kit img { height:2.6em }
#ui .offer .three small { font:600 .92em/1.3 'Trebuchet MS',sans-serif }`,
  make(el, { go }) {
    return {
      enter({ list, kit }) {
        const pics = jars();
        el.querySelector('.kit').innerHTML = kit.length ? `Already on board ${kit.map((id) => `<img src="${pics[id]}" alt="">`).join('')}` : '';
        el.querySelector('.three').innerHTML = list.map((id) => SNACKS.find((s) => s.id === id)).filter(Boolean).map((s) => `<button type="button" data-do="take" data-id="${s.id}"><img src="${pics[s.id]}" alt=""><b>${s.name}</b><small>${s.line}</small></button>`).join('');
      },
      act(name, b) { if (name === 'take') { go.take(b.dataset.id); return true; } },
    };
  },
};
