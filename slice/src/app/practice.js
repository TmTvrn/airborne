// The practice corner: every verb once, on the real stage, against actors who are paid for it. Nothing can be lost here.
// It borrows the rules of a level without a program and calls the actors itself.
import { makeWorld } from '../sim/world.js';

const crowd = (w, from, to) => w.foes.filter((e) => !e.dead && e.d >= from && e.d <= to).length;
/** text: as in lessons.js · call: who comes · before: what is put right first · short: too few left to learn it from, send some more · done: the event that proves it */
export const STEPS = [
  { id: 'acid', text: 'Hold [acid] on them. It cuts the seeds they hang on', call: (w) => w.call('floater', 4, { a: 0.05, spread: 0.9, d: 32, y: 15, gap: 0.5 }), short: (w) => !w.foes.some((e) => e.sail), done: (e) => e.type === 'snip' || (e.type === 'gone' && e.by === 'acid') },
  { id: 'suck', text: 'Close by, breathe in with [suck]. Swallow three', call: (w) => w.call('floater', 5, { a: 0, spread: 0.6, d: 19, y: 7, gap: 0.3 }), short: (w) => crowd(w, 0, 30) < 1, done: (e, w) => e.type === 'gulp' && w.belly.list.length >= 3 },
  { id: 'return', text: 'Full belly. Hold [goop] to the end, give them back', call: (w) => w.call('rush', 10, { a: 0, form: 'row' }), short: (w) => crowd(w, 12, 60) < 4, done: (e) => e.type === 'return' && e.burst, before: (w) => { while (w.belly.list.length < 3) w.belly.list.push('runner'); w.belly.ready = true; } },
  { id: 'goop', text: 'Too thick for acid. Hold [goop], let go over it', call: (w) => { w.call('brute', 1, { a: 0.1, crew: false }); w.call('runner', 5, { a: 0.1, spread: 0.3 }); }, short: (w) => crowd(w, 10, 60) < 1, done: (e) => (e.type === 'hit' || e.type === 'gone') && e.by === 'goop' },
  { id: 'focus', text: 'Far away. Hold [focus], let go when the ring is full', call: (w) => w.call('hauler', 1, { a: 0.05 }), short: (w) => !w.foes.some((e) => e.kind === 'hauler' && e.load), done: (e) => e.type === 'snipe' && !!e.foe, before: (w) => { for (const e of w.foes) if (e.kind === 'ram') e.dead = true; } } // whatever it delivered goes back,
];
const PRAISE = 1.6, PAUSE = 0.9; // seconds "Exactly" stays · before the next ones come
// A program that only waits: a hush keeps the clock from hurrying, and its next entry never comes due.
const EMPTY = [{ name: 'Practice corner', list: [[0, 'hush'], [1e9, 'floater', 1]] }];

export function makePractice({ level, kit }) {
  const world = makeWorld({ level, kit, mode: 'gentle', acts: EMPTY });
  world.level = { ...world.level, boss: null, goals: [], wind: false };
  world.practice = true;
  let step = 0, wait = 1, praise = 0, over = 0;
  const now = () => STEPS[step];
  return {
    world,
    /** 0..1 once everything has been tried and applauded. */
    get finished() { return over > 2.4; },
    /** The line to show, written like a lesson. */
    get line() {
      if (step >= STEPS.length) return { id: 'bow', text: 'That is everything. They bow. You may too', done: true };
      return { id: 'try-' + now().id, text: now().text, done: praise > 0, step: step + 1, of: STEPS.length };
    },
    on(e) { if (now() && !(praise > 0) && !(wait > 0) && now().done(e, world)) praise = PRAISE; },
    draw(dt) {
      world.health = world.maxHealth; world.nose.dry = false; world.nose.wet = Math.max(world.nose.wet, 0.3);
      if (step >= STEPS.length) { over += dt; return; }
      if (praise > 0) { if ((praise -= dt) <= 0) { step++; wait = PAUSE; } return; }
      if (wait > 0) { if ((wait -= dt) <= 0) { now().before?.(world); now().call(world); } return; }
      if (now().short(world)) { now().before?.(world); now().call(world); }
    },
  };
}
