// The controller. A stick moves the aim the way a mouse would, and slows down by itself close to somebody worth hitting.
import { V } from '../core/math.js';

// Places in the standard layout of the browser's gamepad list.
export const BUTTON = { ok: 0, back: 1, x: 2, y: 3, suck: 4, focus: 5, goop: 6, acid: 7, view: 8, pause: 9, up: 12, down: 13, left: 14, right: 15 };
const DEAD = 0.16;

/** Dead zone in the middle and at the rim, then a curve: small tilts creep, a full tilt sweeps. */
export function curve(x, y) {
  const tilt = Math.hypot(x, y);
  if (tilt <= DEAD) return { x: 0, y: 0 };
  const u = Math.min(1, (tilt - DEAD) / (0.95 - DEAD)), out = 0.25 * u + 0.75 * u ** 2.6;
  return { x: (x / tilt) * out, y: (y / tilt) * out };
}
/** 1 far away from everybody, down to 0.42 right on top of somebody. `near` is measured in heights of the picture. */
export const slowdown = (near) => 0.42 + 0.58 * Math.min(1, Math.max(0, (near - 0.02) / 0.09)) ** 1.5;

/** How far the aim is from the closest one who can be hit, in heights of the picture. */
export function nearest(world, input, camera, aspect) {
  const at = V();
  let near = Infinity;
  for (const e of world.foes) {
    if (e.dead || e.t < 0) continue;
    at.copy(e.p).project(camera);
    if (at.z < 1) near = Math.min(near, Math.hypot(((at.x - input.x) * aspect) / 2, (at.y - input.y) / 2));
  }
  return near;
}

export const brand = (id = '') => (!/xbox|045e/i.test(id) && /054c|dualsense|dualshock|playstation|wireless controller/i.test(id) ? 'sony' : 'xbox');

export function makePad(list = () => globalThis.navigator?.getGamepads?.() ?? []) {
  let before = [], index = -1, repeat = 0, held = '';
  return {
    brand: 'xbox',
    connected: false,
    /**
     * Once a frame. Answers null without a controller, otherwise
     * { down: name → bool, pressed: Set of names, aim: {x, y}, move: direction to step in menus or '', stick: the left one alone, look: the right one alone, dt, used: touched just now, lost }
     */
    poll(dt) {
      const all = [...list()].filter((p) => p?.connected);
      // Stay with the one in use. Another one takes over when somebody presses something there and nothing here:
      // Steam may show one controller twice, and both of them press the same button.
      const busy = (p) => p.buttons.some((b) => b.pressed), mine = all.find((p) => p.index === index);
      const pad = (mine && busy(mine) ? mine : all.find(busy)) ?? mine ?? all[0];
      const lost = this.connected && !mine;
      this.connected = !!pad;
      if (!pad) { before = []; index = -1; return lost ? { lost, down: {}, pressed: new Set(), aim: { x: 0, y: 0 }, stick: { x: 0, y: 0 }, look: { x: 0, y: 0 }, dt, move: '', used: false } : null; }
      if (pad.index !== index) { index = pad.index; before = []; this.brand = brand(pad.id); }
      const now = pad.buttons.map((b) => b.pressed || b.value > 0.35), down = {}, pressed = new Set();
      for (const [name, i] of Object.entries(BUTTON)) { down[name] = !!now[i]; if (now[i] && !before[i]) pressed.add(name); }
      before = now;
      const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes, a = curve(lx, ly), b = curve(rx, ry), aim = Math.hypot(b.x, b.y) > Math.hypot(a.x, a.y) ? b : a;
      const way = down.up || ly < -0.6 ? 'up' : down.down || ly > 0.6 ? 'down' : down.left || lx < -0.6 ? 'left' : down.right || lx > 0.6 ? 'right' : '';
      // One step at once, then a pause, then a steady walk.
      let move = '';
      if (way !== held) { move = way; repeat = 0.38; } else if (way && (repeat -= dt) <= 0) { move = way; repeat = 0.13; }
      held = way;
      return { lost, down, pressed, aim, stick: a, look: b, dt, move, used: pressed.size > 0 || !!move || !!(aim.x || aim.y) };
    },
    rumble(strong, weak, ms) {
      const pad = [...list()].find((p) => p?.index === index);
      pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
    },
  };
}
