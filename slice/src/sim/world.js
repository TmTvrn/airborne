// The rules. Draws nothing, plays nothing, touches no page. It moves things and tells the others through `events`.
//
// world.foes   [{ id, kind, p, v, yaw, s, wind, flash, pull, sail, load, crew, leaving, stuck, t, seed, ward, tune, daze, panic, up, roof }]
//    s      'approach' above bridges | 'drop' falling Ram | 'in' coming | 'warn' glider lining up (hidden until t=0) | 'dive' | 'aim' | 'tell' about to hurt | 'fall' lost its seeds
//           'whistle' captain, with e.whistle 0..1 | 'play' piper | 'under' digger below | 'flip' digger thrown out, then on its back while y is 2
//    wind   0..1 through the warning, the blow lands at 1     flash 1..0 after a hit
//    pull   0 or 0..1 on its way into the nose                sail  hangs on dandelion seeds
//    load   'basket' | 'bomb' | 'ram' | null                  crew  has a captain on its back (brute)
//    ward   0|1 shielded once                                 tune  > 0 while music carries it
//    daze   > 0 stands and blinks      panic > 0 runs away     roof 1..0 leaf still on, e.torn > 0 while it is pulled at
//    blind  > 0 a leaf over the head   sunk  > 0 in a hole     ride  the foe it sits on, or null     gold  true: the golden one
// world.shots      acid drops and goop balls: { p, v, r, big 0..1, riders: null | [kinds] when it is the Return }
// world.passengers the ones bouncing on after a Return, see belly.js
// world.throws     what they shoot: { p, v, r, bomb, net, dirt, back, kind, by }
// world.splats     goop on the ground: { p, r, t }
// world.nose       { base, bend, tip, aim, charge, over 0..2: held past full, see hold(), fired, kick, suck, wet, dry, spray, locked: the foe under the pointer, swat: the thrown thing under it, gulps: [{ u 1..0, kind }],
//                    borrowed: 0|1 the double's goop is in the cheeks }. locked can also be a part of a boss, see boss/index.js
// world.crumbs     what the score is worth by now, also for whoever leaves early
// world.gift       null, or what the house gives somebody who fails: { id, line, taken }, see gift.js
// world.offer      in the feast after every second course: three snack ids. The clock stands until pick(id)
//
// The parts: foes.js who comes and what they do · nose.js the four verbs · blows.js hits, score, chain · belly.js the Return
//            house.js one rule more or less: the side doors and the chef's surprises, see doors.js for w.rules
//            chain.js what it is worth · mishaps.js what they do to each other · straggler.js the golden one
//            boss/ four of them, each in a file of its own · script.js acts, wind, checkpoints, goals · levels.js the program · feast.js courses without end
import { HEALTH } from '../core/config.js';
import { V, max, makeRandom } from '../core/math.js';
import { makeBelly } from './belly.js';
import { makeBoss } from './boss/index.js';
import { makeBlows } from './blows.js';
import { BONUS, freshChain, makeChain } from './chain.js';
import { makeFoes } from './foes.js';
import { makeGift } from './gift.js';
import { makeHouse } from './house.js';
import { HEAT, levelOf, MODES } from './levels.js';
import { COMBOS } from './kit.js';
import { makeLongshot } from './longshot.js';
import { makeNose } from './nose.js';
import { makeMishaps } from './mishaps.js';
import { makeScript } from './script.js';
import { makeStraggler } from './straggler.js';
export { makePilot } from './pilot.js';

const stats = () => ({ eaten: 0, splat: 0, hits: 0, inARow: 0, topTime: 0, mishaps: 0, golden: 0, bonus: Object.fromEntries(Object.keys(BONUS).map((id) => [id, 0])), sniped: 0, intercepts: 0, returned: 0, bestReturn: 0, bestChain: 0, swatted: 0, nets: 0, borrowed: 0, sneezed: 0, stripped: 0, flipped: 0, critic: 0, heavies: 0, filled: 0, dried: 0, hitsInTune: 0, bossShots: 0, feat: 0, peak: 0, slips: 0, hellos: 0, smashes: 0, partsGone: 0, time: 0, verbs: { acid: 0, goop: 0, vacuum: 0, longshot: 0, return: 0, bomb: 0 } });

