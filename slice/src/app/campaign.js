// The rules of progress. Everything here is pure: a state goes in, a new state comes out.
// Nothing knows about the page, the clock or where a save is kept.
//
// state  { v, levels: { id: { leaves: [bool x3], best, crown } }, crumbs, owned: [snack], packed: [snack],
//          mode, seen: [story card], taught: [lesson], tally (see tally.js), deeds: [trophy], endless: { best, courses }, daily: { day, best }, settings,
//          films: [id] little films already seen, see films.js
//          close: { id: [n x3] } the nearest anybody came to an open goal, regular: { row, best } days in a row and the best of all daily dishes }
import { DOORS } from '../sim/doors.js';
import { LEVELS, MODES } from '../sim/levels.js';
import { SNACKS } from '../sim/kit.js';
import { LESSONS } from './lessons.js';
import { DEEDS } from './deeds.js';
import { measure } from './goals.js';
import { mendTally } from './tally.js';

export const VERSION = 2;
export const LEAF_BONUS = 15; // crumbs for every leaf earned for the first time
export const FEAST_FROM = 6; // Midnight Feast and the daily open after this level

export const PLACES = [
  { id: 'glade', name: 'The Front Garden', line: 'They call it a garden. You call it a starter.' },
  { id: 'lantern', name: 'Lantern Row', line: 'Everybody is awake. That is mostly your fault.' },
  { id: 'storm', name: 'The Windy Side', line: 'Hold on to something. Not to them.' },
  { id: 'heart', name: 'The Oldest Kitchen', line: 'This is where the smell comes from.' },
];

/** The way through the tree, and the side doors along it. A door is a level with { door: true, after: id, rule: 'one sentence' }. */
export const EVENINGS = [...LEVELS, ...DOORS];
export const eveningOf = (id) => EVENINGS.find((l) => l.id === id);

// Wordless pictures with one line each. `after` names the level that opens the card, the first one opens the game.
export const STORY = [
  { id: 'smell', after: null, line: 'It smelled something wonderful.' },
  { id: 'follow', after: 'airship', line: 'It followed its nose. There was a lot of it to follow.' },
  { id: 'alarm', after: 'tower', line: 'They sounded the alarm. Then the other alarm.' },
  { id: 'build', after: 'kite', line: 'They built a better monster. It said please.' },
  { id: 'cake', after: 'double', line: 'And there was one more plate.' },
];

export const KEYS = {
  acid: ['Mouse0', ''], goop: ['Mouse2', 'Space'], suck: ['KeyF', ''], focus: ['ShiftLeft', 'ShiftRight'], pause: ['Escape', 'KeyP'],
};
export const QUALITY = ['auto', 'high', 'medium', 'low'];
export const FILMS = ['new', 'always', 'never']; // which little films are shown
export const SETTINGS = { master: 0.8, music: 0.7, effects: 0.9, shake: 1, aim: 1, films: 'new', fullscreen: false, quality: 'auto', muted: false, keys: KEYS };
const RANGE = { master: [0, 1], music: [0, 1], effects: [0, 1], shake: [0, 1], aim: [0.4, 2] };

const number = (x, fallback = 0, low = 0, high = 1e9) => (Number.isFinite(x) ? Math.min(high, Math.max(low, x)) : fallback);
const known = (list, all) => [...new Set(Array.isArray(list) ? list : [])].filter((id) => all.some((x) => x.id === id));
const object = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const blank = () => ({ leaves: [false, false, false], best: 0, crown: false });

/** Whatever was stored, by whichever version, becomes a state the game can use. Unknown parts are left out, broken ones get their first value. */
export function mend(raw) {
  const from = object(raw), old = object(from.levels), levels = {};
  for (const { id } of EVENINGS) {
    if (!old[id]) continue;
    const l = object(old[id]);
    // Version 1 counted leaves, version 2 remembers which ones.
    const leaves = Array.isArray(l.leaves) ? l.leaves : [0, 1, 2].map((i) => i < number(l.leaves, 0, 0, 3));
    levels[id] = { leaves: [0, 1, 2].map((i) => leaves[i] === true), best: Math.floor(number(l.best)), crown: l.crown === true };
  }
  const owned = known(from.owned, SNACKS), state = {
    v: VERSION, levels, owned, crumbs: Math.floor(number(from.crumbs)),
    mode: MODES[from.mode] ? from.mode : 'proper',
    seen: known(from.seen, STORY),
    films: [...new Set(Array.isArray(from.films) ? from.films : [])].filter((id) => typeof id === 'string' && /^[a-z]+(:[a-z]+)?$/.test(id)).slice(0, 60),
    taught: known(from.taught, LESSONS),
    tally: mendTally(from.tally),
    deeds: known(from.deeds, DEEDS),
    endless: { best: Math.floor(number(object(from.endless).best)), courses: Math.floor(number(object(from.endless).courses)) },
    regular: { row: Math.floor(number(object(from.regular).row)), best: Math.floor(number(object(from.regular).best)) },
    close: mendClose(from.close),
    daily: { day: typeof object(from.daily).day === 'string' ? from.daily.day : '', best: Math.floor(number(object(from.daily).best)) },
    settings: mendSettings(from.settings),
  };
  state.packed = known(from.packed, SNACKS).filter((id) => owned.includes(id)).slice(0, slots(state));
  return state;
}
const mendClose = (raw) => Object.fromEntries(EVENINGS.filter(({ id }) => Array.isArray(object(raw)[id])).map(({ id }) => [id, [0, 1, 2].map((i) => Math.floor(number(raw[id][i])))]));
export const fresh = () => mend(null);

