// The card before a level: what it is, what there is to earn, what to take along.
import { LEVELS, MODES } from '../sim/levels.js';
import { SNACKS } from '../sim/kit.js';
import { PLACES, dayOf, record, slots } from '../app/campaign.js';
import { crown, footer, hint, leaf, minor, button, put, thousands } from './parts.js';
import { jars } from './jars.js';

const FEAST = {
  feast: { name: 'Midnight Feast', order: 'No end in sight', line: 'Courses keep coming until you cannot. Every second one, you may pick a snack.' },
  daily: { name: 'Dish of the Day', order: 'The same for everybody, until midnight', line: 'One menu, one day, one score to be unreasonable about.' },
};
const MOOD = { gentle: 'Eight hearts, more warning. They are just as angry.', proper: 'Six hearts. The way they would like it.', ferocious: 'Four hearts, bigger crowds, no manners. There is a crown in it.' };

export const card = {
  name: 'card', over: 'map',
  html: `<div class="menu"><p class="order"></p><h2></h2><p class="line"></p>
    <ul class="goals"></ul>
    <div class="best"></div>
    <div class="field"><span class="label">How angry are they</span><div class="modes">${Object.values(MODES).map((m) => `<button type="button" class="chip" data-do="mode" data-id="${m.id}"><span>${m.name}</span></button>`).join('')}</div><p class="mood"></p></div>
    <div class="field"><span class="label"></span><div class="bib"></div></div>
    <div class="actions">${button('begin', 'Break in', 'data-first')}${minor('pantry', 'Pantry')}</div></div>
    ${footer(hint('ok', 'Choose'), hint('back', 'Back to the branch', 'back'))}`,
  style: `
#ui .card { place-items:start end; padding-top:1.5em; background:linear-gradient(90deg,#1a082600 30%,#1a0826b8 62%); padding-right:3.4em }
#ui .card .menu { width:27.5em; grid-template-columns:minmax(0,1fr); justify-items:stretch; gap:.8em; padding:1.6em 2.1em 1.5em!important }
#ui .card h2 { font-size:2.1em; line-height:1.02; margin-top:-.3em }
#ui .card .order, #ui .label { font-size:.8em; color:var(--thread) }
#ui .card .line { font:italic 600 1.02em/1.3 Georgia,serif; color:#f0d9ea }
#ui .goals { list-style:none; margin:0; padding:.6em .9em; display:grid; gap:.42em; border-radius:1em; background:#1c0b1f8c; box-shadow:inset 0 .12em .3em #12061a }
#ui .goals li { display:grid; grid-template-columns:1.7em 1fr; gap:.6em; align-items:center; font-size:.94em }
#ui .goals .leaf { width:1.55em }
#ui .best { font-size:.9em; color:#e5c5dd; display:flex; gap:.6em; align-items:center }
#ui .best b { color:var(--bone); font:900 1.25em/1 Georgia,serif }
#ui .best .crown { width:1.5em }
#ui .field { display:grid; gap:.4em }
#ui .modes { display:grid; grid-template-columns:1fr 1fr 1.15fr; gap:.45em }
#ui button.chip { min-width:0; padding:.5em .6em; font-size:.95em; border-radius:1em 1.2em .9em 1.1em }
#ui .mood { font-size:.82em; color:#e5c5dd; min-height:1.2em }
#ui .bib { display:flex; gap:.4em; align-items:center; min-height:1.4em }
#ui button.jar { background:none; box-shadow:none; min-width:0; padding:0; border-radius:.8em; transform:none }
#ui button.jar::before { display:none }
#ui .bib .jar { width:3.35em; flex:0 1 3.35em; opacity:.45; filter:saturate(.6) }
#ui .bib .jar img { width:100%; display:block }
#ui .bib .jar.on { opacity:1; filter:drop-shadow(0 0 .35em #ffcf8f) }
#ui .bib .none { font-size:.88em; color:#e5c5dd }
#ui .card .actions { display:flex; justify-content:space-between; align-items:center; gap:1em }
#ui .card .actions .main { flex:1; font-size:1.4em }
#ui .card .actions .minor { min-width:8em }`,

  make(el, { go, state }) {
    const $ = (s) => el.querySelector(s);
    let what = { id: 'rim' };
    function refresh() {
      const s = state(), feast = FEAST[what.id], l = LEVELS.find((x) => x.id === what.id);
      put($('.order'), feast ? feast.order : `${l.n} · ${PLACES.find((p) => p.id === l.place).name}`);
      put($('h2'), (feast ?? l).name); put($('.line'), (feast ?? l).line);
      $('.goals').hidden = !!feast;
      let best = '';
      if (feast) {
        const today = s.daily.day === dayOf(new Date()) ? s.daily.best : 0;
        best = what.id === 'daily' ? (today ? `Today <b>${thousands(today)}</b>` : 'Nobody has touched it yet today') : s.endless.best ? `Best <b>${thousands(s.endless.best)}</b> after ${s.endless.courses} courses` : 'Not a crumb eaten so far';
      } else {
        const rec = record(s, l.id);
        $('.goals').innerHTML = l.goals.map((g, i) => `<li>${leaf(rec.leaves[i])}<span>${g.text}</span></li>`).join('');
        best = rec.best ? `Best <b>${thousands(rec.best)}</b>${rec.crown ? crown : ''}` : 'Never tried. They still have hope.';
      }
      $('.best').innerHTML = best;
      for (const b of el.querySelectorAll('.modes button')) { b.classList.toggle('on', b.dataset.id === s.mode); b.setAttribute('aria-pressed', b.dataset.id === s.mode); }
      put($('.mood'), MOOD[s.mode]);
      const room = slots(s), pics = jars();
      put(el.querySelectorAll('.label')[1], s.owned.length ? `In the bib, ${s.packed.length} of ${room}` : 'The bib is empty');
      const bib = $('.bib'), focused = bib.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      bib.innerHTML = s.owned.length ? SNACKS.filter((x) => s.owned.includes(x.id)).map((x) => `<button type="button" class="jar${s.packed.includes(x.id) ? ' on' : ''}" data-do="pack" data-id="${x.id}" title="${x.name}. ${x.line}"><img src="${pics[x.id]}" alt="${x.name}"></button>`).join('') : '<p class="none">Crumbs buy snacks. Snacks change how you fight.</p>';
      if (focused) bib.querySelector(`[data-id=${focused}]`)?.focus();
    }
    return {
      enter(data) { if (data?.id) what = data; refresh(); },
      refresh,
      act(name) { if (name === 'begin') { go.begin(what); return true; } },
    };
  },
};
