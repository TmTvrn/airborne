// Plays by itself: for the title, for tests, and to measure balance (tools/balance.mjs).
//
// An honest player. It knows only what is inside the picture, needs time to notice things, moves the pointer with a hand,
// misses a little, overlooks things and does one thing at a time. It steers the same `input` as a person.
import { KIND, REACH } from '../core/config.js';
import { V, abs, clamp, cos, exp, hypot, makeRandom, max, sin } from '../core/math.js';
import { SIP } from './longshot.js';
import { lost, MINDS, rude } from './minds.js';

export const SKILL = {
  ace: { react: 0.13, error: 5, hand: 15, forget: 0, plan: 0.3 },
  human: { react: 0.28, error: 24, hand: 6.5, forget: 1 / 8, plan: 0.85 },
  clumsy: { react: 0.5, error: 48, hand: 6, forget: 1 / 8, plan: 0.85 },
};
const small = (e) => !!KIND[e.kind].small, flies = (e) => !!KIND[e.kind].fly, heavy = (e) => KIND[e.kind].size > 2 && !flies(e);
const VACUUM = 18, RISK = 0.45; // up to here small ones are worth breathing in · how much warning must be left to finish something else

/** `without` forbids one verb, to see whether a level would miss it. */
export function makePilot({ skill = 'ace', seed = 5, without = null } = {}) {
  const me = SKILL[skill], rnd = makeRandom(seed), q = V(), seen = new Map(), mem = {};
  let plan = null, think = 0, hold = 0, off = { x: 0, y: 0 }, wobble = 0, burping = false;
  const can = (verb) => without !== verb;

  /** What I am aware of: in the picture, long enough, and not overlooked. */
  function notice(list, camera, now) {
    return list.filter((x) => {
      if (x.t < 0 || x.dead) return false;
      q.copy(x.p).project(camera); if (abs(q.x) > 1 || abs(q.y) > 1) return false;
      let m = seen.get(x); if (!m) seen.set(x, m = { t: now, again: 0, blind: false });
      if (now > m.again) { m.again = now + 1.6; m.blind = rnd() < me.forget; }
      return !m.blind && now - m.t >= me.react;
    });
  }
  /** Weak spots of a boss, and whether I have seen how they stand. Opening is news, so it takes a moment again. */
  function spots(w, camera) {
    const b = w.boss; if (!b || b.foe.dead || b.foe.limp > 0) return [];
    return b.foe.parts.filter((x) => {
      if (x.dead || x.idle) return false; q.copy(x.p).project(camera); if (abs(q.x) > 1 || abs(q.y) > 1) return false;
      const wide = x.open > 0.5, m = seen.get(x) ?? { wide: false, t: w.t }; seen.set(x, m); if (m.wide !== wide) { m.wide = wide; m.t = w.t; }
      x.known = wide && w.t - m.t >= me.react; return true;
    });
  }
  const crowd = (e, all, r) => { let n = 0; for (const o of all) if (!flies(o) && hypot(o.p.x - e.p.x, o.p.z - e.p.z) < r) n += heavy(o) ? 2 : 1; return n; };

  /** Everything worth doing right now, each with how much it matters. */
  function choose(w, foes, throws, parts) {
    const n = w.nose, acid = can('acid') && !n.dry && n.wet > 0.05 && !(w.plug > 0), breath = can('vacuum') && !(w.plug > 0), ready = w.belly.ready;
    let best = null; const offer = (value, verb, at, charge = 1) => { if (w.rules.cake && value > 0 && rude(w, verb, at, charge)) return; if (plan && plan.at === at && plan.verb === verb) value += 9; if (value > (best?.value ?? 0)) best = { value, verb, at, charge }; };
    const urgent = foes.some((e) => (e.s === 'tell' && e.wind > 0.3 && e.d < 14) || (small(e) && e.d < 13) || e.s === 'dive') || throws.some((x) => x.p.x < 26);
    if (parts.length) duel(w, parts, offer, { acid, breath, ready, urgent });
    for (const x of throws) if (x.goop && breath) offer(98, 'vacuum', x);
    for (const x of throws) { const time = x.p.x / max(4, -x.v.x); if (!x.back && time < 1.5) { if (acid) offer(100 - time * 10, 'acid', x); else if (breath && (w.has('mint') || w.rules.sips) && !x.bomb) offer(90, 'vacuum', x); else if (can('goop') && !x.goop && !n.borrowed) offer(94 - time * 5, 'goop', x); } }
    for (const e of foes) {
      if (e.gold) { if (breath && e.p.distanceTo(n.tip) < 19) offer(urgent ? 40 : 72, 'vacuum', e); else if (acid && e.d < REACH - 2) offer(urgent ? 20 : 42, 'acid', e); continue; }
      if (e.pass) { const below = foes.filter((o) => !flies(o) && hypot(o.p.x - e.p.x, o.p.z - e.p.z) < 9).length; if (below > 2 && !urgent && can('longshot') && !n.reload && n.wet >= SIP) offer(44 + below * 2, 'longshot', e); continue; } // what it drops lands on them
      if (e.leaving || e.pull || e.cake || e.watching) continue;
      const left = e.s === 'tell' ? 1 - e.wind : 1, danger = e.s === 'tell' ? 24 * e.wind : 0;
      if (small(e) && !e.sail) {
        const near = foes.filter((o) => small(o) && o.d < VACUUM + 3 && abs(o.a - e.a) < 0.35).length;
        if (e.d < VACUUM) { if (breath) offer(62 + near * 3 + danger + (n.suck > 0.3 ? 8 : 0), 'vacuum', e); else if (acid) offer(48 + danger, 'acid', e); }
        if (can('goop') && e.d > 13) offer(20 + crowd(e, foes, 6) * 5 - e.d * 0.2, 'goop', e, ready ? 1 : 0.55);
        if (can('goop') && !breath && e.d <= 13) offer(50 + danger, 'goop', e, 0.3);
        if (e.kind === 'captain' && e.squad?.state === 'march' && e.d > REACH && !urgent && can('longshot') && !n.reload && n.wet >= SIP) offer(43, 'longshot', e); // without him the rest huddles
        if (acid && e.d < REACH - 4) offer(e.squad?.state === 'march' && e.kind === 'captain' ? 46 : 14, 'acid', e);
      } else if (e.kind === 'glider') { if (acid && e.d < REACH + 2) offer(95, 'acid', e); else if (!urgent && can('longshot') && !n.reload && n.wet >= SIP && e.s === 'warn') offer(40, 'longshot', e); else if (e.s === 'dive') offer(breath ? 93 : 70, breath ? 'vacuum' : 'look', e); }
      else if (e.kind === 'roof') { if (breath && e.d < 32) offer(e.p.distanceTo(n.tip) < 25 ? 55 + danger : 20, 'vacuum', e); if (can('goop')) offer(30 + danger + (breath ? 0 : 20), 'goop', e); }
      else if (e.kind === 'digger') { if (e.s === 'under') { if (can('goop') && e.d < 34) offer(44, 'goop', e, 0.4); } else { if (breath && e.d < VACUUM + 2) offer(66 + danger, 'vacuum', e); if (acid) offer(52 + danger, 'acid', e); } }
      else if (flies(e) || e.kind === 'piper') {
        const loaded = e.load === 'bomb' || e.load === 'ram', worth = e.kind === 'piper' ? 44 : loaded ? 50 : e.stop > 40 ? 46 : 26;
        if (e.d > REACH && !urgent && can('longshot') && !n.reload && n.wet >= SIP && !n.dry && !(w.plug > 0)) offer(worth, 'longshot', e);
        else if (acid && e.d < REACH + 1) offer(e.sail ? 30 : 34 + (loaded ? 14 : 0) + danger, 'acid', e);
        else if (can('goop') && ((e.kind === 'piper' && !can('longshot')) || (!can('acid') && e.d < 34))) offer(35, 'goop', e);
      } else if (heavy(e)) { if (acid && e.stuck && e.d < REACH) offer(46 + danger * 0.5, 'acid', e); else if (!can('goop') && acid) offer(20 + danger * 0.4, 'acid', e); if (can('goop')) offer(38 + danger * 0.5 + crowd(e, foes, 7) * 2 + (ready ? 14 : 0) - e.d * 0.2 - (left < RISK ? 4 : 0), 'goop', e); }
    }
    if (w.rules.dark > 0.5 && !urgent) { const x = lost(w, foes, rnd); if (x) offer(34, 'goop', x, 0.6); } // somebody is giggling over there
    if (w.plug > 0 && can('goop')) offer(120, 'goop', foes.filter((e) => !flies(e)).sort((a, b) => a.d - b.d)[0] ?? { p: V(26, 1, 0), dummy: true });
    return best;
  }

  /** What to do about a boss: whatever is open now, and before that whatever takes time to get ready. */
  function duel(w, parts, offer, { acid, breath, ready, urgent }) {
    const n = w.nose, e = w.boss.foe, shot = can('longshot') && acid && !n.reload && n.wet >= SIP, ball = can('goop') && !n.reload, loaded = ready || n.borrowed;
    // A foot above my head comes first, whoever else is pulling at my toes.
    const pressing = e.s === 'tell' && e.kind === 'tower' && e.d < 24 ? 32 : 0;
    if (urgent && !pressing && !loaded && !(n.charge > 0)) return;
    if (e.mode === 'dive') { // all of it comes at once. The front end first
      const x = parts.find((p) => p.id === 'head') ?? parts[0]; if (acid && x.d < REACH) offer(92, 'acid', x); else if (shot) offer(82, 'longshot', x); else if (ball) offer(75, 'goop', x, 0.6);
    }
    for (const x of parts) {
      const reach = x.p.distanceTo(n.tip) < REACH - 8, open = x.known;
      if (x.id === 'nose') { if (e.inhale > 0.2 && ball) offer(e.final ? 84 : 64, 'goop', x); else if (e.glint > 0.1) offer(shot ? 78 : 0, 'longshot', x), offer(reach && acid ? 74 : 0, 'acid', x), offer(ball ? 60 : 0, 'goop', x, 0.4); continue; }
      if (x.id === 'head') continue;
      if (x.id === 'rail') { if (breath && e.aboard) offer(x.p.distanceTo(n.tip) < 25 ? 50 : 0, 'vacuum', x); else if (ball && !breath && e.aboard) offer(46, 'goop', x); continue; }
      if (x.id === 'bomb') { if (breath && e.swell > 0.8 && e.d < 26) offer(68 + pressing, 'vacuum', x); if (open && shot) offer(72, 'longshot', x); if (open && acid && reach) offer(66 + pressing, 'acid', x); if (ball) offer(loaded ? 52 : 28, 'goop', x); continue; }
      if (ball && loaded) offer(open ? 58 : 40, 'goop', x);
      else if (ball && e.kind === 'tower') offer(open ? 44 : 34, 'goop', x);
      else if (ball && (!can('acid') || !acid || (e.kind === 'airship' && e.phase === 2 && !open))) offer(open ? 40 : 24, 'goop', x);
      if (acid && reach) offer(open ? 54 + pressing : 0, 'acid', x);
      if (shot && !(reach && open && can('acid') && !(x.hp > 15 && n.wet > 0.5))) offer(open ? 52 : e.kind === 'airship' && e.phase === 1 ? 46 : 18, 'longshot', x);
    }
  }

  /** Under other rules: the same hand on the way to wherever that mind looks. */
  function follow(want, input, camera, dt) {
    const at = q.copy(want.at).project(camera), k = 1 - exp(-dt * me.hand), x = clamp(at.x + off.x, -1, 1), y = clamp(at.y + off.y, -1, 1); input.x += (x - input.x) * k; input.y += (y - input.y) * k;
    const there = want.now || hypot((x - input.x) * 800, (y - input.y) * 450) < 70;
    input.acid = !!want.acid && there; input.suck = !!want.suck && (there || input.suck); input.focus = !!want.focus || (input.focus && !there); input.goop = want.let ? !there : !!want.goop && (there || input.goop);
  }

  const steer = (w, input, camera, dt) => {
    const n = w.nose, foes = notice(w.foes.filter((e) => !e.boss && !(w.rules.dark > 0.5 && (e.lit ?? 0) < 0.35)), camera, w.t), throws = notice(w.throws, camera, w.t), parts = spots(w, camera);
    think -= dt; wobble -= dt; if (n.wet > 0.8 || n.dry) burping = false; else if (w.has('fizz') && w.foes.filter((e) => !flies(e) && e.d < 23).length > (n.wet > 0.3 ? 4 : 1)) burping = true;
    if (wobble <= 0) { wobble = 0.35; const r = me.error * (rnd() + rnd()), a = rnd(6.3); off = { x: cos(a) * r / 800, y: sin(a) * r / 450 }; }
    if (MINDS[w.rules.id]) return follow(MINDS[w.rules.id](w, { foes, throws }, me, rnd, mem), input, camera, dt);
    const over = !plan || plan.at.dead || (plan.at.pull && plan.verb !== 'vacuum');
    const busy = plan && !over && !(plan.verb === 'goop' && throws.some((x) => x.goop)) && ((plan.verb === 'goop' && n.charge > 0) || (plan.verb === 'longshot' && n.focus > 0));
    hold -= dt;
    if (think > 0.35 && (foes.some((e) => e.s === 'dive' && e !== plan?.at) || throws.some((x) => x.p.x < 24 && x !== plan?.at))) think = 0.35; // what comes flying gets a look sooner
    if ((think <= 0 && !busy) || over) {
      const before = plan;
      const next = choose(w, foes, throws, parts);
      // Goop already in the nose has to go somewhere, so it goes to the nearest thing on the ground.
      if (n.charge > 0 && next?.verb !== 'goop') { const e = foes.filter((o) => !flies(o)).sort((a, b) => a.d - b.d)[0]; plan = e ? { verb: 'goop', at: e, charge: 0.12 } : next; } else plan = next;
      think = me.plan; if (plan && (plan.at !== before?.at || plan.verb !== before?.verb)) hold = plan.verb === before?.verb && plan.verb === 'vacuum' ? 0 : me.react * 0.6; // looking at something else takes a moment
    }
    input.acid = input.suck = input.focus = false;
    if (!plan) { input.goop = false; const lane = w.foes.find((e) => e.s === 'warn' && e.wind > 0.3), at = V(cos(lane?.a ?? 0) * 40, lane ? 14 : 5, sin(lane?.a ?? 0) * 40).project(camera), k = 1 - exp(-dt * 4); input.x += (at.x - input.x) * k; input.y += (at.y - input.y) * k; return; }
    const at = q.copy(plan.at.p).project(camera), k = 1 - exp(-dt * me.hand), x = clamp(at.x + off.x, -1, 1), y = clamp(at.y + off.y, -1, 1);
    input.x += (x - input.x) * k; input.y += (y - input.y) * k;
    const ready = hold <= 0, close = hypot((x - input.x) * 800, (y - input.y) * 450) < 60;
    const parry = plan.verb === 'goop' && w.throws.includes(plan.at), late = parry && plan.at.p.distanceTo(n.tip) > 10; // a full ball is worth keeping until the stone is close
    input.goop = plan.verb === 'goop' && (n.charge > 0 || ready) && !(n.charge >= plan.charge && (parry ? !late : close));
    if (plan.verb === 'acid') input.acid = ready && (close || n.spray);
    if (burping && !input.goop) { input.acid = true; input.suck = input.focus = false; } // with the Angry Fizz an empty tank is a weapon
    if (plan.verb === 'vacuum') input.suck = ready || n.suck > 0.5;
    if (plan.verb === 'longshot') { input.focus = ready && !(n.focus >= 1 && close); if (!input.focus && ready) think = 0; }
    if (plan.verb === 'goop' && !input.goop && n.charge > 0) think = 0;
  };
  return Object.defineProperty(steer, 'plan', { get: () => plan }); // what it is up to, for the tools
}
