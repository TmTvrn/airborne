// The plain screens: title, pause, how to play, settings.
import { controls, practice } from './help.js';
import { theatre, theatreStyle } from './rehearsal.js';
import { logo, paintTitle, scenery } from './scenery.js';
import { button, footer, hint, minor, put } from './parts.js';
import { keyName, label } from './glyphs.js';
import { FILMS, QUALITY, eveningOf, isNew, wish } from '../app/campaign.js';
import { shell } from '../app/shell.js';

// What the big button says to somebody who has been here before. It always has a reason to come in again.
const AGAIN = {
  on: (l) => ['Break in again', `${l.n} · ${l.name}`], door: (l) => ['Try the crooked door', l.name], leaf: (l) => ['Fetch a leaf', `Still hanging in “${l.name}”`],
  crown: (l) => ['Fetch a crown', `“${l.name}”, on Ferocious`], feast: () => ['Stay for dinner', 'The Midnight Feast never closes'],
};

export const title = {
  name: 'title', base: true, solid: true,
  html: `${scenery()}<div class="menu">${logo()}<div class="actions">${button('start', 'Break in', 'data-first')}<div class="row">${minor('branch', 'The branch')}${minor('help', 'How to play')}${minor('settings', 'Settings')}${minor('credits', 'Credits')}${shell.here ? minor('quit', 'Go home') : ''}</div></div></div>`,
  style: `
#ui .title .actions { gap:1.25em }
#ui .title .row { display:flex; gap:.7em }
#ui .title .row button { min-width:0; white-space:nowrap; font-size:.98em; padding:.62em 1.05em }
#ui .title .main { line-height:1.05 }
#ui .title .main small { display:block; margin-top:.3em; font:700 .5em/1.2 var(--text); text-shadow:none }
#ui .title.under .menu { visibility:hidden }`,
  make(el, { state }) {
    let ready = false;
    return {
      prepare() { if (!ready) paintTitle(el); ready = true; },
      enter() {
        this.prepare();
        // One press and it goes on where it stopped.
        const fresh = isNew(state()), next = wish(state()), [words, reason] = AGAIN[next.kind](eveningOf(next.id));
        el.querySelector('[data-first] span').innerHTML = fresh ? 'Break in' : `${words}<small>${reason}</small>`;
        el.querySelector('[data-first]').dataset.do = fresh ? 'start' : 'carry'; el.querySelector('[data-do=branch]').hidden = fresh;
      },
    };
  },
};

export const pause = {
  name: 'pause', over: 'play',
  html: `<div class="menu"><h2>Everybody holds still</h2><p class="hint"></p><ul class="goals"></ul>
    <div class="actions">${button('resume', 'Carry on', 'data-first')}${minor('mark', 'From the last quiet moment')}<div class="pair">${minor('again', 'Start over')}${minor('settings', 'Settings')}${minor('help', 'How to play')}${minor('practice', 'Practice corner')}${minor('branch', 'To the branch')}</div></div></div>${footer(hint('ok', 'Choose'), hint('back', 'Carry on', 'back'))}`,
  style: `
#ui .pause .menu { gap:.95em; width:29em; grid-template-columns:minmax(0,1fr); padding:1.7em 2.4em 1.9em!important }
#ui .pause .actions { gap:.8em; margin-top:.2em }
#ui .pause .main { font-size:1.4em; min-width:12em }
#ui .pause .pair { display:grid; grid-template-columns:1fr 1fr; gap:.65em }
#ui .pause .minor { min-width:12em }
#ui .pause .pair button:last-child { grid-column:1/-1; justify-self:center }
#ui .goals .off { opacity:.55; text-decoration:line-through }
#ui .goals small { margin-left:.35em; font-size:.92em; font-weight:800; color:var(--thread); white-space:nowrap }
#ui .pause .goals { width:100% }
#ui .pause .hint { text-align:center; line-height:1.35; text-wrap:balance }`,
  make(el, { go, goals }) {
    let said = null; // what it was told last. Whoever comes back from the settings brings nothing along
    return {
      enter(data = said) {
        said = data; put(el.querySelector('.hint'), data?.title ?? '');
        el.querySelector('.goals').innerHTML = goals(); el.querySelector('.goals').hidden = !el.querySelector('.goals').children.length;
        el.querySelector('[data-do=mark]').hidden = !data?.mark;
      },
      act(name) { if (name in go.after) { go.after[name](); return true; } },
    };
  },
};

export const help = {
  name: 'help',
  html: `<div class="menu"><h2>How to be a guest</h2><p class="hint">Try them here. Everybody on this stage is paid.</p>${theatre}${controls}<div class="actions">${button('back', 'Understood', 'data-first')}${minor('practice', 'Try it on the real stage')}</div></div>`,
  style: theatreStyle,
  make(el, { keys }) {
    const stage = practice(el, keys);
    return { enter() {}, leave: stage.clear, held: stage.show, draw: stage.draw };
  },
};

