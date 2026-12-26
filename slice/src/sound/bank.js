// Every sound of the game as a recipe. Baked once, in small bites, and used again and again.
//
// bus    'warn' cuts through and lowers the rest · 'fx' · 'ui'
// loud   how loud it ends up, measured the way ears do it (see loudness in tools.js). Warnings stand above everything else.
// takes  how many different versions, so the tenth splat does not sound like the first
// every  seconds before the same sound may start again
import { SCENES } from '../scenes/program.js';
import { phrase, secondsOf } from './phrases.js';
import { hertz, notebook as strip, settle } from './tools.js';
import { VOICES, lengthOf, speak } from './voices.js';

export const RATE = 32000;
const N = hertz, note = (s, at, midi, len, gain, bright = 0.6) => s.pluck(at, N(midi), len, gain, bright);
/** A few notes from the band, for the moments that deserve a tune. */
const brass = (s, at, midi, len, gain) => { const f = N(midi); s.tone(at, len, [f * 0.96, f, f, f], gain, { edge: 0.45, rise: 0.02, hold: 0.45, fall: 1.6 }); s.tone(at, len, [f * 2, f * 2.005], gain * 0.3, { edge: 0.3, rise: 0.03, fall: 2 }); return s; };
const drum = (s, at, gain = 1) => s.tone(at, 0.3, [150, 70, 56], 0.9 * gain).air(at, 0.03, 900, 0.4 * gain);
const make = (len, build) => (take) => { const s = strip(len, RATE, 11 + take * 7); build(s, 1 + (take % 3 - 1) * 0.07, take); return s; };

