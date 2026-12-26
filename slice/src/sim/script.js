// The evening's program: who comes when, the quiet moments, the wind, checkpoints and goals.
//
// An act's list is [second, what, how many, options]. Next to foes it knows three stage directions:
//   'clear'  the clock waits here until at most `how many` are left. Teaches without a stopwatch.
//   'gust'   wind: options { dir: -1 left | 1 right, time }. Announced one second ahead.
//   'hush'   the clock still runs, but nobody hurries the next entry along: a chosen silence.
import { APPROACH, FAR, HALF, KIND } from '../core/config.js';
import { clamp, floor, max, min, mix } from '../core/math.js';
import { course, hurry, LATE } from './feast.js';
import { SNACKS } from './kit.js';

/** What a score is worth in the pantry, won or lost. With the leaves it is about two snacks for every place, and the whole pantry after two and a half evenings. */
export const crumbsOf = (score) => floor(score / 2700);

const BREATH = 3.4; // quiet seconds between two acts
export const ROOM = 36; // so many on stage are still readable. Everybody else waits behind the gallery
const FLOCK = 1.7; // seconds between two gliders of one flock: long enough to turn from one to the next
const EDGE = 0.85, BLOW = 9; // how far out an angle of 1 is · strength of a gust
export function makeScript(g) {
  const { w, rnd, seed } = g, { tell } = w, patience = { ...g.mode }; let gust = null, act = null;
  const wide = HALF * EDGE, spot = (a) => clamp(a, -1.1, 1.1) * wide;

  function call(what, n = 1, o = {}) {
    const { a, spread = 0.8, form, gap, ...more } = o, many = n > 1 || what === 'rush' || what === 'runner' ? max(1, Math.round(n * g.mode.crowd)) : n;
    if (what === 'gust') { gust = { dir: o.dir ?? (rnd() < 0.5 ? -1 : 1), time: o.time ?? 4, t: -1 }; tell('gust', { dir: gust.dir, time: gust.time }); return; }
    if (what === 'hush' || what === 'clear') return;
    if (what === 'rush') return g.rush(many, a === undefined ? rnd(-HALF, HALF) * 0.6 : spot(a), form);
    const kind = what === 'bomb' ? 'dragon' : what, flight = kind === 'dragon' || kind === 'hauler';
    for (let i = 0; i < many; i++) {
      const u = many > 1 ? i / (many - 1) - 0.5 : 0;
      if (a !== undefined) { // a chosen place on the arc, the others fan out around it
        const at = { a: spot(a + u * spread), ...more };
        if (flight) g.spawn(kind, { d: APPROACH + (gap ?? 2) * i, s: 'approach', load: what === 'bomb' ? 'bomb' : null, ...at });
        else if (kind === 'glider') g.spawn(kind, { t: -i * max(FLOCK, gap ?? 0), d: APPROACH, s: 'approach', ...at });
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
    gust.t += dt; w.gust = clamp(gust.t + 1);
    w.wind.z = gust.t > 0 ? gust.dir * BLOW * min(1, gust.t * 3) : 0;
    if (gust.t >= gust.time) gust = null;
  }

  function open() {
    act = w.endless ? course(w.act, seed) : g.acts[w.act]; w.actT = w.next = 0; w.boss = null;
    if (w.endless) { const now = hurry(w.act); g.mode.warn = patience.warn * now.warn; g.mode.speed = patience.speed * now.speed; }
    const boss = w.endless ? act.boss : w.level.boss; if (boss) { g.boss(boss, w.endless ? 1 : w.act + 1, act.hp); act = { ...g.phaseOf(boss, w.boss.phase), menu: act.menu }; }
    tell('act', { act: w.act, name: act.name, menu: act.menu });
  }
  /** A boss changes without a pause: the next act of its level begins, and the evening may start from here again. */
  function nextPhase(phase) {
    act = g.phaseOf(w.boss.foe.kind, phase); w.actT = w.next = 0; if (g.mode.heal) w.health = min(w.maxHealth, w.health + 1); if (w.endless) return;
    w.act++; tell('act', { act: w.act, name: act.name }); save();
  }
  /** An act that has begun can be started again: score and numbers of that moment are kept. */
  function save() { w.checkpoint = w.act; w.saved = { act: w.act, score: w.score, stats: structuredClone(w.stats) }; if (w.act) tell('checkpoint', { act: w.act }); }

  function script(dt) {
    wind(dt);
    if (w.offer) return; // the next course waits for the guest
    if (w.rest > 0) { w.rest -= dt; if (w.rest <= 0) { w.act++; open(); save(); } return; }
    if (w.boss) { if (company(dt)) return; }
    w.actT += dt * g.mode.pace; const { list } = act, due = () => list[w.next];
    while (due() && w.actT >= due()[0]) {
      const [at, what, n, o] = due();
      if (what === 'clear' && others() > (n ?? 0)) { w.actT = at; return; }
      if (KIND[what] || what === 'rush' || what === 'bomb') { const now = others(); if (now && now + n * g.mode.crowd > ROOM) { w.actT = at; return; } }
      w.next++; call(what, n, o);
    }
    if (w.boss && !w.boss.foe.dead) { if (!due()) { w.next = 0; w.actT = -(act.again ?? 0); } return; }
    if (w.foes.some((e) => !e.leaving && !e.dead)) return; // whoever is on the way home is not worth waiting for
    if (due()) { if (!(w.next && list[w.next - 1][1] === 'hush')) w.actT = max(w.actT, due()[0] - 0.5); } // never an empty stage unless it is meant
    else if (w.throws.length === 0) finish();
  }
  const others = () => w.foes.reduce((n, e) => n + (e.boss || e.dead ? 0 : 1), 0);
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
  w.pick = (id) => { if (w.offer?.includes(id)) { w.kit.push(id); w.offer = null; } };
  function finish() {
    if (w.endless) w.boss = null;
    if (w.endless || (w.act + 1 < g.acts.length && !w.boss)) { w.rest = BREATH; gust = null; if (w.endless ? w.act < LATE * 1.5 && w.act % (w.act < LATE ? 2 : 4) === 1 : g.mode.heal) w.health = min(w.maxHealth, w.health + 1); tell('breath', { act: w.act }); if (w.endless && w.act % 2) w.offer = tray(); return; }
    w.state = 'won'; w.stats.time = w.t; w.crumbs = crumbsOf(w.score);
    w.goals = w.level.goals.filter((x) => x.test(w.stats, w)).map((x) => x.id);
    for (const id of w.goals) tell('goal', { id }); tell('won');
  }
  const reset = () => { gust = null; w.wind.x = w.wind.z = w.gust = 0; };
  Object.assign(g, { call, script, open, save, reset, nextPhase });
}
