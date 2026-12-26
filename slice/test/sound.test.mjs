import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK, RATE, bake } from '../src/sound/bank.js';
import { BAND_RATE, lengthOf, play, record } from '../src/sound/band.js';
import { LAYERS, THEMES, bar, part } from '../src/sound/score.js';
import { hertz, loudness } from '../src/sound/tools.js';
import { DESK, ROOM } from '../src/sound/mixer.js';
import { PHRASE, mix, plan } from '../src/sound/music.js';
import { makeSound } from '../src/sound/index.js';
import { KIND } from '../src/core/config.js';

const peak = (s) => s.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
const own = Object.entries(BANK).filter(([name, x]) => !x.same || x.same === name);

test('every effect is finite, never clips, ends in silence and is as loud as it was meant to be', () => {
  for (const [name, x] of own) for (let take = 0; take < x.takes; take++) {
    const s = bake(name, take); assert.ok(s.every(Number.isFinite), name); assert.ok(peak(s) < 0.96, `${name} clips`);
    const loud = loudness(s, RATE); assert.ok(loud > x.loud * 0.8 && loud < x.loud * 1.12, `${name} is ${loud}, not ${x.loud}`);
    if (x.loop) { const seam = Math.abs(s[0] - s.at(-1)); let step = 0; for (let i = 1; i < s.length; i++) step = Math.max(step, Math.abs(s[i] - s[i - 1])); assert.ok(seam <= step, `${name} clicks when it goes round`); } else assert.ok(Math.abs(s.at(-1)) < 0.001, `${name} is cut off`);
  }
});
test('warnings: everybody who can hurt has one, no two are alike, and they stand above the rest', () => {
  const who = ['runner', 'captain', 'glider', 'brute', 'packer', 'ram', 'hauler', 'dragon', 'roof', 'digger', 'netter', 'airship', 'tower', 'kite', 'double'];
  for (const k of who) { assert.ok(KIND[k]); assert.equal(BANK[`warn:${k}`]?.bus, 'warn', k); }
  assert.equal(new Set(who.map((k) => BANK[`warn:${k}`])).size, who.length - 1, 'a captain fights like a runner, nobody else shares');
  for (const [name, x] of own) if (x.bus === 'fx' && x.every < 0.1 && !x.loop) assert.ok(x.loud <= 0.3, `${name} happens all the time`);
  assert.ok(BANK['warn:brute'].loud > 2 * BANK.pop.loud);
});
test('the score: every bar is full, every part fits', () => {
  for (const [name, t] of Object.entries(THEMES)) {
    assert.equal(t.tune.length, t.chords.split(' ').length, name);
    t.tune.forEach((b, i) => assert.equal(bar(b).length, t.bar, `${name}, bar ${i + 1}`));
    for (const l of LAYERS) { for (const row of l === 'lead' ? [] : t[l]) assert.equal(row.length, t.bar, `${name} ${l}`); for (const x of part(t, l)) assert.ok(x.at >= 0 && x.at < t.bar * t.tune.length && (!x.note || l === 'drums' || (x.note > 26 && x.note < 98)), `${name} ${l}`); }
  }
});
test('the band is in tune', () => {
  for (const [what, note] of [['string', 38], ['string', 57], ['string', 74], ['reed', 62], ['reed', 81], ['tuba', 38]]) {
    const s = play(what, note, 0.8), f = hertz(note), from = Math.floor(0.25 * BAND_RATE), n = 4000; let best = 0, at = 0;
    for (let cents = -40; cents <= 40; cents += 4) { // which period fits best, a few wave lengths later
      const lag = 8 * BAND_RATE / (f * 2 ** (cents / 1200)), j = Math.floor(lag), u = lag - j; let sum = 0;
      for (let i = from; i < from + n && i + j + 1 < s.length; i++) sum += s[i] * (s[i + j] * (1 - u) + s[i + j + 1] * u);
      if (sum > best) { best = sum; at = cents; }
    }
    assert.ok(Math.abs(at) <= 12, `${what} ${note} is ${at} cents off`);
  }
});
test('tapes: right length, no clipping, no seam, and quieter than a warning even with everybody playing', () => {
  for (const [name, t] of Object.entries(THEMES)) {
    const run = record(name); let r; do r = run.next(); while (!r.done); const tape = r.value, all = new Float32Array(lengthOf(t));
    for (const l of LAYERS) {
      const s = tape[l]; assert.equal(s.length, all.length); assert.ok(peak(s) > 0.1 && peak(s) < 0.86, `${name} ${l} ${peak(s)}`);
      let step = 0; for (let i = 1; i < s.length; i++) step = Math.max(step, Math.abs(s[i] - s[i - 1])); assert.ok(Math.abs(s[0] - s.at(-1)) <= step, `${name} ${l} clicks`);
      s.forEach((v, i) => { all[i] += v; });
    }
    // Both on their way through the desk at the first settings: music 0.7 and lowered by the warning, effects 0.9.
    const music = loudness(all, BAND_RATE) * DESK.music * 0.7 ** 1.6 * 0.45, warning = BANK['warn:glider'].loud * DESK.warn * DESK.effects * 0.9 ** 1.6;
    assert.ok(warning > music * 3, `${name}: ${music} against ${warning}`); assert.ok(music * 12 > warning, `${name} is still there`);
  }
});

