// What the game sounds like: which event makes which sound, what lasts, and how exciting the music may be.
// The sounds are in bank.js and voices.js, the tunes in score.js, everything technical in mixer.js.
import { LANDS, REVEAL } from '../actors/boss/entrance.js';
import { KIND } from '../core/config.js';
import { clamp, hypot, makeRandom } from '../core/math.js';
import { about } from '../actors/about.js';
import { listen } from '../scenes/ears.js';
import { FALL } from '../fx/fall.js';
import { BANK, WARNING } from './bank.js';
import { makeMixer } from './mixer.js';
import { makeMusic } from './music.js';

const CRASH = { rip: ['rip'], dust: ['land'], thud: ['bigfall'], party: ['party', 'cheer'] };
const STRIDE = { brute: 2.9, packer: 2.2, ram: 2.4, roof: 2, tower: 3.4, double: 3.4 }; // how far they walk between two footsteps
const BELLY = [0, 2, 4, 7, 9, 12], SCALE = [0, 3, 5, 7, 10]; // steps for gulps and for links of a chain
const MARCH = [0, 0, 5, 0, 7, 5, 0, 0]; // the chords under the ball of Boing
const SCREEN = { title: 0.6, credits: 0.6, story: 0.45, results: 0.12, pause: 0 }; // how much of the band plays behind a screen
const LAST = 'double'; // after this level the story ends with a sneeze
const tone = (steps) => 2 ** (steps / 12);

