import { makeWorld, makePilot } from './sim/world.js';
import { makeView } from './view.js';
import { makeUi } from './ui/index.js';
import { makeSound } from './sound/index.js';
const canvas = document.querySelector('canvas'), ask = new URLSearchParams(location.search), input = { x: 0.3, y: 0, acid: false, goop: false, suck: false, focus: false };
let world = makeWorld({ seed: Number(ask.get('seed')) || Date.now() }), paused = false, pilot = ask.has('watch') ? makePilot() : null;
function releaseInputs() {
  input.acid = input.goop = input.suck = input.focus = false;
}
const view = makeView(canvas), sound = makeSound(), go = {
  start() {
    sound.wake();
    releaseInputs();
    paused = false;
    world = makeWorld({ seed: Number(ask.get('seed')) || Date.now() });
    world.start();
  },
  toggleSound: sound.toggle,
  pause(on) {
    if (world.state !== 'play') return;
    paused = on;
    sound.pause(on);
    releaseInputs();
    world.nose.focus = 0;
  },
}, ui = makeUi({ root: document.querySelector('#screens'), go });
const point = (e) => { input.x = (e.clientX / innerWidth) * 2 - 1; input.y = 1 - (e.clientY / innerHeight) * 2; };
addEventListener('pointermove', point); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', () => go.pause(true));
canvas.addEventListener('pointerdown', (e) => { point(e); if (e.button === 2) input.goop = true; else input.acid = true; }); addEventListener('pointerup', (e) => { if (e.button === 2) input.goop = false; else input.acid = false; });
const key = (on) => (e) => {
  if (on && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) go.pause(!paused);
  if (paused || world.state !== 'play') return;
  if (e.code === 'Space') { e.preventDefault(); input.goop = on; }
  if (e.code === 'KeyF') input.suck = on;
  if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.focus = on;
};
addEventListener('keydown', key(true));
addEventListener('keyup', key(false));
const fit = () => view.size(innerWidth, innerHeight, Math.min(devicePixelRatio, 1.75)); addEventListener('resize', fit); fit();
function frame(dt) {
  if (!paused) { pilot?.(world, input, view.camera, dt); world.step(dt, input, view.camera, innerWidth, innerHeight); }
  for (const e of world.events.splice(0)) for (const x of [view, ui, sound]) x.on(e, world);
  view.draw(world, paused ? 0 : dt); ui.draw(world, dt, paused, view.camera); sound.draw(world, dt);
}
// ?still : nothing moves by itself, tools drive it through window.game
if (ask.has('still')) window.game = { frame, input, go, view, get world() { return world; }, watch: (s) => { pilot = makePilot(); if (world.state === 'title') go.start(); for (let i = 0; i < s * 30; i++) { pilot(world, input, view.camera, 1 / 30); world.step(1 / 30, input, view.camera, innerWidth, innerHeight); for (const e of world.events.splice(0)) ui.on(e, world); } frame(1 / 30); } };
else { let last = 0; view.renderer.setAnimationLoop((now) => { const dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now; frame(dt); }); }
document.body.classList.add('ready');
