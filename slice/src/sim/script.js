// The evening's program: who comes when, the quiet moments, the wind, checkpoints and goals.
//
// An act's list is [second, what, how many, options]. Next to foes it knows three stage directions:
//   'clear'  the clock waits here until at most `how many` are left. Teaches without a stopwatch.
//   'gust'   wind: options { dir: -1 left | 1 right, time, leaves: true takes every leaf roof along }. Announced one second ahead.
//   'gold'   the golden one crosses the clearing: options { side: -1 | 1 } where it comes in
//   'cavein' the floor gives way under everybody big
//   'hush'   the clock still runs, but nobody hurries the next entry along: a chosen silence.
import { APPROACH, FAR, HALF, KIND } from '../core/config.js';
import { abs, clamp, floor, max, min, mix } from '../core/math.js';
import { CLOSING, course, hurry, LATE } from './feast.js';
import { COMBOS, SNACKS } from './kit.js';

/** What a score is worth in the pantry, won or lost. With the leaves it is about two snacks for every place, and the whole pantry after two and a half evenings. */
export const crumbsOf = (score) => floor(score / 2700);

const BREATH = 3.4; // quiet seconds between two acts
export const ROOM = 36; // so many on stage are still readable. Everybody else waits behind the gallery
const FLOCK = 1.7; // seconds between two gliders of one flock: long enough to turn from one to the next
const BOLD = 16; // where every second squad forms up: right under your nose. A buffet for the vacuum, for as long as the captain has not whistled
const WIDE = 0.95 * HALF, MIDDLE = 0.08, BEND = 0.85, BLOW = 9; // how far out an angle of 1 is · where 0 is · less than 1 spreads the middle · strength of a gust
const SWAPPED = 6; // small ones in exchange for a flock and its friend
const MIXED = { brute: 'roof', roof: 'brute', packer: 'digger', dragon: 'glider', hauler: 'dragon', digger: 'piper' }; // who is swapped in for one of three
export function makeScript(g) {
  const { w, rnd, seed } = g, { tell } = w, patience = { ...g.mode }; let gust = null, act = null;
  // The middle of the picture is a little right of straight ahead, and the edges are where nobody looks. So 0 is 0.08, and a half is well outside.
  const turns = {}; let squads = 0;
  const spot = (a) => { const u = min(1, abs(a)) ** BEND; return clamp(a < 0 ? MIDDLE - u * (WIDE + MIDDLE) : MIDDLE + u * (WIDE - MIDDLE), -WIDE, WIDE); };

  /** On Ferocious the same people have a plan. Every second squad runs back laughing, every second glider pulls up, and no team is all of one kind. */
  function twist(what, n, o) {
    const turn = (turns[what] = (turns[what] ?? 0) + 1) % 2 === 0;
    if (what === 'rush') {
      const feint = o.feint ?? (turn && !o.audience ? 1 : 0), { swap, flock, plot } = w.level; if (!swap || o.audience || n < 6 || turns.rush % swap) return { ...o, feint };
      const side = (o.a ?? 0) > 0 ? -1 : 1, more = plot[(turns.rush / swap) % plot.length]; call('glider', flock, { a: side * 0.6, spread: 0.7 });
      if (more !== 'gust') call(more, 1, { a: -side * 0.3 }); else if (!gust) call('gust', 1, { dir: -side, time: 6 });
      return { ...o, feint, fewer: SWAPPED }; // six of them stay at home, and somebody with wings comes from the other side
    }
    if (what === 'netter') return turn && !o.grand ? { ...o, stop: 46 } : o;
    return n > 2 && MIXED[what] && !o.band ? { ...o, guest: MIXED[what] } : o;
  }

  function call(what, n = 1, o = {}) {
    if (g.mode.sly) o = twist(what, n, o); if (o.fewer) n = max(3, n - o.fewer);
    const { a, spread = 0.8, form, gap, to, guest, fewer, ...rest } = o, more = to === undefined ? rest : { ...rest, to: spot(to) }, many = n > 1 || what === 'rush' || what === 'runner' ? max(1, Math.round(n * g.mode.crowd)) : n;
    if (what === 'gust') { gust = { dir: o.dir ?? (rnd() < 0.5 ? -1 : 1), time: o.time ?? 4, t: -1, leaves: !!o.leaves }; tell('gust', { dir: gust.dir, time: gust.time }); return; }
    if (what === 'hush' || what === 'clear') return;
    if (g.house.call?.(what, n, o)) return;
    if (what === 'gold') return g.gold(o.side ?? (rnd() < 0.5 ? -1 : 1));
    if (what === 'cavein') return g.cavein();
    if (what === 'rush') return g.rush(many, a === undefined ? rnd(-HALF, HALF) * 0.6 : spot(a), form, more.hold === undefined && n > 1 && ++squads % 2 === 0 ? { ...more, hold: BOLD } : more);
    if (more.band) more.band = {}; // one of these belongs together
    const kind = what === 'bomb' ? 'dragon' : what, flight = kind === 'dragon' || kind === 'hauler';
    for (let i = 0; i < many; i++) {
      if (guest && i === many >> 1) { g.spawn(guest, { a: spot((a ?? 0) + rnd(-0.1, 0.1)), ...(KIND[guest].fly ? { d: APPROACH, s: 'approach' } : { d: FAR }) }); continue; }
      const u = many > 1 ? i / (many - 1) - 0.5 : 0;
      if (a !== undefined) { // a chosen place on the arc, the others fan out around it
        const at = { a: spot(a + u * spread), ...more };
        if (flight) g.spawn(kind, { d: APPROACH + (gap ?? 2) * i, s: 'approach', load: what === 'bomb' ? 'bomb' : null, ...at });
        else if (kind === 'glider') g.spawn(kind, { feint: g.mode.sly && i % 2 === 1, t: -i * max(FLOCK, gap ?? 0), d: APPROACH, s: 'approach', ...at });
        else g.spawn(kind, { d: FAR + i * (gap ?? 2), ...at });
      } else if (flight) g.spawn(kind, { a: many > 1 ? mix(-.56, .62, i / (many - 1)) + rnd(-.04, .04) : rnd(-.51, .61), d: APPROACH + 2 * i, s: 'approach', load: what === 'bomb' ? 'bomb' : null });
      else {
        const at = many > 1 ? mix(-HALF, HALF, (i + .5) / many) * .8 + rnd(-.05, .05) : rnd(-HALF, HALF) * .6;
        g.spawn(kind, kind === 'glider' ? { a: at, t: -i * FLOCK, d: APPROACH, s: 'approach' } : { a: at, d: FAR + i * 3, ...more });
      }
    }
  }

  function wind(dt) {
    if (!gust) { w.gust = max(0, w.gust - dt * 2); w.wind.z *= max(0, 1 - dt * 4); return; }
    if (gust.t < 0 && gust.t + dt >= 0 && gust.leaves) g.leafstorm(gust.dir);
    gust.t += dt; w.gust = clamp(gust.t + 1);
    w.wind.z = gust.t > 0 ? gust.dir * BLOW * min(1, gust.t * 3) : 0;
    if (gust.t >= gust.time) gust = null;
  }

  function open() {
    act = w.endless ? course(w.act, seed) : g.acts[w.act]; w.actT = w.next = 0; w.boss = null;
    if (w.endless) { const now = hurry(w.act); g.mode.warn = patience.warn * now.warn; g.mode.speed = patience.speed * now.speed; g.mode.pace = patience.pace * now.pace; g.mode.rest = patience.rest * now.rest; g.mode.sly = patience.sly || now.sly; g.mode.crowd = patience.crowd * (act.rules ? now.crowd : 1); }
    g.rules(w.endless ? act.rules : w.level.twist); g.house.open?.(w.endless ? 2 : w.act);
    const boss = w.endless ? act.boss : w.level.boss; if (boss) { g.boss(boss, w.endless ? 1 : w.act + 1, act.hp); act = { ...g.phaseOf(boss, w.boss.phase), menu: act.menu }; }
    tell('act', { act: w.act, name: act.name, menu: act.menu });
  }
  /** A boss changes without a pause: the next act of its level begins, and the evening may start from here again. */
  function nextPhase(phase) {
    act = g.phaseOf(w.boss.foe.kind, phase); w.actT = w.next = 0; if (g.mode.heal === 1) w.health = min(w.maxHealth, w.health + (w.endless ? 1 : 2)); if (w.endless) return; // on Ferocious only what is left. Everywhere else two hearts: a boss has three acts and no quiet between them
    w.act++; tell('act', { act: w.act, name: act.name }); save();
  }
  /** An act that has begun can be started again: score and numbers of that moment are kept. */
  function save() { w.checkpoint = w.act; w.saved = { act: w.act, score: w.score, loot: w.loot, stats: structuredClone(w.stats) }; if (w.act) tell('checkpoint', { act: w.act }); }

  function script(dt) {
    wind(dt);
    if (w.offer) return; // the next course waits for the guest
    if (w.rest > 0) { w.rest -= dt; if (w.rest <= 0) { w.act++; open(); save(); } return; }
    if (w.boss) { if (company(dt)) return; }
    w.actT += dt * g.mode.pace; const { list } = act, due = () => list[w.next];
    while (due() && w.actT >= due()[0]) {
      const [at, what, n, o] = due();
      if (what === 'clear' && others() > (n ?? 0)) { w.actT = at; return; }
      if (KIND[what] || what === 'rush' || what === 'bomb' || what === 'snowball') { const now = others(); if (now && now + n * g.mode.crowd > ROOM) { w.actT = at; return; } }
      w.next++; call(what, n, o);
    }
    if (w.boss && !w.boss.foe.dead) { if (!due()) { w.next = 0; w.actT = -(act.again ?? 0); } return; }
    if (w.foes.some((e) => !e.leaving && !e.dead) || (g.house.busy?.() && !due())) return; // whoever is on the way home is not worth waiting for
    if (due()) { if (!(w.next && list[w.next - 1][1] === 'hush')) w.actT = max(w.actT, due()[0] - 0.5); } // never an empty stage unless it is meant
    else if (w.throws.length === 0) finish();
  }
  const others = () => w.foes.reduce((n, e) => n + (e.boss || e.dead || e.leaving ? 0 : 1), 0);
  /** While a boss is here the others come in small groups. True when nobody else may come now. */
  function company(dt) {
    if (g.watching(dt)) return true; if (!w.boss.foe.dead) return w.boss.foe.limp > 0 || others() >= (act.cap ?? 12);
    finish(); return true;
  }
  /** Three snacks the guest does not have yet. Null once the pantry is empty. */
  function tray() {
    const left = SNACKS.map((s) => s.id).filter((id) => !w.has(id)), out = [];
    while (left.length && out.length < 3) out.push(left.splice(floor(rnd(left.length * 0.9999)), 1)[0]);
    return out.length ? out : null;
  }
  w.pick = (id) => { if (w.offer?.includes(id)) { const had = COMBOS.filter((c) => w.combo(c.id)); w.kit.push(id); w.offer = null; for (const c of COMBOS) if (w.combo(c.id) && !had.includes(c)) tell('combo', { id: c.id, name: c.name, line: c.line, of: c.of }); } };
  /** Between two courses: a snack after every second one. And once it is really late, last orders: after every second course one heart is not coming back. */
  function after() {
    if (w.act % 2) w.offer = tray(); if (w.act < CLOSING || w.act % 2 || w.maxHealth < 2) return;
    w.maxHealth--; w.health = min(w.health, w.maxHealth); tell('lastOrders', { left: w.maxHealth });
  }
  function finish() {
    if (w.endless) w.boss = null;
    if (w.endless || (w.act + 1 < g.acts.length && !w.boss)) { w.rest = BREATH; gust = null; if (w.endless ? w.act < CLOSING && w.act % (w.act < LATE ? 2 : 4) === 1 : g.mode.heal && w.act % g.mode.heal === g.mode.heal - 1) w.health = min(w.maxHealth, w.health + 1); tell('breath', { act: w.act }); if (w.endless) after(); return; }
    w.state = 'won'; w.stats.time = w.t; w.crumbs = g.crumbs();
    w.goals = w.level.goals.filter((x) => x.test(w.stats, w)).map((x) => x.id);
    for (const id of w.goals) tell('goal', { id }); tell('won');
  }
  const reset = () => { gust = null; squads = 0; g.rules(null); w.wind.x = w.wind.z = w.gust = 0; };
  Object.assign(g, { call, script, open, save, reset, nextPhase });
}
