// How the pilot plays when the house has other rules, see doors.js. Each mind says where to look and what to press, and has the same eyes, the same hand
// and the same doubts as on an ordinary evening: pilot.js adds those.
//
// MINDS[twist](w, eyes, me, rnd, mem) gives { at: V, acid, goop, suck, focus, now }: `now` presses whatever the pointer says, everything else waits until it has arrived
//   eyes  { foes, throws }: what it has noticed    mem  its memory, lasts for the evening
import { KIND } from '../core/config.js';
import { V, abs, clamp, cos, hypot, max, min, sin } from '../core/math.js';
import { MENU } from './twists/appetite.js';
import { RIPE } from './twists/bless.js';

const flat = (a, b) => hypot(a.p.x - b.p.x, a.p.z - b.p.z), flies = (e) => !!KIND[e.kind].fly;
const on = (a, d, y = 0) => V(cos(a) * d, y, sin(a) * d);
const best = (list, value) => { let top = null, most = -1e9; for (const x of list) { const v = value(x); if (v > most) { most = v; top = x; } } return top; };
/** What flies at me and cannot wait. */
const incoming = ({ foes, throws }) => best([...throws.filter((x) => !x.back && !x.goop && x.p.x / max(4, -x.v.x) < 1.3), ...foes.filter((e) => e.s === 'dive')], (x) => -x.p.x);

