// Screens consume simulation events. They never advance the game or arm a weapon.
import { HEALTH } from '../core/config.js';
import { ACTS } from '../sim/acts.js';
import { scenery, logo, paintTitle } from './scenery.js';
import { controls, practice } from './help.js';
import { theatre, demonstration } from './rehearsal.js';
import { result } from './result.js';
import { sight, sightStyle, makeSight } from './sight.js';
import { style } from './style.js';

const button = (action, label) => `<button type="button" data-do="${action}">${label}</button>`;
const screen = (at, content, actions) => `<section class="${at}" hidden>
  ${at === 'title' ? scenery() : ''}<div class="menu">${content}<div class="actions">${actions}</div></div>
</section>`;
const meter = (id, name) => `<div class="bar"><span>${name}</span><div class="track"><i id="${id}"></i></div></div>`;

// A live attack wins over a wind-up, even if the waiting glider spawned first.
const alerts = {
  drop: 'Hauler dropping a Ram!',
  cannon: 'Ram firing!',
  bomb: 'Bomb incoming!',
  dive: 'Glider dive!',
  carrier: 'Bomb above!',
  line: 'Glider lining up!',
  grab: 'Hold F to vacuum!',
  dry: 'Acid refilling',
};
function threat(w) {
  if (w.throws.some((x) => x.bomb && x.v.x < 0)) return 'bomb';
  if (w.foes.some((e) => e.s === 'dive')) return 'dive';
  if (w.foes.some((e) => e.load === 'bomb' && e.wind > 0)) return 'carrier';
  if (w.foes.some(e => e.load === 'ram' && e.wind > 0)) return 'drop';
  if (w.foes.some(e => e.kind === 'ram' && e.wind > .3)) return 'cannon';
  if (w.foes.some((e) => e.s === 'warn' && e.wind > 0)) return 'line';
  if (w.foes.some((e) => e.s === 'tell' && e.wind > 0.45 && e.d <= 10)) return 'grab';
  return w.nose.dry ? 'dry' : '';
}

