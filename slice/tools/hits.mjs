// Was that hit fair? Replays every hit a pilot takes and asks what a good player could have done about it.
//   node tools/hits.mjs [level,level|all|doors] [mode] [--seeds 2] [--first 1] [--skill human] [--list] [--all]
//   --list prints every hit, --all with the fair ones
//
// Evenings are recorded as inputs. For every hit the evening is played again up to the moment the threat was announced, then somebody else takes over:
// he needs REACT seconds to see it, turns the pointer with a quick hand and knows a single answer. Four of them try, one per verb, and nothing else is in their heads.
// Things come together, so a fifth one tries as well: the ace, who knows all four verbs and looks at everything.
// A hit is suspicious when it was announced for less than LEAST, when it came from outside the picture on one of the usual screens, or when none of the five gets past it without a scratch.
import { DOORS } from '../src/sim/doors.js';
import { LEAST } from '../src/sim/blows.js';
import { LEVELS } from '../src/sim/levels.js';
import { makePilot } from '../src/sim/pilot.js';
import { makeWorld } from '../src/sim/world.js';
import { cameraFor, merge, show } from './stage.mjs';

const REACT = 0.3, HAND = 11, DT = 1 / 60, TOGETHER = 1.5; // seconds until he understands · how quickly the pointer follows · one step · so close to each other two hits are one problem
const SCREENS = { '16:9': cameraFor(16 / 9), '16:10': cameraFor(16 / 10), '21:9': cameraFor(21 / 9) }, main = SCREENS['16:9'];
const VERBS = ['acid', 'goop', 'suck', 'focus'], ANSWERS = [...VERBS, 'ace'];
const warns = (e) => (e.kind === 'glider' ? (e.s === 'warn' && e.t > 0) || e.s === 'dive' : e.wind > 0 || e.s === 'dive' || e.fuse > 0);
const inside = (p, camera) => { const q = p.clone().project(camera); return Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && q.z < 1; };

/** Watches who announces what, since when, and in which pictures it could be seen. */
function makeWatch(w) {
  const now = new Map(), throws = new Map(), plugs = []; let hello = new Map();
  return {
    throws,
    step() {
      for (const e of w.foes) {
        if (!hello.has(e)) hello.set(e, w.t);
        if (warns(e)) { let n = now.get(e); if (!n) now.set(e, n = { since: w.t, seen: {}, for: 0 }); n.for += DT; for (const s in SCREENS) if (inside(e.p, SCREENS[s])) n.seen[s] = (n.seen[s] ?? 0) + DT; n.last = w.t; }
        else if (now.get(e) && w.t - now.get(e).last > 0.1) now.delete(e);
      }
      for (const x of w.throws) {
        if (x.back) continue; let n = throws.get(x);
        if (!n) { const from = x.by && now.get(x.by); throws.set(x, n = { since: from?.since ?? w.t, born: w.t, warned: from ? w.t - from.since : 0, seen: { ...from?.seen }, id: throws.size }); }
        for (const s in SCREENS) if (inside(x.p, SCREENS[s])) n.seen[s] = (n.seen[s] ?? 0) + DT;
      }
      if (w.plug > 0) { if (!plugs.at(-1) || plugs.at(-1).to < w.t - 0.1) plugs.push({ from: w.t, to: w.t }); plugs.at(-1).to = w.t; }
    },
    about: (by) => throws.get(by) ?? now.get(by) ?? { since: hello.get(by) ?? w.t, seen: {}, none: true },
    threats: () => [...now].filter(([e]) => !e.dead && w.t - now.get(e).last < 0.1 && e.d < 60).length + w.throws.filter((x) => !x.back && !x.goop && x.v.x < 0 && x.p.x < 45).length,
    plugged: (from) => plugs.reduce((s, p) => s + Math.max(0, p.to - Math.max(from, p.from)), 0),
  };
}
const nameOf = (by) => (by.p && by.v && !by.id ? `${by.by?.kind ?? by.kind ?? '?'}:${by.bomb ? 'bomb' : by.dirt ? 'dirt' : 'throw'}` : by.sneeze ? 'own sneeze' : by.ball ? 'ball' : by.cake ? 'cake' : by.kind + (by.boss ? `:${by.volley ?? by.mode ?? ''}${by.phase}` : ''));

export function record({ level, mode = 'proper', seed, skill = 'human', limit = 400 }) {
  const how = { level, mode, seed }, w = makeWorld(how), pilot = makePilot({ skill, seed: seed * 7 + 1 }), input = { x: 0, y: 0 }, tape = [], hits = []; w.start(); const watch = makeWatch(w); let last = -9;
  for (let i = 0; i < limit / DT && w.state === 'play'; i++) {
    pilot(w, input, main, DT); tape.push({ ...input }); const wet = w.nose.wet, plug = w.plug, mercy = w.mercy, threats = watch.threats(); w.step(DT, input, main); watch.step();
    for (const e of w.events.splice(0)) if (e.type === 'ouch') {
      const by = e.by, a = watch.about(by), throwing = watch.throws.has(by);
      hits.push({ how, step: i, t: w.t, kind: nameOf(by), foe: throwing ? 0 : by.id ?? 0, shot: throwing ? a.id : -1, since: a.since, warned: throwing ? a.warned : w.t - a.since, notice: w.t - a.since, seen: a.seen, none: a.none, wet, plug, mercy, threats, gap: w.t - last, plugged: watch.plugged(a.since), act: w.act });
      last = w.t;
    }
  }
  return { w, tape, hits };
}

