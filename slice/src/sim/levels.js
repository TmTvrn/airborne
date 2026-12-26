// The twelve levels in the order they are played. The eight side doors are in doors.js. The rules read `acts`, screens read the rest.
//
// act   { name, menu?: { course, dish, hint }, list: [[second, what, how many, options?]] }
//   what     a kind, or 'rush' (a squad behind its captain), 'bomb' (a dragon with a bomb), 'wind', 'hush'
//   options  { a } fixed angle, -1 left .. 1 right · { spread } how wide the group stands · any field of a foe
//            { steep: true } floaters that come straight down, right under your nose: lunch, if you let them land
//            { pass: -1 | 1, lane } a Hauler that only crosses over, far back, and never delivers. Shot down it lands on whoever waits below
// level { pace } its clock · { press } how hard Gentle and Proper press, { bite } how hard Ferocious does: shorter warnings and pauses, quicker feet
//       only on Ferocious: { swap } in every so many squads six runners stay at home, { flock } so many gliders come for them, { plot } and in turn one of these or 'gust'
//                          { stout } how much a boss can take, 1 as on Proper
// goal  { id, text, test(stats, w) }: the first one is always "finish it"
import { PARCEL, RIM } from './acts/glade.js';
import { KITCHEN, PARADE } from './acts/heart.js';
import { CELLAR, ROOFS } from './acts/lantern.js';
import { actsOf } from './boss/index.js';
import { LOOM, MUSIC } from './acts/storm.js';
import { DOORS } from './doors.js';

const PROGRAM = { rim: RIM, parcel: PARCEL, roofs: ROOFS, cellar: CELLAR, music: MUSIC, loom: LOOM, parade: PARADE, kitchen: KITCHEN };

const done = (text) => ({ id: 'done', text, test: (s, w) => w.state === 'won' });
const goal = (id, text, test) => ({ id, text, test });