export function makeUi({ root, go }) {
  root.id = 'ui';
  const again = button('start', 'Again');
  root.innerHTML = `<style>${style}${demonstration}${sightStyle}</style>
    <div id="hud" hidden>
      <div class="hurt"></div>
      <div class="vitals patch"><div id="hp">${'<i>♥</i>'.repeat(HEALTH)}</div>${meter('wet', 'Acid')}<div class="precision"><b>Shift · Longshot</b><span></span></div></div>
      ${sight}
      <div class="wave patch"></div>
      <div class="charge patch">${meter('goop', 'Goop')}</div>
      <div class="alarm patch" hidden><span></span></div><div class="notice patch" hidden></div>
    </div>
    ${screen('title', logo(), button('start', 'Break in') + button('help', 'How to play'))}
    ${screen('help', '<h2>How to play</h2><p class="hint">Aim with the mouse. Longshots hit hardest beyond the green arc.</p>' + theatre + controls, button('start', 'Break in') + button('back', 'Back'))}
    ${screen('pause', '<h2>Paused</h2>' + controls, button('resume', 'Resume') + button('start', 'Restart') + button('sound', 'Sound on · M'))}
    ${screen('won', result(true), again)}
    ${screen('lost', result(false), again)}`;
  paintTitle(root);
  const $ = (s) => root.querySelector(s);
  const screens = [...root.querySelectorAll('section')],
    hearts = [...$('#hp').children];
  const hud = $('#hud'),
    alarm = $('.alarm'),
    note = $('.notice'),
    hurt = $('.hurt');
  const warningText = alarm.querySelector('span');
  const acid = $('#wet'),
    goop = $('#goop'),
    wave = $('.wave');
  const aim = makeSight(hud);
  const clearKeys = practice($('.help'));
  let shown = '',
    help = false,
    left = 0;

  function show(at) {
    if (at === shown) return;
    if (shown === 'help') clearKeys();
    shown = at;
    hud.hidden = at !== 'play';
    for (const s of screens) s.hidden = !s.classList.contains(at);
    if (hud.hidden) $('section:not([hidden]) button').focus({ preventScroll: true });
  }
  function toggleSound() {
    const muted = go.toggleSound();
    $('[data-do=sound]').textContent = muted ? 'Sound off · M' : 'Sound on · M';
    if (shown === 'play') say(muted ? 'Sound off' : 'Sound on', .7);
  }
  root.addEventListener('click', (e) => {
    const action = e.target.closest('button')?.dataset.do;
    if (!action) return;
    help = action === 'help';
    if (action === 'sound') return toggleSound();
    if (action === 'start') go.start();
    else if (action === 'resume') go.pause(false);
    else show(help ? 'help' : 'title');
  });
  window.addEventListener('keydown', (e) => {
    if (!e.repeat && e.code === 'KeyM' && (shown === 'play' || shown === 'pause')) return toggleSound();
    if (help && e.code === 'Escape') {
      help = false;
      show('title');
      return;
    }
    if (e.repeat || shown === 'play' || !shown) return;
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      const buttons = [...$('section:not([hidden])').querySelectorAll('button')];
      const offset = e.code === 'ArrowUp' ? -1 : 1;
      buttons[(buttons.indexOf(document.activeElement) + offset + buttons.length) % buttons.length].focus();
    }
  });
  function say(text, duration = 2, tutorial = false) {
    note.classList.toggle('lesson', tutorial);
    note.textContent = text;
    note.hidden = false;
    left = duration;
  }
  return {
    on(e, w) {
      if (e.type === 'start') {
        help = false;
        left = 0;
        note.hidden = true;
      }
      if (e.type === 'act') say(e.name);
      if (e.type === 'arrive' && e.foe.kind === 'hauler' && w.act === 0 && !w.stats.sniped)
        say('Aim at the moth · Hold Shift, then release', 4, true);
      if (e.type === 'snipe') {
        if (!e.foe) say('Missed!', .7);
        else if (e.foe.dead && e.foe.load === 'ram') say('Drop prevented!', 1.4);
        else if (e.foe.dead && e.far) say('Longshot!', .9);
        else if (!e.far) say('Close hit · Reduced power', 1);
      }
      if (e.type === 'breath') say('Catch your breath');
      if (e.type === 'won' || e.type === 'lost') {
        const { eaten, melted, hits, sniped = 0 } = w.stats;
        const counts = [eaten, melted, sniped, hits];
        $('.' + e.type + ' .sum')
          .querySelectorAll('b')
          .forEach((item, i) => {
            item.textContent = counts[i];
          });
      }
    },
    draw(w, dt, paused, camera) {
      show(paused ? 'pause' : help && w.state === 'title' ? 'help' : w.state);
      if (hud.hidden) return;
      if (left > 0 && (left -= dt) <= 0) note.hidden = true;
      const label = `Wave ${w.act + 1} / ${ACTS.length}`;
      if (wave.textContent !== label) wave.textContent = label;
      aim(w.nose, camera);
      const warning = threat(w);
      if (note.classList.contains('lesson') && (w.nose.focus || warning)) note.hidden = true;
      if (alarm.dataset.threat !== warning) {
        alarm.dataset.threat = warning;
        warningText.textContent = alerts[warning] ?? '';
        alarm.hidden = !warning;
      }
      acid.parentElement.classList.toggle('dry', w.nose.dry);
      goop.parentElement.classList.toggle('full', w.nose.charge === 1);
      hearts.forEach((el, i) => el.classList.toggle('out', i >= w.health));
      acid.style.transform = `scaleX(${w.nose.wet})`;
      goop.style.transform = `scaleX(${w.nose.charge})`;
      hurt.style.opacity = w.hurt * 0.8;
    },
  };
}