/** A pretend browser that writes down what would have been heard. */
function studio(t) {
  const heard = [], log = { stops: 0 }, param = () => ({ value: 1, setTargetAtTime(v) { this.value = v; } }), before = globalThis.AudioContext; let ctx;
  const node = () => ({ gain: param(), pan: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), playbackRate: param(), connect: (to) => to, disconnect() {} });
  globalThis.AudioContext = class {
    constructor() { ctx = this; this.currentTime = 0; this.sampleRate = 48000; this.state = 'running'; }
    createGain() { return node(); } createStereoPanner() { return node(); } createDynamicsCompressor() { return node(); } createConvolver() { return node(); }
    createBuffer(c, length, rate) { return { length, rate, copyToChannel() {} }; }
    createBufferSource() { const n = node(); return Object.assign(n, { start(at) { n.at = at; heard.push(n); }, stop(at) { n.end = at ?? 0; log.stops++; n.onended?.(); } }); }
    async resume() {}
  };
  t.after(() => { if (before) globalThis.AudioContext = before; else delete globalThis.AudioContext; });
  return { heard, log, get ctx() { return ctx; } };
}
const world = (more) => ({ t: 1, state: 'play', foes: [], passengers: [], rest: 0, health: 6, gust: 0, boss: null, level: { place: 'glade' }, belly: { list: ['runner'], ready: false }, nose: { charge: 0, focus: 0, suck: 0, wet: 1, spray: false }, returnHits: 2, ...more });
const p = { x: 30, y: 2, z: 5, clone() { return this; } };