export const MINDS = {
  appetite(w, eyes) {
    const n = w.nose, fits = (e) => MENU.findIndex((l) => l.includes(e.kind)) <= w.rules.size && e.s !== 'under', reach = 19 + w.rules.reach, flying = incoming(eyes); if (flying && !(flying.kind && fits(flying))) return { at: flying.p, suck: true };
    const x = best(eyes.foes.filter((e) => !e.pull), (e) => { const far = e.p.distanceTo(n.tip); return fits(e) ? 60 - far + (far < reach ? 30 : 0) + (e.s === 'tell' ? 25 * e.wind : 0) + min(5, eyes.foes.filter((o) => flat(o, e) < 6).length) * 3 : e.s === 'tell' && far < 24 ? 45 + 60 * e.wind : -99; });
    return { at: x?.p ?? on(0, 26), suck: !!x };
  },
  bless(w, eyes, me, rnd, mem) {
    const foes = eyes.foes.filter((e) => e.d < 46), near = foes.filter((e) => e.d < 17).length; mem.limit ??= RIPE + 0.08;
    const flying = eyes.throws.find((x) => !x.back && !x.held && x.p.x < 34); if (flying && !(w.rules.sneeze > RIPE - 0.1)) return { at: flying.p, now: true, suck: true };
    const x = best(foes, (e) => foes.filter((o) => abs(o.a - e.a) < 0.4).length * 4 - e.d * 0.6 + (e.s === 'tell' ? 14 * e.wind : 0)), dive = foes.some((e) => e.s === 'dive' && e.d < 26), busy = w.rules.sneeze > 0;
    if (!busy && mem.was) mem.limit = RIPE + 0.07 + rnd(-1, 1) * me.react * 0.7; mem.was = busy; // nobody lets go at the same moment twice
    return { at: x?.p ?? on(0, 26), now: true, suck: w.rules.sneeze < (dive && w.rules.sneeze > 0.35 ? 0 : mem.limit) && (busy || near > 0 || foes.length > 5) && !(mem.rest > w.t) };
  },
  boing(w, eyes, me, rnd, mem) {
    const b = w.rules.ball, flying = incoming(eyes); if (!b) return { at: flying?.p ?? on(0, 26), acid: !!flying };
    if (b.left > (mem.before ?? 0)) { mem.press = 0.07 + rnd(-1, 1) * me.react * 0.42; mem.sleeps = rnd() < me.forget; } mem.before = b.left;
    if (b.left > 0.42 && flying) return { at: flying.p, acid: true };
    const x = best(eyes.foes.filter((e) => !flies(e) && e.s !== 'under' && e.d > 9), (e) => eyes.foes.reduce((s, o) => s + (flat(o, e) < 7 ? 1 : 0), 0) * 5 - max(0, hypot(e.p.x - b.land.x, e.p.z - b.land.z) - 24) * 0.8 + (e.d < 15 ? 12 : 0) + (e.s === 'tell' ? 12 * e.wind : 0));
    return { at: x?.p ?? on(0, 24), now: true, goop: !mem.sleeps && b.left <= mem.press && b.left > mem.press - 0.1 };
  },
  fuse(w, eyes, me, rnd, mem) {
    const n = w.nose, flying = incoming(eyes) ?? best(eyes.foes.filter((e) => e.brave && e.d < 34), (e) => -e.d); if (flying && !(n.charge > 0)) return { at: flying.p, acid: true };
    const foes = eyes.foes.filter((e) => !(e.fuse > 0) && !flies(e) && e.s !== 'under'), links = (e) => { const seen = new Set([e]), todo = [e]; for (let x; (x = todo.pop());) for (const o of foes) if (!seen.has(o) && flat(o, x) < 6) { seen.add(o); todo.push(o); } return seen.size; };
    const air = eyes.foes.filter((e) => flies(e) && !(e.fuse > 0) && e.d < 36), close = foes.filter((e) => e.d < 15);
    if (n.charge > 0 || close.length) { if (!(n.charge > 0) && mem.swept > w.t) return { at: on(0, 24) }; const a = close.length ? close.reduce((s, e) => s + e.a, 0) / close.length : mem.a ?? 0; mem.a = a; if (n.charge > 0) mem.swept = w.t + 0.5; return { at: on(a, 21), goop: n.charge < 0.8 }; }
    if (w.rules.meter.value >= 1 && !w.rules.blast && !eyes.foes.some((e) => e.fuse > 0)) {
      const x = best(foes.filter((e) => e.d > 15), (e) => links(e) * 3 - e.d * 0.1), n = x ? links(x) : 0, patient = w.rules.meter.value < 2.5 ? 8 : 5;
      if (x && (n >= min(patient, foes.length * 0.6) || x.d < 19)) return { at: x.p, acid: x.d < 35, focus: x.d >= 35 && w.nose.focus < 1 }; if (!foes.length && air.length) return { at: air[0].p, acid: true };
    }
    const x = best(foes, (e) => foes.filter((o) => flat(o, e) < 13).length * 2 - abs(e.d - 28) * 0.3); if (x && foes.length > 3) { mem.a = x.a; return { at: x.p, goop: n.charge < 1 }; } return { at: x?.p ?? air[0]?.p ?? on(0, 26) };
  },
  tennis(w, eyes, me, rnd, mem) {
    const n = w.nose, it = w.boss?.foe, ball = w.throws.find((x) => x.goop && !x.dead), stone = eyes.throws.find((x) => !x.goop && !x.back); if (stone && !(ball && ball.p.x < stone.p.x - 3)) return { at: stone.p, acid: true }; if (ball && ball.t > me.react) { mem.nerve ??= 9 + rnd(-1, 1) * me.react * 26; return { at: ball.p, now: true, suck: ball.p.distanceTo(n.tip) < max(7, mem.nerve) + ball.v.length() * me.react * 0.6 }; } mem.nerve = undefined;
    if (n.borrowed || n.charge > 0) { if (!mem.side) { mem.side = (it?.a ?? 0) > 0 ? -1 : 1; if (rnd() < me.forget * 2) mem.side *= -1; mem.d = rnd(28, 38); mem.wide = 0.56 - me.react * 0.3; mem.fake = rnd() < 0.9 - me.react; } if (mem.fake && n.charge < 1) return { at: on(-mem.side * mem.wide, mem.d), now: true, goop: true }; return { at: on(mem.side * mem.wide, mem.d), now: n.charge < 1, goop: true, let: n.charge >= 1 }; } mem.side = 0;
    const flying = incoming(eyes) ?? best(eyes.foes.filter((e) => e.d < 34), (e) => -e.d); if (!flying) return { at: it ? it.p : on(0, 30) }; return { at: flying.p, acid: flying.d === undefined || flying.d > 17 || flies(flying), suck: flying.d <= 17 && !flies(flying) };
  },
};
/** Would this touch the one with the cake? Judged by eye, so he can still walk into it. */
export function rude(w, verb, at, charge) {
  const he = w.rules.cake?.foe; if (!he || he.dead) return false; const n = w.nose;
  if (at === he) return true; const far = flat(at, he);
  if (verb === 'goop') return far < 6.5 + 4.6 * charge + (w.belly.ready && charge >= 1 ? 6 : 0);
  const a = Math.atan2(at.p.z, at.p.x), aside = abs(a - he.a) * he.d; return verb === 'vacuum' ? he.p.distanceTo(n.tip) < 24 && abs(a - he.a) < 0.75 : aside < 3.4 && he.d < (at.d ?? at.p.x) + 3 && !(at.p.y > 7);
}
export const lost = (w, foes, rnd) => { const x = w.foes.filter((e) => !e.dead && e.t >= 0 && !flies(e) && !foes.includes(e))[Math.floor(rnd(3))]; return x && { p: V(x.p.x + rnd(-7, 7), 0.5, x.p.z + rnd(-7, 7)), dummy: true, d: clamp(x.d, 14, 50) }; };
