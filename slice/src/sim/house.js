// House rules. Behind a side door the evening follows one rule more, or a few less, and the feast borrows one now and then.
//
// Every twist is a file in twists/ that exports
//   RULES       what the screens and the stage may read, copied into w.rules when it begins. The fields are listed in doors.js
//   make(g)     the hooks. Whatever a twist leaves out goes on as always:
//     open(act)            an act or a course begins                    close()              the next course has other rules
//     step(dt, input)      once a step, with everything that is pressed, forbidden or not
//     call(what, n, o)     stage directions of its own. True: done      busy()               true while the act must not end yet
//     harm(e, n, by, p)    true or false: dealt with. undefined: go on  splash(p, r, c, by)  true: this goop has done its work
//     live(e, dt, go)      true: it has moved, e.p included             haste(e)             how much faster somebody is
//     eats(e)              fits into the nose, or undefined             swallow(e)           true: not a matter for the belly
//     hidden(e)            the pointer does not find it                 hurt(p, by)          you have just lost a heart
//     landed(s)            true: a ball of yours came down, dealt with  allow(input)         which buttons work right now, if that changes
import * as appetite from './twists/appetite.js';
import * as bless from './twists/bless.js';
import * as boing from './twists/boing.js';
import * as cake from './twists/cake.js';
import * as dark from './twists/dark.js';
import * as fuse from './twists/fuse.js';
import * as snow from './twists/snow.js';
import * as tennis from './twists/tennis.js';

export const TWISTS = { appetite, boing, dark, snow, fuse, tennis, bless, cake };
const ALL = { acid: true, goop: true, vacuum: true, longshot: true };
/** The rules of every ordinary evening. */
export const plain = () => ({ id: null, name: '', line: '', verbs: { ...ALL }, how: {}, meter: null, byKind: false, sips: false, reach: 0, throat: 0, dark: 0, size: 0, ball: null, snow: [], blast: null, tennis: null, sneeze: 0, cake: null });

export function makeHouse(g) {
  const { w } = g;
  function rules(id = null) {
    if ((w.rules?.id ?? null) === id) return;
    g.house.close?.(); const { verbs, ...more } = TWISTS[id]?.RULES ?? {}, before = w.rules?.id;
    w.rules = { ...plain(), id, ...structuredClone(more), verbs: { ...ALL, ...verbs } };
    g.house = id ? TWISTS[id].make(g) : {};
    if (id || before) w.tell('rules', { id, name: w.rules.name, line: w.rules.line });
  }
  /** Forbidden buttons do nothing. The twist itself still hears them. */
  function allow(input) {
    if (!w.rules.id) return input; const ok = g.house.allow?.(input) ?? w.rules.verbs;
    return { x: input.x, y: input.y, acid: ok.acid && input.acid, goop: ok.goop && input.goop, suck: ok.vacuum && input.suck, focus: ok.longshot && input.focus };
  }
  w.rules = plain();
  Object.assign(g, { house: {}, rules, allow });
}
