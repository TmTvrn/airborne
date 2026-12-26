// The floor says it first. Whoever is about to hurt has a clock on the ground below it: an amber ring that closes with
// the warning and turns red for the last quarter, and arrowheads that walk from there towards your nose.
// One language for every kind, so nobody has to learn eleven warnings. The body itself says what is coming.
//
//   thrower    clock and arrows, then a red ring under what it threw       stamper  the sole of the foot, filled up from the middle
//   sniper     clock and one long thin line to the nose                     cargo    the spot where it will come down, filled up
// Gliders and the kite have lanes of their own, see flight.js.
import { AMBER, CAMERA, RED } from '../core/config.js';
import { about } from '../actors/about.js';
import { PI, V, cos, hypot, max, min, sin } from '../core/math.js';

const Y = 0.62, HOT = '#ffdc86', FURY = '#ff9a88', INK = '#1c0a26';
/** From here on it is too late for anything slow, and the ring turns red. */
export const LATE = 0.75;

/** Where a foe hurts from, and how: [{ p, r, fill, line, still, flag }]. Bosses strike with a part of a large body, so that part gets the clock.
    Empty for a dragon of seven that lines up as a whole: it has a road, see flight.js. */
export function sources(e) {
  const part = (test) => e.parts?.find((x) => !x.dead && test(x))?.p ?? e.p, size = about(e.kind).size;
  switch (e.kind) {
    case 'kite': return e.mode !== 'aim' ? [] : [e.want, e.both ? e.rival : null].filter((i) => e.parts?.[i] && !e.parts[i].dead).map((i) => ({ p: e.parts[i].p, r: 3 }));
    case 'double': return [{ p: part((x) => x.id === 'nose'), r: 3.4, line: e.volley === 'snipe' }];
    case 'airship': return [e.volley === 'hatch' ? { p: e.want?.p ?? e.p, r: 3 } : { p: e.p, r: 6 }];
    case 'tower': return [e.volley === 'stomp' ? { p: part(() => true), r: 3.6, fill: true } : { p: e.p, r: e.volley === 'run' ? 8 : 5, fill: e.volley === 'run' }];
    case 'hauler': return [{ p: e.p, r: 4, fill: true, still: true }];
    case 'brute': if (e.stop <= 13) return [{ p: e.p, r: 5.2, fill: true }];
  }
  // Right in front of you the nose itself hides the small ones, so they get a wider ring and a pennant that looks over it.
  if (about(e.kind).small || e.kind === 'digger') return [e.d < 17 ? { p: e.p, r: 3.1, flag: true } : { p: e.p, r: 2.2 }];
  return [{ p: e.p, r: size * 1.55 }];
}