/** `from` is an act number, or the `saved` of an earlier world to keep its score too. `defeats` and `gift`: see gift.js. */
export function makeWorld({ seed = 1, level = 'rim', kit = [], mode = 'proper', endless = false, from = 0, defeats = 0, gift = null, acts = levelOf(level).acts } = {}) {
  const rules = MODES[mode] ?? MODES.proper, start = typeof from === 'number' ? { act: from } : from;
  const w = {
    level: levelOf(level), mode: rules.id, kit: [...kit], maxHealth: mode === 'proper' ? HEALTH : rules.health, endless, checkpoint: start.act, saved: null, goals: [],
    state: 'title', events: [],
    nose: { base: V(0, 6.4), bend: V(4, 4), tip: V(8, 6), aim: V(1, 0, 0), target: V(30, 6), land: V(), locked: null, swat: null, charge: 0, over: 0, slipped: false, focus: 0, reload: 0, last: 0, fired: 1, kick: 0, suck: 0, breath: 0, thin: 1, wet: 1, dry: false, spray: false, gulps: [], cool: 0, borrowed: 0 },
  };
  w.tell = (type, more) => w.events.push({ type, ...more });
  w.has = (id) => w.kit.includes(id);
  w.combo = (id) => COMBOS.find((c) => c.id === id).of.every(w.has);
  const present = makeGift(w, gift, defeats); w.maxHealth += present.hearts;
  const rest = () => Object.assign(w, {
    t: 0, act: start.act, actT: 0, next: 0, rest: 0, health: w.maxHealth, shake: 0, stop: 0, hurt: 0, mercy: 0, calm: 0, plug: 0, gust: 0, wind: { x: 0, z: 0 }, boss: null, offer: null, gift: null, lanes: [], due: [],
    foes: [], shots: [], throws: [], splats: [], passengers: [], events: [], stats: structuredClone(start.stats ?? stats()), score: start.score ?? 0, loot: start.loot ?? 0, crumbs: 0, goals: [], returnHits: 0, sodaAct: -1, // the act that has had its Warm Soda
    belly: { list: [], max: 6, ready: false }, chain: freshChain(),
  });
  rest();
  const heat = HEAT[w.level.place], bite = rules.sly ? w.level.bite : w.level.press, g = { w, seed, rnd: makeRandom(seed), mode: { ...rules, rest: (rules.rest ?? 1) / bite, breather: rules.breather / bite, warn: rules.warn * heat.warn * present.warn / bite, speed: rules.speed * heat.speed * bite, pace: w.level.pace * (rules.haste ?? 1) }, acts, present };
  makeHouse(g); makeChain(g); makeBlows(g); makeMishaps(g); makeStraggler(g); makeBelly(g); makeNose(g); makeFoes(g); makeBoss(g); makeScript(g);
  const longshot = makeLongshot(g), n = w.nose;

  w.start = () => {
    rest(); g.reset(); w.state = 'play';
    Object.assign(n, { charge: 0, over: 0, slipped: false, focus: 0, reload: 0, cool: 0, fired: 1, kick: 0, suck: 0, wet: 1, dry: false, spray: false, gulps: [], locked: null, borrowed: 0 });
    w.tell('start'); g.open(); present.begin(); g.save();
  };

  function clocks(dt) {
    w.t += dt; w.hurt = max(0, w.hurt - dt * 2.6); w.shake = max(0, w.shake - dt * 3); w.mercy = max(0, w.mercy - dt);
    if (w.plug > 0 && (w.plug = max(0, w.plug - dt)) === 0) w.tell('unplug', { p: n.tip.clone(), blown: false });
    g.cool(dt);
  }

  /** One step. input: { x, y (-1..1 on the picture), acid, goop, suck, focus }. The camera turns the pointer into a direction. */
  w.step = (dt, input, camera, width = 1600, height = 900) => {
    if (w.stop > 0) { w.stop -= dt; return; }
    clocks(dt);
    const play = w.state === 'play'; if (play) g.script(dt);
    const pressed = input; input = g.allow(input);
    g.takeAim(input, camera, width, height);
    if (!input.goop) n.slipped = false;
    if (play && input.goop && !n.slipped) g.hold(dt); else if (n.charge > 0) g.release();
    const aiming = longshot(input, dt), clear = play && !(w.plug > 0), suck = clear && input.suck && !n.charge;
    g.spray(clear && !aiming && !!input.acid && !suck && !n.dry && !n.charge, dt, !aiming);
    if (play) g.house.step?.(dt, pressed);
    g.moveNose(dt); g.inhale(suck, dt);
    for (const e of [...w.foes]) if (!e.dead) g.live(e, dt);
    g.shots(dt); g.roll(dt); g.throws(dt);
    for (const s of w.splats) s.t += dt;
    for (const k of ['foes', 'shots', 'throws', 'passengers']) w[k] = w[k].filter((x) => !x.dead);
    const last = w.has('honey') || w.rules.dark ? 12 : 6; w.splats = w.splats.filter((s) => s.t < last);
  };
  Object.assign(w, { spawn: g.spawn, call: g.call, harm: g.harm }); return w;
}

/** Puppets are posed on twos: twelve poses a second. The camera, goop and effects stay smooth. */
export const twos = (t) => Math.floor(t * 12) / 12;
