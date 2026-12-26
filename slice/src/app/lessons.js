// What the game teaches, at the moment it is needed. One line, one key, gone once the player has done it, and never again.
// Pure: it reads the world and its events. The screen draws the line, the save remembers what was learned.
import { KIND, REACH } from '../core/config.js';

const here = (e) => !e.dead && !(e.t < 0) && !e.leaving;
const near = (e, w) => e.d ?? Math.hypot(e.p.x, e.p.z);
const some = (w, test) => w.foes.some((e) => here(e) && test(e));
const small = (e) => !!KIND[e.kind]?.small;
const boss = (w, kind) => w.boss?.foe?.kind === kind;
const phase = (w) => w.boss?.phase ?? 1;

/**
 * text   the line. A word in square brackets becomes the key or button of that action
 * when   is this the moment?      done  does this event prove that it is understood?
 * covers alerts of the play screen that say the same thing and stay quiet meanwhile
 * The most urgent one stands first.
 */
export const LESSONS = [
  { id: 'plug', text: 'Nose plugged. Fill up with [goop] and sneeze', covers: ['plug'], when: (w) => w.plug > 0, done: (e) => e.type === 'unplug' && e.blown },
  { id: 'net', text: 'Pop the net with [acid] before it lands', covers: ['net'], when: (w) => w.throws.some((x) => x.net && !x.dead), done: (e) => e.type === 'swat' && e.net },
  { id: 'swat', text: 'Whatever they throw at you: [acid] pops it', covers: ['cannon', 'dirt'], when: (w) => !w.nose.dry && w.throws.some((x) => !x.net && !x.bomb && !x.goop && !x.dead && !x.back), done: (e) => e.type === 'swat' && !e.net && !e.mercy },
  { id: 'mirror', text: 'That is your goop. Breathe it in with [suck]', covers: ['goop'], when: (w) => boss(w, 'double') && phase(w) === 1, done: (e, w) => (e.type === 'gulp' && !!e.goop) || (e.type === 'phase' && boss(w, 'double')) },
  { id: 'foot', text: 'It lifts a foot. Now, [goop]', covers: ['foot'], when: (w) => boss(w, 'tower') && w.boss.foe.parts?.some((p) => !p.dead && p.open > 0.3), done: (e, w) => e.type === 'partGone' && boss(w, 'tower') },
  { id: 'balloons', text: 'Pop the balloons. Far off [focus], close by [acid]', covers: ['pods', 'ballast'], when: (w) => boss(w, 'airship') && phase(w) === 1, done: (e, w) => (e.type === 'partGone' || e.type === 'phase') && boss(w, 'airship') },
  { id: 'flaps', text: 'Hit the flaps while they are open', covers: ['hatch'], when: (w) => boss(w, 'airship') && phase(w) === 2, done: (e, w) => e.type === 'partGone' && boss(w, 'airship') && phase(w) >= 2 },
  { id: 'knots', text: 'A glowing knot is about to strike. Shoot it', covers: ['knot'], when: (w) => boss(w, 'kite') && w.boss.foe.parts?.some((p) => !p.dead && p.open > 0.2), done: (e, w) => e.type === 'partGone' && boss(w, 'kite') },
  { id: 'glider', text: 'Blue wings dive at you. Meet them with [acid]', covers: ['dive', 'line'], when: (w) => some(w, (e) => e.kind === 'glider' && (e.s === 'dive' || (e.s === 'warn' && e.wind > 0.25))), done: (e) => e.type === 'gone' && e.foe.kind === 'glider' && e.by !== 'crash' },
  { id: 'suck', text: 'They are close. Breathe in with [suck]', covers: ['grab', 'dry'], when: (w) => !(w.plug > 0) && some(w, (e) => small(e) && !e.sail && !e.pull && near(e) < 17), done: (e) => e.type === 'gulp' },
  { id: 'gold', text: 'The golden one has your crumbs. Breathe it in with [suck]', when: (w) => !(w.plug > 0) && some(w, (e) => e.gold), done: (e) => e.type === 'gold' && e.state === 'caught' },
  { id: 'acid', text: 'Hold [acid] on them. It cuts the seeds they hang on', when: (w) => some(w, (e) => e.kind === 'floater' && e.sail && near(e) < REACH + 2), done: (e) => e.type === 'snip' || (e.type === 'gone' && e.by === 'acid') },
  { id: 'goop', text: 'Hold [goop] and let go over the crowd', when: (w) => some(w, (e) => small(e) && !e.sail && !e.pull && e.s !== 'fall' && near(e) >= 13 && near(e) < 46), done: (e) => e.type === 'gone' && e.by === 'goop' },
  { id: 'roof', text: 'Acid runs off. Rip the leaf away with [suck]', when: (w) => some(w, (e) => e.kind === 'roof' && near(e) < 38), done: (e) => e.type === 'strip' },
  { id: 'digger', text: 'Something under the rug. [goop] on the bump', covers: ['dirt'], when: (w) => some(w, (e) => e.kind === 'digger' && e.s === 'under' && near(e) < 40), done: (e) => e.type === 'flip' },
  { id: 'piper', text: 'The tune makes them quick. Far away, so [focus]', covers: ['music'], when: (w) => some(w, (e) => e.kind === 'piper' && e.s === 'play'), done: (e) => e.type === 'silence' || (e.type === 'gone' && e.foe.kind === 'piper') },
  { id: 'focus', text: 'Far away: hold [focus], let go when the ring is full', when: (w) => some(w, (e) => e.load === 'ram' && near(e) >= 30), done: (e) => e.type === 'snipe' && !!e.foe && e.far },
  { id: 'bomb', text: 'Shoot the carrier when the bomb hangs over a crowd', covers: ['carrier'], when: (w) => some(w, (e) => e.load === 'bomb' && near(e) < 62), done: (e) => e.type === 'gone' && (e.by === 'bomb' || e.foe.load === 'bomb') },
  { id: 'armor', text: 'Too thick for acid. Soften it with [goop] first', when: (w) => some(w, (e) => (e.kind === 'brute' || e.kind === 'packer') && near(e) < 44), done: (e) => (e.type === 'hit' || e.type === 'gone') && e.by === 'goop' && ['brute', 'packer'].includes(e.foe.kind) },
  { id: 'return', text: 'Full belly. Hold [goop] to the end, give them back', when: (w) => w.belly.ready && !w.passengers.length && some(w, (e) => near(e) < 50), done: (e) => e.type === 'return' && e.burst },
  { id: 'wind', text: 'The wind carries your goop. Aim against it', covers: ['gust'], when: (w) => w.gust > 0.4, done: (e) => e.type === 'gust', late: true },
  { id: 'chain', text: 'Change what you use. Every change counts double', when: (w) => w.chain.n >= 6 && w.level.n > 1 && !w.rules?.byKind, done: (e) => e.type === 'chain' && e.n >= 14 },
];

