// Plays a whole level without a picture and records what is heard: the real desk, limiter and room included.
// Everything here is for bench/mix.cjs, which opens the page and prints the numbers.
import * as T from 'three';
import { CAMERA } from '../src/core/config.js';
import { frameCamera } from '../src/core/framing.js';
import { makePilot, makeWorld } from '../src/sim/world.js';
import { makeSound } from '../src/sound/index.js';

const RATE = 32000, STEP = 1 / 30;
const camera = new T.PerspectiveCamera(CAMERA.fov, 1, 0.5, 260); frameCamera(camera, 16 / 9); camera.position.set(...CAMERA.at); camera.lookAt(...CAMERA.to); camera.updateMatrixWorld();
// Tapes and sounds bake inside a share of real time. Here nobody waits, so the clock hardly moves.
const real = performance.now.bind(performance); performance.now = () => real() / 200;

/** A speaker that writes everything down: the sum first, then every channel of the desk on its own. */
function recorder(seconds) {
  const Offline = window.OfflineAudioContext, ctx = new Offline(6, Math.ceil(seconds * RATE), RATE), merger = ctx.createChannelMerger(6), out = ctx.createGain();
  ctx.destination.channelInterpretation = 'discrete'; merger.connect(ctx.destination);
  const both = ctx.createChannelSplitter(2); out.channelCountMode = 'explicit'; out.channelCount = 2; out.connect(both); both.connect(merger, 0, 0); both.connect(merger, 1, 1);
  Object.defineProperty(ctx, 'state', { get: () => 'running' }); Object.defineProperty(ctx, 'destination', { get: () => out }); ctx.resume = async () => {}; ctx.suspended = (at) => Offline.prototype.suspend.call(ctx, at); ctx.suspend = async () => {};
  ctx.tap = (desk) => ['music', 'fx', 'warn', 'ui'].forEach((name, i) => { const mono = ctx.createGain(); mono.channelCountMode = 'explicit'; mono.channelCount = 1; desk[name].connect(mono); mono.connect(merger, 0, i + 2); });
  return { ctx };
}

/** What ears make of it (BS.1770): two filters, then the mean power of 0.4 second blocks, in decibels. */
function weigh(x) {
  const y = new Float32Array(x.length), run = (from, to, b0, b1, b2, a1, a2) => { let p = 0, q = 0, r = 0, s = 0; for (let i = 0; i < from.length; i++) { const v = from[i], o = b0 * v + b1 * p + b2 * q - a1 * r - a2 * s; q = p; p = v; s = r; r = o; to[i] = o; } };
  const shelf = () => { const f0 = 1681.97, G = 4, Q = .7072, K = Math.tan(Math.PI * f0 / RATE), Vh = 10 ** (G / 20), Vb = Vh ** .4997, a0 = 1 + K / Q + K * K; return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]; };
  const pass = () => { const K = Math.tan(Math.PI * 38.135 / RATE), Q = .5003, a0 = 1 + K / Q + K * K; return [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]; };
  run(x, y, ...shelf()); run(y, y, ...pass()); return y;
}
function loud(list, hop = 0.1, block = 0.4) {
  const ws = list.map(weigh), n = Math.round(hop * RATE), long = Math.round(block * RATE), out = [];
  for (let at = 0; at + long <= ws[0].length; at += n) { let sum = 0; for (const w of ws) for (let i = at; i < at + long; i++) sum += w[i] * w[i]; out.push(-0.691 + 10 * Math.log10(sum / long + 1e-12)); }
  return out;
}
const mean = (l) => 10 * Math.log10(l.reduce((a, v) => a + 10 ** (v / 10), 0) / Math.max(1, l.length)), gated = (l) => { const a = l.filter((v) => v > -70), rel = mean(a) - 10; return mean(a.filter((v) => v > rel)); };
const peak = (x) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return 20 * Math.log10(m + 1e-9); }, quantile = (l, q) => [...l].sort((a, b) => a - b)[Math.floor(q * (l.length - 1))];

window.listen = async (level, { seconds = 150, skill = 'human', wav = false } = {}) => {
  const { ctx } = recorder(seconds), voices = [], said = new Map(), heat = []; window.AudioContext = function () { return ctx; };
  const sound = makeSound(), w = makeWorld({ seed: 2, level, mode: 'gentle' }), pilot = makePilot({ skill }), input = { x: 0, y: 0 };
  sound.volumes({ master: 0.8, music: 0.7, effects: 0.9 }); // the first settings of the game
  sound.wake(); ctx.tap(sound.mixer.desk); sound.on({ type: 'screen', name: 'play' }, w); w.start(); w.maxHealth = w.health = 99;
  let ended = null;
  const step = () => {
    if (w.state === 'play' || (w.t && ended === null)) { pilot(w, input, camera, STEP); w.step(STEP, input, camera, 1600, 900); if (w.state !== 'play') ended = ctx.currentTime; } else if (w.state !== 'play') w.step(STEP, input, camera, 1600, 900);
    if (w.offer) w.pick(w.offer[0].id ?? w.offer[0]);
    for (const e of w.events.splice(0)) { said.set(e.type, (said.get(e.type) ?? 0) + 1); sound.on(e, w); }
    sound.draw(w, STEP); voices.push(sound.mixer.audible?.() ?? sound.mixer.playing);
  };
  step(); const all = OfflineAudioContext.prototype.startRendering; const total = Math.floor(seconds / STEP) - 1; let k = 1;
  const next = () => { if (k >= total) return; ctx.suspended(k * STEP).then(() => { step(); k++; next(); all0(); }); }, all0 = () => OfflineAudioContext.prototype.resume.call(ctx);
  next(); const buffer = await all.call(ctx), ch = Array.from({ length: 6 }, (_, i) => buffer.getChannelData(i)), end = Math.min(seconds, (ended ?? seconds) + 3);
  const cut = ch.map((c) => c.subarray(0, Math.floor(end * RATE))), blocks = { out: loud([cut[0], cut[1]]), music: loud([cut[2]]), fx: loud([cut[3]]), warn: loud([cut[4]]) };
  const above = blocks.music.map((m, i) => [m, blocks.warn[i]]).filter(([, v]) => v > -32), v = voices.slice(0, end / STEP);
  const report = { level, seconds: +end.toFixed(0), ended: ended && +ended.toFixed(0), state: w.state, loudness: gated(blocks.out), range: quantile(blocks.out, .95) - quantile(blocks.out, .1), peak: Math.max(peak(cut[0]), peak(cut[1])), music: gated(blocks.music), fx: gated(blocks.fx), warn: gated(blocks.warn), warnOverMusic: quantile(above.map(([m, x]) => x - m), .25),
    voices: { mean: v.reduce((a, b) => a + b, 0) / v.length, p95: quantile(v, .95), most: Math.max(...v), over6: v.filter((x) => x > 6).length / v.length }, air: blocks.fx.filter((x) => x < -45).length / blocks.fx.length };
  const wave = wav ? Array.from(cut[0], (x, i) => Math.round(Math.max(-1, Math.min(1, (x + cut[1][i]) / 2)) * 32767)) : null;
  return { report, said: Object.fromEntries([...said].sort((a, b) => b[1] - a[1])), wave, curve: blocks.out.filter((_, i) => i % 10 === 0).map((x) => Math.round(x)) };
};
document.body.classList.add('ready');