/** The same evening up to the announcement, then one single-minded person. 0: hit all the same, 1: by somebody else, 2: not hit at all until then. */
function answer(hit, tape, verb) {
  const w = makeWorld(hit.how); w.start(); const watch = makeWatch(w), input = { x: 0, y: 0 }, ace = verb === 'ace' && makePilot({ skill: 'ace', seed: hit.step }); let other = false;
  for (let i = 0; i <= hit.step + 6 && w.state === 'play'; i++) {
    const taking = w.t >= hit.since + (ace ? 0 : REACT);
    if (!taking) Object.assign(input, tape[i]); else if (ace) ace(w, input, main, DT);
    else {
      const shot = [...watch.throws].find(([x, n]) => (hit.shot >= 0 ? n.id === hit.shot : false))?.[0], foe = shot ? shot.by : w.foes.find((e) => e.id === hit.foe), at = shot && !shot.dead ? shot : foe && !foe.dead ? weak(foe) : w.throws.find((x) => !x.back && !x.dead && x.v.x < 0);
      const n = w.nose; for (const v of VERBS) input[v] = false;
      if (at) {
        const q = at.p.clone().project(main), k = 1 - Math.exp(-DT * HAND); input.x += (q.x - input.x) * k; input.y += (q.y - input.y) * k; const close = Math.hypot((q.x - input.x) * 800, (q.y - input.y) * 450) < 45;
        if (verb === 'goop') { const thrown = w.throws.includes(at); input.goop = !(n.charge >= (thrown ? 1 : 0.5) && close && (!thrown || at.p.distanceTo(n.tip) < 11)); }
        else if (verb === 'focus') { input.focus = !(n.focus >= 1 && close); } else input[verb] = close || n.suck > 0.3;
      }
    }
    w.step(DT, input, main); watch.step();
    for (const e of w.events.splice(0)) if (e.type === 'ouch' && w.t > hit.since + REACT) { if (e.by.id && e.by.id === hit.foe) return 0; if (watch.throws.get(e.by)?.id === hit.shot && hit.shot >= 0) return 0; if (w.t > hit.t - TOGETHER && watch.about(e.by).since >= hit.since - 0.2) other = true; } // whatever was announced earlier, or lands long before, is a hit of its own and judged on its own
  }
  return other ? 1 : 2;
}
/** Whoever is a boss is stopped at a part of it. */
const weak = (e) => (e.boss ? e.parts.filter((x) => !x.dead && !x.idle).sort((a, b) => b.open - a.open)[0] ?? e : e);

export function judge(hit, tape) {
  const can = {}; for (const v of ANSWERS) can[v] = answer(hit, tape, v);
  const why = []; if (hit.notice < LEAST - 0.03) why.push(`only ${hit.notice.toFixed(2)} s`); if (!Object.values(can).some((x) => x === 2)) why.push('no answer');
  for (const s in SCREENS) if ((hit.seen[s] ?? 0) < Math.min(LEAST, hit.notice) - 0.1) why.push(`${s} saw ${(hit.seen[s] ?? 0).toFixed(1)} s`);
  if (hit.gap < 0.8) why.push(`${hit.gap.toFixed(2)} s after the last`); return { ...hit, can, why };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), value = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or), named = args.filter((x, i) => !x.startsWith('--') && !['--seeds', '--first', '--skill'].includes(args[i - 1]));
  const [which = 'all', mode = 'proper'] = named, first = Number(value('--first', 1)), seeds = Number(value('--seeds', 2)), skill = value('--skill', 'human'), all = [...LEVELS, ...DOORS], levels = which === 'all' ? all : which === 'doors' ? DOORS : all.filter((l) => which.split(',').includes(l.id));
  for (const l of levels) {
    const list = []; for (let s = first; s < first + seeds; s++) { const r = record({ level: l.id, mode, seed: s, skill }); list.push(...r.hits.map((h) => judge(h, r.tape))); }
    const odd = list.filter((h) => h.why.length); console.log(`${l.id.padEnd(9)} ${mode} hits ${list.length} suspicious ${odd.length}  · ${show(merge(odd.map((h) => ({ [h.kind]: 1 }))))}  · least ${Math.min(...list.map((h) => h.notice)).toFixed(2)} s · no verb ${list.filter((h) => !Object.values(h.can).includes(2)).length} · answers ${ANSWERS.map((v) => `${v} ${list.filter((h) => h.can[v] === 2).length}`).join(' ')}`);
    if (args.includes('--list')) for (const h of args.includes('--all') ? list : odd) console.log(`   ${h.how.seed} ${h.t.toFixed(1).padStart(6)} s act ${h.act + 1} ${h.kind.padEnd(18)} said ${h.warned.toFixed(2)} + ${(h.notice - h.warned).toFixed(2)} s  wet ${h.wet.toFixed(2)} plugged ${h.plugged.toFixed(1)} threats ${h.threats} gap ${h.gap.toFixed(1)}  can ${ANSWERS.map((v) => h.can[v]).join('')}  ${h.why.join(', ')}`);
  }
}
