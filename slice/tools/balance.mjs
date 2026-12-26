// Plays levels without a screen and prints how they went.
//   node tools/balance.mjs [level|all|doors] [mode] [--seeds 8] [--without vacuum] [--acts] [--kit dough,mint] [--check]
//   --table   the rows of docs/balance.md, every difficulty and every missing verb
//   --tries   won within four attempts with checkpoints, every difficulty: the second table of docs/balance.md
//   --curve   one short line per level: every attempt from the start, and `4x`: won within four attempts, each from the last checkpoint, as people play
//             --only proper,ferocious picks the difficulties
//   --walls   from every checkpoint with full hearts: how often the next one is reached. One act far below the others is a wall. --skill clumsy by default
//   --field   who stands where: angle by distance, seconds per foe        --pairs   what they did to each other by accident
//   --first   the first seed, 1 unless told otherwise. Tune on low ones, report on high ones
//   --acts    where the hits happen, act by act          --check   compare with the target table of GAME.md, exit 1 when one misses
import * as T from 'three';
import { CAMERA } from '../src/core/config.js';
import { frameCamera } from '../src/core/framing.js';
import { DOORS } from '../src/sim/doors.js';
import { LEVELS } from '../src/sim/levels.js';
import { makePilot, SKILL } from '../src/sim/pilot.js';
import { makeWorld } from '../src/sim/world.js';

const args = process.argv.slice(2), value = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const named = args.filter((x, i) => !x.startsWith('--') && !(args[i - 1]?.startsWith('--') && !['--acts', '--check', '--table', '--field', '--pairs', '--curve', '--walls', '--tries'].includes(args[i - 1])));
const [which = 'all', mode = 'proper'] = named, seeds = Number(value('--seeds', 8)), first = Number(value('--first', 1)), without = value('--without', null), kit = value('--kit', '').split(',').filter(Boolean);
const camera = new T.PerspectiveCamera(CAMERA.fov, 16 / 9, 0.5, 260); camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld(); frameCamera(camera, 16 / 9);

const ANGLES = [-1.1, -0.6, -0.3, 0, 0.3, 0.6], DISTANCES = [0, 14, 22, 32, 44, 60];
export function play({ level, skill, seed, mode = 'proper', without = null, kit = [], endless = false, from = 0, defeats = 0, gift = null, one = false, limit = 600 }) {
  const w = makeWorld({ level, seed, mode, kit, endless, from, defeats, gift }), pilot = makePilot({ skill, seed: seed * 7 + 1, without }), input = { x: 0, y: 0 }, by = {}, acts = {}, plugs = { n: 0 }, marks = [0], pairs = {}, field = ANGLES.map(() => DISTANCES.map(() => 0)); let most = 0, height = 0;
  w.start();
  for (let i = 0; i < limit * 60 && w.state === 'play' && !(one && w.act !== from); i++) {
    pilot(w, input, camera, 1 / 60); w.step(1 / 60, input, camera); most = Math.max(most, w.foes.length); height += w.chain.times;
    if (i % 15 === 0) for (const e of w.foes) if (e.t >= 0 && !e.boss) { const a = ANGLES.findLastIndex((x) => e.a >= x), d = DISTANCES.findLastIndex((x) => e.d >= x); if (a >= 0 && d >= 0) field[a][d] += 0.25; }
    if (w.offer) w.pick(w.offer[0]);
    for (const e of w.events.splice(0)) { if (e.type === 'ouch') { const k = e.by.kind ?? (e.by.bomb ? 'bomb' : '?'); by[k] = (by[k] ?? 0) + 1; acts[w.act + 1] = (acts[w.act + 1] ?? 0) + 1; } if (e.type === 'plug') plugs.n++; if (e.type === 'mishap') { const k = `${e.a} > ${e.b} (${e.how})`; pairs[k] = (pairs[k] ?? 0) + 1; }
      if (e.type === 'ward' && e.on) { const k = `piper > ${e.foe.kind} (tune)`; pairs[k] = (pairs[k] ?? 0) + 1; } if (e.type === 'phase') marks.push(w.t); }
  }
  return { w, by, acts, pairs, field, times: height / (w.t * 60), plugs: plugs.n, marks, most, won: w.state === 'won', stuck: w.state === 'play' };
}
/** How people really play: whoever loses goes on from the last checkpoint, on another evening. `gifts` takes what the game offers after two defeats in the same place. */
export function persist({ seed, tries = 4, gifts = false, ...how }) {
  let from = 0, fell = 0, gift = null;
  for (let n = 1; n <= tries; n++) {
    const r = play({ ...how, seed: seed + n * 1000, from, defeats: fell, gift }); if (r.won) return { won: true, n };
    fell = r.w.saved.act === (from.act ?? from) ? fell + 1 : 1; from = structuredClone(r.w.saved); gift = gifts ? r.w.gift?.id ?? null : null;
  }
  return { won: false, n: tries };
}
const sum = (list, f) => list.reduce((s, x) => s + f(x), 0), mean = (list, f) => sum(list, f) / list.length;
const merge = (list) => { const o = {}; for (const x of list) for (const k in x) o[k] = (o[k] ?? 0) + x[k]; return o; };
const show = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');

