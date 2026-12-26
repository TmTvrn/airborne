// Twenty-four things to be quietly proud of. Pure: the state and the moment go in, new trophies come out.
// The names and lines are what Steam shows as well, and `steam(id)` is the name it knows them by.
//
// moment { state, tally (this evening included), stats, evening: '' | 'won' | 'lost', feast, daily, health, streak: Set of verbs, practice }
//   `count` and `of`: a number to reach, shown as progress on the shelf · `when`: something that simply happens
import { DOORS } from '../sim/doors.js';
import { LEVELS } from '../sim/levels.js';
import { SNACKS } from '../sim/kit.js';

const finished = (id) => ({ state }) => !!state.levels[id]?.leaves[0];
const leaves = ({ state }) => Object.values(state.levels).reduce((n, l) => n + l.leaves.filter(Boolean).length, 0);
const crowns = ({ state }) => Object.values(state.levels).filter((l) => l.crown).length;
const ALL = (LEVELS.length + DOORS.length) * 3;
const own = (streak) => ['acid', 'goop', 'vacuum', 'longshot', 'return'].filter((v) => streak?.has(v)).length;

export const DEEDS = [
  { id: 'shoes', name: 'Shoes Off, Please', line: 'Get in. Do not take them off.', when: finished('rim') },
  { id: 'ship', name: 'Abandon Tea', line: 'Sink The Good Ship Enough.', when: finished('airship') },
  { id: 'tower', name: 'Structural Concerns', line: 'Unstack Everyone on Top.', when: finished('tower') },
  { id: 'kite', name: 'Closing Statement', line: 'End The Long Argument.', when: finished('kite') },
  { id: 'double', name: 'It’s Not Me, It’s You', line: 'Meet yourself and win.', when: finished('double') },
  { id: 'receipt', name: 'No Receipt', line: 'Give a bellyful of guests back.', when: ({ tally }) => tally.returned >= 1 },
  { id: 'bulk', name: 'Bulk Refund', line: 'Knock over 40 with a single Return.', count: ({ tally }) => tally.bestReturn, of: 40 },
  { id: 'buffet', name: 'All You Can Eat', line: 'Swallow 500 of them, in total. They were counting.', count: ({ tally }) => tally.eaten, of: 500 },
  { id: 'variety', name: 'Five-Course Violence', line: 'Use all five verbs in one chain.', when: ({ streak }) => own(streak) === 5 },
  { id: 'legend', name: 'Local Legend', line: 'Reach a chain of 40. It does not get worse than you.', count: ({ tally }) => tally.bestChain, of: 40 },
  { id: 'untouched', name: 'Spotless, Somehow', line: 'Finish a level without being hit.', when: ({ tally }) => tally.untouched >= 1 },
  { id: 'whisker', name: 'All Part of the Plan', line: 'Finish a level with one heart left.', when: ({ tally }) => tally.whiskers >= 1 },
  { id: 'diet', name: 'Just the Salad', line: 'Finish a level without swallowing anybody.', when: ({ tally }) => tally.fasts >= 1 },
  { id: 'outside', name: 'Next to the Shoes', line: 'Be carried out for the first time.', when: ({ tally }) => tally.losses >= 1 },
  { id: 'post', name: 'Return to Sender', line: 'Shoot down 40 Haulers before they deliver.', count: ({ tally }) => tally.intercepts, of: 40 },
  { id: 'leaves', name: 'Leaf Blower', line: 'Rip off 60 leaf roofs. Autumn came early.', count: ({ tally }) => tally.stripped, of: 60 },
  { id: 'critic', name: 'Two Stars', line: 'Silence 40 pipers with the longshot.', count: ({ tally }) => tally.critic, of: 40 },
  { id: 'bless', name: 'Bless You', line: 'Sneeze out five nets.', count: ({ tally }) => tally.sneezed, of: 5 },
  { id: 'manners', name: 'Rehearsed', line: 'Finish the practice corner. The cast was paid.', when: ({ practice }) => !!practice },
  { id: 'pantry', name: 'Twelve Empty Jars', line: 'Own every snack in the pantry.', count: ({ state }) => state.owned.length, of: SNACKS.length },
  { id: 'night', name: 'Tenth Helping', line: 'Survive ten courses of the Midnight Feast.', count: ({ tally }) => tally.courses, of: 10 },
  { id: 'daily', name: 'Regular Customer', line: 'Eat a Dish of the Day.', when: ({ daily, evening }) => !!daily && !!evening },
  { id: 'crowns', name: 'Royally Unreasonable', line: 'Collect four crowns on Ferocious.', count: crowns, of: 4 },
  { id: 'tree', name: 'The Whole Tree', line: `Earn all ${ALL} leaves.`, count: leaves, of: ALL },
];
export const deedOf = (id) => DEEDS.find((d) => d.id === id);
/** The achievement's API name on Steam. */
export const steam = (id) => 'DEED_' + id.toUpperCase();

/** How far along: 0..1, and the numbers behind it when there are any. */
export function progress(deed, moment) {
  if (!deed.count) return { u: deed.when(moment) ? 1 : 0, text: '' };
  const n = Math.min(deed.of, Math.floor(deed.count(moment)));
  return { u: n / deed.of, text: `${n} of ${deed.of}` };
}
/** The ones that have just been earned. */
export const earned = (moment) => DEEDS.filter((d) => !moment.state.deeds.includes(d.id) && progress(d, moment).u >= 1).map((d) => d.id);
