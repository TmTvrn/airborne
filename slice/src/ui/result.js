// What it came to: the numbers arrive in a rhythm, the best moment is told, the leaves land one by one.
import { crown, crumb, parcel, footer, hint, leaf, minor, button, put, thousands } from './parts.js';
import { jars } from './jars.js';
import { SNACKS } from '../sim/kit.js';
import { pairsOf } from '../app/pairs.js';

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

const ease = (u) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3, clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// The order things arrive in, in seconds. Three small knocks, a long roll, a stamp, then the leaves one after the other.
// All of it has its place from the start, so nothing moves away under a finger, and every button works meanwhile.
const KNOCKS = [0.3, 0.48, 0.66], ROLL = [0.9, 2.1], AFTER = 2.2, STORY = 2.45, LEAVES = 2.85, APART = 0.42;

/** One line about yourself: how this evening compares with your best one. */
function compare({ won, feast, score, gain }) {
  const { before } = gain, far = thousands(Math.abs(score - before));
  if (!before) return won || feast ? 'The first number to beat. It is yours' : 'No best yet. Get in once and it counts';
  if (score > before) return won || feast ? `${far} better than you have ever been` : `${far} above your best. If only you had stayed in`;
  return score > before * 0.9 ? `Only ${far} short of your best, ${thousands(before)}` : `Your best is ${thousands(before)}`;
}