/** From the beginning, with the house rules as they are. Trophies stay, Steam does not take them back either. */
export const restart = (state) => mend({ settings: state.settings, mode: state.mode, deeds: state.deeds });

function mendSettings(raw) {
  const from = object(raw), keys = {};
  for (const [action, first] of Object.entries(KEYS)) {
    const pair = object(from.keys)[action];
    keys[action] = Array.isArray(pair) && pair.length === 2 && pair.every((k) => typeof k === 'string') && pair.some(Boolean) ? [...pair] : [...first];
  }
  const out = { keys, fullscreen: from.fullscreen === true, muted: from.muted === true, quality: QUALITY.includes(from.quality) ? from.quality : 'auto', films: FILMS.includes(from.films) ? from.films : 'new' };
  for (const [name, [low, high]] of Object.entries(RANGE)) out[name] = number(from[name], SETTINGS[name], low, high);
  return out;
}

export const record = (state, id) => state.levels[id] ?? blank();
export const done = (state, id) => record(state, id).leaves[0];
export const leaves = (state, list = EVENINGS) => list.reduce((n, l) => n + record(state, l.id).leaves.filter(Boolean).length, 0);
/** A door opens with the level it stands behind, everything else in the order of the branch. */
export const isOpen = (state, id) => { const { after } = eveningOf(id) ?? {}; if (after) return done(state, after); const i = LEVELS.findIndex((l) => l.id === id); return i === 0 || (i > 0 && done(state, LEVELS[i - 1].id)); };
/** Nothing comes after a side door. It leads back to where it stands. */
export const nextOf = (id) => { const i = LEVELS.findIndex((l) => l.id === id); return i < 0 ? null : LEVELS[i + 1] ?? null; };
export const doorOf = (id) => DOORS.find((d) => d.after === id) ?? null;
/**
 * What there is to look forward to: { id, kind }. First the way to the end, then doors nobody has opened,
 * then the leaf that is nearest, then crowns, and the feast when really everything is done.
 */
export function wish(state) {
  const next = LEVELS.find((l) => !done(state, l.id)); if (next) return { id: next.id, kind: 'on' };
  const door = DOORS.find((d) => !done(state, d.id)); if (door) return { id: door.id, kind: 'door' };
  const missing = (l) => record(state, l.id).leaves.filter((x) => !x).length, open = EVENINGS.filter(missing).sort((a, b) => missing(a) - missing(b))[0];
  if (open) return { id: open.id, kind: 'leaf' };
  const plain = LEVELS.find((l) => !record(state, l.id).crown);
  return plain ? { id: plain.id, kind: 'crown' } : { id: 'feast', kind: 'feast' };
}
/** The nearest anybody came to goal `i`, as text. Only for goals that count up, and only when there is something to tell. */
export function closest(state, id, i) {
  const m = measure(eveningOf(id).goals[i]), n = state.close[id]?.[i] ?? 0;
  return m && !m.limit && n > 0 && !record(state, id).leaves[i] ? `${Math.min(n, m.of)} of ${m.of}` : '';
}
/** Remembers it, won or lost. */
export function approach(state, id, stats) {
  const had = state.close[id] ?? [0, 0, 0], now = eveningOf(id).goals.map((g, i) => { const m = measure(g); return m && !m.limit ? Math.max(had[i], Math.floor(stats[m.key] ?? 0)) : 0; });
  return { ...state, close: { ...state.close, [id]: now } };
}
/** The level to point at when the map opens: the first one still unfinished. */
export const ahead = (state) => LEVELS.find((l) => !done(state, l.id)) ?? LEVELS.at(-1);
export const feastOpen = (state) => done(state, LEVELS[FEAST_FROM - 1].id);
/** Two snacks fit in the bib, three once the whole windy side is behind you. */
export const slots = (state) => (done(state, 'kite') ? 3 : 2);
export const isNew = (state) => !state.seen.length && !Object.keys(state.levels).length;

