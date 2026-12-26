// Mouse, keys and controller become the one `input` the rules read. Whoever was touched last is the device in use.
import { clamp } from '../core/math.js';
import { nearest, slowdown } from './pad.js';

const HELD = ['acid', 'goop', 'suck', 'focus'];
const AIM = 1.55; // widths a full tilt crosses in a second, before the player's own setting

export function makeInput({ canvas, pad, settings, playing, onPause, onMute }) {
  const input = { x: 0.3, y: 0, acid: false, goop: false, suck: false, focus: false }, down = new Set();
  const actionOf = (code) => Object.entries(settings().keys).find(([, pair]) => pair.includes(code))?.[0];
  let device = 'mouse';
  // A key can be bound twice, so an action is held while any of its keys is.
  const fold = (pads = {}) => { for (const a of HELD) input[a] = settings().keys[a].some((k) => k && down.has(k)) || !!pads[a]; };
  const point = (e) => { device = 'mouse'; input.x = (e.clientX / innerWidth) * 2 - 1; input.y = 1 - (e.clientY / innerHeight) * 2; };
  function press(code) {
    const action = actionOf(code);
    if (action === 'pause') return onPause();
    if (playing() && action) { down.add(code); fold(); }
  }
  addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) point(e); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => { point(e); press('Mouse' + e.button); });
  addEventListener('pointerup', (e) => { down.delete('Mouse' + e.button); fold(); });
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code !== 'F11') device = 'keys';
    if (e.code === 'KeyM' && !actionOf('KeyM')) onMute();
    if (playing() && (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Alt'))) e.preventDefault();
    // The same key also closes the pause card. It must not do both at once.
    if (playing() && actionOf(e.code) === 'pause') e.stopImmediatePropagation();
    press(e.code);
  });
  addEventListener('keyup', (e) => { down.delete(e.code); fold(); });
  return {
    input,
    /** 'keys' (with the mouse) or the brand of the controller. */
    get device() { return device === 'pad' ? pad.brand : 'keys'; },
    release() { down.clear(); fold(); },
    /** Feeds one reading of the controller into the aim. */
    steer(read, dt, world, camera, aspect) {
      if (!read) return;
      if (read.used) device = 'pad';
      if (device !== 'pad') return;
      const speed = AIM * settings().aim * slowdown(nearest(world, input, camera, aspect)) * dt * 2;
      input.x = clamp(input.x + read.aim.x * speed, -0.98, 0.98);
      input.y = clamp(input.y - read.aim.y * speed * aspect * 0.62, -0.98, 0.98);
      fold(read.down);
    },
    touchedPad() { device = 'pad'; },
  };
}
