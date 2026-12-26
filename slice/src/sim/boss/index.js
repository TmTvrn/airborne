// What all four bosses share: health in parts, phases that are checkpoints, and the way every verb reaches them.
// What each of them does stands in its own file, and what its body can read stands at the top of that file.
//
// foe.parts [{ id, p, v, r, d, hp, max, open 0..1, dead, idle, foe, kind, boss }]
//    open  how far it shows itself. idle: cannot be reached yet, nothing locks on to it.
//    A part looks like a foe to the four verbs, so `nose.locked` may be a part. `part.foe` is the boss.
// foe.limp   > 0 while it comes in or changes: nothing hurts it and it hurts nobody
// foe.dizzy  > 0 after a good answer: it stands there and thinks about its life
// foe.blow   what it took lately, forgotten within a second or two. Enough of it stops an attack
// foe.wise   1, on Ferocious 3: it has just been stopped and expects it. As many attacks leave whatever happens and has to be answered in the air.
//            Only for things that fly: what hits at once can always be stopped
// w.boss     { foe, name, phase 1..3, phases, hp, max, line }: hp runs over all phases, each has the same share of the bar
//
// A boss file gives { phases, make(g, tools) } and make gives { enter(e, phase), act(e, dt, go), pose(e), takes(e, part, n, by), lost?(e, part, by), breathe?(e, dt), over(e), left?(e): 0..1 of this phase, body?(e, p, r) }.
// PHASES entries: name, line (said when it begins), cap: the others wait outside while so many are on stage, again: seconds before
// the list starts over, list: who comes along meanwhile, written like the acts of the levels.
import { HALF, KIND } from '../../core/config.js';
import { V, clamp, cos, max, min, sin } from '../../core/math.js';
import * as airship from './airship.js';
import * as double from './double.js';
import * as kite from './kite.js';
import * as tower from './tower.js';
import { opponent, PHASES as SETS } from '../twists/tennis.js';

export const BOSSES = { airship, tower, kite, double };
/** The boss levels as acts, so that maps, pauses and checkpoints can read them like any other level. */
export const actsOf = (kind) => BOSSES[kind].PHASES.map(({ name, list }) => ({ name, list }));
/** Every tenth course of the feast, in the order the guest has met them. */
export const GUESTS = Object.keys(BOSSES);
const TENNIS = { PHASES: SETS, make: opponent }; // the double again, with other plans for the evening

const IN = 2.6, CHANGE = 2.8, FALL = 3.4; // seconds to arrive, to change, to fall apart
const ECHOES = 3; // on Ferocious
const LINK = 8; // so much damage is worth one link of the chain

