// How far a leaf is. The rules only say whether a goal is reached, players want to know how much is missing.
// Nothing is written down twice: the goal's own test is asked which number it looks at and where it changes its mind,
// so the balance may move a goal without anybody telling this file.

const MOST = 400, known = new Map();
/** { key, of, limit }: which statistic, the number to reach, or with `limit` the number not to go beyond. Null for "get in". */
export function measure(goal) {
  if (!known.has(goal)) known.set(goal, ask(goal));
  return known.get(goal);
}
function ask({ id, test }) {
  if (id === 'done') return null;
  let key = null;
  test(new Proxy({}, { get: (_, name) => { key = name; return 0; } }), {});
  const fits = (n) => test({ [key]: n }, {}), limit = fits(0);
  for (let n = 1; n <= MOST; n++) if (fits(n) !== limit) return { key, limit, of: limit ? n - 1 : n };
  return null;
}
/** Where an evening stands: { n, of, limit, text }. */
export function standing(goal, stats) {
  const m = measure(goal); if (!m) return null;
  const n = Math.floor(stats[m.key] ?? 0);
  return { ...m, n, text: m.limit ? `${n} so far` : `${Math.min(n, m.of)} of ${m.of}` };
}
/** The same when the evening is over and the leaf was missed. */
export function missed(goal, stats) { const s = standing(goal, stats); return !s ? '' : s.limit ? `It was ${s.n}` : s.text; }
/** The goal without its joke. */
export const short = (goal) => goal.text.split('. ')[0];
/** One open leaf that is worth a reminder in the quiet between two fights: the one that is nearest, or one that can still be lost. */
export function reminder(goals, stats) {
  const all = goals.map((g) => ({ g, s: standing(g, stats) })).filter(({ s }) => s);
  const near = all.filter(({ s }) => !s.limit && s.n > 0 && s.n < s.of).sort((a, b) => b.s.n / b.s.of - a.s.n / a.s.of)[0];
  const calm = all.find(({ s }) => s.limit && s.n <= s.of), one = near ?? calm;
  return one ? `${short(one.g)}: ${one.s.text}` : '';
}