/** The clearing from above, far at the top, left as you see it. Numbers are percent of everybody's time on stage. */
function map(runs) {
  const at = (a, d) => sum(runs, (r) => r.field[a][d]), all = sum(runs, (r) => sum(r.field, (row) => sum(row, Number)));
  for (let d = DISTANCES.length - 1; d >= 0; d--) console.log(`          ${String(DISTANCES[d]).padStart(3)}+ ${ANGLES.map((_, a) => String(Math.round(100 * at(a, d) / all)).padStart(4)).join('')}`);
  console.log(`          side ${ANGLES.map((_, a) => String(Math.round(100 * sum(DISTANCES, (_x) => at(a, DISTANCES.indexOf(_x))) / all)).padStart(4)).join('')}`);
}

// [least, most] share of single attempts from the start that are won. The human of Proper goes down a gentle slope and gets a breath after every boss.
const SLOPE = { rim: 1, parcel: .95, airship: .88, roofs: .92, cellar: .86, tower: .8, music: .84, loom: .76, kite: .68, parade: .72, kitchen: .62, double: .52 }, LOOSE = .15;
export const TARGET = {
  proper: (l) => ({ ace: [.9, 1], human: l.door ? [.75, 1] : [SLOPE[l.id] - LOOSE, SLOPE[l.id] + LOOSE], clumsy: l.id === 'rim' ? [.85, 1] : l.n <= 6 ? [.3, 1] : [0, 1] }),
  gentle: () => ({ human: [.95, 1] }), ferocious: (l) => (l.door ? {} : { ace: [.65, .9], human: [.05, .35] }),
};
const aim = (l) => TARGET[mode](l);

