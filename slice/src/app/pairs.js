// Snacks that were made for each other, seen from one of them. The rules are in sim/kit.js, here are the words.
import { COMBOS, SNACKS } from '../sim/kit.js';

/** Every pair a snack belongs to: { name, line, other: snack, ready } where `ready` says that the other one is in `have`. The ready ones come first. */
export const pairsOf = (id, have = []) => COMBOS.filter((c) => c.of.includes(id)).map(({ name, line, of }) => { const other = SNACKS.find((s) => s.id === of.find((x) => x !== id)); return { name, line, other, ready: have.includes(other.id) }; }).sort((a, b) => b.ready - a.ready);
/** The pairs somebody has with him right now. */
export const pairsIn = (kit) => COMBOS.filter((c) => c.of.every((id) => kit.includes(id)));