const slider = (name, label) => `<button type="button" class="set" data-set="${name}"><span>${label}</span><span class="value"><i class="track"><i></i></i><b></b></span></button>`;
const option = (name, label) => `<button type="button" class="set" data-set="${name}"><span>${label}</span><span class="value"><u>‹</u><b></b><u>›</u></span></button>`;
const ACTIONS = { acid: 'Acid', goop: 'Goop', suck: 'Vacuum', focus: 'Longshot', pause: 'Pause' };
const RANGE = { master: [0, 1, 0.1], music: [0, 1, 0.1], effects: [0, 1, 0.1], shake: [0, 1, 0.25], aim: [0.4, 2, 0.1] };
const MODES = ['gentle', 'proper', 'ferocious'], WORDS = { auto: 'By itself', high: 'High', medium: 'Medium', low: 'Low', gentle: 'Gentle', proper: 'Proper', ferocious: 'Ferocious', new: 'New ones', always: 'Always', never: 'Never' };

export const settings = {
  name: 'settings',
  html: `<div class="menu"><h2>House rules</h2><div class="two">
      <div class="list"><h3>Sound</h3>${slider('master', 'Everything').replace('<button', '<button data-first')}${slider('music', 'Music')}${slider('effects', 'Splashes, shouts')}
        <h3>Picture</h3>${option('quality', 'Quality')}${option('fullscreen', 'Fullscreen')}${slider('shake', 'Screen shake')}${option('films', 'Little films')}
        <h3>Memory</h3><button type="button" class="set" data-do="forget"><span>Start from nothing</span><span class="value"><b></b></span></button></div>
      <div class="list"><h3>Play</h3>${option('mode', 'Next try is')}${slider('aim', 'Controller aim')}<button type="button" class="set" data-do="relearn"><span>Explain everything again</span><span class="value"><b></b></span></button>
        <h3>Keys and mouse</h3><div class="binds">${Object.entries(ACTIONS).map(([a, label]) => `<p><span>${label}</span>${[0, 1].map((i) => `<button type="button" class="key" data-do="bind" data-id="${a}" data-slot="${i}"></button>`).join('')}</p>`).join('')}</div>
        <button type="button" class="set plain" data-do="unbind"><span>Put the keys back</span></button></div>
    </div><div class="actions">${button('back', 'Done')}${hint('side', 'Change')}</div></div>`,
  style: `
#ui .settings .actions { width:100%; justify-items:center }
#ui .settings .hint-key { position:absolute; left:2.9em; bottom:2.5em; display:flex; align-items:center; gap:.5em; font-size:.84em; color:#e5c5dd }
#ui .settings .menu { gap:1.1em; padding:1.6em 2.4em 1.7em!important }
#ui .two { display:grid; grid-template-columns:21em 21em; gap:2.6em }
#ui .list { display:grid; gap:.34em; align-content:start }
#ui .list h3 { margin:.65em 0 .1em; font:900 1.06em/1 var(--head); color:var(--thread) }
#ui .list h3:first-child { margin-top:0 }
#ui button.set { display:flex; justify-content:space-between; align-items:center; gap:1em; width:100%; min-width:0; padding:.5em .8em; font:700 .94em/1.2 var(--text); color:var(--bone); background:#1c0b1f73; box-shadow:none; border-radius:.75em .9em .7em .85em; text-shadow:none; transform:none }
#ui button.set::before, #ui button.key::before { display:none }
#ui button.set:focus { background:linear-gradient(#ffedb8,#efb36c); color:#231329; outline:none }
#ui .set > span:first-child { white-space:nowrap }
#ui .set .value { display:flex; align-items:center; gap:.55em }
#ui .set b { min-width:3.1em; white-space:nowrap; text-align:right; font-variant-numeric:tabular-nums }
#ui .set u { text-decoration:none; font-size:1.3em; line-height:.8; padding:0 .25em; opacity:.8 }
#ui .set u+b { min-width:5.4em; text-align:center }
#ui .set .track { width:7.6em; height:.62em; border-radius:1em; background:#12061a; box-shadow:0 0 0 .09em #c7935f; overflow:hidden }
#ui .set .track i { display:block; height:100%; background:linear-gradient(#ffe9b8,#e39a55) }
#ui .set.plain { justify-content:center; margin-top:.3em }
#ui .binds { display:grid; gap:.3em }
#ui .binds p { display:grid; grid-template-columns:1fr 6.9em 6.9em; gap:.45em; align-items:center; font-size:.94em; padding-left:.8em }
#ui button.key { min-width:0; padding:.42em .3em; font:700 .92em/1.1 var(--text); color:var(--bone); background:linear-gradient(#5c3a63,#35193f); border-radius:.6em; box-shadow:0 .14em #1c0923,inset 0 .06em .08em #b07784; text-shadow:none; min-height:2em }
#ui button.key:focus { outline:.13em solid var(--bone); outline-offset:.1em }
#ui button.key.wait { background:linear-gradient(#ffedb8,#efb36c); color:#231329 }`,

  make(el, { go, state }) {
    const rows = [...el.querySelectorAll('[data-set]')], keys = [...el.querySelectorAll('.key')];
    let waiting = null, sure = false; // forgetting everything takes two presses in a row
    const value = (name) => (name === 'mode' ? state().mode : state().settings[name]);
    function refresh() {
      for (const row of rows) {
        const name = row.dataset.set, v = value(name), range = RANGE[name], text = row.querySelector('b');
        if (range) { put(text, `${Math.round(v * 100)} %`); row.querySelector('.track i').style.width = `${((v - range[0]) / (range[1] - range[0])) * 100}%`; } else put(text, name === 'fullscreen' ? (v ? 'On' : 'Off') : WORDS[v]);
      }
      put(el.querySelector('[data-do=relearn] b'), state().taught.length ? 'Please' : 'Will do');
      put(el.querySelector('[data-do=forget] b'), sure ? 'Really everything?' : '');
      for (const b of keys) { const code = state().settings.keys[b.dataset.id][b.dataset.slot]; label(b, waiting === b ? 'Press a key' : code ? keyName(code) : '·'); b.classList.toggle('wait', waiting === b); }
    }
    function change(name, sign) {
      const v = value(name), range = RANGE[name], turn = (list) => list[(list.indexOf(v) + sign + list.length) % list.length];
      if (range) go.set(name, Math.round(Math.min(range[1], Math.max(range[0], v + sign * range[2])) * 100) / 100);
      else if (name === 'mode') go.mode(turn(MODES));
      else if (name === 'quality') go.set(name, turn(QUALITY));
      else if (name === 'films') go.set(name, turn(FILMS));
      else go.set(name, !v);
      refresh();
    }
    el.addEventListener('step', (e) => { const name = e.target.dataset?.set; if (name && (e.detail === 'left' || e.detail === 'right')) { e.preventDefault(); change(name, e.detail === 'left' ? -1 : 1); } });
    el.addEventListener('pointerdown', (e) => {
      const row = e.target.closest('[data-set]'), track = e.target.closest('.track'), range = row && RANGE[row.dataset.set];
      if (!track || !range) return;
      const slide = (m) => { const box = track.getBoundingClientRect(), u = Math.min(1, Math.max(0, (m.clientX - box.left) / box.width)), raw = range[0] + u * (range[1] - range[0]); go.set(row.dataset.set, Math.round(Math.round(raw / range[2]) * range[2] * 100) / 100); refresh(); };
      slide(e);
      const stop = () => { removeEventListener('pointermove', slide); removeEventListener('pointerup', stop); };
      addEventListener('pointermove', slide); addEventListener('pointerup', stop);
    });
    // While a key is awaited, everything goes to the key. Escape changes its mind.
    const take = (code) => { const b = waiting; waiting = null; if (code !== 'Escape' || b.dataset.id === 'pause') go.bind(b.dataset.id, +b.dataset.slot, code); refresh(); b.focus(); };
    addEventListener('keydown', (e) => { if (waiting) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) take(e.code); } }, true);
    addEventListener('pointerdown', (e) => { if (waiting) { e.preventDefault(); e.stopImmediatePropagation(); take('Mouse' + e.button); swallow = true; } }, true);
    let swallow = false;
    addEventListener('click', (e) => { if (swallow) { e.stopPropagation(); swallow = false; } }, true);
    return {
      enter() { sure = false; refresh(); }, refresh,
      leave() { waiting = null; },
      get busy() { return !!waiting; },
      act(name, b, e) {
        if (name === 'forget') { if (sure) go.forget(); else { sure = true; refresh(); } return true; }
        sure = false;
        if (b.dataset.set) { if (!e?.target.closest('.track') && !(RANGE[b.dataset.set] && e?.detail)) change(b.dataset.set, e?.target.tagName === 'U' && !e.target.nextElementSibling ? 1 : e?.target.tagName === 'U' ? -1 : 1); return true; }
        if (name === 'bind') { waiting = b; refresh(); return true; }
        if (name === 'relearn') { go.learn(); refresh(); return true; }
        if (name === 'unbind') { go.unbind(); refresh(); return true; }
      },
    };
  },
};