export const result = {
  name: 'results', over: 'play',
  html: `<div class="menu"><div class="face"></div><h2></h2><p class="remark"></p>
    <div class="total"><b class="score">0</b><span class="new">New best</span><p class="versus"></p></div>
    <div class="sum"><span><b class="chain"></b>Best chain</span><span><b class="ate"></b>Swallowed</span><span><b class="hits"></b>Hits taken</span><span><b class="crumbs"></b><em>${crumb}Crumbs</em></span></div>
    <p class="moment"><small></small><span></span></p>
    <ul class="goals"></ul><p class="opened"></p><div class="present"></div><div class="actions"></div></div>${footer(hint('ok', 'Choose'), hint('x', 'Again', 'again'), hint('back', 'To the branch', 'back'))}`,
  style: `
#ui .results { background:radial-gradient(ellipse at 50% 45%,#210e29c9,#210e2966 75%) }
#ui .results .menu { width:36em; grid-template-columns:minmax(0,1fr); gap:.46em; justify-items:center; padding:1.2em 2.2em 1.1em!important; margin-top:2.6em }
#ui .results footer { left:auto; right:2.4em; flex-direction:column; align-items:flex-end; gap:.4em }
#ui .ribbon { width:8.6em; margin:-4.4em 0 -.9em; filter:drop-shadow(0 .18em .15em #190e20aa) }
#ui .results h2 { font-size:2.2em }
#ui .results .remark { font:italic 600 1.08em/1.32 var(--head); color:#f7dcea; text-align:center; max-width:25em }
#ui .results .total { position:relative; display:grid; justify-items:center; line-height:1 }
#ui .results .score { font:900 3.3em/1 var(--head); color:#ffe2a4; text-shadow:0 .05em #6b2c2c; font-variant-numeric:tabular-nums }
#ui .results .score.land { animation:settle .34s ease-out }
@keyframes settle { 30% { transform:scale(1.16) rotate(-1.5deg); color:#fff6dc } }
#ui .results .versus { margin-top:.25em; font-size:.92em; line-height:1.2; color:#e5c5dd }
#ui .results .late { opacity:0 }
#ui .results .come { animation:come .3s cubic-bezier(.3,1.5,.5,1) both }
@keyframes come { from { opacity:0; transform:translateY(.5em) } }
#ui .results .new { position:absolute; left:100%; top:.95em; white-space:nowrap; margin-left:-.4em; padding:.3em .7em; border-radius:.9em 1.1em .8em 1em; font:900 1.12em/1 var(--head); color:#231329; background:linear-gradient(#ffedb8,#efb36c); transform:rotate(-7deg) scale(0); transition:transform .3s cubic-bezier(.3,1.7,.5,1) }
#ui .results .new.on { transform:rotate(-7deg) scale(1) }
#ui .sum { display:flex; gap:1.9em; text-align:center; font-size:.86em; color:#e5c5dd }
#ui .sum span { min-width:5.4em }
#ui .sum b { display:block; font:900 1.75em/1.2 var(--head); color:var(--thread); font-variant-numeric:tabular-nums }
#ui .sum b.land { animation:settle .28s ease-out }
#ui .sum em { font-style:normal; display:flex; gap:.3em; align-items:center; justify-content:center }
#ui .sum .crumb { width:1em }
/* The moment is a ribbon somebody has embroidered in a hurry. */
#ui .results .moment { display:flex; gap:.8em; align-items:center; width:100%; padding:.5em 1em; border-radius:.5em .8em .6em .7em; color:#3b1a28; background:var(--weave),linear-gradient(#fff6dc,#f0d6ab); box-shadow:0 .16em .3em #12061a88,inset 0 0 0 .2em #fff6dc,inset 0 0 0 .26em #b9763f; font:italic 600 1em/1.25 var(--head) }
#ui .results .moment small { flex:none; font:900 .78em/1 var(--text); color:#9a4a3a }
#ui .results .goals { width:100%; padding-block:.45em; gap:.25em }
#ui .results .goals .leaf { transition:none }
#ui .results .goals li.wait .leaf.on .face, #ui .results .goals li.wait .leaf.on .vein { opacity:0 }
#ui .results .goals li.land .leaf { animation:land .52s cubic-bezier(.3,.6,.4,1) both }
#ui .results .goals small { opacity:.9 }
#ui .results .goals li.fresh { color:#ffe9b8 }
@keyframes land { 0% { transform:translate(9em,-15em) rotate(260deg) scale(3.4); opacity:0 } 25% { opacity:1 } 45% { transform:translate(4em,-6em) rotate(120deg) scale(2.6) } 80% { transform:scale(1.5,.8) } 100% { transform:none } }
#ui .results .opened { font-size:.92em; color:var(--thread); text-align:center }
#ui .results .opened .crown { width:1.4em; vertical-align:-.2em; margin-right:.4em }
#ui .results .actions { margin-top:.15em; display:flex; flex-wrap:wrap; justify-content:center; gap:.8em .9em; align-items:center }
#ui .results .actions button { white-space:nowrap }
#ui .results .actions .row { flex-basis:100% }
#ui .results .actions .main { font-size:1.4em; min-width:8em; padding:.5em 1.8em }
#ui .results .actions .main small { display:block; font:700 .54em/1.25 var(--text); text-shadow:none }
#ui .results .actions .minor { min-width:6.4em }
#ui .results .opened:empty, #ui .results .present:empty { display:none }
/* Somebody has left it on the doorstep. It hangs out of the card, so that nobody has to walk past it to get to the buttons. */
#ui .results .present { position:absolute; left:calc(100% - 1.2em); bottom:3.2em; width:15.5em }
#ui .results .present button { display:grid; justify-items:center; gap:.3em; width:100%; min-width:0; padding:3.3em 1.1em .95em; font:600 .92em/1.32 var(--text); color:#3b1a28; text-shadow:none; background:var(--weave),linear-gradient(#fff6dc,#f0d6ab); border-radius:.5em .8em .6em .7em; box-shadow:0 .16em .3em #12061a88,inset 0 0 0 .2em #fff6dc,inset 0 0 0 .26em #b9763f; transform:rotate(1.6deg) }
#ui .results .present button::before { display:none }
#ui .results .present b { font:900 1.2em/1.1 var(--head) }
#ui .results .present kbd { margin-top:.35em }
#ui .parcel { overflow:visible }
#ui .results .present .parcel { position:absolute; top:-1.6em; left:50%; width:5em; margin-left:-2.5em; filter:drop-shadow(0 .2em .15em #12061a99); animation:nudge 2.6s 1.2s ease-in-out infinite }
@keyframes nudge { 0%,72%,100% { transform:none } 78% { transform:translateY(-.35em) rotate(-5deg) } 84% { transform:rotate(4deg) } 90% { transform:rotate(-2deg) } }`,

  make(el, { go, sound }) {
    const $ = (s) => el.querySelector(s), again = (node, name) => { node.classList.remove(name); void node.offsetWidth; node.classList.add(name); };
    let run = null, t = 0, ticks = 0, cues = [];
    /** What stands on the big button, and where it leads. */
    function onward({ won, feast, next, mark, level, gentler }) {
      const kind = gentler ? minor('gentler', 'Gentler, please') : '';
      if (won && !feast) return button('next', next ? `Next<small>${next.n} · ${next.name}</small>` : level.door ? 'Back to the branch' : 'The end', 'data-first') + minor('again', 'Again') + (level.door ? '' : minor('branch', 'Branch'));
      if (mark) return button('mark', `Back to “${mark.name}”`, 'data-first') + '<i class="row"></i>' + minor('again', 'From the start') + kind + minor('branch', 'Branch');
      return button('again', 'Again', 'data-first') + kind + minor('branch', 'Branch');
    }
    function show(data) {
      run = data; t = ticks = 0;
      const { won, gain, level, feast, stats, moment } = run, happy = won || feast;
      $('.face').innerHTML = portrait(happy);
      put($('h2'), feast ? 'That will do' : won ? (level.boss ? 'Down it comes' : 'Stuffed!') : 'Carried out');
      put($('.remark'), run.remark); put($('.versus'), compare(run));
      put($('.moment small'), moment ? clock(moment.t) : ''); put($('.moment span'), moment?.text ?? ''); $('.moment').hidden = !moment;
      $('.new').classList.remove('on'); $('.score').classList.remove('land');
      $('.goals').hidden = !!feast || !won;
      $('.goals').innerHTML = feast ? '' : level.goals.map((g, i) => `<li class="${gain.leaves.includes(i) ? 'wait fresh' : ''}">${leaf(run.leaves[i])}<span>${g.text}${run.missing[i] && !run.leaves[i] ? ` <small>${run.missing[i]}</small>` : ''}</span></li>`).join('');
      $('.opened').innerHTML = [feast ? `${run.courses} course${run.courses === 1 ? '' : 's'}` : '', gain.crown ? `${crown}A crown, for being unreasonable` : '', gain.door ? `A crooked door has come open: “${gain.door.name}”` : '', gain.row > 1 ? `${gain.row} days in a row. They have started to set a place for you` : '', ...(happy ? [] : run.lost)].filter(Boolean).join('<br>');
      $('footer [data-do=again]').lastChild.data = run.mark ? 'From the start' : 'Again';
      $('.present').innerHTML = run.gift ? `<button type="button" data-do="gift">${parcel}<b>For you. No sender</b><span>${run.gift.line}</span><kbd data-g="gift"></kbd></button>` : '';
      $('.actions').innerHTML = onward(run);
      const arrive = (node, text) => () => { if (text !== undefined) { put(node, text); again(node, 'land'); } else { node.classList.remove('late'); again(node, 'come'); } sound('count'); };
      for (const s of ['.versus', '.moment', '.opened']) { $(s).classList.remove('come'); $(s).classList.add('late'); }
      for (const s of ['.chain', '.ate', '.hits', '.crumbs']) put($(s), '·');
      cues = [
        ...[['.chain', stats.bestChain], ['.ate', stats.eaten], ['.hits', stats.hits]].map(([s, n], i) => [KNOCKS[i], arrive($(s), String(n ?? 0))]),
        [ROLL[1], () => { again($('.score'), 'land'); sound('press'); }],
        [AFTER, () => { arrive($('.crumbs'), thousands(gain.crumbs))(); arrive($('.versus'))(); if (happy && gain.best && run.score > 0) $('.new').classList.add('on'); }],
        [STORY, () => { arrive($('.moment'))(); $('.opened').classList.remove('late'); again($('.opened'), 'come'); }],
        ...gain.leaves.map((leafIndex, k) => [LEAVES + k * APART, () => { $('.goals').children[leafIndex]?.classList.replace('wait', 'land'); sound('leaf'); }]),
      ];
      draw(0);
    }
    function draw(dt) {
      if (!run) return;
      t += dt;
      while (cues.length && t >= cues[0][0]) cues.shift()[1]();
      const u = ease((t - ROLL[0]) / (ROLL[1] - ROLL[0]));
      put($('.score'), thousands(run.score * u));
      // The roll starts as a drum and ends as single drops.
      if (u > 0 && u < 0.995 && t > ticks) { ticks = t + 0.045 + u * 0.09; sound('count'); }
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
#ui .offer .three b { font:900 1.25em/1.1 var(--head); color:var(--thread) }
#ui .offer .kit:empty { display:none }
#ui .offer .kit { display:flex; align-items:center; gap:.3em; font-size:.9em; color:#e5c5dd; min-height:2.6em }
#ui .offer .kit img { height:2.6em }
#ui .offer .three small { font:600 .92em/1.3 var(--text) }
/* It goes with something that is already on board: the most interesting thing anybody can know about it. */
#ui .offer .pair { align-self:end; margin-top:.3em; padding:.45em .7em .5em; border-radius:.7em .9em .6em .8em; border:.1em solid var(--lime); background:#1c0b1f8c; font:600 .88em/1.28 var(--text); color:#f3e6f0 }
#ui .offer .pair b { display:block; font-size:1.12em; color:var(--lime) }`,
  make(el, { go }) {
    return {
      enter({ list, kit }) {
        const pics = jars();
        el.querySelector('.kit').innerHTML = kit.length ? `Already on board ${kit.map((id) => `<img src="${pics[id]}" alt="">`).join('')}` : '';
        el.querySelector('.three').innerHTML = list.map((id) => SNACKS.find((s) => s.id === id)).filter(Boolean).map((s) => `<button type="button" data-do="take" data-id="${s.id}"><img src="${pics[s.id]}" alt=""><b>${s.name}</b><small>${s.line}</small>${pairsOf(s.id, kit).filter((c) => c.ready).slice(0, 1).map((c) => `<span class="pair"><b>${c.name}</b>With your ${c.other.name}: ${c.line}</span>`).join('')}</button>`).join('');
      },
      act(name, b) { if (name === 'take') { go.take(b.dataset.id); return true; } },
    };
  },
};