const FX = {
  // --- The four verbs ---
  spritz: { loud: .035, every: .05, takes: 3, make: make(.07, (s, k) => s.air(0, .06, [3600 * k, 1900], .5, { q: 1.4 }).tone(0, .05, [900 * k, 340], .3)) },
  lob: { loud: .15, takes: 2, make: make(.4, (s, k) => s.tone(0, .3, [90 * k, 330 * k, 120], .8, { fall: 1.6, wob: .05, wobble: 31 }).air(.02, .26, [700, 1900, 500], .5, { q: 1.6 }).tone(.1, .2, [420 * k, 900, 1200], .16)) },
  splash: { loud: .16, every: .05, takes: 3, make: make(.55, (s, k) => { s.air(0, .2, [2600, 700], .9).tone(0, .2, [190 * k, 60], .9); for (let i = 0; i < 6; i++) s.tone(.06 + s.rnd(.3), .06, [300 + s.rnd(500), 900 + s.rnd(500)], .25, { rise: .01 }); }) },
  splat: { loud: .24, takes: 2, make: make(.95, (s, k) => { s.tone(0, .4, [170 * k, 52, 40], 1).air(0, .32, [3400, 500], 1).air(.05, .7, [900, 300], .5, { rise: .06 }); for (let i = 0; i < 14; i++) s.tone(.08 + s.rnd(.6), .08, [240 + s.rnd(400), 760 + s.rnd(700)], .24, { rise: .012 }); }) },
  drip: { loud: .03, every: .11, takes: 3, make: make(.08, (s, k) => s.tone(0, .07, [420 * k, 1300 * k], .5, { rise: .01 })) },
  dry: { loud: .13, make: make(.5, (s) => { for (const [at, f] of [[0, 300], [.13, 250], [.27, 190]]) s.tone(at, .1, [f, f * .7], .5, { edge: .5, fall: 1.2 }).air(at, .11, [1500, 500], .4); }) },
  ready: { loud: .1, make: make(.3, (s) => s.knock(0, 1320, .5, .28, [1, 2.01]).knock(.06, 1760, .5, .24, [1, 2.01])) },
  full: { loud: .12, make: make(.34, (s) => s.tone(0, .12, [240, 420], .7, { edge: .2 }).tone(.1, .22, [420, 400, 440], .5, { edge: .3, wob: .06, wobble: 24 })) },
  snipe: { loud: .24, every: .1, make: make(.7, (s) => s.air(0, .1, [9000, 2400], 1).tone(0, .16, [2600, 260], .6).tone(.006, .36, [210, 46], 1).air(.05, .5, [1800, 420], .4).echo(.11, .25)) },
  gulp: { loud: .15, takes: 3, make: make(.24, (s, k) => s.tone(0, .1, [420 * k, 170 * k], .8, { rise: .008, fall: 1.2 }).tone(.085, .13, [150 * k, 520 * k], .9, { rise: .012, fall: 1.4 }).air(.08, .08, [500, 1500], .3)) },
  sip: { loud: .1, every: .08, make: make(.2, (s) => s.air(0, .18, [900, 3600], .7, { q: 3, rise: .03 }).tone(.12, .07, [500, 1100], .4)) },
  // --- What happens to them ---
  tick: { loud: .055, every: .05, takes: 3, make: make(.06, (s, k) => s.knock(0, 640 * k, .6, .05).air(0, .03, 3200, .4)) },
  pop: { loud: .1, every: .035, takes: 4, make: make(.2, (s, k) => s.tone(0, .1, [420 * k, 90], .8).air(0, .06, [4200, 1600], .6).tone(.04, .08, [600 * k, 1100 * k], .2)) },
  thump: { loud: .19, every: .06, takes: 3, make: make(.5, (s, k) => s.tone(0, .4, [160 * k, 50, 42], 1).air(0, .16, [2400, 500], .7).knock(.02, 230 * k, .4, .14)) },
  snip: { loud: .11, every: .05, takes: 2, make: make(.36, (s, k) => s.air(0, .025, 7000, .9).air(.045, .03, 5600, .9).tone(.07, .28, [1500 * k, 500], .2, { fall: 1.2 })) },
  swat: { loud: .14, every: .05, takes: 2, make: make(.22, (s, k) => s.knock(0, 420 * k, .8, .14).air(0, .1, [3800, 900], .8).tone(0, .12, [600, 180], .5)) },
  shed: { loud: .05, every: .13, takes: 2, make: make(.16, (s, k) => s.air(0, .13, [2100 * k, 3400], .6, { rise: .02, q: 1.6 }).tone(.02, .06, [700, 480], .2)) },
  boom: { loud: .3, every: .08, takes: 2, make: make(1.3, (s, k) => s.air(0, .2, [6000, 900], 1).tone(0, .6, [180 * k, 44, 34], 1.2).air(.02, .7, [900, 160], .9).air(.1, 1.1, 1400, .3, { grain: .02 })) },
  land: { loud: .22, every: .1, make: make(.7, (s) => s.tone(0, .5, [130, 42, 36], 1).air(0, .3, [900, 260], .8).air(.05, .5, 1900, .2, { grain: .04 }).knock(.02, 170, .4, .2)) },
  step: { loud: .1, every: .11, takes: 4, make: make(.24, (s, k) => s.tone(0, .2, [105 * k, 48], .9).air(0, .07, [700, 300], .5).air(.03, .1, 2600, .12, { grain: .08 })) },
  scurry: { loud: .025, every: .09, takes: 4, make: make(.05, (s, k) => s.knock(0, 900 * k, .4, .03, [1, 1.7]).air(0, .03, 2200 * k, .3)) },
  toss: { loud: .13, every: .06, takes: 2, make: make(.3, (s, k) => s.tone(0, .16, [240 * k, 90], .7).air(0, .26, [600, 2200, 900], .7, { rise: .02 })) },
  drop: { loud: .15, every: .1, make: make(.7, (s) => s.knock(0, 300, .6, .1).tone(.06, .6, [1300, 420], .32, { fall: .8, rise: .03 })) },
  strip: { loud: .2, make: make(.75, (s) => s.air(0, .3, [900, 5200], .9, { rise: .08, grain: .35 }).tone(.24, .16, [260, 760], .7).tone(.3, .36, [700, 1500], .2, { rise: .05 }).knock(.32, 520, .4, .12)) },
  digup: { loud: .18, every: .1, make: make(.45, (s) => s.tone(0, .16, [110, 420], .9).air(.02, .3, [1800, 700], .6, { grain: .12 }).knock(.16, 980, .3, .14)) },
  digdown: { loud: .09, every: .1, make: make(.45, (s) => s.tone(0, .2, [380, 90], .6).air(.03, .4, [1500, 400], .6, { grain: .1 })) },
  flip: { loud: .22, make: make(.8, (s) => s.tone(0, .12, [90, 520], 1).air(0, .2, [2600, 700], .7).tone(.1, .6, [340, 1100, 420], .4, { wob: .05, wobble: 13, fall: 1 }).air(.1, .5, 1700, .3, { grain: .05 })) },
  wardOn: { loud: .05, every: .15, make: make(.4, (s) => s.knock(0, 1480, .4, .4, [1, 1.5]).knock(.05, 1976, .3, .34, [1, 1.5])) },
  wardOff: { loud: .12, every: .08, make: make(.4, (s) => s.knock(0, 1180, .6, .3, [1, 1.43, 2.3]).air(0, .12, [6200, 2600], .5).knock(.05, 740, .3, .2)) },
  whistle: { loud: .2, make: make(.62, (s) => { for (const at of [0, .16]) s.tone(at, .13, [2350, 2480, 2400], .5, { wob: .035, wobble: 34, hold: .7, fall: 1 }).air(at, .13, 2400, .3, { q: 5, hold: .7 }); s.tone(.32, .28, [2380, 2700, 2300], .6, { wob: .04, wobble: 34, hold: .7, fall: 1 }); }) },
  charge: { loud: .2, make: make(.9, (s) => { for (let i = 0; i < 7; i++) speak(s, VOICES.runner, [[0, .5, 'ae', [420 + i * 45, 640 + i * 40, 520], .4]], .02 * i + s.rnd(.12)); }) },
  silence: { loud: .19, make: make(.9, (s) => { s.tone(0, .34, [494, 520, 180], .6, { edge: .3, fall: 1 }).tone(.36, .16, [300, 210], .4, { edge: .4 }); s.air(0, .2, [3000, 700], .3); s.knock(.55, 220, .5, .16).knock(.68, 180, .4, .16); }) },
  // --- What happens to you ---
  ouch: { loud: .3, every: .2, make: make(.8, (s) => s.tone(0, .3, [230, 60], 1).air(0, .2, [2600, 500], .8).voice(.04, .55, 'aou', [190, 230, 88], 1.6, { head: .78, rough: .5, breath: .12 })) },
  plug: { loud: .26, make: make(.8, (s) => s.air(0, .16, [4200, 900], .8).tone(.03, .2, [320, 110], .8).voice(.16, .5, 'nun', [170, 210, 150], 1.3, { head: .72, rough: .1 })) },
  unplug: { loud: .15, make: make(.4, (s) => s.tone(0, .12, [180, 700], .9).air(.06, .28, [900, 2600, 800], .6, { rise: .02 })) },
  sneeze: { loud: .3, make: make(1.2, (s) => s.voice(0, .34, 'ea', [180, 330], 1, { head: .8, breath: .5, rise: .1, fall: .5 }).air(.36, .5, [5200, 900], 1.2).tone(.36, .4, [420, 60], 1).voice(.36, .32, 'iu', [420, 150], 1.4, { head: .85, rough: .5, breath: .5 }).echo(.13, .2)) },
  // The one everybody has been waiting for. Three breaths in, the longest pause of the game, and then the whole cast lands somewhere.
  // Timed to the last story card: in from 0.5, out at 1.8, somebody comes down every tenth of a second from 3.1 on.
  finale: { loud: .42, every: .5, make: make(5.6, (s) => {
    for (const [at, len, f] of [[.35, .28, 150], [.75, .34, 190], [1.2, .46, 250]]) s.voice(at, len, 'ea', [f, f * 1.45], .7, { head: .72, breath: .7, rise: .12, fall: .4 }).air(at, len, [500, 1700], .25, { rise: .15, fall: .5 });
    s.air(1.8, 1.1, [6500, 800], 1.5).air(1.8, .7, [1300, 240], 1).tone(1.8, .8, [460, 44], 1.4).voice(1.8, .55, 'aiu', [470, 230, 120], 1.9, { head: .74, rough: .6, breath: .5 });
    [50, 57, 62, 66, 69].forEach((n) => brass(s, 1.84, n, .7, .16)); drum(s, 1.8, 1.4);
    [0, 1, 2, 3, 4, 5, 6, 7].forEach((i) => { const f = [880, 780, 340, 170, 640, 520, 620, 260][i], at = 2.1 + i * .1; s.voice(at, .8, 'iau', [f * .8, f * 1.5, f * .6], .2, { head: f < 400 ? 1 : 1.45, trill: 9 + i, beat: .5 }); s.knock(at + 1.02, 160 + i * 47, .55, .2, [1, 1.7]).air(at + 1.02, .07, 1200, .3); });
    s.voice(4.75, .3, 'nu', [170, 128], .4, { head: .75, breath: .3 }); // and a very small one, for manners
  }) },
  spill: { loud: .18, make: make(.7, (s) => { for (let i = 0; i < 6; i++) s.tone(i * .08, .12, [260 + i * 40, 620 - i * 30], .5, { rise: .015 }); s.air(0, .5, [1800, 500], .4); }) },
  burp: { loud: .27, make: make(1.0, (s) => s.voice(0, .85, 'ouao', [92, 120, 74, 58], 1.6, { head: .7, rough: .95, breath: .2, fall: 1 }).tone(0, .6, [70, 46], .5)) },
  heal: { loud: .13, make: make(.8, (s) => { [62, 66, 69, 74].forEach((n, i) => note(s, i * .07, n + 12, .6, .5)); }) },
  // --- The belly and the Return ---
  feast: { loud: .19, make: make(1.1, (s) => { [57, 62, 65, 69].forEach((n, i) => note(s, i * .075, n + 12, .7, .6)); s.voice(.3, .6, 'non', [112, 150, 104], .9, { head: .74, rough: .15, trill: 7, beat: .3 }); }) },
  hush: { loud: .12, make: make(1.3, (s) => s.air(0, 1.2, [300, 900, 4200], .7, { rise: .7, hold: .9, q: 1.6 }).tone(0, 1.2, [220, 330, 990], .16, { rise: .6, hold: .9, wob: .02 })) },
  heave: { loud: .3, make: make(.7, (s) => s.voice(0, .5, 'uoa', [84, 130, 210], 1.6, { head: .72, rough: .6, breath: .2, rise: .04 }).tone(.02, .4, [60, 300, 90], .9).air(.05, .5, [500, 2600], .7)) },
  burst: { loud: .36, every: .3, make: make(2.2, (s) => { s.tone(0, .9, [200, 50, 34], 1.2).air(0, .4, [7000, 700], 1.1).air(.04, 1.2, [1300, 260], .7); [50, 57, 62, 66, 69, 74].forEach((n) => brass(s, .05, n, 1.2, .2)); drum(s, .05); for (let i = 0; i < 22; i++) s.tone(.1 + s.rnd(1), .09, [260 + s.rnd(500), 800 + s.rnd(900)], .2, { rise: .012 }); s.echo(.17, .3); }) },
  boing: { loud: .13, every: .045, takes: 3, make: make(.34, (s, k) => s.tone(0, .3, [190 * k, 520 * k, 380 * k], .8, { wob: .09, wobble: 19, fall: 1.6, edge: .15 }).air(0, .04, 1800, .4)) },
  bowl: { loud: .16, every: .05, takes: 3, make: make(.3, (s, k) => s.knock(0, 520 * k, .9, .2, [1, 1.83, 2.9]).knock(.03, 690 * k, .5, .16, [1, 1.83]).tone(0, .1, [240, 90], .7)) },
  link: { loud: .05, every: .04, make: make(.3, (s) => s.pluck(0, N(74), .28, .7, .7)) },
  // A string that burns, and a ball as big as a house that is glad to be here.
  fizz: { loud: .07, every: .09, takes: 3, make: make(.8, (s, k) => { s.air(0, .06, [2400, 6200], .6, { q: 2 }).air(.05, .7, [6800 * k, 8200], .3, { hold: .8 }); for (let i = 0; i < 12; i++) s.air(.08 + s.rnd(.65), .02, 4000 + s.rnd(3500), .5); }) },
  bounce: { loud: .15, every: .15, takes: 2, make: make(.7, (s, k) => s.tone(0, .16, [84 * k, 52], .9).tone(.03, .55, [120 * k, 310, 190], .6, { wob: .12, wobble: 17, fall: 1.5 }).air(0, .12, [900, 300], .5)) },
  // The ball is a brass band: it says oom where it lands and pah on the way up. Key of the clearing, a rate moves them to the next chord.
  oom: { loud: .32, every: .1, make: make(.55, (s) => { brass(s, 0, 38, .34, .8); drum(s, 0, .7); }) },
  pah: { loud: .17, every: .1, make: make(.4, (s) => { [57, 62, 65].forEach((n) => brass(s, 0, n, .16, .3)); s.air(0, .04, 5200, .3); }) },
  // Near miss: a little wind past the ear, and then, against all odds, a bell.
  save: { loud: .09, every: .12, takes: 2, make: make(.6, (s, k) => { s.air(0, .16, [5200 * k, 1400], .5, { q: 1.8, rise: .03 }); note(s, .08, 83, .4, .5, .9); note(s, .14, 90, .4, .4, .9); }) },
  glint: { loud: .035, every: .1, takes: 3, make: make(.5, (s, k) => { for (let i = 0; i < 3; i++) s.knock(i * .06, N(93 + [0, 4, 7][(i + Math.round(k * 9)) % 3]) * k, .35, .3, [1, 2.76], 6); }) },
  jackpot: { loud: .13, every: .4, make: make(1.1, (s) => { [81, 85, 88, 93, 97, 100].forEach((n, i) => { s.knock(.05 * i, N(n), .6, .45, [1, 2.76, 5.4], 5); note(s, .05 * i, n - 12, .4, .3, .8); }); for (let i = 0; i < 14; i++) s.knock(.3 + s.rnd(.6), 3200 + s.rnd(2600), .12, .16, [1, 2.4], 9); }) },
  wilt: { loud: .06, every: .3, make: make(.6, (s) => s.tone(0, .5, [560, 470, 250], .4, { fall: 1.8, wob: .04, wobble: 9 }).tone(0, .5, [840, 700, 380], .12, { fall: 1.8 })) },
  flourish: { loud: .14, every: .5, make: make(.7, (s) => { [74, 78, 81, 86].forEach((n, i) => note(s, i * .05, n, .5, .5, .8)); s.air(.15, .3, 7000, .2, { rise: .05 }); }) },
  // --- The room ---
  gasp: { loud: .1, every: 1, make: make(.9, (s) => { for (let i = 0; i < 12; i++) s.voice(s.rnd(.12), .35 + s.rnd(.25), 'ao', [330 + s.rnd(260), 460 + s.rnd(300)], .4, { head: 1.4, breath: 1.4, rise: .09, fall: .8 }); }) },
  jeer: { loud: .13, every: 1.2, takes: 2, make: make(1.6, (s, k) => { for (let i = 0; i < 14; i++) { const f = (260 + s.rnd(240)) * k; s.voice(s.rnd(.3), .3 + s.rnd(.6), i % 3 ? 'ae' : 'ui', [f, f * 1.25, f * .8], .4, { head: 1.4, rough: .2, trill: 6 + s.rnd(3), beat: i % 2 ? .8 : 0 }); } }) },
  boo: { loud: .12, every: 1.5, make: make(1.7, (s) => { for (let i = 0; i < 14; i++) { const f = 190 + s.rnd(170); s.voice(s.rnd(.25), .9 + s.rnd(.5), 'u', [f, f * 1.05, f * .72], .4, { head: 1.35, rise: .1 }); } }) },
  cheer: { loud: .15, every: 1.5, make: make(2.0, (s) => { for (let i = 0; i < 16; i++) { const f = 340 + s.rnd(320); s.voice(s.rnd(.3), .6 + s.rnd(.9), i % 2 ? 'ea' : 'ia', [f * .8, f * 1.3, f], .4, { head: 1.45, rough: .15, rise: .05 }); } for (let i = 0; i < 26; i++) s.air(s.rnd(1.7), .025, 1500 + s.rnd(1500), .35); }) },
  oooh: { loud: .12, every: 1.5, make: make(1.5, (s) => { for (let i = 0; i < 14; i++) { const f = 270 + s.rnd(200); s.voice(s.rnd(.15), 1 + s.rnd(.3), 'uo', [f, f * 1.5, f * 1.1], .4, { head: 1.35, rise: .16 }); } }) },
  // --- Bosses ---
  crack: { loud: .26, every: .08, takes: 2, make: make(1.0, (s, k) => { s.air(0, .09, [7000, 2600], 1).knock(0, 240 * k, 1, .3, [1, 1.7, 3.1]).tone(0, .4, [150, 48], .8); for (let i = 0; i < 9; i++) s.knock(.1 + s.rnd(.6), 340 + s.rnd(700), .3, .08); }) },
  bossIn: { loud: .26, make: make(3.4, (s) => { drum(s, 0); drum(s, .34, .7); drum(s, .68); [[0, 36, .5], [.68, 36, .5], [1.02, 39, .3], [1.36, 43, .6], [2.04, 42, 1.2]].forEach(([at, n, len]) => { brass(s, at, n, len, .5); brass(s, at, n + 12, len, .3); }); drum(s, 1.36); drum(s, 2.04); s.voice(2.1, .9, 'oaou', [70, 96, 60], .8, { head: .6, rough: .8 }); }) },
  phase: { loud: .25, make: make(1.7, (s) => { s.knock(0, 200, .8, .4, [1, 1.6, 2.9]).air(0, .3, [3000, 600], .7); [[.12, 48], [.3, 51], [.48, 54], [.66, 57]].forEach(([at, n]) => brass(s, at, n, .3, .4)); brass(s, .86, 60, .7, .4); brass(s, .86, 54, .7, .4); drum(s, .86); }) },
  rip: { loud: .2, every: .1, make: make(.8, (s) => s.air(0, .6, [1400, 5200, 2400], .9, { rise: .02, grain: .3 }).tone(0, .3, [300, 900], .3)) },
  bigfall: { loud: .33, every: .2, make: make(2.0, (s) => { s.tone(0, 1, [110, 40, 32], 1.2).air(0, .8, [1400, 200], 1); for (let i = 0; i < 16; i++) s.knock(.05 + s.rnd(1.4), 200 + s.rnd(700), .4, .12); s.echo(.19, .25); }) },
  party: { loud: .16, make: make(1.6, (s) => { s.tone(0, .5, [330, 420, 360], .5, { edge: .8, hold: .6 }).tone(.45, .7, [360, 440, 300], .5, { edge: .8, hold: .5 }); for (let i = 0; i < 12; i++) s.air(.05 + s.rnd(1), .03, 5200, .6); }) },
  // --- Places in the program ---
  checkpoint: { loud: .12, make: make(.9, (s) => { [[0, 69], [.12, 74], [.24, 77]].forEach(([at, n]) => note(s, at, n, .7, .5)); s.knock(.24, 520, .2, .12); }) },
  // Something understood: the wrong step of the tune, and this time it finds the right one.
  learned: { loud: .1, every: .5, make: make(.9, (s) => { [[0, 80], [.13, 81], [.3, 88]].forEach(([at, n], i) => { s.knock(at, N(n), .5, .55, [1, 4.01], 4.5); if (i) note(s, at, n - 12, .5, .3, .7); }); }) },
  goal: { loud: .16, make: make(1.2, (s) => { [[0, 74], [.09, 78], [.18, 81], [.27, 86]].forEach(([at, n]) => { note(s, at, n, .8, .5, .8); s.knock(at, N(n + 12), .12, .5, [1, 2]); }); }) },
  gustIn: { loud: .17, every: 1, bus: 'warn', make: make(1.3, (s) => s.air(0, 1.25, [260, 500, 1500], .9, { rise: .7, hold: .8, q: 2.6 }).air(0, 1.25, [900, 2600], .25, { rise: .9, hold: .9, q: 4 })) },
  won: { loud: .22, make: make(3.6, (s) => { [[0, 62], [.18, 65], [.36, 69], [.54, 68], [.63, 69], [.9, 74]].forEach(([at, n], i) => { note(s, at, n + 12, .9, .5); brass(s, at, n, i === 5 ? 1.5 : .2, .32); }); brass(s, .9, 66, 1.5, .3); brass(s, .9, 57, 1.5, .3); brass(s, .9, 38, 1.4, .5); drum(s, 0); drum(s, .36); drum(s, .9); note(s, 2.3, 74, .8, .6); note(s, 2.46, 50, 1, .8); drum(s, 2.46, .7); }) },
  lost: { loud: .2, make: make(3.0, (s) => { [[0, 62, .3], [.34, 61, .3], [.68, 60, .3], [1.02, 59, 1.5]].forEach(([at, n, len], i) => { s.tone(at, len, [N(n), N(n), N(n - (i === 3 ? 2 : .4))], .5, { edge: .5, hold: .5, wob: i === 3 ? .025 : .008, wobble: 5.5 }); brass(s, at, n - 24, len, .3); }); drum(s, 2.4, .8); }) },
  act: { loud: .09, make: make(.8, (s) => { drum(s, 0, .7); note(s, 0, 50, .7, .6); note(s, .14, 57, .6, .5); }) },
  // --- Screens: paper, wood and strings ---
  move: { loud: .035, every: .03, bus: 'ui', takes: 3, make: make(.06, (s, k) => s.knock(0, 880 * k, .4, .05, [1, 2.4])) },
  press: { loud: .09, bus: 'ui', make: make(.2, (s) => { s.knock(0, 440, .6, .1); note(s, .02, 69, .16, .4); }) },
  back: { loud: .08, bus: 'ui', make: make(.2, (s) => { s.knock(0, 330, .6, .1); note(s, .02, 62, .16, .4); }) },
  count: { loud: .05, every: .04, bus: 'ui', make: make(.07, (s) => s.pluck(0, N(81), .06, .7, .8)) },
  leaf: { loud: .14, bus: 'ui', make: make(.9, (s) => { s.air(0, .12, [2400, 5000], .3, { rise: .04 }); note(s, .05, 74, .7, .5); note(s, .13, 81, .7, .5); }) },
  buy: { loud: .13, bus: 'ui', make: make(.7, (s) => { for (let i = 0; i < 5; i++) s.knock(i * .035, 1500 + i * 180, .3, .1, [1, 2.7]); s.tone(.22, .1, [420, 170], .6).tone(.3, .14, [150, 480], .7); }) },
  no: { loud: .11, bus: 'ui', make: make(.36, (s) => s.voice(0, .13, 'n', [190, 170], 1, { head: .8 }).voice(.17, .16, 'n', [150, 130], 1, { head: .8 })) },
};

