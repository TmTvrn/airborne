// The desk between the sounds and the speakers. Warnings, effects and music each have their own channel,
// and a warning turns the other two down for a moment. It bakes ahead a little in every frame.
import { makeRandom } from '../core/math.js';
import { BANK, RATE, bake, baking } from './bank.js';

// Only so many of each sort may sound at the same moment (see `sort` in bank.js). Ears can follow three or four
// things, everything beyond that is noise, and noise hides the warnings.
export const ROOM = { warn: 2, ui: 3, voice: 2, crowd: 1, blow: 2, small: 2, step: 1, tune: 2, march: 2 };
const YIELD = 0.09; // whoever has said the first part of it may be cut off by the next one of its sort
// The first settings of the faders, before the wishes of the player. One warning is louder than everything else together.
export const DESK = { master: 1.95, music: 1.15, effects: 1, fx: 0.52, warn: 1.15, ui: 0.8 };
export function makeMixer() {
  const rnd = makeRandom(182), baked = new Map(), buffers = new Map(), active = new Set(), loops = new Map(), last = new Map(), taken = new Map();
  const wish = { master: 0.8, music: 0.7, effects: 0.8 }, duck = { until: 0, music: 1, fx: 1, on: false };
  let ctx = null, desk = null, queue = null, work = null, hold = 1, held = 1;

  const key = (name, take) => `${BANK[name].same ?? name}/${take}`;
  function samples(name, take) { const k = key(name, take); if (!baked.has(k)) baked.set(k, bake(name, take)); return baked.get(k); }
  function buffer(name, take) {
    const k = key(name, take); let b = buffers.get(k); if (b) return b;
    const s = samples(name, take); b = ctx.createBuffer(1, s.length, RATE); b.copyToChannel(s, 0); buffers.set(k, b); return b;
  }
  const orders = () => queue ??= Object.entries(BANK).flatMap(([name, x]) => (x.rare || (x.same && x.same !== name) ? [] : Array.from({ length: x.takes }, (_, take) => [name, take])));
  /** Bakes for at most `ms`. Nothing left to do: false. */
  function ahead(ms) {
    orders(); const until = performance.now() + ms;
    while (performance.now() < until) {
      if (!work) { let next; do next = queue.shift(); while (next && baked.has(key(...next))); if (!next) return false; work = { k: key(...next), run: baking(...next) }; }
      const r = work.run.next(); if (r.done) { baked.set(work.k, r.value); work = null; }
    }
    return true;
  }

  function open() {
    ctx = new AudioContext();
    const gain = (to, value = 1) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; }, limit = ctx.createDynamicsCompressor();
    // The compressor lifts everything by itself again, `rest` takes that back. Whatever still sticks out is rounded off.
    limit.threshold.value = -10; limit.knee.value = 6; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.16;
    const rest = gain(ctx.destination, 0.62), soft = ctx.createWaveShaper?.(); if (soft) { soft.curve = Float32Array.from({ length: 1025 }, (_, i) => { const v = i / 512 - 1, a = Math.abs(v); return Math.sign(v) * (a < 0.7 ? a : 0.7 + 0.18 * Math.tanh((a - 0.7) / 0.18)); }); soft.connect(ctx.destination); rest.disconnect?.(); rest.connect(soft); }
    limit.connect(rest);
    const master = gain(limit), effects = gain(master), music = gain(master);
    // The clearing is a hall in a hollow tree: a short, soft room behind everything that happens in it.
    const room = ctx.createConvolver?.(); if (room) { const n = Math.floor(ctx.sampleRate * 0.9), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = new Float32Array(n); let low = 0; for (let i = 0; i < n; i++) { low += (rnd(-1, 1) - low) * (0.5 - 0.42 * i / n); d[i] = low * (1 - i / n) ** 3.2 * Math.min(1, i / 400) * 0.5; } b.copyToChannel(d, c); } room.buffer = b; room.connect(effects); }
    const fx = gain(effects), warn = gain(effects), ui = gain(effects), band = gain(music); fx.gain.value = DESK.fx; warn.gain.value = DESK.warn; ui.gain.value = DESK.ui; if (room) { fx.connect(gain(room, 0.32)); warn.connect(gain(room, 0.12)); }
    desk = { master, effects, music, fx, warn, ui, band }; faders(0);
  }
  const ease = (param, value, time = 0.05) => param.setTargetAtTime ? param.setTargetAtTime(value, ctx.currentTime, time) : (param.value = value);
  function faders(time) { if (ctx) for (const k of ['master', 'music', 'effects']) ease(desk[k].gain, wish[k] ** 1.6 * DESK[k], time || 0.001); }

  /** Is there still room for one more of this sort? The oldest one leaves for something that matters as much. */
  function space(sort, loud, at) {
    let n = 0, old = null;
    for (const a of active) if (a.sort === sort && a.at < at + 0.05 && a.end > at) { n++; if (!old || a.at < old.at) old = a; }
    if (n < ROOM[sort]) return true;
    if (at > ctx.currentTime + 0.05 || at - old.at < YIELD || old.loud > loud * 1.6) return false;
    stop(old, 0.02); return true;
  }
  /** opts: p (where) · gain · rate · after (seconds) · take. Gives back a handle, or null when nobody would have heard it. */
  function play(name, { p, gain = 1, rate = 1, after = 0, take } = {}) {
    const x = BANK[name]; if (!ctx || !x || wish.master * wish.effects <= 0 || ctx.state === 'suspended') return null;
    const now = ctx.currentTime, at = now + after; if (at - (last.get(name) ?? -9) < x.every && at >= (last.get(name) ?? -9)) return null;
    if (!space(x.sort, x.loud * gain, at)) return null;
    last.set(name, at);
    if (take === undefined) { take = ((taken.get(name) ?? -1) + 1) % x.takes; taken.set(name, take); }
    const source = ctx.createBufferSource(); source.buffer = buffer(name, take); source.playbackRate.value = rate * (x.bus === 'fx' ? rnd(0.95, 1.05) : 1);
    const volume = ctx.createGain(), far = p ? Math.hypot(p.x, p.z) : 0; volume.gain.value = gain * (x.bus === 'fx' ? 1 / (1 + far / 70) : 1);
    let end = volume; if (p && ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = Math.max(-0.75, Math.min(0.75, p.z / (14 + Math.abs(p.x)))); volume.connect(end); }
    source.connect(volume); end.connect(desk[x.bus]);
    const handle = { source, volume, bus: x.bus, sort: x.sort, loud: x.loud * gain, at, end: at + source.buffer.length / RATE / rate }; active.add(handle); source.onended = () => { active.delete(handle); source.disconnect?.(); volume.disconnect?.(); end.disconnect?.(); };
    source.start(at); return handle;
  }
  function stop(handle, time = 0.03) { if (!handle || !active.delete(handle)) return; ease(handle.volume.gain, 0, time); handle.source.stop(ctx.currentTime + time * 4); }

  /** A sound that lasts: call it every frame with how loud it is now. It starts and ends by itself. */
  function loop(name, level, rate = 1) {
    let l = loops.get(name); if (!ctx || (level < 0.01 && !l)) return;
    if (!l) {
      const source = ctx.createBufferSource(), volume = ctx.createGain(); source.buffer = buffer(name, 0); source.loop = true; volume.gain.value = 0;
      source.connect(volume); volume.connect(desk.fx); source.start(ctx.currentTime, rnd() * 0.5); loops.set(name, l = { source, volume, level: 0, rate: 1 });
    }
    if (Math.abs(level - l.level) > 0.02 || (level === 0 && l.level)) ease(l.volume.gain, l.level = level, 0.025);
    if (Math.abs(rate - l.rate) > 0.01) ease(l.source.playbackRate, l.rate = rate, 0.03);
    if (level < 0.01) { l.quiet = (l.quiet ?? 0) + 1; if (l.quiet > 40) { l.source.stop(); loops.delete(name); } } else l.quiet = 0;
  }

  return {
    get ctx() { return ctx; }, get desk() { return desk; }, get now() { return ctx?.currentTime ?? 0; }, ahead,
    /** Something `rare` will be needed soon: it is baked next, and forgotten when it is over. */
    order(name) { if (BANK[name] && !baked.has(key(name, 0))) orders().unshift([name, 0]); }, forget(name) { baked.delete(key(name, 0)); buffers.delete(key(name, 0)); },
    play, stop, loop, ease,
    wake() { if (!globalThis.AudioContext) return; if (!ctx) open(); if (ctx.state !== 'running') ctx.resume?.().catch?.(() => {}); },
    sleep() { ctx?.suspend?.().catch?.(() => {}); },
    volume(v) { Object.assign(wish, v); faders(0.04); },
    /** Turns music (and effects) down to these levels for some seconds. The deeper wish wins. */
    duck(music, fx, seconds) {
      if (!ctx) return; const now = ctx.currentTime, live = duck.until > now;
      duck.music = live ? Math.min(duck.music, music) : music; duck.fx = live ? Math.min(duck.fx, fx) : fx; duck.until = Math.max(live ? duck.until : 0, now + seconds);
      ease(desk.band.gain, hold * duck.music, 0.025); ease(desk.fx.gain, DESK.fx * duck.fx, 0.025); duck.on = true;
    },
    /** How much music there may be at all, until told otherwise. */
    hold(level) { hold = level; },
    tick() {
      if (!ctx) return;
      if (duck.on && ctx.currentTime > duck.until) { duck.on = false; ease(desk.band.gain, hold, 0.22); ease(desk.fx.gain, DESK.fx, 0.12); held = hold; }
      if (held !== hold && !duck.on) { held = hold; ease(desk.band.gain, hold, hold > 0.5 ? 0.25 : 0.06); }
    },
    clear() { for (const a of [...active]) if (a.bus !== 'ui') stop(a); for (const l of loops.values()) l.source.stop(); loops.clear(); },
    get playing() { let n = 0; if (ctx) for (const a of active) if (a.at <= ctx.currentTime && a.end > ctx.currentTime) n++; return n; },
  };
}
