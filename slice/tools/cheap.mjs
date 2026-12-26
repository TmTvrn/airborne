// Is there a cheaper way than playing well? Every standing strategy somebody lazy or clever would try, against the pilots who play.
//   node tools/cheap.mjs [level,level|all|doors|feast] [mode] [--seeds 2] [--first 1] [--only suck,farm]
// Prints wins, hits, seconds, crumbs and crumbs a minute. Nothing here may come close to `human`, and farming may not pay more than winning.
import { KIND } from '../src/core/config.js';
import { DOORS } from '../src/sim/doors.js';
import { LEVELS } from '../src/sim/levels.js';
import { makePilot } from '../src/sim/pilot.js';
import { makeWorld } from '../src/sim/world.js';
import { cameraFor, mean } from './stage.mjs';

const DT = 1 / 60, camera = cameraFor(), flies = (e) => KIND[e.kind].fly;
const look = (input, p) => { const q = p.clone().project(camera); input.x += (q.x - input.x) * 0.2; input.y += (q.y - input.y) * 0.2; };
const nearest = (w, ok = () => true) => w.foes.filter((e) => e.t >= 0 && !e.dead && !e.pull && ok(e)).sort((a, b) => a.d - b.d)[0];
const press = (input, more) => Object.assign(input, { acid: false, goop: false, suck: false, focus: false }, more);
const at = (verb, y = -0.15) => () => (w, input) => { input.x = 0.15; input.y = y; verb(w, input); };
/** Holds the ball until it is as full as `full`, then lets go. */
const lob = (full) => (w, input) => press(input, { goop: w.nose.charge < full });
/** Every trick gives a player: (w, input, camera, dt). */
export const TRICKS = {
  idle: () => (w, input) => press(input),
  suck: at((w, input) => press(input, { suck: true })), // holds the vacuum and never moves
  sucksweep: () => (w, input) => { input.x = Math.sin(w.t * 0.9) * 0.7; input.y = -0.2; press(input, { suck: true }); },
  sucknear: () => (w, input) => { const e = nearest(w); if (e) look(input, e.p); press(input, { suck: true }); }, // one button, but he does look
  acid: at((w, input) => press(input, { acid: true })),
  acidnear: () => (w, input) => { const e = nearest(w); if (e) look(input, e.p); press(input, { acid: true }); },
  goopstill: at(lob(1)), // one ball after the other on the same spot
  goopnear: () => (w, input) => { const e = nearest(w, (x) => !flies(x)); if (e) look(input, e.p); lob(0.3)(w, input); }, // the smallest balls, as fast as they come
  goopfull: () => (w, input) => { const e = nearest(w, (x) => !flies(x)); if (e) look(input, e.p); lob(1)(w, input); },
  edge: () => (w, input) => { const e = w.foes.filter((x) => x.t >= 0 && !x.dead && x.d > 40).sort((a, b) => b.d - a.d)[0]; if (e) look(input, e.p); press(input, w.nose.reload > 0 || w.nose.wet < 0.3 ? { goop: w.nose.charge < 0.6 } : { focus: w.nose.focus < 1 }); }, // everything at the place where they come in
  mash: () => (w, input) => { const e = nearest(w), i = Math.floor(w.t * 9) % 4; if (e) look(input, e.p); press(input, { [['acid', 'goop', 'suck', 'focus'][i]]: true }); }, // all buttons in turn, for the chain
  farm: (seed) => { const pilot = makePilot({ skill: 'ace', seed }); let blind = null; return (w, input, cam, dt) => { blind ??= new Proxy(w, { get: (t, k) => (k === 'boss' ? null : t[k]) }); pilot(blind, input, cam, dt); }; }, // leaves the boss alone and lives on his people
  human: (seed) => makePilot({ skill: 'human', seed }), ace: (seed) => makePilot({ skill: 'ace', seed }),
};

export function lazy({ trick, seed, limit = 420, ...how }) {
  const w = makeWorld({ seed, ...how }), play = TRICKS[trick](seed * 7 + 1), input = { x: 0, y: 0 }; w.start();
  for (let i = 0; i < limit / DT && w.state === 'play'; i++) { play(w, input, camera, DT); w.step(DT, input, camera); w.events.length = 0; if (w.offer) w.pick(w.offer[0]); }
  return { won: w.state === 'won', on: w.state === 'play', hits: w.stats.hits, t: w.t, crumbs: w.state === 'lost' && !how.endless ? w.crumbs / 4 : w.crumbs, act: w.act + 1, goals: w.goals.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), value = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or), [which = 'all', mode = 'proper'] = args.filter((x, i) => !x.startsWith('--') && !args[i - 1]?.startsWith('--')), seeds = Number(value('--seeds', 2)), first = Number(value('--first', 1));
  const all = [...LEVELS, ...DOORS], levels = which === 'feast' ? [null] : which === 'all' ? all : which === 'doors' ? DOORS : all.filter((l) => which.split(',').includes(l.id));
  for (const l of levels) for (const trick of value('--only', Object.keys(TRICKS).join()).split(',')) {
    if (trick === 'farm' && l && !l.boss) continue; const runs = Array.from({ length: seeds }, (_, i) => lazy({ trick, seed: first + i, mode, ...(l ? { level: l.id } : { endless: true }) })), of = (f, n = 0) => mean(runs, f).toFixed(n).padStart(5);
    console.log(`${(l?.id ?? 'feast').padEnd(9)} ${trick.padEnd(10)} won ${of((r) => r.won * 100)} %  hits ${of((r) => r.hits, 1)}  act ${of((r) => r.act, 1)}  ${of((r) => r.t)} s  crumbs ${of((r) => r.crumbs)}  a minute ${of((r) => r.crumbs / r.t * 60, 1)}  leaves ${of((r) => r.goals, 1)}${runs.some((r) => r.on) ? '  NO END' : ''}`);
  }
}