export function makeSound() {
  const mixer = makeMixer(), music = makeMusic(mixer), rnd = makeRandom(9), { play } = mixer;
  const warned = new Map(), walked = new Map();
  let screen = 'title', full = false, heat = 0, hushed = 0, chatter = 0, before = 0, hop = 0, page = -1; // page of the last story card, -1 as long as the evening is not over

  const say = (kind, mood, p, after = 0, gain = 1) => play(`${BANK[`${kind}:${mood}`] ? kind : 'runner'}:${mood}`, { p, after, gain, rate: rnd(0.93, 1.08) });
  function clear() { mixer.clear(); warned.clear(); walked.clear(); hushed = 0; chatter = 0; hop = 0; }

  // Every landing is the next bar of a waltz-legged march, so ears know as well as eyes when to press. The second half of the
  // hop answers. Whoever keeps the beat hears the tune climb over it (see `beat`).
  function oompah(e, w) {
    const { left = 1 } = w?.rules?.ball ?? {}, bar = hop++ % MARCH.length, root = MARCH[bar]; play('oom', { rate: tone(root + (bar % 2 ? -5 : 0)), gain: e.super ? 1.2 : 1 });
    play('pah', { rate: tone(root), after: left / 2 }); if (left > 0.7) play('pah', { rate: tone(root), after: left * 0.75, gain: 0.7 });
  }

  // A yelp for everybody would be a wall of noise, so in a crowd only some are heard.
  function gone(e) {
    const { foe, by } = e, p = foe.p, big = about(foe.kind).size > 2;
    if (by !== 'bomb') play(big ? 'thump' : 'pop', { p, after: by === 'snipe' ? 0.05 : 0 });
    if (chatter > 5 && !big) return;
    chatter += big ? 2 : 1; say(foe.kind, 'yelp', p, 0.03);
    if (rnd() < (big ? 0.8 : 0.3)) say(foe.kind, 'huff', p, 0.55, 0.9);
  }
  const ON = {
    start() { clear(); heat = 0; page = -1; },
    act: () => play('act'), breath: () => play('checkpoint', { gain: 0.7 }), checkpoint: () => play('checkpoint'), goal: () => play('goal', { after: 0.5 }),
    won(e, w) { if (w?.level?.id === LAST) page = 0; mixer.duck(0.05, 1, 3.4); play('won', { after: 0.15 }); play('boo', { after: 1.4, gain: 0.8 }); },
    lost() { mixer.duck(0.03, 0.8, 3.2); play('lost', { after: 0.25 }); play('cheer', { after: 0.5 }); },
    // the verbs
    lob: (e) => (e.riders ? play('heave') : play('lob', { gain: 0.6 + 0.5 * (e.big ?? 0.5), rate: 1.25 - 0.4 * (e.big ?? 0.5) })),
    splash: (e) => { if (e.by !== 'return') play(e.big > 0.6 ? 'splat' : 'splash', { p: e.p, rate: 1.1 - 0.2 * (e.big ?? 0) }); },
    drip: (e) => play('drip', { p: e.p }), dry: () => play('dry'), burp: () => play('burp'), sip: (e) => play('sip', { p: e.p }),
    snipe: () => play('snipe'), grab: (e) => { if (chatter < 4) { chatter++; say(e.foe.kind, 'yelp', e.foe.p, 0, 0.6); } },
    gulp: (e, w) => play('gulp', { rate: 0.86 * tone(BELLY[clamp((w?.belly?.list.length ?? 1) - 1, 0, 5)]) }),
    // the others
    arrive: (e) => { if (e.foe.t >= 0 && rnd() < (about(e.foe.kind).small ? 0.25 : 0.9)) say(e.foe.kind, 'call', e.foe.p, rnd(0.3)); },
    hit: (e) => play('tick', { p: e.p ?? e.foe?.p }), gone, shed: (e) => play('shed', { p: e.foe?.p }),
    snip: (e) => play('snip', { p: e.foe?.p }), swat: (e) => play('swat', { p: e.p }), boom: (e) => { play('boom', { p: e.p }); mixer.duck(0.5, 1, 0.3); },
    dive: (e) => say('glider', 'call', e.foe?.p), toss: (e) => play('toss', { p: e.p, rate: e.foe?.kind === 'digger' ? 1.2 : 1 }),
    drop: (e) => { if (e.what === 'floater') return; play('drop', { p: e.foe?.p }); play('gasp', { after: 0.1 }); },
    land: (e) => { if (e.foe?.kind === 'ram') play('land', { p: e.foe.p }); else if (e.foe && about(e.foe.kind).small) play('scurry', { p: e.foe.p, gain: 2 }); else play('step', { p: e.foe?.p }); },
    stomp: (e) => play('land', { p: e.p }), whistle: (e) => play('whistle', { p: e.foe?.p }), charge: (e) => play('charge', { p: e.foe?.p }), lostStep: (e) => say('runner', 'huff', e.foe?.p),
    exposed: (e) => say('packer', 'yelp', e.foe?.p), strip: (e) => { play('strip', { p: e.p }); play('charge', { p: e.p, after: 0.35, gain: 0.5, rate: 1.25 }); },
    digup: (e) => { play('digup', { p: e.foe?.p }); say('digger', 'call', e.foe?.p, 0.15); }, digdown: (e) => play('digdown', { p: e.foe?.p }), flip: (e) => { play('flip', { p: e.foe?.p }); say('digger', 'yelp', e.foe?.p, 0.08); },
    tune: (e) => play('tune', { p: e.foe?.p }), silence: (e) => { play('silence', { p: e.foe?.p }); mixer.duck(0.12, 1, 0.75); }, ward: (e) => play(e.on ? 'wardOn' : 'wardOff', { p: e.foe?.p }),
    // you
    ouch: () => { play('ouch'); play('jeer', { after: 0.2 }); mixer.duck(0.3, 1, 0.5); }, spill: () => play('spill'), heal: () => play('heal'),
    plug: () => { play('plug'); play('jeer', { after: 0.35, gain: 0.7 }); }, unplug: (e) => play(e.blown ? 'sneeze' : 'unplug'), gust: (e) => play('gustIn', { p: { x: 10, z: -(e.dir ?? 1) * 30 } }),
    // the belly
    feast: () => { play('feast'); mixer.duck(0.5, 0.8, 0.5); },
    return: (e) => { if (e.burst) { hushed = 0; play('burst', { p: e.p }); play('cheer', { after: 0.4, gain: 0.8 }); } else { hushed = 1.6; play('hush', { after: 0.18 }); play('gasp', { after: 0.12 }); } },
    passenger: (e, w) => (e.foe ? play('bowl', { p: e.p, rate: tone(SCALE[(w?.returnHits ?? 0) % 5] + 12 * Math.min(1, Math.floor((w?.returnHits ?? 0) / 5))) }) : play('boing', { p: e.p })),
    home: (e) => say(e.who?.kind ?? 'runner', 'huff', e.p, 0.1),
    chain: (e) => { if (e.n > 1) play('link', { rate: tone(SCALE[(e.n - 2) % 5] + 12 * Math.min(1, Math.floor((e.n - 2) / 5)) - 5) }); if (e.n && e.n % 10 === 0) play('flourish', { rate: tone(Math.min(7, e.n / 10)) }); if (e.n === 20 || e.n === 50) play('oooh', { after: 0.2 }); },
    chainDrop: (e) => play('wilt', { rate: 1.3 - 0.06 * (e.stage ?? 0) }), bonus: (e) => play(e.id === 'gold' ? 'jackpot' : 'save', { p: e.p, rate: e.id === 'bomb' ? 0.8 : 1 }),
    gold: (e) => { if (e.state === 'in') { play('jackpot', { p: e.p, gain: 0.5, rate: 1.2 }); play('oooh', { after: 0.15 }); } else if (e.state === 'away') play('wilt', { p: e.p }); },
    // The moments nobody forgets
    sitdown: (e) => { play('bigfall', { p: e.p ?? e.foe?.p }); play('unplug', { p: e.p ?? e.foe?.p, after: 0.12, rate: 0.6 }); say('captain', 'yelp', e.p ?? e.foe?.p, 0.2); play('gasp', { after: 0.1 }); mixer.duck(0.3, 1, 0.6); },
    leafstorm: (e) => { play('gustIn', { p: { x: 20, z: -(e.dir ?? 1) * 30 }, rate: 0.8 }); for (let i = 0; i < Math.min(4, e.n); i++) { play('strip', { after: 0.15 + i * 0.13, rate: 0.9 + i * 0.08 }); say('roof', 'yelp', null, 0.3 + i * 0.13); } },
    cavein: (e) => { mixer.duck(0.12, 1, 1.4); play('bigfall', { rate: 0.8 }); for (let i = 0; i < Math.min(5, e.n); i++) { play('digup', { after: 0.12 + i * 0.1, rate: 0.75 }); say('brute', 'yelp', null, 0.25 + i * 0.12, 0.8); } play('gasp', { after: 0.3 }); },
    sink: (e) => play('digup', { p: e.p, rate: 0.8, gain: 0.6 }), climb: (e) => say(e.foe?.kind, 'huff', e.foe?.p),
    gasp: () => { mixer.duck(0.05, 1, 1.6); play('gasp', { after: 0.05, gain: 1.3 }); for (let i = 0; i < 4; i++) say('runner', 'yelp', null, 0.2 + i * 0.16, 0.5); },
    // The whole orchestra stops in the middle of a bar.
    insulted: (e) => { mixer.duck(0.03, 1, 1.5); play('silence', { p: e.foe?.p }); say('captain', 'huff', e.foe?.p, 0.35); play('gasp', { after: 0.2 }); play('boo', { after: 0.9, gain: 0.7 }); },
    // side doors
    blink: (e) => { if (chatter < 5) { chatter++; say(e.foe.kind, 'yelp', e.p, 0, 0.8); } }, lights: (e) => { play('press'); play('party', { after: 0.15 }); play('gasp', { after: 0.25 }); },
    cake: (e) => { const { p } = e; if (e.state === 'hit') { mixer.duck(0.08, 1, 1.4); play('splat', { p }); play('gasp', { after: 0.1, gain: 1.4 }); say('runner', 'yelp', p, 0.3); } else { say('runner', 'call', p, 0, 1.2); if (e.state !== 'in') { play('party', { p, after: 0.1 }); play('cheer', { after: 0.3 }); } } },
    hello: (e) => { if (chatter < 4) { chatter += 2; say(e.foe.kind, 'call', e.p, 0, 0.6); } },
    ball: (e) => play(e.state === 'in' ? 'boing' : 'wilt', { p: e.p, rate: 0.7 }), bounce: (e, w) => { play('bounce', { p: e.p, rate: 1.25 - 0.4 * e.fat, gain: e.super ? 1.1 : 0.6 }); oompah(e, w); }, beat: (e) => (e.n ? play('link', { rate: tone(SCALE[(e.n - 1) % 5] + 12 * Math.min(1, Math.floor((e.n - 1) / 5)) - 5), gain: 1.8 }) : play('wilt')),
    snowball: (e) => { play('bigfall', { p: e.p, gain: 0.7 }); if (e.state === 'merge') play('oooh', { after: 0.1 }); }, stick: (e) => { play('pop', { p: e.p, rate: 0.8 + Math.min(0.8, e.n * 0.03) }); if (chatter < 4) { chatter += 2; say('runner', 'yelp', e.p, 0, 0.5); } },
    peel: (e) => play('snip', { p: e.p, gain: 0.7 }), shove: (e) => play('splat', { p: e.p, rate: 0.85 }), thaw: (e) => { play('bigfall', { p: e.p }); for (let i = 0; i < Math.min(5, e.n / 3); i++) play('bowl', { p: e.p, after: 0.08 + i * 0.09, rate: tone(SCALE[i % 5]) }); play('oooh', { after: 0.3 }); },
    fuse: (e) => play('fizz', { p: e.p }), nomatch: () => play('no'), puff: (e) => play('thump', { p: e.p, rate: 1.3 }), sweep: (e) => play('shed', { p: e.p, rate: 0.8 }), blast: (e) => { if (e.n >= 7) play('flourish', { after: 0.1, rate: tone(Math.min(9, e.n / 4)) }); if (e.n >= 16) play('cheer', { after: 0.4, gain: 0.7 }); },
    grow: (e) => { if (e.up) { play('feast', { rate: 1.15 - 0.07 * e.size }); play('burp', { after: 0.45, rate: 1.2 - 0.12 * e.size }); play('gasp', { after: 0.5 }); } else play('wilt'); }, plate: () => play('party', { gain: 0.7 }),
    itch: () => play('ready'), oops: () => { play('sneeze', { rate: 1.4 }); play('jeer', { after: 0.3 }); },
    rally: (e) => play('bowl', { p: e.p, rate: 0.9 + 0.05 * Math.min(10, e.n) }), catch: (e) => play(e.smash ? 'save' : 'pop'), caught: (e) => play('gulp', { p: e.p, rate: 1.3 }), out: (e) => { play('whistle', { p: e.p }); play('jeer', { after: 0.2, gain: 0.6 }); },
    point: (e) => { mixer.duck(0.3, 1, 0.7); if (e.you) { play('flourish'); play('boo', { after: 0.25, gain: 0.8 }); } else play('cheer', { after: 0.1 }); },
    // bosses
    bossIn: (e) => {
      const { kind, p } = e.foe; mixer.duck(0.05, 0.8, 3.1); play('bossIn'); play('gasp', { after: 0.15 }); play('oooh', { after: REVEAL }); play('party', { p, after: REVEAL, gain: 0.7 });
      for (const at of LANDS[kind] ?? []) play('land', { p, after: at }); if (!LANDS[kind]?.length) play('gustIn', { p, after: 0.1, rate: 0.8 });
      say(kind, 'call', p, 1.6);
    },
    partGone: (e) => { const p = e.part?.p ?? e.p ?? e.foe?.p; play('crack', { p }); say(e.foe?.kind, 'yelp', p, 0.1); play('gasp', { after: 0.15 }); },
    phase: (e) => { mixer.duck(0.15, 1, 1.5); play('phase'); say(e.foe?.kind, 'huff', e.foe?.p, 0.5); },
    argue: (e) => { say('kite', 'call', e.foe?.p); say('brute', 'call', e.foe?.p, 0.25); say('captain', 'call', e.foe?.p, 0.5); }, voted: (e) => { play('swat', { p: e.foe?.p }); say('runner', 'call', e.foe?.p, 0.1); },
    foot: (e) => play('land', { p: e.foe?.p, gain: 0.5, rate: 1.2 }), stagger: (e) => { play('thump', { p: e.p, rate: 0.8 }); say('tower', 'yelp', e.p, 0.1); play('oooh', { after: 0.2 }); },
    tangle: (e) => { play('rip', { p: e.p }); say('kite', 'yelp', e.p, 0.1); }, veer: (e) => play('gustIn', { p: e.p, rate: 1.5, gain: 0.6 }), overboard: (e) => { play('drop', { p: e.foe?.p }); say('captain', 'huff', e.foe?.p, 0.2); },
    deflate: (e) => { play('unplug', { p: e.p, rate: 0.6 }); play('party', { p: e.p, after: 0.3 }); }, choke: (e) => { play('sneeze', { p: e.p, rate: 1.25 }); play('oooh', { after: 0.4 }); },
    // The other you sounds like you, a little too high.
    mimic: () => play('heave', { rate: 1.3 }), glare: (e) => play('snipe', { p: e.from, rate: 0.8 }), misfire: (e) => { play('boom', { p: e.p, rate: 1.2 }); play('unplug', { p: e.p, after: 0.1 }); }, sniff: (e) => play('gustIn', { p: e.foe?.p, rate: 0.8 }), slurp: (e) => play('gulp', { p: e.p, rate: 1.2 }), swallowed: (e) => { play('gulp', { p: e.p, rate: 1.35 }); say(e.who?.kind ?? 'runner', 'yelp', e.p); },
    lastBreath: (e) => { mixer.duck(0.1, 1, 1.6); play('phase', { rate: 0.72 }); play('gustIn', { p: e.p, after: 0.5, rate: 0.6 }); play('gasp', { after: 0.7 }); },
    hiccup: (e) => { play('unplug', { p: e.p, rate: 0.8 + 0.18 * (e.foe?.hiccups ?? 0) }); say('double', 'yelp', e.p, 0.05); play('party', { p: e.p, after: 0.25, gain: 0.5 }); },
    // Falls apart in the rhythm of its body.
    bossDown: (e) => { mixer.duck(0.05, 1, 3); for (const [at, what] of FALL[e.foe?.kind] ?? []) for (const name of CRASH[what]) play(name, { p: e.foe.p, after: at }); },
    ui: (e) => {
      if (BANK[e.what]?.bus === 'ui') play(e.what);
      // The last card has three pictures: a held breath, the sneeze, the plate. Every press turns one over.
      if (screen === 'story' && page >= 0 && (e.what === 'press' || e.what === 'back') && ++page === 1) play('finale');
    },
    learned: () => play('learned'),
    screen: (e) => { screen = e.name; if (screen !== 'play') { clear(); full = false; } },
  };

  // One warning per blow, stretched so that it ends when the blow lands. Whoever is stopped, stops.
  function warnings(w, dt) {
    for (const e of w.foes) {
      const threat = !e.dead && e.t >= 0 && (e.s === 'tell' || (e.s === 'warn' && e.kind === 'glider')) && e.wind > 0 && e.wind < 1, mine = warned.get(e.id);
      if (!threat) { if (mine) { if (mine.wind < 0.9) mixer.stop(mine.handle); warned.delete(e.id); } continue; }
      if (!mine) { warned.set(e.id, { wind: e.wind, handle: null }); continue; }
      if (!mine.handle && !mine.tried && e.wind > mine.wind && dt > 0) {
        // The second frame tells how long the whole warning is going to be.
        const seconds = dt / (e.wind - mine.wind); mine.tried = true;
        mine.handle = play(BANK[`warn:${e.kind}`] ? `warn:${e.kind}` : 'warn:brute', { p: e.p, rate: clamp(WARNING / seconds, 0.55, 1.6) }); mixer.duck(0.45, 0.6, Math.min(1.1, seconds * 0.7));
      }
      mine.wind = e.wind;
    }
    for (const [id, mine] of warned) if (!w.foes.some((e) => e.id === id)) { if (mine.wind < 0.9) mixer.stop(mine.handle); warned.delete(id); }
  }
  function footsteps(w, dt) {
    let small = 0;
    for (const e of w.foes) {
      if (e.dead || e.t < 0 || e.pull || e.s === 'drop' || e.s === 'under') continue;
      if (e.gold && rnd() < dt * 7) play('glint', { p: e.p });
      const way = hypot(e.v.x, e.v.z) * dt; if (way < 0.001 || way > 1) continue;
      if (about(e.kind).small && !KIND[e.kind].fly) { small += e.d < 40 ? 1 : 0; continue; }
      const stride = STRIDE[e.kind]; if (!stride) continue;
      const far = (walked.get(e.id) ?? 0) + way; walked.set(e.id, far % stride);
      if (far >= stride) play(e.kind === 'roof' ? 'scurry' : 'step', { p: e.p, rate: e.kind === 'packer' ? 1.3 : e.kind === 'tower' ? 0.72 : 1, gain: e.kind === 'roof' ? 2 : 1.1 });
    }
    if (small && rnd() < dt * (4 + small * 1.5)) play('scurry');
  }
  /** How much is going on, 0..1. Rises at once, calms down slowly. */
  function danger(w) {
    let sum = w.boss ? 0.45 + 0.1 * (w.boss.phase ?? 1) : 0;
    for (const e of w.foes) if (!e.dead && e.t >= 0) sum += (about(e.kind).size > 2 ? 0.075 : 0.03) * (e.d < 30 ? 1.4 : 0.8) + (e.s === 'tell' || e.s === 'dive' ? 0.1 : 0);
    if (w.passengers?.length) sum += 0.35;
    if ((w.health ?? 9) <= 2) sum += 0.12;
    return w.rest > 0 ? 0 : clamp(sum);
  }
  function lasting(w) {
    const n = w.nose, live = w.state === 'play', stuffed = live && n.charge > 0 && w.belly?.ready;
    mixer.loop('acid', live && n.spray ? 1 : 0, 0.8 + 0.3 * (n.wet ?? 1));
    mixer.loop('suck', live ? n.suck ?? 0 : 0, 0.8 + 0.35 * (n.suck ?? 0));
    mixer.loop('squeeze', live && n.charge > 0 && n.charge < 1 ? 0.5 + 0.5 * n.charge : 0, 0.7 + n.charge * (stuffed ? 0.5 : 0.9));
    const tickle = live ? clamp(w.rules?.sneeze ?? 0) : 0; mixer.loop('strain', stuffed ? 0.35 + 0.65 * n.charge : tickle && 0.25 + 0.75 * tickle, 0.8 + 0.4 * (stuffed ? n.charge : 0) + 0.7 * tickle);
    mixer.loop('aim', live && n.focus > 0 ? 0.4 + 0.6 * n.focus : 0, 0.6 + n.focus);
    mixer.loop('wind', live ? Math.min(1, w.gust ?? 0) : 0, 0.8 + 0.4 * (w.gust ?? 0));
    const loaded = live && (n.focus >= 1 || n.charge >= 1); if (loaded && !full) play(n.charge >= 1 ? 'full' : 'ready'); full = loaded;
  }

  // While a scene runs the band leaves the stage to a phrase of its own, and what happens in it is heard like everything else.
  let film = null, phrase = null;
  listen((e) => {
    if (e.type === 'prepare') mixer.order(`film:${e.id}`);
    else if (e.type === 'play') { mixer.clear(); film = e.id; phrase = play(`film:${film}`, { after: 0.1 }); }
    else if (e.type === 'cue') { const [, name, how] = e.cue; play(name, how); }
    else if (film) { if (phrase) mixer.stop(phrase, 0.08); if (e.type === 'end') { mixer.forget(`film:${film}`); film = null; } phrase = null; }
  });

  if (globalThis.document?.addEventListener) document.addEventListener('visibilitychange', () => (document.hidden ? mixer.sleep() : mixer.wake()));
  return {
    wake: mixer.wake, volume: mixer.volume, volumes: mixer.volume, mixer, music,
    on(e, w) { ON[e.type]?.(e, w); },
    draw(w, dt = 1 / 60) {
      const live = screen === 'play'; chatter = Math.max(0, chatter - dt * 6);
      if (live) {
        const d = danger(w); heat += (d - heat) * Math.min(1, dt * (d > heat ? 3 : 0.5));
        if (dt) { warnings(w, dt); footsteps(w, dt); }
        lasting(w); hushed = Math.max(0, hushed - dt);
        // The world holds its breath while a Return is in the air, and the band lets the ball of Boing play, it has a time of its own.
        mixer.hold(hushed ? 0.06 : w.rules?.ball ? 0.3 : w.belly?.ready && w.nose.charge > 0.3 ? 0.45 : 1);
        music.want(w.boss ? 'boss' : w.level?.place ?? 'glade', w.state === 'play' ? heat : 0);
      } else {
        const end = screen === 'credits' || (screen === 'story' && page >= 0), place = end ? 'tender' : (screen === 'pause' || screen === 'results') && w.level ? w.level.place : 'menu';
        // Nobody plays while somebody is about to sneeze.
        mixer.hold(film ? 0 : end && page >= 0 && page < 2 && screen === 'story' ? 0.02 : screen === 'pause' ? 0.4 : screen === 'title' || end ? 0.9 : 0.7); music.want(place, SCREEN[screen] ?? 0.3);
      }
      // The tape for now comes first, then every effect, in a small share of the frame. A slow machine gets a longer turn,
      // and a full clearing needs its frames for itself: quiet moments are for baking.
      const now = performance.now(), gap = now - before, share = live ? clamp(gap * 0.12, 2, 25) * clamp(1.2 - w.foes.length / 30, 0.15) : clamp(gap * 0.3, 2, 25); before = now;
      mixer.tick(); music.tick(share);
      if ((music.now || !mixer.ctx) && !(live && w.foes.length > 24)) mixer.ahead(share / 2);
    },
  };
}