export function buy(state, id) {
  const snack = SNACKS.find((s) => s.id === id);
  if (!snack || state.owned.includes(id) || state.crumbs < snack.price) return state;
  const next = { ...state, crumbs: state.crumbs - snack.price, owned: [...state.owned, id] };
  // Somebody who just bought a snack wants to eat it.
  return next.packed.length < slots(next) ? { ...next, packed: [...next.packed, id] } : next;
}
/** Is there a jar that could be had right now? */
export const tempted = (state) => SNACKS.some((s) => !state.owned.includes(s.id) && s.price <= state.crumbs);
/** Takes a snack along or puts it back. With a full bib the one packed first makes room. */
export function pack(state, id) {
  if (!state.owned.includes(id)) return state;
  if (state.packed.includes(id)) return { ...state, packed: state.packed.filter((x) => x !== id) };
  return { ...state, packed: [...state.packed, id].slice(-slots(state)) };
}
export const setMode = (state, mode) => (MODES[mode] ? { ...state, mode } : state);
export const see = (state, id) => (state.seen.includes(id) ? state : { ...state, seen: [...state.seen, id] });
/** A film counts as seen from its first picture on, however soon somebody skips it. */
export const watched = (state, id) => (state.films.includes(id) ? state : { ...state, films: [...state.films, id] });
/** A lesson is done once and for all. Without an id every lesson may be given again. */
export const learn = (state, id) => (!id ? { ...state, taught: [] } : state.taught.includes(id) ? state : { ...state, taught: [...state.taught, id] });

/** Trophies are only ever added, in the order they were earned. */
export const award = (state, ids) => (ids.length ? { ...state, deeds: [...new Set([...state.deeds, ...ids])] } : state);

/**
 * One level is over. run: { id, won, score, crumbs, mode, goals: [bool x3] }
 * Returns the new state and what to celebrate: { leaves: [index], best, before: the best until now, crown, crumbs, opened: level, door: level, story: card id }
 */
export function finish(state, run) {
  const before = record(state, run.id), gain = { leaves: [], best: false, before: before.best, crown: false, crumbs: 0, opened: null, door: null, story: null };
  if (!run.won) {
    // Crumbs that fell out on the way. Enough to feel less bad, not enough to lose on purpose.
    gain.crumbs = Math.floor(number(run.crumbs) / 4);
    return { state: { ...state, crumbs: state.crumbs + gain.crumbs }, gain };
  }
  const earned = before.leaves.map((had, i) => had || i === 0 || run.goals[i] === true);
  gain.leaves = [0, 1, 2].filter((i) => earned[i] && !before.leaves[i]);
  gain.best = run.score > before.best;
  gain.crown = run.mode === 'ferocious' && !before.crown;
  gain.crumbs = Math.floor(number(run.crumbs)) + gain.leaves.length * LEAF_BONUS;
  gain.opened = before.leaves[0] ? null : nextOf(run.id);
  gain.door = before.leaves[0] ? null : doorOf(run.id);
  gain.story = STORY.find((s) => s.after === run.id && !state.seen.includes(s.id))?.id ?? null;
  const after = { leaves: earned, best: Math.max(before.best, Math.floor(number(run.score))), crown: before.crown || gain.crown };
  return { state: { ...state, crumbs: state.crumbs + gain.crumbs, levels: { ...state.levels, [run.id]: after } }, gain };
}

/** Midnight Feast and the daily always end with a full stomach, never with a leaf. run: { score, courses, crumbs, day? } */
export function finishFeast(state, run) {
  const score = Math.floor(number(run.score)), courses = Math.floor(number(run.courses)), crumbs = Math.floor(number(run.crumbs));
  const next = { ...state, crumbs: state.crumbs + crumbs };
  if (run.day) {
    const today = state.daily.day === run.day, best = today ? state.daily.best : 0;
    const row = today ? Math.max(1, state.regular.row) : inARow(state, run.day) + 1;
    return { state: { ...next, daily: { day: run.day, best: Math.max(best, score) }, regular: { row, best: Math.max(state.regular.best, score) } }, gain: { leaves: [], best: score > best, before: best, crumbs, row } };
  }
  return { state: { ...next, endless: { best: Math.max(state.endless.best, score), courses: Math.max(state.endless.courses, courses) } }, gain: { leaves: [], best: score > state.endless.best, before: state.endless.best, crumbs } };
}

export function setSetting(state, name, value) {
  return { ...state, settings: mendSettings({ ...state.settings, [name]: value }) };
}
/** Gives a key to an action. Whoever had it before gets the key that was replaced, so nothing ends up without one. */
export function bind(state, action, slot, code) {
  const keys = Object.fromEntries(Object.entries(state.settings.keys).map(([a, pair]) => [a, [...pair]]));
  const replaced = keys[action][slot];
  for (const pair of Object.values(keys)) for (const i of [0, 1]) if (pair[i] === code) pair[i] = replaced;
  keys[action][slot] = code;
  return setSetting(state, 'keys', keys);
}

const DAY = 864e5;
/** How many days in a row are still alive on `day`: today's dish may be missing, yesterday's may not. */
export const inARow = (state, day) => (Date.parse(day) - Date.parse(state.daily.day) <= DAY ? state.regular.row : 0);
/** The player's own calendar day, and a seed everybody shares on that day. */
export const dayOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const seedOf = (day) => [...day].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) || 1;