const VERB = { acid: 'acid', goop: 'goop', suck: 'vacuum', focus: 'longshot' };
/** Behind a side door some keys do nothing or something else. Nobody is taught the usual thing there. */
const usual = (l, { rules }) => !rules?.id || [...l.text.matchAll(/\[(\w+)\]/g)].every(([, key]) => rules.verbs[VERB[key]] && !rules.how[VERB[key]]);

const LINGER = 1.2; // seconds a line stays when its moment flickers, and how long "Exactly" is shown after it was done
export const GAP = 10; // seconds from one lesson to the next. Nobody learns two things at once
const REST = 3; // and at least this long after the last one went away
/** `known` answers the ids learned so far, `learn(id)` keeps one. */
export function makeLessons({ known, learn }) {
  let now = null, quiet = 0, praise = 0, blown = 0, since = GAP, gone = REST;
  const open = (l) => !known().includes(l.id), end = () => { now = null; gone = 0; };
  return {
    /** The line to show, or null. `done` is true for the moment after the player got it right. */
    get now() { return now && { ...now, done: praise > 0 }; },
    reset() { now = null; quiet = praise = blown = 0; since = GAP; gone = REST; },
    on(e, w) {
      if (e.type === 'start') return this.reset();
      for (const l of LESSONS) {
        if (!open(l) || !l.done(e, w)) continue;
        // Nobody can prove they understood the wind. The second gust is enough.
        if (l.late && blown++ < 1) continue;
        learn(l.id);
        if (now?.id === l.id) praise = LINGER;
      }
    },
    draw(w, dt) {
      since += dt; gone += dt;
      if (praise > 0) { if ((praise -= dt) <= 0) end(); return; }
      if (now) {
        // The one that is being read stays until its moment is over, whatever else happens.
        if (now.when(w) && w.state === 'play') quiet = LINGER; else quiet -= dt;
        if (quiet > 0 && open(now) && w.state === 'play') return;
        end();
      }
      if (since < GAP || gone < REST || w.state !== 'play') return;
      now = LESSONS.find((l) => open(l) && usual(l, w) && l.when(w)) ?? null;
      if (now) { quiet = LINGER; since = 0; }
    },
  };
}
