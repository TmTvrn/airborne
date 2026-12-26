// Which little film belongs where, and whether anybody wants to see it. The films themselves are in src/scenes.
// Nobody ever waits for one: a key skips it, a retry never shows one, and what has been seen is not shown again unless the player says so.
import { eveningOf } from './campaign.js';

/** Before an evening. A boss makes an entrance instead, and the very last evening has a film of its own first. */
export const overture = (id) => (id === 'double' ? ['finale', 'boss:double'] : eveningOf(id).boss ? [`boss:${id}`] : [id]);
/** Before the results. */
export const ending = (level, won) => [`${won ? 'won' : 'lost'}:${level.place}`];
/** The ones of `ids` that will be shown. `has(id)`: is there such a film? */
export const wanted = (state, ids, has) => (state.settings.films === 'never' ? [] : ids.filter((id) => has(id) && (state.settings.films === 'always' || !state.films.includes(id))));