const chosen = () => (which === 'doors' ? DOORS : [...LEVELS, ...DOORS.filter((l) => which.split(',').includes(l.id))]).filter((l) => (which === 'all' || which === 'doors' ? true : which === 'normal' ? !l.boss : which === 'bosses' ? l.boss : which.split(',').includes(l.id)));
/** One line of docs/balance.md: how Proper goes, the other two difficulties, and what an ace misses without each verb. */
function row(l) {
  const many = (skill, more = {}, n = seeds) => Array.from({ length: n }, (_, i) => play({ level: l.id, skill, seed: first + i, ...more })), few = Math.ceil(seeds / 2);
  const won = (runs) => `${Math.round(mean(runs, (r) => r.won) * 100)}`, hits = (runs) => mean(runs, (r) => r.w.stats.hits).toFixed(1), middle = (runs, f) => runs.map(f).sort((a, b) => a - b)[runs.length >> 1];
  const [ace, human, clumsy] = ['ace', 'human', 'clumsy'].map((s) => many(s)), done = human.filter((r) => r.won), by = Object.entries(merge(human.map((r) => r.by))).sort((a, b) => b[1] - a[1]), all = sum(by, (x) => x[1]);
  const leaf = l.goals.slice(1).map((x) => `${Math.round(100 * sum([...ace, ...done], (r) => r.w.goals.includes(x.id)) / (ace.length + done.length))}`).join(' / ');
  const lacking = ['acid', 'goop', 'vacuum', 'longshot'].map((v) => { if (l.door) return '·'; const runs = many('ace', { without: v }, few); return `${won(runs)} (${hits(runs)})`; }).join(' | ');
  return `| ${l.n} ${l.id} | ${won(ace)} / ${won(human)} / ${won(clumsy)} | ${hits(ace)} / ${hits(human)} / ${hits(clumsy)} | ${Math.round(mean(done.length ? done : human, (r) => r.w.t))} s | ${middle(human, (r) => r.w.stats.bestChain)} | ${all ? by.slice(0, 2).map(([k, n]) => `${k} ${Math.round(100 * n / all)}`).join(', ') : ''} | ${leaf} | ${Math.round(mean(done.length ? done : human, (r) => r.w.crumbs))} | ${won(many('human', { mode: 'gentle' }, few))} | ${won(many('ace', { mode: 'ferocious' }))} / ${won(many('human', { mode: 'ferocious' }))} | ${lacking} |`;
}

