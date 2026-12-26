// Eight side doors, two in every place. Each one takes the game you know and changes a rule, not a number. They are no part of the way to the end.
//
// A door has the shape of a level (see levels.js) and more:
//   door: true · after: id of the level that opens it · rule: one short sentence for the map and the card · twist: which file in twists/ it runs on
// makeWorld({ level: 'boing' }) plays one like any level. `n` is the number of the level it belongs to.
//
// w.rules, always there, also on ordinary evenings and in the feast, where a chef's surprise switches it between two courses (event 'rules'):
//   id        null on an ordinary evening, or the twist        name, line   its title and its rule in one sentence
//   verbs     { acid, goop, vacuum, longshot }: false when that button has nothing to do. A twist may still use it in its own way:
//   how       { verb: what it does tonight }, only for verbs that are different
//   meter     null, or the one number that matters: { name, value, max }. A bar or a row of dots
//   size      0..5 All You Can Eat: how big you are                           dark     0..1 Lights Out: with foe.lit 0..1
//   ball      null, or the ball of Boing                                      snow     the balls of Snowball, with foe.ball
//   blast     null, or the running chain of Pass It On, with foe.fuse         tennis   null, or the score of Match Point
//   sneeze    0..1.16 how much it tickles                                     cake     null, or the one who must not be hit, with foe.cake
//   What the fields hold is written at the top of the twist. (byKind, sips, reach and throat are for the rules alone.)
// Whoever draws nothing of all this still shows a complete game: everybody on stage is an ordinary foe, the ball of Boing also is a shot,
// the ball in Match Point a throw, hearts are hearts, and acts are acts.
// w.stats.feat counts what a door is about, w.stats.peak is the best single one, slips counts what should not have happened (the cake touched, a size lost), hellos belong to the cake, smashes to Match Point.
import { ACTS as APPETITE } from './twists/appetite.js';
import { ACTS as BLESS } from './twists/bless.js';
import { ACTS as BOING } from './twists/boing.js';
import { ACTS as CAKE } from './twists/cake.js';
import { ACTS as DARK } from './twists/dark.js';
import { ACTS as FUSE } from './twists/fuse.js';
import { ACTS as SNOW } from './twists/snow.js';
import { PHASES as TENNIS } from './twists/tennis.js';

const done = (text) => ({ id: 'done', text, test: (s, w) => w.state === 'won' });
const goal = (id, text, test) => ({ id, text, test });

export const DOORS = [
  { id: 'buffet', twist: 'appetite', after: 'parcel', n: 2, name: 'All You Can Eat', place: 'glade', press: 1.45, acts: APPETITE, line: 'They have locked everything away. Except themselves.', rule: 'Only the vacuum works. Eat, grow, eat something bigger.', idea: 'Small ones first. A brute is a main course.',
    goals: [done('Leave nothing over'), goal('steady', 'Shrink no more than twice', (s) => s.slips <= 2), goal('mouthful', 'Have seven big ones in the throat at once', (s) => s.peak >= 7)] },
  { id: 'boing', twist: 'boing', after: 'airship', n: 3, name: 'Boing', place: 'glade', acts: BOING, line: 'One of yours has not burst. It seems to enjoy that.', rule: 'One enormous ball hops wherever you point. It must not shrink away.', idea: 'Press goop in the moment it lands.',
    goals: [done('Keep it bouncing'), goal('drummer', 'Hit the beat 70 times', (s) => s.feat >= 70), goal('pancake', 'Flatten 15 with one bounce', (s) => s.peak >= 15)] },
  { id: 'lights', twist: 'dark', pace: 1.3, after: 'roofs', n: 4, name: 'Lights Out', place: 'lantern', press: 1.34, acts: DARK, line: 'They have blown out the lanterns. All of them. They are giggling.', rule: 'Only goop glows, and you can only aim at what you see.', idea: 'Throw light first. Then see who it was.',
    goals: [done('Find the way out'), goal('caught', 'Catch 18 of them in one flash of light', (s) => s.peak >= 18), goal('unseen', 'Take no more than two hits', (s) => s.hits <= 2)] },
  { id: 'snowball', twist: 'snow', after: 'cellar', n: 5, name: 'Snowball', place: 'lantern', press: 0.92, acts: SNOW, line: 'One of them has tripped. The others were right behind him.', rule: 'A ball of runners rolls and grows. Stop it, or steer it.', idea: 'A big one rolls over brutes too. Goop decides where it goes.',
    goals: [done('Stop the rolling'), goal('avalanche', 'Let one grow to 22. You know better', (s) => s.peak >= 22), goal('skittles', 'Have it flatten 4 big ones', (s) => s.feat >= 4)] },
  { id: 'fuse', twist: 'fuse', after: 'music', n: 7, name: 'Pass It On', place: 'storm', press: 1.5, acts: FUSE, line: 'Everybody has brought a bomb. It said so on the invitation.', rule: 'Goop herds them, one drop of acid lights one, and it spreads. Three matches.', idea: 'Herd first, light later. Never next to your nose.',
    goals: [done('Use up all the bombs'), goal('domino', 'Set off 37 with one match', (s) => s.peak >= 37), goal('eyebrows', 'Take no more than one hit. Keep your eyebrows', (s) => s.hits <= 1)] },
  { id: 'tennis', twist: 'tennis', after: 'loom', n: 8, name: 'Match Point', place: 'storm', press: 1.25, boss: 'double', match: 'tennis', acts: TENNIS.map(({ name, list }) => ({ name, list })), line: 'The wooden you has found a net. And a headband.', rule: 'Breathe the ball in, send it back where it is not.', idea: 'Left, right, left. It has to run all the way.',
    goals: [done('Win three sets'), goal('love', 'Drop nothing at all', (s) => s.hits === 0), goal('smash', 'Never need more than 5 shots for a point', (s) => s.peak <= 5)] },
  { id: 'bless', twist: 'bless', after: 'parade', n: 10, name: 'Bless You', place: 'heart', acts: BLESS, line: 'Somebody has dropped the pepper mill. It was not an accident.', rule: 'Hold to breathe in, let go to sneeze. Too late, and it goes off by itself.', idea: 'The best sneeze is the one you nearly could not hold.',
    goals: [done('Clear the kitchen, and the nose'), goal('ripe', 'Sneeze 24 times in the very last moment', (s) => s.feat >= 24), goal('gesundheit', 'Blow away 32 at once', (s) => s.peak >= 32)] },
  { id: 'cake', twist: 'cake', after: 'kitchen', n: 11, name: 'Mind the Smallest One', place: 'heart', acts: CAKE, line: 'It is his birthday. Nobody has told him about the war.', rule: 'All four verbs work. None of them may touch the one with the cake.', idea: 'Next to him nobody fights. That goes for you too.',
    goals: [done('Let him pass'), goal('spotless', 'Never touch him', (s) => s.slips === 0), goal('hello', 'Let 19 of them say hello', (s) => s.hellos >= 19)] },
].map((l) => ({ boss: null, wind: false, pace: 1, press: 1, bite: 1, swap: 0, flock: 1, plot: ['packer'], stout: 1, door: true, ...l }));