export const LEVELS = [
  { id: 'rim', name: 'Wipe Your Feet', place: 'glade', flock: 2, swap: 1, plot: ['piper'], bite: 0.95, pace: 1.3, line: 'Something smells wonderful in there. Nobody has invited you.', idea: 'Acid for the air, goop for the ground, vacuum for the snacks.',
    goals: [done('Get in'), goal('clean', 'Take no more than one hit', (s) => s.hits <= 1), goal('greedy', 'Eat 23 of them. They were being polite', (s) => s.eaten >= 23)] },
  { id: 'parcel', name: 'Special Delivery', place: 'glade', press: 1.18, swap: 1, plot: ['piper', 'packer', 'gust'], bite: 0.97, pace: 1.45, line: 'They are sending for something heavy. Express.', idea: 'A longshot stops the delivery before it lands.',
    goals: [done('Survive the post'), goal('postman', 'Shoot down 16 Haulers before they drop anything', (s) => s.intercepts >= 16), goal('sender', 'Knock over 32 with a single Return. Wrong address', (s) => s.bestReturn >= 32)] },
  { id: 'airship', name: 'The Good Ship Enough', place: 'glade', bite: 1.08, press: 1.18, swap: 1, flock: 2, plot: ['piper', 'gust'], boss: 'airship', line: 'Seven balloons, one village, no patience left.', idea: 'Pop what carries them, then hit what opens.',
    goals: [done('Sink the ship'), goal('pilot', 'Take no more than two hits', (s) => s.hits <= 2), goal('crew', 'Eat 42 of the crew', (s) => s.eaten >= 42)] },
  { id: 'roofs', name: 'Please Take Our Leaf', place: 'lantern', press: 1.14, swap: 1, plot: ['piper', 'packer', 'gust'], bite: 0.91, pace: 1.7, line: 'It is raining, they have decided. It is raining acid.', idea: 'The vacuum rips leaf roofs away. The Return does the rest.',
    goals: [done('Get past the umbrellas'), goal('roofer', 'Rip off 11 leaves', (s) => s.stripped >= 11), goal('bowler', 'Knock over 150 with Returns', (s) => s.returned >= 150)] },
  { id: 'cellar', name: 'Something Under the Rug', place: 'lantern', bite: 1.07, press: 1.04, swap: 2, plot: ['digger'], pace: 2.1, line: 'The floor has started to have opinions.', idea: 'Watch the mounds and the sky at the same time.',
    goals: [done('Calm the floor down'), goal('gardener', 'Flip 31 diggers out of the ground', (s) => s.flipped >= 31), goal('floorshow', 'Let them fall over each other 40 times', (s) => s.mishaps >= 40)] },
  { id: 'tower', name: 'Everyone on Top', place: 'lantern', bite: 0.93, press: 1.12, swap: 1, flock: 3, plot: [], boss: 'tower', line: 'They have been stacking since breakfast.', idea: 'It lifts a foot before it steps. That is the moment.',
    goals: [done('Unstack them'), goal('steady', 'Take no more than three hits', (s) => s.hits <= 3), goal('variety', 'Hold the chain at five times for twenty seconds', (s) => s.topTime >= 20)] },
  { id: 'music', name: 'Shut the Band Up', place: 'storm', bite: 0.85, press: 1.26, swap: 2, flock: 1, plot: ['digger'], pace: 1.76, wind: true, line: 'It is catchy. That is the problem.', idea: 'Stop the music far away, and lean into the wind.',
    goals: [done('Get some quiet'), goal('critic', 'Longshot 18 pipers', (s) => s.critic >= 18), goal('eared', 'Take no more than three hits while a piper is playing', (s) => s.hitsInTune <= 3)] },
  { id: 'loom', name: 'A Stitch in Time', place: 'storm', bite: 1, press: 1.17, swap: 3, plot: ['piper'], pace: 2.05, wind: true, line: 'They have knitted you something. It is not a present.', idea: 'Swat the net. If it gets you, a full goop blows it out.',
    goals: [done('Get out of the wool'), goal('moth', 'Swat 13 nets out of the air', (s) => s.nets >= 13), goal('sneeze', 'Blow out 2 nets with goop. Bless you', (s) => s.sneezed >= 2)] },
  { id: 'kite', name: 'The Long Argument', place: 'storm', bite: 0.94, press: 1.34, swap: 1, flock: 2, plot: ['piper', 'digger'], boss: 'kite', wind: true, line: 'Seven crews, one dragon, no agreement.', idea: 'A knot glows before its part attacks. Cut it.',
    goals: [done('End the argument'), goal('calm', 'Take no more than two hits', (s) => s.hits <= 2), goal('sniper', 'Hit it with 36 longshots', (s) => s.bossShots >= 36)] },
  { id: 'parade', name: 'Nobody Told the Brutes', place: 'heart', bite: 1.3, press: 1.31, swap: 1, plot: ['digger'], pace: 1.72, line: 'A parade in your honour. It is not in your honour.', idea: 'The big ones protect each other. Break the order.',
    goals: [done('Rain on it'), goal('peckish', 'Eat 66 on the way. Marching makes hungry', (s) => s.eaten >= 66), goal('marshal', 'Hit 22 with a single Return', (s) => s.bestReturn >= 22)] },
  { id: 'kitchen', name: 'The Last Clean Plate', place: 'heart', press: 1.27, swap: 2, plot: ['piper'], bite: 1, pace: 1.75, line: 'Seven courses. You are not on the guest list. You are on the menu.', idea: 'Read the menu card, then use everything.',
    goals: [done('Finish everything'), goal('manners', 'Take no more than five hits', (s) => s.hits <= 5), goal('full', 'Fill the belly to the top 6 times', (s) => s.filled >= 6)] },
  { id: 'double', name: 'You, But Better', place: 'heart', press: 1.5, swap: 1, flock: 2, plot: ['piper', 'digger'], bite: 0.8, stout: 0.88, boss: 'double', line: 'They have built a you that knocks first.', idea: 'Swallow its goop and send it back.',
    goals: [done('Meet yourself'), goal('mirror', 'Take no more than three hits', (s) => s.hits <= 3), goal('polite', 'Eat 38 of the crew', (s) => s.eaten >= 38)] },
].map((l, i) => ({ boss: null, wind: false, pace: 1, press: 1, bite: 1, swap: 0, flock: 1, plot: ['packer'], stout: 1, acts: PROGRAM[l.id] ?? actsOf(l.boss), ...l, n: i + 1 }));
/** A level or a side door. */
export const levelOf = (id) => LEVELS.find((l) => l.id === id) ?? DOORS.find((l) => l.id === id) ?? LEVELS[0];

/** The further in, the less patient they are. Multiplied with the difficulty. A level's own `pace` is how fast its clock runs, its `press` how much harder than the others it has to try: warnings and pauses that much shorter, feet that much faster. `bite` takes its place on Ferocious, and `swap` is every how many squads a `flock` of so many gliders comes from the other side instead of six of them, and with it, in turns, somebody from the `plot`, or a gust. `stout` is how much a boss can take there. */
export const HEAT = { glade: { warn: 1, speed: 1 }, lantern: { warn: 0.9, speed: 1.15 }, storm: { warn: 0.8, speed: 1.25 }, heart: { warn: 1.05, speed: 1.2 } };

/** Difficulty changes time and character, never the rules. `sly`: they feint, shoot twice and mix their teams, see twist() in script.js. `haste` is the clock of the acts, `rest` the pause between two blows of one of them. `heal`: one heart back after every so many acts. `swift`: how much faster whatever they throw flies. `breather`: seconds after a hit in which no other blow may land. `warn` stretches every warning, `crowd` every squad. */
export const MODES = {
  gentle: { id: 'gentle', name: 'Gentle', health: 8, heal: 1, breather: 3.4, warn: 1.35, speed: 0.86, crowd: 0.8 },
  proper: { id: 'proper', name: 'Proper', health: 6, heal: 1, breather: 2.9, warn: 1, speed: 1, crowd: 1 },
  ferocious: { id: 'ferocious', name: 'Ferocious', health: 5, heal: 2, breather: 8, warn: 1.7, speed: 1.15, crowd: 1, sly: true, haste: 1.3, rest: 0.15, swift: 1.3 },
};
