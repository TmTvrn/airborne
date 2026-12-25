// Screens consume simulation events. They never advance the game or arm a weapon.
import { HEALTH } from '../core/config.js';
import { ACTS } from '../sim/acts.js';
import { scenery, logo, paintTitle } from './scenery.js';
import { style } from './style.js';

const button = (action, label) => `<button type="button" data-do="${action}">${label}</button>`;
const controls = `<div class="controls">
  <p><b>Hold left mouse</b> Spray acid at flyers</p>
  <p><b>Hold right or Space</b> Release goop on the ground</p>
  <p><b>Hold F</b> Vacuum small ones to refill acid</p>
  <p><b>Esc or P</b> Pause</p>
</div>`;
const screen = (at, content, actions) => `<section class="${at}" hidden>
  ${at === 'title' ? scenery() : ''}<div class="menu">${content}<div class="actions">${actions}</div></div>
</section>`;
const meter = (id, name) => `<div class="bar"><span>${name}</span><div class="track"><i id="${id}"></i></div></div>`;

function threat(w) {
  if (w.throws.some(x => x.bomb && x.v.x < 0)) return 'Bomb incoming!';
  if (w.foes.some(e => e.load === 'bomb' && e.wind > 0)) return 'Bomb above!';
  if (w.foes.some(e => e.s === 'dive' || (e.s === 'warn' && e.wind > 0))) return 'Glider dive!';
  if (w.foes.some(e => e.s === 'tell' && e.wind > .45 && e.d <= 10)) return 'Hold F to vacuum!';
  if (w.nose.dry) return 'Acid refilling';
  return '';
}

export function makeUi({ root, go }) {
  root.id = 'ui';
  const again = button('start', 'Again');
  root.innerHTML = `<style>${style}</style>
    <div id="hud" hidden>
      <div class="hurt"></div>
      <div class="vitals patch"><div id="hp">${'<i>♥</i>'.repeat(HEALTH)}</div>${meter('wet','Acid')}</div>
      <div class="wave patch"></div>
      <div class="charge patch">${meter('goop','Goop')}</div>
      <div class="alarm patch" hidden></div><div class="notice patch" hidden></div>
    </div>
    ${screen('title', logo(), button('start','Break in') + button('help','How to play'))}
    ${screen('help', '<h2>How to play</h2>' + controls, button('start','Break in') + button('back','Back'))}
    ${screen('pause', '<h2>Paused</h2>' + controls, button('resume','Resume') + button('start','Restart'))}
    ${screen('won', '<h2>Stuffed!</h2><p class="sum"></p>', again)}
    ${screen('lost', '<h2>Carried away!</h2><p class="sum"></p>', again)}`;
  paintTitle(root);
  const $ = s => root.querySelector(s);
  const screens = [...root.querySelectorAll('section')], hearts = [...$('#hp').children];
  const hud = $('#hud'), alarm = $('.alarm'), note = $('.notice'), hurt = $('.hurt');
  const acid = $('#wet'), goop = $('#goop'), wave = $('.wave');
  let shown = '', help = false, left = 0;

  function show(at) {
    if (at === shown) return;
    shown = at;
    hud.hidden = at !== 'play';
    for (const s of screens) s.hidden = !s.classList.contains(at);
    if (hud.hidden) $('section:not([hidden]) button').focus({ preventScroll:true });
  }
  root.addEventListener('click', e => {
    const action = e.target.closest('button')?.dataset.do;
    if (!action) return;
    help = action === 'help';
    if (action === 'start') go.start();
    else if (action === 'resume') go.pause(false);
    else show(help ? 'help' : 'title');
  });
  root.addEventListener('keydown', e => {
    if (help && e.code === 'Escape') { help = false; show('title'); }
  });
  function say(text) {
    note.textContent = text;
    note.hidden = false;
    left = 2;
  }
  return {
    on(e,w) {
      if (e.type === 'start') { help = false; left = 0; note.hidden = true; }
      if (e.type === 'act') say(e.name);
      if (e.type === 'breath') say('Catch your breath');
      if (e.type === 'won' || e.type === 'lost') {
        const { eaten, melted, hits } = w.stats;
        $('.' + e.type + ' .sum').textContent = `${eaten} swallowed · ${melted} melted · ${hits} hits taken`;
      }
    },
    draw(w,dt,paused) {
      show(paused ? 'pause' : help && w.state === 'title' ? 'help' : w.state);
      if (hud.hidden) return;
      if (left > 0 && (left -= dt) <= 0) note.hidden = true;
      const label = `Wave ${w.act + 1} / ${ACTS.length}`;
      if (wave.textContent !== label) wave.textContent = label;
      const warning = threat(w);
      if (alarm.textContent !== warning) { alarm.textContent = warning; alarm.hidden = !warning; }
      hearts.forEach((el,i) => el.classList.toggle('out', i >= w.health));
      acid.style.transform = `scaleX(${w.nose.wet})`;
      goop.style.transform = `scaleX(${w.nose.charge})`;
      hurt.style.opacity = w.hurt * .8;
    },
  };
}
