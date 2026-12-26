// What you need to know while everything is happening. It reads the world and never changes it.
// Everything lives at the edge: the upper middle belongs to whoever is flying at you. Words stand in one pile at the bottom.
import { KIND } from '../core/config.js';
import { face } from './faces.js';
import { hudStyle } from './hudstyle.js';
import { leaf, put, thousands } from './parts.js';
import { makeSight, sight } from './sight.js';

const meter = (id, name) => `<div class="bar"><span>${name}</span><div class="track"><i id="${id}"></i></div></div>`;
// One word for everything that can hurt, the most urgent first.
const alerts = {
  drop: 'Hauler dropping a Ram', cannon: 'Ram firing', bomb: 'Bomb coming', net: 'Net! Swat it', dive: 'Glider diving', carrier: 'Bomb above', line: 'Glider lining up',
  dirt: 'Digger throwing', grab: 'Too close. Vacuum them', plug: 'Nose plugged. Full goop blows it out', music: 'A piper makes them quick', dry: 'Dry. Wait, or eat somebody',
};
const HURTS = ['drop', 'cannon', 'bomb', 'net', 'dive'], CALM = ['dry', 'music'];
function threat(w) {
  const some = (test) => w.foes.some(test);
  if (w.throws.some((x) => x.bomb && x.v.x < 0)) return 'bomb';
  if (w.throws.some((x) => x.net)) return 'net';
  if (some((e) => e.s === 'dive')) return 'dive';
  if (some((e) => e.load === 'bomb' && e.wind > 0)) return 'carrier';
  if (some((e) => e.load === 'ram' && e.wind > 0)) return 'drop';
  if (some((e) => e.kind === 'ram' && e.wind > 0.3)) return 'cannon';
  if (w.plug > 0) return 'plug';
  if (some((e) => e.s === 'warn' && e.wind > 0)) return 'line';
  if (some((e) => e.kind === 'digger' && e.wind > 0.3)) return 'dirt';
  if (some((e) => KIND[e.kind].small && e.s === 'tell' && e.wind > 0.45 && e.d <= 10)) return 'grab';
  if (w.nose.dry) return 'dry';
  return some((e) => e.kind === 'piper' && e.s === 'play') ? 'music' : '';
}
const hearts = (n) => '<i><svg viewBox="0 0 30 27"><path d="M15 25C-3 14 1 1 9 2Q14 2 15 8Q16 2 21 2C29 1 33 14 15 25Z"/></svg></i>'.repeat(n);
const SERVED = 3.6, LOW = 0.4; // seconds a menu card stays · below this much acid the ring at the pointer appears

export const hud = `<div id="hud" hidden>
  <div class="hurt"></div>
  <div class="vitals patch"><div id="hp"></div>${meter('wet', 'Acid')}<div class="precision"><b><kbd data-g="focus"></kbd>Longshot</b><span></span></div></div>
  ${sight}<div class="dot" hidden><svg viewBox="-22 -22 44 44" fill="none" stroke-linecap="round"><circle class="rail" r="17"/><circle class="arc" r="17" pathLength="1" stroke-dasharray="0 1" transform="rotate(-90)"/></svg><i></i></div>
  <div class="tally"><div class="score"></div><div class="wave"></div><div class="scene" hidden><b></b><small hidden>You may start from here</small></div></div>
  <div class="chain" hidden><b></b><span></span><i><i></i></i></div>
  <div class="charge patch"><div class="belly">${'<i></i>'.repeat(6)}</div><span class="return"><b>Ready</b><kbd data-g="goop"></kbd></span>${meter('goop', 'Goop')}</div>
  <div class="foot">
    <div class="gust patch" hidden><svg viewBox="0 0 60 30"><path d="M4 11H38q9 0 8 -6M4 18H48q8 0 6 7M10 25H30" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg><span>Wind</span></div>
    <div class="notice patch" hidden></div><div class="lesson patch" hidden></div>
    <div class="alarm patch" hidden><span></span></div>
    <div class="boss" hidden><span class="name"></span><div class="track"><u></u><i></i><span class="pips"></span></div></div>
  </div>
  <div class="earned" hidden></div><div class="course" hidden></div>
</div>`;
export { hudStyle };

