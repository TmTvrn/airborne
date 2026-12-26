// Puts the parts together. The flow of the game is in app/game.js, the rules are in sim/.
import { makeGame } from './app/game.js';
import { makeInput } from './app/input.js';
import { makePad } from './app/pad.js';
import { makeQuality } from './app/quality.js';
import { makeSave } from './app/save.js';
import { makeSound } from './sound/index.js';
import { curtain, makeUi } from './ui/index.js';
import { makeView } from './view.js';

const canvas = document.querySelector('canvas'), ask = new URLSearchParams(location.search), still = ask.has('still');
const root = document.querySelector('#screens');
let game = null;
// The letters travel inside the page, but unpacking them takes a moment. Nobody sees another typeface first.
await Promise.all([...document.fonts].map((face) => face.load()));
// The title first. Growing a forest takes a moment, and nobody should have to look at nothing meanwhile.
if (!ask.has('level')) { curtain(root); document.body.classList.add('open'); await new Promise((seen) => requestAnimationFrame(() => setTimeout(seen))); }
const settings = () => game.settings(), pad = makePad(), view = makeView(canvas);
const input = makeInput({ canvas, pad, settings, playing: () => game.playing(), onPause: () => game.go.toggle(), onMute: () => game.go.mute() });
const quality = makeQuality(view, () => (still ? 'high' : settings().quality));
// Pictures and tests start fresh every time and leave nothing behind.
game = makeGame({ root, view, sound: makeSound(), save: makeSave(still ? [] : undefined), makeUi, quality, input, pad, ask, still });
addEventListener('resize', quality.apply);
// The graphics driver started over. Much of the clearing was painted on the card itself and is gone, so everything is sewn anew. The save is safe.
canvas.addEventListener('webglcontextrestored', () => location.reload());
quality.apply();
if (ask.has('watch')) game.watch();
if (ask.has('level')) game.play(ask.get('level'), { mode: ask.get('mode') ?? undefined, kit: ask.get('kit')?.split(','), from: Number(ask.get('from')) || 0 });
else game.go.title();

// ?still : nothing moves by itself, tools drive it through window.game
if (still) window.game = {
  frame: game.frame, step: game.step, skip: game.skip, input: input.input, go: game.go, view, play: game.play, screen: game.screen, playing: game.playing, progress: game.progress, pilot: game.watch,
  get world() { return game.world; }, get state() { return game.state; }, get now() { return game.now; },
  /** Lets the pilot play for `s` seconds. Only the last few frames are drawn. */
  watch(s, skill) { game.watch(true, skill); if (!game.playing()) game.play('rim'); for (let i = 0; i < s * 30 - 12 && game.playing(); i++) game.skip(1 / 30); for (let i = 0; i < 12; i++) game.frame(1 / 30); },
  /** Lets a screen move for `s` seconds. */
  wait(s) { for (let i = 0; i < s * 30; i++) game.frame(1 / 30, false); game.frame(1 / 30); },
};
else {
  let last = 0;
  view.renderer.setAnimationLoop((now) => { const real = (now - last) / 1000 || 0.016; last = now; if (game.playing()) quality.watch(real); game.frame(Math.min(0.04, real)); });
}
document.body.classList.add('ready');
