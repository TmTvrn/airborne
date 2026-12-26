// Where somebody was carried out, and how often. A place is a level together with the act it would start again from.
const act = (from) => (typeof from === 'number' ? from : from?.act ?? 0);

export function makeFalls() {
  let level = '', places = {}, row = 0;
  const go = (id) => { if (level !== id) { level = id; places = {}; row = 0; } };
  return {
    /** Defeats in this level since the last time it was won, wherever they happened. */
    get row() { return row; },
    /** How often `from` in level `id` has been lost so far. */
    at(id, from) { go(id); return places[act(from)] ?? 0; },
    lost(id, from) { go(id); row++; return (places[act(from)] = (places[act(from)] ?? 0) + 1); },
    won() { level = ''; },
  };
}
