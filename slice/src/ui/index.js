// All screens, sewn onto one page. A screen shows what it is told and asks `go` for everything else.
import { cabinet } from './cabinet.js';
import { card } from './card.js';
import { hud, hudStyle, makeHud } from './hud.js';
import { map } from './map.js';
import { credits } from './credits.js';
import { film } from './film.js';
import { help, pause, settings, title } from './menus.js';
import { makeNav } from './nav.js';
import { pantry } from './pantry.js';
import { offer, result } from './result.js';
import { photo } from './photo.js';
import { story } from './story.js';
import { shelf } from './shelf.js';
import { makeToast, toastHtml, toastStyle } from './toast.js';
import { makeLessons } from '../app/lessons.js';
import { relabel, glyph } from './glyphs.js';
import { paintTitle } from './scenery.js';
import { style } from './style.js';

const HASTY = ['results', 'offer'];
const SCREENS = [title, map, card, pantry, story, help, settings, pause, result, offer, credits, shelf, cabinet, photo, film];
// One gold for every leaf that was earned.
const dyes = '<svg width="0" height="0" style="position:absolute"><linearGradient id="gold" x2=".4" y2="1"><stop stop-color="#fff0b8"/><stop offset=".5" stop-color="#f2b052"/><stop offset="1" stop-color="#c25a35"/></linearGradient></svg>';

/** The title and nothing else, on the page before the clearing has even been thought about. */
export function curtain(root) {

  root.id = 'ui';
  root.innerHTML = `<style>${style}${title.style}</style><section class="title" inert>${title.html}</section>`;
  paintTitle(root);
}

/**
 * reminder () => one open goal and how far it is, for the quiet between two fights
 * coach    () => the line of the practice corner, or null      moment  () => what trophies are measured by, see app/deeds.js
 * vitrine  () => the turntable for the cabinet, see vitrine.js
 * darkroom () => the camera for the photo mode, see darkroom.js
 * go       everything a button can ask for, see app/game.js
 * state    () => progress and settings        sound  (what) => a small noise for a small thing
 */