export function makeOmens(vertex, color) {
  const eye = V(...CAMERA.at);
  // Lines far away would be thinner than a pixel, so they grow with the distance to the eye.
  const weight = (x, z) => min(2.2, max(1, hypot(x - eye.x, z - eye.z) / 34));
  function ring(x, z, r, width, share, alpha) {
    const n = max(12, Math.round(r * 9)), from = -PI / 2;
    for (let i = 0; i < n * share; i++) {
      const a = from + i / n * 2 * PI, b = from + min(share, (i + 1) / n) * 2 * PI, q = r - width;
      vertex(x + cos(a) * q, Y, z + sin(a) * q, alpha); vertex(x + cos(a) * r, Y, z + sin(a) * r, alpha);
      vertex(x + cos(b) * r, Y, z + sin(b) * r, alpha); vertex(x + cos(b) * q, Y, z + sin(b) * q, alpha);
    }
  }
  function disc(x, z, r, alpha) {
    const n = max(10, Math.round(r * 5));
    for (let i = 0; i < n; i++) {
      const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI;
      vertex(x, Y - 0.02, z, alpha * 0.45); vertex(x + cos(a) * r, Y - 0.02, z + sin(a) * r, alpha);
      vertex(x + cos(b) * r, Y - 0.02, z + sin(b) * r, alpha); vertex(x, Y - 0.02, z, alpha * 0.45);
    }
  }
  /** An arrowhead that points at your nose, `d` away from it. */
  function arrow(dx, dz, d, size, alpha) {
    for (const s of [-1, 1]) {
      vertex(dx * d, Y, dz * d, alpha); vertex(dx * (d + size) - dz * s * size, Y, dz * (d + size) + dx * s * size, alpha);
      vertex(dx * (d + size * 1.6) - dz * s * size, Y, dz * (d + size * 1.6) + dx * s * size, alpha); vertex(dx * (d + size * 0.6), Y, dz * (d + size * 0.6), alpha);
    }
  }
  /** A pennant over somebody's head, point down. It fills from the point up and hops when it is late. */
  function pennant({ x, y, z }, u, late, t) {
    const foot = y + 3.1 + (late ? 0.35 * Math.abs(sin(t * 17)) : 0), tall = 1.9, wide = 0.95;
    const wedge = (from, to, grow, alpha) => {
      const h = (v) => foot + v * tall, q = (v) => v * wide + grow;
      vertex(x, h(from) - grow, z - q(from), alpha); vertex(x, h(from) - grow, z + q(from), alpha); vertex(x, h(to) + grow, z + q(to), alpha); vertex(x, h(to) + grow, z - q(to), alpha);
    };
    color.set(INK); wedge(0, 1, 0.16, 0.75); color.set(late ? RED : AMBER); wedge(0, u, 0, 1);
  }
  function clock(e, { p, r, fill, line, still, flag }, t) {
    const u = min(1, e.wind), late = u > LATE, { x, z } = p, d = hypot(x, z) || 1, dx = x / d, dz = z / d, w = weight(x, z);
    const beat = late ? 0.75 + 0.25 * sin(t * 34) : 1;
    color.set(INK); ring(x, z, r + 0.14 * w, 0.72 * w, 1, 0.42); // a dark bed, or the ring would drown in the lamplight
    color.set(late ? RED : AMBER); ring(x, z, r, 0.42 * w, u, beat);
    if (fill) { color.set(late ? RED : AMBER); disc(x, z, r * u, 0.42 * beat); }
    if (flag) pennant(p, u, late, t);
    if (still) return;
    if (line) { // a longshot leaves no time to look where it comes from
      const h = 0.1 + 0.16 * u; color.set(late ? RED : AMBER);
      vertex(dx * 4 - dz * h, Y, dz * 4 + dx * h, 0.9 * beat); vertex(dx * 4 + dz * h, Y, dz * 4 - dx * h, 0.9 * beat);
      vertex(dx * (d - r) + dz * h, Y, dz * (d - r) - dx * h, 0.5); vertex(dx * (d - r) - dz * h, Y, dz * (d - r) + dx * h, 0.5);
    }
    const reach = d - r - 1.2, gone = max(4, reach * (1 - u)); // the front of the arrows arrives when the blow does
    for (let k = d - r - 1.2 - (t * 6) % 4.4; k > gone; k -= 4.4) {
      const a = min(1, (k - gone) / 3) * min(1, (reach - k) / 2 + 0.25);
      color.set(late ? FURY : HOT); arrow(dx, dz, k, weight(dx * k, dz * k), a);
    }
  }
  /** Under everything they threw: a red ring that says how high it still is, and which way it goes. */
  function flying(s, t) {
    if (s.back || s.p.x < 3) return;
    const { x, z } = s.p, high = max(0, s.p.y - 1), r = (s.r ?? 1.6) * (0.9 + high * 0.05), d = hypot(x, z) || 1;
    color.set(INK); ring(x, z, r + 0.12, 0.5, 1, 0.35);
    color.set(RED); ring(x, z, r, s.bomb ? 0.36 : 0.24, 1, 0.85 + 0.15 * sin(t * 20));
    if (s.bomb) disc(x, z, r * max(0.15, 1 - high / 22), 0.4);
    color.set(FURY); if (d - r - 1.4 > 3) arrow(x / d, z / d, d - r - 1.4, 0.8, 0.9);
  }
  return {
    draw(w) {
      if (w.state !== 'play') return;
      for (const e of w.foes) if (!e.dead && e.t >= 0 && e.s === 'tell' && e.wind > 0 && !e.pull && !(e.limp > 0)) for (const from of sources(e)) clock(e, from, w.t);
      for (const s of w.throws) if (!s.dead) flying(s, w.t);
    },
  };
}