// --- Warnings: one shape for all of them. It starts at once, it winds up, and it stops where the blow lands. ---
// Each is 1.2 seconds long and gets stretched to the length of the real warning, so the ear knows when, not only what.
export const WARNING = 1.2;
const climb = (build, len = WARNING) => ({ bus: 'warn', loud: .24, make: make(len + 0.05, build) });
/** Strokes that get faster and faster. */
const hurry = (n, stroke, len = WARNING) => { for (let i = 0; i < n; i++) { const u = i / n; stroke(len * (1 - (1 - u) ** 1.9) * .98, u, i); } };
const WARN = {
  runner: climb((s) => { for (let i = 0; i < 3; i++) speak(s, VOICES.runner, [[0, .5, 'uia', [330 + i * 60, 560 + i * 70, 880 + i * 60], .5, { rise: .1, hold: .9, trill: 18, beat: .35 }]], .06 + i * .03); s.tone(.6, .6, [500, 1100], .2, { rise: .3, hold: .9 }); hurry(9, (at, u) => s.knock(at, 760 + 300 * u, .4, .05)); }),
  brute: climb((s) => { hurry(13, (at, u) => s.tone(at, .11, [150 + 70 * u, 70], .5 + .5 * u).air(at, .03, 700 + 900 * u, .3)); s.voice(.1, 1.1, 'nuoa', [70, 90, 170], .9, { head: .85, rough: .7, rise: .3, hold: .95 }); }),
  packer: climb((s) => { hurry(8, (at, u) => s.tone(at, .1, [340 + 240 * u, 420 + 420 * u], .5, { edge: .8, fall: 1 })); s.air(0, 1.2, [500, 1500], .4, { grain: .1, rise: .4, hold: .95 }); speak(s, VOICES.runner, [[0, .12, 'e', [420, 460], .5], [.6, .12, 'e', [560, 600], .6]], .1); }),
  ram: climb((s) => { hurry(15, (at, u) => s.knock(at, 260 + 380 * u, .8, .07, [1, 2.2, 3.7])); s.tone(0, 1.2, [90, 130, 300], .4, { edge: .6, rise: .5, hold: .95 }); }),
  roof: climb((s) => { hurry(6, (at, u) => { s.tone(at, .13, [130, 60], .9); speak(s, VOICES.runner, [[0, .1, 'o', [330 + 260 * u, 290 + 240 * u], .55], [.02, .1, 'o', [410 + 260 * u, 370 + 240 * u], .4]], at); }); }),
  digger: climb((s) => { hurry(7, (at, u) => s.air(at, .1, [900 + 900 * u, 2600], .8, { grain: .3, rise: .03 }).knock(at, 1250 + 500 * u, .4, .09, [1, 2.6])); s.voice(.1, 1.1, 'nie', [240, 330, 620], .5, { head: 1.2, rise: .4, hold: .95, trill: 9, beat: .7 }); }),
  netter: climb((s) => { hurry(10, (at, u, i) => s.knock(at, i % 2 ? 1050 : 790, .6, .06, [1, 1.5]).air(at, .04, 3000, .3)); s.tone(0, 1.2, [220, 440, 1320], .3, { rise: .4, hold: .95, wob: .03, wobble: 11 }); }),
  dragon: climb((s) => { s.air(0, 1.2, [5200, 7600], .5, { rise: .2, hold: .97, grain: .25 }); hurry(9, (at, u) => s.tone(at, .07, [900 + 500 * u, 700 + 500 * u], .45)); s.voice(.1, 1.1, 'uao', [140, 180, 300], .5, { head: .9, rough: .4, rise: .4, hold: .95, trill: 12, beat: .5 }); }),
  hauler: climb((s) => { hurry(16, (at, u) => s.knock(at, 520 + 200 * u, .6, .06, [1, 2.76, 4.1]).air(at, .02, 4200, .3)); s.tone(0, 1.2, [620, 560, 840], .2, { rise: .3, hold: .95, edge: .4 }); }),
  glider: climb((s) => s.tone(0, 1.2, [520, 760, 1500], .6, { rise: .15, hold: .96, wob: .02, wobble: 9 }).tone(0, 1.2, [523, 772, 1540], .35, { rise: .15, hold: .96 }).air(0, 1.2, [700, 2400], .4, { rise: .5, hold: .95, q: 2 })),
  airship: climb((s) => { hurry(5, (at, u) => s.knock(at, 660, .9, .5, [1, 2.4, 2.98, 4.5], 4).knock(at, 330, .5, .5)); s.tone(0, 1.2, [80, 100, 180], .5, { edge: .6, rise: .5, hold: .95 }); }),
  tower: climb((s) => { s.tone(0, 1.2, [130, 90, 240], .7, { edge: .9, rise: .3, hold: .95, wob: .12, wobble: 15 }); s.air(0, 1.2, [400, 1300], .6, { grain: .06, rise: .3, hold: .95 }); hurry(6, (at) => s.knock(at, 180, .7, .16)); }),
  kite: climb((s) => { hurry(11, (at, u) => s.air(at, .1, [500 + 700 * u, 1900], .9, { rise: .02 })); s.voice(0, 1.2, 'iaei', [260, 380, 720], .7, { head: .95, rough: .4, rise: .3, hold: .95, trill: 14, beat: .5 }); }),
  double: climb((s) => { s.tone(0, 1.2, [70, 120, 330], .7, { edge: .7, rise: .3, hold: .95, wob: .07, wobble: 21 }); hurry(8, (at, u) => s.knock(at, 340 + 300 * u, .6, .1, [1, 1.9, 3.3])); }),
};
WARN.captain = WARN.runner;