/** Everything the shape of the campaign depends on, in one line. */
function curve(l) {
  const only = value('--only', 'proper,ferocious').split(','), list = (how, f = play) => Array.from({ length: seeds }, (_, i) => f({ level: l.id, seed: first + i, ...how }));
  const won = (runs) => String(Math.round(mean(runs, (r) => r.won) * 100)).padStart(3), hits = (runs) => mean(runs, (r) => r.w.stats.hits).toFixed(1), near = (runs) => { const all = sum(runs, (r) => sum(r.field, (row) => sum(row, Number))); return Math.round(100 * sum(runs, (r) => sum(r.field, (row) => row[0] + row[1])) / all); };
  let out = `${String(l.n).padStart(2)} ${l.id.padEnd(9)}`;
  for (const m of only) for (const skill of m === 'proper' ? ['ace', 'human', 'clumsy'] : m === 'gentle' ? ['human', 'clumsy'] : ['ace', 'human']) {
    const runs = list({ skill, mode: m }); out += ` ${m[0]}·${skill[0]} ${won(runs)} (${hits(runs)})`; if (skill !== 'ace' && m !== 'ferocious') out += ` 4x ${won(list({ skill, mode: m }, persist))}`; if (m === 'proper' && skill === 'human') out += ` near ${near(runs)} %`;
  }
  return out;
}
/** Won within four attempts, as people play. */
function tries(l) {
  const rate = (mode, skill) => `${Math.round(100 * mean(Array.from({ length: seeds }, (_, i) => persist({ level: l.id, seed: first + i, mode, skill })), (r) => r.won))}`;
  return `| ${l.n} ${l.id} | ${rate('gentle', 'human')} / ${rate('gentle', 'clumsy')} | ${rate('proper', 'human')} / ${rate('proper', 'clumsy')} | ${rate('ferocious', 'ace')} / ${rate('ferocious', 'human')} |`;
}
function walls(l) {
  l.acts.forEach((act, from) => {
    const runs = Array.from({ length: seeds }, (_, i) => play({ level: l.id, skill: value('--skill', 'clumsy'), seed: first + i, mode, from, one: true }));
    console.log(`${l.id.padEnd(9)} ${from + 1} ${act.name.slice(0, 30).padEnd(30)} ${String(Math.round(100 * mean(runs, (r) => r.w.state !== 'lost'))).padStart(3)} %  hits ${mean(runs, (r) => r.w.stats.hits).toFixed(1)}  ${Math.round(mean(runs, (r) => r.w.t))} s  ${show(merge(runs.map((r) => r.by)))}`);
  });
}
if (import.meta.url === `file://${process.argv[1]}` && args.includes('--walls')) for (const l of chosen()) walls(l);
else if (import.meta.url === `file://${process.argv[1]}` && args.includes('--curve')) for (const l of chosen()) console.log(curve(l));
else if (import.meta.url === `file://${process.argv[1]}` && args.includes('--tries')) for (const l of chosen()) console.log(tries(l));
else if (import.meta.url === `file://${process.argv[1]}` && args.includes('--table')) for (const l of chosen()) console.log(row(l));
else if (import.meta.url === `file://${process.argv[1]}`) {
  let missed = 0;
  for (const l of chosen()) {
    console.log(`\n${l.n} ${l.id} · ${mode}${without ? ' · without ' + without : ''}${kit.length ? ' · ' + kit : ''}`);
    for (const skill of Object.keys(SKILL)) {
      const runs = Array.from({ length: seeds }, (_, i) => play({ level: l.id, skill, seed: first + i, mode, without, kit })), rate = mean(runs, (r) => r.won), goal = aim(l)[skill];
      const off = goal && (rate < goal[0] - 1e-9 || rate > goal[1] + 1e-9); if (off) missed++;
      const verbs = merge(runs.map((r) => r.w.stats.verbs));
      console.log(`  ${skill.padEnd(7)} ${String(Math.round(rate * 100)).padStart(3)} % ${off ? '✗' : goal ? '✓' : ' '} hits ${mean(runs, (r) => r.w.stats.hits).toFixed(1)}  ${Math.round(mean(runs, (r) => r.w.t))} s  ${l.door ? `feat ${runs.map((r) => r.w.stats.feat).join(' ')}  peak ${runs.map((r) => r.w.stats.peak).join(' ')}  ` : ''}chain ${Math.round(mean(runs, (r) => r.w.stats.bestChain))} (x${mean(runs, (r) => r.times).toFixed(1)}, top ${mean(runs, (r) => r.w.stats.topTime).toFixed(0)} s)  score ${Math.round(mean(runs, (r) => r.w.score))}  crumbs ${Math.round(mean(runs, (r) => r.w.crumbs))}  returned ${mean(runs, (r) => r.w.stats.returned).toFixed(1)}${l.boss ? `  phases ${[0, 1, 2].map((k) => Math.round(mean(runs.filter((r) => r.marks[k + 1] ?? (r.won && k === 2)), (r) => (r.marks[k + 1] ?? r.w.t) - r.marks[k]) || 0)).join(' / ')} s` : ''}  most ${Math.max(...runs.map((r) => r.most))}${runs.some((r) => r.stuck) ? '  STUCK' : ''}`);
      console.log(`          by ${show(merge(runs.map((r) => r.by)))}${sum(runs, (r) => r.plugs) ? ` · nets ${sum(runs, (r) => r.plugs)}` : ''}\n          verbs ${show(verbs)}`);
      console.log(`          bonus ${show(merge(runs.map((r) => r.w.stats.bonus)))} · mishaps ${Math.round(mean(runs, (r) => r.w.stats.mishaps))}`);
      if (args.includes('--field')) map(runs);
      if (args.includes('--pairs')) console.log(`          ${show(merge(runs.map((r) => r.pairs)))}`);
      if (args.includes('--acts')) console.log(`          hits in act ${show(merge(runs.map((r) => r.acts)))} · lost in act ${show(merge(runs.filter((r) => !r.won).map((r) => ({ [r.w.act + 1]: 1 }))))}\n          goals ${show(merge(runs.map((r) => Object.fromEntries(r.w.goals.map((x) => [x, 1])))))}`);
    }
  }
  if (args.includes('--check') && missed) { console.log(`\n${missed} outside the table`); process.exit(1); }
}
