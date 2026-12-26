// The card before a level: what it is, what there is to earn, what to take along.
import { MODES } from '../sim/levels.js';
import { SNACKS } from '../sim/kit.js';
import { PLACES, closest, dayOf, eveningOf, inARow, record, slots, tempted } from '../app/campaign.js';
import { pairsIn } from '../app/pairs.js';
import { dishOf } from '../app/dish.js';
import { crown, footer, hint, leaf, minor, button, put, thousands } from './parts.js';
import { jars } from './jars.js';

const FEAST = {
  feast: { name: 'Midnight Feast', order: 'No end in sight', line: 'Courses keep coming until you cannot. Every second one, you may pick a snack.' },
  daily: { name: 'Dish of the Day', order: 'Dish of the Day', line: 'The same for everybody, until midnight. Six hearts, no snacks from home, one score to be unreasonable about.' },
};
const MOOD = { gentle: 'Eight hearts, more warning. They are just as angry.', proper: 'Six hearts. The way they would like it.', ferocious: 'Five hearts, everybody sooner, no manners. There is a crown in it.' };

export const card = {
  name: 'card', over: 'map',
  html: `<div class="menu"><p class="order"></p><h2></h2><p class="line"></p>
    <p class="rule"><b>In here</b><span></span></p>
    <ul class="goals"></ul>
    <div class="best"></div>
    <div class="field"><span class="label">How angry are they</span><div class="modes">${Object.values(MODES).map((m) => `<button type="button" class="chip" data-do="mode" data-id="${m.id}"><span>${m.name}</span></button>`).join('')}</div><p class="mood"></p></div>
    <div class="field"><span class="label"></span><div class="bib"></div></div>
    <div class="actions">${button('begin', 'Break in', 'data-first')}${minor('back', 'Not yet')}</div></div>
    ${footer(hint('ok', 'Choose'), hint('back', 'Back to the branch', 'back'))}`,
  style: `
#ui .card { place-items:start end; padding-top:1.1em; background:linear-gradient(90deg,#1a082600 30%,#1a0826b8 62%); padding-right:3.4em }
#ui .card .menu { width:27.5em; grid-template-columns:minmax(0,1fr); justify-items:stretch; gap:.62em; padding:1.35em 2.1em 1.3em!important }
#ui .card h2 { font-size:2.1em; line-height:1.02; margin-top:-.3em }
#ui .card .order, #ui .label { font-size:.8em; color:var(--thread) }
#ui .card .line { font:italic 600 1.02em/1.3 var(--head); color:#f0d9ea }
#ui .card .rule { display:grid; grid-template-columns:auto 1fr; gap:.7em; align-items:baseline; padding:.5em .9em; border-radius:.9em 1.1em .8em 1em; color:#231329; background:var(--weave),linear-gradient(#ffedb8,#efb36c); line-height:1.25 }
#ui .card .best:empty { display:none }
#ui .card .menu:has(.rule:not([hidden])) { gap:.52em }
#ui .card .rule b { font:900 1.05em/1 var(--head) }
#ui .goals { list-style:none; margin:0; padding:.6em .9em; display:grid; gap:.42em; border-radius:1em; background:#1c0b1f8c; box-shadow:inset 0 .12em .3em #12061a }
#ui .goals li { display:grid; grid-template-columns:1.7em 1fr; gap:.6em; align-items:center; font-size:.94em }
#ui .goals .leaf { width:1.55em }
#ui .best { font-size:.9em; color:#e5c5dd; display:flex; gap:.6em; align-items:center }
#ui .best b { color:var(--bone); font:900 1.25em/1 var(--head) }
#ui .best span { display:flex; gap:.5em; align-items:baseline }
#ui .best:has(span + span) { flex-wrap:wrap; column-gap:1.6em; row-gap:.3em }
#ui .best span:not(.tip) { white-space:nowrap }
#ui .best .tip { gap:.8em; line-height:1.3 }
#ui .best .tip b { flex:none; font-size:1.1em; color:var(--lime) }
#ui .best .crown { width:1.5em }
#ui .field { display:grid; gap:.4em }
#ui .modes { display:grid; grid-template-columns:1fr 1fr 1.15fr; gap:.45em }
#ui button.chip { min-width:0; padding:.5em .6em; font-size:.95em; border-radius:1em 1.2em .9em 1.1em }
#ui .mood { font-size:.82em; color:#e5c5dd; min-height:1.2em }
#ui .bib { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:.45em }
#ui button.pocket { min-width:0; height:3.7em; padding:.2em .5em .2em .3em; display:flex; align-items:center; gap:.35em; font:700 .9em/1.12 var(--text); text-align:left; color:var(--bone); background:#1c0b1f8c; box-shadow:inset 0 .12em .3em #12061a; border-radius:.9em 1.1em .8em 1em; text-shadow:none }
#ui button.pocket::before { opacity:.3 }
#ui button.pocket img { height:3.2em }
#ui button.pocket.none { justify-content:center; text-align:center; color:#d3b3cb; font-weight:600 }
#ui .card .actions { margin-top:.35em; display:flex; justify-content:space-between; align-items:center; gap:1em }
#ui .card .actions .main { flex:1; font-size:1.4em }
#ui .card .actions .minor { min-width:8em }`,

  make(el, { go, state }) {
    const $ = (s) => el.querySelector(s);
    let what = { id: 'rim' };
    function refresh() {
      const s = state(), feast = FEAST[what.id], l = eveningOf(what.id);
      put($('.order'), feast ? feast.order : `${l.door ? 'A crooked door' : l.n} · ${PLACES.find((p) => p.id === l.place).name}`);
      put($('h2'), what.id === 'daily' ? dishOf(dayOf(new Date())) : (feast ?? l).name); put($('.line'), (feast ?? l).line);
      $('.goals').hidden = !!feast; $('.rule').hidden = !l?.rule; put($('.rule span'), l?.rule ?? '');
      // The daily is the same for everybody, so there is nothing to choose.
      for (const f of el.querySelectorAll('.field')) f.hidden = what.id === 'daily';
      // Nobody needs to see empty pockets before there is anything to put in.
      if (!s.owned.length && !tempted(s)) el.querySelectorAll('.field')[1].hidden = true;
      let best = '';
      if (feast) {
        const day = dayOf(new Date()), today = s.daily.day === day ? s.daily.best : 0, row = inARow(s, day);
        best = what.id === 'daily' ? [today ? `Today <b>${thousands(today)}</b>` : 'Not touched yet today', s.regular.best > today ? `Best ever <b>${thousands(s.regular.best)}</b>` : '', row > 1 || (row && !today) ? `<b>${row}</b> day${row > 1 ? 's' : ''} in a row${today ? '' : ', so far'}` : ''].filter(Boolean).map((x) => `<span>${x}</span>`).join('') : s.endless.best ? `Best <b>${thousands(s.endless.best)}</b> after ${s.endless.courses} courses` : 'Not a crumb eaten so far';
      } else {
        const rec = record(s, l.id);
        $('.goals').innerHTML = l.goals.map((g, i) => `<li>${leaf(rec.leaves[i])}<span>${g.text}${closest(s, l.id, i) ? ` <small>${closest(s, l.id, i)}</small>` : ''}</span></li>`).join('');
        best = rec.best ? `Best <b>${thousands(rec.best)}</b>${rec.crown ? crown : ''}` : l.rule ? '' : `<span class="tip"><b>Your nose says</b>${l.idea}</span>`;
      }
      $('.best').innerHTML = best;
      for (const b of el.querySelectorAll('.modes button')) { b.classList.toggle('on', b.dataset.id === s.mode); b.setAttribute('aria-pressed', b.dataset.id === s.mode); }
      put($('.mood'), MOOD[s.mode]); put($('.actions .main span'), feast ? 'Dig in' : 'Break in');
      const room = slots(s), pics = jars();
      put(el.querySelectorAll('.label')[1], s.packed.length ? ['In the bib', ...pairsIn(s.packed).map((c) => `${c.name}: ${c.line}`)].join(' · ') : s.owned.length ? 'The bib is empty. The pantry is not' : tempted(s) ? `The bib is empty, and you have ${thousands(s.crumbs)} crumbs` : 'The bib is empty');
      // Full pockets first, then the holes that could still be filled. All of them lead to the pantry.
      $('.bib').innerHTML = Array.from({ length: room }, (_, i) => SNACKS.find((x) => x.id === s.packed[i])).map((x) => `<button type="button" class="pocket${x ? '' : ' none'}" data-do="pantry" title="${x?.line ?? ''}">${x ? `<img src="${pics[x.id]}" alt=""><span>${x.name}</span>` : '<span>Room for a snack</span>'}</button>`).join('');
    }
    return {
      enter(data) { if (data?.id) what = data; refresh(); },
      refresh,
      act(name) { if (name === 'begin') { go.begin(what); return true; } },
    };
  },
};