/** Sounds that last as long as something lasts. The end is folded over the beginning, so they go round without a click. */
const round = (len, loud, build) => ({
  loop: true, loud, bus: 'fx', make: () => {
    const fold = .12, s = strip(len + fold, RATE, 77); build(s, len + fold); const n = Math.round(len * RATE), out = s.out, f = out.length - n;
    s.out = out.subarray(0, n);
    return s.then(() => { for (let i = 0; i < f; i++) { const u = i / f; out[i] = out[i] * Math.sin(u * Math.PI / 2) + out[n + i] * Math.cos(u * Math.PI / 2); } });
  },
});
const EVEN = { rise: .001, hold: 1, fall: 0 };
const LOOPS = {
  acid: round(.9, .05, (s, n) => { s.air(0, n, [2900, 3300, 2900], .6, { ...EVEN, q: 1.2 }); for (let i = 0; i < 26; i++) s.tone(s.rnd(n - .05), .04, [500 + s.rnd(500), 1200 + s.rnd(700)], .22, { rise: .008 }); }),
  suck: round(1.1, .1, (s, n) => s.air(0, n, [700, 1000, 640, 700], .9, { ...EVEN, q: 2.4 }).air(0, n, 2600, .3, { ...EVEN, q: 1.4 }).tone(0, n, [150, 162, 150], .16, { ...EVEN, edge: .5, wob: .04, wobble: 9.1 })),
  squeeze: round(.8, .07, (s, n) => s.tone(0, n, [210, 232, 210], .5, { ...EVEN, edge: .6, wob: .1, wobble: 17 }).air(0, n, [600, 900, 600], .3, { ...EVEN, q: 3 }).tone(0, n, [64, 70, 64], .3, EVEN)),
  strain: round(1.2, .16, (s, n) => { s.voice(0, n, 'n', [86, 94, 86], 1.2, { head: .72, rough: .5, rise: .001, hold: 1, fall: 0, trill: 11, beat: .4 }); for (const [k, f] of [[0, 380], [1, 520], [2, 450], [3, 610]]) s.voice(k * .28, .24, 'ie', [f, f * 1.3, f], .35, { head: 1.6 }); s.tone(0, n, [120, 132, 120], .3, { ...EVEN, edge: .8, wob: .12, wobble: 13 }); }),
  wind: round(2.4, .1, (s, n) => s.air(0, n, [380, 700, 460, 380], .9, { ...EVEN, q: 1.8 }).air(0, n, [1400, 2300, 1500, 1400], .25, { ...EVEN, q: 4 })),
  aim: round(.6, .045, (s, n) => s.tone(0, n, [440, 440], .4, { ...EVEN, wob: .02, wobble: 10 }).tone(0, n, [665, 665], .2, EVEN)),
};