/** lessons: see app/lessons.js · key(name): the key or button of an action, as text */
export function makeHud(root, { key, lessons }) {
  const box = root.querySelector('#hud'), $ = (s) => box.querySelector(s);
  const hp = $('#hp'), alarm = $('.alarm'), note = $('.notice'), lesson = $('.lesson'), hurt = $('.hurt'), acid = $('#wet'), goop = $('#goop'), chain = $('.chain'), boss = $('.boss'), seats = [...box.querySelectorAll('.belly i')], charge = $('.charge'), gust = $('.gust'), dot = $('.dot'), arc = $('.dot .arc'), earned = $('.earned'), menu = $('.course'), scene = $('.scene'), trail = $('.boss u');
  const aim = makeSight(box);
  let left = 0, shown = 0, links = 0, praise = 0, served = 0, announced = 0, blows = 1, plate = '', taught = '', hearty = 0, drained = 1, most = 0;
  const again = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  function say(text, seconds = 2) { put(note, text); note.hidden = false; left = seconds; again(note, 'in'); }
  /** The card of the next course comes while the clearing is still empty, so that nobody arrives behind it. */
  function serve(card) {
    if (!card || plate === card.dish) return;
    plate = card.dish; menu.innerHTML = `<small>${card.course}</small><b>${card.dish}</b><em>${card.hint}</em>`;
    menu.hidden = false; served = SERVED; again(menu, 'in');
  }
  function announce(name, kept) { put(scene.firstChild, name); scene.lastChild.hidden = !kept; scene.hidden = false; announced = 3.4; again(scene, 'in'); }

  /** The words at the bottom: one lesson, or one warning. Never both about the same thing. */
  function words(w, dt) {
    lessons.draw(w, dt);
    const l = lessons.now, text = l ? (l.done ? 'Exactly' : l.text.replace(/\[(\w+)\]/g, (_, name) => `<kbd>${key(name)}</kbd>`)) : '';
    if (text !== taught) { taught = text; lesson.innerHTML = text; lesson.hidden = !text; if (text) again(lesson, 'in'); }
    lesson.classList.toggle('done', !!l?.done);
    const seen = threat(w), warning = l && (l.covers?.includes(seen) || !HURTS.includes(seen)) ? '' : seen;
    if (alarm.dataset.threat !== warning) {
      alarm.dataset.threat = warning; put(alarm.firstChild, alerts[warning] ?? '');
      alarm.hidden = !warning; alarm.classList.toggle('hurts', HURTS.includes(warning)); alarm.classList.toggle('calm', CALM.includes(warning));
    }
    if (left > 0 && ((left -= dt) <= 0 || l)) { left = 0; note.hidden = true; }
    const windy = w.gust > 0.05; gust.hidden = !windy || !!l;
    if (windy) gust.classList.toggle('left', blows < 0);
  }
  function health(w) {
    const all = w.maxHealth ?? 6;
    if (hp.children.length !== all) hp.innerHTML = hearts(all);
    if (hearty !== w.health) {
      [...hp.children].forEach((el, i) => { el.classList.toggle('out', i >= w.health); if (i >= w.health && i < hearty) again(el, 'gone'); if (i < w.health && i >= hearty) again(el, 'back'); });
      hearty = w.health; hp.classList.toggle('last', w.health === 1);
    }
  }
  function numbers(w, dt) {
    const real = w.score ?? 0;
    // The score runs after the real one, so that a big one is seen arriving.
    shown += (real - shown) * Math.min(1, dt * 9);
    put($('.tally .score'), thousands(Math.abs(real - shown) < 1 ? real : shown));
    put($('.wave'), w.endless ? `Course ${(w.course ?? w.act) + 1}` : w.boss ? `Round ${w.boss.phase ?? 1} of ${w.boss.phases ?? 3}` : `${w.act + 1} of ${w.level?.acts?.length ?? 1}`);
    if (announced > 0 && (announced -= dt) <= 0) scene.hidden = true;
    const c = w.chain ?? { n: 0, t: 0 };
    chain.hidden = c.n < 2;
    if (!chain.hidden) {
      put(chain.firstChild, `× ${(1 + Math.min(4, c.n / 10)).toFixed(1)}`); put(chain.children[1], `chain of ${c.n}`);
      chain.querySelector('i i').style.transform = `scaleX(${c.t})`;
      if (c.n > links) again(chain, c.n - links > 1 ? 'leap' : 'up');
    }
    links = c.n;
  }
  /** How full, where the eyes are: a thin ring around the pointer, only while it has something to say. */
  function pointer(w, camera, pointed) {
    const n = w.nose; aim(n, camera, w.plug > 0);
    dot.hidden = !!n.focus; if (dot.hidden) return;
    dot.style.left = (n.cursorX ?? pointed.x) * 50 + 50 + '%'; dot.style.top = 50 - (n.cursorY ?? pointed.y) * 50 + '%';
    const mode = w.plug > 0 && !n.charge ? 'plugged' : n.charge > 0 ? (n.charge >= 1 ? 'full' : 'filling') : n.dry ? 'dry' : n.wet < LOW ? 'low' : '';
    if (dot.dataset.mode !== mode) dot.dataset.mode = mode;
    if (mode) arc.setAttribute('stroke-dasharray', `${mode === 'plugged' ? w.plug / 3 : n.charge || n.wet} 2`);
    dot.classList.toggle('on', !!(n.locked || n.swat)); dot.classList.toggle('sending', !!w.belly?.ready && n.charge > 0);
  }
  function belly(w) {
    const list = w.belly?.list ?? [];
    seats.forEach((el, i) => {
      const kind = list[i] ?? ''; if ((el.dataset.kind ?? '') === kind) return;
      el.dataset.kind = kind; el.classList.toggle('in', !!kind); el.innerHTML = kind ? face(kind) : '';
    });
    charge.classList.toggle('ready', !!w.belly?.ready);
  }
  function bossBar(w, dt) {
    const b = w.boss; if (boss.hidden === !!b) { boss.hidden = !b; if (b) { drained = 1; again(boss, 'in'); } }
    if (!b) return;
    const u = Math.min(1, Math.max(0, b.hp / (b.max || 1)));
    put($('.boss .name'), b.name ?? KIND[b.foe?.kind]?.name ?? ''); boss.querySelector('.track > i').style.transform = `scaleX(${u})`;
    drained = Math.max(u, drained - Math.max(0.05, (drained - u) * 1.6) * dt); trail.style.transform = `scaleX(${drained})`;
    const marks = Math.max(0, (b.phases ?? 3) - 1);
    if (most !== marks) { most = marks; $('.pips').innerHTML = '<i></i>'.repeat(marks); }
  }

  return {
    say,
    /** A leaf is safe before the level is over. */
    earn(text) { earned.innerHTML = `<span>${text}</span>${leaf(true)}`; earned.hidden = false; praise = 3.2; },
    on(e, w) {
      lessons.on(e, w);
      switch (e.type) {
        case 'start': left = announced = served = praise = 0; plate = ''; note.hidden = earned.hidden = menu.hidden = scene.hidden = true; shown = w.score ?? 0; links = 0; hearty = 0; break;
        case 'act': if (e.menu) serve(e.menu); if (!w.boss && e.name) announce(e.name, false); break;
        case 'checkpoint': if (!w.boss) scene.lastChild.hidden = false; else announce('Round over', true); break;
        case 'breath': serve(w.level?.acts?.[w.act + 1]?.menu); if (!menu.hidden) break; say('Catch your breath'); break;
        case 'snipe': if (e.foe?.dead && e.foe.load === 'ram') say('Return to sender', 1.4); else if (e.foe && !e.foe.dead && !e.far && !e.foe.boss) say('Too close for a longshot', 1.2); break;
        case 'gust': blows = e.dir; break;
        case 'unplug': say(e.blown ? 'Bless you' : 'That took a while', 1.2); break;
        case 'spill': say('The bib caught it. Everybody is out again', 1.8); break;
        case 'heal': say('That did you good. One heart back', 1.6); break;
        case 'home': if (!w.passengers.some((x) => !x.dead) && w.returnHits >= 4) say(`${w.returnHits} with one Return`, 1.8); break;
        case 'phase': case 'bossIn': { const line = e.line ?? e.text ?? w.boss?.line; if (line) say(line, 3.2); again(boss, 'in'); break; }
      }
    },
    draw(w, dt, camera, pointed) {
      if (served > 0 && (served -= dt) <= 0) menu.hidden = true;
      if (praise > 0 && (praise -= dt) <= 0) earned.hidden = true;
      const n = w.nose;
      health(w); numbers(w, dt); pointer(w, camera, pointed); belly(w); bossBar(w, dt); words(w, dt);
      acid.parentElement.classList.toggle('dry', n.dry || w.plug > 0); goop.parentElement.classList.toggle('full', n.charge === 1);
      acid.style.transform = `scaleX(${n.wet})`; goop.style.transform = `scaleX(${n.charge})`;
      hurt.style.opacity = w.hurt * 0.8;
    },
  };
}
