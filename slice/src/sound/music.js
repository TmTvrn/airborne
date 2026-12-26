// The music director. One theme at a time, five layers of it always running side by side in step.
// Danger only opens and closes them, and only on the first beat of a bar, so it always sounds meant.
// On top of that the band has a plan of its own, in phrases of four bars: it clears its throat, tells the tune, lets the tune
// rest, and comes back with everybody. Seven phrases against tapes of three, four or six, so no round is like the one before.
import { BAND_RATE, record } from './band.js';
import { LAYERS, THEMES } from './score.js';

const PAN = { strings: -0.3, drums: 0.12, tuba: 0, lead: 0.28, fever: -0.42 };
/** From which heat on somebody joins in. */
export const JOIN = { strings: 0, drums: 0.1, tuba: 0.24, lead: 0.4, fever: 0.72 };
/** What each phrase of the plan leaves out, 0 silent to 1 as danger says. */
const PLAN = [
  { lead: 0, tuba: 0.5 },         // who is there?
  {}, {},                         // the tune, twice
  { lead: 0, drums: 0.45 },       // only the music box answers
  {},
  { strings: 0.55, fever: 0.4 },  // tune and bass, on tiptoe
  {},                             // everybody
];
export const PHRASE = 4;
export const plan = (bar) => { const p = PLAN[Math.floor(Math.max(0, bar) / PHRASE) % PLAN.length]; return LAYERS.map((l) => p[l] ?? 1); };
// Heat this high overrules the plan: in the thick of it nobody rests. The music box at the very end has no plan either, it just plays.
const HOT = 0.85;
const KEEP = 3; // themes in memory, about 13 megabytes each

/** Which layers play at a heat, 0..1 each. They come in over a small range instead of like a switch. */
export const mix = (heat) => LAYERS.map((l) => (l === 'strings' ? 1 : Math.min(1, Math.max(0, (heat - JOIN[l]) / 0.1 + 0.4)) * (heat > JOIN[l] ? 1 : 0)));

export function makeMusic(mixer) {
  const tapes = new Map(); // name → { layer: AudioBuffer }, the most recently used last
  let work = null, wanted = null, now = null, heat = 0, beat = -1;

  /** How loud everybody plays in this bar. */
  function levels(bar) { const p = plan(bar), free = heat > HOT || THEMES[wanted].lead === 'box'; return mix(heat).map((v, i) => (free ? v : v * p[i])); }
  function load(name, ms) {
    if (tapes.has(name)) return true;
    if (work?.name !== name) work = { name, run: record(name) };
    const until = performance.now() + ms; let r;
    do r = work.run.next(); while (!r.done && performance.now() < until);
    if (!r.done) return false;
    work = null; tapes.set(name, r.value);
    for (const old of tapes.keys()) { if (tapes.size <= KEEP) break; if (old !== now?.name && old !== name) tapes.delete(old); }
    return true;
  }
  function buffers(name) {
    const tape = tapes.get(name); tapes.delete(name); tapes.set(name, tape);
    for (const l of LAYERS) if (tape[l] instanceof Float32Array) { const b = mixer.ctx.createBuffer(1, tape[l].length, BAND_RATE); b.copyToChannel(tape[l], 0); tape[l] = b; }
    return tape;
  }
  const barOf = (name) => THEMES[name].unit * THEMES[name].bar;
  function fade(old, at) { old.out.gain.setTargetAtTime?.(0, at, 0.09); for (const s of old.sources) s.stop(at + 0.7); }
  function begin(name) {
    const { ctx, desk } = mixer, tape = buffers(name);
    // The new one enters where the old one has a first beat.
    const at = now ? now.start + Math.ceil((ctx.currentTime + 0.06 - now.start) / barOf(now.name)) * barOf(now.name) : ctx.currentTime + 0.08; if (now) fade(now, at);
    const out = ctx.createGain(), gains = {}, sources = []; out.connect(desk.band);
    LAYERS.forEach((l, i) => {
      const source = ctx.createBufferSource(), g = gains[l] = ctx.createGain(); source.buffer = tape[l]; source.loop = true; g.gain.value = levels(0)[i];
      let end = g; if (ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = PAN[l]; g.connect(end); }
      source.connect(g); end.connect(out); source.start(at); sources.push(source); source.onended = () => out.disconnect?.();
    });
    now = { name, start: at, out, gains, sources, levels: levels(0) }; beat = -1;
  }
  return {
    get now() { return now?.name ?? null; },
    /** Which theme, and how hot it is: 0 the strings alone, 1 everybody. */
    want(name, h) { wanted = THEMES[name] ? name : 'glade'; heat = h; },
    /** Once per frame. `ms` is the time it may spend on writing tapes. */
    tick(ms) {
      if (!wanted) return; const ready = now?.name === wanted || load(wanted, ms); if (!mixer.ctx) return;
      if (ready && now?.name !== wanted) begin(wanted);
      if (!now) return;
      const bar = Math.floor((mixer.now + 0.03 - now.start) / barOf(now.name)); if (bar < 0 || bar === beat) return; beat = bar;
      levels(bar).forEach((v, i) => { if (Math.abs(v - now.levels[i]) < 0.03) return; now.levels[i] = v; mixer.ease(now.gains[LAYERS[i]].gain, v, v > 0.05 ? 0.06 : 0.35); });
    },
    /** Writes a tape before it is needed. */
    prepare(name, ms) { return !!THEMES[name] && !tapes.has(name) && (load(name, ms), true); },
  };
}