// The band's short answer in the piper's tune, so that everybody knows who is to blame.
const TUNES = [[[0, 74], [.12, 77], [.24, 81], [.36, 80], [.42, 81]], [[0, 81], [.12, 77], [.24, 74], [.36, 77]], [[0, 77], [.09, 78], [.18, 77], [.3, 74], [.42, 86]]];
const tune = { bus: 'warn', loud: .1, every: .6, takes: 3, make: (take) => { const s = strip(.75, RATE, 3); for (const [at, n] of TUNES[take]) s.tone(at, .17, [N(n) * .97, N(n), N(n)], .5, { rise: .02, hold: .4, fall: 1.2, wob: .008, wobble: 6 }).air(at, .16, N(n), .3, { q: 6, hold: .4 }); return s; } };

const voices = {};
for (const [kind, who] of Object.entries(VOICES)) for (const mood of ['call', 'yelp', 'huff']) {
  const rows = who[mood]; if (!rows || voices[`${kind}:${mood}`]) continue;
  const heavy = who.head < 1.1, loud = { call: .06, yelp: .1, huff: .055 }[mood] * (heavy ? 1.3 : 1);
  voices[`${kind}:${mood}`] = { same: Object.keys(VOICES).find((k) => VOICES[k] === who) + ':' + mood, loud, every: mood === 'yelp' ? .05 : .35, takes: rows.length, make: (take) => speak(strip(lengthOf(rows[take]), RATE, 40 + take), who, rows[take]) };
}
// The phrases of the scenes. `rare`: baked when a scene is ordered and forgotten after it, together they are longer than everything else.
const films = Object.fromEntries(Object.values(SCENES).map((f) => [`film:${f.id}`, { bus: 'ui', sort: 'tune', rare: true, loud: .13, make: make(secondsOf(f.tune), (s) => phrase(s, f.tune)) }]));
/** name → { bus, sort, loud, every, takes, loop, rare, same, make(take) → strip } */
export const BANK = { ...FX, ...LOOPS, tune, ...voices, ...films, ...Object.fromEntries(Object.entries(WARN).map(([k, v]) => [`warn:${k}`, v])) };
// Who shares a turn with whom. The mixer lets only a few of each sort sound at once.
const SORTS = { march: ['oom', 'pah'],
  crowd: ['gasp', 'jeer', 'boo', 'cheer', 'oooh', 'party', 'charge'], step: ['step', 'scurry'],
  small: ['spritz', 'splash', 'tick', 'pop', 'snip', 'swat', 'shed', 'drip', 'toss', 'boing', 'bowl', 'wardOn', 'wardOff', 'sip', 'digdown'],
  tune: ['link', 'flourish', 'feast', 'heal', 'goal', 'checkpoint', 'act', 'won', 'lost', 'learned', 'tune', 'ready', 'full'],
};
const sortOf = (name, x) => (x.bus === 'ui' ? 'ui' : Object.keys(SORTS).find((k) => SORTS[k].includes(name)) ?? (x.bus === 'warn' ? 'warn' : name.includes(':') ? 'voice' : 'blow'));
for (const [name, x] of Object.entries(BANK)) { x.bus ??= 'fx'; x.takes ??= 1; x.every ??= 0.03; x.sort ??= sortOf(name, x); }
/** Bakes one version of a sound in bites. Gives back the samples at the end. */
export function* baking(name, take = 0) {
  const x = BANK[name], s = x.make(take);
  for (const job of s.jobs) { job(); yield; }
  return settle(s.out, RATE, x.loud, x.loop);
}
export function bake(name, take) { const work = baking(name, take); let r; do r = work.next(); while (!r.done); return r.value; }
