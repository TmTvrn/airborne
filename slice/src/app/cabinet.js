// Who stands in the cabinet, what is written on the little card, and whether somebody has been met yet. Pure.
//
// fears  the verb they answer to first, and why. The names of the verbs are the ones of the rules
import { eveningOf, record } from './campaign.js';
import { KIND } from '../core/config.js';
import { LEVELS } from '../sim/levels.js';

export const EXHIBITS = [
  { kind: 'floater', lines: ['Travels by dandelion, because walking is for people with a plan.', 'The seeds are rented and due back by six.'], fears: 'acid', why: 'It cuts the seeds. The rest is gravity.' },
  { kind: 'runner', lines: ['Has never won an argument, a race or a fight.', 'Is on the way to all three.'], fears: 'goop', why: 'One full ball, one tidy row of feet.' },
  { kind: 'captain', lines: ['Owns the only whistle, and so far that has been enough of a qualification.', 'The cape was a curtain. The window is still upset.'], fears: 'acid', why: 'Without a captain nobody remembers what they came for.' },
  { kind: 'glider', lines: ['Built two wings and one reason not to look down.', 'The landing is somebody else’s department.'], fears: 'acid', why: 'Meet it while it is still taking aim.' },
  { kind: 'brute', lines: ['Wears a whole autumn, and it is always the same one.', 'Was told to be a wall. Has been a very good wall.'], fears: 'goop', why: 'Goop gets under the coat. After that even acid does.' },
  { kind: 'packer', lines: ['Four legs, one basket, and a crew that brings its own sandwiches.', 'Nobody in there has ever asked who is steering.'], fears: 'goop', why: 'Cover the basket before it is unpacked.' },
  { kind: 'hauler', lines: ['Delivers anything to anybody, usually from a great height.', 'You were out. It has left the ram with the neighbours.'], fears: 'longshot', why: 'Far away it is a parcel. Close by it is a problem.' },
  { kind: 'ram', lines: ['A door knocker for people who do not believe in doors.', 'Rolls in, aims, apologises to nobody.'], fears: 'goop', why: 'Goop slows it down. A longshot does the rest.' },
  { kind: 'dragon', lines: ['The smallest dragon in the world, with the largest luggage.', 'Breathes no fire. Has brought some along.'], fears: 'longshot', why: 'Best when the bomb hangs over the others.' },
  { kind: 'roof', lines: ['Four friends, one leaf, and eight opinions about left.', 'Dry since the spring. Will not stop mentioning it.'], fears: 'vacuum', why: 'Acid runs off a leaf. A leaf comes off in the draught.' },
  { kind: 'digger', lines: ['Came up in the wrong garden once and decided to be proud of it.', 'The spoon is from your kitchen.'], fears: 'goop', why: 'Goop on the moving bump, and out it comes.' },
  { kind: 'piper', lines: ['Plays for the others, from as far away as they could arrange.', 'Everybody runs faster. It is not clear in which direction.'], fears: 'longshot', why: 'Any concert has an end. This one has a dotted line.' },
  { kind: 'netter', lines: ['Two knitters, one loom, no small talk since the net before last.', 'It is made to your measurements. They only guessed the nose.'], fears: 'acid', why: 'Acid pops the net while it is still in the air.' },
  { kind: 'airship', lines: ['An entire village that moved out rather than say hello.', 'The mayor steers. The mayor’s trousers do the flying.'], fears: 'longshot', why: 'Far balloons for the longshot, near ones for the acid.' },
  { kind: 'tower', lines: ['It began as a misunderstanding about who would carry whom.', 'There is a view from the top. Nobody has enjoyed it.'], fears: 'goop', why: 'Wait for the lifted foot. Then goop, exactly there.' },
  { kind: 'kite', lines: ['Seven crews on one string, all of them holding the scissors.', 'They do agree on one thing, and it is you.'], fears: 'acid', why: 'Cut the knot that glows, not the one that is close.' },
  { kind: 'double', lines: ['Made of planks, good intentions and eleven evenings of watching you.', 'It says please. That is how they will tell you apart.'], fears: 'vacuum', why: 'Breathe in what it throws, and hand it back.' },
];
export const VERBS = { acid: 'Acid', goop: 'Goop', vacuum: 'The vacuum', longshot: 'The longshot' };

// What the program calls them when it does not use their name.
const ALIAS = { rush: ['runner', 'captain'], bomb: ['dragon'], floater: ['floater', 'runner'], hauler: ['hauler', 'ram'], brute: ['brute', 'captain'] };
const cast = (level) => new Set([level.boss, ...level.acts.flatMap((a) => a.list.flatMap(([, what]) => ALIAS[what] ?? what))].filter((k) => KIND[k]));

/** Has this one ever been on stage together with the player? Whoever comes with a save from before anybody counted has met everybody in the levels behind him. */
export const met = (state, kind, tally = state.tally) => (tally.met[kind] ?? 0) > 0 || LEVELS.some((l) => record(state, l.id).leaves[0] && cast(l).has(kind));
/** Where somebody is met first, for the silhouettes. */
export const debut = (kind) => { const l = LEVELS.find((x) => cast(eveningOf(x.id)).has(kind)); return l && `${l.n} · ${l.name}`; };