export function makeBoss(g) {
  const { w, rnd } = g, { tell } = w, book = (kind) => (w.level.match && !w.endless ? TENNIS : BOSSES[kind]); let brain = null, size = 1, ending = 0, owed = 0;

  // Local places: forward is towards the player, side is to the right.
  const at = (e, forward, up, side, out = V()) => out.set(e.p.x - cos(e.a) * forward - sin(e.a) * side, e.p.y + up, e.p.z - sin(e.a) * forward + cos(e.a) * side);
  const part = (e, id, r, hp, more = {}) => ({ id, kind: e.kind, foe: e, boss: true, t: 1, p: e.p.clone(), v: V(), a: e.a, d: e.d, r, hp: hp * size, max: hp * size, open: 0, dead: false, idle: false, ...more });
  /** Small ones that lost their footing. They land in the middle of the clearing, where a nose can reach them, look up and run. */
  function spill(p, n, more = {}) {
    const k = min(1, 20 / Math.hypot(p.x, p.z));
    for (let i = 0; i < n; i++) {
      const x = p.x * k + rnd(-2.5, 2.5), z = p.z * k + rnd(-3.5, 3.5);
      g.spawn('runner', { a: clamp(Math.atan2(z, x), -HALF, HALF), d: Math.hypot(x, z), y: max(2.5, p.y), s: 'fall', vy: rnd(4, 9), daze: 1, ...more });
    }
  }
  /** May this attack be stopped by hurting it? Never two in a row, or nobody would ever see what they had planned. */
  const stop = (e) => { if (e.wise) return false; e.wise = g.mode.sly ? 3 : 1; return true; };
  /** On Ferocious an attack comes three times in a row, each with a warning of its own but without the pause. True: do not lean back yet. */
  const twice = (e) => g.mode.sly && (e.echo = ((e.echo ?? 0) + 1) % ECHOES) > 0;
  const tools = { at, part, spill, stop, twice };

  function bar() {
    const b = w.boss, e = b.foe, live = e.parts.filter((x) => x.counts !== false);
    b.hp = b.phases - b.phase + clamp(brain.left?.(e) ?? live.reduce((s, x) => s + (x.dead ? 0 : max(0, x.hp)), 0) / e.whole);
  }
  function begin(phase) {
    const e = w.boss.foe, { line } = book(e.kind).PHASES[phase - 1];
    e.phase = w.boss.phase = phase; w.boss.line = line; e.s = 'in'; e.wind = 0; e.timer = 0; e.dizzy = 0; e.wise = 0; e.blow = 0; owed = 0;
    brain.enter(e, phase); e.whole = e.parts.filter((x) => x.counts !== false && !x.dead).reduce((s, x) => s + x.hp, 0); bar();
  }
  /** `hp` makes the short visit in the feast shorter than the great evening. */
  function boss(kind, phase = 1, hp = 1) {
    size = hp * (g.mode.sly ? w.level.stout : 1); ending = 0; brain = book(kind).make(g, tools);
    const e = g.spawn(kind, { a: 0, d: 60, boss: true, limp: IN, dizzy: 0, crew: false, parts: [], tip: 0 });
    w.boss = { foe: e, name: KIND[kind].name, phase, phases: 3, hp: 3, max: 3, line: '' };
    begin(phase); update(e, 0); tell('bossIn', { foe: e, line: w.boss.line });
  }
  function next(e) {
    if (w.boss.phase >= w.boss.phases) return fall(e);
    for (const x of w.throws) if (x.by === e) x.dead = true;
    begin(w.boss.phase + 1); e.limp = CHANGE; w.shake = 1; w.stop = max(w.stop, 0.12);
    tell('phase', { foe: e, phase: w.boss.phase, line: w.boss.line, p: e.p.clone() }); g.nextPhase(w.boss.phase);
  }
  /** The last blow. The ground shakes, everybody sits down, gets up and goes home. */
  function fall(e) {
    w.boss.hp = 0; w.stop = max(w.stop, 0.16); g.kill(e, 'end'); w.shake = 1; w.score += 20000; tell('bossDown', { foe: e, p: e.p.clone() });
    for (const x of w.throws) x.dead = true;
    for (const o of [...w.foes]) if (!o.dead && o !== e) { o.load = null; o.crew = false; g.kill(o, 'thud'); }
    ending = FALL;
  }

  // The part of the body that counts is never far from where the shot went.
  const nearest = (e, p) => e.parts.reduce((best, x) => (x.dead || x.idle ? best : !best || x.p.distanceToSquared(p) < best.p.distanceToSquared(p) ? x : best), null);
  /** Everything that hits a boss ends here. `x` is a part or the boss itself. */
  function struck(x, n, by, p = x.p) {
    const e = x.foe ?? x, target = x.foe ? x : nearest(e, p);
    if (e.dead || !target || target.dead) return false;
    const hurt = e.limp > 0 || target.idle ? 0 : brain.takes(e, target, n, by) * (x.foe ? 1 : 0.4);
    if (hurt <= 0) { if ((e.tap ?? 0) < w.t) { e.tap = w.t + 0.12; tell('shed', { foe: e, p: p.clone() }); } return false; }
    e.flash = max(e.flash, by === 'acid' ? 0.45 : 1); target.hp -= hurt; e.blow = (e.blow ?? 0) + hurt; if (by === 'snipe') w.stats.bossShots++;
    tell('hit', { foe: e, part: target, by, p: target.p.clone() });
    for (owed += min(hurt, target.max / 4); owed >= LINK * size; owed -= LINK * size) g.score({ kind: e.kind, p: target.p }, by);
    if (target.hp <= 0) { target.dead = true; target.open = 0; w.stats.partsGone++; w.stop = max(w.stop, 0.08); w.shake = max(w.shake, 0.7); g.score({ kind: 'part', p: target.p }, by); tell('partGone', { foe: e, part: target, p: target.p.clone() }); brain.lost?.(e, target, by); }
    bar(); if (brain.over(e)) next(e);
    return true;
  }

  function update(e, dt) {
    const old = e.parts.map((x) => x.p.clone()); brain.pose(e, dt);
    e.parts.forEach((x, i) => {
      x.d = Math.hypot(x.p.x, x.p.z); x.a = Math.atan2(x.p.z, x.p.x); x.s = e.s; x.wind = e.wind;
      if (dt > 0) { x.v.copy(x.p).sub(old[i] ?? x.p).divideScalar(dt); if (x.v.length() > 45) x.v.set(0, 0, 0); } // a new place is not a fast one
    });
  }
  function live(e, dt, go) {
    e.limp = max(0, e.limp - dt); e.dizzy = max(0, e.dizzy - dt); e.blow = (e.blow ?? 0) * (1 - dt * 0.9);
    if (e.limp > 0 || e.dizzy > 0) { e.wind = 0; e.s = 'in'; }
    brain.act(e, dt, go);
  }
  /** The nose breathes in. Some of them have something loose. */
  function breathe(dt) { const b = w.boss; if (b && !b.foe.dead && !(b.foe.limp > 0)) brain.breathe?.(b.foe, dt); }
  /** True while the end is still being watched. */
  function watching(dt) { if (ending <= 0) return false; ending -= dt; return ending > 0; }
  const body = (e, p, r) => brain.body?.(e, p, r) ?? p.distanceTo(e.p) < KIND[e.kind].size + r;
  const phaseOf = (kind, phase) => book(kind).PHASES[phase - 1];
  Object.assign(g, { boss, struck, breathe, watching, bossBody: body, bossLive: live, bossUpdate: update, phaseOf });
}