export function makeUi({ root, go, state, sound, goals, coach, moment, reminder, vitrine, darkroom }) {

  root.id = 'ui';
  root.innerHTML = `<style>${style}${hudStyle}${toastStyle}${SCREENS.map((s) => s.style ?? '').join('')}</style>${dyes}${hud}${SCREENS.map((s) => `<section class="${s.name}" hidden>${s.html}</section>`).join('')}${toastHtml}`;
  const viewport = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio }, keys = () => state().settings.keys;
  const box = Object.fromEntries(SCREENS.map((s) => [s.name, root.querySelector(`section.${s.name}`)]));
  const play = makeHud(root, { key: (name) => glyph(name, device, keys()), coach, reminder, known: () => state().taught, lessons: makeLessons({ known: () => state().taught, learn: go.learn }) }), toast = makeToast(root), plate = root.querySelector('#hud');
  const made = Object.fromEntries(SCREENS.map((s) => [s.name, s.make(box[s.name], { go, state, sound, goals, moment, viewport, keys, vitrine, darkroom })])), rest = {};
  let stack = [], device = 'keys', hover = false, opened = 0, unseen = false;
  const top = () => stack.at(-1), base = () => [...stack].reverse().find((n) => SCREENS.find((s) => s.name === n)?.base || n === 'play');
  const nav = makeNav({ screen: () => box[top()] ?? root, sound, onBack: () => (hasty() ? null : made[top()]?.back ? made[top()].back() : go.back()) });

  /** Whoever is still hammering the mouse or Escape from the fight does not get to choose by accident. */
  const hasty = () => HASTY.includes(top()) && performance.now() - opened < 450;
  /** One key for once more, wherever the focus is. */
  const hurry = () => { const b = top() === 'results' && box.results.querySelector('[data-do=again]'); if (b) act(b); };
  /** The parcel has a key of its own as well. */
  const accept = () => { const b = top() === 'results' && box.results.querySelector('[data-do=gift]'); if (b) act(b); };
  /** The shoulders turn pages: places on the branch, pages of the shelf. */
  const turn = (by) => { if (made[top()]?.turn) { hover = false; sound('move'); nav.focus(made[top()].turn(by)); } };
  function act(b, e) {
    const name = b.dataset.do ?? 'set';
    if (hasty()) return;
    sound(name === 'back' ? 'back' : 'press');
    if (made[top()]?.act?.(name, b, e)) return;
    go[name]?.(b.dataset.id);
  }
  root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && box[top()]?.contains(b)) act(b, e); });
  // The mouse and the keys share one focus, so there is never a second thing lit up. Stops on the map only wave.
  root.addEventListener('pointerover', (e) => { const b = hover && e.target.closest('button:not([tabindex="-1"])'); if (b && !b.matches('.stop') && document.activeElement !== b && box[top()]?.contains(b)) { nav.focus(b); sound('move'); } });
  addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) { hover = true; root.classList.remove('keyed'); } });
  // A click next to a button must not leave the screen without a focus.
  root.addEventListener('mousedown', (e) => { if (!e.target.closest('button')) e.preventDefault(); });
  const WAY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
  addEventListener('keydown', (e) => {
    if (!top() || top() === 'play' || e.defaultPrevented) return;
    // In a film every key means the same.
    if (made[top()]?.press) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) made[top()].press(); return; }
    if (made[top()]?.key?.(e.code)) return;
    if (WAY[e.code]) { e.preventDefault(); hover = false; root.classList.add('keyed'); nav.step(WAY[e.code]); }
    if (e.code === 'Escape' && !e.repeat) { e.stopImmediatePropagation(); nav.back(); }
    if (e.code === 'KeyQ' || e.code === 'KeyE') turn(e.code === 'KeyE' ? 1 : -1);
    if (e.code === 'KeyR' && !e.repeat) hurry();
    if (e.code === 'KeyG' && !e.repeat) accept();
    if (e.code === 'Enter' && e.repeat) e.preventDefault();
  });
  addEventListener('resize', () => { Object.assign(viewport, { width: innerWidth, height: innerHeight, ratio: devicePixelRatio }); if (made.map.fit && stack.includes('map')) made.map.fit(); });

  return {
    say: play.say,
    /** A leaf is safe before the level is over, and so is a trophy. */
    earn: toast.leaf, deeds: toast.deeds, note: toast.note,
    /** Shows a stack of screens: the last one is in front, the last full picture below it stays visible. */
    show(next, data) {
      const before = top(), back = stack.length > next.length;
      if (before && box[before]?.contains(document.activeElement)) rest[before] = document.activeElement;
      if (before !== next.at(-1)) made[before]?.leave?.();
      stack = [...next];
      const now = top(), under = base();
      // Under a pause the play screen holds its breath, so that a menu card goes on where it was.
      plate.hidden = !stack.includes('play') || now === 'photo'; plate.classList.toggle('held', now !== 'play');
      for (const [name, el] of Object.entries(box)) {
        el.hidden = name !== now && name !== under;
        el.classList.toggle('under', name === under && name !== now);
        el.inert = name !== now;
      }
      if (now !== before) { opened = performance.now(); unseen = true; } // counted once more from its first picture, which may take its time
      if (now === 'play') { document.activeElement?.blur(); return; }
      if (under !== now) made[under]?.prepare?.();
      const first = made[now].enter?.(data);
      hover = false;
      nav.enter(back && data === undefined && rest[now]?.isConnected ? rest[now] : first);
      relabel(root, device, keys());
    },
    /** Progress changed while a screen is open. */
    refresh(what) { made[top()]?.refresh?.(); if (stack.includes('map')) made.map.refresh(); if (what === 'bought') made.pantry.ate(); relabel(root, device, keys()); },
    device(name) { if (name !== device) { device = name; document.body.classList.toggle('padded', name !== 'keys'); relabel(root, device, keys()); } },
    /** One reading of the controller, while a menu is open. */
    pad(read) {
      if (top() === 'help') made.help.held(read.down);
      made[top()]?.pad?.(read);
      if (made[top()]?.press) { if (read.pressed.size) made[top()].press(); return; }
      if (read.used) hover = false;
      if (read.move) { root.classList.add('keyed'); nav.step(read.move); }
      if (read.pressed.has('ok')) nav.press();
      if (read.pressed.has('x')) hurry();
      if (read.pressed.has('y')) accept();
      if (read.pressed.has('suck') || read.pressed.has('focus')) turn(read.pressed.has('focus') ? 1 : -1);
      if (read.pressed.has('back') || (read.pressed.has('pause') && top() === 'pause')) { sound('back'); nav.back(); }
    },
    get busy() { return !!made.settings.busy; },
    get top() { return top(); },
    /** Paint what will be needed soon. One picture per call, answers whether something is left to do. */
    prepare() { const next = ['map', 'pantry'].find((n) => !made[n].done); if (!next) return false; made[next].prepare(); made[next].done = true; return true; },
    on(e, w) { play.on(e, w); },
    draw(w, dt, camera, pointed) {
      const now = top(), under = base();
      if (unseen) { unseen = false; opened = performance.now(); }
      if (now !== 'film') toast.draw(dt, now === 'play'); // nobody talks during the film
      if (now === 'play') play.draw(w, dt, camera, pointed);
      else { made[now]?.draw?.(dt); if (under !== now) made[under]?.draw?.(dt, now === 'card'); }
    },
  };
}