test('every event of the rules is heard, mute is silent, and a crowd never gets out of hand', (t) => {
  const s = studio(t), sound = makeSound(), foe = { id: 1, kind: 'brute', p, t: 1 }; sound.wake(); sound.on({ type: 'screen', name: 'play' });
  for (const type of ['act', 'breath', 'checkpoint', 'goal', 'won', 'lost', 'lob', 'splash', 'drip', 'dry', 'burp', 'sip', 'snipe', 'gulp', 'hit', 'gone', 'shed', 'snip', 'swat', 'boom', 'dive', 'toss', 'drop', 'land', 'stomp', 'whistle', 'charge', 'lostStep', 'exposed', 'strip', 'digup', 'digdown', 'flip', 'tune', 'silence', 'ward', 'ouch', 'spill', 'heal', 'plug', 'unplug', 'gust', 'feast', 'return', 'passenger', 'home', 'chain', 'bossIn', 'partGone', 'phase', 'bossDown', 'argue', 'voted', 'foot', 'stagger', 'tangle', 'veer', 'overboard', 'deflate', 'choke', 'mimic', 'glare', 'misfire', 'sniff', 'slurp', 'swallowed']) {
    const before = s.heard.length; s.ctx.currentTime += 3; s.heard.forEach((x) => x.onended?.());
    sound.on({ type, foe: type === 'bossDown' ? { ...foe, kind: 'tower' } : foe, p, by: 'goop', n: 10, big: 1, ward: 1 }, world()); assert.ok(s.heard.length > before, type);
  }
  for (let i = 0; i < 400; i++) { s.ctx.currentTime += 0.02; sound.on({ type: 'gone', foe: { ...foe, kind: 'runner' }, p, by: 'return' }, world()); }
  assert.ok(sound.mixer.playing <= Object.values(ROOM).reduce((a, b) => a + b));
  s.ctx.currentTime += 9; sound.volumes({ master: 0, music: 1, effects: 1 }); const before = s.heard.length; sound.on({ type: 'boom', p }); assert.equal(s.heard.length, before);
});
test('a warning lasts as long as the threat, and stops with it', (t) => {
  const s = studio(t), sound = makeSound(); sound.wake(); sound.on({ type: 'screen', name: 'play' });
  const foe = { id: 7, kind: 'brute', p, v: { x: 0, z: 0 }, t: 1, s: 'tell', wind: 0, d: 20 }, w = world({ foes: [foe] }), before = () => s.heard.length;
  for (let i = 0; i < 3; i++) { foe.wind += 0.02 / 1.5; s.ctx.currentTime += 0.02; sound.draw(w, 0.02); }
  const warning = s.heard.find((x) => !x.loop && Math.abs(x.playbackRate.value - 0.8) < 0.01); assert.ok(warning, 'a blow in 1.5 seconds stretches 1.2 seconds'); assert.equal(s.heard.filter((x) => !x.loop).length, 1);
  foe.dead = true; sound.draw(w, 0.02); assert.ok(warning.end > 0); assert.ok(before());
});
test('music changes on the first beat, joins in with danger and rests in between', (t) => {
  const s = studio(t), sound = makeSound(); sound.wake();
  const run = (name, n, w) => { sound.on({ type: 'screen', name }); for (let i = 0; i < n; i++) { s.ctx.currentTime += 0.05; sound.draw(w, 0.05); } }, tapes = () => s.heard.filter((x) => x.loop && x.buffer.rate === BAND_RATE);
  const until = (name, w, theme) => { for (let i = 0; i < 400 && sound.music.now !== theme; i++) run(name, 5, w); assert.equal(sound.music.now, theme); };
  until('title', world(), 'menu'); assert.equal(tapes().length, 5); assert.equal(new Set(tapes().map((x) => x.at)).size, 1, 'all five start together');
  until('play', world(), 'glade'); const start = tapes()[0].at, bars = (tapes()[5].at - start) / (THEMES.menu.unit * THEMES.menu.bar); assert.ok(Math.abs(bars - Math.round(bars)) < 1e-6);
  assert.deepEqual(mix(0).map(Math.round), [1, 0, 0, 0, 0]); assert.deepEqual(mix(1), [1, 1, 1, 1, 1]);
});
test('the tune rests now and then, the strings never do, and nobody is silent twice in a row', () => {
  const phrases = Array.from({ length: 7 }, (_, i) => plan(i * PHRASE)), lead = LAYERS.indexOf('lead');
  assert.ok(phrases.filter((p) => !p[lead]).length >= 2); assert.ok(phrases.every((p) => p[0] > 0.4));
  phrases.forEach((p, i) => assert.ok(p[lead] || phrases[(i + 1) % 7][lead], `phrase ${i}`));
});
test('the evening ends with a sneeze: only after the last level, only on the second picture', (t) => {
  const s = studio(t), sound = makeSound(), long = () => s.heard.filter((x) => x.buffer.length > 5 * 32000 && !x.loop).length; sound.wake();
  for (const [id, times] of [['rim', 0], ['double', 1]]) {
    const w = { ...world(), level: { id, place: 'heart' } }; sound.on({ type: 'start' }, w); sound.on({ type: 'won' }, w); sound.on({ type: 'screen', name: 'story' }, w); assert.equal(long(), 0);
    for (let i = 0; i < 3; i++) { s.ctx.currentTime += 6; sound.on({ type: 'ui', what: 'press' }, w); }
    assert.equal(long(), times, id);
  }
});
